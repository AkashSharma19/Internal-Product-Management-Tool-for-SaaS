import https from 'https';
import nodemailer from 'nodemailer';
import { createHash } from 'node:crypto';
import { connectToDatabase } from './lib/db.js';
import {
  enqueuePortalEvent,
  extractClickupTaskId,
  mapStatusForCoachLmsOutbound
} from './lib/productShipSync.js';
import { generateCampaignOccurrences, getOccurrenceViewStatus } from '../src/utils/campaigns.js';
import {
  ProductItemModel,
  PlanItemModel,
  StudentProjectModel,
  AMASessionModel,
  StudentMeetingModel,
  AdminCallModel,
  TarunSirMeetingModel,
  StakeholderMeetingModel,
  ContentItemModel,
  DailyIssueModel,
  FeatureAdoptionModel,
  ConfigSpeakerModel,
  ConfigProductGroupModel,
  ConfigStatusModel,
  ConfigOrganizationModel,
  ConfigCategoryModel,
  ConfigProgramModel,
  ConfigCohortModel,
  GlobalSettingsModel,
  FeedbackFormConfigModel,
  FeedbackSubmissionModel,
  CommentModel,
  ChangeHistoryModel,
  DirectoryContactModel,
  RepoTabModel,
  RepoDocModel,
  ChallengeModel,
  StickyNoteModel,
  FeedbackAnalysisModel,
  ReleaseNoteModel,
  CampaignModel,
  PublicDocViewModel,
  WebhookOutboxModel,
  UserModel,
  WorkspaceModel,
  WorkspaceMemberModel,
  WorkspaceInviteModel,
  TabVisitStatModel,
  UserTabStatModel,
  UserActivityLogModel,
  NotificationModel
} from './lib/models.js';
import {
  dispatchTaskNotifications,
  extractTaskTitle,
  stripHtmlForPreview
} from './lib/notifications.js';
import {
  DEFAULT_WORKSPACE_ID,
  MAX_OWNED_WORKSPACES_PER_USER,
  withWorkspaceFilter,
  ensureDefaultWorkspaceMigrated,
  seedNewWorkspaceDefaults,
  toWorkspaceSlug
} from './lib/tenantScope.js';
import {
  signSessionToken,
  resolveAuthenticatedUser,
  resolveWorkspaceContext
} from './lib/workspaceContext.js';

const modelsMap: Record<string, any> = {
  products: ProductItemModel,
  plans: PlanItemModel,
  projects: StudentProjectModel,
  amaSessions: AMASessionModel,
  studentMeetings: StudentMeetingModel,
  adminCalls: AdminCallModel,
  tarunSirMeetings: TarunSirMeetingModel,
  stakeholderMeetings: StakeholderMeetingModel,
  contentItems: ContentItemModel,
  dailyIssues: DailyIssueModel,
  featureAdoptions: FeatureAdoptionModel,
  speakers: ConfigSpeakerModel,
  productGroups: ConfigProductGroupModel,
  statuses: ConfigStatusModel,
  organizations: ConfigOrganizationModel,
  categories: ConfigCategoryModel,
  programs: ConfigProgramModel,
  cohorts: ConfigCohortModel,
  settings: GlobalSettingsModel,
  formConfigs: FeedbackFormConfigModel,
  feedbackSubmissions: FeedbackSubmissionModel,
  comments: CommentModel,
  changeHistories: ChangeHistoryModel,
  directoryContacts: DirectoryContactModel,
  repoTabs: RepoTabModel,
  repoDocs: RepoDocModel,
  challenges: ChallengeModel,
  stickyNotes: StickyNoteModel,
  feedbackAnalyses: FeedbackAnalysisModel,
  releaseNotes: ReleaseNoteModel,
  campaigns: CampaignModel
};

const SOFT_DELETE_TYPES = new Set([
  'products', 'plans', 'projects', 'amaSessions', 'studentMeetings',
  'adminCalls', 'tarunSirMeetings', 'stakeholderMeetings', 'contentItems', 'dailyIssues', 'challenges'
]);
const NOT_DELETED_FILTER = { isDeleted: { $ne: true } };

const STATIC_TAB_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  'my-tasks': 'My Tasks',
  plan: 'Sprint Planning',
  calendar: 'Calendar View',
  analytics: 'Analytics',
  'product-wise': 'Product Breakdown',
  'feature-requests': 'Requested Features',
  issues: 'Daily Needs',
  challenges: 'Challenges Tracker',
  campaigns: 'Campaign Builder',
  repository: 'Repository',
  'tarun-meetings': 'Stakeholder 1 Meeting',
  admin: 'Stakeholder 2 Meeting',
  meetings: 'Stakeholder 3 Meeting',
  projects: 'Student Projects',
  team: 'Team',
  contacts: 'Contacts Directory',
  deleted: 'Deleted',
  config: 'Configuration'
};

const recordUserActivity = async (
  userId: string,
  opts: {
    workspaceId?: string;
    tabId?: string;
    eventType: 'login' | 'tab-visit' | 'create' | 'update' | 'delete' | 'switch-workspace' | 'create-workspace';
    detail?: string;
  }
) => {
  try {
    if (!userId) return;
    const now = new Date();
    const userSet: Record<string, any> = { lastActiveAt: now };
    if (opts.workspaceId) userSet.lastWorkspaceId = opts.workspaceId;
    if (opts.tabId) userSet.lastTabId = opts.tabId;
    if (opts.eventType === 'login') userSet.lastLoginAt = now;

    const userUpdate: Record<string, any> = { $set: userSet };
    if (opts.eventType === 'login') userUpdate.$inc = { loginCount: 1 };

    const ops: Promise<any>[] = [
      UserModel.updateOne({ id: userId }, userUpdate)
    ];

    if (opts.tabId && opts.workspaceId) {
      const incFields: Record<string, number> = {};
      if (opts.eventType === 'tab-visit') incFields.visitCount = 1;
      else if (opts.eventType === 'create' || opts.eventType === 'update' || opts.eventType === 'delete') {
        incFields.editCount = 1;
      }
      if (Object.keys(incFields).length > 0) {
        ops.push(
          UserTabStatModel.updateOne(
            { userId, workspaceId: opts.workspaceId, tabId: opts.tabId },
            {
              $inc: incFields,
              $set: { lastActivityAt: now }
            },
            { upsert: true }
          )
        );
      }
    }

    ops.push(
      UserActivityLogModel.create({
        userId,
        workspaceId: opts.workspaceId || '',
        tabId: opts.tabId || '',
        eventType: opts.eventType,
        detail: (opts.detail || '').slice(0, 140),
        createdAt: now
      })
    );

    await Promise.all(ops);
  } catch {
    // Fire-and-forget tracking must never break core API responses
  }
};

const DEFAULT_STAKEHOLDER_TABS = [
  { id: 'tarun-meetings', label: 'Stakeholder 1', legacyKey: 'tarun', order: 0 },
  { id: 'admin', label: 'Stakeholder 2', legacyKey: 'admin', order: 1 },
  { id: 'meetings', label: 'Stakeholder 3', legacyKey: 'student', order: 2 }
];

const getStakeholderTabsFromSettings = (settingsInput: any) => {
  const settingsList = Array.isArray(settingsInput) ? settingsInput : settingsInput ? [settingsInput] : [];
  const row = settingsList.find((s: any) => s?.key === 'stakeholderTabs');
  let tabs = [...DEFAULT_STAKEHOLDER_TABS];
  if (row?.value) {
    try {
      const parsed = JSON.parse(row.value);
      if (Array.isArray(parsed) && parsed.length > 0) {
        tabs = parsed
          .filter((t: any) => t?.id && t?.label)
          .map((t: any, idx: number) => ({
            id: String(t.id),
            label: String(t.label),
            legacyKey: t.legacyKey ? String(t.legacyKey) : undefined,
            order: typeof t.order === 'number' ? t.order : idx
          }))
          .sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0));
      }
    } catch { }
  }
  const labelMap: Record<string, string> = {};
  DEFAULT_STAKEHOLDER_TABS.forEach(t => {
    labelMap[t.id] = t.label;
  });
  tabs.forEach((t: any) => {
    labelMap[t.id] = t.label;
  });
  return { tabs, labelMap };
};

const resolveLegacyTaskId = (id: string): string => {
  if (id.startsWith('prod-sh1-')) return `prod-tarun-${id.slice('prod-sh1-'.length)}`;
  if (id.startsWith('prod-sh2-')) return `prod-call-${id.slice('prod-sh2-'.length)}`;
  if (id.startsWith('prod-sh3-')) return `prod-ama-${id.slice('prod-ama-'.length)}`;
  return id;
};

const getProductSourceLabel = (item: any, labelMap: Record<string, string>): string => {
  const id = String(item?.id || item?._id || '');
  const notes = String(item?.notes || '');
  if (id.startsWith('prod-tarun-') || notes.startsWith('[From Tarun Sir Meetings]')) {
    return labelMap['tarun-meetings'] || 'Stakeholder 1';
  }
  if (id.startsWith('prod-ama-') || notes.startsWith('[From Student Meetings]')) {
    return labelMap['meetings'] || 'Stakeholder 3';
  }
  if (id.startsWith('prod-call-') || notes.startsWith('[From Admin Meetings]')) {
    return labelMap['admin'] || 'Stakeholder 2';
  }
  if (id.startsWith('prod-sh-')) {
    const tabMatch = notes.match(/Tab:\s*([^\s|;\]]+)/);
    if (tabMatch && tabMatch[1] && labelMap[tabMatch[1]]) {
      return labelMap[tabMatch[1]];
    }
    return 'Stakeholder Meetings';
  }
  if (id.startsWith('prod-breakdown-') || notes.startsWith('[From Product Breakdown]')) {
    return 'Product Breakdown';
  }
  if (notes.startsWith('[From Requested Features]')) {
    return 'Requested Features';
  }
  return 'Priority Requests';
};

// --- Date helper function ---
const parseDate = (dateStr: unknown): Date | null => {
  if (!dateStr) return null;
  if (dateStr instanceof Date) return isNaN(dateStr.getTime()) ? null : new Date(dateStr.getTime());
  const cleaned = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(cleaned)) {
    const d = new Date(cleaned.slice(0, 10));
    return isNaN(d.getTime()) ? null : d;
  }
  if (/^\d{2}-\d{2}-\d{4}/.test(cleaned)) {
    const [dVal, mVal, yVal] = cleaned.slice(0, 10).split('-');
    const d = new Date(`${yVal}-${mVal}-${dVal}`);
    return isNaN(d.getTime()) ? null : d;
  }
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 3) {
    const day = parts[0];
    const monthStr = parts[1].toLowerCase().slice(0, 3);
    const yearVal = parts[2];
    const months: Record<string, string> = {
      jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
      jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
    };
    const monthVal = months[monthStr];
    if (monthVal && /^\d+$/.test(day) && /^\d{4}/.test(yearVal)) {
      const d = new Date(`${yearVal.slice(0, 4)}-${monthVal}-${day.padStart(2, '0')}`);
      return isNaN(d.getTime()) ? null : d;
    }
  }
  const d = new Date(cleaned);
  return isNaN(d.getTime()) ? null : d;
};

export default async function handler(req: any, res: any) {
  if (res.setHeader) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }

  try {
    await connectToDatabase();
    await ensureDefaultWorkspaceMigrated();
  } catch (dbErr) {
    console.error('Database connection error:', dbErr);
    return res.status(500).json({ success: false, error: 'Database connection failed' });
  }

  const { method } = req;
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const requestedWsParam = (url.searchParams.get('ws') || String(req.headers['x-workspace-id'] || '') || DEFAULT_WORKSPACE_ID).trim();
  const resolvedWsDoc: any = await WorkspaceModel.findOne({
    $or: [{ id: requestedWsParam }, { slug: requestedWsParam.toLowerCase() }]
  }).lean();
  const activeWorkspaceId = resolvedWsDoc?.id || DEFAULT_WORKSPACE_ID;
  const wsScope = (filter: Record<string, any> = {}) => withWorkspaceFilter(filter, activeWorkspaceId);

  if (method === 'GET') {
    try {
      const results: Record<string, any[]> = {};

      // Parse public query parameters
      const feedbackId = url.searchParams.get('feedback');
      const isFeedback = url.searchParams.get('public') === 'true' || !!feedbackId;
      const isPublicCalendar = url.searchParams.get('public-calendar') === 'true';
      const action = url.searchParams.get('action');

      // Global user-level workspace listing (works even if user has 0 workspaces yet)
      if (action === 'me-workspaces') {
        const authUser = await resolveAuthenticatedUser(req);
        if (!authUser) {
          return res.status(401).json({ success: false, error: 'Unauthorized: please sign in with Google.' });
        }
        const memberships: any[] = await WorkspaceMemberModel.find({ userId: authUser.id }).lean();
        const wsIds = memberships.map(m => m.workspaceId);
        const workspacesRaw: any[] = wsIds.length > 0 ? await WorkspaceModel.find({ id: { $in: wsIds } }).lean() : [];
        const workspaces = workspacesRaw.map(ws => {
          const mem = memberships.find(m => m.workspaceId === ws.id);
          return {
            id: ws.id,
            name: ws.name,
            slug: ws.slug,
            logoUrl: ws.logoUrl || '',
            ownerUserId: ws.ownerUserId,
            role: mem?.role || 'member',
            isAdmin: Boolean(mem?.isAdmin || mem?.role === 'owner' || mem?.role === 'admin'),
            allowedTabs: Array.isArray(mem?.allowedTabs) ? mem.allowedTabs : null,
            allowedClickupStatuses: Array.isArray(mem?.allowedClickupStatuses) ? mem.allowedClickupStatuses : []
          };
        });
        const pendingInvites: any[] = await WorkspaceInviteModel.find({
          email: String(authUser.email || '').toLowerCase(),
          status: 'pending'
        }).lean();
        const ownedCount = await WorkspaceModel.countDocuments({ ownerUserId: authUser.id });
        return res.status(200).json({
          success: true,
          user: {
            id: authUser.id,
            email: authUser.email,
            name: authUser.name,
            avatarUrl: authUser.avatarUrl || '',
            lastActiveWorkspaceId: authUser.lastActiveWorkspaceId || ''
          },
          workspaces,
          pendingInvites,
          ownedCount,
          maxOwnedWorkspaces: MAX_OWNED_WORKSPACES_PER_USER
        });
      }

      if (action === 'notifications') {
        const authUser = await resolveAuthenticatedUser(req);
        if (!authUser) {
          return res.status(401).json({ success: false, error: 'Unauthorized' });
        }
        const fifteenDaysAgo = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
        const [items, unreadCount] = await Promise.all([
          NotificationModel.find({
            workspaceId: activeWorkspaceId,
            recipientUserId: authUser.id,
            createdAt: { $gte: fifteenDaysAgo }
          })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean(),
          NotificationModel.countDocuments({
            workspaceId: activeWorkspaceId,
            recipientUserId: authUser.id,
            isRead: false,
            createdAt: { $gte: fifteenDaysAgo }
          })
        ]);
        return res.status(200).json({ success: true, notifications: items, unreadCount });
      }

      if (action === 'workspace-members') {
        const { ctx, errorStatus, errorMessage } = await resolveWorkspaceContext(req, activeWorkspaceId);
        if (!ctx) return res.status(errorStatus || 401).json({ success: false, error: errorMessage });
        const [members, invites] = await Promise.all([
          WorkspaceMemberModel.find({ workspaceId: ctx.workspaceId }).lean(),
          WorkspaceInviteModel.find({ workspaceId: ctx.workspaceId, status: 'pending' }).lean()
        ]);
        return res.status(200).json({ success: true, members, invites });
      }

      if (action === 'platform-stats') {
        const authUser = await resolveAuthenticatedUser(req);
        if (!authUser) {
          return res.status(401).json({ success: false, error: 'Unauthorized' });
        }
        const defaultWs: any = await WorkspaceModel.findOne({ id: DEFAULT_WORKSPACE_ID }).lean();
        const platformAdminEmail = String(process.env.PLATFORM_ADMIN_EMAIL || '').trim().toLowerCase();
        const userEmail = String(authUser.email || '').trim().toLowerCase();
        const isPlatformOwner =
          (platformAdminEmail && userEmail === platformAdminEmail) ||
          (defaultWs && defaultWs.ownerUserId === authUser.id);

        if (!isPlatformOwner) {
          return res.status(403).json({ success: false, error: 'Platform stats are restricted to the platform owner.' });
        }

        const [
          allUsers,
          allWorkspaces,
          allMembers,
          pendingInvitesCount,
          allProducts,
          allIssues,
          allProjects,
          allCampaigns,
          allPublicViews,
          allRepoDocs,
          allForms,
          tarunCount,
          adminCount,
          studentMeetCount,
          amaCount,
          stakeholderMeetCount
        ] = await Promise.all([
          UserModel.find({}, 'id name email avatarUrl createdAt lastWorkspaceId lastTabId lastLoginAt lastActiveAt loginCount').sort({ createdAt: -1 }).lean(),
          WorkspaceModel.find({}, 'id name slug ownerUserId createdAt updatedAt').sort({ createdAt: -1 }).lean(),
          WorkspaceMemberModel.find({}, 'workspaceId userId email name role joinedAt createdAt').lean(),
          WorkspaceInviteModel.countDocuments({ status: 'pending' }),
          ProductItemModel.find(NOT_DELETED_FILTER, 'workspaceId taskLink updatedAt').lean(),
          DailyIssueModel.find(NOT_DELETED_FILTER, 'workspaceId taskLink updatedAt').lean(),
          StudentProjectModel.find(NOT_DELETED_FILTER, 'workspaceId taskLink updatedAt').lean(),
          CampaignModel.find({}, 'workspaceId updatedAt').lean(),
          PublicDocViewModel.find({}, 'workspaceId docId').lean(),
          RepoDocModel.find({}, 'workspaceId').lean(),
          FeedbackFormConfigModel.find({}, 'workspaceId').lean(),
          TarunSirMeetingModel.countDocuments(NOT_DELETED_FILTER),
          AdminCallModel.countDocuments(NOT_DELETED_FILTER),
          StudentMeetingModel.countDocuments(NOT_DELETED_FILTER),
          AMASessionModel.countDocuments(NOT_DELETED_FILTER),
          StakeholderMeetingModel.countDocuments(NOT_DELETED_FILTER)
        ]);

        const nowMs = Date.now();
        const d7 = nowMs - 7 * 86_400_000;
        const d30 = nowMs - 30 * 86_400_000;
        let newUsers7d = 0;
        let newUsers30d = 0;

        const userById = new Map<string, any>();
        (allUsers as any[]).forEach(u => userById.set(u.id, u));

        const users = (allUsers as any[]).map(u => {
          const createdMs = u.createdAt ? new Date(u.createdAt).getTime() : 0;
          if (createdMs >= d7) newUsers7d++;
          if (createdMs >= d30) newUsers30d++;
          const owned = (allWorkspaces as any[]).filter(w => w.ownerUserId === u.id).length;
          const joined = (allMembers as any[]).filter(m => m.userId === u.id).length;
          return {
            id: u.id,
            name: u.name,
            email: u.email,
            avatarUrl: u.avatarUrl || '',
            createdAt: u.createdAt || null,
            workspacesOwned: owned,
            workspacesJoined: joined
          };
        });

        // Weekly sign-ups & workspaces created (last 6 weeks)
        const weeklyGrowth: Array<{ label: string; users: number; workspaces: number }> = [];
        for (let w = 5; w >= 0; w--) {
          const endMs = nowMs - w * 7 * 86_400_000;
          const startMs = endMs - 7 * 86_400_000;
          const dStart = new Date(startMs);
          const label = `${dStart.getDate()} ${dStart.toLocaleString('en-US', { month: 'short' })}`;
          const uCount = (allUsers as any[]).filter(u => {
            const t = u.createdAt ? new Date(u.createdAt).getTime() : 0;
            return t >= startMs && t < endMs;
          }).length;
          const wsCount = (allWorkspaces as any[]).filter(ws => {
            const t = ws.createdAt ? new Date(ws.createdAt).getTime() : 0;
            return t >= startMs && t < endMs;
          }).length;
          weeklyGrowth.push({ label, users: uCount, workspaces: wsCount });
        }

        // Per-workspace usage metrics
        const wsTaskCount = new Map<string, number>();
        const wsClickupCount = new Map<string, number>();
        const wsCampaignCount = new Map<string, number>();
        const wsDocViewCount = new Map<string, number>();
        const wsLastActivity = new Map<string, number>();
        const clickupActiveWs = new Set<string>();
        const campaignActiveWs = new Set<string>();
        const repoActiveWs = new Set<string>();
        const formsActiveWs = new Set<string>();

        const bumpActivity = (wsId: string, dt: any) => {
          if (!dt) return;
          const ms = new Date(dt).getTime();
          if (!isNaN(ms) && ms > (wsLastActivity.get(wsId) || 0)) {
            wsLastActivity.set(wsId, ms);
          }
        };

        let totalClickupLinked = 0;
        [...(allProducts as any[]), ...(allIssues as any[]), ...(allProjects as any[])].forEach(item => {
          const wsId = item.workspaceId || DEFAULT_WORKSPACE_ID;
          wsTaskCount.set(wsId, (wsTaskCount.get(wsId) || 0) + 1);
          bumpActivity(wsId, item.updatedAt);
          if (item.taskLink && String(item.taskLink).trim()) {
            totalClickupLinked++;
            wsClickupCount.set(wsId, (wsClickupCount.get(wsId) || 0) + 1);
            clickupActiveWs.add(wsId);
          }
        });
        (allCampaigns as any[]).forEach(c => {
          const wsId = c.workspaceId || DEFAULT_WORKSPACE_ID;
          wsCampaignCount.set(wsId, (wsCampaignCount.get(wsId) || 0) + 1);
          campaignActiveWs.add(wsId);
          bumpActivity(wsId, c.updatedAt);
        });
        (allPublicViews as any[]).forEach(v => {
          const wsId = v.workspaceId || DEFAULT_WORKSPACE_ID;
          wsDocViewCount.set(wsId, (wsDocViewCount.get(wsId) || 0) + 1);
        });
        (allRepoDocs as any[]).forEach(r => repoActiveWs.add(r.workspaceId || DEFAULT_WORKSPACE_ID));
        (allForms as any[]).forEach(f => formsActiveWs.add(f.workspaceId || DEFAULT_WORKSPACE_ID));

        const membersByWs = new Map<string, any[]>();
        const userJoinedCount = new Map<string, number>();
        (allMembers as any[]).forEach(m => {
          userJoinedCount.set(m.userId, (userJoinedCount.get(m.userId) || 0) + 1);
        });
        (allMembers as any[]).forEach(m => {
          const u = userById.get(m.userId);
          const list = membersByWs.get(m.workspaceId) || [];
          const lastTabId = u?.lastTabId || '';
          list.push({
            id: m.userId,
            name: m.name || u?.name || m.email,
            email: m.email || u?.email || '',
            role: m.role || 'member',
            workspacesOwned: (allWorkspaces as any[]).filter(w => w.ownerUserId === m.userId).length,
            workspacesJoined: userJoinedCount.get(m.userId) || 1,
            signedUpAt: u?.createdAt || m.joinedAt || m.createdAt || null,
            lastLoginAt: u?.lastLoginAt || null,
            lastActiveAt: u?.lastActiveAt || null,
            lastTabId,
            lastTabLabel: lastTabId ? (STATIC_TAB_LABELS[lastTabId] || lastTabId) : '',
            loginCount: Number(u?.loginCount || 0)
          });
          membersByWs.set(m.workspaceId, list);
        });

        let activeWorkspaces7d = 0;
        const workspaces = (allWorkspaces as any[]).map(ws => {
          const owner = userById.get(ws.ownerUserId);
          const wsMembersList = membersByWs.get(ws.id) || [];
          const memberCount = wsMembersList.length;
          const lastMs = wsLastActivity.get(ws.id) || (ws.updatedAt ? new Date(ws.updatedAt).getTime() : 0);
          if (lastMs >= d7) activeWorkspaces7d++;
          return {
            id: ws.id,
            name: ws.name,
            slug: ws.slug,
            ownerName: owner?.name || '',
            ownerEmail: owner?.email || ws.ownerUserId,
            memberCount,
            members: wsMembersList,
            taskCount: wsTaskCount.get(ws.id) || 0,
            clickupCount: wsClickupCount.get(ws.id) || 0,
            campaignCount: wsCampaignCount.get(ws.id) || 0,
            docViews: wsDocViewCount.get(ws.id) || 0,
            lastActiveAt: lastMs ? new Date(lastMs).toISOString() : null,
            createdAt: ws.createdAt || null
          };
        });

        const totalTasks = allProducts.length + allIssues.length + allProjects.length;
        const totalMeetings = tarunCount + adminCount + studentMeetCount + amaCount + stakeholderMeetCount;

        return res.status(200).json({
          success: true,
          summary: {
            totalUsers: users.length,
            newUsers7d,
            newUsers30d,
            totalWorkspaces: workspaces.length,
            activeWorkspaces7d,
            pendingInvites: pendingInvitesCount,
            totalTasks,
            totalMeetings,
            totalClickupLinked,
            totalCampaigns: allCampaigns.length,
            totalPublicDocViews: allPublicViews.length
          },
          featureAdoption: [
            { feature: 'Task & Milestone Tracking', workspacesUsing: Array.from(wsTaskCount.keys()).length, totalItems: totalTasks },
            { feature: 'ClickUp 2-Way Sync', workspacesUsing: clickupActiveWs.size, totalItems: totalClickupLinked },
            { feature: 'Campaign Builder', workspacesUsing: campaignActiveWs.size, totalItems: allCampaigns.length },
            { feature: 'Repository Docs', workspacesUsing: repoActiveWs.size, totalItems: allRepoDocs.length },
            { feature: 'Public Doc Sharing', workspacesUsing: Array.from(wsDocViewCount.keys()).length, totalItems: allPublicViews.length },
            { feature: 'Feedback Forms', workspacesUsing: formsActiveWs.size, totalItems: allForms.length }
          ],
          weeklyGrowth,
          users,
          workspaces
        });
      }

      if (action === 'platform-workspace-tabs') {
        const authUser = await resolveAuthenticatedUser(req);
        if (!authUser) return res.status(401).json({ success: false, error: 'Unauthorized' });
        const defaultWs: any = await WorkspaceModel.findOne({ id: DEFAULT_WORKSPACE_ID }).lean();
        const platformAdminEmail = String(process.env.PLATFORM_ADMIN_EMAIL || '').trim().toLowerCase();
        const userEmail = String(authUser.email || '').trim().toLowerCase();
        const isPlatformOwner =
          (platformAdminEmail && userEmail === platformAdminEmail) ||
          (defaultWs && defaultWs.ownerUserId === authUser.id);
        if (!isPlatformOwner) {
          return res.status(403).json({ success: false, error: 'Restricted to platform owner.' });
        }

        const targetWsId = String(url.searchParams.get('wsId') || DEFAULT_WORKSPACE_ID).trim();
        const targetWs: any = await WorkspaceModel.findOne({ id: targetWsId }).lean();
        if (!targetWs) return res.status(404).json({ success: false, error: 'Workspace not found' });
        const targetScope = (f: Record<string, any> = {}) => withWorkspaceFilter(f, targetWs.id);

        const [
          shSetting,
          visitStats,
          products,
          plans,
          projects,
          issues,
          challenges,
          campaigns,
          repoDocs,
          tarunMeetings,
          adminCalls,
          studentMeetings,
          amaSessions,
          stakeholderMeetings,
          contacts,
          speakers,
          deletedProductsCount
        ] = await Promise.all([
          GlobalSettingsModel.findOne(targetScope({ key: 'stakeholderTabs' })).lean(),
          TabVisitStatModel.find({ workspaceId: targetWs.id }).lean(),
          ProductItemModel.find(targetScope(NOT_DELETED_FILTER), 'id notes').lean(),
          PlanItemModel.countDocuments(targetScope(NOT_DELETED_FILTER)),
          StudentProjectModel.countDocuments(targetScope(NOT_DELETED_FILTER)),
          DailyIssueModel.find(targetScope(NOT_DELETED_FILTER), 'id type').lean(),
          ChallengeModel.countDocuments(targetScope(NOT_DELETED_FILTER)),
          CampaignModel.countDocuments(targetScope({})),
          RepoDocModel.countDocuments(targetScope({})),
          TarunSirMeetingModel.countDocuments(targetScope(NOT_DELETED_FILTER)),
          AdminCallModel.countDocuments(targetScope(NOT_DELETED_FILTER)),
          StudentMeetingModel.countDocuments(targetScope(NOT_DELETED_FILTER)),
          AMASessionModel.countDocuments(targetScope(NOT_DELETED_FILTER)),
          StakeholderMeetingModel.find(targetScope(NOT_DELETED_FILTER), 'id tabId').lean(),
          DirectoryContactModel.countDocuments(targetScope({})),
          ConfigSpeakerModel.countDocuments(targetScope({})),
          ProductItemModel.countDocuments(targetScope({ isDeleted: true }))
        ]);

        const { tabs: orderedStakeholderTabs } = getStakeholderTabsFromSettings(shSetting);
        const requestedFeatureTypes = new Set(['Feature Gap', 'Enhancement', 'BUG', 'New Feature', 'Data Needed', 'Term Report/ Transcript']);
        const reqFeaturesCount = (issues as any[]).filter(i => requestedFeatureTypes.has(i.type)).length;
        const dailyNeedsCount = (issues as any[]).length - reqFeaturesCount;

        const validProducts = (products as any[]).filter(p => !String(p.id || '').startsWith('prod-temp-'));
        const tarunTasksCount = validProducts.filter(p => String(p.id || '').startsWith('prod-tarun-')).length;
        const adminTasksCount = validProducts.filter(p => String(p.id || '').startsWith('prod-call-')).length;
        const amaTasksCount = validProducts.filter(p => String(p.id || '').startsWith('prod-ama-')).length;

        const visitMap = new Map<string, { visitCount: number; lastVisitedAt: string | null }>();
        (visitStats as any[]).forEach(v => {
          visitMap.set(v.tabId, {
            visitCount: Number(v.visitCount || 0),
            lastVisitedAt: v.lastVisitedAt ? new Date(v.lastVisitedAt).toISOString() : null
          });
        });

        const buildRow = (id: string, label: string, group: string, taskCount: number | null) => {
          const vs = visitMap.get(id);
          return {
            id,
            label,
            group,
            taskCount,
            visitCount: vs?.visitCount || 0,
            lastVisitedAt: vs?.lastVisitedAt || null
          };
        };

        const stakeholderRows = orderedStakeholderTabs.map((t: any) => {
          if (t.id === 'tarun-meetings') return buildRow(t.id, t.label, 'Meetings & People', tarunMeetings + tarunTasksCount);
          if (t.id === 'admin') return buildRow(t.id, t.label, 'Meetings & People', adminCalls + adminTasksCount);
          if (t.id === 'meetings') return buildRow(t.id, t.label, 'Meetings & People', studentMeetings + amaSessions + amaTasksCount);
          const customMtgCount = (stakeholderMeetings as any[]).filter(m => m.tabId === t.id).length;
          const customTaskCount = validProducts.filter(p => String(p.id || '').startsWith('prod-sh-') && String(p.notes || '').includes(`Tab: ${t.id}`)).length;
          return buildRow(t.id, t.label, 'Meetings & People', customMtgCount + customTaskCount);
        });

        const allTabRows = [
          buildRow('dashboard', 'Dashboard', 'Overview & Planning', null),
          buildRow('my-tasks', 'My Tasks', 'Overview & Planning', null),
          buildRow('plan', 'Sprint Planning', 'Overview & Planning', null),
          buildRow('calendar', 'Calendar View', 'Overview & Planning', null),
          buildRow('analytics', 'Analytics', 'Overview & Planning', null),
          buildRow('product-wise', 'Product Breakdown', 'Product & Intake', validProducts.length),
          buildRow('feature-requests', 'Requested Features', 'Product & Intake', reqFeaturesCount),
          buildRow('issues', 'Daily Needs', 'Product & Intake', dailyNeedsCount),
          buildRow('challenges', 'Challenges Tracker', 'Product & Intake', challenges),
          buildRow('campaigns', 'Campaign Builder', 'Product & Intake', campaigns),
          buildRow('repository', 'Repository', 'Product & Intake', repoDocs),
          ...stakeholderRows,
          buildRow('projects', 'Student Projects', 'Meetings & People', projects),
          buildRow('team', 'Team', 'Meetings & People', speakers),
          buildRow('contacts', 'Contacts Directory', 'Meetings & People', contacts),
          buildRow('deleted', 'Deleted', 'System Settings', deletedProductsCount),
          buildRow('config', 'Configuration', 'System Settings', null)
        ];

        const mostVisitedTab = allTabRows.reduce((best: any, cur: any) => {
          if (cur.visitCount <= 0) return best;
          if (!best || cur.visitCount > best.visitCount) return cur;
          return best;
        }, null);

        return res.status(200).json({
          success: true,
          workspace: { id: targetWs.id, name: targetWs.name },
          mostVisitedTab,
          tabs: allTabRows
        });
      }

      if (action === 'platform-user-journey') {
        const authUser = await resolveAuthenticatedUser(req);
        if (!authUser) {
          return res.status(401).json({ success: false, error: 'Unauthorized' });
        }
        const platformOwnerEmail = String(process.env.PLATFORM_OWNER_EMAIL || 'sharmaakash4299@gmail.com').trim().toLowerCase();
        const defaultWs: any = await WorkspaceModel.findOne({ id: DEFAULT_WORKSPACE_ID }).lean();
        const isPlatformOwner = authUser.email.toLowerCase() === platformOwnerEmail ||
          (defaultWs && defaultWs.ownerUserId === authUser.id);
        if (!isPlatformOwner) {
          return res.status(403).json({ success: false, error: 'Restricted to platform owner.' });
        }

        const targetUserId = String(url.searchParams.get('userId') || '').trim();
        if (!targetUserId) return res.status(400).json({ success: false, error: 'userId is required' });

        const [targetUser, tabStats, recentLogs, allWs] = await Promise.all([
          UserModel.findOne({ id: targetUserId }).lean() as Promise<any>,
          UserTabStatModel.find({ userId: targetUserId }).sort({ lastActivityAt: -1 }).lean() as Promise<any[]>,
          UserActivityLogModel.find({ userId: targetUserId }).sort({ createdAt: -1 }).limit(25).lean() as Promise<any[]>,
          WorkspaceModel.find({}, 'id name').lean() as Promise<any[]>
        ]);

        if (!targetUser) {
          return res.status(404).json({ success: false, error: 'User not found' });
        }

        const wsNameMap = new Map<string, string>();
        allWs.forEach(w => wsNameMap.set(w.id, w.name));

        const wsIds = Array.from(new Set(tabStats.map(t => t.workspaceId).filter(Boolean)));
        const shSettings = wsIds.length
          ? await GlobalSettingsModel.find({ workspaceId: { $in: wsIds }, key: 'stakeholderTabs' }).lean() as any[]
          : [];
        const wsTabLabels = new Map<string, Record<string, string>>();
        shSettings.forEach(s => {
          const { tabs } = getStakeholderTabsFromSettings(s);
          const map: Record<string, string> = {};
          tabs.forEach((t: any) => { map[t.id] = t.label; });
          wsTabLabels.set(s.workspaceId, map);
        });

        const resolveTabLabel = (wsId: string, tabId: string) => {
          if (!tabId) return '';
          return wsTabLabels.get(wsId)?.[tabId] || STATIC_TAB_LABELS[tabId] || tabId;
        };

        const lastWsId = targetUser.lastWorkspaceId || targetUser.lastActiveWorkspaceId || '';
        const lastTabId = targetUser.lastTabId || '';

        return res.status(200).json({
          success: true,
          user: {
            id: targetUser.id,
            name: targetUser.name,
            email: targetUser.email,
            avatarUrl: targetUser.avatarUrl || '',
            signedUpAt: targetUser.createdAt || null,
            lastLoginAt: targetUser.lastLoginAt || null,
            lastActiveAt: targetUser.lastActiveAt || null,
            loginCount: Number(targetUser.loginCount || 0),
            lastWorkspaceId: lastWsId,
            lastWorkspaceName: wsNameMap.get(lastWsId) || '',
            lastTabId,
            lastTabLabel: resolveTabLabel(lastWsId, lastTabId)
          },
          tabsUsed: tabStats.map(t => ({
            workspaceId: t.workspaceId,
            workspaceName: wsNameMap.get(t.workspaceId) || t.workspaceId,
            tabId: t.tabId,
            tabLabel: resolveTabLabel(t.workspaceId, t.tabId),
            visitCount: Number(t.visitCount || 0),
            editCount: Number(t.editCount || 0),
            lastActivityAt: t.lastActivityAt ? new Date(t.lastActivityAt).toISOString() : null
          })),
          recentEvents: recentLogs.map(ev => ({
            eventType: ev.eventType,
            workspaceId: ev.workspaceId || '',
            workspaceName: wsNameMap.get(ev.workspaceId) || '',
            tabId: ev.tabId || '',
            tabLabel: resolveTabLabel(ev.workspaceId, ev.tabId),
            detail: ev.detail || '',
            createdAt: ev.createdAt ? new Date(ev.createdAt).toISOString() : null
          }))
        });
      }

      // 1. Authentication & Workspace Membership Check
      const userId = req.headers['x-user-id'];
      let isAuthenticated = false;
      const host = req.headers.host || '';
      const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
      const authHeader = String(req.headers.authorization || '');

      if (authHeader.startsWith('Bearer ')) {
        const { ctx } = await resolveWorkspaceContext(req, activeWorkspaceId);
        if (ctx) isAuthenticated = true;
      } else if (isLocalhost) {
        isAuthenticated = true;
      } else if (userId) {
        const [speaker, member] = await Promise.all([
          modelsMap['speakers'].findOne(wsScope({ id: userId })).lean(),
          WorkspaceMemberModel.findOne({ workspaceId: activeWorkspaceId, userId }).lean()
        ]);
        if (speaker || member) {
          isAuthenticated = true;
        }
      }

      if (action) {
        if (!isAuthenticated && action !== 'init' && !(isPublicCalendar && action === 'calendar-events') && action !== 'get-public-doc' && action !== 'unreleased-meeting-task-counts') {
          return res.status(401).json({ success: false, error: 'Unauthorized action request.' });
        }

        const getFilterDates = (dateRangeType: string, customStartDate?: string, customEndDate?: string): { start: Date | null; end: Date | null } => {
          const today = new Date();
          today.setHours(23, 59, 59, 999);

          let start: Date | null = null;
          let end: Date | null = null;

          if (dateRangeType === 'all' || !dateRangeType) {
            return { start, end };
          }

          if (dateRangeType === '7days') {
            start = new Date();
            start.setDate(today.getDate() - 7);
            start.setHours(0, 0, 0, 0);
            end = today;
          } else if (dateRangeType === '1month') {
            start = new Date();
            start.setMonth(today.getMonth() - 1);
            start.setHours(0, 0, 0, 0);
            end = today;
          } else if (dateRangeType === '3months') {
            start = new Date();
            start.setMonth(today.getMonth() - 3);
            start.setHours(0, 0, 0, 0);
            end = today;
          } else if (dateRangeType === '1year') {
            start = new Date();
            start.setFullYear(today.getFullYear() - 1);
            start.setHours(0, 0, 0, 0);
            end = today;
          } else if (dateRangeType === 'custom') {
            if (customStartDate) {
              start = new Date(customStartDate);
              start.setHours(0, 0, 0, 0);
            }
            if (customEndDate) {
              end = new Date(customEndDate);
              end.setHours(23, 59, 59, 999);
            }
          }

          return { start, end };
        };

        const isWithinDateRange = (dateStr: string, filterStart: Date | null, filterEnd: Date | null): boolean => {
          if (!filterStart && !filterEnd) return true;
          const parsed = parseDate(dateStr);
          if (!parsed) return false;

          if (filterStart && parsed < filterStart) return false;
          if (filterEnd && parsed > filterEnd) return false;
          return true;
        };

        const isSameStatus = (statusA?: string, statusB?: string): boolean => {
          if (!statusA || !statusB) return (statusA || '').trim() === (statusB || '').trim();
          const cleanA = statusA.toLowerCase().trim();
          const cleanB = statusB.toLowerCase().trim();
          if (cleanA === cleanB) return true;

          const completedGroup = ['completed', 'delivered', 'done', 'closed', 'tested', 'used', 'published'];
          const onHoldGroup = ['cancelled', 'canceled', 'on hold', 'not used'];
          const inProgressGroup = ['in-progress', 'in progress', 'development', 'testing'];
          const ongoingGroup = ['ongoing'];

          if (completedGroup.includes(cleanA) && completedGroup.includes(cleanB)) return true;
          if (onHoldGroup.includes(cleanA) && onHoldGroup.includes(cleanB)) return true;
          if (inProgressGroup.includes(cleanA) && inProgressGroup.includes(cleanB)) return true;
          if (ongoingGroup.includes(cleanA) && ongoingGroup.includes(cleanB)) return true;

          return false;
        };

        const toProductStatus = (status?: string): string => {
          if (!status) return '';
          const cleanStatus = status.toLowerCase();
          if (['completed', 'delivered', 'done', 'closed', 'tested', 'used'].includes(cleanStatus)) return 'Completed';
          if (['cancelled', 'canceled', 'on hold', 'not used'].includes(cleanStatus)) return 'On Hold';
          if (['in-progress', 'in progress', 'development', 'testing'].includes(cleanStatus)) return 'In Progress';
          if (cleanStatus === 'ongoing') return 'Ongoing';
          return status;
        };

        // --- Action Routers ---
        if (action === 'init') {
          const results: Record<string, any[]> = {};
          const allowedKeys = [
            'settings', 'speakers', 'statuses', 'productGroups', 'organizations', 'categories', 'programs', 'cohorts',
            'formConfigs', 'products', 'feedbackSubmissions', 'comments', 'directoryContacts',
            'repoTabs', 'repoDocs', 'challenges', 'stickyNotes',
            'plans', 'projects', 'amaSessions', 'studentMeetings', 'adminCalls', 'tarunSirMeetings', 'stakeholderMeetings',
            'contentItems', 'dailyIssues', 'featureAdoptions', 'releaseNotes'
          ];
          // These collections are independent. Loading them concurrently avoids multiplying
          // database round-trip latency, which is especially noticeable during local
          // development when MongoDB is hosted in a remote region.
          await Promise.all(allowedKeys.map(async (key) => {
            if (key === 'speakers') {
              const rawSpeakers = await modelsMap[key].find(wsScope({})).lean();
              results[key] = rawSpeakers.map((s: any) => {
                const copy = { ...s };
                delete copy.password;
                return copy;
              });
            } else if (key === 'settings') {
              const rawSettings = await modelsMap[key].find(wsScope({})).lean();
              results[key] = rawSettings.map((s: any) => {
                if (s.key === 'clickupApiKey' || s.key === 'geminiApiKey') {
                  return { ...s, value: s.value ? '••••••••' : '' };
                }
                return s;
              });
            } else if (key === 'stickyNotes') {
              results[key] = await modelsMap[key].find(wsScope({ userId: userId || '', completed: false })).lean();
              results['stickyNotesCompletedCount'] = [{ count: await modelsMap[key].countDocuments(wsScope({ userId: userId || '', completed: true })) }] as any;
            } else {
              const baseFilter = SOFT_DELETE_TYPES.has(key) ? NOT_DELETED_FILTER : {};
              const rawItems = await modelsMap[key].find(wsScope(baseFilter)).lean();
              if (key === 'products') {
                results[key] = rawItems.map((item: any) => {
                  const hasLink = item.taskLink && item.taskLink.trim() !== '';
                  return {
                    ...item,
                    id: item.id || String(item._id),
                    clickupStatus: hasLink ? (item.clickupStatus || '') : '',
                    clickupAssignee: hasLink ? (item.clickupAssignee || '') : '',
                    clickupSubtasksCount: hasLink ? (item.clickupSubtasksCount || 0) : 0
                  };
                });
              } else if (key === 'projects' || key === 'plans' || key === 'contentItems' || key === 'dailyIssues' || key === 'studentMeetings') {
                results[key] = rawItems.map((item: any) => {
                  const hasLink = key === 'plans'
                    ? (item.link && item.link.trim() !== '')
                    : key === 'contentItems'
                      ? (item.draftLink && item.draftLink.trim() !== '')
                      : (item.taskLink && item.taskLink.trim() !== '');
                  const formatted = {
                    ...item,
                    id: item.id || String(item._id)
                  };
                  if (!hasLink) {
                    formatted.clickupStatus = '';
                    formatted.clickupAssignee = '';
                    formatted.clickupSubtasksCount = 0;
                  }
                  return formatted;
                });
              } else if (key === 'organizations' || key === 'categories' || key === 'programs' || key === 'cohorts') {
                results[key] = [...rawItems].sort((a: any, b: any) => (a.order || 0) - (b.order || 0));
              } else {
                results[key] = rawItems.map((item: any) => ({
                  ...item,
                  id: item.id || String(item._id)
                }));
              }
            }
          }));
          // Auto-seed MU & TETR organizations if none exist, and link unmapped MU / TETR categories
          if (!results['organizations'] || results['organizations'].length === 0) {
            await Promise.all([
              ConfigOrganizationModel.findOneAndUpdate(
                { id: 'org-mu' },
                { $setOnInsert: { id: 'org-mu', name: 'MU', order: 0, active: true } },
                { upsert: true, new: true }
              ),
              ConfigOrganizationModel.findOneAndUpdate(
                { id: 'org-tetr' },
                { $setOnInsert: { id: 'org-tetr', name: 'TETR', order: 1, active: true } },
                { upsert: true, new: true }
              )
            ]);
            const seededOrgs = await ConfigOrganizationModel.find({}).lean();
            results['organizations'] = [...seededOrgs].sort((a: any, b: any) => (a.order || 0) - (b.order || 0));
          }
          const muOrg = (results['organizations'] || []).find((o: any) => String(o.name || '').trim().toLowerCase() === 'mu');
          const tetrOrg = (results['organizations'] || []).find((o: any) => String(o.name || '').trim().toLowerCase() === 'tetr');
          if ((muOrg || tetrOrg) && Array.isArray(results['categories'])) {
            const muIds: string[] = [];
            const tetrIds: string[] = [];
            results['categories'] = results['categories'].map((cat: any) => {
              if (cat.organizationId) return cat;
              const nm = String(cat.name || '').trim();
              if (muOrg && /^mu(\s*-|\s+|$)/i.test(nm)) {
                muIds.push(cat.id);
                return { ...cat, organizationId: muOrg.id };
              }
              if (tetrOrg && /^tetr(\s*-|\s+|$)/i.test(nm)) {
                tetrIds.push(cat.id);
                return { ...cat, organizationId: tetrOrg.id };
              }
              return cat;
            });
            if (muIds.length > 0 && muOrg) {
              await ConfigCategoryModel.updateMany({ id: { $in: muIds } }, { $set: { organizationId: muOrg.id } });
            }
            if (tetrIds.length > 0 && tetrOrg) {
              await ConfigCategoryModel.updateMany({ id: { $in: tetrIds } }, { $set: { organizationId: tetrOrg.id } });
            }
          }
          return res.status(200).json({ success: true, data: results });
        }

        if (action === 'completed-sticky-notes') {
          const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
          const limit = Math.max(1, parseInt(url.searchParams.get('limit') || '5', 10));
          const skip = (page - 1) * limit;

          const filter = {
            userId: userId || '',
            completed: true
          };

          const [notes, total] = await Promise.all([
            modelsMap['stickyNotes'].find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
            modelsMap['stickyNotes'].countDocuments(filter)
          ]);

          return res.status(200).json({
            success: true,
            data: notes,
            total,
            page,
            limit
          });
        }

        if (action === 'suggest-similar') {
          const query = url.searchParams.get('query') || '';
          const excludeId = url.searchParams.get('excludeId') || '';
          const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
          const pageSize = 5;
          const skip = (page - 1) * pageSize;

          if (!query.trim() || query.trim().length < 3) {
            return res.status(200).json({ success: true, data: [], total: 0, page: 1, pageSize });
          }

          const filter: any = {
            id: { $ne: excludeId, $not: /^prod-temp-/ },
            feature: { $regex: query, $options: 'i' }
          };

          const [similar, total] = await Promise.all([
            ProductItemModel.find(filter, 'id feature product status clickupStatus taskLink deadline productDeadline finalRelease notes finalReleaseCompleted').skip(skip).limit(pageSize).lean(),
            ProductItemModel.countDocuments(filter)
          ]);

          return res.status(200).json({
            success: true,
            data: similar.map((item: any) => ({
              ...item,
              id: item.id || String(item._id)
            })),
            total,
            page,
            pageSize
          });
        }

        if (action === 'unreleased-meeting-task-counts') {
          const ProductItem = modelsMap['products'];
          const DailyIssue = modelsMap['dailyIssues'];
          const completedStatuses = ['Delivered', 'Completed', 'Done', 'Closed', 'Released', 'delivered', 'completed', 'done', 'closed', 'released'];
          const unreleasedCondition = {
            id: { $not: /^prod-temp-/ },
            finalReleaseCompleted: { $ne: true },
            status: { $nin: completedStatuses },
            ...NOT_DELETED_FILTER
          };
          const dailyIssueUnreleasedCondition = {
            finalReleaseCompleted: { $ne: true },
            status: { $nin: completedStatuses },
            ...NOT_DELETED_FILTER
          };
          const requestedFeatureTypes = ['Feature Gap', 'Enhancement', 'BUG', 'New Feature', 'Data Needed', 'Term Report/ Transcript'];

          const tarunQuery = {
            ...unreleasedCondition,
            $and: [
              {
                $or: [
                  { id: /^prod-tarun-/ },
                  { notes: /Tarun Sir Meeting ID:/i }
                ]
              },
              { id: { $not: /^prod-ama-/ } },
              { id: { $not: /^prod-call-/ } }
            ]
          };

          const studentQuery = {
            ...unreleasedCondition,
            $and: [
              {
                $or: [
                  { id: /^prod-ama-/ },
                  { notes: /AMA Session ID:/i }
                ]
              },
              { id: { $not: /^prod-tarun-/ } },
              { id: { $not: /^prod-call-/ } }
            ]
          };

          const adminQuery = {
            ...unreleasedCondition,
            $and: [
              {
                $or: [
                  { id: /^prod-call-/ },
                  { notes: /Admin Call ID:/i }
                ]
              },
              { id: { $not: /^prod-ama-/ } },
              { id: { $not: /^prod-tarun-/ } }
            ]
          };

          const [tarunCount, studentCount, adminCount, dailyIssuesCount, requestedFeaturesCount, challengesCount, campaignsCount, calProducts, calProjects, calIssues, calMeetings] = await Promise.all([
            ProductItem.countDocuments(tarunQuery),
            ProductItem.countDocuments(studentQuery),
            ProductItem.countDocuments(adminQuery),
            DailyIssue.countDocuments({
              ...dailyIssueUnreleasedCondition,
              type: { $nin: requestedFeatureTypes }
            }),
            DailyIssue.countDocuments({
              ...dailyIssueUnreleasedCondition,
              type: { $in: requestedFeatureTypes }
            }),
            ChallengeModel.countDocuments({
              ...NOT_DELETED_FILTER,
              status: { $nin: ['Solved', 'solved', 'Completed', 'completed', 'Closed', 'closed'] }
            }),
            CampaignModel.countDocuments({
              status: { $nin: ['Completed', 'completed', 'Cancelled', 'cancelled'] }
            }),
            ProductItemModel.find(
              { ...NOT_DELETED_FILTER, finalReleaseCompleted: { $ne: true }, status: { $nin: completedStatuses } },
              'productDeadline productDeadlineCompleted uiux uiuxCompleted review reviewCompleted deadline deadlineCompleted finalRelease finalReleaseCompleted'
            ).lean(),
            StudentProjectModel.find(
              { ...NOT_DELETED_FILTER, finalReleaseCompleted: { $ne: true }, status: { $nin: completedStatuses } },
              'productDeadline productDeadlineCompleted uiux uiuxCompleted review reviewCompleted deadline deadlineCompleted finalRelease finalReleaseCompleted'
            ).lean(),
            DailyIssueModel.find(
              { ...NOT_DELETED_FILTER, finalReleaseCompleted: { $ne: true }, status: { $nin: completedStatuses } },
              'productDeadline productDeadlineCompleted uiux uiuxCompleted review reviewCompleted deadline deadlineCompleted finalRelease finalReleaseCompleted'
            ).lean(),
            StudentMeetingModel.find(
              { ...NOT_DELETED_FILTER, finalReleaseCompleted: { $ne: true }, status: { $nin: completedStatuses } },
              'productDeadline productDeadlineCompleted uiux uiuxCompleted review reviewCompleted deadline deadlineCompleted finalRelease finalReleaseCompleted'
            ).lean()
          ]);

          const nowCal = new Date();
          const todayCalIso = `${nowCal.getFullYear()}-${String(nowCal.getMonth() + 1).padStart(2, '0')}-${String(nowCal.getDate()).padStart(2, '0')}`;
          const toCalIso = (val?: string): string => {
            if (!val) return '';
            const s = String(val).trim();
            if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
            const d = new Date(s);
            if (isNaN(d.getTime())) return '';
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          };
          let calendarOverdueCount = 0;
          [...calProducts, ...calProjects, ...calIssues, ...calMeetings].forEach((doc: any) => {
            const checks: Array<[string, boolean]> = [
              [doc.productDeadline, doc.productDeadlineCompleted],
              [doc.uiux, doc.uiuxCompleted],
              [doc.review, doc.reviewCompleted],
              [doc.deadline, doc.deadlineCompleted],
              [doc.finalRelease, doc.finalReleaseCompleted]
            ];
            const hasOverdue = checks.some(([d, done]) => {
              if (!d || done) return false;
              const iso = toCalIso(d);
              return Boolean(iso && iso < todayCalIso);
            });
            if (hasOverdue) calendarOverdueCount++;
          });

          return res.status(200).json({
            success: true,
            counts: {
              'tarun-meetings': tarunCount,
              'meetings': studentCount,
              'admin': adminCount,
              'issues': dailyIssuesCount,
              'feature-requests': requestedFeaturesCount,
              'calendar': calendarOverdueCount,
              'challenges': challengesCount,
              'campaigns': campaignsCount
            }
          });
        }

        if (action === 'deleted-items') {
          const [products, plans, projects, amaSessions, studentMeetings, adminCalls, tarunSirMeetings, stakeholderMeetings, contentItems, dailyIssues, challenges, stakeholderSetting] = await Promise.all([
            ProductItemModel.find(wsScope({ isDeleted: true })).lean(),
            PlanItemModel.find(wsScope({ isDeleted: true })).lean(),
            StudentProjectModel.find(wsScope({ isDeleted: true })).lean(),
            AMASessionModel.find(wsScope({ isDeleted: true })).lean(),
            StudentMeetingModel.find(wsScope({ isDeleted: true })).lean(),
            AdminCallModel.find(wsScope({ isDeleted: true })).lean(),
            TarunSirMeetingModel.find(wsScope({ isDeleted: true })).lean(),
            StakeholderMeetingModel.find(wsScope({ isDeleted: true })).lean(),
            ContentItemModel.find(wsScope({ isDeleted: true })).lean(),
            DailyIssueModel.find(wsScope({ isDeleted: true })).lean(),
            ChallengeModel.find(wsScope({ isDeleted: true })).lean(),
            GlobalSettingsModel.findOne(wsScope({ key: 'stakeholderTabs' })).lean()
          ]);
          const { labelMap: stakeholderLabels } = getStakeholderTabsFromSettings(stakeholderSetting);

          const mapRow = (collectionType: string, source: string, title: string, item: any) => ({
            id: item.id || String(item._id),
            collectionType,
            source,
            title: title || '(Untitled)',
            product: item.product || '',
            poc: item.poc || item.adminPoc || item.speaker || '',
            status: item.status || '',
            clickupStatus: item.clickupStatus || '',
            deletedAt: item.deletedAt || item.updatedAt || '',
            deletedBy: item.deletedBy || ''
          });

          const list = [
            ...products.map((i: any) => {
              const src = getProductSourceLabel(i, stakeholderLabels);
              return mapRow('products', src, i.feature, i);
            }),
            ...plans.map((i: any) => mapRow('plans', 'Sprint Planning', i.task, i)),
            ...projects.map((i: any) => mapRow('projects', 'Student Projects', i.title, i)),
            ...amaSessions.map((i: any) => mapRow('amaSessions', `${stakeholderLabels['meetings'] || 'Stakeholder 3'} (Session)`, i.topic || i.cohort, i)),
            ...studentMeetings.map((i: any) => mapRow('studentMeetings', stakeholderLabels['meetings'] || 'Stakeholder 3', i.summary || i.cohort, i)),
            ...adminCalls.map((i: any) => mapRow('adminCalls', `${stakeholderLabels['admin'] || 'Stakeholder 2'} (Call)`, i.cohortTopic, i)),
            ...tarunSirMeetings.map((i: any) => mapRow('tarunSirMeetings', stakeholderLabels['tarun-meetings'] || 'Stakeholder 1', i.cohortTopic, i)),
            ...stakeholderMeetings.map((i: any) => mapRow('stakeholderMeetings', stakeholderLabels[i.tabId] || 'Stakeholder Meetings', i.cohortTopic || i.topic, i)),
            ...contentItems.map((i: any) => mapRow('contentItems', 'Content Pipeline', i.module, i)),
            ...dailyIssues.map((i: any) => {
              const isReq = ['Feature Gap', 'Enhancement', 'BUG', 'New Feature', 'Data Needed', 'Term Report/ Transcript'].includes(i.type);
              return mapRow('dailyIssues', isReq ? 'Requested Features' : 'Daily Needs', i.module || i.issues, i);
            }),
            ...challenges.map((i: any) => mapRow('challenges', 'Challenges Tracker', i.title, i))
          ];

          list.sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)));
          return res.status(200).json({ success: true, data: list });
        }

        if (action === 'analytics-data' || action === 'analytics-list') {
          const [productsRaw, projectsRaw, contentRaw, issuesRaw, meetingsRaw, amaSessionsRaw, adminCallsRaw, tarunSirMeetingsRaw, stakeholderMeetingsRaw, rawSettings, campaignsRaw, cuStatusHistoryRaw] = await Promise.all([
            ProductItemModel.find(wsScope(NOT_DELETED_FILTER), 'id feature product poc clickupAssignee status clickupStatus priority raisedByTarunSir blocker blockers createdAt productDeadline productDeadlineCompleted uiux uiuxCompleted review reviewCompleted deadline deadlineCompleted finalRelease finalReleaseCompleted finalReleaseCancelled committedDate productDeadlinePoc uiuxPoc reviewPoc deadlinePoc finalReleasePoc notes').lean(),
            StudentProjectModel.find(wsScope(NOT_DELETED_FILTER), 'id title product poc clickupAssignee status clickupStatus priority raisedByTarunSir blocker blockers createdAt productDeadline productDeadlineCompleted uiux uiuxCompleted review reviewCompleted deadline deadlineCompleted finalRelease finalReleaseCompleted finalReleaseCancelled committedDate productDeadlinePoc uiuxPoc reviewPoc deadlinePoc finalReleasePoc').lean(),
            Promise.resolve([]),
            DailyIssueModel.find(wsScope(NOT_DELETED_FILTER), 'id module issues product poc clickupAssignee status clickupStatus coachlmsStatus priority raisedByTarunSir blocker blockers type createdAt productDeadline productDeadlineCompleted uiux uiuxCompleted review reviewCompleted deadline deadlineCompleted finalRelease finalReleaseCompleted finalReleaseCancelled committedDate productDeadlinePoc uiuxPoc reviewPoc deadlinePoc finalReleasePoc').lean(),
            StudentMeetingModel.find(wsScope(NOT_DELETED_FILTER), 'id summary cohort product poc clickupAssignee status clickupStatus priority raisedByTarunSir blocker blockers createdAt productDeadline productDeadlineCompleted uiux uiuxCompleted review reviewCompleted deadline deadlineCompleted finalRelease finalReleaseCompleted finalReleaseCancelled committedDate productDeadlinePoc uiuxPoc reviewPoc deadlinePoc finalReleasePoc').lean(),
            AMASessionModel.find(wsScope(NOT_DELETED_FILTER), 'id').lean(),
            AdminCallModel.find(wsScope(NOT_DELETED_FILTER), 'id').lean(),
            TarunSirMeetingModel.find(wsScope(NOT_DELETED_FILTER), 'id').lean(),
            StakeholderMeetingModel.find(wsScope(NOT_DELETED_FILTER), 'id tabId').lean(),
            GlobalSettingsModel.find(wsScope({ key: { $in: ['workingDays', 'holidays', 'workingHoursPerDay', 'stakeholderTabs'] } })).lean(),
            CampaignModel.find(wsScope({}), 'id name channel ownerName sentTo recipientProgress sentDate trackingDays viewsCount viewsUpdatedAt').lean(),
            ChangeHistoryModel.aggregate([
              { $match: wsScope({ fieldName: 'clickupStatus' }) },
              { $sort: { createdAt: -1 } },
              { $group: { _id: '$itemId', statusChangedAt: { $first: '$createdAt' } } }
            ])
          ]);
          const { tabs: orderedStakeholderTabs, labelMap: stakeholderLabels } = getStakeholderTabsFromSettings(rawSettings);
          const statusChangedMap = new Map<string, string>();
          (cuStatusHistoryRaw as any[]).forEach(h => {
            if (h?._id && h?.statusChangedAt) {
              const d = new Date(h.statusChangedAt);
              if (!isNaN(d.getTime())) {
                statusChangedMap.set(
                  String(h._id),
                  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
                );
              }
            }
          });
          const amaIdSet = new Set(amaSessionsRaw.map((a: any) => a.id || String(a._id)));
          const callIdSet = new Set(adminCallsRaw.map((c: any) => c.id || String(c._id)));
          const tarunIdSet = new Set(tarunSirMeetingsRaw.map((t: any) => t.id || String(t._id)));
          const stakeholderIdSet = new Set(stakeholderMeetingsRaw.map((s: any) => s.id || String(s._id)));

          let workingDaysList: number[] = [1, 2, 3, 4, 5];
          let holidayDatesSet = new Set<string>();
          const holidayRecurringMMDDSet = new Set<string>();
          let workingHoursPerDayVal = 8;
          (rawSettings as any[]).forEach(s => {
            if (s.key === 'workingDays') {
              try {
                const parsed = JSON.parse(s.value || '[]');
                if (Array.isArray(parsed)) workingDaysList = parsed;
              } catch { }
            } else if (s.key === 'holidays') {
              try {
                const parsed = JSON.parse(s.value || '[]');
                if (Array.isArray(parsed)) {
                  parsed.forEach((h: any) => {
                    if (h?.date) {
                      const iso = String(h.date).slice(0, 10);
                      holidayDatesSet.add(iso);
                      if (h?.recurring && iso.length >= 10) {
                        holidayRecurringMMDDSet.add(iso.slice(5, 10));
                      }
                    }
                  });
                }
              } catch { }
            } else if (s.key === 'workingHoursPerDay') {
              const parsed = parseFloat(s.value || '');
              if (Number.isFinite(parsed) && parsed > 0) workingHoursPerDayVal = parsed;
            }
          });
          const workingDaysSet = new Set(workingDaysList);

          const toIsoYMD = (d: Date): string =>
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

          const toIsoStringDate = (val?: string): string => {
            if (!val) return '';
            const d = parseDate(val);
            return d ? toIsoYMD(d) : '';
          };

          const getWorkingDaysDiffServer = (s1?: string, s2?: string): number | null => {
            if (!s1 || !s2) return null;
            const d1 = parseDate(s1);
            const d2 = parseDate(s2);
            if (!d1 || !d2) return null;
            d1.setHours(12, 0, 0, 0);
            d2.setHours(12, 0, 0, 0);
            if (toIsoYMD(d1) === toIsoYMD(d2)) return 0;
            const forward = d2 > d1;
            const start = forward ? d1 : d2;
            const end = forward ? d2 : d1;
            let count = 0;
            const cursor = new Date(start.getTime());
            cursor.setDate(cursor.getDate() + 1);
            let guard = 0;
            while (cursor <= end && guard < 3650) {
              const iso = toIsoYMD(cursor);
              if (workingDaysSet.has(cursor.getDay()) && !holidayDatesSet.has(iso) && !holidayRecurringMMDDSet.has(iso.slice(5))) {
                count++;
              }
              cursor.setDate(cursor.getDate() + 1);
              guard++;
            }
            return forward ? count : -count;
          };

          const mapAnalyticsItem = (source: string, title: string, item: any) => ({
            id: item.id || String(item._id),
            title: title || '',
            source,
            product: item.product || '',
            poc: item.poc || '',
            clickupAssignee: item.clickupAssignee || '',
            status: item.status || '',
            clickupStatus: item.clickupStatus || '',
            priority: item.priority || '',
            raisedByTarunSir: !!item.raisedByTarunSir,
            hasBlocker: Boolean((item.blocker && String(item.blocker).trim()) || (Array.isArray(item.blockers) && item.blockers.some((b: any) => !b.resolved))),
            createdAt: item.createdAt || '',
            productDeadline: item.productDeadline || '',
            productDeadlineCompleted: !!item.productDeadlineCompleted,
            uiux: item.uiux || '',
            uiuxCompleted: !!item.uiuxCompleted,
            review: item.review || '',
            reviewCompleted: !!item.reviewCompleted,
            deadline: item.deadline || '',
            deadlineCompleted: !!item.deadlineCompleted,
            finalRelease: item.finalRelease || item.publishDate || '',
            finalReleaseCompleted: !!item.finalReleaseCompleted,
            finalReleaseCancelled: !!item.finalReleaseCancelled,
            committedDate: item.committedDate || '',
            productDeadlinePoc: item.productDeadlinePoc || '',
            uiuxPoc: item.uiuxPoc || '',
            reviewPoc: item.reviewPoc || '',
            deadlinePoc: item.deadlinePoc || '',
            finalReleasePoc: item.finalReleasePoc || ''
          });

          const requestedFeatureTypes = ['Feature Gap', 'Enhancement', 'BUG', 'New Feature', 'Data Needed', 'Term Report/ Transcript'];
          const allItems = [
            ...productsRaw
              .filter((p: any) => {
                const id = String(p.id || p._id);
                if (id.startsWith('prod-temp-')) return false;
                if (id.startsWith('prod-ama-')) {
                  const m = p.notes && String(p.notes).match(/AMA Session ID:\s*([^\s,;\]]+)/);
                  if (!m || !m[1] || !amaIdSet.has(m[1])) return false;
                }
                if (id.startsWith('prod-call-')) {
                  const m = p.notes && String(p.notes).match(/Admin Call ID:\s*([^\s,;\]]+)/);
                  if (!m || !m[1] || !callIdSet.has(m[1])) return false;
                }
                if (id.startsWith('prod-tarun-')) {
                  const m = p.notes && String(p.notes).match(/Tarun Sir Meeting ID:\s*([^\s,;\]]+)/);
                  if (!m || !m[1] || !tarunIdSet.has(m[1])) return false;
                }
                if (id.startsWith('prod-sh-')) {
                  const m = p.notes && String(p.notes).match(/Stakeholder Meeting ID:\s*([^\s,;\]]+)/);
                  if (!m || !m[1] || !stakeholderIdSet.has(m[1])) return false;
                }
                return true;
              })
              .map((p: any) => {
                const src = getProductSourceLabel(p, stakeholderLabels);
                return mapAnalyticsItem(src, p.feature, p);
              }),
            ...projectsRaw.map((p: any) => mapAnalyticsItem('Student Projects', p.title, p)),
            ...contentRaw.map((c: any) => mapAnalyticsItem('Content Pipeline', c.module, c)),
            ...issuesRaw.map((i: any) => {
              const src = requestedFeatureTypes.includes(i.type)
                ? (i.type === 'BUG' ? 'Requested Features (Bugs)' : 'Requested Features (Features)')
                : (i.type === 'Improvement' ? 'Daily Needs (Improvements)' : 'Daily Needs (Bugs)');
              return mapAnalyticsItem(src, i.module || i.issues, i);
            }),
            ...meetingsRaw.map((m: any) => mapAnalyticsItem(stakeholderLabels['meetings'] || 'Stakeholder 3', m.summary || m.cohort, m))
          ];

          const SOURCE_SIDEBAR_ORDER = [
            'Product Breakdown',
            'Priority Requests',
            'Requested Features (Features)',
            'Requested Features (Bugs)',
            'Daily Needs (Bugs)',
            'Daily Needs (Improvements)',
            ...orderedStakeholderTabs.map((t: any) => t.label),
            'Student Projects'
          ];
          const compareBySidebarOrder = (aName: string, bName: string) => {
            const ia = SOURCE_SIDEBAR_ORDER.indexOf(aName);
            const ib = SOURCE_SIDEBAR_ORDER.indexOf(bName);
            if (ia !== -1 && ib !== -1) return ia - ib;
            if (ia !== -1) return -1;
            if (ib !== -1) return 1;
            return aName.localeCompare(bName);
          };

          const sourcesList = Array.from(new Set(allItems.map(i => i.source).filter(Boolean))).sort(compareBySidebarOrder);

          // Apply top-bar filters
          const datePreset = url.searchParams.get('datePreset') || 'all';
          const customStartDate = url.searchParams.get('startDate') || '';
          const customEndDate = url.searchParams.get('endDate') || '';
          const productFilter = url.searchParams.get('product') || 'All';
          const sourceFilter = url.searchParams.get('source') || 'All';
          const superPriorityOnly = url.searchParams.get('superPriority') === 'true';
          const search = (url.searchParams.get('search') || '').trim().toLowerCase();

          const now = new Date();
          let dateCutoffIso = '';
          let dateEndIso = '';
          if (datePreset === '7d') {
            const d = new Date(now);
            d.setDate(d.getDate() - 7);
            dateCutoffIso = toIsoYMD(d);
          } else if (datePreset === '30d') {
            const d = new Date(now);
            d.setDate(d.getDate() - 30);
            dateCutoffIso = toIsoYMD(d);
          } else if (datePreset === '90d') {
            const d = new Date(now);
            d.setDate(d.getDate() - 90);
            dateCutoffIso = toIsoYMD(d);
          } else if (datePreset === 'this-month') {
            dateCutoffIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
          } else if (datePreset === 'custom') {
            dateCutoffIso = toIsoStringDate(customStartDate);
            dateEndIso = toIsoStringDate(customEndDate);
          }

          const todayIso = toIsoYMD(now);
          const isReleased = (item: any) => {
            if (item.finalReleaseCompleted) return true;
            const s = (item.status || '').trim().toLowerCase();
            return ['completed', 'delivered', 'done', 'closed', 'released'].includes(s);
          };
          const isCancelled = (item: any) => Boolean(item.finalReleaseCancelled);
          const isOverdue = (item: any) => {
            if (isReleased(item) || isCancelled(item)) return false;
            const checks: Array<[string, boolean]> = [
              [item.productDeadline, item.productDeadlineCompleted],
              [item.uiux, item.uiuxCompleted],
              [item.review, item.reviewCompleted],
              [item.deadline, item.deadlineCompleted],
              [item.finalRelease, item.finalReleaseCompleted]
            ];
            return checks.some(([d, done]) => {
              if (!d || done) return false;
              const iso = toIsoStringDate(d);
              return Boolean(iso && iso < todayIso);
            });
          };

          const filtered = allItems.filter(item => {
            if (productFilter !== 'All' && (item.product || 'No Product Group') !== productFilter) return false;
            if (sourceFilter !== 'All' && item.source !== sourceFilter) return false;
            if (superPriorityOnly && !item.raisedByTarunSir) return false;
            if (search && !item.title.toLowerCase().includes(search) && !item.poc.toLowerCase().includes(search) && !item.clickupAssignee.toLowerCase().includes(search)) {
              return false;
            }
            if (dateCutoffIso || dateEndIso) {
              const createdIso = toIsoStringDate(item.createdAt);
              const releaseIso = toIsoStringDate(item.finalRelease);
              const relevantIso = releaseIso || createdIso;
              if (!relevantIso) return false;
              if (dateCutoffIso && relevantIso < dateCutoffIso) return false;
              if (dateEndIso && relevantIso > dateEndIso) return false;
            }
            return true;
          });

          const campaignMatchesFilters = (c: any): boolean => {
            if (search) {
              const hay = [c.name, c.channel, c.ownerName, ...(c.sentTo || [])].join(' ').toLowerCase();
              if (!hay.includes(search)) return false;
            }
            if (dateCutoffIso || dateEndIso) {
              const sentIso = toIsoStringDate(c.sentDate);
              if (!sentIso) return false;
              if (dateCutoffIso && sentIso < dateCutoffIso) return false;
              if (dateEndIso && sentIso > dateEndIso) return false;
            }
            return true;
          };

          if (action === 'analytics-list') {
            const bucket = url.searchParams.get('bucket') || 'all';
            const ageRange = url.searchParams.get('ageRange') || '';
            const campaignFilter = url.searchParams.get('campaignFilter') || '';
            const campaignRecipient = url.searchParams.get('campaignRecipient') || '';
            const campaignChannel = url.searchParams.get('campaignChannel') || '';
            const rowProduct = url.searchParams.get('rowProduct') || '';
            const rowSource = url.searchParams.get('rowSource') || '';
            const rowAssignee = url.searchParams.get('rowAssignee') || '';
            const rowMilestonePoc = url.searchParams.get('rowMilestonePoc') || '';
            const milestoneFilter = url.searchParams.get('milestoneFilter') || 'assigned';
            const rowClickupStatus = url.searchParams.get('rowClickupStatus') || '';
            const stageIndexStr = url.searchParams.get('stageIndex');
            const weekStart = url.searchParams.get('weekStart') || '';
            const weekEnd = url.searchParams.get('weekEnd') || '';
            const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
            const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit') || '25', 10)));

            if (bucket === 'campaigns') {
              const filteredCampaigns = (campaignsRaw as any[]).filter(c => {
                if (!campaignMatchesFilters(c)) return false;
                if (campaignChannel) {
                  const ch = String(c.channel || '').trim() || 'Uncategorized';
                  if (ch.toLowerCase() !== campaignChannel.toLowerCase()) return false;
                }
                if (campaignRecipient) {
                  const recs = Array.isArray(c.sentTo) ? c.sentTo : [];
                  if (!recs.some((r: string) => r.toLowerCase() === campaignRecipient.toLowerCase())) return false;
                }
                if (campaignFilter === 'tracking-active' || campaignFilter === 'tracking-completed') {
                  const sentIso = toIsoStringDate(c.sentDate);
                  if (!sentIso) return false;
                  const sDate = parseDate(sentIso);
                  if (!sDate) return false;
                  const days = Math.max(1, Number(c.trackingDays) || 7);
                  const elapsed = Math.floor((now.getTime() - sDate.getTime()) / 86_400_000) + 1;
                  const isActiveWindow = elapsed >= 1 && elapsed <= days;
                  if (campaignFilter === 'tracking-active' && !isActiveWindow) return false;
                  if (campaignFilter === 'tracking-completed' && elapsed <= days) return false;
                }
                return true;
              }).map(c => {
                const recs: string[] = Array.isArray(c.sentTo) ? c.sentTo : [];
                const prog: any[] = Array.isArray(c.recipientProgress) ? c.recipientProgress : [];
                const doneCount = recs.filter(r => prog.find(p => p?.recipient?.toLowerCase() === r.toLowerCase())?.done).length;
                return {
                  id: c.id,
                  feature: c.name,
                  source: c.channel ? `Campaign · ${c.channel} (${doneCount}/${recs.length} done)` : `Campaign (${doneCount}/${recs.length} done)`,
                  product: recs.join(', ') || 'No recipients',
                  status: c.viewsCount ? `${c.viewsCount} views` : '0 views',
                  clickupStatus: c.sentDate ? `Sent ${toIsoStringDate(c.sentDate)}` : 'Not sent',
                  poc: c.ownerName || '—',
                  clickupAssignee: '',
                  finalRelease: c.trackingDays ? `${c.trackingDays}d window` : '7d window'
                };
              });
              const totalItems = filteredCampaigns.length;
              const totalPages = Math.ceil(totalItems / limit) || 1;
              const activePage = Math.min(page, totalPages);
              const startIndex = (activePage - 1) * limit;
              return res.status(200).json({
                success: true,
                data: filteredCampaigns.slice(startIndex, startIndex + limit),
                totalItems,
                totalPages,
                page: activePage
              });
            }

            const matching = filtered.filter(item => {
              if (rowProduct && (item.product || 'No Product Group') !== rowProduct) return false;
              if (rowSource && item.source !== rowSource) return false;
              if (rowAssignee) {
                const rawAssignees = (item.clickupAssignee || item.poc || '').trim();
                const parts = rawAssignees
                  ? rawAssignees.split(',').map((s: string) => s.trim()).filter(Boolean)
                  : ['Unassigned'];
                if (!parts.includes(rowAssignee)) return false;
              }
              if (rowClickupStatus) {
                if (isReleased(item) || isCancelled(item)) return false;
                const cuKey = (item.clickupStatus || '').trim().toUpperCase() || 'NO CLICKUP STATUS';
                if (cuKey !== rowClickupStatus) return false;
              }

              if (bucket === 'active') return !isReleased(item) && !isCancelled(item);
              if (bucket === 'released') return isReleased(item);
              if (bucket === 'cancelled') return !isReleased(item) && isCancelled(item);
              if (bucket === 'overdue') return isOverdue(item);
              if (bucket === 'blockers') return !isReleased(item) && !isCancelled(item) && item.hasBlocker;
              if (bucket === 'on-time') {
                if (!isReleased(item) || !item.finalRelease || !item.committedDate) return false;
                const rIso = toIsoStringDate(item.finalRelease);
                const cIso = toIsoStringDate(item.committedDate);
                return Boolean(rIso && cIso && rIso <= cIso);
              }
              if (bucket === 'cycle') {
                const endDate = item.finalRelease || item.committedDate;
                if (!item.createdAt || !endDate) return false;
                const d = getWorkingDaysDiffServer(item.createdAt, endDate);
                return d !== null && d >= 0;
              }
              if (bucket === 'stage' && stageIndexStr !== null) {
                const idx = parseInt(stageIndexStr, 10);
                const pairs: Array<[string, string]> = [
                  [item.createdAt, item.productDeadline],
                  [item.productDeadline || item.createdAt, item.uiux],
                  [item.uiux || item.productDeadline || item.createdAt, item.review],
                  [item.review || item.uiux || item.productDeadline || item.createdAt, item.deadline],
                  [item.deadline || item.review || item.uiux || item.productDeadline || item.createdAt, item.finalRelease]
                ];
                const pair = pairs[idx];
                if (!pair || !pair[0] || !pair[1]) return false;
                const d = getWorkingDaysDiffServer(pair[0], pair[1]);
                return d !== null && d >= 0;
              }
              if (bucket === 'weekly-created' && weekStart && weekEnd) {
                const cIso = toIsoStringDate(item.createdAt);
                return Boolean(cIso && cIso >= weekStart && cIso <= weekEnd);
              }
              if (bucket === 'weekly-released' && weekStart && weekEnd) {
                const rIso = isReleased(item) ? toIsoStringDate(item.finalRelease) : '';
                return Boolean(rIso && rIso >= weekStart && rIso <= weekEnd);
              }
              if (bucket === 'aging' && ageRange) {
                const ageStart = rowClickupStatus ? (statusChangedMap.get(item.id) || item.createdAt) : item.createdAt;
                if (isReleased(item) || isCancelled(item) || !ageStart) return false;
                const d = getWorkingDaysDiffServer(ageStart, todayIso);
                if (d === null || d < 0) return false;
                if (ageRange === '0-7d') return d <= 7;
                if (ageRange === '8-14d') return d >= 8 && d <= 14;
                if (ageRange === '15-30d') return d >= 15 && d <= 30;
                if (ageRange === '30d+') return d > 30;
                return false;
              }
              if (bucket === 'milestone-poc' && rowMilestonePoc) {
                const stages = [
                  { poc: item.productDeadlinePoc, done: item.productDeadlineCompleted, date: item.productDeadline },
                  { poc: item.uiuxPoc, done: item.uiuxCompleted, date: item.uiux },
                  { poc: item.reviewPoc, done: item.reviewCompleted, date: item.review },
                  { poc: item.deadlinePoc, done: item.deadlineCompleted, date: item.deadline },
                  { poc: item.finalReleasePoc, done: item.finalReleaseCompleted, date: item.finalRelease }
                ];
                return stages.some(st => {
                  const pocList = String(st.poc || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
                  if (!pocList.includes(rowMilestonePoc.trim().toLowerCase())) return false;
                  if (milestoneFilter === 'completed') return Boolean(st.done);
                  if (milestoneFilter === 'overdue') {
                    if (st.done || isCancelled(item)) return false;
                    const iso = toIsoStringDate(st.date);
                    return Boolean(iso && iso < todayIso);
                  }
                  return true;
                });
              }
              return true;
            });

            const totalItems = matching.length;
            const totalPages = Math.ceil(totalItems / limit) || 1;
            const activePage = Math.min(page, totalPages);
            const startIndex = (activePage - 1) * limit;

            const computeDrilldownDuration = (item: any): { durationDays: number | null; durationHours: number | null } => {
              let days: number | null = null;
              if (bucket === 'milestone-poc' && rowMilestonePoc) {
                const pocNeedle = rowMilestonePoc.trim().toLowerCase();
                const stageDefs = [
                  { poc: item.productDeadlinePoc, done: item.productDeadlineCompleted, start: item.createdAt, end: item.productDeadline },
                  { poc: item.uiuxPoc, done: item.uiuxCompleted, start: item.productDeadline || item.createdAt, end: item.uiux },
                  { poc: item.reviewPoc, done: item.reviewCompleted, start: item.uiux || item.productDeadline || item.createdAt, end: item.review },
                  { poc: item.deadlinePoc, done: item.deadlineCompleted, start: item.review || item.uiux || item.productDeadline || item.createdAt, end: item.deadline },
                  { poc: item.finalReleasePoc, done: item.finalReleaseCompleted, start: item.deadline || item.review || item.uiux || item.productDeadline || item.createdAt, end: item.finalRelease }
                ];
                let sum = 0;
                let hasAny = false;
                stageDefs.forEach(st => {
                  const pocList = String(st.poc || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
                  if (!pocList.includes(pocNeedle)) return;
                  if (milestoneFilter === 'completed' && !st.done) return;
                  if (milestoneFilter === 'overdue') {
                    const iso = toIsoStringDate(st.end);
                    if (st.done || !iso || iso >= todayIso) return;
                  }
                  const endRef = st.done ? st.end : (st.end || todayIso);
                  const d = st.start && endRef ? getWorkingDaysDiffServer(st.start, endRef) : null;
                  if (d !== null && d >= 0) {
                    sum += d;
                    hasAny = true;
                  }
                });
                days = hasAny ? sum : null;
              } else if (bucket === 'stage' && stageIndexStr !== null) {
                const idx = parseInt(stageIndexStr, 10);
                const pairs: Array<[string, string]> = [
                  [item.createdAt, item.productDeadline],
                  [item.productDeadline || item.createdAt, item.uiux],
                  [item.uiux || item.productDeadline || item.createdAt, item.review],
                  [item.review || item.uiux || item.productDeadline || item.createdAt, item.deadline],
                  [item.deadline || item.review || item.uiux || item.productDeadline || item.createdAt, item.finalRelease]
                ];
                const pair = pairs[idx];
                if (pair && pair[0] && pair[1]) {
                  const d = getWorkingDaysDiffServer(pair[0], pair[1]);
                  if (d !== null && d >= 0) days = d;
                }
              } else if (item.createdAt) {
                const endRef = isReleased(item)
                  ? (item.finalRelease || item.committedDate)
                  : todayIso;
                if (endRef) {
                  const d = getWorkingDaysDiffServer(item.createdAt, endRef);
                  if (d !== null && d >= 0) days = d;
                }
              }
              return {
                durationDays: days,
                durationHours: days !== null ? Math.round(days * workingHoursPerDayVal * 10) / 10 : null
              };
            };

            const pageItems = matching.slice(startIndex, startIndex + limit).map((item: any) => ({
              ...item,
              ...computeDrilldownDuration(item)
            }));

            return res.status(200).json({
              success: true,
              data: pageItems,
              totalItems,
              totalPages,
              page: activePage
            });
          }

          // Compute summary for analytics-data
          let total = 0;
          let released = 0;
          let cancelled = 0;
          let active = 0;
          let blockers = 0;
          let overdue = 0;
          let onTimeEligible = 0;
          let onTimeCount = 0;
          let cycleDaysSum = 0;
          let cycleHoursSum = 0;
          let cycleCount = 0;

          const stageStats = [
            { index: 0, label: 'Created → Specs', daysSum: 0, hoursSum: 0, count: 0 },
            { index: 1, label: 'Specs → UI/UX', daysSum: 0, hoursSum: 0, count: 0 },
            { index: 2, label: 'UI/UX → Review', daysSum: 0, hoursSum: 0, count: 0 },
            { index: 3, label: 'Review → Dev', daysSum: 0, hoursSum: 0, count: 0 },
            { index: 4, label: 'Dev → Release', daysSum: 0, hoursSum: 0, count: 0 }
          ];

          const byProduct = new Map<string, { total: number; active: number; released: number; overdue: number; cycleDaysSum: number; cycleHoursSum: number; cycleCount: number }>();
          const bySource = new Map<string, { total: number; active: number; released: number; overdue: number; cycleDaysSum: number; cycleHoursSum: number; cycleCount: number }>();
          const byAssignee = new Map<string, { total: number; active: number; released: number; overdue: number; cycleDaysSum: number; cycleHoursSum: number; cycleCount: number }>();
          const byMilestonePoc = new Map<string, { assigned: number; completed: number; overdue: number; daysSum: number; hoursSum: number; cycleCount: number }>();
          const prevMonthByMilestonePoc = new Map<string, { assigned: number; completed: number; overdue: number; daysSum: number; hoursSum: number; cycleCount: number }>();

          const prevMonthStartIso = toIsoYMD(new Date(now.getFullYear(), now.getMonth() - 1, 1));
          const prevMonthEndIso = toIsoYMD(new Date(now.getFullYear(), now.getMonth(), 0));

          const accumulateMilestonePoc = (
            item: any,
            targetMap: Map<string, { assigned: number; completed: number; overdue: number; daysSum: number; hoursSum: number; cycleCount: number }>
          ) => {
            const stagePocs: Array<{ poc: string; done: boolean; date: string; d1: string; d2: string }> = [
              { poc: item.productDeadlinePoc, done: item.productDeadlineCompleted, date: item.productDeadline, d1: item.createdAt, d2: item.productDeadline },
              { poc: item.uiuxPoc, done: item.uiuxCompleted, date: item.uiux, d1: item.productDeadline || item.createdAt, d2: item.uiux },
              { poc: item.reviewPoc, done: item.reviewCompleted, date: item.review, d1: item.uiux || item.productDeadline || item.createdAt, d2: item.review },
              { poc: item.deadlinePoc, done: item.deadlineCompleted, date: item.deadline, d1: item.review || item.uiux || item.productDeadline || item.createdAt, d2: item.deadline },
              { poc: item.finalReleasePoc, done: item.finalReleaseCompleted, date: item.finalRelease, d1: item.deadline || item.review || item.uiux || item.productDeadline || item.createdAt, d2: item.finalRelease }
            ];
            stagePocs.forEach(st => {
              const pocNames = String(st.poc || '').split(',').map(s => s.trim()).filter(Boolean);
              pocNames.forEach(pocName => {
                const entry = targetMap.get(pocName) || { assigned: 0, completed: 0, overdue: 0, daysSum: 0, hoursSum: 0, cycleCount: 0 };
                entry.assigned++;
                if (st.done) {
                  entry.completed++;
                } else if (!isCancelled(item)) {
                  const iso = toIsoStringDate(st.date);
                  if (iso && iso < todayIso) entry.overdue++;
                }
                if (st.d1 && st.d2) {
                  const d = getWorkingDaysDiffServer(st.d1, st.d2);
                  if (d !== null && d >= 0) {
                    entry.daysSum += d;
                    entry.hoursSum += Math.round(d * workingHoursPerDayVal * 10) / 10;
                    entry.cycleCount++;
                  }
                }
                targetMap.set(pocName, entry);
              });
            });
          };

          let kpiCompareStartIso = prevMonthStartIso;
          let kpiCompareEndIso = prevMonthEndIso;
          let showCountDeltas = false;
          let compareLabel = 'Compared to last month';

          if (datePreset === '7d' || datePreset === '30d' || datePreset === '90d') {
            const days = datePreset === '7d' ? 7 : datePreset === '30d' ? 30 : 90;
            const prevEnd = new Date(now);
            prevEnd.setDate(prevEnd.getDate() - days - 1);
            const prevStart = new Date(prevEnd);
            prevStart.setDate(prevStart.getDate() - days + 1);
            kpiCompareStartIso = toIsoYMD(prevStart);
            kpiCompareEndIso = toIsoYMD(prevEnd);
            showCountDeltas = true;
            compareLabel = `Compared to prior ${days} days`;
          } else if (datePreset === 'this-month') {
            const prevMonthLastDay = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
            const matchedDay = Math.min(now.getDate(), prevMonthLastDay);
            kpiCompareStartIso = prevMonthStartIso;
            kpiCompareEndIso = toIsoYMD(new Date(now.getFullYear(), now.getMonth() - 1, matchedDay));
            showCountDeltas = true;
            compareLabel = `Compared to same period last month (${kpiCompareStartIso} to ${kpiCompareEndIso})`;
          } else if (datePreset === 'custom' && dateCutoffIso) {
            const startD = parseDate(dateCutoffIso);
            const endD = (dateEndIso ? parseDate(dateEndIso) : null) || new Date(now);
            if (startD && endD && endD >= startD) {
              const spanDays = Math.max(1, Math.floor((endD.getTime() - startD.getTime()) / 86_400_000) + 1);
              const prevEnd = new Date(startD);
              prevEnd.setDate(prevEnd.getDate() - 1);
              const prevStart = new Date(prevEnd);
              prevStart.setDate(prevStart.getDate() - spanDays + 1);
              kpiCompareStartIso = toIsoYMD(prevStart);
              kpiCompareEndIso = toIsoYMD(prevEnd);
              showCountDeltas = true;
              compareLabel = `Compared to prior ${spanDays} day${spanDays === 1 ? '' : 's'} (${kpiCompareStartIso} to ${kpiCompareEndIso})`;
            }
          }

          let prevTotal = 0;
          let prevReleased = 0;
          let prevCancelled = 0;
          let prevBlockers = 0;
          let prevOverdue = 0;
          let prevOnTimeEligible = 0;
          let prevOnTimeCount = 0;
          let prevCycleHoursSum = 0;
          let prevCycleCount = 0;

          allItems.forEach(item => {
            if (productFilter !== 'All' && (item.product || 'No Product Group') !== productFilter) return;
            if (sourceFilter !== 'All' && item.source !== sourceFilter) return;
            if (superPriorityOnly && !item.raisedByTarunSir) return;
            if (search && !item.title.toLowerCase().includes(search) && !item.poc.toLowerCase().includes(search) && !item.clickupAssignee.toLowerCase().includes(search)) {
              return;
            }
            const createdIso = toIsoStringDate(item.createdAt);
            const releaseIso = toIsoStringDate(item.finalRelease);
            const relevantIso = releaseIso || createdIso;
            if (relevantIso && relevantIso >= prevMonthStartIso && relevantIso <= prevMonthEndIso) {
              accumulateMilestonePoc(item, prevMonthByMilestonePoc);
            }
            if (relevantIso && relevantIso >= kpiCompareStartIso && relevantIso <= kpiCompareEndIso) {
              prevTotal++;
              const isRel = isReleased(item);
              if (isRel) prevReleased++;
              else if (isCancelled(item)) prevCancelled++;
              else {
                if (item.hasBlocker) prevBlockers++;
                if (isOverdue(item)) prevOverdue++;
              }
              if (isRel && item.committedDate && item.finalRelease) {
                const cIso = toIsoStringDate(item.committedDate);
                const rIso = toIsoStringDate(item.finalRelease);
                if (cIso && rIso) {
                  prevOnTimeEligible++;
                  if (rIso <= cIso) prevOnTimeCount++;
                }
              }
              const endDate = item.finalRelease || item.committedDate;
              if (item.createdAt && endDate) {
                const d = getWorkingDaysDiffServer(item.createdAt, endDate);
                if (d !== null && d >= 0) {
                  prevCycleHoursSum += Math.round(d * workingHoursPerDayVal * 10) / 10;
                  prevCycleCount++;
                }
              }
            }
          });
          const byClickupStatus = new Map<string, number>();
          const byClickupAging = new Map<string, { '0-7d': number; '8-14d': number; '15-30d': number; '30d+': number }>();
          const agingCounts = { '0-7d': 0, '8-14d': 0, '15-30d': 0, '30d+': 0 };

          filtered.forEach(item => {
            total++;
            const isRel = isReleased(item);
            const isCan = !isRel && isCancelled(item);
            const isAct = !isRel && !isCan;
            const isOvd = isOverdue(item);
            if (isRel) released++;
            else if (isCan) cancelled++;
            else if (isAct) active++;
            if (isAct && item.hasBlocker) blockers++;
            if (isOvd) overdue++;

            if (isRel && item.finalRelease && item.committedDate) {
              const relIso = toIsoStringDate(item.finalRelease);
              const comIso = toIsoStringDate(item.committedDate);
              if (relIso && comIso) {
                onTimeEligible++;
                if (relIso <= comIso) onTimeCount++;
              }
            }

            const endDate = item.finalRelease || item.committedDate;
            let itemCycleDays: number | null = null;
            let itemCycleHours: number | null = null;
            if (item.createdAt && endDate) {
              const d = getWorkingDaysDiffServer(item.createdAt, endDate);
              if (d !== null && d >= 0) {
                itemCycleDays = d;
                itemCycleHours = Math.round(d * workingHoursPerDayVal * 10) / 10;
                cycleDaysSum += d;
                cycleHoursSum += itemCycleHours;
                cycleCount++;
              }
            }

            const pairs: Array<[string, string, number]> = [
              [item.createdAt, item.productDeadline, 0],
              [item.productDeadline || item.createdAt, item.uiux, 1],
              [item.uiux || item.productDeadline || item.createdAt, item.review, 2],
              [item.review || item.uiux || item.productDeadline || item.createdAt, item.deadline, 3],
              [item.deadline || item.review || item.uiux || item.productDeadline || item.createdAt, item.finalRelease, 4]
            ];
            pairs.forEach(([d1, d2, idx]) => {
              if (!d1 || !d2) return;
              const d = getWorkingDaysDiffServer(d1, d2);
              if (d !== null && d >= 0) {
                stageStats[idx].daysSum += d;
                stageStats[idx].hoursSum += Math.round(d * workingHoursPerDayVal * 10) / 10;
                stageStats[idx].count++;
              }
            });

            const prodKey = item.product || 'No Product Group';
            if (!byProduct.has(prodKey)) {
              byProduct.set(prodKey, { total: 0, active: 0, released: 0, overdue: 0, cycleDaysSum: 0, cycleHoursSum: 0, cycleCount: 0 });
            }
            const pEntry = byProduct.get(prodKey)!;
            pEntry.total++;
            if (isRel) pEntry.released++;
            else if (isAct) pEntry.active++;
            if (isOvd) pEntry.overdue++;
            if (itemCycleDays !== null && itemCycleHours !== null) {
              pEntry.cycleDaysSum += itemCycleDays;
              pEntry.cycleHoursSum += itemCycleHours;
              pEntry.cycleCount++;
            }

            const srcKey = item.source || 'Other';
            if (!bySource.has(srcKey)) {
              bySource.set(srcKey, { total: 0, active: 0, released: 0, overdue: 0, cycleDaysSum: 0, cycleHoursSum: 0, cycleCount: 0 });
            }
            const sEntry = bySource.get(srcKey)!;
            sEntry.total++;
            if (isRel) sEntry.released++;
            else if (isAct) sEntry.active++;
            if (isOvd) sEntry.overdue++;
            if (itemCycleDays !== null && itemCycleHours !== null) {
              sEntry.cycleDaysSum += itemCycleDays;
              sEntry.cycleHoursSum += itemCycleHours;
              sEntry.cycleCount++;
            }

            const rawAssignees = (item.clickupAssignee || item.poc || '').trim();
            const assigneeParts = rawAssignees
              ? rawAssignees.split(',').map((s: string) => s.trim()).filter(Boolean)
              : ['Unassigned'];
            assigneeParts.forEach((person: string) => {
              if (!byAssignee.has(person)) {
                byAssignee.set(person, { total: 0, active: 0, released: 0, overdue: 0, cycleDaysSum: 0, cycleHoursSum: 0, cycleCount: 0 });
              }
              const aEntry = byAssignee.get(person)!;
              aEntry.total++;
              if (isRel) aEntry.released++;
              else if (isAct) aEntry.active++;
              if (isOvd) aEntry.overdue++;
              if (itemCycleDays !== null && itemCycleHours !== null) {
                aEntry.cycleDaysSum += itemCycleDays;
                aEntry.cycleHoursSum += itemCycleHours;
                aEntry.cycleCount++;
              }
            });

            accumulateMilestonePoc(item, byMilestonePoc);

            if (isAct) {
              const cuKey = (item.clickupStatus || '').trim().toUpperCase() || 'NO CLICKUP STATUS';
              byClickupStatus.set(cuKey, (byClickupStatus.get(cuKey) || 0) + 1);
              if (!byClickupAging.has(cuKey)) {
                byClickupAging.set(cuKey, { '0-7d': 0, '8-14d': 0, '15-30d': 0, '30d+': 0 });
              }
              const cuAgeEntry = byClickupAging.get(cuKey)!;
              const statusStartDate = statusChangedMap.get(item.id) || item.createdAt;
              if (statusStartDate) {
                const statusAgeDays = getWorkingDaysDiffServer(statusStartDate, todayIso);
                if (statusAgeDays !== null && statusAgeDays >= 0) {
                  if (statusAgeDays <= 7) cuAgeEntry['0-7d']++;
                  else if (statusAgeDays <= 14) cuAgeEntry['8-14d']++;
                  else if (statusAgeDays <= 30) cuAgeEntry['15-30d']++;
                  else cuAgeEntry['30d+']++;
                }
              }
              if (item.createdAt) {
                const ageDays = getWorkingDaysDiffServer(item.createdAt, todayIso);
                if (ageDays !== null && ageDays >= 0) {
                  if (ageDays <= 7) agingCounts['0-7d']++;
                  else if (ageDays <= 14) agingCounts['8-14d']++;
                  else if (ageDays <= 30) agingCounts['15-30d']++;
                  else agingCounts['30d+']++;
                }
              }
            }
          });

          const weeklyTrend: Array<{ label: string; startIso: string; endIso: string; created: number; released: number }> = [];
          const trendAnchor = (dateEndIso ? parseDate(dateEndIso) : null) || new Date(now);
          const dow = trendAnchor.getDay();
          const diffToMon = dow === 0 ? -6 : 1 - dow;
          const anchorMon = new Date(trendAnchor);
          anchorMon.setDate(trendAnchor.getDate() + diffToMon);
          anchorMon.setHours(0, 0, 0, 0);
          const shortMos = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

          let weekCount = 8;
          if (dateCutoffIso) {
            const cutoffDate = parseDate(dateCutoffIso);
            if (cutoffDate) {
              const cutoffDow = cutoffDate.getDay();
              const cutoffMon = new Date(cutoffDate);
              cutoffMon.setDate(cutoffDate.getDate() + (cutoffDow === 0 ? -6 : 1 - cutoffDow));
              cutoffMon.setHours(0, 0, 0, 0);
              const diffWeeks = Math.floor((anchorMon.getTime() - cutoffMon.getTime()) / (7 * 86_400_000)) + 1;
              weekCount = Math.max(1, Math.min(12, diffWeeks));
            }
          }

          for (let i = weekCount - 1; i >= 0; i--) {
            const start = new Date(anchorMon);
            start.setDate(anchorMon.getDate() - i * 7);
            const end = new Date(start);
            end.setDate(start.getDate() + 6);
            weeklyTrend.push({
              label: `${start.getDate()} ${shortMos[start.getMonth()]}`,
              startIso: toIsoYMD(start),
              endIso: toIsoYMD(end),
              created: 0,
              released: 0
            });
          }

          filtered.forEach(item => {
            const cIso = toIsoStringDate(item.createdAt);
            const rIso = isReleased(item) ? toIsoStringDate(item.finalRelease) : '';
            weeklyTrend.forEach(w => {
              if (cIso && cIso >= w.startIso && cIso <= w.endIso) w.created++;
              if (rIso && rIso >= w.startIso && rIso <= w.endIso) w.released++;
            });
          });

          const agingRows = [
            { key: '0-7d', label: '0–7 working days', count: agingCounts['0-7d'] },
            { key: '8-14d', label: '8–14 working days', count: agingCounts['8-14d'] },
            { key: '15-30d', label: '15–30 working days', count: agingCounts['15-30d'] },
            { key: '30d+', label: '30+ working days (Stale)', count: agingCounts['30d+'] }
          ];

          let totalCampaigns = 0;
          let trackingActiveCount = 0;
          let trackingCompletedCount = 0;
          let totalCampaignViews = 0;
          let totalRecipientsDone = 0;
          let totalRecipientsTotal = 0;
          const byRecipientMap = new Map<string, { campaigns: number; done: number; left: number; views: number }>();
          const byChannelMap = new Map<string, { campaigns: number; done: number; left: number; views: number }>();

          (campaignsRaw as any[]).forEach(c => {
            if (!campaignMatchesFilters(c)) return;
            totalCampaigns++;
            const cViews = Number(c.viewsCount) || 0;
            totalCampaignViews += cViews;
            const sentIso = toIsoStringDate(c.sentDate);
            if (sentIso) {
              const sDate = parseDate(sentIso);
              if (sDate) {
                const days = Math.max(1, Number(c.trackingDays) || 7);
                const elapsed = Math.floor((now.getTime() - sDate.getTime()) / 86_400_000) + 1;
                if (elapsed >= 1 && elapsed <= days) trackingActiveCount++;
                else if (elapsed > days) trackingCompletedCount++;
              }
            }
            const recs: string[] = Array.isArray(c.sentTo) ? c.sentTo : [];
            const prog: any[] = Array.isArray(c.recipientProgress) ? c.recipientProgress : [];
            const progMap = new Map<string, any>();
            prog.forEach(p => { if (p?.recipient) progMap.set(String(p.recipient).toLowerCase(), p); });
            let campaignDone = 0;
            let campaignLeft = 0;
            recs.forEach(r => {
              const key = r.trim();
              if (!key) return;
              const entry = byRecipientMap.get(key) || { campaigns: 0, done: 0, left: 0, views: 0 };
              entry.campaigns++;
              const p = progMap.get(key.toLowerCase());
              if (p?.done) {
                entry.done++;
                totalRecipientsDone++;
                campaignDone++;
              } else {
                entry.left++;
                campaignLeft++;
              }
              totalRecipientsTotal++;
              if (p?.viewsCount) entry.views += Number(p.viewsCount) || 0;
              byRecipientMap.set(key, entry);
            });
            const chKey = String(c.channel || '').trim() || 'Uncategorized';
            const chEntry = byChannelMap.get(chKey) || { campaigns: 0, done: 0, left: 0, views: 0 };
            chEntry.campaigns++;
            chEntry.done += campaignDone;
            chEntry.left += campaignLeft;
            chEntry.views += cViews;
            byChannelMap.set(chKey, chEntry);
          });

          const campaignAnalytics = {
            totalCampaigns,
            trackingActiveCount,
            trackingCompletedCount,
            totalViews: totalCampaignViews,
            totalRecipientsDone,
            totalRecipientsTotal,
            byChannel: Array.from(byChannelMap.entries())
              .map(([channel, val]) => ({ channel, ...val }))
              .sort((a, b) => b.campaigns - a.campaigns || a.channel.localeCompare(b.channel)),
            byRecipient: Array.from(byRecipientMap.entries())
              .map(([recipient, val]) => ({ recipient, ...val }))
              .sort((a, b) => b.campaigns - a.campaigns || a.recipient.localeCompare(b.recipient))
          };

          const currentReleaseRate = total > 0 ? Math.round((released / total) * 100) : 0;
          const currentOnTimeRate = onTimeEligible > 0 ? Math.round((onTimeCount / onTimeEligible) * 100) : null;
          const currentAvgCycleHours = cycleCount > 0 ? Math.round((cycleHoursSum / cycleCount) * 10) / 10 : null;

          const prevReleaseRate = prevTotal > 0 ? Math.round((prevReleased / prevTotal) * 100) : 0;
          const prevOnTimeRate = prevOnTimeEligible > 0 ? Math.round((prevOnTimeCount / prevOnTimeEligible) * 100) : null;
          const prevAvgCycleHours = prevCycleCount > 0 ? Math.round((prevCycleHoursSum / prevCycleCount) * 10) / 10 : null;

          const kpiDeltas = prevTotal > 0 ? {
            total: showCountDeltas ? total - prevTotal : null,
            releaseRate: currentReleaseRate - prevReleaseRate,
            onTimeRate: currentOnTimeRate !== null && prevOnTimeRate !== null ? currentOnTimeRate - prevOnTimeRate : null,
            avgCycleHours: currentAvgCycleHours !== null && prevAvgCycleHours !== null ? Math.round((currentAvgCycleHours - prevAvgCycleHours) * 10) / 10 : null,
            overdue: showCountDeltas ? overdue - prevOverdue : null,
            blockers: showCountDeltas ? blockers - prevBlockers : null,
            cancelled: showCountDeltas ? cancelled - prevCancelled : null,
            compareLabel
          } : null;

          return res.status(200).json({
            success: true,
            sourcesList,
            summary: {
              total,
              released,
              cancelled,
              active,
              blockers,
              overdue,
              releaseRate: currentReleaseRate,
              onTimeRate: currentOnTimeRate,
              onTimeEligible,
              avgCycleDays: cycleCount > 0 ? Math.round((cycleDaysSum / cycleCount) * 10) / 10 : null,
              avgCycleHours: currentAvgCycleHours,
              cycleCount,
              kpiDeltas,
              stageRows: stageStats.map(s => ({
                index: s.index,
                label: s.label,
                count: s.count,
                avgDays: s.count > 0 ? Math.round((s.daysSum / s.count) * 10) / 10 : null,
                avgHours: s.count > 0 ? Math.round((s.hoursSum / s.count) * 10) / 10 : null
              })),
              productRows: Array.from(byProduct.entries())
                .map(([name, val]) => ({ name, ...val }))
                .sort((a, b) => b.total - a.total),
              sourceRows: Array.from(bySource.entries())
                .map(([name, val]) => ({ name, ...val }))
                .sort((a, b) => compareBySidebarOrder(a.name, b.name)),
              assigneeRows: Array.from(byAssignee.entries())
                .map(([name, val]) => ({ name, ...val }))
                .sort((a, b) => b.active - a.active || b.total - a.total),
              clickupStatusRows: Array.from(byClickupStatus.entries())
                .map(([status, count]) => ({
                  status,
                  count,
                  aging: byClickupAging.get(status) || { '0-7d': 0, '8-14d': 0, '15-30d': 0, '30d+': 0 }
                }))
                .sort((a, b) => b.count - a.count),
              weeklyTrend,
              agingRows,
              campaignAnalytics,
              milestonePocRows: Array.from(byMilestonePoc.entries())
                .map(([poc, val]) => {
                  const avgHours = val.cycleCount > 0 ? Math.round((val.hoursSum / val.cycleCount) * 10) / 10 : null;
                  const prevVal = prevMonthByMilestonePoc.get(poc);
                  const prevMonthAvgHours = prevVal && prevVal.cycleCount > 0
                    ? Math.round((prevVal.hoursSum / prevVal.cycleCount) * 10) / 10
                    : null;
                  const avgHoursDelta = avgHours !== null && prevMonthAvgHours !== null
                    ? Math.round((avgHours - prevMonthAvgHours) * 10) / 10
                    : null;
                  return {
                    poc,
                    assigned: val.assigned,
                    completed: val.completed,
                    overdue: val.overdue,
                    completionRate: val.assigned > 0 ? Math.round((val.completed / val.assigned) * 100) : 0,
                    avgDays: val.cycleCount > 0 ? Math.round((val.daysSum / val.cycleCount) * 10) / 10 : null,
                    avgHours,
                    prevMonthAvgHours,
                    avgHoursDelta
                  };
                })
                .sort((a, b) => b.assigned - a.assigned || a.poc.localeCompare(b.poc))
            }
          });
        }

        if (action === 'campaigns-paginated') {
          const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
          const pageSize = Math.min(100, Math.max(1, parseInt(url.searchParams.get('pageSize') || '20', 10) || 20));
          const search = (url.searchParams.get('search') || '').trim().toLowerCase();
          const recipientFilter = (url.searchParams.get('recipient') || '').trim().toLowerCase();
          const channelFilter = (url.searchParams.get('channel') || '').trim().toLowerCase();
          const trackingFilter = (url.searchParams.get('tracking') || '').trim().toLowerCase();
          const quickFocus = (url.searchParams.get('quickFocus') || 'all').trim().toLowerCase();
          const ownerIdFilter = (url.searchParams.get('ownerId') || '').trim();
          const sortOrder = url.searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc';

          const normDate = (val?: string): string => {
            if (!val) return '';
            const s = String(val).trim();
            if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
            const dmy = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
            if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
            const d = new Date(s);
            if (isNaN(d.getTime())) return '';
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          };

          const now = new Date();
          const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          const getTrackingState = (sentDate?: string, trackingDays?: number) => {
            const totalDays = Math.max(1, Number(trackingDays) || 7);
            const norm = normDate(sentDate);
            if (!norm) return 'not-sent';
            const [y, m, d] = norm.split('-').map(Number);
            const sent = new Date(y, m - 1, d);
            if (today < sent) return 'scheduled';
            const elapsed = Math.floor((today.getTime() - sent.getTime()) / 86_400_000) + 1;
            return elapsed <= totalDays ? 'active' : 'completed';
          };

          const allCampaigns = await CampaignModel.find({}).lean();

          let active = 0;
          let scheduled = 0;
          let needsUpdate = 0;
          let pendingRecipients = 0;
          let totalViews = 0;
          const recipientSet = new Set<string>();
          const channelSet = new Set<string>(['Email', 'LMS', 'WhatsApp', 'Video']);

          (allCampaigns as any[]).forEach(c => {
            const st = getTrackingState(c.sentDate, c.trackingDays);
            if (st === 'active') active++;
            else if (st === 'scheduled') scheduled++;

            const views = Number(c.viewsCount) || 0;
            totalViews += views;
            if (!c.viewsNotTrackable && st === 'completed' && views === 0) needsUpdate++;

            const recs: string[] = Array.isArray(c.sentTo) ? c.sentTo : [];
            const prog: any[] = Array.isArray(c.recipientProgress) ? c.recipientProgress : [];
            const done = recs.filter(r => prog.find(p => String(p?.recipient || '').toLowerCase() === String(r).toLowerCase())?.done).length;
            if (recs.length > 0 && done < recs.length) pendingRecipients++;

            recs.forEach(r => { if (r && String(r).trim()) recipientSet.add(String(r).trim()); });
            if (c.channel && String(c.channel).trim()) channelSet.add(String(c.channel).trim());
          });

          const filtered = (allCampaigns as any[]).filter(c => {
            const recs: string[] = Array.isArray(c.sentTo) ? c.sentTo : [];
            const st = getTrackingState(c.sentDate, c.trackingDays);
            const views = Number(c.viewsCount) || 0;
            const prog: any[] = Array.isArray(c.recipientProgress) ? c.recipientProgress : [];
            const done = recs.filter(r => prog.find(p => String(p?.recipient || '').toLowerCase() === String(r).toLowerCase())?.done).length;

            if (quickFocus === 'needs-update' && !(!c.viewsNotTrackable && st === 'completed' && views === 0)) return false;
            if (quickFocus === 'pending-recipients' && !(recs.length > 0 && done < recs.length)) return false;
            if (recipientFilter && !recs.some(r => String(r).trim().toLowerCase() === recipientFilter)) return false;
            if (channelFilter && String(c.channel || '').trim().toLowerCase() !== channelFilter) return false;
            if (trackingFilter && st !== trackingFilter) return false;
            if (ownerIdFilter && String(c.ownerId || '') !== ownerIdFilter) return false;

            if (search) {
              const hay = [c.name, c.channel || '', c.ownerName || '', c.description || '', ...recs].join(' ').toLowerCase();
              if (!hay.includes(search)) return false;
            }
            return true;
          }).sort((a, b) => {
            const na = normDate(a.sentDate);
            const nb = normDate(b.sentDate);
            const ta = na ? new Date(`${na}T00:00:00`).getTime() : NaN;
            const tb = nb ? new Date(`${nb}T00:00:00`).getTime() : NaN;
            const aValid = Number.isFinite(ta);
            const bValid = Number.isFinite(tb);
            if (!aValid && !bValid) return 0;
            if (!aValid) return 1;
            if (!bValid) return -1;
            return sortOrder === 'asc' ? ta - tb : tb - ta;
          });

          const totalItems = filtered.length;
          const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
          const safePage = Math.min(page, totalPages);
          const startIdx = (safePage - 1) * pageSize;
          const items = filtered.slice(startIdx, startIdx + pageSize).map((c: any) => ({
            ...c,
            id: c.id || String(c._id)
          }));

          return res.status(200).json({
            success: true,
            data: {
              items,
              totalItems,
              page: safePage,
              pageSize,
              totalPages,
              stats: {
                total: allCampaigns.length,
                active,
                needsUpdate,
                pendingRecipients,
                scheduled,
                totalViews
              },
              filterOptions: {
                recipients: Array.from(recipientSet).sort((a, b) => a.localeCompare(b)),
                channels: Array.from(channelSet)
              }
            }
          });
        }

        if (action === 'my-tasks') {
          const escapeReg = (s: string) => s.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
          const cleanText = (raw: unknown): string => {
            if (!raw) return '';
            return String(raw)
              .replace(/<!--[\s\S]*?-->/g, ' ')
              .replace(/<[^>]+>/g, ' ')
              .replace(/&nbsp;/gi, ' ')
              .replace(/&amp;/gi, '&')
              .replace(/&lt;/gi, '<')
              .replace(/&gt;/gi, '>')
              .replace(/&quot;/gi, '"')
              .replace(/&#039;/gi, "'")
              .replace(/\s+/g, ' ')
              .trim();
          };

          const userId = String(req.headers['x-user-id'] || url.searchParams.get('userId') || '').trim();
          const statusParam = (url.searchParams.get('status') || 'ALL').trim();
          const productsParam = (url.searchParams.get('products') || '').trim();
          const searchParam = (url.searchParams.get('search') || '').trim().toLowerCase();
          const scopeParam = (url.searchParams.get('scope') || 'mine').trim().toLowerCase();
          const triageParam = (url.searchParams.get('triage') || 'all').trim().toLowerCase();
          const hideReleased = url.searchParams.get('hideReleased') === 'true';
          const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
          const pageSize = Math.min(100, Math.max(1, parseInt(url.searchParams.get('pageSize') || '20', 10) || 20));

          const [authUser, speakerDoc, orderSetting, stakeholderSetting, rolesSetting]: [any, any, any, any, any] = await Promise.all([
            resolveAuthenticatedUser(req).catch(() => null),
            userId ? ConfigSpeakerModel.findOne(wsScope({ id: userId })).lean() : Promise.resolve(null),
            GlobalSettingsModel.findOne(wsScope({ key: 'clickupStatusOrder' })).lean(),
            GlobalSettingsModel.findOne(wsScope({ key: 'stakeholderTabs' })).lean(),
            GlobalSettingsModel.findOne(wsScope({ key: 'clickupMemberRoles' })).lean()
          ]);
          const { labelMap: stakeholderLabels } = getStakeholderTabsFromSettings(stakeholderSetting);

          const currentUserName = String(speakerDoc?.name || authUser?.name || '').trim();
          const currentUserEmail = String(speakerDoc?.email || authUser?.email || '').trim();

          let clickupMemberRoles: Record<string, string[]> = {};
          try {
            const parsedRoles = JSON.parse(rolesSetting?.value || '{}');
            if (parsedRoles && typeof parsedRoles === 'object') {
              clickupMemberRoles = parsedRoles;
            }
          } catch { }

          const normName = (v: string) => v.toLowerCase().replace(/\s+/g, ' ').trim();
          const currentNameNorm = normName(currentUserName);
          let userRoles: string[] = [];
          if (currentNameNorm) {
            if (Array.isArray(clickupMemberRoles[currentNameNorm])) {
              userRoles = clickupMemberRoles[currentNameNorm];
            } else {
              const matchedKey = Object.keys(clickupMemberRoles).find(k =>
                normName(k) === currentNameNorm || (currentNameNorm.length > 2 && normName(k).includes(currentNameNorm))
              );
              if (matchedKey && Array.isArray(clickupMemberRoles[matchedKey])) {
                userRoles = clickupMemberRoles[matchedKey];
              }
            }
          }

          const rolePeerSet = new Set<string>();
          if (currentNameNorm) rolePeerSet.add(currentNameNorm);
          if (userRoles.length > 0) {
            Object.entries(clickupMemberRoles).forEach(([memberKey, roles]) => {
              if (Array.isArray(roles) && roles.some(r => userRoles.includes(r))) {
                rolePeerSet.add(normName(memberKey));
              }
            });
          }
          const rolePeerNames = Array.from(rolePeerSet);

          const allowedStatuses: string[] = Array.isArray(speakerDoc?.allowedClickupStatuses)
            ? speakerDoc.allowedClickupStatuses.map((s: any) => String(s || '').trim()).filter(Boolean)
            : [];

          let clickupStatusOrder: string[] = [];
          try {
            const parsedOrder = JSON.parse(orderSetting?.value || '[]');
            if (Array.isArray(parsedOrder)) clickupStatusOrder = parsedOrder.map((s: any) => String(s || '').trim().toLowerCase());
          } catch { }

          const orderMap = new Map<string, number>();
          clickupStatusOrder.forEach((st, idx) => orderMap.set(st, idx));

          const hasNoClickupAllowed = allowedStatuses.some(s => s.toLowerCase() === 'no clickup status');
          const clickupLabelStatuses = allowedStatuses.filter(s => s.toLowerCase() !== 'no clickup status');

          const [amaSessionsRaw, adminCallsRaw, tarunSirMeetingsRaw, stakeholderMeetingsRaw] = await Promise.all([
            AMASessionModel.find(wsScope(NOT_DELETED_FILTER), 'id').lean(),
            AdminCallModel.find(wsScope(NOT_DELETED_FILTER), 'id').lean(),
            TarunSirMeetingModel.find(wsScope(NOT_DELETED_FILTER), 'id').lean(),
            StakeholderMeetingModel.find(wsScope(NOT_DELETED_FILTER), 'id').lean()
          ]);
          const amaIdSet = new Set((amaSessionsRaw as any[]).map(a => a.id || String(a._id)));
          const callIdSet = new Set((adminCallsRaw as any[]).map(c => c.id || String(c._id)));
          const tarunIdSet = new Set((tarunSirMeetingsRaw as any[]).map(t => t.id || String(t._id)));
          const stakeholderIdSet = new Set((stakeholderMeetingsRaw as any[]).map(s => s.id || String(s._id)));

          const isValidMainProduct = (item: any) => {
            const id = String(item?.id || '');
            if (id.startsWith('prod-temp-')) return false;
            if (id.startsWith('prod-ama-')) {
              const match = item.notes && String(item.notes).match(/AMA Session ID:\s*([^\s,;\]]+)/);
              return Boolean(match && match[1] && amaIdSet.has(match[1]));
            }
            if (id.startsWith('prod-call-')) {
              const match = item.notes && String(item.notes).match(/Admin Call ID:\s*([^\s,;\]]+)/);
              return Boolean(match && match[1] && callIdSet.has(match[1]));
            }
            if (id.startsWith('prod-tarun-')) {
              const match = item.notes && String(item.notes).match(/Tarun Sir Meeting ID:\s*([^\s,;\]]+)/);
              return Boolean(match && match[1] && tarunIdSet.has(match[1]));
            }
            if (id.startsWith('prod-sh-')) {
              const match = item.notes && String(item.notes).match(/Stakeholder Meeting ID:\s*([^\s,;\]]+)/);
              return Boolean(match && match[1] && stakeholderIdSet.has(match[1]));
            }
            return true;
          };

          const baseFilter: any = hideReleased
            ? { ...NOT_DELETED_FILTER, finalReleaseCompleted: { $ne: true }, finalReleaseCancelled: { $ne: true } }
            : { ...NOT_DELETED_FILTER };

          const noStatusCond = { $or: [{ clickupStatus: { $exists: false } }, { clickupStatus: null }, { clickupStatus: '' }, { clickupStatus: /^\s*$/ }] };
          const noStatusFilter: any = { ...baseFilter, ...noStatusCond };

          const hasExplicitAllowedStatuses = allowedStatuses.length > 0;
          const statusRegexes = clickupLabelStatuses.map(s => new RegExp('^\\s*' + escapeReg(s).replace(/\s+/g, '\\s+') + '\\s*$', 'i'));
          // In 'mine' or 'role' scope, load all tasks for the user/role across all milestone stages; in 'all' scope, honor allowedClickupStatuses if configured
          const statusFilter: any = (scopeParam === 'all' && statusRegexes.length > 0)
            ? { ...baseFilter, clickupStatus: { $in: statusRegexes } }
            : baseFilter;

          const shouldFetchNoStatus = scopeParam === 'all' && hasExplicitAllowedStatuses && hasNoClickupAllowed;

          const projCommon = 'id product poc clickupAssignee clickupStatus productDeadline uiux review deadline finalRelease finalReleaseCompleted finalReleaseCancelled productDeadlineCompleted uiuxCompleted reviewCompleted deadlineCompleted blockers blocker taskLink';

          const [
            productsRaw,
            issuesRaw,
            projectsRaw,
            meetingsRaw,
            contentRaw,
            noProductsRaw,
            noIssuesRaw,
            noProjectsRaw,
            noMeetingsRaw,
            noContentRaw
          ] = await Promise.all([
            ProductItemModel.find(wsScope(statusFilter), `${projCommon} feature notes`).lean(),
            DailyIssueModel.find(wsScope(statusFilter), `${projCommon} issues module type`).lean(),
            StudentProjectModel.find(wsScope(statusFilter), `${projCommon} title`).lean(),
            StudentMeetingModel.find(wsScope(statusFilter), `${projCommon} summary topic`).lean(),
            Promise.resolve([]),
            shouldFetchNoStatus ? ProductItemModel.find(wsScope(noStatusFilter), `${projCommon} feature notes`).lean() : Promise.resolve([]),
            shouldFetchNoStatus ? DailyIssueModel.find(wsScope(noStatusFilter), `${projCommon} issues module type`).lean() : Promise.resolve([]),
            shouldFetchNoStatus ? StudentProjectModel.find(wsScope(noStatusFilter), `${projCommon} title`).lean() : Promise.resolve([]),
            shouldFetchNoStatus ? StudentMeetingModel.find(wsScope(noStatusFilter), `${projCommon} summary topic`).lean() : Promise.resolve([]),
            Promise.resolve([])
          ]);

          type MyTaskRow = {
            id: string;
            title: string;
            source: string;
            product: string;
            clickupStatus: string;
            milestoneStage: string;
            milestoneDate: string;
            poc: string;
            clickupAssignee: string;
            releaseDate: string;
            finalReleaseCompleted: boolean;
            finalReleaseCancelled: boolean;
            isBlocked: boolean;
            isOverdue: boolean;
            isDueSoon: boolean;
            taskLink: string;
          };

          const computeMilestoneInfo = (doc: any): { stage: string; date: string } => {
            if (doc.finalReleaseCancelled) {
              return { stage: 'Cancelled', date: String(doc.finalRelease || '').trim() };
            }
            if (doc.finalReleaseCompleted) {
              return { stage: 'Released', date: String(doc.finalRelease || '').trim() };
            }
            const stages = [
              { name: 'Specs', date: doc.productDeadline, done: !!doc.productDeadlineCompleted },
              { name: 'UI/UX', date: doc.uiux, done: !!doc.uiuxCompleted },
              { name: 'Review', date: doc.review, done: !!doc.reviewCompleted },
              { name: 'Dev', date: doc.deadline, done: !!doc.deadlineCompleted },
              { name: 'Release', date: doc.finalRelease, done: !!doc.finalReleaseCompleted }
            ];
            let lastDoneIdx = -1;
            for (let i = stages.length - 1; i >= 0; i--) {
              if (stages[i].done) {
                lastDoneIdx = i;
                break;
              }
            }
            const remaining = stages.slice(lastDoneIdx + 1);
            const nextWithDate = remaining.find(s => {
              const d = String(s.date || '').trim();
              return d !== '' && d !== '—';
            });
            const picked = nextWithDate || stages[Math.min(lastDoneIdx + 1, stages.length - 1)];
            const pickedDate = String(picked.date || '').trim();
            return {
              stage: picked.name,
              date: pickedDate === '—' ? '' : pickedDate
            };
          };

          const todayStartMs = new Date().setHours(0, 0, 0, 0);
          const soonEndMs = todayStartMs + 7 * 86_400_000;
          const computeDateFlags = (dateStr: string, isDone: boolean) => {
            if (isDone || !dateStr || dateStr === '—') return { isOverdue: false, isDueSoon: false };
            const parsed = new Date(dateStr).getTime();
            if (isNaN(parsed)) return { isOverdue: false, isDueSoon: false };
            return {
              isOverdue: parsed < todayStartMs,
              isDueSoon: parsed >= todayStartMs && parsed <= soonEndMs
            };
          };
          const computeBlocked = (doc: any) =>
            Boolean(doc.blocker && String(doc.blocker).trim()) ||
            (Array.isArray(doc.blockers) && doc.blockers.some((b: any) => !b?.resolved));

          const requestedFeatureTypes = new Set(['Feature Gap', 'Enhancement', 'BUG', 'New Feature', 'Data Needed', 'Term Report/ Transcript']);

          const mapDocs = (
            pList: any[],
            iList: any[],
            spList: any[],
            smList: any[],
            cList: any[],
            fallbackStatus = ''
          ): MyTaskRow[] => {
            const out: MyTaskRow[] = [];
            pList.filter(isValidMainProduct).forEach(p => {
              const src = getProductSourceLabel(p, stakeholderLabels);
              const rel = p.finalRelease || p.deadline || '—';
              const ms = computeMilestoneInfo(p);
              const isDone = Boolean(p.finalReleaseCompleted || p.finalReleaseCancelled);
              const { isOverdue, isDueSoon } = computeDateFlags(ms.date || rel, isDone);
              out.push({
                id: p.id,
                title: cleanText(p.feature) || 'Untitled Task',
                source: src,
                product: p.product || '—',
                clickupStatus: String(p.clickupStatus || '').trim() || fallbackStatus,
                milestoneStage: ms.stage,
                milestoneDate: ms.date,
                poc: p.poc || '—',
                clickupAssignee: p.clickupAssignee || '',
                releaseDate: rel,
                finalReleaseCompleted: Boolean(p.finalReleaseCompleted),
                finalReleaseCancelled: Boolean(p.finalReleaseCancelled),
                isBlocked: computeBlocked(p),
                isOverdue,
                isDueSoon,
                taskLink: p.taskLink || ''
              });
            });
            iList.forEach(d => {
              const rel = d.finalRelease || d.deadline || '—';
              const ms = computeMilestoneInfo(d);
              const isDone = Boolean(d.finalReleaseCompleted || d.finalReleaseCancelled);
              const { isOverdue, isDueSoon } = computeDateFlags(ms.date || rel, isDone);
              out.push({
                id: d.id,
                title: cleanText(d.module || d.issues) || 'Untitled Task',
                source: requestedFeatureTypes.has(d.type) ? 'Requested Features' : 'Daily Needs',
                product: d.product || '—',
                clickupStatus: String(d.clickupStatus || '').trim() || fallbackStatus,
                milestoneStage: ms.stage,
                milestoneDate: ms.date,
                poc: d.poc || '—',
                clickupAssignee: d.clickupAssignee || '',
                releaseDate: rel,
                finalReleaseCompleted: Boolean(d.finalReleaseCompleted),
                finalReleaseCancelled: Boolean(d.finalReleaseCancelled),
                isBlocked: computeBlocked(d),
                isOverdue,
                isDueSoon,
                taskLink: d.taskLink || ''
              });
            });
            spList.forEach(sp => {
              const rel = sp.finalRelease || sp.deadline || '—';
              const ms = computeMilestoneInfo(sp);
              const isDone = Boolean(sp.finalReleaseCompleted || sp.finalReleaseCancelled);
              const { isOverdue, isDueSoon } = computeDateFlags(ms.date || rel, isDone);
              out.push({
                id: sp.id,
                title: cleanText(sp.title) || 'Untitled Task',
                source: 'Student Projects',
                product: sp.product || '—',
                clickupStatus: String(sp.clickupStatus || '').trim() || fallbackStatus,
                milestoneStage: ms.stage,
                milestoneDate: ms.date,
                poc: sp.poc || '—',
                clickupAssignee: sp.clickupAssignee || '',
                releaseDate: rel,
                finalReleaseCompleted: Boolean(sp.finalReleaseCompleted),
                finalReleaseCancelled: Boolean(sp.finalReleaseCancelled),
                isBlocked: computeBlocked(sp),
                isOverdue,
                isDueSoon,
                taskLink: sp.taskLink || ''
              });
            });
            smList.forEach(sm => {
              const rel = sm.finalRelease || sm.deadline || '—';
              const ms = computeMilestoneInfo(sm);
              const isDone = Boolean(sm.finalReleaseCompleted || sm.finalReleaseCancelled);
              const { isOverdue, isDueSoon } = computeDateFlags(ms.date || rel, isDone);
              out.push({
                id: sm.id,
                title: cleanText(sm.summary || sm.topic) || 'Untitled Task',
                source: stakeholderLabels['meetings'] || 'Stakeholder 3',
                product: sm.product || '—',
                clickupStatus: String(sm.clickupStatus || '').trim() || fallbackStatus,
                milestoneStage: ms.stage,
                milestoneDate: ms.date,
                poc: sm.poc || '—',
                clickupAssignee: sm.clickupAssignee || '',
                releaseDate: rel,
                finalReleaseCompleted: Boolean(sm.finalReleaseCompleted),
                finalReleaseCancelled: Boolean(sm.finalReleaseCancelled),
                isBlocked: computeBlocked(sm),
                isOverdue,
                isDueSoon,
                taskLink: sm.taskLink || ''
              });
            });
            cList.forEach(c => {
              const rel = c.finalRelease || c.deadline || '—';
              const ms = computeMilestoneInfo(c);
              const isDone = Boolean(c.finalReleaseCompleted || c.finalReleaseCancelled);
              const { isOverdue, isDueSoon } = computeDateFlags(ms.date || rel, isDone);
              out.push({
                id: c.id,
                title: cleanText(c.module || c.subject) || 'Untitled Task',
                source: 'Content Pipeline',
                product: c.product || '—',
                clickupStatus: String(c.clickupStatus || '').trim() || fallbackStatus,
                milestoneStage: ms.stage,
                milestoneDate: ms.date,
                poc: c.poc || '—',
                clickupAssignee: c.clickupAssignee || '',
                releaseDate: rel,
                finalReleaseCompleted: Boolean(c.finalReleaseCompleted),
                finalReleaseCancelled: Boolean(c.finalReleaseCancelled),
                isBlocked: computeBlocked(c),
                isOverdue,
                isDueSoon,
                taskLink: c.draftLink || ''
              });
            });
            return out;
          };

          const matchesPersonList = (row: MyTaskRow, targetNames: string[], targetEmail = '') => {
            const pocNorm = normName(row.poc === '—' ? '' : row.poc);
            const cuNorm = normName(row.clickupAssignee);
            // Prefer ClickUp Assignee when present; fall back to Overall POC only if ClickUp Assignee is empty
            const effectiveField = cuNorm || pocNorm;
            if (!effectiveField) return false;
            const emailNorm = targetEmail.toLowerCase().trim();
            if (emailNorm && effectiveField.includes(emailNorm)) return true;
            return targetNames.some(name => {
              if (!name || name.length < 2) return false;
              const tokens = name.split(' ').filter(p => p.length > 2);
              if (effectiveField.includes(name) || name.includes(effectiveField)) return true;
              return tokens.length > 0 && tokens.every(tok => effectiveField.includes(tok));
            });
          };

          const applyScope = (rows: MyTaskRow[]) => {
            if (scopeParam === 'all') return rows;
            if (scopeParam === 'role') {
              if (rolePeerNames.length === 0) return [];
              return rows.filter(r => matchesPersonList(r, rolePeerNames));
            }
            // default 'mine'
            const selfNames = currentNameNorm ? [currentNameNorm] : [];
            if (selfNames.length === 0 && !currentUserEmail) return [];
            return rows.filter(r => matchesPersonList(r, selfNames, currentUserEmail));
          };

          const statusMatched = applyScope(mapDocs(
            productsRaw as any[],
            issuesRaw as any[],
            projectsRaw as any[],
            meetingsRaw as any[],
            contentRaw as any[]
          ));
          const noStatusMatched = shouldFetchNoStatus ? applyScope(mapDocs(
            noProductsRaw as any[],
            noIssuesRaw as any[],
            noProjectsRaw as any[],
            noMeetingsRaw as any[],
            noContentRaw as any[],
            'No ClickUp Status'
          )) : [];

          const allMatched = shouldFetchNoStatus
            ? [...statusMatched, ...noStatusMatched]
            : statusMatched;

          const normStatusKey = (val: string) => val.replace(/\s+/g, ' ').trim().toLowerCase();
          const milestoneOrder = hideReleased
            ? ['Specs', 'UI/UX', 'Review', 'Dev', 'Release']
            : ['Specs', 'UI/UX', 'Review', 'Dev', 'Release', 'Released', 'Cancelled'];
          const milestoneCountMap = new Map<string, number>();
          milestoneOrder.forEach(st => milestoneCountMap.set(st, 0));

          const productSet = new Set<string>();
          allMatched.forEach(t => {
            milestoneCountMap.set(t.milestoneStage, (milestoneCountMap.get(t.milestoneStage) || 0) + 1);
            productSet.add(t.product === '—' ? 'No Product' : t.product);
          });

          const triageCounts = {
            overdue: allMatched.filter(t => t.isOverdue).length,
            dueSoon: allMatched.filter(t => t.isDueSoon).length,
            blocked: allMatched.filter(t => t.isBlocked).length
          };

          const statusCounts = milestoneOrder.map(label => ({
            label,
            count: milestoneCountMap.get(label) || 0
          }));

          const productOptions = Array.from(productSet).sort((a, b) => {
            if (a === 'No Product') return 1;
            if (b === 'No Product') return -1;
            return a.localeCompare(b);
          });

          const filterProducts = productsParam
            ? productsParam.split(',').map(s => s.trim()).filter(Boolean)
            : [];

          const sourceList = statusParam === 'ALL'
            ? allMatched
            : allMatched.filter(t => normStatusKey(t.milestoneStage) === normStatusKey(statusParam));

          const filtered = sourceList.filter(t => {
            if (triageParam === 'overdue' && !t.isOverdue) return false;
            if (triageParam === 'duesoon' && !t.isDueSoon) return false;
            if (triageParam === 'blocked' && !t.isBlocked) return false;
            if (filterProducts.length > 0) {
              const prodLabel = t.product === '—' ? 'No Product' : t.product;
              if (!filterProducts.includes(prodLabel)) return false;
            }
            if (searchParam) {
              const hit =
                t.title.toLowerCase().includes(searchParam) ||
                t.product.toLowerCase().includes(searchParam) ||
                t.source.toLowerCase().includes(searchParam) ||
                t.poc.toLowerCase().includes(searchParam) ||
                t.clickupAssignee.toLowerCase().includes(searchParam) ||
                t.clickupStatus.toLowerCase().includes(searchParam);
              if (!hit) return false;
            }
            return true;
          });

          filtered.sort((a, b) => {
            if (a.isBlocked !== b.isBlocked) return a.isBlocked ? -1 : 1;
            if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
            const idxA = orderMap.get(a.clickupStatus.toLowerCase());
            const idxB = orderMap.get(b.clickupStatus.toLowerCase());
            if (idxA !== undefined && idxB !== undefined && idxA !== idxB) return idxA - idxB;
            if (idxA !== undefined && idxB === undefined) return -1;
            if (idxB !== undefined && idxA === undefined) return 1;
            return 0;
          });

          const totalItems = filtered.length;
          const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
          const activePage = Math.min(page, totalPages);
          const startIdx = (activePage - 1) * pageSize;
          const items = filtered.slice(startIdx, startIdx + pageSize);

          return res.status(200).json({
            success: true,
            data: {
              items,
              totalItems,
              totalAllCount: allMatched.length,
              noClickupStatusCount: noStatusMatched.length,
              totalPages,
              page: activePage,
              pageSize,
              allowedStatuses,
              hasExplicitAllowedStatuses,
              userRoles,
              rolePeerNames,
              triageCounts,
              statusCounts,
              productOptions
            }
          });
        }

        if (action === 'dashboard-counts') {
          const dateRangeType = url.searchParams.get('dateRangeType') || 'all';
          const customStartDate = url.searchParams.get('startDate') || '';
          const customEndDate = url.searchParams.get('endDate') || '';
          const statusType = url.searchParams.get('statusType') || 'my';

          const [productsRaw, projectsRaw, contentRaw, issuesRaw, meetingsRaw, speakers, productGroups, configStatuses, amaSessionsRaw, adminCallsRaw, tarunSirMeetingsRaw, stakeholderMeetingsRaw, formConfigs, feedbackSubmissions, stakeholderSetting] = await Promise.all([
            ProductItemModel.find(wsScope(NOT_DELETED_FILTER), 'id poc product status clickupStatus taskLink deadline productDeadline finalRelease notes finalReleaseCompleted createdAt updatedAt').lean(),
            StudentProjectModel.find(wsScope(NOT_DELETED_FILTER), 'id poc product status clickupStatus taskLink deadline productDeadline completeInfoDate title thingsWeBuild finalRelease finalReleaseCompleted createdAt updatedAt').lean(),
            Promise.resolve([]),
            DailyIssueModel.find(wsScope(NOT_DELETED_FILTER), 'id poc contact product status clickupStatus taskLink deadline module issues notes type finalRelease finalReleaseCompleted createdAt updatedAt').lean(),
            StudentMeetingModel.find(wsScope(NOT_DELETED_FILTER), 'id poc product status clickupStatus taskLink deadline productDeadline date cohort summary notes finalRelease finalReleaseCompleted createdAt updatedAt').lean(),
            ConfigSpeakerModel.find(wsScope({}), 'name').lean(),
            ConfigProductGroupModel.find(wsScope({})).lean(),
            ConfigStatusModel.find(wsScope({})).lean(),
            AMASessionModel.find(wsScope(NOT_DELETED_FILTER), 'id date cohort topic speaker link status pinned discussion').lean(),
            AdminCallModel.find(wsScope(NOT_DELETED_FILTER), 'id date cohortTopic adminPoc status discussion actions pinned').lean(),
            TarunSirMeetingModel.find(wsScope(NOT_DELETED_FILTER), 'id date cohortTopic adminPoc status discussion actions pinned').lean(),
            StakeholderMeetingModel.find(wsScope(NOT_DELETED_FILTER), 'id tabId date cohortTopic adminPoc status discussion actions').lean(),
            FeedbackFormConfigModel.find(wsScope({})).lean(),
            FeedbackSubmissionModel.find(wsScope({})).lean(),
            GlobalSettingsModel.findOne(wsScope({ key: 'stakeholderTabs' })).lean()
          ]);
          const { tabs: orderedStakeholderTabs, labelMap: stakeholderLabels } = getStakeholderTabsFromSettings(stakeholderSetting);

          const products = productsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const projects = projectsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const content = contentRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const issues = issuesRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const meetings = meetingsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const amaSessions = amaSessionsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const adminCalls = adminCallsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const tarunSirMeetings = tarunSirMeetingsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));

          const mainProductTasks = products
            .filter((item: any) => {
              if (item.id.startsWith('prod-temp-')) return false;

              if (item.id.startsWith('prod-ama-')) {
                if (item.notes && item.notes.includes('AMA Session ID:')) {
                  const match = item.notes.match(/AMA Session ID:\s*([^\s,;\]]+)/);
                  if (match && match[1]) {
                    const parentExists = amaSessions.some((ama: any) => ama.id === match[1]);
                    if (!parentExists) return false;
                  } else {
                    return false;
                  }
                } else {
                  return false;
                }
              }

              if (item.id.startsWith('prod-call-')) {
                if (item.notes && item.notes.includes('Admin Call ID:')) {
                  const match = item.notes.match(/Admin Call ID:\s*([^\s,;\]]+)/);
                  if (match && match[1]) {
                    const parentExists = adminCalls.some((call: any) => call.id === match[1]);
                    if (!parentExists) return false;
                  } else {
                    return false;
                  }
                } else {
                  return false;
                }
              }

              if (item.id.startsWith('prod-tarun-')) {
                if (item.notes && item.notes.includes('Tarun Sir Meeting ID:')) {
                  const match = item.notes.match(/Tarun Sir Meeting ID:\s*([^\s,;\]]+)/);
                  if (match && match[1]) {
                    const parentExists = tarunSirMeetings.some((call: any) => call.id === match[1]);
                    if (!parentExists) return false;
                  } else {
                    return false;
                  }
                } else {
                  return false;
                }
              }

              return true;
            })
            .map((item: any) => {
              const isRelatedFeature = item.id.startsWith('prod-ama-') || item.id.startsWith('prod-call-');
              const isBreakdown = item.id.startsWith('prod-breakdown-');
              const itemSource = isRelatedFeature
                ? 'AMA & Meetings'
                : isBreakdown
                  ? 'Product Breakdown'
                  : 'Priority Requests';
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              return {
                id: item.id,
                poc: item.poc || '',
                product: item.product || '',
                status: toProductStatus(item.status),
                clickupStatus: hasLink ? (item.clickupStatus || '') : '',
                taskLink: item.taskLink || '',
                date: item.deadline || item.productDeadline || '',
                feature: item.feature || '',
                notes: item.notes || '',
                source: itemSource,
                finalReleaseCompleted: !!item.finalReleaseCompleted,
                finalRelease: item.finalRelease || '',
                createdAt: item.createdAt,
                updatedAt: item.updatedAt
              };
            });

          const projectTasks = projects.map((item: any) => {
            const hasLink = item.taskLink && item.taskLink.trim() !== '';
            return {
              id: item.id,
              poc: item.poc || '',
              product: item.product || '',
              status: toProductStatus(item.status),
              clickupStatus: hasLink ? (item.clickupStatus || '') : '',
              taskLink: item.taskLink || '',
              date: item.deadline || item.productDeadline || item.completeInfoDate || '',
              feature: item.title || '',
              source: 'Student Projects',
              finalReleaseCompleted: !!item.finalReleaseCompleted,
              finalRelease: item.finalRelease || '',
              createdAt: item.createdAt,
              updatedAt: item.updatedAt
            };
          });

          const contentTasks = content.map((item: any) => {
            const hasLink = item.draftLink && item.draftLink.trim() !== '';
            return {
              id: item.id,
              poc: item.poc || '',
              product: item.product || '',
              status: toProductStatus(item.status),
              clickupStatus: hasLink ? (item.clickupStatus || '') : '',
              taskLink: item.draftLink || '',
              date: item.deadline || item.productDeadline || item.publishDate || '',
              feature: item.module || '',
              source: 'Content Pipeline',
              finalReleaseCompleted: !!item.finalReleaseCompleted,
              finalRelease: item.finalRelease || '',
              createdAt: item.createdAt,
              updatedAt: item.updatedAt
            };
          });

          const issueTasks = issues.map((item: any) => {
            const hasLink = item.taskLink && item.taskLink.trim() !== '';
            return {
              id: item.id,
              poc: item.poc || '',
              product: item.product || '',
              status: toProductStatus(item.status),
              clickupStatus: hasLink ? (item.clickupStatus || '') : '',
              taskLink: item.taskLink || '',
              date: item.deadline || item.productDeadline || '',
              feature: item.module || `Issue #${item.id}`,
              source: 'Daily Issues Log',
              finalReleaseCompleted: !!item.finalReleaseCompleted,
              finalRelease: item.finalRelease || '',
              createdAt: item.createdAt,
              updatedAt: item.updatedAt
            };
          });

          const meetingTasks = meetings.map((item: any) => {
            const hasLink = item.taskLink && item.taskLink.trim() !== '';
            return {
              id: item.id,
              poc: item.poc || '',
              product: item.product || '',
              status: toProductStatus(item.status),
              clickupStatus: hasLink ? (item.clickupStatus || '') : '',
              taskLink: item.taskLink || '',
              date: item.deadline || item.productDeadline || item.date || '',
              feature: item.cohort || '',
              notes: item.notes || '',
              source: 'AMA & Meetings',
              finalReleaseCompleted: !!item.finalReleaseCompleted,
              finalRelease: item.finalRelease || '',
              createdAt: item.createdAt,
              updatedAt: item.updatedAt
            };
          });

          const allUnifiedTasks = [
            ...mainProductTasks,
            ...projectTasks,
            ...contentTasks,
            ...issueTasks,
            ...meetingTasks
          ];

          const { start: filterStart, end: filterEnd } = getFilterDates(dateRangeType, customStartDate, customEndDate);
          let validItems = allUnifiedTasks.filter((item: any) => isWithinDateRange(item.date, filterStart, filterEnd));

          const hideReleased = url.searchParams.get('hideReleased') === 'true';
          if (hideReleased) {
            validItems = validItems.filter((item: any) => {
              return !item.finalReleaseCompleted;
            });
          }

          const productStatuses = configStatuses.filter((s: any) => s.scope === 'product' || s.scope === 'all');

          let activeStatuses: any[] = [];
          if (statusType === 'my') {
            activeStatuses = productStatuses.map((s: any) => ({ id: s.id, label: s.label, color: s.color }));
          } else {
            const unique = Array.from(new Set(validItems.map((item: any) => item.clickupStatus).filter((s: any) => s && s.trim() !== '')));
            const orderWeight = (status: string) => {
              const s = status.toLowerCase();
              if (s === 'open' || s === 'todo' || s === 'to do' || s === 'backlog') return 1;
              if (s === 'closed' || s === 'done' || s === 'completed' || s === 'delivered') return 9;
              if (s === 'testing' || s === 'review') return 5;
              return 3;
            };
            unique.sort((a: string, b: string) => orderWeight(a) - orderWeight(b) || a.localeCompare(b));

            const getClickupColor = (status: string) => {
              const s = status.toLowerCase().trim();
              if (['closed', 'done', 'completed', 'delivered', 'complete', 'resolved'].includes(s)) return '#10b981'; // Green
              if (['open', 'todo', 'to do', 'backlog', 'unstarted'].includes(s)) return '#6b7280'; // Grey
              if (['in progress', 'active', 'development', 'dev', 'in design', 'design', 'building'].includes(s)) return '#3b82f6'; // Blue
              if (['under review', 'review', 'discuss', 'discussing', 'discuss/review', 'in review', 'to review'].includes(s)) return '#f97316'; // Orange / Amber
              if (['testing', 'tested', 'qa', 'quality assurance', 'bug verification'].includes(s)) return '#a855f7'; // Purple / Violet
              if (['on hold', 'hold', 'paused', 'blocked', 'stuck', 'cancelled'].includes(s)) return '#ef4444'; // Red

              // Fallback to a stable hex color using hash
              let hash = 0;
              for (let i = 0; i < s.length; i++) {
                hash = s.charCodeAt(i) + ((hash << 5) - hash);
              }
              const hexColors = [
                '#7c3aed', // Purple
                '#db2777', // Pink
                '#0284c7', // Cyan
                '#059669', // Emerald
                '#ea580c', // Orange
                '#e11d48', // Rose
                '#4f46e5', // Indigo
                '#0891b2', // Teal
                '#ca8a04'  // Yellow
              ];
              return hexColors[Math.abs(hash) % hexColors.length];
            };

            activeStatuses = unique.map((status: string, idx: number) => ({
              id: `clickup-${idx}`,
              label: status,
              color: getClickupColor(status)
            }));
          }

          const configuredSpeakers = speakers.map((s: any) => s.name);
          const dataPocs = Array.from(new Set(validItems.map((item: any) => item.poc).filter((p: any) => p && p.trim() !== '')));
          const allPocs = [...Array.from(new Set([...configuredSpeakers, ...dataPocs])), 'No POC Assigned'];

          const rows = allPocs.map(poc => {
            const pocItems = poc === 'No POC Assigned'
              ? validItems.filter((item: any) => !item.poc || item.poc.trim() === '')
              : validItems.filter((item: any) => item.poc === poc);

            const statusCounts: Record<string, number> = {};
            activeStatuses.forEach(status => {
              if (statusType === 'my') {
                statusCounts[status.label] = pocItems.filter((item: any) => isSameStatus(item.status, status.label)).length;
              } else {
                statusCounts[status.label] = pocItems.filter((item: any) => (item.clickupStatus || '').toLowerCase().trim() === status.label.toLowerCase().trim()).length;
              }
            });

            const noStatus = statusType === 'my'
              ? pocItems.filter((item: any) => !item.status || item.status.trim() === '' || !activeStatuses.some(status => isSameStatus(item.status, status.label))).length
              : pocItems.filter((item: any) => !item.clickupStatus || item.clickupStatus.trim() === '' || !activeStatuses.some(status => (item.clickupStatus || '').toLowerCase().trim() === status.label.toLowerCase().trim())).length;
            const total = pocItems.length;
            const clickupCount = pocItems.filter((item: any) => item.taskLink && item.taskLink.trim() !== '').length;
            const releasedCount = pocItems.filter((item: any) => !!item.finalReleaseCompleted).length;

            return {
              poc,
              statusCounts,
              noStatus,
              total,
              clickupCount,
              releasedCount,
            };
          });

          const configuredProductGroups = productGroups.map((g: any) => g.name);
          const dataProductGroups = Array.from(new Set(validItems.map((item: any) => item.product).filter((p: any) => p && p.trim() !== '')));
          const allProductGroups = [...Array.from(new Set([...configuredProductGroups, ...dataProductGroups])), 'No Product Group Assigned'];

          const productGroupRows = allProductGroups.map(prodGroup => {
            const prodItems = prodGroup === 'No Product Group Assigned'
              ? validItems.filter((item: any) => !item.product || item.product.trim() === '')
              : validItems.filter((item: any) => item.product === prodGroup);

            const statusCounts: Record<string, number> = {};
            activeStatuses.forEach(status => {
              if (statusType === 'my') {
                statusCounts[status.label] = prodItems.filter((item: any) => isSameStatus(item.status, status.label)).length;
              } else {
                statusCounts[status.label] = prodItems.filter((item: any) => (item.clickupStatus || '').toLowerCase().trim() === status.label.toLowerCase().trim()).length;
              }
            });

            const noStatus = statusType === 'my'
              ? prodItems.filter((item: any) => !item.status || item.status.trim() === '' || !activeStatuses.some(status => isSameStatus(item.status, status.label))).length
              : prodItems.filter((item: any) => !item.clickupStatus || item.clickupStatus.trim() === '' || !activeStatuses.some(status => (item.clickupStatus || '').toLowerCase().trim() === status.label.toLowerCase().trim())).length;
            const total = prodItems.length;
            const clickupCount = prodItems.filter((item: any) => item.taskLink && item.taskLink.trim() !== '').length;
            const releasedCount = prodItems.filter((item: any) => !!item.finalReleaseCompleted).length;

            const matchedGroup = productGroups.find((g: any) => g.name === prodGroup);
            const color = matchedGroup ? matchedGroup.color : '#6b7280';

            return {
              productGroup: prodGroup,
              color,
              statusCounts,
              noStatus,
              total,
              clickupCount,
              releasedCount,
            };
          });

          const filteredAmaSessions = amaSessions.filter((ama: any) => isWithinDateRange(ama.date, filterStart, filterEnd));
          const filteredAdminCalls = adminCalls.filter((call: any) => isWithinDateRange(call.date, filterStart, filterEnd));
          const filteredTarunSirMeetings = tarunSirMeetings.filter((call: any) => isWithinDateRange(call.date, filterStart, filterEnd));

          const getAmaRelatedFeatures = (ama: any) => {
            return validItems.filter((item: any) =>
              item.notes &&
              item.notes.includes(`AMA Session ID: ${ama.id}`)
            );
          };

          const getAdminCallRelatedFeatures = (call: any) => {
            return validItems.filter((item: any) =>
              item.notes &&
              item.notes.includes(`Admin Call ID: ${call.id}`)
            );
          };

          const getTarunSirMeetingRelatedFeatures = (call: any) => {
            return validItems.filter((item: any) =>
              item.notes &&
              item.notes.includes(`Tarun Sir Meeting ID: ${call.id}`)
            );
          };

          const allAmaFeatures: any[] = [];
          filteredAmaSessions.forEach((ama: any) => {
            const feats = getAmaRelatedFeatures(ama);
            feats.forEach(f => {
              if (!allAmaFeatures.some(x => x.id === f.id)) allAmaFeatures.push(f);
            });
          });

          const allAdminFeatures: any[] = [];
          filteredAdminCalls.forEach((call: any) => {
            const feats = getAdminCallRelatedFeatures(call);
            feats.forEach(f => {
              if (!allAdminFeatures.some(x => x.id === f.id)) allAdminFeatures.push(f);
            });
          });

          const allTarunFeatures: any[] = [];
          filteredTarunSirMeetings.forEach((call: any) => {
            const feats = getTarunSirMeetingRelatedFeatures(call);
            feats.forEach(f => {
              if (!allTarunFeatures.some(x => x.id === f.id)) allTarunFeatures.push(f);
            });
          });

          const getCategoryRating = (cat: string) => {
            const submissions = feedbackSubmissions.filter((sub: any) => sub.category === cat);
            if (submissions.length === 0) return null;

            const scores: number[] = [];
            let ratedSubmissionCount = 0;
            submissions.forEach((sub: any) => {
              const config = (sub.formId ? formConfigs.find((c: any) => c.id === sub.formId) : null)
                || formConfigs.find((c: any) => c.category === cat && c.isDefault)
                || formConfigs.find((c: any) => c.category === cat && c.enabled)
                || formConfigs.find((c: any) => c.category === cat);
              const ratingFields = (config?.fields || []).filter((field: any) => field.type === 'rating');
              let hasRating = false;
              ratingFields.forEach((field: any) => {
                const score = Number(sub.answers?.[field.id]);
                if (!isNaN(score) && score > 0) {
                  scores.push(score);
                  hasRating = true;
                }
              });
              if (hasRating) ratedSubmissionCount += 1;
            });

            if (scores.length === 0) return null;
            return {
              avg: (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1),
              count: ratedSubmissionCount
            };
          };

          const getMeetingCategoryStats = (features: any[]) => {
            const statusCounts: Record<string, number> = {};
            activeStatuses.forEach(status => {
              if (statusType === 'my') {
                statusCounts[status.label] = features.filter((item: any) => isSameStatus(item.status, status.label)).length;
              } else {
                statusCounts[status.label] = features.filter((item: any) => (item.clickupStatus || '').toLowerCase().trim() === status.label.toLowerCase().trim()).length;
              }
            });

            const noStatus = statusType === 'my'
              ? features.filter((item: any) => !item.status || item.status.trim() === '' || !activeStatuses.some(status => isSameStatus(item.status, status.label))).length
              : features.filter((item: any) => !item.clickupStatus || item.clickupStatus.trim() === '' || !activeStatuses.some(status => (item.clickupStatus || '').toLowerCase().trim() === status.label.toLowerCase().trim())).length;

            return { statusCounts, noStatus };
          };

          const meetingRows = orderedStakeholderTabs.map((tab: any) => {
            if (tab.id === 'meetings') {
              return {
                category: tab.label,
                tabId: tab.id,
                formCategory: 'ama-meetings',
                featuresCount: allAmaFeatures.length,
                clickupCount: allAmaFeatures.filter(item => item.taskLink && item.taskLink.trim() !== '').length,
                releasedCount: allAmaFeatures.filter(item => !!item.finalReleaseCompleted).length,
                callCount: filteredAmaSessions.length,
                rating: getCategoryRating('ama-meetings'),
                ...getMeetingCategoryStats(allAmaFeatures)
              };
            }
            if (tab.id === 'admin') {
              return {
                category: tab.label,
                tabId: tab.id,
                formCategory: 'admin-calls',
                featuresCount: allAdminFeatures.length,
                clickupCount: allAdminFeatures.filter(item => item.taskLink && item.taskLink.trim() !== '').length,
                releasedCount: allAdminFeatures.filter(item => !!item.finalReleaseCompleted).length,
                callCount: filteredAdminCalls.length,
                rating: getCategoryRating('admin-calls'),
                ...getMeetingCategoryStats(allAdminFeatures)
              };
            }
            if (tab.id === 'tarun-meetings') {
              return {
                category: tab.label,
                tabId: tab.id,
                formCategory: null,
                featuresCount: allTarunFeatures.length,
                clickupCount: allTarunFeatures.filter(item => item.taskLink && item.taskLink.trim() !== '').length,
                releasedCount: allTarunFeatures.filter(item => !!item.finalReleaseCompleted).length,
                callCount: filteredTarunSirMeetings.length,
                rating: null,
                ...getMeetingCategoryStats(allTarunFeatures)
              };
            }
            const customMeetings = (stakeholderMeetingsRaw as any[]).filter(
              (m: any) => m.tabId === tab.id && isWithinDateRange(m.date, filterStart, filterEnd)
            );
            const customFeatures: any[] = [];
            customMeetings.forEach((m: any) => {
              const mid = m.id || String(m._id);
              validItems.forEach((item: any) => {
                if (item.notes && item.notes.includes(`Stakeholder Meeting ID: ${mid}`) && !customFeatures.some(x => x.id === item.id)) {
                  customFeatures.push(item);
                }
              });
            });
            return {
              category: tab.label,
              tabId: tab.id,
              formCategory: null,
              featuresCount: customFeatures.length,
              clickupCount: customFeatures.filter(item => item.taskLink && item.taskLink.trim() !== '').length,
              releasedCount: customFeatures.filter(item => !!item.finalReleaseCompleted).length,
              callCount: customMeetings.length,
              rating: null,
              ...getMeetingCategoryStats(customFeatures)
            };
          });

          // Overall Totals
          const overallTotal = validItems.length;
          const overallClickup = validItems.filter(item => item.taskLink && item.taskLink.trim() !== '').length;
          const overallReleased = validItems.filter(item => !!item.finalReleaseCompleted).length;
          const overallStatusTotals: Record<string, number> = {};
          activeStatuses.forEach(status => {
            if (statusType === 'my') {
              overallStatusTotals[status.label] = validItems.filter(item => isSameStatus(item.status, status.label)).length;
            } else {
              overallStatusTotals[status.label] = validItems.filter(item => (item.clickupStatus || '').toLowerCase().trim() === status.label.toLowerCase().trim()).length;
            }
          });
          const overallNoStatus = statusType === 'my'
            ? validItems.filter(item => !item.status || item.status.trim() === '' || !activeStatuses.some(status => isSameStatus(item.status, status.label))).length
            : validItems.filter(item => !item.clickupStatus || item.clickupStatus.trim() === '' || !activeStatuses.some(status => (item.clickupStatus || '').toLowerCase().trim() === status.label.toLowerCase().trim())).length;

          // Last 30 Days Metrics calculation
          const isTaskCompleted = (statusStr: string) => {
            if (!statusStr) return false;
            const s = statusStr.toLowerCase().trim();
            return ['completed', 'delivered', 'done', 'closed', 'tested', 'released'].includes(s);
          };

          const parseToDateString = (dateStr: string | undefined): string => {
            if (!dateStr) return '';
            if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
            if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) {
              const [d, m, y] = dateStr.split('-');
              return `${y}-${m}-${d}`;
            }
            try {
              const d = new Date(dateStr);
              if (!isNaN(d.getTime())) {
                return d.toISOString().split('T')[0];
              }
            } catch (e) { }
            return dateStr;
          };

          const thirtyDaysAgo = new Date();
          thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
          thirtyDaysAgo.setHours(0, 0, 0, 0);

          const doneInLast30DaysCount = allUnifiedTasks.filter((item: any) => {
            if (!isTaskCompleted(item.status)) return false;
            if (!item.updatedAt) return false;
            const updatedDate = new Date(item.updatedAt);
            return updatedDate >= thirtyDaysAgo;
          }).length;

          const releasedInLast30DaysCount = allUnifiedTasks.filter((item: any) => {
            if (!item.finalRelease || !item.finalReleaseCompleted) return false;
            try {
              const releaseDate = new Date(parseToDateString(item.finalRelease));
              if (isNaN(releaseDate.getTime())) return false;
              const today = new Date();
              today.setHours(23, 59, 59, 999);
              return releaseDate >= thirtyDaysAgo && releaseDate <= today;
            } catch (e) {
              return false;
            }
          }).length;

          return res.status(200).json({
            success: true,
            data: {
              activeStatuses,
              rows,
              productGroupRows,
              meetingRows,
              overallTotal,
              overallClickup,
              overallStatusTotals,
              overallNoStatus,
              overallReleased,
              doneInLast30DaysCount,
              releasedInLast30DaysCount
            }
          });
        }

        if (action === 'weekly-report') {
          const formatShortDate = (dateStr: string): string => {
            const parsed = parseDate(dateStr);
            if (!parsed) return dateStr || '';
            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            return `${parsed.getDate()} ${months[parsed.getMonth()]}`;
          };

          const toMidnight = (d: Date) => {
            const copy = new Date(d);
            copy.setHours(0, 0, 0, 0);
            return copy;
          };
          const toEndOfDay = (d: Date) => {
            const copy = new Date(d);
            copy.setHours(23, 59, 59, 999);
            return copy;
          };

          // Default current week: Monday to Friday of this week
          const now = new Date();
          const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon...
          const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
          const defaultMon = new Date(now);
          defaultMon.setDate(now.getDate() + diffToMon);
          const defaultFri = new Date(defaultMon);
          defaultFri.setDate(defaultMon.getDate() + 4);
          const defaultLastMon = new Date(defaultMon);
          defaultLastMon.setDate(defaultMon.getDate() - 7);
          const defaultLastFri = new Date(defaultLastMon);
          defaultLastFri.setDate(defaultLastMon.getDate() + 4);

          const weekStartParam = url.searchParams.get('weekStart');
          const weekEndParam = url.searchParams.get('weekEnd');
          const lastWeekStartParam = url.searchParams.get('lastWeekStart');
          const lastWeekEndParam = url.searchParams.get('lastWeekEnd');
          const productFilter = (url.searchParams.get('product') || '').trim();

          const weekStart = toMidnight(weekStartParam ? (parseDate(weekStartParam) || defaultMon) : defaultMon);
          const weekEnd = toEndOfDay(weekEndParam ? (parseDate(weekEndParam) || defaultFri) : defaultFri);
          const lastWeekStart = toMidnight(lastWeekStartParam ? (parseDate(lastWeekStartParam) || defaultLastMon) : defaultLastMon);
          const lastWeekEnd = toEndOfDay(lastWeekEndParam ? (parseDate(lastWeekEndParam) || defaultLastFri) : defaultLastFri);

          const [productsRaw, issuesRaw, projectsRaw, meetingsRaw] = await Promise.all([
            ProductItemModel.find(NOT_DELETED_FILTER, 'id feature cohort product category status clickupStatus clickupAssignee poc taskLink productDeadline productDeadlineCompleted uiux uiuxCompleted deadline deadlineCompleted finalRelease finalReleaseCompleted blocker').lean(),
            DailyIssueModel.find(NOT_DELETED_FILTER, 'id module cohort product category status clickupStatus clickupAssignee poc taskLink productDeadline productDeadlineCompleted uiux uiuxCompleted deadline deadlineCompleted finalRelease finalReleaseCompleted blocker type').lean(),
            StudentProjectModel.find(NOT_DELETED_FILTER, 'id title product category status clickupStatus clickupAssignee poc taskLink productDeadline productDeadlineCompleted uiux uiuxCompleted deadline deadlineCompleted finalRelease finalReleaseCompleted blocker').lean(),
            StudentMeetingModel.find(NOT_DELETED_FILTER, 'id summary cohort product category status clickupStatus clickupAssignee poc taskLink productDeadline productDeadlineCompleted uiux uiuxCompleted deadline deadlineCompleted finalRelease finalReleaseCompleted blocker').lean()
          ]);

          const normalizedTasks: any[] = [
            ...productsRaw
              .filter((p: any) => !String(p.id || '').startsWith('prod-temp-'))
              .map((p: any) => ({
                id: p.id || String(p._id),
                task: p.feature || '',
                from: p.category || p.cohort || '',
                product: p.product || '',
                assignee: p.clickupAssignee || p.poc || '',
                taskLink: p.taskLink || '',
                status: p.status || '',
                clickupStatus: p.clickupStatus || '',
                blocker: p.blocker || '',
                productDeadline: p.productDeadline || '',
                productDeadlineCompleted: !!p.productDeadlineCompleted,
                uiux: p.uiux || '',
                uiuxCompleted: !!p.uiuxCompleted,
                deadline: p.deadline || '',
                deadlineCompleted: !!p.deadlineCompleted,
                finalRelease: p.finalRelease || '',
                finalReleaseCompleted: !!p.finalReleaseCompleted
              })),
            ...issuesRaw.map((i: any) => ({
              id: i.id || String(i._id),
              task: i.module || `Issue #${i.id}`,
              from: i.category || i.cohort || '',
              product: i.product || '',
              assignee: i.clickupAssignee || i.poc || '',
              taskLink: i.taskLink || '',
              status: i.status || '',
              clickupStatus: i.clickupStatus || '',
              blocker: i.blocker || '',
              productDeadline: i.productDeadline || '',
              productDeadlineCompleted: !!i.productDeadlineCompleted,
              uiux: i.uiux || '',
              uiuxCompleted: !!i.uiuxCompleted,
              deadline: i.deadline || '',
              deadlineCompleted: !!i.deadlineCompleted,
              finalRelease: i.finalRelease || '',
              finalReleaseCompleted: !!i.finalReleaseCompleted
            })),
            ...projectsRaw.map((pr: any) => ({
              id: pr.id || String(pr._id),
              task: pr.title || '',
              from: pr.category || '',
              product: pr.product || '',
              assignee: pr.clickupAssignee || pr.poc || '',
              taskLink: pr.taskLink || '',
              status: pr.status || '',
              clickupStatus: pr.clickupStatus || '',
              blocker: pr.blocker || '',
              productDeadline: pr.productDeadline || '',
              productDeadlineCompleted: !!pr.productDeadlineCompleted,
              uiux: pr.uiux || '',
              uiuxCompleted: !!pr.uiuxCompleted,
              deadline: pr.deadline || '',
              deadlineCompleted: !!pr.deadlineCompleted,
              finalRelease: pr.finalRelease || '',
              finalReleaseCompleted: !!pr.finalReleaseCompleted
            })),
            ...meetingsRaw.map((m: any) => ({
              id: m.id || String(m._id),
              task: m.summary || m.cohort || '',
              from: m.category || m.cohort || '',
              product: m.product || '',
              assignee: m.clickupAssignee || m.poc || '',
              taskLink: m.taskLink || '',
              status: m.status || '',
              clickupStatus: m.clickupStatus || '',
              blocker: m.blocker || '',
              productDeadline: m.productDeadline || '',
              productDeadlineCompleted: !!m.productDeadlineCompleted,
              uiux: m.uiux || '',
              uiuxCompleted: !!m.uiuxCompleted,
              deadline: m.deadline || '',
              deadlineCompleted: !!m.deadlineCompleted,
              finalRelease: m.finalRelease || '',
              finalReleaseCompleted: !!m.finalReleaseCompleted
            }))
          ].filter(item => {
            if (!item.task.trim()) return false;
            if (productFilter && productFilter !== 'All') {
              return item.product.toLowerCase().trim() === productFilter.toLowerCase();
            }
            return true;
          });

          const trackOrder: Record<string, number> = {
            'Product': 1,
            'UI/UX Design': 2,
            'Dev': 3,
            'Release': 4
          };

          const tracks: Array<{ track: string; dateField: string; completedField: string }> = [
            { track: 'Product', dateField: 'productDeadline', completedField: 'productDeadlineCompleted' },
            { track: 'UI/UX Design', dateField: 'uiux', completedField: 'uiuxCompleted' },
            { track: 'Dev', dateField: 'deadline', completedField: 'deadlineCompleted' },
            { track: 'Release', dateField: 'finalRelease', completedField: 'finalReleaseCompleted' }
          ];

          const currentWeekDeliverables: any[] = [];
          const lastWeekGoals: any[] = [];
          const backlogs: any[] = [];

          const isDoneStatus = (s: string) => ['completed', 'delivered', 'done', 'closed', 'tested', 'released'].includes((s || '').toLowerCase().trim());
          const isBacklogStatus = (s: string) => ['on hold', 'information pending', 'info pending', 'backlog', 'approval pending', 'under review', 'not started'].includes((s || '').toLowerCase().trim());

          for (const item of normalizedTasks) {
            const overallDone = item.finalReleaseCompleted || isDoneStatus(item.status);
            let hasAnyDateInWindow = false;

            for (const t of tracks) {
              const rawDate = item[t.dateField];
              if (!rawDate) continue;
              const parsed = parseDate(rawDate);
              if (!parsed) continue;

              const inCurrentWeek = parsed >= weekStart && parsed <= weekEnd;
              const inLastWeekWindow = parsed >= lastWeekStart && parsed <= lastWeekEnd;

              if (inCurrentWeek) {
                hasAnyDateInWindow = true;
                let deliverableStatus = item.status || item.clickupStatus || 'In Progress';
                if (item.finalReleaseCompleted && (t.track === 'Release' || t.track === 'Dev')) {
                  deliverableStatus = 'Done & Released';
                } else if (item[t.completedField] || isDoneStatus(item.status)) {
                  deliverableStatus = 'Done';
                }
                currentWeekDeliverables.push({
                  id: item.id,
                  track: t.track,
                  task: item.task,
                  from: item.from,
                  assignee: item.assignee,
                  taskLink: item.taskLink || '',
                  completionBy: formatShortDate(rawDate),
                  status: deliverableStatus,
                  rawDate: parsed.toISOString(),
                  completed: !!item[t.completedField]
                });
              }

              if (inLastWeekWindow) {
                hasAnyDateInWindow = true;
                let goalStatus = item.status || 'In Progress';
                if (item.finalReleaseCompleted && (t.track === 'Release' || t.track === 'Dev')) {
                  goalStatus = 'Done & Released';
                } else if (item[t.completedField] || isDoneStatus(item.status)) {
                  goalStatus = 'Done';
                } else if (inCurrentWeek) {
                  goalStatus = `Updated - ${formatShortDate(rawDate)}`;
                }

                lastWeekGoals.push({
                  id: item.id,
                  track: t.track,
                  task: item.task,
                  from: item.from,
                  assignee: item.assignee,
                  taskLink: item.taskLink || '',
                  completionBy: formatShortDate(rawDate),
                  status: goalStatus,
                  rawDate: parsed.toISOString()
                });
              }
            }

            if (!overallDone && !hasAnyDateInWindow) {
              const noDates = !item.productDeadline && !item.uiux && !item.deadline && !item.finalRelease;
              if (isBacklogStatus(item.status) || item.blocker || noDates) {
                const cuStatus = (item.clickupStatus || '').toLowerCase();
                let track = 'Product';
                if (item.deadline || ['development', 'in progress', 'testing', 'dev'].includes(cuStatus)) {
                  track = 'Dev';
                } else if (item.uiux) {
                  track = 'UI/UX Design';
                }
                const nextDate = item.finalRelease || item.deadline || item.uiux || item.productDeadline || '';
                backlogs.push({
                  id: item.id,
                  track,
                  task: item.task,
                  from: item.from,
                  assignee: item.assignee,
                  taskLink: item.taskLink || '',
                  completionBy: item.blocker || item.status || (nextDate ? formatShortDate(nextDate) : '')
                });
              }
            }
          }

          const sortDeliverables = (a: any, b: any) =>
            (trackOrder[a.track] || 99) - (trackOrder[b.track] || 99) ||
            String(a.rawDate || '').localeCompare(String(b.rawDate || ''));

          currentWeekDeliverables.sort(sortDeliverables);
          lastWeekGoals.sort(sortDeliverables);
          backlogs.sort((a, b) => (trackOrder[a.track] || 99) - (trackOrder[b.track] || 99));

          return res.status(200).json({
            success: true,
            data: {
              weekLabel: `${formatShortDate(weekStart.toISOString())} - ${formatShortDate(weekEnd.toISOString())}`,
              lastWeekLabel: `${formatShortDate(lastWeekStart.toISOString())} - ${formatShortDate(lastWeekEnd.toISOString())}`,
              currentWeekDeliverables,
              backlogs,
              lastWeekGoals
            }
          });
        }

        if (action === 'dashboard-list') {
          const source = url.searchParams.get('source') || '';
          const poc = url.searchParams.get('poc') || '';
          const status = url.searchParams.get('status') || '';
          const statusType = url.searchParams.get('statusType') || 'my';
          const productGroup = url.searchParams.get('productGroup') || '';
          const meetingCategory = url.searchParams.get('meetingCategory') || '';
          const dateRangeType = url.searchParams.get('dateRangeType') || 'all';
          const customStartDate = url.searchParams.get('startDate') || '';
          const customEndDate = url.searchParams.get('endDate') || '';
          const doneLast30 = url.searchParams.get('doneLast30') === 'true';
          const releaseLast30 = url.searchParams.get('releaseLast30') === 'true';

          const isTaskCompleted = (statusStr: string) => {
            if (!statusStr) return false;
            const s = statusStr.toLowerCase().trim();
            return ['completed', 'delivered', 'done', 'closed', 'tested', 'released'].includes(s);
          };

          console.log('DASHBOARD-LIST PARAMS:', { source, poc, status, statusType, productGroup, meetingCategory, dateRangeType, customStartDate, customEndDate, doneLast30, releaseLast30 });

          if (doneLast30 || releaseLast30) {
            const [productsRaw, projectsRaw, contentRaw, issuesRaw, meetingsRaw] = await Promise.all([
              ProductItemModel.find({}, 'id feature poc product status clickupStatus clickupAssignee taskLink deadline productDeadline finalRelease notes finalReleaseCompleted createdAt updatedAt').lean(),
              StudentProjectModel.find({}, 'id poc product status clickupStatus clickupAssignee taskLink deadline productDeadline completeInfoDate title thingsWeBuild finalRelease finalReleaseCompleted createdAt updatedAt').lean(),
              Promise.resolve([]),
              DailyIssueModel.find({}, 'id poc clickupAssignee contact product status clickupStatus taskLink deadline module issues notes type finalRelease finalReleaseCompleted createdAt updatedAt').lean(),
              StudentMeetingModel.find({}, 'id poc product status clickupStatus clickupAssignee taskLink deadline productDeadline date cohort summary notes finalRelease finalReleaseCompleted createdAt updatedAt').lean(),
            ]);

            const products = productsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
            const projects = projectsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
            const content = contentRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
            const issues = issuesRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
            const meetings = meetingsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));

            const mainProductTasks = products.map((item: any) => {
              const isRelatedFeature = item.id.startsWith('prod-ama-') || item.id.startsWith('prod-call-');
              const isBreakdown = item.id.startsWith('prod-breakdown-');
              const itemSource = isRelatedFeature ? 'AMA & Meetings' : isBreakdown ? 'Product Breakdown' : 'Priority Requests';
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              return {
                id: item.id,
                poc: item.poc || '',
                product: item.product || '',
                status: toProductStatus(item.status),
                clickupStatus: hasLink ? (item.clickupStatus || '') : '',
                clickupAssignee: item.clickupAssignee || '',
                taskLink: item.taskLink || '',
                date: item.deadline || item.productDeadline || '',
                feature: item.feature || '',
                notes: item.notes || '',
                source: itemSource,
                finalReleaseCompleted: !!item.finalReleaseCompleted,
                finalRelease: item.finalRelease || '',
                createdAt: item.createdAt,
                updatedAt: item.updatedAt
              };
            });

            const projectTasks = projects.map((item: any) => {
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              return {
                id: item.id,
                poc: item.poc || '',
                product: item.product || '',
                status: toProductStatus(item.status),
                clickupStatus: hasLink ? (item.clickupStatus || '') : '',
                clickupAssignee: item.clickupAssignee || '',
                taskLink: item.taskLink || '',
                date: item.deadline || item.productDeadline || item.completeInfoDate || '',
                feature: item.title || '',
                source: 'Student Projects',
                finalReleaseCompleted: !!item.finalReleaseCompleted,
                finalRelease: item.finalRelease || '',
                createdAt: item.createdAt,
                updatedAt: item.updatedAt
              };
            });

            const contentTasks = content.map((item: any) => {
              const hasLink = item.draftLink && item.draftLink.trim() !== '';
              return {
                id: item.id,
                poc: item.poc || '',
                product: item.product || '',
                status: toProductStatus(item.status),
                clickupStatus: hasLink ? (item.clickupStatus || '') : '',
                clickupAssignee: item.clickupAssignee || '',
                taskLink: item.draftLink || '',
                date: item.deadline || item.productDeadline || item.publishDate || '',
                feature: item.module || '',
                source: 'Content Pipeline',
                finalReleaseCompleted: !!item.finalReleaseCompleted,
                finalRelease: item.finalRelease || '',
                createdAt: item.createdAt,
                updatedAt: item.updatedAt
              };
            });

            const issueTasks = issues.map((item: any) => {
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              return {
                id: item.id,
                poc: item.poc || '',
                product: item.product || '',
                status: toProductStatus(item.status),
                clickupStatus: hasLink ? (item.clickupStatus || '') : '',
                clickupAssignee: item.clickupAssignee || '',
                taskLink: item.taskLink || '',
                date: item.deadline || item.productDeadline || '',
                feature: item.module || `Issue #${item.id}`,
                source: 'Daily Issues Log',
                finalReleaseCompleted: !!item.finalReleaseCompleted,
                finalRelease: item.finalRelease || '',
                createdAt: item.createdAt,
                updatedAt: item.updatedAt
              };
            });

            const meetingTasks = meetings.map((item: any) => {
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              return {
                id: item.id,
                poc: item.poc || '',
                product: item.product || '',
                status: toProductStatus(item.status),
                clickupStatus: hasLink ? (item.clickupStatus || '') : '',
                clickupAssignee: item.clickupAssignee || '',
                taskLink: item.taskLink || '',
                date: item.deadline || item.productDeadline || item.date || '',
                feature: item.cohort || '',
                notes: item.notes || '',
                source: 'AMA & Meetings',
                finalReleaseCompleted: !!item.finalReleaseCompleted,
                finalRelease: item.finalRelease || '',
                createdAt: item.createdAt,
                updatedAt: item.updatedAt
              };
            });

            const allTasks = [
              ...mainProductTasks,
              ...projectTasks,
              ...contentTasks,
              ...issueTasks,
              ...meetingTasks
            ];

            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            thirtyDaysAgo.setHours(0, 0, 0, 0);

            // isTaskCompleted helper defined at outer block scope

            const parseToDateString = (dateStr: string | undefined): string => {
              if (!dateStr) return '';
              if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
              if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) {
                const [d, m, y] = dateStr.split('-');
                return `${y}-${m}-${d}`;
              }
              try {
                const d = new Date(dateStr);
                if (!isNaN(d.getTime())) {
                  return d.toISOString().split('T')[0];
                }
              } catch (e) { }
              return dateStr;
            };

            let filteredTasks: any[] = [];
            if (doneLast30) {
              filteredTasks = allTasks.filter((item: any) => {
                if (!isTaskCompleted(item.status)) return false;
                if (!item.updatedAt) return false;
                const updatedDate = new Date(item.updatedAt);
                return updatedDate >= thirtyDaysAgo;
              });
            } else if (releaseLast30) {
              filteredTasks = allTasks.filter((item: any) => {
                if (!item.finalRelease || !item.finalReleaseCompleted) return false;
                try {
                  const releaseDate = new Date(parseToDateString(item.finalRelease));
                  if (isNaN(releaseDate.getTime())) return false;
                  const today = new Date();
                  today.setHours(23, 59, 59, 999);
                  return releaseDate >= thirtyDaysAgo && releaseDate <= today;
                } catch (e) {
                  return false;
                }
              });
            }

            // Sort tasks: put completed/released tasks at the bottom
            const sortedTasks = [...filteredTasks].sort((a, b) => {
              const aReleased = !!a.finalReleaseCompleted;
              const bReleased = !!b.finalReleaseCompleted;
              if (aReleased && !bReleased) return 1;
              if (!aReleased && bReleased) return -1;
              return 0;
            });

            const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
            const limit = Math.max(1, parseInt(url.searchParams.get('limit') || '10', 10));
            const startIndex = (page - 1) * limit;
            const paginated = sortedTasks.slice(startIndex, startIndex + limit);

            return res.status(200).json({
              success: true,
              data: paginated,
              total: sortedTasks.length
            });
          }

          const getPocFilter = (itemPoc?: string) => {
            if (!poc) return true;
            if (poc === 'No POC Assigned') return !itemPoc || itemPoc.trim() === '';
            return itemPoc === poc;
          };

          const getProductGroupFilter = (itemGroup?: string) => {
            if (!productGroup) return true;
            if (productGroup === 'No Product Group Assigned') return !itemGroup || itemGroup.trim() === '';
            return itemGroup === productGroup;
          };

          const getStatusFilter = (itemStatus?: string, itemClickupStatus?: string, link?: string) => {
            if (!status) return true;
            if (status === 'ClickUp Linked') {
              return !!link && link.trim() !== '';
            }
            const isNoStatus = status === 'No Status' || status === 'No ClickUp Status';
            if (isNoStatus) {
              if (statusType === 'my') {
                return !itemStatus || itemStatus.trim() === '';
              } else {
                return !itemClickupStatus || itemClickupStatus.trim() === '';
              }
            }
            if (statusType === 'my') {
              return isSameStatus(itemStatus, status);
            } else {
              return (itemClickupStatus || '').toLowerCase().trim() === status.toLowerCase().trim();
            }
          };

          const { start: filterStart, end: filterEnd } = getFilterDates(dateRangeType, customStartDate, customEndDate);

          if (source === 'AMA Sessions') {
            const raw = await AMASessionModel.find({}).lean();
            const matched = raw.filter((ama: any) => isWithinDateRange(ama.date, filterStart, filterEnd));
            return res.status(200).json({
              success: true,
              data: matched.map((ama: any) => ({
                id: ama.id,
                feature: `${ama.cohort} - ${ama.topic}`,
                date: ama.date,
                status: ama.status,
                poc: ama.speaker,
                taskLink: ama.link,
                description: '',
                source: 'AMA & Meetings',
                rawItem: ama,
                stage: 'AMA Date'
              }))
            });
          }

          if (source === 'Admin Meetings') {
            const raw = await AdminCallModel.find({}).lean();
            const matched = raw.filter((call: any) => isWithinDateRange(call.date, filterStart, filterEnd));
            return res.status(200).json({
              success: true,
              data: matched.map((call: any) => ({
                id: call.id,
                feature: call.cohortTopic,
                date: call.date,
                status: call.status,
                poc: call.adminPoc,
                taskLink: '',
                description: call.discussion,
                notes: call.actions,
                source: 'Admin Calls',
                rawItem: call,
                stage: 'Call Date'
              }))
            });
          }

          if (source === 'Tarun Sir Meetings') {
            const raw = await TarunSirMeetingModel.find({}).lean();
            const matched = raw.filter((call: any) => isWithinDateRange(call.date, filterStart, filterEnd));
            return res.status(200).json({
              success: true,
              data: matched.map((call: any) => ({
                id: call.id,
                feature: call.cohortTopic,
                date: call.date,
                status: call.status,
                poc: call.adminPoc,
                taskLink: '',
                description: call.discussion,
                notes: call.actions,
                source: 'Tarun Sir Meetings',
                rawItem: call,
                stage: 'Meeting Date'
              }))
            });
          }

          let items: any[] = [];
          if (!source || source === 'Priority Requests' || source === 'Product Breakdown' || source === 'AMA & Meetings' || source === 'Admin Calls' || source === 'Tarun Sir Meetings') {
            const raw = await ProductItemModel.find({}).lean();
            const matched = raw.filter((item: any) => {
              if (item.id.startsWith('prod-temp-')) return false;
              if (meetingCategory === 'all') {
                if (!item.notes || (!item.notes.includes('AMA Session ID:') && !item.notes.includes('Admin Call ID:') && !item.notes.includes('Tarun Sir Meeting ID:'))) return false;
              } else {
                if (meetingCategory === 'AMA Sessions' || source === 'AMA & Meetings') {
                  if (!item.notes || !item.notes.includes('AMA Session ID:')) return false;
                }
                if (meetingCategory === 'Admin Meetings' || source === 'Admin Calls') {
                  if (!item.notes || !item.notes.includes('Admin Call ID:')) return false;
                }
                if (meetingCategory === 'Tarun Sir Meetings' || source === 'Tarun Sir Meetings') {
                  if (!item.notes || !item.notes.includes('Tarun Sir Meeting ID:')) return false;
                }
              }

              const date = item.deadline || item.productDeadline || '';
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              const statusMatch = getStatusFilter(toProductStatus(item.status), hasLink ? item.clickupStatus : '', item.taskLink);

              return getPocFilter(item.poc) &&
                getProductGroupFilter(item.product) &&
                statusMatch &&
                isWithinDateRange(date, filterStart, filterEnd);
            });
            items.push(...matched.map((item: any) => {
              const itemId = item.id || String(item._id);
              let itemSource = 'Priority Requests';
              if (itemId.startsWith('prod-ama-')) {
                itemSource = 'AMA & Meetings';
              } else if (itemId.startsWith('prod-call-')) {
                itemSource = 'Admin Calls';
              } else if (itemId.startsWith('prod-tarun-')) {
                itemSource = 'Tarun Sir Meetings';
              } else if (itemId.startsWith('prod-breakdown-')) {
                itemSource = 'Product Breakdown';
              }
              return {
                ...item,
                id: itemId,
                feature: item.feature || item.module || item.title || item.issues || 'Unnamed Task',
                source: itemSource
              };
            }));
          }

          if (!source || source === 'Student Projects') {
            const raw = await StudentProjectModel.find({}).lean();
            const matched = raw.filter((item: any) => {
              const date = item.deadline || item.productDeadline || item.completeInfoDate || '';
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              return getPocFilter(item.poc) &&
                getProductGroupFilter(item.product) &&
                getStatusFilter(toProductStatus(item.status), hasLink ? item.clickupStatus : '', item.taskLink) &&
                isWithinDateRange(date, filterStart, filterEnd);
            });
            items.push(...matched.map((item: any) => ({
              ...item,
              id: item.id || String(item._id),
              feature: item.title || item.feature || item.module || 'Unnamed Project',
              source: 'Student Projects'
            })));
          }

          if (!source || source === 'Content Pipeline') {
            const raw = await ContentItemModel.find({}).lean();
            const matched = raw.filter((item: any) => {
              const date = item.deadline || item.productDeadline || item.publishDate || '';
              const hasLink = item.draftLink && item.draftLink.trim() !== '';
              return getPocFilter(item.poc) &&
                getProductGroupFilter(item.product) &&
                getStatusFilter(toProductStatus(item.status), hasLink ? item.clickupStatus : '', item.draftLink) &&
                isWithinDateRange(date, filterStart, filterEnd);
            });
            items.push(...matched.map((item: any) => ({
              ...item,
              id: item.id || String(item._id),
              feature: item.module || item.feature || item.subject || 'Unnamed Content',
              taskLink: item.draftLink || item.taskLink,
              source: 'Content Pipeline'
            })));
          }

          if (!source || source === 'Daily Issues Log') {
            const raw = await DailyIssueModel.find({}).lean();
            const matched = raw.filter((item: any) => {
              const date = item.deadline || item.productDeadline || '';
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              return getPocFilter(item.poc) &&
                getProductGroupFilter(item.product) &&
                getStatusFilter(toProductStatus(item.status), hasLink ? item.clickupStatus : '', item.taskLink) &&
                isWithinDateRange(date, filterStart, filterEnd);
            });
            items.push(...matched.map((item: any) => ({
              ...item,
              id: item.id || String(item._id),
              feature: item.module || item.issues || item.feature || 'Unnamed Issue',
              source: 'Daily Issues Log'
            })));
          }

          if (!source || source === 'AMA & Meetings') {
            const raw = await StudentMeetingModel.find({}).lean();
            const matched = raw.filter((item: any) => {
              const date = item.deadline || item.productDeadline || item.date || '';
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              return getPocFilter(item.poc) &&
                getProductGroupFilter(item.product) &&
                getStatusFilter(toProductStatus(item.status), hasLink ? item.clickupStatus : '', item.taskLink) &&
                isWithinDateRange(date, filterStart, filterEnd);
            });
            items.push(...matched.map((item: any) => ({
              ...item,
              id: item.id || String(item._id),
              feature: item.cohort || item.module || item.feature || 'Unnamed Meeting',
              source: 'AMA & Meetings'
            })));
          }

          const sanitizedItems = items.map((item: any) => {
            const hasLink = item.source === 'Content Pipeline'
              ? (item.draftLink && item.draftLink.trim() !== '')
              : (item.taskLink && item.taskLink.trim() !== '');
            if (!hasLink) {
              return {
                ...item,
                clickupStatus: '',
                clickupAssignee: '',
                clickupSubtasksCount: 0
              };
            }
            return item;
          });

          // Sort tasks: put completed/released tasks at the bottom
          const sortedTasks = [...sanitizedItems].sort((a, b) => {
            const aReleased = !!a.finalReleaseCompleted;
            const bReleased = !!b.finalReleaseCompleted;
            if (aReleased && !bReleased) return 1;
            if (!aReleased && bReleased) return -1;
            return 0;
          });

          const hideReleased = url.searchParams.get('hideReleased') === 'true';
          let finalTasksList = sortedTasks;
          if (hideReleased) {
            finalTasksList = sortedTasks.filter((item: any) => {
              return !item.finalReleaseCompleted;
            });
          }

          const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
          const limit = Math.max(1, parseInt(url.searchParams.get('limit') || '10', 10));
          const startIndex = (page - 1) * limit;
          const paginated = finalTasksList.slice(startIndex, startIndex + limit);

          return res.status(200).json({
            success: true,
            data: paginated,
            total: finalTasksList.length
          });
        }

        if (action === 'calendar-events') {
          const year = parseInt(url.searchParams.get('year') || '2026');
          const month = parseInt(url.searchParams.get('month') || '6');
          const isPublic = url.searchParams.get('public-calendar') === 'true';

          // Load settings
          const rawSettings = await modelsMap['settings'].find(wsScope({})).lean();
          const { labelMap: stakeholderLabels } = getStakeholderTabsFromSettings(rawSettings);
          const calSourcesSetting = rawSettings.find((s: any) => s.key === 'sharableCalendarSources');
          const allowedSources = calSourcesSetting ? calSourcesSetting.value.split(',') : [
            'product', 'projects', 'meetings', 'admin', 'tarun-meetings', 'content', 'issues'
          ];

          const calStagesSetting = rawSettings.find((s: any) => s.key === 'sharableCalendarStages');
          const allowedStages = calStagesSetting ? calStagesSetting.value.split(',') : [
            'Specs', 'UI/UX', 'Review', 'Dev', 'Release', 'Commited'
          ];

          const [productsRaw, projectsRaw, amaSessionsRaw, meetingsRaw, adminCallsRaw, tarunSirMeetingsRaw, stakeholderMeetingsRaw, contentRaw, issuesRaw, campaignsRaw] = await Promise.all([
            ProductItemModel.find(wsScope(NOT_DELETED_FILTER)).lean(),
            StudentProjectModel.find(wsScope(NOT_DELETED_FILTER)).lean(),
            AMASessionModel.find(wsScope(NOT_DELETED_FILTER)).lean(),
            StudentMeetingModel.find(wsScope(NOT_DELETED_FILTER)).lean(),
            AdminCallModel.find(wsScope(NOT_DELETED_FILTER)).lean(),
            TarunSirMeetingModel.find(wsScope(NOT_DELETED_FILTER)).lean(),
            StakeholderMeetingModel.find(wsScope(NOT_DELETED_FILTER)).lean(),
            ContentItemModel.find(wsScope(NOT_DELETED_FILTER)).lean(),
            DailyIssueModel.find(wsScope(NOT_DELETED_FILTER)).lean(),
            isPublic ? Promise.resolve([]) : CampaignModel.find(wsScope({})).lean()
          ]);

          const products = productsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const projects = projectsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const amaSessions = amaSessionsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const meetings = meetingsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const adminCalls = adminCallsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const tarunSirMeetings = tarunSirMeetingsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const stakeholderMeetings = stakeholderMeetingsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const content = contentRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const issues = issuesRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const campaigns = campaignsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));

          const list: any[] = [];
          const parseDateToYYYYMMDD = (dateStr: string | undefined): string => {
            if (!dateStr) return '';
            const cleaned = dateStr.trim();
            if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;

            if (/^\d{2}-\d{2}-\d{4}$/.test(cleaned)) {
              const [d, m, y] = cleaned.split('-');
              return `${y}-${m}-${d}`;
            }

            const parts = cleaned.split(/\s+/);
            if (parts.length === 3) {
              const day = parts[0].padStart(2, '0');
              const monthStr = parts[1].toLowerCase();
              const yearVal = parts[2];

              const months: Record<string, string> = {
                jan: '01', january: '01',
                feb: '02', february: '02',
                mar: '03', march: '03',
                apr: '04', april: '04',
                may: '05',
                jun: '06', june: '06',
                jul: '07', july: '07',
                aug: '08', august: '08',
                sep: '09', september: '09',
                oct: '10', october: '10',
                nov: '11', november: '11',
                dec: '12', december: '12'
              };

              const m = months[monthStr.slice(0, 3)] || '01';
              if (/^\d{2}$/.test(day) && /^\d{4}$/.test(yearVal)) {
                return `${yearVal}-${m}-${day}`;
              }
            }

            try {
              const d = new Date(cleaned);
              if (!isNaN(d.getTime())) {
                const y = d.getFullYear();
                const mo = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                return `${y}-${mo}-${day}`;
              }
            } catch (e) { }

            return '';
          };

          const isCompletedStatus = (status?: string): boolean => {
            if (!status) return false;
            const s = status.toLowerCase().trim();
            return ['completed', 'delivered', 'done', 'closed', 'tested', 'used', 'published'].includes(s);
          };

          const isLinkedToMeetingOrCall = (notes: string | undefined) => {
            if (!notes) return false;
            return notes.includes('AMA Session ID:') || notes.includes('Admin Call ID:') || notes.includes('Tarun Sir Meeting ID:') || notes.includes('Stakeholder Meeting ID:');
          };

          const addEvent = (
            id: string,
            source: string,
            title: string,
            stage: string,
            dateStrRaw: string | undefined,
            isCompleted: boolean,
            poc: string,
            priority: string | undefined,
            taskLink: string | undefined,
            rawItem: any,
            tab: string
          ) => {
            if (isPublic) {
              // Campaign communications contain internal planning details and are not part of the public calendar.
              if (tab === 'campaigns') return;

              // 1. Check if source/tab is allowed
              if (tab === 'product' && !allowedSources.includes('product')) return;
              if (tab === 'projects' && !allowedSources.includes('projects')) return;
              if (tab === 'meetings' && !allowedSources.includes('meetings')) return;
              if (tab === 'admin' && !allowedSources.includes('admin')) return;
              if (tab === 'tarun-meetings' && !allowedSources.includes('tarun-meetings')) return;
              if (tab.startsWith('stakeholder-') && !allowedSources.includes(tab)) return;
              if (tab === 'content' && !allowedSources.includes('content')) return;
              if (tab === 'issues' && !allowedSources.includes('issues')) return;

              // 2. Check if stage is allowed
              const isMeetingStage = ['AMA Date', 'Call Date', 'Meeting Date'].includes(stage);
              if (!isMeetingStage) {
                let mappedCheckbox = '';
                if (stage === 'Specs') mappedCheckbox = 'Specs';
                else if (stage === 'UI/UX') mappedCheckbox = 'UI/UX';
                else if (stage === 'Review') mappedCheckbox = 'Review';
                else if (stage === 'Dev') mappedCheckbox = 'Dev';
                else if (['Final Release', 'Publish Date', 'Deadline'].includes(stage)) mappedCheckbox = 'Release';
                else if (stage === 'Commited') mappedCheckbox = 'Commited';

                if (mappedCheckbox && !allowedStages.includes(mappedCheckbox)) return;
              }
            }

            const normalized = parseDateToYYYYMMDD(dateStrRaw);
            if (!normalized) return;

            const evDate = new Date(normalized);
            const isCurrentMonth = evDate.getFullYear() === year && evDate.getMonth() === month;

            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const evDateMidnight = new Date(normalized);
            evDateMidnight.setHours(0, 0, 0, 0);

            const isResolved = isCompleted || Boolean(rawItem.isResolved);
            const isOverdue = !isResolved && evDateMidnight < today;

            if (isCurrentMonth || isOverdue) {
              const activeBlockerStr = (() => {
                if (Array.isArray(rawItem.blockers) && rawItem.blockers.length > 0) {
                  const active = rawItem.blockers.filter((b: any) => !b.resolved);
                  return active.map((b: any) => (typeof b.text === 'string' ? b.text.trim() : '')).filter(Boolean).join('; ');
                }
                return typeof rawItem.blocker === 'string' ? rawItem.blocker.trim() : '';
              })();

              list.push({
                id: `${id}-${stage}`,
                source,
                title,
                stage,
                dateStr: normalized,
                poc,
                priority,
                status: rawItem.status || '',
                taskLink,
                blocker: activeBlockerStr,
                blockers: Array.isArray(rawItem.blockers) ? rawItem.blockers : [],
                rawItem,
                tab,
                isCompleted,
                isResolved
              });
            }
          };

          products.forEach((item: any) => {
            if (item.id.startsWith('prod-temp-')) return;
            if (isLinkedToMeetingOrCall(item.notes)) return;
            const isOverallCompleted = isCompletedStatus(item.status);
            addEvent(item.id, 'Priority Requests', item.feature, 'Specs', item.productDeadline, !!item.productDeadlineCompleted || isOverallCompleted, item.poc, item.priority, item.taskLink, item, 'product');
            addEvent(item.id, 'Priority Requests', item.feature, 'UI/UX', item.uiux, !!item.uiuxCompleted || isOverallCompleted, item.poc, item.priority, item.taskLink, item, 'product');
            addEvent(item.id, 'Priority Requests', item.feature, 'Review', item.review, !!item.reviewCompleted || isOverallCompleted, item.poc, item.priority, item.taskLink, item, 'product');
            addEvent(item.id, 'Priority Requests', item.feature, 'Dev', item.deadline, !!item.deadlineCompleted || isOverallCompleted, item.poc, item.priority, item.taskLink, item, 'product');
            addEvent(item.id, 'Priority Requests', item.feature, 'Final Release', item.finalRelease, !!item.finalReleaseCompleted || isOverallCompleted, item.poc, item.priority, item.taskLink, item, 'product');
            addEvent(item.id, 'Priority Requests', item.feature, 'Commited', item.committedDate, !!item.finalReleaseCompleted || isOverallCompleted, item.poc, item.priority, item.taskLink, item, 'product');
          });

          projects.forEach((item: any) => {
            const isOverallCompleted = isCompletedStatus(item.status);
            addEvent(item.id, 'Student Projects', item.title, 'Specs', item.productDeadline, !!item.productDeadlineCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'projects');
            addEvent(item.id, 'Student Projects', item.title, 'UI/UX', item.uiux, !!item.uiuxCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'projects');
            addEvent(item.id, 'Student Projects', item.title, 'Review', item.review, !!item.reviewCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'projects');
            addEvent(item.id, 'Student Projects', item.title, 'Dev', item.deadline, !!item.deadlineCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'projects');
            addEvent(item.id, 'Student Projects', item.title, 'Final Release', item.finalRelease, !!item.finalReleaseCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'projects');
            addEvent(item.id, 'Student Projects', item.title, 'Commited', item.committedDate, !!item.finalReleaseCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'projects');
          });

          amaSessions.forEach((item: any) => {
            const linked = products.filter(p =>
              !p.id.startsWith('prod-temp-') &&
              p.notes &&
              p.notes.includes(`AMA Session ID: ${item.id}`)
            );
            linked.forEach((task: any) => {
              const isOverallCompleted = isCompletedStatus(task.status);
              addEvent(task.id, 'AMA Sessions', task.feature, 'Specs', task.productDeadline, !!task.productDeadlineCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'meetings');
              addEvent(task.id, 'AMA Sessions', task.feature, 'UI/UX', task.uiux, !!task.uiuxCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'meetings');
              addEvent(task.id, 'AMA Sessions', task.feature, 'Review', task.review, !!task.reviewCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'meetings');
              addEvent(task.id, 'AMA Sessions', task.feature, 'Dev', task.deadline, !!task.deadlineCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'meetings');
              addEvent(task.id, 'AMA Sessions', task.feature, 'Final Release', task.finalRelease, !!task.finalReleaseCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'meetings');
              addEvent(task.id, 'AMA Sessions', task.feature, 'Commited', task.committedDate, !!task.finalReleaseCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'meetings');
            });
          });

          meetings.forEach((item: any) => {
            const isOverallCompleted = isCompletedStatus(item.status);
            const studentMeetingsLabel = stakeholderLabels['meetings'] || 'Stakeholder 3';
            addEvent(item.id, studentMeetingsLabel, item.cohort, 'Dev', item.deadline, !!item.deadlineCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'meetings');
            addEvent(item.id, studentMeetingsLabel, item.cohort, 'Final Release', item.finalRelease, !!item.finalReleaseCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'meetings');
            addEvent(item.id, studentMeetingsLabel, item.cohort, 'Commited', item.committedDate, !!item.finalReleaseCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'meetings');
          });

          adminCalls.forEach((item: any) => {
            const adminLabel = stakeholderLabels['admin'] || 'Stakeholder 2';
            const linked = products.filter(p =>
              !p.id.startsWith('prod-temp-') &&
              p.notes &&
              p.notes.includes(`Admin Call ID: ${item.id}`)
            );
            linked.forEach((task: any) => {
              const isOverallCompleted = isCompletedStatus(task.status);
              addEvent(task.id, adminLabel, task.feature, 'Specs', task.productDeadline, !!task.productDeadlineCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'admin');
              addEvent(task.id, adminLabel, task.feature, 'UI/UX', task.uiux, !!task.uiuxCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'admin');
              addEvent(task.id, adminLabel, task.feature, 'Review', task.review, !!task.reviewCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'admin');
              addEvent(task.id, adminLabel, task.feature, 'Dev', task.deadline, !!task.deadlineCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'admin');
              addEvent(task.id, adminLabel, task.feature, 'Final Release', task.finalRelease, !!task.finalReleaseCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'admin');
              addEvent(task.id, adminLabel, task.feature, 'Commited', task.committedDate, !!task.finalReleaseCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'admin');
            });
          });

          tarunSirMeetings.forEach((item: any) => {
            const tarunLabel = stakeholderLabels['tarun-meetings'] || 'Stakeholder 1';
            const linked = products.filter(p =>
              !p.id.startsWith('prod-temp-') &&
              p.notes &&
              p.notes.includes(`Tarun Sir Meeting ID: ${item.id}`)
            );
            linked.forEach((task: any) => {
              const isOverallCompleted = isCompletedStatus(task.status);
              addEvent(task.id, tarunLabel, task.feature, 'Specs', task.productDeadline, !!task.productDeadlineCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'tarun-meetings');
              addEvent(task.id, tarunLabel, task.feature, 'UI/UX', task.uiux, !!task.uiuxCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'tarun-meetings');
              addEvent(task.id, tarunLabel, task.feature, 'Review', task.review, !!task.reviewCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'tarun-meetings');
              addEvent(task.id, tarunLabel, task.feature, 'Dev', task.deadline, !!task.deadlineCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'tarun-meetings');
              addEvent(task.id, tarunLabel, task.feature, 'Final Release', task.finalRelease, !!task.finalReleaseCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'tarun-meetings');
              addEvent(task.id, tarunLabel, task.feature, 'Commited', task.committedDate, !!task.finalReleaseCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, 'tarun-meetings');
            });
          });

          stakeholderMeetings.forEach((item: any) => {
            const shLabel = stakeholderLabels[item.tabId] || 'Stakeholder Meetings';
            const linked = products.filter(p =>
              !p.id.startsWith('prod-temp-') &&
              p.notes &&
              p.notes.includes(`Stakeholder Meeting ID: ${item.id}`)
            );
            linked.forEach((task: any) => {
              const isOverallCompleted = isCompletedStatus(task.status);
              addEvent(task.id, shLabel, task.feature, 'Specs', task.productDeadline, !!task.productDeadlineCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, item.tabId || 'stakeholder');
              addEvent(task.id, shLabel, task.feature, 'UI/UX', task.uiux, !!task.uiuxCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, item.tabId || 'stakeholder');
              addEvent(task.id, shLabel, task.feature, 'Review', task.review, !!task.reviewCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, item.tabId || 'stakeholder');
              addEvent(task.id, shLabel, task.feature, 'Dev', task.deadline, !!task.deadlineCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, item.tabId || 'stakeholder');
              addEvent(task.id, shLabel, task.feature, 'Final Release', task.finalRelease, !!task.finalReleaseCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, item.tabId || 'stakeholder');
              addEvent(task.id, shLabel, task.feature, 'Commited', task.committedDate, !!task.finalReleaseCompleted || isOverallCompleted, task.poc, task.priority, task.taskLink, task, item.tabId || 'stakeholder');
            });
          });

          content.forEach((item: any) => {
            const isOverallCompleted = isCompletedStatus(item.status);
            addEvent(item.id, 'Content Pipeline', item.module, 'Publish Date', item.finalRelease || item.publishDate, !!item.finalReleaseCompleted || isOverallCompleted, item.poc, item.priority, item.draftLink, item, 'content');
            addEvent(item.id, 'Content Pipeline', item.module, 'Dev', item.deadline, !!item.deadlineCompleted || isOverallCompleted, item.poc, item.priority, item.draftLink, item, 'content');
            addEvent(item.id, 'Content Pipeline', item.module, 'Commited', item.committedDate, !!item.finalReleaseCompleted || isOverallCompleted, item.poc, item.priority, item.draftLink, item, 'content');
          });

          issues.forEach((item: any) => {
            const isOverallCompleted = isCompletedStatus(item.status);
            if (['Feature Gap', 'Enhancement', 'BUG', 'New Feature', 'Data Needed', 'Term Report/ Transcript'].includes(item.type)) {
              addEvent(item.id, 'Priority Requests', item.module || `Request #${item.id}`, 'Specs', item.productDeadline, !!item.productDeadlineCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'feature-requests');
              addEvent(item.id, 'Priority Requests', item.module || `Request #${item.id}`, 'UI/UX', item.uiux, !!item.uiuxCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'feature-requests');
              addEvent(item.id, 'Priority Requests', item.module || `Request #${item.id}`, 'Review', item.review, !!item.reviewCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'feature-requests');
              addEvent(item.id, 'Priority Requests', item.module || `Request #${item.id}`, 'Dev', item.deadline, !!item.deadlineCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'feature-requests');
              addEvent(item.id, 'Priority Requests', item.module || `Request #${item.id}`, 'Final Release', item.finalRelease, !!item.finalReleaseCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'feature-requests');
              addEvent(item.id, 'Priority Requests', item.module || `Request #${item.id}`, 'Commited', item.committedDate, !!item.finalReleaseCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'feature-requests');
            } else {
              addEvent(item.id, 'Daily Issues Log', item.module || `Issue #${item.id}`, 'Specs', item.productDeadline, !!item.productDeadlineCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'issues');
              addEvent(item.id, 'Daily Issues Log', item.module || `Issue #${item.id}`, 'UI/UX', item.uiux, !!item.uiuxCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'issues');
              addEvent(item.id, 'Daily Issues Log', item.module || `Issue #${item.id}`, 'Review', item.review, !!item.reviewCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'issues');
              addEvent(item.id, 'Daily Issues Log', item.module || `Issue #${item.id}`, 'Dev', item.deadline, !!item.deadlineCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'issues');
              addEvent(item.id, 'Daily Issues Log', item.module || `Issue #${item.id}`, 'Final Release', item.finalRelease, !!item.finalReleaseCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'issues');
              addEvent(item.id, 'Daily Issues Log', item.module || `Issue #${item.id}`, 'Commited', item.committedDate, !!item.finalReleaseCompleted || isOverallCompleted, item.poc || '', item.priority, item.taskLink, item, 'issues');
            }
          });

          campaigns.forEach((campaign: any, campaignIndex: number) => {
            const campaignId = String(campaign.id || campaign._id || `campaign-${campaignIndex}`);
            const campaignName = String(campaign.name || 'Untitled Campaign').trim() || 'Untitled Campaign';
            const activities = Array.isArray(campaign.activities) ? campaign.activities : [];

            activities.forEach((activity: any, activityIndex: number) => {
              const activityId = String(activity.id || `${campaignId}-activity-${activityIndex}`);
              const normalizedActivity = {
                ...activity,
                id: activityId,
                scheduledAt: String(activity.scheduledAt || ''),
                recurrence: {
                  enabled: false,
                  frequency: 'weekly',
                  interval: 1,
                  unit: 'weeks',
                  endType: 'count',
                  occurrenceCount: 1,
                  endDate: '',
                  ...(activity.recurrence || {})
                },
                occurrences: Array.isArray(activity.occurrences) ? activity.occurrences : []
              };

              generateCampaignOccurrences(normalizedActivity).forEach((occurrence: any, occurrenceIndex: number) => {
                const occurrenceId = String(occurrence.id || `${activityId}-occurrence-${occurrenceIndex}`);
                const status = occurrence.status || 'Upcoming';
                const viewStatus = getOccurrenceViewStatus({ ...occurrence, id: occurrenceId, status });
                const isCompleted = status === 'Completed';
                const isResolved = isCompleted || status === 'Skipped' || status === 'Cancelled';
                const channel = activity.channel === 'Other'
                  ? String(activity.customChannel || 'Other')
                  : String(activity.channel || 'Communication');
                const supportingLink = String(activity.supportingLink || '').trim();
                const normalizedLink = supportingLink
                  ? (/^https?:\/\//i.test(supportingLink) ? supportingLink : `https://${supportingLink}`)
                  : undefined;

                addEvent(
                  `campaign-${campaignId}-${activityId}-${occurrenceId}`,
                  'Campaign Communications',
                  `${String(activity.title || 'Communication')} · ${campaignName}`,
                  'Communication Date',
                  occurrence.scheduledAt,
                  isCompleted,
                  String(activity.ownerName || campaign.ownerName || ''),
                  campaign.priority,
                  normalizedLink,
                  {
                    id: occurrenceId,
                    campaignId,
                    campaignName,
                    activityId,
                    occurrenceId,
                    channel,
                    audience: campaign.audience,
                    status: `${viewStatus} • ${channel}`,
                    isResolved
                  },
                  'campaigns'
                );
              });
            });
          });

          // Deduplicate by event ID — a task linked to multiple meetings or with
          // overlapping date fields could otherwise appear more than once.
          const seen = new Set<string>();
          const deduped = list.filter(evt => {
            if (seen.has(evt.id)) return false;
            seen.add(evt.id);
            return true;
          });

          return res.status(200).json({ success: true, data: deduped });
        }

        if (action === 'sprint-planning-data') {
          const monthLabel = url.searchParams.get('monthLabel') || ''; // e.g. "July 2026"

          const monthsMapping: Record<string, number> = {
            january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
            july: 6, august: 7, september: 8, october: 9, november: 10, december: 11
          };
          const parts = monthLabel.trim().split(/\s+/);
          let targetYear = 2026;
          let targetMonth = 6; // July
          if (parts.length === 2) {
            const m = monthsMapping[parts[0].toLowerCase()];
            const y = parseInt(parts[1], 10);
            if (m !== undefined && !isNaN(y)) {
              targetMonth = m;
              targetYear = y;
            }
          }

          const [products, projects, plans, contentItems, dailyIssues, studentMeetings] = await Promise.all([
            ProductItemModel.find(NOT_DELETED_FILTER).lean(),
            StudentProjectModel.find(NOT_DELETED_FILTER).lean(),
            PlanItemModel.find({ month: monthLabel, ...NOT_DELETED_FILTER }).lean(),
            Promise.resolve([]),
            DailyIssueModel.find(NOT_DELETED_FILTER).lean(),
            StudentMeetingModel.find(NOT_DELETED_FILTER).lean()
          ]);

          const parseDateToYYYYMMDD = (dateStr: string | undefined): string => {
            if (!dateStr) return '';
            const cleaned = dateStr.trim();
            if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;
            if (/^\d{2}-\d{2}-\d{4}$/.test(cleaned)) {
              const [d, m, y] = cleaned.split('-');
              return `${y}-${m}-${d}`;
            }
            const parts = cleaned.split(/\s+/);
            if (parts.length === 3) {
              const day = parts[0].padStart(2, '0');
              const monthStr = parts[1].toLowerCase();
              const yearVal = parts[2];
              const months: Record<string, string> = {
                jan: '01', january: '01',
                feb: '02', february: '02',
                mar: '03', march: '03',
                apr: '04', april: '04',
                may: '05',
                jun: '06', june: '06',
                jul: '07', july: '07',
                aug: '08', august: '08',
                sep: '09', september: '09',
                oct: '10', october: '10',
                nov: '11', november: '11',
                dec: '12', december: '12'
              };
              const m = months[monthStr.slice(0, 3)] || '01';
              if (/^\d{2}$/.test(day) && /^\d{4}$/.test(yearVal)) {
                return `${yearVal}-${m}-${day}`;
              }
            }
            try {
              const d = new Date(cleaned);
              if (!isNaN(d.getTime())) {
                const y = d.getFullYear();
                const mo = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                return `${y}-${mo}-${day}`;
              }
            } catch (e) { }
            return '';
          };

          const dateInSelectedMonth = (dateStr: string | undefined): boolean => {
            if (!dateStr) return false;
            const iso = parseDateToYYYYMMDD(dateStr);
            if (!iso) return false;
            const [y, m] = iso.split('-').map(Number);
            return y === targetYear && m === (targetMonth + 1);
          };

          const isDoneStatus = (s: unknown) => {
            const clean = String(s || '').trim().toLowerCase();
            return ['completed', 'delivered', 'done', 'closed', 'released', 'cancelled', 'canceled', 'not feasible', 'removed'].includes(clean);
          };

          const hasNoMilestoneDates = (item: any) => !(
            item.productDeadline ||
            item.uiux ||
            item.review ||
            item.deadline ||
            item.finalRelease ||
            item.committedDate ||
            item.completeInfoDate
          );

          const hasAnyMilestoneDate = (item: any) => Boolean(
            item.productDeadline ||
            item.uiux ||
            item.review ||
            item.deadline ||
            item.finalRelease ||
            item.committedDate
          );

          const hasPendingMilestone = (item: any) => Boolean(
            (item.productDeadline && !item.productCompleted) ||
            (item.uiux && !item.uiuxCompleted) ||
            (item.review && !item.reviewCompleted) ||
            (item.deadline && !item.deadlineCompleted) ||
            (item.finalRelease && !item.finalReleaseCompleted) ||
            (item.committedDate && !item.committedDateCompleted)
          );

          const isUnscheduledOrNeedsNextStage = (item: any) =>
            hasNoMilestoneDates(item) || (hasAnyMilestoneDate(item) && !hasPendingMilestone(item));

          const monthStart = new Date(targetYear, targetMonth, 1);
          const rolloverWindowStart = new Date(monthStart);
          rolloverWindowStart.setDate(rolloverWindowStart.getDate() - 14);
          rolloverWindowStart.setHours(0, 0, 0, 0);

          const isRecentRolloverDate = (dateStr: string | undefined): boolean => {
            if (!dateStr) return false;
            const iso = parseDateToYYYYMMDD(dateStr);
            if (!iso) return false;
            const d = new Date(iso);
            if (isNaN(d.getTime())) return false;
            return d >= rolloverWindowStart && d < monthStart;
          };

          const hasDateInSelectedMonth = (item: any) =>
            dateInSelectedMonth(item.productDeadline) ||
            dateInSelectedMonth(item.uiux) ||
            dateInSelectedMonth(item.review) ||
            dateInSelectedMonth(item.deadline) ||
            dateInSelectedMonth(item.finalRelease) ||
            dateInSelectedMonth(item.committedDate) ||
            dateInSelectedMonth(item.completeInfoDate) ||
            isRecentRolloverDate(item.productDeadline) ||
            isRecentRolloverDate(item.uiux) ||
            isRecentRolloverDate(item.review) ||
            isRecentRolloverDate(item.deadline) ||
            isRecentRolloverDate(item.finalRelease) ||
            isRecentRolloverDate(item.committedDate) ||
            isRecentRolloverDate(item.completeInfoDate);

          const filteredProducts = products.filter((item: any) => {
            if (String(item.id || '').startsWith('prod-temp-')) return false;
            if (isDoneStatus(item.status) || item.finalReleaseCompleted) return false;
            return hasDateInSelectedMonth(item) || isUnscheduledOrNeedsNextStage(item);
          });

          const filteredProjects = projects.filter((p: any) => {
            if (isDoneStatus(p.status) || p.finalReleaseCompleted) return false;
            return hasDateInSelectedMonth(p) || isUnscheduledOrNeedsNextStage(p);
          });

          const filteredContent = contentItems.filter((item: any) => {
            if (isDoneStatus(item.status) || item.finalReleaseCompleted) return false;
            return hasDateInSelectedMonth(item) || isUnscheduledOrNeedsNextStage(item);
          });

          const filteredIssues = dailyIssues.filter((item: any) => {
            if (isDoneStatus(item.status) || item.finalReleaseCompleted) return false;
            return hasDateInSelectedMonth(item) || isUnscheduledOrNeedsNextStage(item);
          });

          const filteredMeetings = studentMeetings.filter((m: any) => {
            if (isDoneStatus(m.status) || m.finalReleaseCompleted) return false;
            return hasDateInSelectedMonth(m) || isUnscheduledOrNeedsNextStage(m);
          });

          return res.status(200).json({
            success: true,
            data: {
              plans,
              products: filteredProducts,
              projects: filteredProjects,
              contentItems: filteredContent,
              dailyIssues: filteredIssues,
              studentMeetings: filteredMeetings
            }
          });
        }

        if (action === 'product-breakdown-data') {
          const product = url.searchParams.get('product') || '';
          const exportAll = url.searchParams.get('exportAll') === 'true';
          const page = parseInt(url.searchParams.get('page') || '1', 10);
          const limit = parseInt(url.searchParams.get('limit') || '25', 10);
          const search = (url.searchParams.get('search') || '').trim().toLowerCase();
          const superPriority = url.searchParams.get('superPriority') === 'true';
          const statusesParam = url.searchParams.get('statuses') || '';
          const pocsParam = url.searchParams.get('pocs') || '';
          const sortField = url.searchParams.get('sortField') || '';
          const sortAsc = url.searchParams.get('sortAsc') !== 'false';

          const activeProduct = product;
          const isNoGroupTab = activeProduct === 'No Product Group Assigned';

          const dbProductFilter = exportAll
            ? NOT_DELETED_FILTER
            : isNoGroupTab
              ? { $and: [NOT_DELETED_FILTER, { $or: [{ product: { $exists: false } }, { product: null }, { product: '' }] }] }
              : { product: activeProduct, ...NOT_DELETED_FILTER };

          const productItems = await modelsMap['products'].find(dbProductFilter).lean();
          const studentProjects = await modelsMap['projects'].find(dbProductFilter).lean();
          const contentItems = await modelsMap['contentItems'].find(dbProductFilter).lean();
          const studentMeetings = await modelsMap['studentMeetings'].find(dbProductFilter).lean();
          const dailyIssues = await modelsMap['dailyIssues'].find(dbProductFilter).lean();

          const [amaSessionsRaw, adminCallsRaw, tarunSirMeetingsRaw] = await Promise.all([
            modelsMap['amaSessions'].find(NOT_DELETED_FILTER, 'id').lean(),
            modelsMap['adminCalls'].find(NOT_DELETED_FILTER, 'id').lean(),
            modelsMap['tarunSirMeetings'].find(NOT_DELETED_FILTER, 'id').lean()
          ]);

          const amaSessions = amaSessionsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const adminCalls = adminCallsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
          const tarunIds = new Set(tarunSirMeetingsRaw.map((call: any) => call.id || String(call._id)));
          const amaIds = new Set(amaSessions.map((ama: any) => ama.id));
          const callIds = new Set(adminCalls.map((call: any) => call.id));

          const isCompletedStatusLocal = (status: string | undefined): boolean => {
            const s = (status || '').toLowerCase();
            return ['completed', 'delivered', 'done', 'closed', 'resolved', 'tested', 'used'].includes(s);
          };

          const mappedProducts = productItems
            .filter((item: any) => {
              const itemId = item.id || `prod-db-${item._id}`;
              if (itemId.startsWith('prod-temp-')) return false;

              if (itemId.startsWith('prod-ama-')) {
                if (item.notes && item.notes.includes('AMA Session ID:')) {
                  const match = item.notes.match(/AMA Session ID:\s*([^\s,;\]]+)/);
                  if (match && match[1]) {
                    if (!amaIds.has(match[1])) return false;
                  } else {
                    return false;
                  }
                } else {
                  return false;
                }
              }

              if (itemId.startsWith('prod-call-')) {
                if (item.notes && item.notes.includes('Admin Call ID:')) {
                  const match = item.notes.match(/Admin Call ID:\s*([^\s,;\]]+)/);
                  if (match && match[1]) {
                    if (!callIds.has(match[1])) return false;
                  } else {
                    return false;
                  }
                } else {
                  return false;
                }
              }

              if (itemId.startsWith('prod-tarun-')) {
                if (item.notes && item.notes.includes('Tarun Sir Meeting ID:')) {
                  const match = item.notes.match(/Tarun Sir Meeting ID:\s*([^\s,;\]]+)/);
                  if (match && match[1]) {
                    if (!tarunIds.has(match[1])) return false;
                  } else {
                    return false;
                  }
                } else {
                  return false;
                }
              }

              return true;
            })
            .map((item: any) => {
              const itemId = item.id || `prod-db-${item._id}`;
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              return {
                ...item,
                id: itemId,
                clickupStatus: hasLink ? (item.clickupStatus || '') : '',
                clickupAssignee: hasLink ? (item.clickupAssignee || '') : '',
                clickupSubtasksCount: hasLink ? (item.clickupSubtasksCount || 0) : 0,
                productDeadlineCompleted: item.productDeadlineCompleted || isCompletedStatusLocal(item.status),
                uiuxCompleted: item.uiuxCompleted || isCompletedStatusLocal(item.status),
                deadlineCompleted: item.deadlineCompleted || isCompletedStatusLocal(item.status),
                finalReleaseCompleted: item.finalReleaseCompleted || isCompletedStatusLocal(item.status),
                finalReleaseCancelled: !!item.finalReleaseCancelled,
                sourceLabel:
                  itemId.startsWith('prod-ama-') || itemId.startsWith('prod-call-') || itemId.startsWith('prod-tarun-')
                    ? 'Feedback'
                    : itemId.startsWith('prod-breakdown-')
                      ? 'Product Breakdown'
                      : 'Priority Requests',
                sourceId: itemId,
                canDelete: true
              };
            });

          const mappedProjects = studentProjects
            .map((item: any) => {
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              return {
                id: `breakdown-project-${item.id || item._id}`,
                feature: item.title,
                description: item.description || item.thingsWeBuild || '',
                tarunSirApproval: item.tarunSirApproval || false,
                raisedByTarunSir: item.raisedByTarunSir || false,
                priority: item.priority || '',
                poc: item.poc || '',
                status: toProductStatus(item.status),
                clickupStatus: hasLink ? (item.clickupStatus || item.status || '') : '',
                taskLink: item.taskLink || '',
                blocker: item.blocker || '',
                deadline: item.deadline || item.completeInfoDate || '',
                notes: item.thingsWeBuild || '',
                product: item.product || '',
                module: item.module || '',
                type: item.type || 'Student Project',
                uiux: item.uiux || '',
                finalRelease: item.finalRelease || '',
                productDeadline: item.productDeadline || '',
                productDeadlineCompleted: item.productDeadlineCompleted || isCompletedStatusLocal(item.status),
                uiuxCompleted: item.uiuxCompleted || isCompletedStatusLocal(item.status),
                deadlineCompleted: item.deadlineCompleted || isCompletedStatusLocal(item.status),
                finalReleaseCompleted: item.finalReleaseCompleted || isCompletedStatusLocal(item.status),
                finalReleaseCancelled: !!item.finalReleaseCancelled,
                productDeadlinePoc: item.productDeadlinePoc || '',
                uiuxPoc: item.uiuxPoc || '',
                reviewPoc: item.reviewPoc || '',
                deadlinePoc: item.deadlinePoc || '',
                finalReleasePoc: item.finalReleasePoc || '',
                blockers: item.blockers || [],
                clickupAssignee: hasLink ? (item.clickupAssignee || '') : '',
                clickupSubtasksCount: hasLink ? (item.clickupSubtasksCount || 0) : 0,
                committedDate: item.committedDate || '',
                createdAt: item.createdAt,
                updatedAt: item.updatedAt,
                sourceLabel: 'Student Projects',
                sourceId: item.id || item._id,
                canDelete: false
              };
            });

          const mappedContent = contentItems
            .map((item: any) => {
              const hasLink = item.draftLink && item.draftLink.trim() !== '';
              return {
                id: `breakdown-content-${item.id || item._id}`,
                feature: item.module,
                description: `Content topic: ${item.module}. Subject: ${item.subject || ''}. Type: ${item.type || ''}.`,
                tarunSirApproval: false,
                raisedByTarunSir: false,
                priority: item.priority || '',
                poc: item.poc || '',
                status: toProductStatus(item.status),
                clickupStatus: hasLink ? (item.clickupStatus || item.status || '') : '',
                taskLink: item.draftLink || '',
                blocker: '',
                deadline: item.deadline || '',
                notes: item.subject || '',
                product: item.product || '',
                module: item.module || '',
                type: item.type || 'Content',
                uiux: item.uiux || '',
                finalRelease: item.finalRelease || item.publishDate || '',
                productDeadline: item.productDeadline || '',
                productDeadlineCompleted: item.productDeadlineCompleted || isCompletedStatusLocal(item.status),
                uiuxCompleted: item.uiuxCompleted || isCompletedStatusLocal(item.status),
                deadlineCompleted: item.deadlineCompleted || isCompletedStatusLocal(item.status),
                finalReleaseCompleted: item.finalReleaseCompleted || isCompletedStatusLocal(item.status),
                finalReleaseCancelled: !!item.finalReleaseCancelled,
                productDeadlinePoc: item.productDeadlinePoc || '',
                uiuxPoc: item.uiuxPoc || '',
                reviewPoc: item.reviewPoc || '',
                deadlinePoc: item.deadlinePoc || '',
                finalReleasePoc: item.finalReleasePoc || '',
                blockers: item.blockers || [],
                clickupAssignee: hasLink ? (item.clickupAssignee || '') : '',
                clickupSubtasksCount: hasLink ? (item.clickupSubtasksCount || 0) : 0,
                committedDate: item.committedDate || '',
                supportDocsRequired: !!item.supportDocsRequired,
                supportDocLink: item.supportDocLink || '',
                supportDocs: item.supportDocs || [],
                conductDemo: !!item.conductDemo,
                demoCohorts: item.demoCohorts || '',
                notificationSent: !!item.notificationSent,
                createdAt: item.createdAt,
                updatedAt: item.updatedAt,
                sourceLabel: 'Content Pipeline',
                sourceId: item.id || item._id,
                canDelete: false
              };
            });

          const mappedMeetings = studentMeetings
            .map((item: any) => {
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              return {
                id: `breakdown-meeting-${item.id || item._id}`,
                feature: item.cohort,
                description: item.summary || '',
                tarunSirApproval: item.tarunSirApproval || false,
                raisedByTarunSir: item.raisedByTarunSir || false,
                priority: item.priority || '',
                poc: item.poc || '',
                status: toProductStatus(item.status),
                clickupStatus: hasLink ? (item.clickupStatus || item.status || '') : '',
                taskLink: item.taskLink || '',
                blocker: item.blocker || '',
                deadline: item.deadline || '',
                notes: item.notes || item.summary || '',
                product: item.product || '',
                module: item.module || '',
                type: item.type || 'Student Meeting',
                uiux: item.uiux || '',
                finalRelease: item.finalRelease || '',
                productDeadline: item.productDeadline || '',
                productDeadlineCompleted: item.productDeadlineCompleted || isCompletedStatusLocal(item.status),
                uiuxCompleted: item.uiuxCompleted || isCompletedStatusLocal(item.status),
                deadlineCompleted: item.deadlineCompleted || isCompletedStatusLocal(item.status),
                finalReleaseCompleted: item.finalReleaseCompleted || isCompletedStatusLocal(item.status),
                finalReleaseCancelled: !!item.finalReleaseCancelled,
                productDeadlinePoc: item.productDeadlinePoc || '',
                uiuxPoc: item.uiuxPoc || '',
                reviewPoc: item.reviewPoc || '',
                deadlinePoc: item.deadlinePoc || '',
                finalReleasePoc: item.finalReleasePoc || '',
                blockers: item.blockers || [],
                clickupAssignee: hasLink ? (item.clickupAssignee || '') : '',
                clickupSubtasksCount: hasLink ? (item.clickupSubtasksCount || 0) : 0,
                committedDate: item.committedDate || '',
                createdAt: item.createdAt,
                updatedAt: item.updatedAt,
                sourceLabel: 'Student Meetings',
                sourceId: item.id || item._id,
                canDelete: false
              };
            });

          const mappedIssues = dailyIssues
            .filter((item: any) => item.type !== 'Feature Gap' && item.type !== 'Enhancement')
            .map((item: any) => {
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              return {
                id: `breakdown-issue-${item.id || item._id}`,
                feature: item.module || `Issue #${item.id || item._id}`,
                description: item.issues || '',
                tarunSirApproval: item.tarunSirApproval || false,
                raisedByTarunSir: item.raisedByTarunSir || false,
                priority: item.priority || '',
                poc: item.poc || '',
                status: item.status || '',
                coachlmsStatus: item.coachlmsStatus || '',
                externalSource: item.externalSource || '',
                category: item.category || '',
                cohort: item.cohort || '',
                clickupStatus: item.clickupStatus || '',
                taskLink: item.taskLink || '',
                blocker: item.blocker || '',
                review: item.review || '',
                reviewCompleted: !!item.reviewCompleted,
                deadline: item.deadline || '',
                notes: item.notes || item.issues || '',
                product: item.product || '',
                module: item.module || '',
                type: item.type || 'Daily Issue',
                uiux: item.uiux || '',
                finalRelease: item.finalRelease || '',
                productDeadline: item.productDeadline || '',
                productDeadlineCompleted: item.productDeadlineCompleted || isCompletedStatusLocal(item.status),
                uiuxCompleted: item.uiuxCompleted || isCompletedStatusLocal(item.status),
                deadlineCompleted: item.deadlineCompleted || isCompletedStatusLocal(item.status),
                finalReleaseCompleted: item.finalReleaseCompleted || isCompletedStatusLocal(item.status),
                finalReleaseCancelled: !!item.finalReleaseCancelled,
                productDeadlinePoc: item.productDeadlinePoc || '',
                uiuxPoc: item.uiuxPoc || '',
                reviewPoc: item.reviewPoc || '',
                deadlinePoc: item.deadlinePoc || '',
                finalReleasePoc: item.finalReleasePoc || '',
                blockers: item.blockers || [],
                clickupAssignee: item.clickupAssignee || '',
                clickupSubtasksCount: hasLink ? (item.clickupSubtasksCount || 0) : 0,
                committedDate: item.committedDate || '',
                supportDocsRequired: !!item.supportDocsRequired,
                supportDocLink: item.supportDocLink || '',
                supportDocs: item.supportDocs || [],
                conductDemo: !!item.conductDemo,
                demoCohorts: item.demoCohorts || '',
                notificationSent: !!item.notificationSent,
                createdAt: item.createdAt,
                updatedAt: item.updatedAt,
                sourceLabel: 'Daily Issues',
                sourceId: item.id || item._id,
                canDelete: false
              };
            });

          const mappedRequests = dailyIssues
            .filter((item: any) => item.type === 'Feature Gap' || item.type === 'Enhancement')
            .map((item: any) => {
              const hasLink = item.taskLink && item.taskLink.trim() !== '';
              return {
                id: `breakdown-request-${item.id || item._id}`,
                feature: item.module || `Request #${item.id || item._id}`,
                description: item.issues || '',
                tarunSirApproval: item.tarunSirApproval || false,
                raisedByTarunSir: item.raisedByTarunSir || false,
                priority: item.priority || '',
                poc: item.poc || '',
                status: item.status || '',
                coachlmsStatus: item.coachlmsStatus || '',
                externalSource: item.externalSource || '',
                category: item.category || '',
                cohort: item.cohort || '',
                clickupStatus: item.clickupStatus || '',
                taskLink: item.taskLink || '',
                blocker: item.blocker || '',
                review: item.review || '',
                reviewCompleted: !!item.reviewCompleted,
                deadline: item.deadline || '',
                notes: item.notes || item.issues || '',
                product: item.product || '',
                module: item.module || '',
                type: item.type || 'Feature Gap',
                uiux: item.uiux || '',
                finalRelease: item.finalRelease || '',
                productDeadline: item.productDeadline || '',
                productDeadlineCompleted: item.productDeadlineCompleted || isCompletedStatusLocal(item.status),
                uiuxCompleted: item.uiuxCompleted || isCompletedStatusLocal(item.status),
                deadlineCompleted: item.deadlineCompleted || isCompletedStatusLocal(item.status),
                finalReleaseCompleted: item.finalReleaseCompleted || isCompletedStatusLocal(item.status),
                finalReleaseCancelled: !!item.finalReleaseCancelled,
                productDeadlinePoc: item.productDeadlinePoc || '',
                uiuxPoc: item.uiuxPoc || '',
                reviewPoc: item.reviewPoc || '',
                deadlinePoc: item.deadlinePoc || '',
                finalReleasePoc: item.finalReleasePoc || '',
                blockers: item.blockers || [],
                clickupAssignee: item.clickupAssignee || '',
                clickupSubtasksCount: hasLink ? (item.clickupSubtasksCount || 0) : 0,
                committedDate: item.committedDate || '',
                supportDocsRequired: !!item.supportDocsRequired,
                supportDocLink: item.supportDocLink || '',
                supportDocs: item.supportDocs || [],
                conductDemo: !!item.conductDemo,
                demoCohorts: item.demoCohorts || '',
                notificationSent: !!item.notificationSent,
                createdAt: item.createdAt,
                updatedAt: item.updatedAt,
                sourceLabel: 'Feature Request',
                sourceId: item.id || item._id,
                canDelete: false
              };
            });

          const allFeatures = [
            ...mappedProducts,
            ...mappedProjects,
            ...mappedContent,
            ...mappedMeetings,
            ...mappedIssues,
            ...mappedRequests
          ];

          const filterStatusesList = statusesParam ? statusesParam.split(',').map((s: string) => s.trim()) : [];
          const filterPocsList = pocsParam ? pocsParam.split(',').map((p: string) => p.trim()) : [];

          const filteredFeatures = allFeatures.filter((item: any) => {
            const matchesSuperPriority = !superPriority || !!item.raisedByTarunSir;
            if (!matchesSuperPriority) return false;

            if (filterStatusesList.length > 0 && !filterStatusesList.includes(item.status)) return false;

            if (filterPocsList.length > 0) {
              const itemPoc = (item.poc || '').trim();
              const hasMatchingPoc = filterPocsList.some((p: string) => {
                if (p === 'No POC') {
                  return !itemPoc;
                }
                return itemPoc.toLowerCase() === p.toLowerCase();
              });
              if (!hasMatchingPoc) return false;
            }

            if (!search) return true;
            return (
              (item.feature || '').toLowerCase().includes(search) ||
              (item.description || '').toLowerCase().includes(search) ||
              (item.poc || '').toLowerCase().includes(search) ||
              (item.sourceLabel || '').toLowerCase().includes(search)
            );
          });

          const sortedFeatures = [...filteredFeatures];
          sortedFeatures.sort((a: any, b: any) => {
            const aComp = !!(a.finalReleaseCompleted || a.finalReleaseCancelled);
            const bComp = !!(b.finalReleaseCompleted || b.finalReleaseCancelled);
            if (aComp !== bComp) return aComp ? 1 : -1;
            if (sortField) {
              let valA = a[sortField];
              let valB = b[sortField];
              if (valA === undefined || valA === null) valA = '';
              if (valB === undefined || valB === null) valB = '';
              const strA = String(valA).toLowerCase();
              const strB = String(valB).toLowerCase();
              return sortAsc ? strA.localeCompare(strB) : strB.localeCompare(strA);
            }
            return 0;
          });

          const totalItems = sortedFeatures.length;
          const totalPages = exportAll ? 1 : Math.ceil(totalItems / limit) || 1;
          const activePage = exportAll ? 1 : Math.min(page, totalPages);
          const startIndex = (activePage - 1) * limit;
          const endIndex = Math.min(startIndex + limit, totalItems);
          const paginatedFeatures = exportAll
            ? sortedFeatures
            : sortedFeatures.slice(startIndex, endIndex);

          const getProductBreakdownCounts = async () => {
            const counts: Record<string, { total: number; completed: number }> = {};
            const addToCount = (prod: string | undefined | null, item: any) => {
              const name = (prod || '').trim() || 'No Product Group Assigned';
              if (!counts[name]) {
                counts[name] = { total: 0, completed: 0 };
              }
              counts[name].total += 1;
              const isCompleted = !!item.finalReleaseCompleted || !!item.finalReleaseCancelled || isCompletedStatusLocal(item.status);
              if (isCompleted) {
                counts[name].completed += 1;
              }
            };

            const [productsRaw, projectsRaw, contentRaw, meetingsRaw, issuesRaw] = await Promise.all([
              modelsMap['products'].find(NOT_DELETED_FILTER, 'id product notes status finalReleaseCompleted finalReleaseCancelled').lean(),
              modelsMap['projects'].find(NOT_DELETED_FILTER, 'product status finalReleaseCompleted finalReleaseCancelled').lean(),
              modelsMap['contentItems'].find(NOT_DELETED_FILTER, 'product status finalReleaseCompleted finalReleaseCancelled').lean(),
              modelsMap['studentMeetings'].find(NOT_DELETED_FILTER, 'product status finalReleaseCompleted finalReleaseCancelled').lean(),
              modelsMap['dailyIssues'].find(NOT_DELETED_FILTER, 'product status finalReleaseCompleted finalReleaseCancelled').lean()
            ]);

            const products = productsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
            const projects = projectsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
            const content = contentRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
            const meetings = meetingsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
            const issues = issuesRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));

            for (const item of products) {
              if (item.id.startsWith('prod-temp-')) continue;

              if (item.id.startsWith('prod-ama-')) {
                if (item.notes && item.notes.includes('AMA Session ID:')) {
                  const match = item.notes.match(/AMA Session ID:\s*([^\s,;\]]+)/);
                  if (match && match[1]) {
                    if (!amaIds.has(match[1])) continue;
                  } else {
                    continue;
                  }
                } else {
                  continue;
                }
              }

              if (item.id.startsWith('prod-call-')) {
                if (item.notes && item.notes.includes('Admin Call ID:')) {
                  const match = item.notes.match(/Admin Call ID:\s*([^\s,;\]]+)/);
                  if (match && match[1]) {
                    if (!callIds.has(match[1])) continue;
                  } else {
                    continue;
                  }
                } else {
                  continue;
                }
              }

              if (item.id.startsWith('prod-tarun-')) {
                if (item.notes && item.notes.includes('Tarun Sir Meeting ID:')) {
                  const match = item.notes.match(/Tarun Sir Meeting ID:\s*([^\s,;\]]+)/);
                  if (match && match[1]) {
                    if (!tarunIds.has(match[1])) continue;
                  } else {
                    continue;
                  }
                } else {
                  continue;
                }
              }

              addToCount(item.product, item);
            }

            for (const p of projects) addToCount(p.product, p);
            for (const c of content) addToCount(c.product, c);
            for (const m of meetings) addToCount(m.product, m);
            for (const i of issues) addToCount(i.product, i);

            return counts;
          };

          const productCounts = exportAll ? {} : await getProductBreakdownCounts();
          const completedItems = sortedFeatures.filter((item: any) => !!(item.finalReleaseCompleted || item.finalReleaseCancelled)).length;

          return res.status(200).json({
            success: true,
            data: paginatedFeatures,
            totalItems,
            totalPages,
            page: activePage,
            limit,
            productCounts,
            completedItems
          });
        }

        if (action === 'support-docs-data') {
          const page = parseInt(url.searchParams.get('page') || '1', 10);
          const limit = parseInt(url.searchParams.get('limit') || '20', 10);
          const search = (url.searchParams.get('search') || '').trim().toLowerCase();
          const docStatus = url.searchParams.get('docStatus') || 'all'; // 'all' | 'has-link' | 'missing-link'
          const sortField = url.searchParams.get('sortField') || 'finalRelease';
          const sortAsc = url.searchParams.get('sortAsc') !== 'false';

          const dbFilter: any = {
            supportDocsRequired: true
          };

          const rawItems = await modelsMap['products'].find(dbFilter).lean();

          const getDocsHelper = (item: any): Array<{ id?: string; name?: string; link?: string }> => {
            if (Array.isArray(item?.supportDocs) && item.supportDocs.length > 0) {
              return item.supportDocs.filter((d: any) => d && ((d.link && d.link.trim() !== '') || (d.name && d.name.trim() !== '')));
            }
            if (item?.supportDocLink && item.supportDocLink.trim() !== '') {
              return [{ id: 'legacy', name: 'Support Document', link: item.supportDocLink.trim() }];
            }
            return [];
          };

          const hasDocHelper = (item: any): boolean => getDocsHelper(item).length > 0;

          // Calculate total counts
          const totalRequired = rawItems.length;
          const totalWithDocs = rawItems.filter((i: any) => hasDocHelper(i)).length;
          const totalMissing = totalRequired - totalWithDocs;

          // Filter by search & docStatus
          let filtered = rawItems.filter((item: any) => {
            const docs = getDocsHelper(item);
            const matchesSearch = !search ||
              (item.feature && item.feature.toLowerCase().includes(search)) ||
              (item.poc && item.poc.toLowerCase().includes(search)) ||
              (item.createdBy && item.createdBy.toLowerCase().includes(search)) ||
              (item.product && item.product.toLowerCase().includes(search)) ||
              (item.supportDocLink && item.supportDocLink.toLowerCase().includes(search)) ||
              (item.notes && item.notes.toLowerCase().includes(search)) ||
              docs.some(d => (d.name && d.name.toLowerCase().includes(search)) || (d.link && d.link.toLowerCase().includes(search)));

            const hasDoc = docs.length > 0;
            let matchesDocStatus = true;
            if (docStatus === 'has-link') matchesDocStatus = hasDoc;
            else if (docStatus === 'missing-link') matchesDocStatus = !hasDoc;

            return matchesSearch && matchesDocStatus;
          });

          const isCompletedStatusHelper = (status?: string) => {
            if (!status) return false;
            const s = status.toLowerCase().trim().replace(/\s*\(\d+\)$/, '').trim();
            return ['delivered', 'completed', 'done', 'closed', 'tested', 'released', 'complete', 'resolved'].includes(s);
          };

          const parseDateToYYYYMMDDHelper = (dateStr?: string): string => {
            if (!dateStr) return '';
            const cleaned = dateStr.trim();
            if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;
            if (/^\d{4}-\d{2}-\d{2}/.test(cleaned)) return cleaned.slice(0, 10);
            if (/^\d{2}-\d{2}-\d{4}$/.test(cleaned)) {
              const [d, m, y] = cleaned.split('-');
              return `${y}-${m}-${d}`;
            }
            const parts = cleaned.split(/\s+/);
            if (parts.length >= 3) {
              const day = parts[0].padStart(2, '0');
              const monthStr = parts[1].toLowerCase().slice(0, 3);
              const year = parts[2].slice(0, 4);
              const months: Record<string, string> = {
                jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
                jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
              };
              const month = months[monthStr];
              if (month && /^\d{2}$/.test(day) && /^\d{4}$/.test(year)) {
                return `${year}-${month}-${day}`;
              }
            }
            try {
              const d = new Date(cleaned);
              if (!isNaN(d.getTime())) {
                const y = d.getFullYear();
                const m = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                return `${y}-${m}-${day}`;
              }
            } catch (e) { }
            return '';
          };

          const now = new Date();
          const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

          const getItemTier = (item: any) => {
            const hasDoc = hasDocHelper(item);
            const isDone = !!item.finalReleaseCompleted || isCompletedStatusHelper(item.status) || isCompletedStatusHelper(item.clickupStatus);
            const dateStr = parseDateToYYYYMMDDHelper(item.finalRelease);

            // If no release date, goes to bottom tier
            if (!dateStr) {
              return { tier: 5, dateStr: '', hasDoc, isDone };
            }

            const isPast = dateStr < todayStr;

            // Tier 1: Overdue unreleased tasks (deadline passed, not completed)
            if (isPast && !isDone) {
              return { tier: 1, dateStr, hasDoc, isDone };
            }

            // Tier 2: Overdue documentation (release date passed, support doc missing)
            if (isPast && !hasDoc) {
              return { tier: 2, dateStr, hasDoc, isDone };
            }

            // Tier 3: Upcoming with missing docs (releasing soon, needs docs)
            if (!isPast && !hasDoc) {
              return { tier: 3, dateStr, hasDoc, isDone };
            }

            // Tier 4: Has doc added already
            if (hasDoc) {
              return { tier: 4, dateStr, hasDoc, isDone };
            }

            return { tier: 5, dateStr, hasDoc, isDone };
          };

          if (sortField === 'finalRelease') {
            filtered.sort((a: any, b: any) => {
              const metaA = getItemTier(a);
              const metaB = getItemTier(b);

              if (metaA.tier !== metaB.tier) {
                return metaA.tier - metaB.tier;
              }

              if (metaA.tier === 5) {
                return String(a.feature || '').localeCompare(String(b.feature || ''));
              }

              const cmp = metaA.dateStr.localeCompare(metaB.dateStr);
              if (cmp !== 0) {
                return sortAsc ? cmp : -cmp;
              }

              return String(a.feature || '').localeCompare(String(b.feature || ''));
            });
          } else {
            // Sort by other specified field (missing links first, then sort by field)
            filtered.sort((a: any, b: any) => {
              const hasLinkA = hasDocHelper(a);
              const hasLinkB = hasDocHelper(b);
              if (hasLinkA !== hasLinkB) {
                return hasLinkA ? 1 : -1;
              }
              if (sortField) {
                const valA = String(a[sortField] || '').toLowerCase();
                const valB = String(b[sortField] || '').toLowerCase();
                return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
              }
              return 0;
            });
          }

          const totalItems = filtered.length;
          const totalPages = Math.max(1, Math.ceil(totalItems / limit));
          const activePage = Math.min(page, totalPages);
          const startIndex = totalItems === 0 ? 0 : (activePage - 1) * limit;
          const endIndex = Math.min(startIndex + limit, totalItems);
          const paginatedData = filtered.slice(startIndex, endIndex);

          return res.status(200).json({
            success: true,
            data: paginatedData,
            totalItems,
            totalPages,
            page: activePage,
            limit,
            totalRequired,
            totalWithDocs,
            totalMissing
          });
        }

        if (action === 'team-assignees') {
          const page = parseInt(url.searchParams.get('page') || '1', 10);
          const limit = parseInt(url.searchParams.get('limit') || '20', 10);
          const search = (url.searchParams.get('search') || '').trim().toLowerCase();
          const hideReleased = url.searchParams.get('hideReleased') === 'true';
          const sortField = url.searchParams.get('sortField') || 'activeCount';
          const sortAsc = url.searchParams.get('sortAsc') === 'true';

          // Fetch all assignees from the 5 main collections
          const [products, sprintPlan, projects, contentItems, dailyIssues] = await Promise.all([
            modelsMap['products'].find(NOT_DELETED_FILTER, 'clickupAssignee clickupStatus status finalReleaseCompleted finalReleaseCancelled notes id taskLink').lean(),
            modelsMap['plans'].find(NOT_DELETED_FILTER, 'clickupAssignee clickupStatus status link').lean(),
            modelsMap['projects'].find(NOT_DELETED_FILTER, 'clickupAssignee clickupStatus status finalReleaseCompleted finalReleaseCancelled taskLink').lean(),
            modelsMap['contentItems'].find(NOT_DELETED_FILTER, 'clickupAssignee clickupStatus status finalReleaseCompleted finalReleaseCancelled draftLink').lean(),
            modelsMap['dailyIssues'].find(NOT_DELETED_FILTER, 'clickupAssignee clickupStatus status finalReleaseCompleted finalReleaseCancelled taskLink').lean()
          ]);

          const allDocs = [
            ...products.map(d => ({ ...d, type: 'products' })),
            ...sprintPlan.map(d => ({ ...d, type: 'sprintPlan' })),
            ...projects.map(d => ({ ...d, type: 'projects' })),
            ...contentItems.map(d => ({ ...d, type: 'contentItems' })),
            ...dailyIssues.map(d => ({ ...d, type: 'dailyIssues' }))
          ];

          const groups: Record<string, { totalCount: number, activeCount: number, statusCounts: Record<string, number> }> = {};

          const isCompletedStatus = (statusStr: string | undefined): boolean => {
            if (!statusStr) return false;
            const s = statusStr.toLowerCase().trim();
            return ['completed', 'delivered', 'done', 'closed', 'resolved', 'tested', 'released', 'complete'].includes(s);
          };

          const addDocToGroup = (groupName: string, doc: any) => {
            if (!groups[groupName]) {
              groups[groupName] = { totalCount: 0, activeCount: 0, statusCounts: {} };
            }

            const isDone = isCompletedStatus(doc.status) ||
              isCompletedStatus(doc.clickupStatus) ||
              doc.finalReleaseCompleted === true ||
              doc.finalReleaseCancelled === true;

            if (hideReleased && isDone) {
              return;
            }

            groups[groupName].totalCount++;
            if (!isDone) {
              groups[groupName].activeCount++;
            }

            // Only count status breakdown for assignees other than Unassigned
            if (groupName !== 'Unassigned') {
              const s = (doc.clickupStatus || doc.status || 'Open').trim();
              if (s) {
                groups[groupName].statusCounts[s] = (groups[groupName].statusCounts[s] || 0) + 1;
              }
            }
          };

          allDocs.forEach((doc: any) => {
            const id = doc.id || String(doc._id);
            if (id.startsWith('prod-temp-')) return;

            if (id.startsWith('prod-ama-') || id.startsWith('prod-call-') || id.startsWith('prod-tarun-')) {
              const hasParent = doc.notes && (
                doc.notes.includes('AMA Session ID:') ||
                doc.notes.includes('Admin Call ID:') ||
                doc.notes.includes('Tarun Sir Meeting ID:')
              );
              if (!hasParent) return;
            }

            const hasLink = (doc.taskLink || doc.draftLink || doc.link || '').trim() !== '';
            if (!hasLink) return;

            const assigneeStr = doc.clickupAssignee || '';
            if (!assigneeStr.trim()) {
              addDocToGroup('Unassigned', doc);
              return;
            }

            const names = assigneeStr.split(',').map((name: string) => name.trim()).filter(Boolean);
            names.forEach((name: string) => {
              addDocToGroup(name, doc);
            });
          });

          // Convert groups to list and apply filters/sorting/pagination
          let assigneeList = Object.keys(groups).map(name => ({
            name,
            totalCount: groups[name].totalCount,
            activeCount: groups[name].activeCount,
            statusCounts: groups[name].statusCounts
          }));

          // Filter by hideReleased (remove assignees with 0 active tasks, unless name is Unassigned and we want to show it)
          if (hideReleased) {
            assigneeList = assigneeList.filter(g => g.activeCount > 0 || g.name === 'Unassigned');
          }

          // Search filter on name
          if (search) {
            const q = search.toLowerCase();
            assigneeList = assigneeList.filter(g => g.name.toLowerCase().includes(q));
          }

          // Sort assignees
          assigneeList.sort((a, b) => {
            if (sortField === 'name') {
              return sortAsc
                ? a.name.localeCompare(b.name)
                : b.name.localeCompare(a.name);
            } else {
              // activeCount
              return sortAsc
                ? a.activeCount - b.activeCount
                : b.activeCount - a.activeCount;
            }
          });

          const totalItems = assigneeList.length;
          const totalPages = Math.ceil(totalItems / limit) || 1;
          const activePage = Math.min(page, totalPages);
          const startIndex = totalItems === 0 ? 0 : (activePage - 1) * limit;
          const paginatedAssignees = assigneeList.slice(startIndex, startIndex + limit);

          const matchedAssigneeNames = new Set(assigneeList.map(a => a.name));
          const uniqueActiveTaskIds = new Set<string>();

          allDocs.forEach((doc: any) => {
            const id = doc.id || String(doc._id);
            if (id.startsWith('prod-temp-')) return;

            if (id.startsWith('prod-ama-') || id.startsWith('prod-call-') || id.startsWith('prod-tarun-')) {
              const hasParent = doc.notes && (
                doc.notes.includes('AMA Session ID:') ||
                doc.notes.includes('Admin Call ID:') ||
                doc.notes.includes('Tarun Sir Meeting ID:')
              );
              if (!hasParent) return;
            }

            const hasLink = (doc.taskLink || doc.draftLink || doc.link || '').trim() !== '';
            if (!hasLink) return;

            const isDone = isCompletedStatus(doc.status) ||
              isCompletedStatus(doc.clickupStatus) ||
              doc.finalReleaseCompleted === true ||
              doc.finalReleaseCancelled === true;

            if (isDone) return;

            const assigneeStr = doc.clickupAssignee || '';
            const names = !assigneeStr.trim()
              ? ['Unassigned']
              : assigneeStr.split(',').map((name: string) => name.trim()).filter(Boolean);

            const hasMatchedAssignee = names.some(name => matchedAssigneeNames.has(name));
            if (hasMatchedAssignee) {
              const uniqueId = `${doc.type}-${doc._id || doc.id}`;
              uniqueActiveTaskIds.add(uniqueId);
            }
          });

          const totalActiveCount = uniqueActiveTaskIds.size;

          const overloadedCount = assigneeList.filter(g => g.activeCount > 10).length;
          const optimalCount = assigneeList.filter(g => g.activeCount > 0 && g.activeCount <= 10).length;
          const availableCount = assigneeList.filter(g => g.activeCount === 0).length;

          return res.status(200).json({
            success: true,
            data: paginatedAssignees,
            totalItems,
            totalPages,
            page: activePage,
            limit,
            totalActiveCount,
            overloadedCount,
            optimalCount,
            availableCount
          });
        }

        if (action === 'team-member-tasks') {
          const name = url.searchParams.get('name') || '';
          const hideReleased = url.searchParams.get('hideReleased') === 'true';
          const search = (url.searchParams.get('search') || '').trim().toLowerCase();

          if (!name) {
            return res.status(400).json({ success: false, error: 'Name is required' });
          }

          const escapeRegex = (s: string) => s.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
          const isUnassigned = name === 'Unassigned';

          const queryFilter = isUnassigned
            ? { $and: [NOT_DELETED_FILTER, { $or: [{ clickupAssignee: { $exists: false } }, { clickupAssignee: null }, { clickupAssignee: '' }] }] }
            : { clickupAssignee: new RegExp(`\\b${escapeRegex(name)}\\b`, 'i'), ...NOT_DELETED_FILTER };

          const [products, sprintPlan, projects, contentItems, dailyIssues] = await Promise.all([
            modelsMap['products'].find(queryFilter).lean(),
            modelsMap['plans'].find(queryFilter).lean(),
            modelsMap['projects'].find(queryFilter).lean(),
            modelsMap['contentItems'].find(queryFilter).lean(),
            modelsMap['dailyIssues'].find(queryFilter).lean()
          ]);

          const list: any[] = [];

          const isCompletedStatus = (statusStr: string | undefined): boolean => {
            if (!statusStr) return false;
            const s = statusStr.toLowerCase().trim();
            return ['completed', 'delivered', 'done', 'closed', 'resolved', 'tested', 'released', 'complete'].includes(s);
          };

          // 1. Product Items
          products.forEach((item: any) => {
            const id = item.id || String(item._id);
            if (id.startsWith('prod-temp-')) return;

            if (id.startsWith('prod-ama-') || id.startsWith('prod-call-') || id.startsWith('prod-tarun-')) {
              const hasParent = item.notes && (
                item.notes.includes('AMA Session ID:') ||
                item.notes.includes('Admin Call ID:') ||
                item.notes.includes('Tarun Sir Meeting ID:')
              );
              if (!hasParent) return;
            }

            let src = 'Priority Requests';
            if (id.startsWith('prod-ama-') || id.startsWith('prod-call-') || id.startsWith('prod-tarun-')) {
              src = 'Feedback';
            } else if (id.startsWith('prod-breakdown-')) {
              src = 'Product Breakdown';
            }
            list.push({
              id: `product-${id}`,
              sourceId: id,
              feature: item.feature || item.description || 'Unnamed Feature',
              source: src as any,
              product: item.product || 'No Product Assigned',
              module: item.module,
              status: item.status || '',
              clickupStatus: item.clickupStatus || '',
              clickupAssignee: item.clickupAssignee || '',
              clickupSubtasksCount: item.clickupSubtasksCount,
              taskLink: item.taskLink,
              priority: item.priority,
              productDeadline: item.productDeadline,
              uiux: item.uiux,
              deadline: item.deadline,
              finalRelease: item.finalRelease,
              productDeadlineCompleted: item.productDeadlineCompleted,
              uiuxCompleted: item.uiuxCompleted,
              deadlineCompleted: item.deadlineCompleted,
              finalReleaseCompleted: item.finalReleaseCompleted,
              finalReleaseCancelled: item.finalReleaseCancelled,
              createdAt: item.createdAt,
              rawItem: item
            });
          });

          // 2. Plan Items
          sprintPlan.forEach((item: any) => {
            if (!item.link || item.link.trim() === '') return;
            list.push({
              id: `plan-${item.id}`,
              sourceId: item.id,
              feature: item.task || 'Unnamed Sprint Task',
              source: 'Sprint Planning',
              product: item.category || 'Sprint Task',
              status: item.status || '',
              clickupStatus: item.clickupStatus || '',
              clickupAssignee: item.clickupAssignee || '',
              clickupSubtasksCount: item.clickupSubtasksCount,
              taskLink: item.link,
              createdAt: item.createdAt,
              rawItem: item
            });
          });

          // 3. Student Projects
          projects.forEach((item: any) => {
            if (!item.taskLink || item.taskLink.trim() === '') return;
            list.push({
              id: `project-${item.id}`,
              sourceId: item.id,
              feature: item.title || 'Unnamed Project',
              source: 'Student Projects',
              product: item.product || 'Student Work',
              module: item.module,
              status: item.status || '',
              clickupStatus: item.clickupStatus || '',
              clickupAssignee: item.clickupAssignee || '',
              clickupSubtasksCount: item.clickupSubtasksCount,
              taskLink: item.taskLink,
              priority: item.priority,
              productDeadline: item.productDeadline,
              uiux: item.uiux,
              deadline: item.deadline,
              finalRelease: item.finalRelease,
              productDeadlineCompleted: item.productDeadlineCompleted,
              uiuxCompleted: item.uiuxCompleted,
              deadlineCompleted: item.deadlineCompleted,
              finalReleaseCompleted: item.finalReleaseCompleted,
              finalReleaseCancelled: item.finalReleaseCancelled,
              createdAt: item.createdAt,
              rawItem: item
            });
          });

          // 4. Content Items
          contentItems.forEach((item: any) => {
            if (!item.draftLink || item.draftLink.trim() === '') return;
            list.push({
              id: `content-${item.id}`,
              sourceId: item.id,
              feature: `${item.subject} (${item.type})`,
              source: 'Content Pipeline',
              product: item.product || 'Content publish',
              status: item.status || '',
              clickupStatus: item.clickupStatus || '',
              clickupAssignee: item.clickupAssignee || '',
              clickupSubtasksCount: item.clickupSubtasksCount,
              taskLink: item.draftLink,
              priority: item.priority,
              productDeadline: item.productDeadline,
              uiux: item.uiux,
              deadline: item.deadline,
              finalRelease: item.finalRelease,
              productDeadlineCompleted: item.productDeadlineCompleted,
              uiuxCompleted: item.uiuxCompleted,
              deadlineCompleted: item.deadlineCompleted,
              finalReleaseCompleted: item.finalReleaseCompleted,
              finalReleaseCancelled: item.finalReleaseCancelled,
              createdAt: item.createdAt,
              rawItem: item
            });
          });

          // 5. Daily Issues
          dailyIssues.forEach((item: any) => {
            if (!item.taskLink || item.taskLink.trim() === '') return;
            const isRequest = item.type === 'Feature Gap' || item.type === 'Enhancement';
            list.push({
              id: `issue-${item.id}`,
              sourceId: item.id,
              feature: item.module || item.issues || 'Unnamed Daily Issue',
              source: isRequest ? 'Feature Requests' : 'Daily Issues',
              product: item.product || 'Daily Issue Log',
              module: item.module,
              status: item.status || '',
              clickupStatus: item.clickupStatus || '',
              clickupAssignee: item.clickupAssignee || '',
              clickupSubtasksCount: item.clickupSubtasksCount,
              taskLink: item.taskLink,
              priority: item.priority,
              productDeadline: item.productDeadline,
              uiux: item.uiux,
              deadline: item.deadline,
              finalRelease: item.finalRelease,
              productDeadlineCompleted: item.productDeadlineCompleted,
              uiuxCompleted: item.uiuxCompleted,
              deadlineCompleted: item.deadlineCompleted,
              finalReleaseCompleted: item.finalReleaseCompleted,
              finalReleaseCancelled: item.finalReleaseCancelled,
              createdAt: item.createdAt,
              rawItem: item
            });
          });

          // Apply task-level filters
          let filteredList = list;
          if (hideReleased) {
            filteredList = filteredList.filter(t => {
              const isDone = isCompletedStatus(t.status) ||
                isCompletedStatus(t.clickupStatus) ||
                t.finalReleaseCompleted === true ||
                t.finalReleaseCancelled === true;
              return !isDone;
            });
          }

          if (search && !name.toLowerCase().includes(search)) {
            filteredList = filteredList.filter(t =>
              (t.feature || '').toLowerCase().includes(search) ||
              (t.product || '').toLowerCase().includes(search) ||
              (t.module || '').toLowerCase().includes(search) ||
              (t.source || '').toLowerCase().includes(search)
            );
          }

          return res.status(200).json({
            success: true,
            data: filteredList
          });
        }

        if (action === 'paginated-meetings-data') {
          const type = url.searchParams.get('type') || ''; // 'amaSessions' | 'adminCalls' | 'tarunSirMeetings' | 'stakeholderMeetings' | 'amaFeedback' | 'adminFeedback' | 'tarunFeedback' | 'stakeholderFeedback'
          const tabId = (url.searchParams.get('tabId') || '').trim();
          const page = parseInt(url.searchParams.get('page') || '1', 10);
          const limit = parseInt(url.searchParams.get('limit') || '20', 10);
          const search = (url.searchParams.get('search') || '').trim().toLowerCase();
          const superPriority = url.searchParams.get('superPriority') === 'true';
          const statusesParam = url.searchParams.get('statuses') || '';
          const categoriesParam = url.searchParams.get('categories') || '';
          const programsParam = url.searchParams.get('programs') || '';
          const cohortsParam = url.searchParams.get('cohorts') || '';
          const pocsParam = url.searchParams.get('pocs') || '';
          const sortField = url.searchParams.get('sortField') || '';
          const sortAsc = url.searchParams.get('sortAsc') !== 'false';

          console.log(`[API LOG] paginated-meetings-data: type=${type}, page=${page}, limit=${limit}, search="${search}", statuses="${statusesParam}", categories="${categoriesParam}", programs="${programsParam}", cohorts="${cohortsParam}", pocs="${pocsParam}"`);

          if (!type || !['amaSessions', 'adminCalls', 'tarunSirMeetings', 'stakeholderMeetings', 'amaFeedback', 'adminFeedback', 'tarunFeedback', 'stakeholderFeedback', 'dailyIssues', 'featureRequests', 'challenges'].includes(type)) {
            console.log(`[API LOG] Invalid type requested: ${type}`);
            return res.status(400).json({ success: false, error: 'Invalid meeting type' });
          }

          const [configCategories, configPrograms, configCohorts] = await Promise.all([
            modelsMap['categories'].find({}).lean(),
            modelsMap['programs'].find({}).lean(),
            modelsMap['cohorts'].find({}).lean()
          ]);

          const resolveProgram = (item: any) => {
            const ids = String(item?.programId || '').split(',').map((s: string) => s.trim().toLowerCase()).filter(Boolean);
            if (ids.length > 0) {
              const matched = configPrograms.find((program: any) => ids.includes(program.id?.toLowerCase()));
              if (matched) return matched;
            }
            const names = String(item?.program || '').split(',').map((s: string) => s.trim().toLowerCase()).filter(Boolean);
            if (names.length > 0) {
              return configPrograms.find((program: any) => names.includes(program.name?.toLowerCase()));
            }
            return undefined;
          };

          const resolveProgramNames = (item: any): string[] => {
            const ids = String(item?.programId || '').split(',').map((s: string) => s.trim().toLowerCase()).filter(Boolean);
            if (ids.length > 0) {
              const matched = configPrograms.filter((p: any) => ids.includes(p.id?.toLowerCase())).map((p: any) => p.name);
              if (matched.length > 0) return matched;
            }
            const names = String(item?.program || '').split(',').map((s: string) => s.trim()).filter(Boolean);
            if (names.length > 0) return names;
            return [];
          };

          const resolveProgramName = (item: any) => resolveProgramNames(item).join(', ');

          const resolveCategoryId = (item: any) => {
            if (item?.categoryId) return item.categoryId;
            if (item?.category) {
              const matched = configCategories.find((c: any) =>
                c.name?.toLowerCase() === String(item.category).toLowerCase().trim() ||
                c.id?.toLowerCase() === String(item.category).toLowerCase().trim()
              );
              if (matched) return matched.id;
            }
            return resolveProgram(item)?.categoryId || '';
          };

          const resolveCategoryName = (item: any) => {
            if (item?.category) {
              const directMatch = configCategories.find((c: any) =>
                c.name?.toLowerCase() === String(item.category).toLowerCase().trim() ||
                c.id?.toLowerCase() === String(item.category).toLowerCase().trim()
              );
              if (directMatch) return directMatch.name;
              return item.category;
            }
            const categoryId = resolveCategoryId(item);
            if (categoryId) {
              const matched = configCategories.find((category: any) => category.id === categoryId);
              if (matched) return matched.name;
            }
            return resolveProgramName(item) ? 'Uncategorized / Existing' : '';
          };

          const matchesCategoryFilter = (item: any, filterCategories: string[]) => {
            if (filterCategories.length === 0) return true;
            const categoryId = resolveCategoryId(item);
            const categoryName = resolveCategoryName(item) || item?.category || '';
            const isUncat = !categoryId || categoryName === 'Uncategorized / Existing' || !categoryName;

            return filterCategories.some((fc: string) => {
              const fcClean = fc.trim();
              const fcLower = fcClean.toLowerCase();

              if (fcClean === '__uncategorized__' || fcLower === 'uncategorized / existing' || fcLower === 'uncategorized') {
                return isUncat;
              }

              // Direct match with resolved categoryName or item.category
              if (categoryName && categoryName.toLowerCase() === fcLower) return true;
              if (item?.category && String(item.category).trim().toLowerCase() === fcLower) return true;

              // Direct match with resolved categoryId or item.categoryId
              if (categoryId && categoryId.toLowerCase() === fcLower) return true;
              if (item?.categoryId && String(item.categoryId).trim().toLowerCase() === fcLower) return true;

              // Match against configCategories (cross-referencing ID <-> Name)
              const matchedFilterCat = configCategories.find((c: any) =>
                c.name?.toLowerCase() === fcLower || c.id?.toLowerCase() === fcLower
              );
              if (matchedFilterCat) {
                const targetId = matchedFilterCat.id?.toLowerCase();
                const targetName = matchedFilterCat.name?.toLowerCase();
                if (categoryId && categoryId.toLowerCase() === targetId) return true;
                if (item?.categoryId && String(item.categoryId).toLowerCase() === targetId) return true;
                if (categoryName && categoryName.toLowerCase() === targetName) return true;
                if (item?.category && String(item.category).toLowerCase() === targetName) return true;
              }

              return false;
            });
          };

          const matchesProgramFilter = (item: any, filterPrograms: string[]) => {
            if (filterPrograms.length === 0) return true;
            const itemProgIds = String(item?.programId || '').split(',').map((s: string) => s.trim().toLowerCase()).filter(Boolean);
            const itemProgNames = String(item?.program || '').split(',').map((s: string) => s.trim().toLowerCase()).filter(Boolean);
            const resolvedProgNames = resolveProgramNames(item).map((s: string) => s.toLowerCase());
            const resolvedProg = resolveProgram(item);
            const resolvedProgId = resolvedProg?.id?.toLowerCase();

            return filterPrograms.some((fp: string) => {
              const fpClean = fp.trim();
              const fpLower = fpClean.toLowerCase();

              if (itemProgIds.includes(fpLower)) return true;
              if (itemProgNames.includes(fpLower)) return true;
              if (resolvedProgNames.includes(fpLower)) return true;
              if (resolvedProgId && resolvedProgId === fpLower) return true;

              // Lookup in configPrograms
              const matchedConfigProg = configPrograms.find((p: any) =>
                p.name?.toLowerCase() === fpLower || p.id?.toLowerCase() === fpLower
              );
              if (matchedConfigProg) {
                const targetId = matchedConfigProg.id?.toLowerCase();
                const targetName = matchedConfigProg.name?.toLowerCase();
                if (itemProgIds.includes(targetId)) return true;
                if (itemProgNames.includes(targetName)) return true;
                if (resolvedProgNames.includes(targetName)) return true;
                if (resolvedProgId === targetId) return true;
              }

              return false;
            });
          };

          if (type === 'challenges') {
            const rawChallenges = await modelsMap['challenges'].find(NOT_DELETED_FILTER).lean();
            const filterDepartments = url.searchParams.get('departments') ? (url.searchParams.get('departments') || '').split(',') : [];
            const filterStatuses = statusesParam ? statusesParam.split(',') : [];
            const priorityParam = url.searchParams.get('priority') || '';
            const blockersOnly = url.searchParams.get('blockersOnly') === 'true';

            const filtered = rawChallenges.filter((item: any) => {
              if (priorityParam && priorityParam !== 'All') {
                if (item.priority !== priorityParam) return false;
              }

              if (filterStatuses.length > 0 && !filterStatuses.includes(item.status || '')) return false;

              if (filterDepartments.length > 0) {
                const itemDepts = item.departments || [];
                const hasOverlap = filterDepartments.some((d: string) => itemDepts.includes(d));
                if (!hasOverlap) return false;
              }

              if (blockersOnly && !item.isBlocker) return false;

              if (search) {
                const matchesSearch =
                  (item.title || '').toLowerCase().includes(search) ||
                  (item.description || '').toLowerCase().includes(search) ||
                  (item.poc || '').toLowerCase().includes(search);
                if (!matchesSearch) return false;
              }

              return true;
            });

            const sorted = [...filtered];
            sorted.sort((a: any, b: any) => {
              return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
            });

            const totalItems = sorted.length;
            const totalPages = Math.ceil(totalItems / limit) || 1;
            const activePage = Math.min(page, totalPages);
            const startIndex = (activePage - 1) * limit;
            const paginatedData = sorted.slice(startIndex, startIndex + limit);

            return res.status(200).json({
              success: true,
              data: paginatedData,
              totalItems,
              totalPages,
              page: activePage
            });
          }

          if (type === 'featureRequests') {
            const rawIssues = await modelsMap['dailyIssues'].find(NOT_DELETED_FILTER).lean();
            const productParam = url.searchParams.get('product') || '';
            const requestTypeParam = url.searchParams.get('requestType') || 'FEATURE';

            const filtered = rawIssues.filter((item: any) => {
              const isBug = item.type === 'BUG';
              const isFeature = ['Feature Gap', 'Enhancement', 'New Feature', 'Data Needed', 'Term Report/ Transcript'].includes(item.type);

              if (!isBug && !isFeature) return false;

              if (requestTypeParam === 'BUG') {
                if (!isBug) return false;
              } else {
                if (!isFeature) return false;
              }

              if (productParam && productParam !== 'All') {
                if (item.product !== productParam) return false;
              }

              if (search) {
                const matchesSearch =
                  (item.module || '').toLowerCase().includes(search) ||
                  (item.issues || item.notes || '').toLowerCase().includes(search) ||
                  (item.product || '').toLowerCase().includes(search) ||
                  (item.poc || item.contact || '').toLowerCase().includes(search);
                if (!matchesSearch) return false;
              }

              return true;
            });

            const sorted = [...filtered];
            sorted.sort((a: any, b: any) => {
              const aComp = !!(a.finalReleaseCompleted || a.finalReleaseCancelled);
              const bComp = !!(b.finalReleaseCompleted || b.finalReleaseCancelled);
              if (aComp !== bComp) return aComp ? 1 : -1;

              if (sortField) {
                const valA = String(a[sortField] || '').toLowerCase();
                const valB = String(b[sortField] || '').toLowerCase();
                return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
              }
              return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
            });

            const totalItems = sorted.length;
            const totalPages = Math.ceil(totalItems / limit) || 1;
            const activePage = Math.min(page, totalPages);
            const startIndex = (activePage - 1) * limit;
            const paginatedData = sorted.slice(startIndex, startIndex + limit);
            const completedItems = sorted.filter((item: any) => !!(item.finalReleaseCompleted || item.finalReleaseCancelled)).length;

            return res.status(200).json({
              success: true,
              data: paginatedData,
              totalItems,
              totalPages,
              page: activePage,
              completedItems
            });
          }

          if (type === 'dailyIssues') {
            const filterStatuses = statusesParam ? statusesParam.split(',') : [];
            const filterPocs = pocsParam ? pocsParam.split(',') : [];
            const priorityParam = url.searchParams.get('priority') || '';
            const issueTypeParam = url.searchParams.get('issueType') || '';

            const excludedTypes = ['Feature Gap', 'Enhancement', 'BUG', 'New Feature', 'Data Needed', 'Term Report/ Transcript'];
            const bugTypeFilter = { $nin: [...excludedTypes, 'Improvement'] };

            // Query total counts for Bug and Improvement sub-tabs
            const [totalBugs, completedBugs, totalImprovements, completedImprovements] = await Promise.all([
              modelsMap['dailyIssues'].countDocuments({ type: bugTypeFilter, ...NOT_DELETED_FILTER }),
              modelsMap['dailyIssues'].countDocuments({ type: bugTypeFilter, $or: [{ finalReleaseCompleted: true }, { finalReleaseCancelled: true }], ...NOT_DELETED_FILTER }),
              modelsMap['dailyIssues'].countDocuments({ type: 'Improvement', ...NOT_DELETED_FILTER }),
              modelsMap['dailyIssues'].countDocuments({ type: 'Improvement', $or: [{ finalReleaseCompleted: true }, { finalReleaseCancelled: true }], ...NOT_DELETED_FILTER })
            ]);

            // Construct filter query for the requested page
            const filterQuery: any = { ...NOT_DELETED_FILTER };
            if (issueTypeParam === 'Improvement') {
              filterQuery.type = 'Improvement';
            } else if (issueTypeParam === 'Bug') {
              filterQuery.type = bugTypeFilter;
            } else {
              filterQuery.type = { $nin: excludedTypes };
            }

            if (priorityParam && priorityParam !== 'All') {
              filterQuery.priority = priorityParam;
            }

            if (filterStatuses.length > 0) {
              filterQuery.status = { $in: filterStatuses };
            }

            if (filterPocs.length > 0) {
              filterQuery.poc = { $in: filterPocs };
            }

            if (superPriority) {
              filterQuery.raisedByTarunSir = true;
            }

            if (search) {
              const searchRegex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
              filterQuery.$or = [
                { module: searchRegex },
                { poc: searchRegex },
                { contact: searchRegex },
                { notes: searchRegex },
                { issues: searchRegex },
                { product: searchRegex }
              ];
            }

            const [totalItems, completedItems] = await Promise.all([
              modelsMap['dailyIssues'].countDocuments(filterQuery),
              modelsMap['dailyIssues'].countDocuments({
                $and: [
                  filterQuery,
                  { $or: [{ finalReleaseCompleted: true }, { finalReleaseCancelled: true }] }
                ]
              })
            ]);

            const totalPages = Math.ceil(totalItems / limit) || 1;
            const activePage = Math.min(Math.max(1, page), totalPages);
            const skip = (activePage - 1) * limit;

            const sortObj: any = { finalReleaseCompleted: 1 };
            if (sortField) {
              sortObj[sortField] = sortAsc ? 1 : -1;
            } else {
              sortObj.createdAt = -1;
            }

            // Only fetch the specific page items directly from MongoDB
            const paginatedData = await modelsMap['dailyIssues']
              .find(filterQuery)
              .sort(sortObj)
              .skip(skip)
              .limit(limit)
              .lean();

            return res.status(200).json({
              success: true,
              data: paginatedData,
              totalItems,
              totalPages,
              page: activePage,
              completedItems,
              totalBugs,
              completedBugs,
              totalImprovements,
              completedImprovements
            });
          }

          if (['amaFeedback', 'adminFeedback', 'tarunFeedback', 'stakeholderFeedback'].includes(type)) {
            const productsRaw = await modelsMap['products'].find(NOT_DELETED_FILTER).lean();
            const products = productsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));
            let parentMeetingsRaw: any[] = [];
            if (type === 'amaFeedback') {
              parentMeetingsRaw = await modelsMap['amaSessions'].find(NOT_DELETED_FILTER).lean();
            } else if (type === 'adminFeedback') {
              parentMeetingsRaw = await modelsMap['adminCalls'].find(NOT_DELETED_FILTER).lean();
            } else if (type === 'tarunFeedback') {
              parentMeetingsRaw = await modelsMap['tarunSirMeetings'].find(NOT_DELETED_FILTER).lean();
            } else if (type === 'stakeholderFeedback') {
              parentMeetingsRaw = await modelsMap['stakeholderMeetings'].find(tabId ? { ...NOT_DELETED_FILTER, tabId } : NOT_DELETED_FILTER).lean();
            }
            const parentMeetings = parentMeetingsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));

            const getParent = (item: any) => {
              const notes = item.notes || '';
              if (type === 'amaFeedback') {
                if (notes.includes('AMA Session ID:')) {
                  const match = notes.match(/AMA Session ID:\s*([^\s,;\]]+)/);
                  if (match && match[1]) return parentMeetings.find((p: any) => p.id === match[1]);
                }
              } else if (type === 'adminFeedback') {
                if (notes.includes('Admin Call ID:')) {
                  const match = notes.match(/Admin Call ID:\s*([^\s,;\]]+)/);
                  if (match && match[1]) return parentMeetings.find((p: any) => p.id === match[1]);
                }
              } else if (type === 'tarunFeedback') {
                if (notes.includes('Tarun Sir Meeting ID:')) {
                  const match = notes.match(/Tarun Sir Meeting ID:\s*([^\s,;\]]+)/);
                  if (match && match[1]) return parentMeetings.find((p: any) => p.id === match[1]);
                }
              } else if (type === 'stakeholderFeedback') {
                if (notes.includes('Stakeholder Meeting ID:')) {
                  const match = notes.match(/Stakeholder Meeting ID:\s*([^\s,;\]]+)/);
                  if (match && match[1]) return parentMeetings.find((p: any) => p.id === match[1]);
                }
              }
              return undefined;
            };

            const filterStatuses = statusesParam ? statusesParam.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
            const filterCategories = categoriesParam ? categoriesParam.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
            const filterPrograms = programsParam ? programsParam.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
            const filterCohorts = cohortsParam ? cohortsParam.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
            const filterPocs = pocsParam ? pocsParam.split(',').map((s: string) => s.trim()).filter(Boolean) : [];

            const filtered = products.filter((item: any) => {
              if (item.id.startsWith('prod-temp-')) return false;
              if (type === 'stakeholderFeedback') {
                if (!item.id.startsWith('prod-sh-')) return false;
                const parent = getParent(item);
                if (!parent) return false;
                if (filterCategories.length > 0 && !matchesCategoryFilter(parent, filterCategories)) return false;
                if (filterPrograms.length > 0 && !matchesProgramFilter(parent, filterPrograms)) return false;
              }

              if (type === 'amaFeedback') {
                if (item.id.startsWith('prod-call-') || item.id.startsWith('prod-tarun-')) return false;
                if (item.id.startsWith('prod-ama-')) {
                  const parent = getParent(item);
                  if (!parent) return false;
                }
                const matchesAma = parentMeetings.some((ama: any) => {
                  if (filterCategories.length > 0 && !matchesCategoryFilter(ama, filterCategories)) return false;
                  if (filterPrograms.length > 0 && !matchesProgramFilter(ama, filterPrograms)) return false;
                  if (filterCohorts.length > 0) {
                    const itemCohorts = String(ama.cohort || '').split(',').map((s: string) => s.trim().toLowerCase()).filter(Boolean);
                    const itemCohortIds = String(ama.cohortId || '').split(',').map((s: string) => s.trim().toLowerCase()).filter(Boolean);
                    const mCoh = filterCohorts.some((fc: string) => {
                      const fcClean = fc.trim().toLowerCase();
                      if (itemCohorts.includes(fcClean) || itemCohortIds.includes(fcClean)) return true;
                      const matched = configCohorts.find((c: any) => c.name?.toLowerCase() === fcClean || c.id?.toLowerCase() === fcClean);
                      if (matched && (itemCohortIds.includes(matched.id?.toLowerCase()) || itemCohorts.includes(matched.name?.toLowerCase()))) return true;
                      return false;
                    });
                    if (!mCoh) return false;
                  }
                  if (item.id.startsWith('prod-ama-')) return item.notes && item.notes.includes(`AMA Session ID: ${ama.id}`);
                  if (!ama.topic.trim() && !ama.cohort.trim()) return false;
                  const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, ' ');
                  const topicWords = clean(ama.topic).split(/\s+/).filter((w: string) => w.length > 3);
                  const cohortWords = clean(ama.cohort).split(/\s+/).filter((w: string) => w.length > 2);
                  const searchTerms = [...topicWords, ...cohortWords];
                  const productLower = (item.product || '').toLowerCase().trim();
                  const moduleLower = (item.module || '').toLowerCase().trim();
                  const notesLower = (item.notes || '').toLowerCase().trim();
                  const cohortLower = (ama.cohort || '').toLowerCase().trim();
                  const directCohortMatch = cohortLower && (
                    (productLower && (productLower.includes(cohortLower) || cohortLower.includes(productLower))) ||
                    (moduleLower && (moduleLower.includes(cohortLower) || cohortLower.includes(moduleLower))) ||
                    (notesLower && notesLower.includes(cohortLower))
                  );
                  const text = clean((item.feature || '') + ' ' + (item.description || '') + ' ' + (item.notes || '') + ' ' + (item.product || '') + ' ' + (item.module || ''));
                  const matchesKeyword = searchTerms.some((word: string) => text.includes(word));
                  return directCohortMatch || matchesKeyword;
                });
                if (!matchesAma) return false;
              } else if (type === 'adminFeedback') {
                if (item.id.startsWith('prod-ama-') || item.id.startsWith('prod-tarun-')) return false;
                const parent = getParent(item);
                if (item.id.startsWith('prod-call-') && !parent) return false;
                if (filterCategories.length > 0 && (!parent || !matchesCategoryFilter(parent, filterCategories))) return false;
                if (filterPrograms.length > 0) {
                  if (!matchesProgramFilter(parent, filterPrograms)) return false;
                }
                if (!item.notes?.includes('Admin Call ID:') && !item.id.startsWith('prod-call-')) return false;
              } else if (type === 'tarunFeedback') {
                if (item.id.startsWith('prod-ama-') || item.id.startsWith('prod-call-')) return false;
                const parent = getParent(item);
                if (item.id.startsWith('prod-tarun-') && !parent) return false;
                if (filterCategories.length > 0 && (!parent || !matchesCategoryFilter(parent, filterCategories))) return false;
                if (filterPrograms.length > 0) {
                  if (!matchesProgramFilter(parent, filterPrograms)) return false;
                }
                if (!item.notes?.includes('Tarun Sir Meeting ID:') && !item.id.startsWith('prod-tarun-')) return false;
              }

              if (superPriority && !item.raisedByTarunSir) return false;
              if (filterStatuses.length > 0 && !filterStatuses.includes(item.status)) return false;
              if (filterPocs.length > 0 && !filterPocs.includes(item.poc)) return false;

              if (search) {
                const parent = getParent(item);
                const matchesSearch =
                  (item.feature || '').toLowerCase().includes(search) ||
                  (item.poc || '').toLowerCase().includes(search) ||
                  (item.notes || '').toLowerCase().includes(search) ||
                  (item.product || '').toLowerCase().includes(search) ||
                  (item.module || '').toLowerCase().includes(search) ||
                  resolveCategoryName(parent).toLowerCase().includes(search) ||
                  resolveProgramName(parent).toLowerCase().includes(search);
                if (!matchesSearch) return false;
              }

              return true;
            });

            const sorted = [...filtered];
            sorted.sort((a: any, b: any) => {
              const aComp = !!(a.finalReleaseCompleted || a.finalReleaseCancelled);
              const bComp = !!(b.finalReleaseCompleted || b.finalReleaseCancelled);
              if (aComp !== bComp) return aComp ? 1 : -1;

              if (sortField) {
                let valA: any = '';
                let valB: any = '';
                const parentA = getParent(a);
                const parentB = getParent(b);

                if (['amaDate', 'callDate', 'meetingDate'].includes(sortField)) {
                  valA = parentA?.date || '';
                  valB = parentB?.date || '';
                } else if (['amaProgram', 'program'].includes(sortField)) {
                  valA = parentA?.program || '';
                  valB = parentB?.program || '';
                } else if (['amaCohort'].includes(sortField)) {
                  valA = parentA?.cohort || '';
                  valB = parentB?.cohort || '';
                } else if (['amaSpeaker'].includes(sortField)) {
                  valA = parentA?.speaker || '';
                  valB = parentB?.speaker || '';
                } else if (['callPoc', 'meetingPoc'].includes(sortField)) {
                  valA = parentA?.adminPoc || '';
                  valB = parentB?.adminPoc || '';
                } else if (['callTopic', 'meetingTopic'].includes(sortField)) {
                  valA = parentA?.cohortTopic || '';
                  valB = parentB?.cohortTopic || '';
                } else {
                  valA = a[sortField] || '';
                  valB = b[sortField] || '';
                }

                const strA = String(valA).toLowerCase();
                const strB = String(valB).toLowerCase();
                return sortAsc ? strA.localeCompare(strB) : strB.localeCompare(strA);
              }
              return 0;
            });

            const totalItems = sorted.length;
            const totalPages = Math.ceil(totalItems / limit) || 1;
            const activePage = Math.min(page, totalPages);
            const startIndex = (activePage - 1) * limit;
            const paginatedData = sorted.slice(startIndex, startIndex + limit);
            const completedItems = sorted.filter((item: any) => !!(item.finalReleaseCompleted || item.finalReleaseCancelled)).length;

            console.log(`[API LOG] feedback: type=${type}, matched=${totalItems}, returned=${paginatedData.length}, activePage=${activePage}`);

            return res.status(200).json({
              success: true,
              data: paginatedData,
              totalItems,
              totalPages,
              page: activePage,
              completedItems
            });
          }

          // 1. Fetch the raw items for this model
          let itemsRaw: any[] = [];
          if (type === 'amaSessions') {
            itemsRaw = await modelsMap['amaSessions'].find(NOT_DELETED_FILTER).lean();
          } else if (type === 'adminCalls') {
            itemsRaw = await modelsMap['adminCalls'].find(NOT_DELETED_FILTER).lean();
          } else if (type === 'tarunSirMeetings') {
            itemsRaw = await modelsMap['tarunSirMeetings'].find(NOT_DELETED_FILTER).lean();
          } else if (type === 'stakeholderMeetings') {
            itemsRaw = await modelsMap['stakeholderMeetings'].find(tabId ? { ...NOT_DELETED_FILTER, tabId } : NOT_DELETED_FILTER).lean();
          }
          const items = itemsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));

          // 2. Fetch all products (to check related items for POC / Super Priority filters)
          const productsRaw = await modelsMap['products'].find(NOT_DELETED_FILTER, 'id notes poc raisedByTarunSir').lean();
          const products = productsRaw.map((item: any) => ({ ...item, id: item.id || String(item._id) }));

          // Helper to get related features
          const getRelatedFeatures = (meetingId: string) => {
            const notesSubstring = type === 'amaSessions'
              ? `AMA Session ID: ${meetingId}`
              : type === 'adminCalls'
                ? `Admin Call ID: ${meetingId}`
                : type === 'stakeholderMeetings'
                  ? `Stakeholder Meeting ID: ${meetingId}`
                  : `Tarun Sir Meeting ID: ${meetingId}`;

            const matchesId = products.filter((item: any) =>
              !item.id.startsWith('prod-temp-') &&
              item.notes &&
              item.notes.includes(notesSubstring)
            );

            if (superPriority) {
              return matchesId.filter((feat: any) => feat.raisedByTarunSir);
            }
            return matchesId;
          };

          // 3. Filter items
          const filterStatuses = statusesParam ? statusesParam.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
          const filterCategories = categoriesParam ? categoriesParam.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
          const filterPrograms = programsParam ? programsParam.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
          const filterCohorts = cohortsParam ? cohortsParam.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
          const filterPocs = pocsParam ? pocsParam.split(',').map((s: string) => s.trim()).filter(Boolean) : [];

          const filtered = items.filter((item: any) => {
            const resolvedCategoryName = resolveCategoryName(item);
            const resolvedProgramName = resolveProgramName(item);
            // Search query
            let matchesSearch = false;
            if (type === 'amaSessions') {
              matchesSearch =
                (item.topic || '').toLowerCase().includes(search) ||
                (item.speaker || '').toLowerCase().includes(search) ||
                (item.cohort || '').toLowerCase().includes(search) ||
                resolvedCategoryName.toLowerCase().includes(search) ||
                resolvedProgramName.toLowerCase().includes(search);
            } else {
              matchesSearch =
                (item.cohortTopic || '').toLowerCase().includes(search) ||
                (item.adminPoc || '').toLowerCase().includes(search) ||
                (item.discussion || '').toLowerCase().includes(search) ||
                resolvedCategoryName.toLowerCase().includes(search) ||
                resolvedProgramName.toLowerCase().includes(search);
            }

            if (!matchesSearch) return false;

            // Status filter
            if (filterStatuses.length > 0 && !filterStatuses.includes(item.status)) return false;

            // Category filter (legacy rows resolve through their configured program name)
            if (!matchesCategoryFilter(item, filterCategories)) return false;

            // Program filter accepts configured IDs and legacy names
            if (!matchesProgramFilter(item, filterPrograms)) return false;

            // Cohort filter
            if (filterCohorts.length > 0) {
              const itemCohorts = String(item.cohort || '').split(',').map((s: string) => s.trim().toLowerCase()).filter(Boolean);
              const itemCohortIds = String(item.cohortId || '').split(',').map((s: string) => s.trim().toLowerCase()).filter(Boolean);
              const matchesCohort = filterCohorts.some((fc: string) => {
                const fcClean = fc.trim().toLowerCase();
                if (itemCohorts.includes(fcClean) || itemCohortIds.includes(fcClean) || String(item.cohort || '').toLowerCase().includes(fcClean)) return true;
                const matched = configCohorts.find((c: any) => c.name?.toLowerCase() === fcClean || c.id?.toLowerCase() === fcClean);
                if (matched && (itemCohortIds.includes(matched.id?.toLowerCase()) || itemCohorts.includes(matched.name?.toLowerCase()))) return true;
                return false;
              });
              if (!matchesCohort) return false;
            }

            // POC filter
            const related = getRelatedFeatures(item.id);
            if (filterPocs.length > 0) {
              const hasMatchingPoc = related.some((feat: any) => filterPocs.includes(feat.poc));
              if (!hasMatchingPoc) return false;
            }

            // Super Priority filter
            if (superPriority) {
              if (related.length === 0) return false;
            }

            return true;
          });

          // 4. Sort items
          const sorted = [...filtered];
          sorted.sort((a, b) => {
            // 1. Pinned status takes absolute priority
            const aPinned = !!a.pinned;
            const bPinned = !!b.pinned;
            if (aPinned !== bPinned) return aPinned ? -1 : 1;

            // 2. Completed status
            const aComp = a.status === 'Completed';
            const bComp = b.status === 'Completed';
            if (aComp !== bComp) return aComp ? 1 : -1;

            if (sortField) {
              const valA = (sortField === 'categoryId' || sortField === 'category')
                ? resolveCategoryName(a)
                : (sortField === 'programId' || sortField === 'program')
                  ? resolveProgramName(a)
                  : a[sortField] || '';
              const valB = (sortField === 'categoryId' || sortField === 'category')
                ? resolveCategoryName(b)
                : (sortField === 'programId' || sortField === 'program')
                  ? resolveProgramName(b)
                  : b[sortField] || '';
              const strA = String(valA).toLowerCase();
              const strB = String(valB).toLowerCase();
              return sortAsc ? strA.localeCompare(strB) : strB.localeCompare(strA);
            }

            const dateA = a.date || '';
            const dateB = b.date || '';
            return dateB.localeCompare(dateA);
          });

          // 5. Slice / Paginate
          const totalItems = sorted.length;
          const totalPages = Math.ceil(totalItems / limit) || 1;
          const activePage = Math.min(page, totalPages);
          const startIndex = totalItems === 0 ? 0 : (activePage - 1) * limit;
          const paginated = sorted.slice(startIndex, startIndex + limit);

          console.log(`[API LOG] meetings/calls: type=${type}, matched=${totalItems}, returned=${paginated.length}, activePage=${activePage}`);

          return res.status(200).json({
            success: true,
            data: paginated,
            totalItems,
            totalPages
          });
        }

        if (action === 'single-task') {
          const rawId = url.searchParams.get('id');
          if (!rawId) {
            return res.status(400).json({ success: false, error: 'id parameter is required' });
          }
          const id = resolveLegacyTaskId(rawId);
          let query: any = { id };
          if (id.startsWith('prod-db-')) {
            query = { _id: id.replace('prod-db-', '') };
          }
          const item: any = await modelsMap['products'].findOne(query).lean();
          if (item) {
            const hasLink = item.taskLink && item.taskLink.trim() !== '';
            const mappedItem = {
              ...item,
              id: item.id || `prod-db-${item._id}`,
              clickupStatus: hasLink ? (item.clickupStatus || '') : '',
              clickupAssignee: hasLink ? (item.clickupAssignee || '') : '',
              clickupSubtasksCount: hasLink ? (item.clickupSubtasksCount || 0) : 0
            };
            return res.status(200).json({ success: true, data: mappedItem });
          }
          return res.status(404).json({ success: false, error: 'Task not found' });
        }

        if (action === 'get-public-doc') {
          const rawId = url.searchParams.get('id');
          if (!rawId) {
            return res.status(400).json({ success: false, error: 'id parameter is required' });
          }
          const id = resolveLegacyTaskId(rawId);
          let query: any = { id };
          if (id.startsWith('prod-db-')) {
            query = { _id: id.replace('prod-db-', '') };
          }

          let docId = id;
          let feature = '';
          let description = '';
          let poc = '';
          let sourceTable = 'products';
          let found = false;

          // 1. Check products (Priority Requests / Main Product Backlog)
          const productItem: any = await modelsMap['products'].findOne(query).lean();
          if (productItem) {
            docId = productItem.id || `prod-db-${productItem._id}`;
            feature = productItem.feature || '';
            description = productItem.description || '';
            poc = productItem.poc || '';
            sourceTable = 'products';
            found = true;
          } else {
            // 2. Check dailyIssues (Requested Features / Bugs / Daily Needs)
            const issueItem: any = await modelsMap['dailyIssues'].findOne({ id }).lean();
            if (issueItem) {
              docId = issueItem.id;
              feature = issueItem.module || issueItem.feature || issueItem.issues || `Task #${issueItem.id}`;
              description = issueItem.issues || issueItem.description || issueItem.notes || '';
              poc = issueItem.poc || '';
              sourceTable = 'dailyIssues';
              found = true;
            } else {
              // 3. Check projects (Student Projects)
              const projectItem: any = await modelsMap['projects'].findOne({ id }).lean();
              if (projectItem) {
                docId = projectItem.id;
                feature = projectItem.title || projectItem.feature || `Project #${projectItem.id}`;
                description = projectItem.description || projectItem.thingsWeBuild || '';
                poc = projectItem.poc || '';
                sourceTable = 'projects';
                found = true;
              } else {
                // 4. Check contentItems (Content Pipeline)
                const contentItem: any = await modelsMap['contentItems'].findOne({ id }).lean();
                if (contentItem) {
                  docId = contentItem.id;
                  feature = contentItem.module || contentItem.subject || `Content #${contentItem.id}`;
                  description = contentItem.description || '';
                  poc = contentItem.poc || '';
                  sourceTable = 'contentItems';
                  found = true;
                }
              }
            }
          }

          if (found) {
            const uniqueViewCount = await PublicDocViewModel.countDocuments({ docId });
            return res.status(200).json({
              success: true,
              data: {
                id: docId,
                feature,
                description,
                poc,
                sourceTable,
                uniqueViewCount
              }
            });
          }
          return res.status(404).json({ success: false, error: 'Document not found' });
        }

        if (action === 'get-change-history') {
          const itemId = url.searchParams.get('itemId');
          if (!itemId) {
            return res.status(400).json({ success: false, error: 'itemId parameter is required' });
          }
          const ChangeHistory = modelsMap['changeHistories'];
          if (!ChangeHistory) {
            return res.status(500).json({ success: false, error: 'Change history model not registered' });
          }
          const logs = await ChangeHistory.find({ itemId }).sort({ createdAt: -1 }).lean();
          return res.status(200).json({ success: true, data: logs });
        }

        if (action === 'global-search') {
          const queryStr = (url.searchParams.get('q') || '').trim();
          if (!queryStr || queryStr.length < 2) {
            return res.status(200).json({ success: true, data: [] });
          }

          const escapedQuery = queryStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const regex = new RegExp(escapedQuery, 'i');

          const [
            products,
            plans,
            projects,
            amaSessions,
            studentMeetings,
            adminCalls,
            tarunSirMeetings,
            stakeholderMeetings,
            contentItems,
            dailyIssues
          ] = await Promise.all([
            modelsMap['products'].find({
              $or: [
                { feature: regex },
                { description: regex },
                { poc: regex },
                { product: regex },
                { notes: regex },
                { taskLink: regex }
              ]
            }).limit(10).lean(),

            modelsMap['plans'].find({
              $or: [
                { task: regex },
                { month: regex },
                { category: regex },
                { link: regex }
              ]
            }).limit(10).lean(),

            modelsMap['projects'].find({
              $or: [
                { title: regex },
                { poc: regex },
                { product: regex },
                { description: regex },
                { thingsWeBuild: regex },
                { taskLink: regex }
              ]
            }).limit(10).lean(),

            modelsMap['amaSessions'].find({
              $or: [
                { topic: regex },
                { speaker: regex },
                { cohort: regex },
                { link: regex }
              ]
            }).limit(10).lean(),

            modelsMap['studentMeetings'].find({
              $or: [
                { cohort: regex },
                { summary: regex },
                { notes: regex },
                { taskLink: regex }
              ]
            }).limit(10).lean(),

            modelsMap['adminCalls'].find({
              $or: [
                { cohortTopic: regex },
                { adminPoc: regex },
                { discussion: regex },
                { taskLink: regex }
              ]
            }).limit(10).lean(),

            modelsMap['tarunSirMeetings'].find({
              $or: [
                { cohortTopic: regex },
                { adminPoc: regex },
                { discussion: regex },
                { taskLink: regex }
              ]
            }).limit(10).lean(),

            modelsMap['contentItems'].find({
              $or: [
                { module: regex },
                { subject: regex },
                { type: regex },
                { poc: regex },
                { draftLink: regex }
              ]
            }).limit(10).lean(),

            modelsMap['dailyIssues'].find({
              $or: [
                { module: regex },
                { issues: regex },
                { contact: regex },
                { poc: regex },
                { taskLink: regex }
              ]
            }).limit(10).lean(),

            modelsMap['stakeholderMeetings'].find({
              ...NOT_DELETED_FILTER,
              $or: [
                { cohortTopic: regex },
                { adminPoc: regex },
                { discussion: regex },
                { actions: regex }
              ]
            }).limit(10).lean()
          ]);

          const resultsList: any[] = [];

          // 1. Priority Requests
          products.forEach((item: any) => {
            const itemId = item.id || `prod-db-${item._id}`;
            if (itemId.startsWith('prod-temp-')) return;
            resultsList.push({
              id: `product-${itemId}`,
              title: item.feature,
              subtitle: `${item.product || 'No Product'} • POC: ${item.poc || 'Unassigned'} • Status: ${item.status || 'Draft'}`,
              category: 'Priority Requests',
              tab: 'product',
              rawItem: { ...item, id: itemId }
            });
          });

          // 2. Sprint Planning
          plans.forEach((item: any) => {
            const itemId = item.id || String(item._id);
            resultsList.push({
              id: `plan-${itemId}`,
              title: item.task,
              subtitle: `Month: ${item.month} • Category: ${item.category} • Status: ${item.status || 'Open'}`,
              category: 'Sprint Planning',
              tab: 'plan',
              rawItem: { ...item, id: itemId }
            });
          });

          // 3. Student Projects
          projects.forEach((item: any) => {
            const itemId = item.id || String(item._id);
            resultsList.push({
              id: `project-${itemId}`,
              title: item.title,
              subtitle: `${item.product || 'No Product'} • POC: ${item.poc || 'Unassigned'} • Status: ${item.status || 'Active'}`,
              category: 'Student Projects',
              tab: 'projects',
              rawItem: { ...item, id: itemId }
            });
          });

          // 5. AMA Sessions
          amaSessions.forEach((item: any) => {
            const itemId = item.id || String(item._id);
            resultsList.push({
              id: `ama-${itemId}`,
              title: item.topic,
              subtitle: `Date: ${item.date} • Speaker: ${item.speaker} • Cohort: ${item.cohort}`,
              category: 'AMA Sessions',
              tab: 'meetings',
              rawItem: { ...item, id: itemId }
            });
          });

          // Load stakeholder labels for search results
          const stakeholderSettingSearch = await GlobalSettingsModel.findOne({ key: 'stakeholderTabs' }).lean();
          const { labelMap: stakeholderLabelsSearch } = getStakeholderTabsFromSettings(stakeholderSettingSearch);

          // 5b. Student Meetings
          studentMeetings.forEach((item: any) => {
            const itemId = item.id || String(item._id);
            resultsList.push({
              id: `meeting-${itemId}`,
              title: `Meeting: ${item.cohort}`,
              subtitle: `Date: ${item.date} • Summary: ${item.summary ? item.summary.substring(0, 60) : ''}`,
              category: stakeholderLabelsSearch['meetings'] || 'Stakeholder 3',
              tab: 'meetings',
              rawItem: { ...item, id: itemId }
            });
          });

          // 6. Admin Calls
          adminCalls.forEach((item: any) => {
            const itemId = item.id || String(item._id);
            resultsList.push({
              id: `admin-${itemId}`,
              title: item.cohortTopic,
              subtitle: `Date: ${item.date} • POC: ${item.adminPoc} • Actions: ${item.actions ? item.actions.substring(0, 60) : ''}`,
              category: stakeholderLabelsSearch['admin'] || 'Stakeholder 2',
              tab: 'admin',
              rawItem: { ...item, id: itemId }
            });
          });

          // 7. Tarun Sir Meetings
          tarunSirMeetings.forEach((item: any) => {
            const itemId = item.id || String(item._id);
            resultsList.push({
              id: `tarun-${itemId}`,
              title: `${stakeholderLabelsSearch['tarun-meetings'] || 'Stakeholder 1'}: ${item.cohortTopic}`,
              subtitle: `Date: ${item.date} • POC: ${item.adminPoc} • Actions: ${item.actions ? item.actions.substring(0, 60) : ''}`,
              category: stakeholderLabelsSearch['tarun-meetings'] || 'Stakeholder 1',
              tab: 'tarun-meetings',
              rawItem: { ...item, id: itemId }
            });
          });

          // 7b. Custom Stakeholder Meetings
          (stakeholderMeetings || []).forEach((item: any) => {
            const itemId = item.id || String(item._id);
            const shLabel = stakeholderLabelsSearch[item.tabId] || 'Stakeholder Meetings';
            resultsList.push({
              id: `sh-${itemId}`,
              title: `${shLabel}: ${item.cohortTopic}`,
              subtitle: `Date: ${item.date} • POC: ${item.adminPoc || 'Unassigned'} • Actions: ${item.actions ? item.actions.substring(0, 60) : ''}`,
              category: shLabel,
              tab: item.tabId || 'tarun-meetings',
              rawItem: { ...item, id: itemId }
            });
          });

          // 8. Content Pipeline
          contentItems.forEach((item: any) => {
            const itemId = item.id || String(item._id);
            resultsList.push({
              id: `content-${itemId}`,
              title: item.module,
              subtitle: `Subject: ${item.subject} • Type: ${item.type} • POC: ${item.poc || 'Unassigned'}`,
              category: 'Content Pipeline',
              tab: 'content',
              rawItem: { ...item, id: itemId }
            });
          });

          // 9. Daily Issues Log
          dailyIssues.forEach((item: any) => {
            const itemId = item.id || String(item._id);
            resultsList.push({
              id: `issue-${itemId}`,
              title: item.module || `Issue #${itemId}`,
              subtitle: `Product: ${item.product || 'No Product'} • Issue: ${item.issues ? item.issues.substring(0, 60) : ''}`,
              category: 'Daily Needs',
              tab: 'issues',
              rawItem: { ...item, id: itemId }
            });
          });

          return res.status(200).json({ success: true, data: resultsList });
        }

        if (action === 'tab-data') {
          const type = url.searchParams.get('type');
          if (!type || !modelsMap[type]) {
            return res.status(400).json({ success: false, error: `Invalid entity type: ${type}` });
          }
          const rawItems = await modelsMap[type].find({}).lean();

          if (type === 'campaigns') {
            const featureIds = Array.from(new Set(rawItems.flatMap((campaign: any) =>
              (campaign.features || []).map((feature: any) => feature.id).filter(Boolean)
            )));
            const products = featureIds.length
              ? await ProductItemModel.find({ id: { $in: featureIds } })
                .select('id feature product status clickupStatus finalRelease supportDocsRequired supportDocLink supportDocs')
                .lean()
              : [];
            const productsById = new Map(products.map((product: any) => [product.id, product]));
            const campaigns = rawItems.map((campaign: any) => {
              const reserveUniqueId = (baseId: string, usedIds: Set<string>) => {
                let candidate = baseId;
                let suffix = 2;
                while (usedIds.has(candidate)) {
                  candidate = `${baseId}-${suffix}`;
                  suffix += 1;
                }
                usedIds.add(candidate);
                return candidate;
              };

              const usedActivityIds = new Set<string>();
              const activities: any[] = [];
              (campaign.activities || []).forEach((activity: any, activityIndex: number) => {
                const hasPersistedId = activity.id !== undefined && activity.id !== null && String(activity.id).trim() !== '';
                const baseActivityId = String(activity.id || `${campaign.id}-activity-${activityIndex}`);
                const existingActivityIndex = hasPersistedId
                  ? activities.findIndex(existing => existing.id === baseActivityId)
                  : -1;
                const activityId = existingActivityIndex >= 0
                  ? baseActivityId
                  : reserveUniqueId(baseActivityId, usedActivityIds);

                const combinedOccurrences = existingActivityIndex >= 0
                  ? [...(activities[existingActivityIndex].occurrences || []), ...(activity.occurrences || [])]
                  : (activity.occurrences || []);
                const occurrencesByTime = new Map<string, any>();
                combinedOccurrences.forEach((occurrence: any, occurrenceIndex: number) => {
                  const rawDate = String(occurrence.scheduledAt || '');
                  const dateMatch = rawDate.match(/^(\d{4}-\d{2}-\d{2})/);
                  const parsedDate = dateMatch ? dateMatch[1] : (() => {
                    const parsed = new Date(rawDate);
                    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
                  })();
                  const timeKey = parsedDate ? `date:${parsedDate}` : `raw:${rawDate}:${occurrenceIndex}`;
                  const normalizedOccurrence = parsedDate ? { ...occurrence, scheduledAt: parsedDate } : occurrence;
                  const existing = occurrencesByTime.get(timeKey);
                  if (!existing || (existing.status === 'Upcoming' && normalizedOccurrence.status !== 'Upcoming')) {
                    occurrencesByTime.set(timeKey, normalizedOccurrence);
                  }
                });

                const usedOccurrenceIds = new Set<string>();
                const occurrences = Array.from(occurrencesByTime.values()).map((occurrence: any, occurrenceIndex: number) => {
                  const baseOccurrenceId = String(occurrence.id || `${activityId}-occurrence-${occurrenceIndex}`);
                  const occurrenceId = reserveUniqueId(baseOccurrenceId, usedOccurrenceIds);
                  return { ...occurrence, id: occurrenceId };
                });
                const normalizedActivity = { ...activity, id: activityId, occurrences };
                if (existingActivityIndex >= 0) activities[existingActivityIndex] = normalizedActivity;
                else activities.push(normalizedActivity);
              });

              const seenFeatureIds = new Set<string>();
              const normalizedFeatures = (Array.isArray(campaign.features) ? campaign.features : [])
                .map((feature: any) => {
                  const featureId = String(feature?.id || '').trim();
                  if (!featureId || seenFeatureIds.has(featureId)) return null;
                  seenFeatureIds.add(featureId);
                  const product: any = productsById.get(featureId);
                  return {
                    id: featureId,
                    feature: String(product?.feature || feature?.feature || 'Unknown feature'),
                    product: String(product?.product || feature?.product || ''),
                    status: String(product?.status || product?.clickupStatus || feature?.status || ''),
                    finalRelease: String(product?.finalRelease || feature?.finalRelease || ''),
                    supportDocsRequired: Boolean(product?.supportDocsRequired ?? feature?.supportDocsRequired),
                    supportDocLink: String(product ? product.supportDocLink || '' : feature?.supportDocLink || ''),
                    supportDocs: (Array.isArray(product?.supportDocs)
                      ? product.supportDocs
                      : Array.isArray(feature?.supportDocs) ? feature.supportDocs : [])
                      .map((doc: any, index: number) => ({
                        id: String(doc?.id || `${featureId}-doc-${index}`),
                        name: String(doc?.name || 'Support Document'),
                        link: String(doc?.link || '')
                      }))
                      .filter((doc: any) => doc.link)
                  };
                })
                .filter(Boolean);
              const campaignName = String(campaign.name || '').trim()
                || (normalizedFeatures[0] as any)?.feature
                || 'Untitled Campaign';

              return {
                ...campaign,
                name: campaignName,
                activities,
                features: normalizedFeatures
              };
            });
            return res.status(200).json({ success: true, data: campaigns });
          }

          const items = rawItems.map((item: any) => {
            const hasLink = type === 'plans'
              ? (item.link && item.link.trim() !== '')
              : type === 'contentItems'
                ? (item.draftLink && item.draftLink.trim() !== '')
                : (item.taskLink && item.taskLink.trim() !== '');
            if (!hasLink) {
              return {
                ...item,
                clickupStatus: '',
                clickupAssignee: '',
                clickupSubtasksCount: 0
              };
            }
            return item;
          });
          return res.status(200).json({ success: true, data: items });
        }

        if (action === 'comments') {
          const itemId = url.searchParams.get('itemId');
          if (!itemId) {
            return res.status(400).json({ success: false, error: 'itemId parameter is required' });
          }
          const commentsList = await CommentModel.find({ itemId }).lean();
          return res.status(200).json({ success: true, data: commentsList });
        }

        if (action === 'get-feedback-analysis') {
          try {
            await connectToDatabase();
            const itemId = url.searchParams.get('itemId') || req.query?.itemId || req.body?.itemId;
            const category = url.searchParams.get('category') || req.query?.category || req.body?.category;

            if (!itemId || !category) {
              return res.status(400).json({ success: false, error: 'itemId and category are required' });
            }

            const FeedbackAnalysis = modelsMap['feedbackAnalyses'];
            const analysis = await FeedbackAnalysis.findOne({ itemId, category }).lean();
            return res.status(200).json({ success: true, analysis });
          } catch (err: any) {
            console.error('Get feedback analysis error:', err);
            return res.status(500).json({ success: false, error: err.message || 'An error occurred fetching feedback analysis' });
          }
        }

        if (action === 'clickup-teams') {
          if (!isAuthenticated) {
            return res.status(401).json({ success: false, error: 'Unauthorized.' });
          }
          const GlobalSettings = modelsMap['settings'];
          const clickupSetting = await GlobalSettings.findOne({ key: 'clickupApiKey' }).lean();
          const apiKey = clickupSetting?.value || '';
          if (!apiKey || !apiKey.trim()) {
            return res.status(400).json({ success: false, error: 'ClickUp API Key is not configured.' });
          }

          const response = await fetch('https://api.clickup.com/api/v2/team', {
            headers: {
              'Authorization': apiKey.trim()
            }
          });
          if (!response.ok) {
            const errText = await response.text();
            return res.status(response.status).json({ success: false, error: `ClickUp API Error: ${errText}` });
          }
          const data = await response.json();
          return res.status(200).json({ success: true, teams: data.teams || [] });
        }

        if (action === 'clickup-spaces') {
          if (!isAuthenticated) {
            return res.status(401).json({ success: false, error: 'Unauthorized.' });
          }
          const teamId = url.searchParams.get('teamId');
          if (!teamId) {
            return res.status(400).json({ success: false, error: 'teamId is required' });
          }

          const GlobalSettings = modelsMap['settings'];
          const clickupSetting = await GlobalSettings.findOne({ key: 'clickupApiKey' }).lean();
          const apiKey = clickupSetting?.value || '';
          if (!apiKey || !apiKey.trim()) {
            return res.status(400).json({ success: false, error: 'ClickUp API Key is not configured.' });
          }

          const response = await fetch(`https://api.clickup.com/api/v2/team/${teamId}/space`, {
            headers: {
              'Authorization': apiKey.trim()
            }
          });
          if (!response.ok) {
            const errText = await response.text();
            return res.status(response.status).json({ success: false, error: `ClickUp API Error: ${errText}` });
          }
          const data = await response.json();
          return res.status(200).json({ success: true, spaces: data.spaces || [] });
        }

        if (action === 'clickup-space-content') {
          if (!isAuthenticated) {
            return res.status(401).json({ success: false, error: 'Unauthorized.' });
          }
          const spaceId = url.searchParams.get('spaceId');
          if (!spaceId) {
            return res.status(400).json({ success: false, error: 'spaceId is required' });
          }

          const GlobalSettings = modelsMap['settings'];
          const clickupSetting = await GlobalSettings.findOne({ key: 'clickupApiKey' }).lean();
          const apiKey = clickupSetting?.value || '';
          if (!apiKey || !apiKey.trim()) {
            return res.status(400).json({ success: false, error: 'ClickUp API Key is not configured.' });
          }

          const [foldersRes, listsRes] = await Promise.all([
            fetch(`https://api.clickup.com/api/v2/space/${spaceId}/folder`, {
              headers: { 'Authorization': apiKey.trim() }
            }),
            fetch(`https://api.clickup.com/api/v2/space/${spaceId}/list`, {
              headers: { 'Authorization': apiKey.trim() }
            })
          ]);

          if (!foldersRes.ok) {
            const errText = await foldersRes.text();
            return res.status(foldersRes.status).json({ success: false, error: `Folders API Error: ${errText}` });
          }
          if (!listsRes.ok) {
            const errText = await listsRes.text();
            return res.status(listsRes.status).json({ success: false, error: `Lists API Error: ${errText}` });
          }

          const foldersData = await foldersRes.json();
          const listsData = await listsRes.json();

          return res.status(200).json({
            success: true,
            folders: foldersData.folders || [],
            folderlessLists: listsData.lists || []
          });
        }

        if (action === 'clickup-comments') {
          if (!isAuthenticated) {
            return res.status(401).json({ success: false, error: 'Unauthorized.' });
          }
          const taskId = url.searchParams.get('taskId');
          if (!taskId) {
            return res.status(400).json({ success: false, error: 'taskId parameter is required' });
          }

          const GlobalSettings = modelsMap['settings'];
          const clickupSetting = await GlobalSettings.findOne({ key: 'clickupApiKey' }).lean();
          const apiKey = clickupSetting?.value || '';
          if (!apiKey || !apiKey.trim()) {
            return res.status(400).json({ success: false, error: 'ClickUp API Key is not configured.' });
          }

          const response = await fetch(`https://api.clickup.com/api/v2/task/${taskId}/comment`, {
            headers: {
              'Authorization': apiKey.trim()
            }
          });
          if (!response.ok) {
            const errText = await response.text();
            return res.status(response.status).json({ success: false, error: `ClickUp Comments API Error: ${errText}` });
          }
          const data = await response.json();
          return res.status(200).json({ success: true, comments: data.comments || [] });
        }

        return res.status(400).json({ success: false, error: `Unknown action: ${action}` });
      }

      const keys = Object.keys(modelsMap);

      if (isPublicCalendar) {
        // Return only the configured calendar sources
        const rawSettings = await modelsMap['settings'].find({}).lean();
        const calSourcesSetting = rawSettings.find((s: any) => s.key === 'sharableCalendarSources');
        const allowedSources = calSourcesSetting ? calSourcesSetting.value.split(',') : [];

        for (const key of keys) {
          if (key === 'settings') {
            results[key] = rawSettings.map((s: any) => {
              if (s.key === 'clickupApiKey') {
                return { ...s, value: '' }; // Redact ClickUp API key
              }
              return s;
            });
          } else if (key === 'statuses' || key === 'productGroups' || key === 'organizations' || key === 'categories' || key === 'programs' || key === 'cohorts' || key === 'comments') {
            results[key] = await modelsMap[key].find({}).lean();
          } else if (key === 'speakers') {
            // Return speakers (without passwords) so the frontend can restore guest sessions on refresh
            const rawSpeakers = await modelsMap[key].find({}).lean();
            results[key] = rawSpeakers.map((s: any) => {
              const copy = { ...s };
              delete copy.password;
              return copy;
            });
          } else {
            // Map models to sources
            if (key === 'products') {
              const queryParts = [];
              if (allowedSources.includes('product')) {
                results[key] = await modelsMap[key].find({}).lean();
              } else {
                if (allowedSources.includes('meetings')) {
                  queryParts.push({ notes: { $regex: 'AMA Session ID:', $options: 'i' } });
                }
                if (allowedSources.includes('admin')) {
                  queryParts.push({ notes: { $regex: 'Admin Call ID:', $options: 'i' } });
                }
                if (allowedSources.includes('tarun-meetings')) {
                  queryParts.push({ notes: { $regex: 'Tarun Sir Meeting ID:', $options: 'i' } });
                }

                if (queryParts.length > 0) {
                  results[key] = await modelsMap[key].find({ $or: queryParts }).lean();
                } else {
                  results[key] = [];
                }
              }
            } else {
              let isAllowed = false;
              if (key === 'projects' && allowedSources.includes('projects')) isAllowed = true;
              if (key === 'amaSessions' && allowedSources.includes('meetings')) isAllowed = true;
              if (key === 'studentMeetings' && allowedSources.includes('meetings')) isAllowed = true;
              if (key === 'adminCalls' && allowedSources.includes('admin')) isAllowed = true;
              if (key === 'tarunSirMeetings' && allowedSources.includes('tarun-meetings')) isAllowed = true;
              if (key === 'contentItems' && allowedSources.includes('content')) isAllowed = true;
              if (key === 'dailyIssues' && allowedSources.includes('issues')) isAllowed = true;

              if (isAllowed) {
                results[key] = await modelsMap[key].find({}).lean();
              } else {
                results[key] = [];
              }
            }
          }
        }
      } else if (isAuthenticated) {
        // Return everything for authenticated users, but strip passwords and mask ClickUp keys
        for (const key of keys) {
          if (key === 'speakers') {
            const rawSpeakers = await modelsMap[key].find(wsScope({})).lean();
            results[key] = rawSpeakers.map((s: any) => {
              const copy = { ...s };
              delete copy.password;
              return copy;
            });
          } else if (key === 'settings') {
            const rawSettings = await modelsMap[key].find(wsScope({})).lean();
            results[key] = rawSettings.map((s: any) => {
              if (s.key === 'clickupApiKey') {
                return { ...s, value: s.value ? '••••••••' : '' }; // Mask ClickUp API key
              }
              return s;
            });
          } else {
            results[key] = await modelsMap[key].find(wsScope({})).lean();
          }
        }
      } else if (isFeedback) {
        // Return only what is needed for public feedback form
        for (const key of keys) {
          if (key === 'formConfigs' || key === 'feedbackSubmissions') {
            results[key] = await modelsMap[key].find(wsScope({})).lean();
          } else if (key === 'settings') {
            const rawSettings = await modelsMap[key].find(wsScope({})).lean();
            results[key] = rawSettings.map((s: any) => {
              if (s.key === 'clickupApiKey') {
                return { ...s, value: '' }; // Redact ClickUp API key
              }
              return s;
            });
          } else if (feedbackId && ['adminCalls', 'studentMeetings', 'amaSessions', 'projects'].includes(key)) {
            // Find only the specific item being reviewed
            results[key] = await modelsMap[key].find(wsScope({ id: feedbackId })).lean();
          } else {
            results[key] = [];
          }
        }
      } else {
        // Unauthenticated login page request: only return settings (redacted)
        for (const key of keys) {
          if (key === 'settings') {
            const rawSettings = await modelsMap[key].find(wsScope({})).lean();
            results[key] = rawSettings.map((s: any) => {
              if (s.key === 'clickupApiKey') {
                return { ...s, value: '' }; // Redact ClickUp API key
              }
              return s;
            });
          } else {
            results[key] = [];
          }
        }
      }

      return res.status(200).json({
        success: true,
        data: results
      });
    } catch (err: any) {
      console.error('GET error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  if (method === 'POST') {
    const { action: bodyAction, type, id, data } = req.body || {};
    const action = bodyAction || url.searchParams.get('action');

    if (action === 'record-public-doc-view') {
      try {
        const { id: rawDocumentId, viewerToken } = data || {};
        if (!rawDocumentId || typeof rawDocumentId !== 'string') {
          return res.status(400).json({ success: false, error: 'Document ID is required.' });
        }
        const documentId = resolveLegacyTaskId(rawDocumentId);
        if (!viewerToken || typeof viewerToken !== 'string' || !/^[A-Za-z0-9_-]{20,200}$/.test(viewerToken)) {
          return res.status(400).json({ success: false, error: 'A valid viewer token is required.' });
        }

        let productQuery: any = { id: documentId };
        if (documentId.startsWith('prod-db-')) {
          productQuery = { _id: documentId.replace('prod-db-', '') };
        }
        let docRecord: any = await ProductItemModel.findOne(productQuery).select('id').lean();
        if (!docRecord) {
          docRecord = await DailyIssueModel.findOne({ id: documentId }).select('id').lean()
            || await StudentProjectModel.findOne({ id: documentId }).select('id').lean()
            || await ContentItemModel.findOne({ id: documentId }).select('id').lean();
        }
        if (!docRecord) {
          return res.status(404).json({ success: false, error: 'Document not found.' });
        }

        const docId = docRecord.id || `prod-db-${docRecord._id}`;
        const viewerHash = createHash('sha256').update(`${docId}:${viewerToken}`).digest('hex');
        let counted = false;
        try {
          const result = await PublicDocViewModel.updateOne(
            { docId, viewerHash },
            { $setOnInsert: { docId, viewerHash, firstViewedAt: new Date() } },
            { upsert: true }
          );
          counted = result.upsertedCount > 0;
        } catch (viewErr: any) {
          if (viewErr?.code !== 11000) throw viewErr;
        }

        const uniqueViewCount = await PublicDocViewModel.countDocuments({ docId });
        return res.status(200).json({ success: true, counted, uniqueViewCount });
      } catch (err: any) {
        console.error('Record public document view error:', err);
        return res.status(500).json({ success: false, error: 'Unable to record document view.' });
      }
    }

    if (action === 'login') {
      try {
        const { credential } = data || {};
        if (!credential) {
          return res.status(400).json({ success: false, error: 'Google credential token is required.' });
        }

        const tokeninfoResponse = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
        if (!tokeninfoResponse.ok) {
          return res.status(401).json({ success: false, error: 'Invalid Google identity token.' });
        }

        const payload: any = await tokeninfoResponse.json();
        const email = payload.email;
        if (!email) {
          return res.status(400).json({ success: false, error: 'Google account email not found in token payload.' });
        }

        const targetEmail = String(email).toLowerCase().trim();
        const displayName = String(payload.name || targetEmail.split('@')[0]);
        const avatarUrl = String(payload.picture || '');

        let userDoc: any = await UserModel.findOne({ email: targetEmail }).lean();
        if (!userDoc) {
          userDoc = (await UserModel.create({
            id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            email: targetEmail,
            name: displayName,
            avatarUrl,
            lastActiveWorkspaceId: ''
          })).toObject();
        } else if ((avatarUrl && !userDoc.avatarUrl) || (displayName && !userDoc.name)) {
          await UserModel.updateOne(
            { id: userDoc.id },
            { $set: { avatarUrl: avatarUrl || userDoc.avatarUrl, name: displayName || userDoc.name } }
          );
        }

        const memberships: any[] = await WorkspaceMemberModel.find({
          $or: [{ userId: userDoc.id }, { email: targetEmail }]
        }).lean();

        const wsIds = Array.from(new Set(memberships.map(m => m.workspaceId)));
        const workspacesRaw: any[] = wsIds.length > 0 ? await WorkspaceModel.find({ id: { $in: wsIds } }).lean() : [];
        const workspaces = workspacesRaw.map(ws => {
          const mem = memberships.find(m => m.workspaceId === ws.id);
          return {
            id: ws.id,
            name: ws.name,
            slug: ws.slug,
            logoUrl: ws.logoUrl || '',
            ownerUserId: ws.ownerUserId,
            role: mem?.role || 'member',
            isAdmin: Boolean(mem?.isAdmin || mem?.role === 'owner' || mem?.role === 'admin'),
            allowedTabs: Array.isArray(mem?.allowedTabs) ? mem.allowedTabs : null,
            allowedClickupStatuses: Array.isArray(mem?.allowedClickupStatuses) ? mem.allowedClickupStatuses : []
          };
        });

        const pendingInvites: any[] = await WorkspaceInviteModel.find({
          email: targetEmail,
          status: 'pending'
        }).lean();

        const token = signSessionToken({ userId: userDoc.id, email: targetEmail });
        const ownedCount = await WorkspaceModel.countDocuments({ ownerUserId: userDoc.id });

        const preferredWs = workspaces.find(w => w.id === activeWorkspaceId)
          || workspaces.find(w => w.id === userDoc.lastActiveWorkspaceId)
          || workspaces[0]
          || null;

        const speakerInPreferred: any = preferredWs
          ? await modelsMap['speakers'].findOne({ workspaceId: preferredWs.id, email: { $regex: `^${targetEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }).lean()
          : null;

        void recordUserActivity(userDoc.id, {
          workspaceId: preferredWs?.id || '',
          eventType: 'login',
          detail: preferredWs ? `Signed in to ${preferredWs.name}` : 'Signed in'
        });

        return res.status(200).json({
          success: true,
          token,
          user: {
            id: speakerInPreferred?.id || userDoc.id,
            globalUserId: userDoc.id,
            name: speakerInPreferred?.name || userDoc.name,
            email: targetEmail,
            avatarUrl: userDoc.avatarUrl || avatarUrl,
            role: preferredWs?.role || 'member',
            isAdmin: preferredWs ? preferredWs.isAdmin : false,
            allowedTabs: preferredWs ? preferredWs.allowedTabs : null,
            allowedClickupStatuses: preferredWs ? preferredWs.allowedClickupStatuses : []
          },
          workspaces,
          activeWorkspace: preferredWs,
          pendingInvites,
          ownedCount,
          maxOwnedWorkspaces: MAX_OWNED_WORKSPACES_PER_USER
        });
      } catch (err: any) {
        console.error('Login action error:', err);
        return res.status(500).json({ success: false, error: err.message });
      }
    }

    if (action === 'create-workspace') {
      try {
        const authUser = await resolveAuthenticatedUser(req);
        if (!authUser) {
          return res.status(401).json({ success: false, error: 'Please sign in with Google first.' });
        }
        const name = String(data?.name || '').trim();
        const logoUrl = String(data?.logoUrl || '').trim();
        if (!name || name.length < 2) {
          return res.status(400).json({ success: false, error: 'Workspace name must be at least 2 characters.' });
        }

        const ownedCount = await WorkspaceModel.countDocuments({ ownerUserId: authUser.id });
        if (ownedCount >= MAX_OWNED_WORKSPACES_PER_USER) {
          return res.status(403).json({
            success: false,
            error: `Workspace limit reached: each account can create up to ${MAX_OWNED_WORKSPACES_PER_USER} workspaces.`
          });
        }

        let slug = toWorkspaceSlug(name);
        const existingSlug = await WorkspaceModel.findOne({ slug }).lean();
        if (existingSlug) {
          slug = `${slug}-${Date.now().toString().slice(-4)}`;
        }
        const wsId = `ws-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const wsDoc = await WorkspaceModel.create({
          id: wsId,
          name,
          slug,
          logoUrl,
          ownerUserId: authUser.id
        });
        await WorkspaceMemberModel.create({
          id: `mem-${wsId}-${authUser.id}`,
          workspaceId: wsId,
          userId: authUser.id,
          email: authUser.email,
          name: authUser.name,
          role: 'owner',
          isAdmin: true,
          allowedTabs: null,
          allowedClickupStatuses: []
        });
        await seedNewWorkspaceDefaults(wsId, name, {
          id: authUser.id,
          name: authUser.name,
          email: authUser.email
        });
        await UserModel.updateOne({ id: authUser.id }, { $set: { lastActiveWorkspaceId: wsId } });
        void recordUserActivity(authUser.id, {
          workspaceId: wsId,
          eventType: 'create-workspace',
          detail: `Created workspace "${name}"`
        });

        return res.status(201).json({
          success: true,
          workspace: {
            id: wsDoc.id,
            name: wsDoc.name,
            slug: wsDoc.slug,
            logoUrl: wsDoc.logoUrl || '',
            ownerUserId: wsDoc.ownerUserId,
            role: 'owner',
            isAdmin: true,
            allowedTabs: null
          }
        });
      } catch (err: any) {
        console.error('Create workspace error:', err);
        return res.status(500).json({ success: false, error: err.message || 'Failed to create workspace.' });
      }
    }

    if (action === 'mark-notifications-read') {
      const authUser = await resolveAuthenticatedUser(req);
      if (!authUser) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      const { id: notifId, all } = (data || body || {}) as { id?: string; all?: boolean };
      const now = new Date();
      if (all) {
        await NotificationModel.updateMany(
          { workspaceId: activeWorkspaceId, recipientUserId: authUser.id, isRead: false },
          { $set: { isRead: true, readAt: now } }
        );
      } else if (notifId) {
        await NotificationModel.updateOne(
          { id: notifId, workspaceId: activeWorkspaceId, recipientUserId: authUser.id },
          { $set: { isRead: true, readAt: now } }
        );
      }
      const unreadCount = await NotificationModel.countDocuments({
        workspaceId: activeWorkspaceId,
        recipientUserId: authUser.id,
        isRead: false
      });
      return res.status(200).json({ success: true, unreadCount });
    }

    if (action === 'switch-workspace') {
      const authUser = await resolveAuthenticatedUser(req);
      if (!authUser) return res.status(401).json({ success: false, error: 'Unauthorized' });
      const targetWsId = String(data?.workspaceId || '').trim();
      const mem = await WorkspaceMemberModel.findOne({ workspaceId: targetWsId, userId: authUser.id }).lean();
      if (!mem) return res.status(403).json({ success: false, error: 'Not a member of this workspace.' });
      await UserModel.updateOne({ id: authUser.id }, { $set: { lastActiveWorkspaceId: targetWsId } });
      void recordUserActivity(authUser.id, {
        workspaceId: targetWsId,
        eventType: 'switch-workspace',
        detail: 'Switched workspace'
      });
      return res.status(200).json({ success: true });
    }

    if (action === 'track-tab-visit') {
      const tabId = String(data?.tabId || '').trim();
      if (!tabId) return res.status(400).json({ success: false, error: 'tabId is required' });
      const authUser = await resolveAuthenticatedUser(req).catch(() => null);
      await TabVisitStatModel.updateOne(
        { workspaceId: activeWorkspaceId, tabId },
        {
          $inc: { visitCount: 1 },
          $set: { lastVisitedAt: new Date() }
        },
        { upsert: true }
      );
      if (authUser) {
        void recordUserActivity(authUser.id, {
          workspaceId: activeWorkspaceId,
          tabId,
          eventType: 'tab-visit'
        });
      }
      return res.status(200).json({ success: true });
    }

    if (action === 'invite-member') {
      const { ctx, errorStatus, errorMessage } = await resolveWorkspaceContext(req, activeWorkspaceId);
      if (!ctx) return res.status(errorStatus || 401).json({ success: false, error: errorMessage });
      if (!ctx.isAdmin) return res.status(403).json({ success: false, error: 'Only workspace admins can invite members.' });

      const email = String(data?.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return res.status(400).json({ success: false, error: 'A valid email address is required.' });
      }
      const role = ['admin', 'member', 'viewer'].includes(data?.role) ? data.role : 'member';
      const isAdmin = role === 'admin';
      const allowedTabs = Array.isArray(data?.allowedTabs) ? data.allowedTabs : null;

      const existingMember = await WorkspaceMemberModel.findOne({ workspaceId: ctx.workspaceId, email }).lean();
      if (existingMember) {
        return res.status(409).json({ success: false, error: `${email} is already a member of this workspace.` });
      }

      const token = `inv-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const invite = await WorkspaceInviteModel.findOneAndUpdate(
        { workspaceId: ctx.workspaceId, email, status: 'pending' },
        {
          $set: {
            workspaceName: ctx.workspaceName,
            role,
            isAdmin,
            allowedTabs,
            invitedByUserId: ctx.userId,
            invitedByName: ctx.name,
            token,
            expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
          },
          $setOnInsert: {
            id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            workspaceId: ctx.workspaceId,
            email,
            status: 'pending'
          }
        },
        { upsert: true, new: true }
      ).lean();

      return res.status(200).json({ success: true, invite });
    }

    if (action === 'accept-invite') {
      const authUser = await resolveAuthenticatedUser(req);
      if (!authUser) return res.status(401).json({ success: false, error: 'Please sign in with Google first.' });

      const inviteToken = String(data?.token || '').trim();
      const inviteId = String(data?.inviteId || '').trim();
      const invite: any = await WorkspaceInviteModel.findOne({
        ...(inviteToken ? { token: inviteToken } : { id: inviteId }),
        status: 'pending'
      }).lean();

      if (!invite) {
        return res.status(404).json({ success: false, error: 'Invite not found or already used.' });
      }
      if (String(invite.email).toLowerCase() !== String(authUser.email).toLowerCase()) {
        return res.status(403).json({ success: false, error: `This invite was sent to ${invite.email}.` });
      }

      await WorkspaceMemberModel.updateOne(
        { workspaceId: invite.workspaceId, userId: authUser.id },
        {
          $setOnInsert: {
            id: `mem-${invite.workspaceId}-${authUser.id}`,
            workspaceId: invite.workspaceId,
            userId: authUser.id,
            email: authUser.email,
            name: authUser.name,
            role: invite.role || 'member',
            isAdmin: Boolean(invite.isAdmin || invite.role === 'admin'),
            allowedTabs: Array.isArray(invite.allowedTabs) ? invite.allowedTabs : null,
            allowedClickupStatuses: Array.isArray(invite.allowedClickupStatuses) ? invite.allowedClickupStatuses : [],
            joinedAt: new Date()
          }
        },
        { upsert: true }
      );
      await modelsMap['speakers'].updateOne(
        { workspaceId: invite.workspaceId, email: authUser.email },
        {
          $setOnInsert: {
            id: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            workspaceId: invite.workspaceId,
            name: authUser.name,
            email: authUser.email,
            role: invite.role === 'admin' ? 'Admin' : 'Member',
            isAdmin: Boolean(invite.isAdmin || invite.role === 'admin'),
            allowedTabs: Array.isArray(invite.allowedTabs) ? invite.allowedTabs : null
          }
        },
        { upsert: true }
      );
      await WorkspaceInviteModel.updateOne({ id: invite.id }, { $set: { status: 'accepted' } });
      await UserModel.updateOne({ id: authUser.id }, { $set: { lastActiveWorkspaceId: invite.workspaceId } });

      const ws: any = await WorkspaceModel.findOne({ id: invite.workspaceId }).lean();
      return res.status(200).json({
        success: true,
        workspace: ws ? {
          id: ws.id,
          name: ws.name,
          slug: ws.slug,
          logoUrl: ws.logoUrl || '',
          ownerUserId: ws.ownerUserId,
          role: invite.role || 'member',
          isAdmin: Boolean(invite.isAdmin || invite.role === 'admin'),
          allowedTabs: Array.isArray(invite.allowedTabs) ? invite.allowedTabs : null
        } : null
      });
    }

    if (action === 'decline-invite' || action === 'revoke-invite') {
      const authUser = await resolveAuthenticatedUser(req);
      if (!authUser) return res.status(401).json({ success: false, error: 'Unauthorized' });
      const inviteId = String(data?.inviteId || id || '').trim();
      await WorkspaceInviteModel.updateOne({ id: inviteId }, { $set: { status: 'revoked' } });
      return res.status(200).json({ success: true });
    }

    if (action === 'update-member' || action === 'remove-member') {
      const { ctx, errorStatus, errorMessage } = await resolveWorkspaceContext(req, activeWorkspaceId);
      if (!ctx) return res.status(errorStatus || 401).json({ success: false, error: errorMessage });
      if (!ctx.isAdmin) return res.status(403).json({ success: false, error: 'Only workspace admins can manage members.' });

      const memberId = String(data?.memberId || id || '').trim();
      const target: any = await WorkspaceMemberModel.findOne({ id: memberId, workspaceId: ctx.workspaceId }).lean();
      if (!target) return res.status(404).json({ success: false, error: 'Member not found.' });
      if (target.role === 'owner') return res.status(403).json({ success: false, error: 'Cannot modify or remove the workspace owner.' });

      if (action === 'remove-member') {
        await WorkspaceMemberModel.deleteOne({ id: memberId, workspaceId: ctx.workspaceId });
        return res.status(200).json({ success: true });
      }
      const nextRole = ['admin', 'member', 'viewer'].includes(data?.role) ? data.role : target.role;
      await WorkspaceMemberModel.updateOne(
        { id: memberId, workspaceId: ctx.workspaceId },
        {
          $set: {
            role: nextRole,
            isAdmin: nextRole === 'admin',
            ...(data?.allowedTabs !== undefined ? { allowedTabs: data.allowedTabs } : {})
          }
        }
      );
      return res.status(200).json({ success: true });
    }

    if (action === 'ai-meeting-assist') {
      try {
        // Authenticate
        const userId = req.headers['x-user-id'];
        const host = req.headers.host || '';
        const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
        let isAuthenticated = isLocalhost;
        if (!isAuthenticated && userId) {
          const ConfigSpeaker = modelsMap['speakers'];
          const speaker = await ConfigSpeaker.findOne({ id: userId }).lean();
          if (speaker) {
            isAuthenticated = true;
          }
        }
        if (!isAuthenticated) {
          return res.status(401).json({ success: false, error: 'Unauthorized AI operation.' });
        }

        const { text, model } = data || {};
        if (!text || !text.trim()) {
          return res.status(400).json({ success: false, error: 'Meeting text/notes are required for AI analysis' });
        }

        // Fetch geminiApiKey from settings in DB
        const GlobalSettings = modelsMap['settings'];
        const geminiSetting = await GlobalSettings.findOne({ key: 'geminiApiKey' }).lean();
        const apiKey = geminiSetting?.value || process.env.GEMINI_API_KEY;

        if (!apiKey || !apiKey.trim()) {
          return res.status(400).json({ success: false, error: 'Gemini API Key is not configured. Please set it in Admin Config.' });
        }

        const prompt = `You are a SaaS Product Manager. Analyze the meeting minutes or notes provided below and generate a JSON response.

GLOBAL WRITING STYLE:
- You MUST write the summary and task descriptions in simple, clear, and easy-to-read English. Avoid advanced vocabulary, complex jargon, or overly complicated sentences. Keep it extremely straightforward and easy to understand for anyone.

INSTRUCTIONS:
1. Synthesize the key points into a clean, professional, bullet-pointed summary (using markdown hyphens).
   - CRITICAL: If the meeting minutes contain any links (such as Google Drive/Docs links, Figma URLs, ClickUp task links, or other reference URLs), you MUST preserve and include them in the summary under the relevant points.
2. Extract specific actionable tasks / feature requests. For each task, generate a clear title (as 'feature') and a detailed description of what to do (as 'description').
   - DESCRIPTION LENGTH: Make each task's 'description' field highly detailed, descriptive, and comprehensive. Provide the full context, the task requirements, and any specific details discussed in the meeting notes. Do not make it small or brief.
   - CRITICAL: If the meeting minutes contain any links (such as Google Drive/Docs links, Figma URLs, ClickUp task links, or other reference URLs) that are relevant to a specific task, you MUST preserve and include those exact links inside the 'description' field for that task (as part of the description text or in markdown link format). Do not omit or discard any links from the source text.

Return a JSON object conforming exactly to this structure:
{
  "summary": "Bulleted summary points of the meeting.",
  "actionItems": [
    {
      "feature": "Feature name / task title",
      "description": "Description of the feature request / task"
    }
  ]
}

Do not include any markdown block markers like \`\`\`json. Output ONLY the raw JSON string.

Meeting text to analyze:
${text}`;

        const selectedModel = model || 'gemini-1.5-flash-latest';
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${apiKey}`;
        const requestBody = {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json"
          }
        };

        const response = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
          const errText = await response.text();
          console.error('Gemini API request failed:', errText);
          return res.status(response.status).json({ success: false, error: `Gemini API Error: ${errText}` });
        }

        const resData = await response.json();
        const generatedText = resData.candidates?.[0]?.content?.parts?.[0]?.text || '';

        let parsedResult;
        try {
          parsedResult = JSON.parse(generatedText.trim());
        } catch (parseErr) {
          console.error('Failed to parse Gemini JSON output:', generatedText);
          return res.status(500).json({ success: false, error: 'AI returned invalid JSON format. Please try again.', raw: generatedText });
        }

        return res.status(200).json({ success: true, result: parsedResult });
      } catch (err: any) {
        console.error('AI Meeting Assist error:', err);
        return res.status(500).json({ success: false, error: err.message || 'An error occurred during AI generation' });
      }
    }



    if (action === 'ai-feedback-assist') {
      try {
        await connectToDatabase();
        // Authenticate
        const userId = req.headers['x-user-id'];
        const host = req.headers.host || '';
        const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
        let isAuthenticated = isLocalhost;
        let speakerName = 'Anonymous Admin';
        let speakerId = userId || 'anonymous';

        if (userId) {
          const ConfigSpeaker = modelsMap['speakers'];
          const speaker = await ConfigSpeaker.findOne({ id: userId }).lean();
          if (speaker) {
            isAuthenticated = true;
            speakerName = speaker.name || speaker.email || 'Anonymous Admin';
            speakerId = speaker.id;
          }
        }
        if (!isAuthenticated) {
          return res.status(401).json({ success: false, error: 'Unauthorized AI operation.' });
        }

        const { itemId, category, fields, submissions, model } = data || {};
        if (!itemId || !category) {
          return res.status(400).json({ success: false, error: 'itemId and category are required' });
        }
        if (!submissions || !Array.isArray(submissions) || submissions.length === 0) {
          return res.status(400).json({ success: false, error: 'No submissions found to analyze.' });
        }

        // Fetch geminiApiKey from settings in DB
        const GlobalSettings = modelsMap['settings'];
        const geminiSetting = await GlobalSettings.findOne({ key: 'geminiApiKey' }).lean();
        const apiKey = geminiSetting?.value || process.env.GEMINI_API_KEY;

        if (!apiKey || !apiKey.trim()) {
          return res.status(400).json({ success: false, error: 'Gemini API Key is not configured. Please set it in Admin Config.' });
        }

        // Prepare context for Gemini
        const formattedFields = fields.map((f: any) => `Question ID: ${f.id}, Question Label: "${f.label}", Type: ${f.type}`).join('\n');
        const formattedSubmissions = submissions.map((sub: any, idx: number) => {
          const subAnswers = Object.entries(sub.answers || {}).map(([fieldId, ans]) => {
            const field = fields.find((f: any) => f.id === fieldId);
            const questionLabel = field ? field.label : fieldId;
            return `- ${questionLabel}: ${Array.isArray(ans) ? ans.join(', ') : ans}`;
          }).join('\n');
          return `Submission #${idx + 1} by ${sub.submittedBy || 'Anonymous'}:\n${subAnswers}`;
        }).join('\n\n');

        const prompt = `You are a SaaS Product Analyst and UX Expert. Analyze the following feedback submissions collected for a session or feature and generate a JSON response.

GLOBAL WRITING STYLE:
- You MUST write the summary, positive findings, pain points, and recommendations in simple, clear, and easy-to-read English. Keep it extremely straightforward and easy to understand for anyone.

INSTRUCTIONS:
1. Generate a high-level summary of the overall feedback (as 'summary').
2. Classify the overall sentiment of the submissions. Must be one of 'Positive', 'Mixed', or 'Critical' (as 'sentiment'). Provide a short sentence justifying it (as 'sentimentJustification').
3. Extract key positive highlights (what went well). List up to 4 bullet points (as 'positives').
4. Identify the top pain points, issues, or negative feedback. List up to 4 bullet points (as 'painPoints').
5. Provide a list of actionable recommendations. For each recommendation, generate a clear title (as 'recommendation'), detailed elaboration on how to implement it (as 'details'), and a predicted priority level (one of 'P0', 'P1', 'P2', 'P3', 'P4' depending on urgency) (as 'recommendations').

Return a JSON object conforming exactly to this structure:
{
  "summary": "Overall feedback summary.",
  "sentiment": "Positive",
  "sentimentJustification": "Sentiment explanation.",
  "positives": [
    "Highlight 1",
    "Highlight 2"
  ],
  "painPoints": [
    "Pain point 1",
    "Pain point 2"
  ],
  "recommendations": [
    {
      "recommendation": "Recommendation Title",
      "details": "Details on how to implement this recommendation",
      "priority": "P2"
    }
  ]
}

Do not include any markdown block markers like \`\`\`json. Output ONLY the raw JSON string.

QUESTIONS/FIELDS:
${formattedFields}

FEEDBACK SUBMISSIONS:
${formattedSubmissions}`;

        const selectedModel = model || 'gemini-1.5-flash-latest';
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${apiKey}`;
        const requestBody = {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json"
          }
        };

        const response = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
          const errText = await response.text();
          console.error('Gemini API request failed for feedback assist:', errText);
          return res.status(response.status).json({ success: false, error: `Gemini API Error: ${errText}` });
        }

        const resData = await response.json();
        const generatedText = resData.candidates?.[0]?.content?.parts?.[0]?.text || '';

        let parsedResult;
        try {
          parsedResult = JSON.parse(generatedText.trim());
        } catch (parseErr) {
          console.error('Failed to parse Gemini feedback assist JSON output:', generatedText);
          return res.status(500).json({ success: false, error: 'AI returned invalid JSON format. Please try again.', raw: generatedText });
        }

        // Save or update in database
        const FeedbackAnalysis = modelsMap['feedbackAnalyses'];
        let analysisDoc = await FeedbackAnalysis.findOne({ itemId, category });
        if (!analysisDoc) {
          analysisDoc = new FeedbackAnalysis({
            id: `analysis-${Date.now()}`,
            itemId,
            category,
            summary: parsedResult.summary,
            sentiment: parsedResult.sentiment,
            sentimentJustification: parsedResult.sentimentJustification,
            positives: parsedResult.positives,
            painPoints: parsedResult.painPoints,
            recommendations: parsedResult.recommendations,
            generatedBy: speakerName,
            generatedById: speakerId
          });
        } else {
          analysisDoc.summary = parsedResult.summary;
          analysisDoc.sentiment = parsedResult.sentiment;
          analysisDoc.sentimentJustification = parsedResult.sentimentJustification;
          analysisDoc.positives = parsedResult.positives;
          analysisDoc.painPoints = parsedResult.painPoints;
          analysisDoc.recommendations = parsedResult.recommendations;
          analysisDoc.generatedBy = speakerName;
          analysisDoc.generatedById = speakerId;
          // Mark modified since schema type is Mixed
          analysisDoc.markModified('recommendations');
        }
        await analysisDoc.save();

        return res.status(200).json({ success: true, analysis: analysisDoc });
      } catch (err: any) {
        console.error('AI Feedback Assist error:', err);
        return res.status(500).json({ success: false, error: err.message || 'An error occurred during AI feedback generation' });
      }
    }

    if (action === 'ai-generate-questionnaire') {
      try {
        await connectToDatabase();
        // Authenticate
        const userId = req.headers['x-user-id'];
        const host = req.headers.host || '';
        const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
        let isAuthenticated = isLocalhost;

        if (userId) {
          const ConfigSpeaker = modelsMap['speakers'];
          const speaker = await ConfigSpeaker.findOne({ id: userId }).lean();
          if (speaker) {
            isAuthenticated = true;
          }
        }
        if (!isAuthenticated) {
          return res.status(401).json({ success: false, error: 'Unauthorized AI operation.' });
        }

        const { text, category, model } = data || {};
        if (!text || typeof text !== 'string' || !text.trim()) {
          return res.status(400).json({ success: false, error: 'Text content is required to generate questionnaire.' });
        }

        // Fetch geminiApiKey from settings in DB
        const GlobalSettings = modelsMap['settings'];
        const geminiSetting = await GlobalSettings.findOne({ key: 'geminiApiKey' }).lean();
        const apiKey = geminiSetting?.value || process.env.GEMINI_API_KEY;

        if (!apiKey || !apiKey.trim()) {
          return res.status(400).json({ success: false, error: 'Gemini API Key is not configured. Please set it in Admin Config.' });
        }

        const prompt = `You are an expert survey and feedback questionnaire parser and creator.
Your task is to convert the user's pasted questionnaire content into a structured feedback form JSON.

CRITICAL MANDATORY INSTRUCTIONS:
1. STRICTLY PRESERVE ALL ORIGINAL QUESTIONS: Do NOT summarize, shorten, remove, condense, rephrase, rewrite, or omit ANY question from the input text. Every single question mentioned in the input MUST be captured in full with its EXACT original wording.
2. PRESERVE ORIGINAL ORDER: Maintain the exact sequence of the questions as they appear in the original text.
3. EXTRACT TITLE & DESCRIPTION: If the text includes a form title, header, or introductory instructions, extract them into 'title' and 'description'. If no explicit title is found, generate an appropriate title based on category "${category || 'Feedback'}".
4. DETERMINE THE MOST ACCURATE QUESTION TYPE: Choose from one of these exact types:
   - 'rating': For star ratings, satisfaction scales (e.g. 1-5, 1-10, Poor to Excellent, etc.).
   - 'single-select': For multiple choice questions where respondent chooses one option (radio/dropdown).
   - 'multi-select': For checkbox questions where respondent can select multiple options.
   - 'text': For short one-line text responses (e.g., name, topic, single-sentence response).
   - 'long-text': For open-ended comments, suggestions, detailed feedback, explanations.
   - 'number': For numeric inputs (e.g., hours spent, count, percentage).
   - 'boolean': For yes/no, agree/disagree or binary questions.
5. EXTRACT OPTIONS ACCURATELY: If the question has explicit choices/options (e.g., bullet points, A/B/C/D, comma-separated choices), extract each choice as a string in the 'options' array. Do not invent or remove options.
6. DETECT REQUIRED: Set 'required': true unless the question explicitly specifies it is '(optional)'.
7. GENERATE PLACEHOLDERS: Provide a clear, helpful 'placeholder' string for text/long-text fields where appropriate.

Return a JSON object conforming EXACTLY to this structure:
{
  "title": "Extracted or inferred form title",
  "description": "Extracted form description or instructions",
  "fields": [
    {
      "id": "field_1",
      "label": "Exact original question text here (DO NOT CHANGE)",
      "type": "rating",
      "required": true,
      "placeholder": "Optional helpful placeholder",
      "options": ["Option 1", "Option 2"],
      "order": 0
    }
  ]
}

Do not include markdown fences like \`\`\`json. Output ONLY the raw JSON string.

INPUT TEXT TO CONVERT:
${text}`;

        const selectedModel = model || 'gemini-1.5-flash-latest';
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${apiKey}`;
        const requestBody = {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json"
          }
        };

        const response = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
          const errText = await response.text();
          console.error('Gemini API request failed for questionnaire generator:', errText);
          return res.status(response.status).json({ success: false, error: `Gemini API Error: ${errText}` });
        }

        const resData = await response.json();
        const generatedText = resData.candidates?.[0]?.content?.parts?.[0]?.text || '';

        let parsedResult;
        try {
          parsedResult = JSON.parse(generatedText.trim());
        } catch (parseErr) {
          console.error('Failed to parse Gemini JSON output for questionnaire generator:', generatedText);
          return res.status(500).json({ success: false, error: 'AI returned invalid JSON format. Please try again.', raw: generatedText });
        }

        if (parsedResult && Array.isArray(parsedResult.fields)) {
          parsedResult.fields = parsedResult.fields.map((f: any, idx: number) => {
            let type = f.type || 'text';
            let options = Array.isArray(f.options) ? f.options.filter(Boolean) : [];
            if (type === 'single-select') type = 'select';
            if (type === 'multi-select') type = 'checkbox';
            if (type === 'long-text' || type === 'paragraph') type = 'textarea';
            if (type === 'boolean') {
              type = 'select';
              if (options.length === 0) options = ['Yes', 'No'];
            }
            if (!['rating', 'text', 'textarea', 'select', 'checkbox'].includes(type)) {
              type = 'text';
            }
            return {
              id: f.id || `field-${Date.now()}-${idx}`,
              label: f.label || `Question ${idx + 1}`,
              type,
              required: f.required !== false,
              placeholder: f.placeholder || '',
              options,
              order: idx
            };
          });
        }

        return res.status(200).json({ success: true, result: parsedResult });
      } catch (err: any) {
        console.error('AI Questionnaire Generator error:', err);
        return res.status(500).json({ success: false, error: err.message || 'An error occurred during AI questionnaire generation' });
      }
    }

    if (action === 'release-notes-fetch-features') {
      try {
        await connectToDatabase();
        // Authenticate
        const userId = req.headers['x-user-id'];
        const host = req.headers.host || '';
        const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
        let isAuthenticated = isLocalhost;
        if (!isAuthenticated && userId) {
          const ConfigSpeaker = modelsMap['speakers'];
          const speaker = await ConfigSpeaker.findOne({ id: userId }).lean();
          if (speaker) isAuthenticated = true;
        }
        if (!isAuthenticated) {
          return res.status(401).json({ success: false, error: 'Unauthorized.' });
        }

        const { startDate, endDate } = data || {};
        if (!startDate || !endDate) {
          return res.status(400).json({ success: false, error: 'startDate and endDate are required' });
        }

        const ProductItem = modelsMap['products'];
        // Fetch all product items
        const rawProducts = await ProductItem.find({}).lean() as any[];

        // Helper to check if a parsed date falls within range (inclusive)
        const start = new Date(startDate);
        const end = new Date(endDate);
        // Make sure time boundary is correct
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);

        const matchedProducts = rawProducts.filter(item => {
          const isCompleted = item.finalReleaseCompleted === true ||
            ['released', 'closed', 'done', 'completed'].includes((item.status || '').toLowerCase().trim());
          if (!isCompleted) return false;

          if (item.finalRelease) {
            const parsed = parseDate(item.finalRelease);
            if (parsed && parsed >= start && parsed <= end) {
              return true;
            }
          }
          return false;
        });

        // Format features response list
        const formatted = matchedProducts.map(p => ({
          id: p.id,
          feature: p.feature,
          description: p.description || '',
          product: p.product || 'Other',
          finalRelease: p.finalRelease || '',
          supportDocsRequired: !!p.supportDocsRequired,
          supportDocLink: p.supportDocLink || '',
          taskLink: p.taskLink || ''
        }));

        return res.status(200).json({ success: true, features: formatted });
      } catch (err: any) {
        console.error('Release Notes Fetch Features error:', err);
        return res.status(500).json({ success: false, error: err.message });
      }
    }

    if (action === 'release-notes-generate-ai') {
      try {
        await connectToDatabase();
        // Authenticate
        const userId = req.headers['x-user-id'];
        const host = req.headers.host || '';
        const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
        let isAuthenticated = isLocalhost;
        if (!isAuthenticated && userId) {
          const ConfigSpeaker = modelsMap['speakers'];
          const speaker = await ConfigSpeaker.findOne({ id: userId }).lean();
          if (speaker) isAuthenticated = true;
        }
        if (!isAuthenticated) {
          return res.status(401).json({ success: false, error: 'Unauthorized.' });
        }

        const { title, startDate, endDate, features } = data || {};
        if (!startDate || !endDate || !features || !Array.isArray(features)) {
          return res.status(400).json({ success: false, error: 'startDate, endDate, and features array are required' });
        }

        // Fetch geminiApiKey from settings in DB
        const GlobalSettings = modelsMap['settings'];
        const geminiSetting = await GlobalSettings.findOne({ key: 'geminiApiKey' }).lean();
        const apiKey = geminiSetting?.value || process.env.GEMINI_API_KEY;

        if (!apiKey || !apiKey.trim()) {
          return res.status(400).json({ success: false, error: 'Gemini API Key is not configured. Please set it in Admin Config.' });
        }

        // Fetch geminiModel from settings in DB
        const modelSetting = await GlobalSettings.findOne({ key: 'geminiModel' }).lean();
        const selectedModel = modelSetting?.value || 'gemini-1.5-flash-latest';

        const prompt = `You are a SaaS Product Manager. Please compile and write professional, structured, and polished Release Notes in HTML email update format based on the list of completed features/tasks built between ${startDate} and ${endDate}.
        
Title of Release: ${title || 'Sprint Release Notes'}

List of Features:
${JSON.stringify(features, null, 2)}

INSTRUCTIONS:
1. Return the output in the EXACT HTML format provided below.
2. Group the features into logical categories (e.g. "Academics & Evaluation", "Career Services", "Administration", "Student Experience", etc.) as the label for each card.
3. For each completed feature:
   - Create a div container of class "feature-card".
   - Place a div with class "feature-label" containing the category label.
   - Place a div with class "feature-title" containing a clear, catchy Title (e.g., "Ask to Resubmit").
   - Place a div with class "description" containing a descriptive summary (2-3 sentences max) explaining what was built and how it works.
   - SUPPORT DOC LINK: If the feature has a "supportDocLink" (and it is not empty), you MUST include a link: <a href="THE_SUPPORT_DOC_URL" class="doc-link" target="_blank">📖 View Support Guide →</a>.
   - TASK LINK: If the feature has a "taskLink" (ClickUp or task link), include a link: <a href="THE_TASK_URL" class="cta-link" target="_blank">View Task →</a>.
4. Write a warm introductory greeting paragraph of class "intro-text" summarizing the release cycle focus.
5. In the hero header, display "Coach LMS<br>${title}" as the main heading, and "Product Release" inside the hero-tag.
6. The styling rules MUST be embedded in the <style> tag exactly as shown below.
7. CRITICAL REQUIREMENT: You MUST include EVERY SINGLE feature/task provided in the input list. Do NOT omit, skip, or summarize multiple features into a single card. If the input list contains 50 features, you must output exactly 50 separate "feature-card" blocks. Keep description summaries concise (1-2 sentences) to ensure all features are outputted without truncation.

HTML TEMPLATE:
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title} | Product Release Updates</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Google+Sans:wght@400;500;700&display=swap');
        body, table, td, p, a, div {
            font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif !important;
        }
        body {
            margin: 0;
            padding: 0;
            background-color: #fcfcfc;
            color: #1a1a1a;
            -webkit-font-smoothing: antialiased;
        }
        .email-wrapper {
            width: 100%;
            background-color: #fcfcfc;
            padding: 20px 0;
        }
        .container {
            max-width: 600px;
            margin: 0 auto;
            background-color: #ffffff;
            border-radius: 16px;
            overflow: hidden;
            box-shadow: 0 4px 24px rgba(0,0,0,0.06);
            border: 1px solid #eeeeee;
        }
        .hero {
            background-color: #000000;
            padding: 40px;
            text-align: left;
        }
        .hero-tag {
            color: #D4AF37;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 2px;
            text-transform: uppercase;
            margin-bottom: 8px;
        }
        .hero h1 {
            color: #ffffff;
            margin: 0;
            font-size: 28px;
            font-weight: 700;
            line-height: 1.25;
        }
        .content {
            padding: 30px 40px;
        }
        .intro-text {
            font-size: 15px;
            line-height: 1.6;
            color: #4a4a4a;
            margin-bottom: 28px;
        }
        .feature-card {
            margin-bottom: 32px;
            border-left: 2px solid #eeeeee;
            padding-left: 18px;
        }
        .feature-label {
            font-size: 11px;
            font-weight: 700;
            color: #888888;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 6px;
        }
        .feature-title {
            font-size: 17px;
            font-weight: 700;
            color: #000000;
            margin-bottom: 6px;
        }
        .description {
            font-size: 14px;
            line-height: 1.5;
            color: #444444;
        }
        .cta-link {
            display: inline-block;
            margin-top: 8px;
            margin-right: 12px;
            color: #000000;
            text-decoration: none;
            font-size: 13px;
            font-weight: 700;
            border-bottom: 1px solid #000000;
        }
        .doc-link {
            display: inline-block;
            margin-top: 8px;
            margin-right: 12px;
            color: #2563eb;
            text-decoration: none;
            font-size: 13px;
            font-weight: 700;
            border-bottom: 1px solid #2563eb;
        }
        .footer {
            padding: 30px 40px;
            background-color: #fafafa;
            text-align: center;
            border-top: 1px solid #eeeeee;
        }
        .footer-logo {
            font-weight: 700;
            font-size: 15px;
            margin-bottom: 6px;
        }
        .footer-text {
            font-size: 11px;
            color: #999999;
        }
    </style>
</head>
<body>
    <div class="email-wrapper">
        <div class="container">
            <div class="hero">
                <div class="hero-tag">Product Release</div>
                <h1>Coach LMS<br>${title}</h1>
            </div>
            <div class="content">
                <p class="intro-text">
                    Hi Team,<br><br>
                    [Insert generated summary introduction text here]
                </p>
                <!-- Repeat feature-card for each feature -->
                <div class="feature-card">
                    <div class="feature-label">[Category/Module]</div>
                    <div class="feature-title">[Feature Title]</div>
                    <div class="description">
                        [Description]
                    </div>
                    <a href="[Task URL]" target="_blank" class="cta-link">Learn More &rarr;</a>
                </div>
            </div>
            <div class="footer">
                <div class="footer-logo">Team Coach</div>
                <div class="footer-text">
                    Masters' Union & TETR Ecosystem
                </div>
            </div>
        </div>
    </div>
</body>
</html>

Respond ONLY with clean, raw HTML string. Do not wrap it in any markdown code block fences (like \`\`\`html or \`\`\`). Output the HTML directly.`;

        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${apiKey}`;
        const requestBody = {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3
          }
        };

        const response = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
          const errText = await response.text();
          console.error('Gemini API request failed for Release Notes:', errText);
          return res.status(response.status).json({ success: false, error: `Gemini API Error: ${errText}` });
        }

        const resData = await response.json();
        const generatedText = resData.candidates?.[0]?.content?.parts?.[0]?.text || '';

        return res.status(200).json({ success: true, content: generatedText });
      } catch (err: any) {
        console.error('AI Release Notes Generation error:', err);
        return res.status(500).json({ success: false, error: err.message });
      }
    }

    if (action === 'analytics-ai-summary' || action === 'analytics-ai-query') {
      try {
        await connectToDatabase();
        const GlobalSettings = modelsMap['settings'];
        const geminiSetting: any =
          (await GlobalSettings.findOne(wsScope({ key: 'geminiApiKey' })).lean()) ||
          (await GlobalSettings.findOne({ key: 'geminiApiKey' }).lean());
        const apiKey = geminiSetting?.value || process.env.GEMINI_API_KEY;
        if (!apiKey || !String(apiKey).trim()) {
          return res.status(400).json({
            success: false,
            error: 'Gemini API Key is not configured. Please add it in Configuration → Integrations → Gemini Settings.'
          });
        }
        const modelSetting: any =
          (await GlobalSettings.findOne(wsScope({ key: 'geminiModel' })).lean()) ||
          (await GlobalSettings.findOne({ key: 'geminiModel' }).lean());
        const selectedModel = modelSetting?.value || 'gemini-1.5-flash-latest';

        if (action === 'analytics-ai-summary') {
          const { summary, filters } = data || {};
          if (!summary) {
            return res.status(400).json({ success: false, error: 'summary payload is required' });
          }

          const compactContext = {
            filters: filters || {},
            kpis: {
              total: summary.total,
              released: summary.released,
              active: summary.active,
              cancelled: summary.cancelled,
              overdue: summary.overdue,
              blockers: summary.blockers,
              releaseRate: summary.releaseRate,
              onTimeRate: summary.onTimeRate,
              avgCycleDays: summary.avgCycleDays,
              avgCycleHours: summary.avgCycleHours,
              kpiDeltas: summary.kpiDeltas || null
            },
            agingRows: summary.agingRows || [],
            stageRows: summary.stageRows || [],
            topProducts: (summary.productRows || []).slice(0, 6),
            topClickupStatuses: (summary.clickupStatusRows || []).slice(0, 8),
            topOverduePocs: [...(summary.milestonePocRows || [])]
              .sort((a: any, b: any) => (b.overdue || 0) - (a.overdue || 0))
              .slice(0, 5),
            campaignAnalytics: summary.campaignAnalytics ? {
              totalCampaigns: summary.campaignAnalytics.totalCampaigns,
              trackingActiveCount: summary.campaignAnalytics.trackingActiveCount,
              trackingCompletedCount: summary.campaignAnalytics.trackingCompletedCount,
              totalViews: summary.campaignAnalytics.totalViews
            } : null
          };

          const prompt = `You are a sharp SaaS Product Operations Analyst reviewing the Analytics dashboard for Product Ship.
Analyze ONLY the exact numbers in the JSON below (never invent numbers). Return a concise JSON object with:
{
  "headline": "One crisp 12-18 word executive takeaway summarizing overall delivery health right now",
  "bullets": ["3 short data-backed insights citing exact numbers (velocity, release rate, ClickUp/stage bottlenecks, or campaigns)"],
  "risks": ["2 urgent risks (e.g. 30+ stale tasks, overdue milestones, active blockers, or specific POC/product overload)"],
  "nextAction": "One concrete recommended action for the team this week"
}

Analytics Snapshot:
${JSON.stringify(compactContext)}`;

          const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${apiKey}`;
          const response = await fetch(geminiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.25 }
            })
          });
          if (!response.ok) {
            const errText = await response.text();
            return res.status(response.status).json({ success: false, error: `Gemini API Error: ${errText}` });
          }
          const resData = await response.json();
          const generatedText = resData.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
          try {
            const parsed = JSON.parse(generatedText);
            return res.status(200).json({ success: true, insight: parsed });
          } catch {
            return res.status(500).json({ success: false, error: 'Failed to parse AI summary JSON.' });
          }
        }

        if (action === 'analytics-ai-query') {
          const {
            question,
            summary,
            availableProducts = [],
            availableSources = [],
            availableClickupStatuses = [],
            availableMilestonePocs = []
          } = data || {};
          if (!question || !String(question).trim()) {
            return res.status(400).json({ success: false, error: 'question is required' });
          }

          const rolesSetting: any = await GlobalSettings.findOne(wsScope({ key: 'clickupMemberRoles' })).lean();
          let clickupMemberRoles: Record<string, string[]> = {};
          try {
            const parsed = JSON.parse(rolesSetting?.value || '{}');
            if (parsed && typeof parsed === 'object') clickupMemberRoles = parsed;
          } catch { }

          const compactSummary = summary ? {
            kpis: {
              total: summary.total,
              released: summary.released,
              active: summary.active,
              cancelled: summary.cancelled,
              overdue: summary.overdue,
              blockers: summary.blockers,
              releaseRate: summary.releaseRate,
              onTimeRate: summary.onTimeRate,
              avgCycleDays: summary.avgCycleDays,
              avgCycleHours: summary.avgCycleHours,
              kpiDeltas: summary.kpiDeltas || null
            },
            stageRows: summary.stageRows || [],
            agingRows: summary.agingRows || [],
            productRows: (summary.productRows || []).slice(0, 10),
            sourceRows: summary.sourceRows || [],
            clickupStatusRows: (summary.clickupStatusRows || []).slice(0, 12),
            milestonePocRows: (summary.milestonePocRows || []).slice(0, 25),
            campaignAnalytics: summary.campaignAnalytics || null
          } : null;

          const prompt = `You are an AI Product Operations Analyst inside Product Ship's Analytics page.
Given a user's question and the workspace's live Analytics JSON + team role mapping, decide whether the user wants:
- mode = "answer": an analytical / evaluative / comparison / performance answer (e.g. "How is my Release team doing?", "Who has the most overdue tasks?", "Why is cycle time high?", "Which product has the most blockers?"). Answer using ONLY the exact numbers in the JSON below!
- mode = "filter": a task list lookup (e.g. "Show tasks stuck 30+ days stale", "Blocked active tasks", "Tasks in Testing over 15 days", "Overdue Dev milestones").

Available drill-down filter values:
- rowProduct: ${JSON.stringify(availableProducts)}
- rowSource: ${JSON.stringify(availableSources)}
- rowClickupStatus (uppercase): ${JSON.stringify(availableClickupStatuses)}
- rowMilestonePoc: ${JSON.stringify(availableMilestonePocs)}
- ageRange: "0-7d" | "8-14d" | "15-30d" | "30d+"
- stageIndex: 0 (Specs) | 1 (UI/UX) | 2 (Review) | 3 (Dev) | 4 (Release)
- bucket: "all" | "active" | "released" | "cancelled" | "overdue" | "blockers" | "aging" | "stage" | "milestone-poc" | "campaigns"
- milestoneFilter (when bucket="milestone-poc"): "assigned" | "completed" | "overdue"
- campaignFilter (when bucket="campaigns"): "tracking-active" | "tracking-completed"

Team Milestone Roles (clickupMemberRoles):
${JSON.stringify(clickupMemberRoles)}

Live Analytics Data:
${JSON.stringify(compactSummary)}

Return valid JSON in this exact shape:
{
  "mode": "answer" | "filter",
  "answer": "If mode='answer', a crisp 1-2 sentence direct answer citing exact numbers; if mode='filter', empty string",
  "bullets": ["If mode='answer', 2-4 concise data-backed bullet points; else []"],
  "queryConfig": {
    "title": "Short human-readable modal title for the matching task list",
    "bucket": "...",
    "rowProduct": "optional exact match",
    "rowSource": "optional exact match",
    "rowClickupStatus": "optional exact match",
    "ageRange": "optional",
    "stageIndex": null,
    "rowMilestonePoc": "optional exact match",
    "milestoneFilter": "optional",
    "campaignFilter": "optional",
    "campaignChannel": "optional",
    "explanation": "1 short sentence explaining which filter matches"
  }
}

User question: "${String(question).trim()}"`;

          const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${apiKey}`;
          const response = await fetch(geminiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.15 }
            })
          });
          if (!response.ok) {
            const errText = await response.text();
            return res.status(response.status).json({ success: false, error: `Gemini API Error: ${errText}` });
          }
          const resData = await response.json();
          const generatedText = resData.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
          try {
            const parsed = JSON.parse(generatedText);
            return res.status(200).json({
              success: true,
              mode: parsed.mode === 'answer' ? 'answer' : 'filter',
              answer: parsed.answer || '',
              bullets: Array.isArray(parsed.bullets) ? parsed.bullets : [],
              queryConfig: parsed.queryConfig || parsed
            });
          } catch {
            return res.status(500).json({ success: false, error: 'Failed to parse AI query JSON.' });
          }
        }
      } catch (err: any) {
        console.error('Analytics AI error:', err);
        return res.status(500).json({ success: false, error: err.message || 'Analytics AI request failed.' });
      }
    }

    if (action === 'clickup-post-comment') {
      try {
        await connectToDatabase();
        // Authenticate
        const userId = req.headers['x-user-id'];
        const host = req.headers.host || '';
        const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
        let isAuthenticated = isLocalhost;
        if (!isAuthenticated && userId) {
          const ConfigSpeaker = modelsMap['speakers'];
          const speaker = await ConfigSpeaker.findOne({ id: userId }).lean();
          if (speaker) {
            isAuthenticated = true;
          }
        }
        if (!isAuthenticated) {
          return res.status(401).json({ success: false, error: 'Unauthorized ClickUp comment post.' });
        }

        const { taskId, commentText } = data || {};
        if (!taskId || !commentText) {
          return res.status(400).json({ success: false, error: 'taskId and commentText are required' });
        }

        // Fetch clickupApiKey
        const GlobalSettings = modelsMap['settings'];
        const clickupSetting = await GlobalSettings.findOne({ key: 'clickupApiKey' }).lean();
        const apiKey = clickupSetting?.value || '';
        if (!apiKey || !apiKey.trim()) {
          return res.status(400).json({ success: false, error: 'ClickUp API Key is not configured.' });
        }

        // Post task comment on ClickUp
        const response = await fetch(`https://api.clickup.com/api/v2/task/${taskId}/comment`, {
          method: 'POST',
          headers: {
            'Authorization': apiKey.trim(),
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            comment_text: commentText,
            notify_all: true
          })
        });

        if (!response.ok) {
          const errText = await response.text();
          return res.status(response.status).json({ success: false, error: `ClickUp Post Comment Error: ${errText}` });
        }

        return res.status(200).json({ success: true });
      } catch (err: any) {
        console.error('ClickUp Post Comment error:', err);
        return res.status(500).json({ success: false, error: err.message });
      }
    }

    if (action === 'clickup-create-task') {
      try {
        await connectToDatabase();
        // Authenticate
        const userId = req.headers['x-user-id'];
        const host = req.headers.host || '';
        const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
        let isAuthenticated = isLocalhost;
        let creatorName = '';
        if (userId) {
          const ConfigSpeaker = modelsMap['speakers'];
          const speaker: any = await ConfigSpeaker.findOne({ id: userId }).lean();
          if (speaker) {
            isAuthenticated = true;
            creatorName = speaker.name || '';
          }
        }
        if (!isAuthenticated) {
          return res.status(401).json({ success: false, error: 'Unauthorized ClickUp task creation.' });
        }

        const { listId, name, description, assignees, createdByName } = data || {};
        if (!creatorName && createdByName) {
          creatorName = String(createdByName).trim();
        }
        if (!listId || !name) {
          return res.status(400).json({ success: false, error: 'listId and name are required' });
        }

        // Fetch clickupApiKey
        const GlobalSettings = modelsMap['settings'];
        const clickupSetting = await GlobalSettings.findOne({ key: 'clickupApiKey' }).lean();
        const apiKey = clickupSetting?.value || '';
        if (!apiKey || !apiKey.trim()) {
          return res.status(400).json({ success: false, error: 'ClickUp API Key is not configured.' });
        }

        function convertHtmlToMarkdown(html: string | undefined | null): string {
          if (!html) return '';
          const strInput = String(html).trim();
          if (!strInput) return '';

          // If there are no HTML tags, return as-is
          if (!/<[a-z][\s\S]*>/i.test(strInput)) {
            return strInput;
          }

          let text = strInput;

          // 1. Headers
          text = text.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '# $1\n\n');
          text = text.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '## $1\n\n');
          text = text.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '### $1\n\n');
          text = text.replace(/<h[4-6][^>]*>([\s\S]*?)<\/h[4-6]>/gi, '#### $1\n\n');

          // 2. Bold & Italic
          text = text.replace(/<(?:strong|b)[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, '**$1**');
          text = text.replace(/<(?:em|i)[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, '*$1*');

          // 3. Code blocks & inline code
          text = text.replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, '```\n$1\n```\n\n');
          text = text.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`');

          // 4. Links: <a href="url">label</a>
          text = text.replace(/<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_match, href, label) => {
            const cleanLabel = label.replace(/<[^>]*>/g, '').trim();
            if (!cleanLabel || cleanLabel === href) {
              return href;
            }
            return `[${cleanLabel}](${href})`;
          });

          // 5. List items
          text = text.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n');

          // 6. Remove container tags <ul>, <ol>
          text = text.replace(/<\/?(?:ul|ol)[^>]*>/gi, '\n');

          // 7. Paragraphs & Breaks
          text = text.replace(/<br\s*\/?>/gi, '\n');
          text = text.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, '$1\n\n');
          text = text.replace(/<div[^>]*>([\s\S]*?)<\/div>/gi, '$1\n');

          // 8. Blockquotes & HR
          text = text.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, '> $1\n\n');
          text = text.replace(/<hr\s*\/?>/gi, '---\n\n');

          // 9. Remove any remaining HTML tags
          text = text.replace(/<[^>]*>/g, '');

          // 10. Decode HTML entities
          text = text
            .replace(/&nbsp;/gi, ' ')
            .replace(/&amp;/gi, '&')
            .replace(/&lt;/gi, '<')
            .replace(/&gt;/gi, '>')
            .replace(/&quot;/gi, '"')
            .replace(/&#039;/gi, "'");

          // 11. Clean up excessive newlines
          text = text.replace(/\n{3,}/g, '\n\n');

          return text.trim();
        }

        // Convert HTML description to clean Markdown for ClickUp
        const cleanDescription = convertHtmlToMarkdown(description);
        const clickupDescription = creatorName
          ? (cleanDescription ? `${cleanDescription}\n\n---\nCreated in ProductShip by: **${creatorName}**` : `Created in ProductShip by: **${creatorName}**`)
          : cleanDescription;

        // Create task on ClickUp
        const response = await fetch(`https://api.clickup.com/api/v2/list/${listId}/task`, {
          method: 'POST',
          headers: {
            'Authorization': apiKey.trim(),
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name,
            description: clickupDescription,
            markdown_content: clickupDescription,
            assignees: assignees || []
          })
        });

        if (!response.ok) {
          const errText = await response.text();
          return res.status(response.status).json({ success: false, error: `ClickUp Create Task Error: ${errText}` });
        }

        const taskData = await response.json();
        const assigneeName = taskData.assignees && Array.isArray(taskData.assignees)
          ? taskData.assignees.map((a: any) => a.username).join(', ')
          : '';
        return res.status(200).json({
          success: true,
          taskUrl: taskData.url || `https://app.clickup.com/t/${taskData.id}`,
          taskStatus: taskData.status?.status || '',
          taskAssignee: assigneeName,
          createdBy: creatorName
        });
      } catch (err: any) {
        console.error('ClickUp Create Task error:', err);
        return res.status(500).json({ success: false, error: err.message });
      }
    }

    if (action === 'clickup-sync') {
      try {
        // Authenticate
        const userId = req.headers['x-user-id'];
        let isAuthenticated = false;
        if (userId) {
          const ConfigSpeaker = modelsMap['speakers'];
          const speaker = await ConfigSpeaker.findOne({ id: userId }).lean();
          if (speaker) {
            isAuthenticated = true;
          }
        }
        if (!isAuthenticated) {
          return res.status(401).json({ success: false, error: 'Unauthorized ClickUp sync operation.' });
        }

        const { taskId } = data || {};
        if (!taskId) {
          return res.status(400).json({ success: false, error: 'taskId is required' });
        }

        // Fetch clickupApiKey from settings in DB
        const GlobalSettings = modelsMap['settings'];
        const clickupSetting = await GlobalSettings.findOne({ key: 'clickupApiKey' }).lean();
        const apiKey = clickupSetting?.value || '';

        if (!apiKey.trim()) {
          return res.status(400).json({ success: false, error: 'ClickUp API Key is not configured in settings.' });
        }

        const clickupData = await new Promise<any>((resolve, reject) => {
          const url = `https://api.clickup.com/api/v2/task/${taskId}?include_subtasks=true`;
          const options = {
            headers: {
              'Authorization': apiKey.trim(),
              'Content-Type': 'application/json',
              'Connection': 'close'
            }
          };
          https.get(url, options, (clickupRes) => {
            let dataStr = '';
            clickupRes.on('data', (chunk) => {
              dataStr += chunk;
            });
            clickupRes.on('end', () => {
              try {
                const parsed = JSON.parse(dataStr);
                parsed.statusCode = clickupRes.statusCode;
                resolve(parsed);
              } catch (e) {
                reject(e);
              }
            });
          }).on('error', (err) => {
            reject(err);
          });
        });

        if (clickupData.statusCode >= 200 && clickupData.statusCode < 300) {
          if (clickupData && clickupData.status && clickupData.status.status) {
            const assigneeName = clickupData.assignees && Array.isArray(clickupData.assignees)
              ? clickupData.assignees.map((a: any) => a.username).join(', ')
              : '';
            const rawDesc = String(clickupData.text_content || clickupData.description || '');
            const productshipCreatorMatch = rawDesc.match(/Created in ProductShip by:\s*\*?\*?([^\n*]+)/i);
            const productshipCreatedBy = productshipCreatorMatch ? productshipCreatorMatch[1].trim() : '';
            const createdBy = productshipCreatedBy || clickupData.creator?.username || '';
            return res.status(200).json({
              success: true,
              data: {
                status: clickupData.status.status,
                subtasksCount: clickupData.subtasks ? clickupData.subtasks.length : 0,
                assignee: assigneeName,
                subtasks: clickupData.subtasks || [],
                name: clickupData.name,
                createdBy,
                hasProductshipCreator: Boolean(productshipCreatedBy)
              }
            });
          }
        }

        return res.status(clickupData.statusCode || 500).json({ success: false, error: clickupData.error || `ClickUp API returned error status ${clickupData.statusCode}` });
      } catch (err: any) {
        console.error('ClickUp sync proxy error:', err);
        return res.status(500).json({ success: false, error: err.message });
      }
    }

    if (action === 'clickup-bulk-sync') {
      try {
        const userId = req.headers['x-user-id'];
        let isAuthenticated = false;
        if (userId) {
          const ConfigSpeaker = modelsMap['speakers'];
          const speaker = await ConfigSpeaker.findOne({ id: userId }).lean();
          if (speaker) {
            isAuthenticated = true;
          }
        }
        if (!isAuthenticated) {
          return res.status(401).json({ success: false, error: 'Unauthorized.' });
        }

        const GlobalSettings = modelsMap['settings'];
        const clickupSetting = await GlobalSettings.findOne({ key: 'clickupApiKey' }).lean();
        const apiKey = clickupSetting?.value || '';
        if (!apiKey.trim()) {
          return res.status(400).json({ success: false, error: 'ClickUp API Key not configured.' });
        }

        const [products, projects, meetings, issues, plans] = await Promise.all([
          modelsMap['products'].find({ taskLink: { $exists: true, $ne: "" } }).lean(),
          modelsMap['projects'].find({ taskLink: { $exists: true, $ne: "" } }).lean(),
          modelsMap['studentMeetings'].find({ taskLink: { $exists: true, $ne: "" } }).lean(),
          modelsMap['dailyIssues'].find({ taskLink: { $exists: true, $ne: "" } }).lean(),
          modelsMap['plans'].find({ link: { $exists: true, $ne: "" } }).lean()
        ]);

        const taskIds = new Set<string>();
        const extractId = (url: string) => {
          if (!url) return null;
          const trimmed = url.trim();
          const match = trimmed.match(/\/t\/(?:h\/)?(?:[a-zA-Z0-9\-]+\/)?([a-zA-Z0-9\-_]{7,12})/);
          if (match) return match[1];
          const endMatch = trimmed.match(/\/([a-zA-Z0-9\-_]{7,12})(?:\?|$)/);
          if (endMatch) return endMatch[1];
          return null;
        };

        [...products, ...projects, ...meetings, ...issues].forEach((item: any) => {
          const tid = extractId(item.taskLink);
          if (tid) taskIds.add(tid);
        });
        plans.forEach((item: any) => {
          const tid = extractId(item.link);
          if (tid) taskIds.add(tid);
        });

        const uniqueTaskIds = Array.from(taskIds);
        if (uniqueTaskIds.length === 0) {
          return res.status(200).json({ success: true, totalScanned: 0, updatedCount: 0 });
        }

        const fetchTaskDetails = async (taskId: string): Promise<any> => {
          try {
            return await new Promise<any>((resolve) => {
              const url = `https://api.clickup.com/api/v2/task/${taskId}?include_subtasks=true`;
              const options = {
                headers: {
                  'Authorization': apiKey.trim(),
                  'Content-Type': 'application/json',
                  'Connection': 'close'
                }
              };
              https.get(url, options, (clickupRes) => {
                let dataStr = '';
                clickupRes.on('data', (chunk) => {
                  dataStr += chunk;
                });
                clickupRes.on('end', () => {
                  try {
                    if (clickupRes.statusCode && clickupRes.statusCode >= 200 && clickupRes.statusCode < 300) {
                      const clickupData = JSON.parse(dataStr);
                      if (clickupData && clickupData.status && clickupData.status.status) {
                        const assigneeName = clickupData.assignees && Array.isArray(clickupData.assignees)
                          ? clickupData.assignees.map((a: any) => a.username).join(', ')
                          : '';
                        resolve({
                          taskId,
                          status: clickupData.status.status,
                          subtasksCount: clickupData.subtasks ? clickupData.subtasks.length : 0,
                          assignee: assigneeName
                        });
                        return;
                      }
                    }
                  } catch (e) { }
                  resolve(null);
                });
              }).on('error', () => {
                resolve(null);
              });
            });
          } catch (e) {
            return null;
          }
        };

        const batchSize = 10;
        const results: any[] = [];
        for (let i = 0; i < uniqueTaskIds.length; i += batchSize) {
          const chunk = uniqueTaskIds.slice(i, i + batchSize);
          const chunkResults = await Promise.all(chunk.map(fetchTaskDetails));
          results.push(...chunkResults);
          await new Promise(r => setTimeout(r, 50));
        }

        const validResults = results.filter(Boolean);
        const statusMap = new Map<string, any>();
        for (const r of validResults) {
          statusMap.set(r.taskId, r);
        }

        const bulkAuditEntries: any[] = [];
        const prepareBulkOps = (items: any[], isPlan: boolean, itemType: string) => {
          const ops: any[] = [];
          for (const item of items) {
            const tid = extractId(isPlan ? item.link : item.taskLink);
            if (tid && statusMap.has(tid)) {
              const data = statusMap.get(tid);
              const oldStatus = String(item.clickupStatus || '').trim();
              const newStatus = String(data.status || '').trim();
              const oldAssignee = String(item.clickupAssignee || '').trim();
              const newAssignee = String(data.assignee || '').trim();

              if (item.id && oldStatus !== newStatus) {
                bulkAuditEntries.push({
                  id: `change-log-bulk-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                  itemId: item.id,
                  fieldName: 'clickupStatus',
                  oldValue: oldStatus,
                  newValue: newStatus,
                  changedBy: 'ClickUp Bulk Sync',
                  changedById: String(userId || 'bulk-sync')
                });
                void dispatchTaskNotifications({
                  workspaceId: item.workspaceId || activeWorkspaceId,
                  type: 'clickup_status_changed',
                  item,
                  itemType,
                  actorName: 'ClickUp Bulk Sync',
                  title: `ClickUp status updated on ${extractTaskTitle(item)}`,
                  preview: `${oldStatus || 'None'} → ${newStatus}`,
                  meta: { oldValue: oldStatus, newValue: newStatus, source: 'bulk-sync' }
                });
              }
              if (item.id && oldAssignee !== newAssignee) {
                bulkAuditEntries.push({
                  id: `change-log-bulk-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                  itemId: item.id,
                  fieldName: 'clickupAssignee',
                  oldValue: oldAssignee,
                  newValue: newAssignee,
                  changedBy: 'ClickUp Bulk Sync',
                  changedById: String(userId || 'bulk-sync')
                });
                void dispatchTaskNotifications({
                  workspaceId: item.workspaceId || activeWorkspaceId,
                  type: 'clickup_assignee_changed',
                  item: { ...item, clickupAssignee: newAssignee || item.clickupAssignee },
                  itemType,
                  actorName: 'ClickUp Bulk Sync',
                  title: `ClickUp assignee updated on ${extractTaskTitle(item)}`,
                  preview: `${oldAssignee || 'Unassigned'} → ${newAssignee || 'Unassigned'}`,
                  meta: { oldValue: oldAssignee, newValue: newAssignee, source: 'bulk-sync' },
                  extraParticipantNames: oldAssignee ? [oldAssignee] : []
                });
              }

              if (item.clickupStatus !== data.status || item.clickupSubtasksCount !== data.subtasksCount || item.clickupAssignee !== data.assignee) {
                ops.push({
                  updateOne: {
                    filter: { _id: item._id },
                    update: {
                      $set: {
                        clickupStatus: data.status,
                        clickupSubtasksCount: data.subtasksCount,
                        clickupAssignee: data.assignee
                      }
                    }
                  }
                });
              }
            }
          }
          return ops;
        };

        const [productOps, projectOps, meetingOps, issueOps, planOps] = [
          prepareBulkOps(products, false, 'products'),
          prepareBulkOps(projects, false, 'projects'),
          prepareBulkOps(meetings, false, 'studentMeetings'),
          prepareBulkOps(issues, false, 'dailyIssues'),
          prepareBulkOps(plans, true, 'plans')
        ];

        await Promise.all([
          productOps.length > 0 ? modelsMap['products'].bulkWrite(productOps) : Promise.resolve(),
          projectOps.length > 0 ? modelsMap['projects'].bulkWrite(projectOps) : Promise.resolve(),
          meetingOps.length > 0 ? modelsMap['studentMeetings'].bulkWrite(meetingOps) : Promise.resolve(),
          issueOps.length > 0 ? modelsMap['dailyIssues'].bulkWrite(issueOps) : Promise.resolve(),
          planOps.length > 0 ? modelsMap['plans'].bulkWrite(planOps) : Promise.resolve(),
          bulkAuditEntries.length > 0 && modelsMap['changeHistories']
            ? modelsMap['changeHistories'].insertMany(bulkAuditEntries)
            : Promise.resolve()
        ]);

        const totalUpdated = productOps.length + projectOps.length + meetingOps.length + issueOps.length + planOps.length;
        return res.status(200).json({ success: true, totalScanned: uniqueTaskIds.length, updatedCount: totalUpdated });
      } catch (err: any) {
        console.error('ClickUp bulk sync error:', err);
        return res.status(500).json({ success: false, error: err.message });
      }
    }

    if (action === 'clickup-register-webhook') {
      try {
        const userId = req.headers['x-user-id'];
        let isAuthenticated = false;
        if (userId) {
          const ConfigSpeaker = modelsMap['speakers'];
          const speaker = await ConfigSpeaker.findOne({ id: userId }).lean();
          if (speaker) isAuthenticated = true;
        }
        const host = req.headers.host || '';
        const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1');
        if (isLocalhost) isAuthenticated = true;

        if (!isAuthenticated) {
          return res.status(401).json({ success: false, error: 'Unauthorized.' });
        }

        const GlobalSettings = modelsMap['settings'];
        const clickupSetting = await GlobalSettings.findOne({ key: 'clickupApiKey' }).lean();
        const apiKey = clickupSetting?.value || '';
        if (!apiKey.trim()) {
          return res.status(200).json({ success: false, error: 'ClickUp API Key not configured. Please save your API key first.' });
        }

        const makeRequest = (url: string, method = 'GET', body?: string): Promise<any> => {
          return new Promise((resolve, reject) => {
            const parsedUrl = new URL(url);
            const headers: Record<string, string> = {
              'Authorization': apiKey.trim(),
              'Connection': 'close'
            };
            if (body) {
              headers['Content-Type'] = 'application/json';
              headers['Content-Length'] = String(Buffer.byteLength(body));
            }
            const options = {
              hostname: parsedUrl.hostname,
              path: parsedUrl.pathname + parsedUrl.search,
              method,
              headers
            };
            const clientReq = https.request(options, (serverRes) => {
              let dataStr = '';
              serverRes.on('data', (chunk) => { dataStr += chunk; });
              serverRes.on('end', () => {
                try {
                  const text = dataStr.trim();
                  const parsed = text ? JSON.parse(text) : {};
                  parsed._statusCode = serverRes.statusCode;
                  resolve(parsed);
                } catch (e) {
                  resolve({ _statusCode: serverRes.statusCode, _raw: dataStr.slice(0, 200) });
                }
              });
            });
            clientReq.on('error', reject);
            if (body) clientReq.write(body);
            clientReq.end();
          });
        };

        // Step 1: Get all team IDs
        const teamsData = await makeRequest('https://api.clickup.com/api/v2/team');
        const teams = teamsData?.teams || [];
        if (teams.length === 0) {
          return res.status(200).json({ success: false, error: 'No ClickUp workspace found for this API key. Please verify your key.' });
        }

        const protocol = req.headers['x-forwarded-proto'] || (isLocalhost ? 'http' : 'https');
        const webhookUrl = `${protocol}://${host}/api/webhook`;
        console.log('[Webhook Register] Target URL:', webhookUrl);

        const registeredWebhooks = [];

        // Loop through all teams and register webhooks
        for (const team of teams) {
          const teamId = team.id;
          console.log(`[Webhook Register] Processing team ${team.name} (${teamId})`);

          // List and delete existing webhooks pointing to our endpoint
          const existingWebhooks = await makeRequest(`https://api.clickup.com/api/v2/team/${teamId}/webhook`);
          const allWebhooks: any[] = existingWebhooks?.webhooks || [];

          for (const w of allWebhooks) {
            if (w.endpoint && w.endpoint.includes('/api/webhook') && w.endpoint.includes(host.split(':')[0])) {
              const deleteResult = await makeRequest(`https://api.clickup.com/api/v2/webhook/${w.id}`, 'DELETE');
              console.log(`[Webhook Register] Deleted old webhook ${w.id} (${w.endpoint}) on team ${teamId}:`, deleteResult._statusCode);
            }
          }

          // Register a fresh webhook
          const registerBody = JSON.stringify({
            endpoint: webhookUrl,
            events: ['taskStatusUpdated', 'taskAssigneeUpdated', 'taskUpdated']
          });

          const registerResult = await makeRequest(
            `https://api.clickup.com/api/v2/team/${teamId}/webhook`,
            'POST',
            registerBody
          );

          console.log(`[Webhook Register] Registration result for team ${teamId}:`, registerResult._statusCode);

          if (registerResult._statusCode >= 200 && registerResult._statusCode < 300) {
            registeredWebhooks.push({ teamId, webhookId: registerResult.id, workspaceName: team.name });
          } else {
            let errMsg = registerResult?.err || registerResult?.error || registerResult?._raw || `ClickUp returned status ${registerResult._statusCode}`;
            if (isLocalhost || (typeof errMsg === 'string' && errMsg.includes('Specified URL not allowed'))) {
              errMsg = `Specified URL not allowed. ClickUp requires a public HTTPS domain (e.g., your deployed Vercel URL or ngrok proxy) and rejects localhost endpoints.`;
            }
            return res.status(200).json({ success: false, error: `Registration failed on workspace "${team.name}": ${errMsg}` });
          }
        }

        return res.status(200).json({ success: true, registeredWebhooks, webhookUrl });

      } catch (err: any) {
        console.error('ClickUp webhook registration error:', err.message);
        return res.status(200).json({ success: false, error: err.message });
      }
    }


    if (action === 'clickup-check-webhook') {
      try {
        const userId = req.headers['x-user-id'];
        let isAuthenticated = false;
        if (userId) {
          const ConfigSpeaker = modelsMap['speakers'];
          const speaker = await ConfigSpeaker.findOne({ id: userId }).lean();
          if (speaker) {
            isAuthenticated = true;
          }
        }
        if (!isAuthenticated) {
          return res.status(401).json({ success: false, error: 'Unauthorized.' });
        }

        const GlobalSettings = modelsMap['settings'];
        const clickupSetting = await GlobalSettings.findOne({ key: 'clickupApiKey' }).lean();
        const apiKey = clickupSetting?.value || '';
        if (!apiKey.trim()) {
          return res.status(200).json({ success: true, registered: false });
        }

        const teamsData = await new Promise<any>((resolve, reject) => {
          const url = 'https://api.clickup.com/api/v2/team';
          const options = {
            headers: {
              'Authorization': apiKey.trim(),
              'Connection': 'close'
            }
          };
          https.get(url, options, (teamRes) => {
            let dataStr = '';
            teamRes.on('data', (chunk) => { dataStr += chunk; });
            teamRes.on('end', () => {
              try {
                resolve(JSON.parse(dataStr));
              } catch (e) {
                reject(e);
              }
            });
          }).on('error', (err) => {
            reject(err);
          });
        });

        const teams = teamsData?.teams || [];
        if (teams.length === 0) {
          return res.status(200).json({ success: true, registered: false });
        }

        const host = req.headers.host || '';
        const protocol = req.headers['x-forwarded-proto'] || 'http';
        const currentWebhookUrl = `${protocol}://${host}/api/webhook`;

        let allRegistered = true;

        for (const team of teams) {
          const teamId = team.id;
          const webhooksData = await new Promise<any>((resolve, reject) => {
            const url = `https://api.clickup.com/api/v2/team/${teamId}/webhook`;
            const options = {
              headers: {
                'Authorization': apiKey.trim(),
                'Connection': 'close'
              }
            };
            https.get(url, options, (webhookRes) => {
              let dataStr = '';
              webhookRes.on('data', (chunk) => {
                dataStr += chunk;
              });
              webhookRes.on('end', () => {
                try {
                  resolve(JSON.parse(dataStr));
                } catch (e) {
                  reject(e);
                }
              });
            }).on('error', (err) => {
              reject(err);
            });
          });

          const hasWebhook = webhooksData?.webhooks?.some((w: any) =>
            w.endpoint === currentWebhookUrl && w.status === 'active'
          ) || false;

          if (!hasWebhook) {
            allRegistered = false;
            break;
          }
        }

        return res.status(200).json({ success: true, registered: allRegistered });
      } catch (err: any) {
        console.error('ClickUp webhook check error:', err);
        return res.status(500).json({ success: false, error: err.message });
      }
    }

    if (action === 'send-product-ship-digest') {
      try {
        const userId = req.headers['x-user-id'];
        let isAuthenticated = false;
        if (userId) {
          const ConfigSpeaker = modelsMap['speakers'];
          const speaker = await ConfigSpeaker.findOne({ id: userId }).lean();
          if (speaker) {
            isAuthenticated = true;
          }
        }
        const host = req.headers.host || '';
        const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
        if (!isAuthenticated && !isLocalhost) {
          return res.status(401).json({ success: false, error: 'Unauthorized.' });
        }

        const { testRecipient } = req.body;

        // 1. Fetch SMTP settings from DB
        const GlobalSettings = modelsMap['settings'];
        const recipientSet = await GlobalSettings.findOne({ key: 'digestRecipient' }).lean();
        const appUrlSet = await GlobalSettings.findOne({ key: 'digestAppUrl' }).lean();
        const smtpHostSet = await GlobalSettings.findOne({ key: 'digestSMTPHost' }).lean();
        const smtpPortSet = await GlobalSettings.findOne({ key: 'digestSMTPPort' }).lean();
        const smtpUserSet = await GlobalSettings.findOne({ key: 'digestSMTPUser' }).lean();
        const smtpPassSet = await GlobalSettings.findOne({ key: 'digestSMTPPass' }).lean();
        const stakeholderTabsSet = await GlobalSettings.findOne({ key: 'stakeholderTabs' }).lean();
        const workspaceNameSet = await GlobalSettings.findOne({ key: 'workspaceName' }).lean();
        const { labelMap: digestStakeholderLabels } = getStakeholderTabsFromSettings(stakeholderTabsSet);
        const digestWorkspaceName = (workspaceNameSet as any)?.value || 'ProductShip';

        const recipient = testRecipient || recipientSet?.value || '';
        const smtpHost = smtpHostSet?.value || '';
        const smtpPort = smtpPortSet?.value || '465';
        const smtpUser = smtpUserSet?.value || '';
        const smtpPass = smtpPassSet?.value || '';

        if (!recipient.trim()) {
          return res.status(400).json({ success: false, error: 'No recipient email specified.' });
        }

        // 2. Fetch Models
        const ProductItemModel = modelsMap['products'];
        const AdminCallModel = modelsMap['adminCalls'];
        const TarunSirMeetingModel = modelsMap['tarunSirMeetings'];
        const AMASessionModel = modelsMap['amaSessions'];
        const DailyIssueModel = modelsMap['dailyIssues'];
        const StudentProjectModel = modelsMap['projects'];
        const ContentItemModel = modelsMap['contentItems'];
        const StudentMeetingModel = modelsMap['studentMeetings'];
        const FeedbackSubmissionModel = modelsMap['feedbackSubmissions'];

        const isCompletedStatusLocal = (status: string | undefined): boolean => {
          const s = (status || '').toLowerCase();
          return ['completed', 'delivered', 'done', 'closed', 'resolved', 'tested', 'used'].includes(s);
        };

        // Fetch parent IDs and sub-collections to align totals with Product Breakdown tabs
        const [
          tarunMeetingsRaw,
          adminCallsRaw,
          amaSessionsRaw,
          allProductFeaturesRaw,
          dailyIssuesRaw,
          projectsRaw,
          contentRaw,
          meetingsRaw
        ] = await Promise.all([
          TarunSirMeetingModel.find({}, 'id').lean(),
          AdminCallModel.find({}, 'id').lean(),
          AMASessionModel.find({}, 'id').lean(),
          ProductItemModel.find({}).lean(),
          DailyIssueModel.find({}).lean(),
          StudentProjectModel.find({}).lean(),
          ContentItemModel.find({}).lean(),
          StudentMeetingModel.find({}).lean()
        ]);

        const tarunIds = new Set(tarunMeetingsRaw.map((item: any) => item.id || String(item._id)));
        const callIds = new Set(adminCallsRaw.map((item: any) => item.id || String(item._id)));
        const amaIds = new Set(amaSessionsRaw.map((item: any) => item.id || String(item._id)));

        const tarunCallsCount = tarunIds.size;
        const weeklyCallsCount = callIds.size;
        const amaCallsCount = amaIds.size;

        const isValidFeature = (item: any): boolean => {
          const itemId = item.id || `prod-db-${item._id}`;
          if (itemId.startsWith('prod-temp-')) return false;
          return true;
        };

        const tarunFeatures = allProductFeaturesRaw.filter((item: any) => {
          if (item.id?.startsWith('prod-ama-') || item.id?.startsWith('prod-call-') || !isValidFeature(item)) return false;
          const notes = item.notes || '';
          if (notes.includes('Tarun Sir Meeting ID:')) {
            const match = notes.match(/Tarun Sir Meeting ID:\s*([^\s,;\]]+)/);
            return !!(match && match[1] && tarunIds.has(match[1]));
          }
          return false;
        });
        const tarunTotal = tarunFeatures.length;
        const tarunPending = tarunFeatures.filter((f: any) => !f.finalReleaseCompleted && !isCompletedStatusLocal(f.status)).length;

        const adminFeatures = allProductFeaturesRaw.filter((item: any) => {
          if (item.id?.startsWith('prod-ama-') || item.id?.startsWith('prod-tarun-') || !isValidFeature(item)) return false;
          const notes = item.notes || '';
          if (notes.includes('Admin Call ID:')) {
            const match = notes.match(/Admin Call ID:\s*([^\s,;\]]+)/);
            return !!(match && match[1] && callIds.has(match[1]));
          }
          return false;
        });
        const adminTotal = adminFeatures.length;
        const adminPending = adminFeatures.filter((f: any) => !f.finalReleaseCompleted && !isCompletedStatusLocal(f.status)).length;

        const amaFeatures = allProductFeaturesRaw.filter((item: any) => {
          if (item.id?.startsWith('prod-call-') || item.id?.startsWith('prod-tarun-') || !isValidFeature(item)) return false;
          const notes = item.notes || '';
          if (notes.includes('AMA Session ID:')) {
            const match = notes.match(/AMA Session ID:\s*([^\s,;\]]+)/);
            return !!(match && match[1] && amaIds.has(match[1]));
          }
          return false;
        });
        const amaTotal = amaFeatures.length;
        const amaPending = amaFeatures.filter((f: any) => !f.finalReleaseCompleted && !isCompletedStatusLocal(f.status)).length;

        const dailyIssuesFiltered = dailyIssuesRaw.filter((item: any) => item.type !== 'Feature Gap' && item.type !== 'Enhancement');
        const issuesTotal = dailyIssuesFiltered.length;
        const issuesPending = dailyIssuesFiltered.filter((item: any) => !item.finalReleaseCompleted && !isCompletedStatusLocal(item.status)).length;

        const activeProducts = allProductFeaturesRaw.filter((item: any) => isValidFeature(item));
        const activeProjects = projectsRaw.filter((item: any) => !item.id?.startsWith('prod-temp-'));
        const activeContent = contentRaw.filter((item: any) => !item.id?.startsWith('prod-temp-'));
        const activeMeetings = meetingsRaw.filter((item: any) => !item.id?.startsWith('prod-temp-'));
        const activeIssues = dailyIssuesRaw.filter((item: any) => !item.id?.startsWith('prod-temp-'));

        const totalTasksList = [
          ...activeProducts,
          ...activeProjects,
          ...activeContent,
          ...activeMeetings,
          ...activeIssues
        ];

        const releasedTotal = totalTasksList.length;
        const releasedCompleted = totalTasksList.filter((item: any) => item.finalReleaseCompleted || isCompletedStatusLocal(item.status)).length;

        // Released in last 30 days — same logic as dashboard releasedInLast30DaysCount
        const thirtyDaysAgoDigest = new Date();
        thirtyDaysAgoDigest.setDate(thirtyDaysAgoDigest.getDate() - 30);
        thirtyDaysAgoDigest.setHours(0, 0, 0, 0);
        const parseReleaseDateLocal = (dateStr: string | undefined): Date | null => {
          if (!dateStr) return null;
          const cleaned = dateStr.trim();
          let iso = cleaned;
          if (/^\d{2}-\d{2}-\d{4}$/.test(cleaned)) {
            const [d, m, y] = cleaned.split('-');
            iso = `${y}-${m}-${d}`;
          } else if (!/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
            try { iso = new Date(cleaned).toISOString().slice(0, 10); } catch { return null; }
          }
          const d = new Date(iso);
          return isNaN(d.getTime()) ? null : d;
        };
        const releasedInLast30DaysCount = totalTasksList.filter((item: any) => {
          if (!item.finalRelease || !item.finalReleaseCompleted) return false;
          const releaseDate = parseReleaseDateLocal(item.finalRelease);
          if (!releaseDate) return false;
          const today = new Date();
          today.setHours(23, 59, 59, 999);
          return releaseDate >= thirtyDaysAgoDigest && releaseDate <= today;
        }).length;

        // Feedback submissions
        const configs = await modelsMap['formConfigs'].find({ enabled: true }).lean();
        const amaConfig = configs.find((c: any) => c.category === 'ama-meetings');
        const adminConfig = configs.find((c: any) => c.category === 'admin-calls');

        const amaRatingFields = amaConfig ? amaConfig.fields.filter((f: any) => f.type === 'rating').map((f: any) => f.id) : [];
        const adminRatingFields = adminConfig ? adminConfig.fields.filter((f: any) => f.type === 'rating').map((f: any) => f.id) : [];

        const [amaSubmissions, adminSubmissions] = await Promise.all([
          FeedbackSubmissionModel.find({ category: 'ama-meetings' }).lean(),
          FeedbackSubmissionModel.find({ category: 'admin-calls' }).lean()
        ]);

        const amaFeedbackCount = amaSubmissions.length;
        const weeklyFeedbackCount = adminSubmissions.length;

        let amaAvgRating: number | null = null;
        if (amaSubmissions.length > 0 && amaRatingFields.length > 0) {
          const scores: number[] = [];
          amaSubmissions.forEach((sub: any) => {
            if (sub.answers) {
              amaRatingFields.forEach((fieldId: string) => {
                const score = Number(sub.answers[fieldId]);
                if (!isNaN(score) && score > 0) {
                  scores.push(score);
                }
              });
            }
          });
          if (scores.length > 0) {
            amaAvgRating = Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1));
          }
        }

        let weeklyAvgRating: number | null = null;
        if (adminSubmissions.length > 0 && adminRatingFields.length > 0) {
          const scores: number[] = [];
          adminSubmissions.forEach((sub: any) => {
            if (sub.answers) {
              adminRatingFields.forEach((fieldId: string) => {
                const score = Number(sub.answers[fieldId]);
                if (!isNaN(score) && score > 0) {
                  scores.push(score);
                }
              });
            }
          });
          if (scores.length > 0) {
            weeklyAvgRating = Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1));
          }
        }

        const getStars = (r: number | null) => {
          if (r === null) return '☆☆☆☆☆';
          const rounded = Math.round(r);
          return '★'.repeat(rounded) + '☆'.repeat(5 - rounded);
        };

        const tarunPercent = tarunTotal > 0 ? Math.round(((tarunTotal - tarunPending) / tarunTotal) * 100) : 100;
        const adminPercent = adminTotal > 0 ? Math.round(((adminTotal - adminPending) / adminTotal) * 100) : 100;
        const amaPercent = amaTotal > 0 ? Math.round(((amaTotal - amaPending) / amaTotal) * 100) : 100;
        const issuesPercent = issuesTotal > 0 ? Math.round(((issuesTotal - issuesPending) / issuesTotal) * 100) : 100;
        const releasedPercent = releasedTotal > 0 ? Math.round((releasedCompleted / releasedTotal) * 100) : 100;
        // Resolve application base URL
        let appUrl = appUrlSet?.value || (process as any).env.APP_URL || '';

        // Fallback to VERCEL_URL if available
        if (!appUrl && (process as any).env.VERCEL_URL) {
          appUrl = `https://${(process as any).env.VERCEL_URL}`;
        }

        // If still not set, default to request headers
        if (!appUrl) {
          const protocol = req.headers['x-forwarded-proto'] || 'http';
          const host = req.headers.host || '';
          appUrl = `${protocol}://${host}`;
        } else {
          // Clean up appUrl to ensure it starts with http:// or https://
          if (!/^https?:\/\//i.test(appUrl)) {
            appUrl = `https://${appUrl}`;
          }
        }

        const isMetricsGood = releasedPercent >= 75;

        const emailHtml = `
          <!--[if mso]>
          <noscript>
              <xml>
                  <o:OfficeDocumentSettings>
                      <o:PixelsPerInch>96</o:PixelsPerInch>
                  </o:OfficeDocumentSettings>
              </xml>
          </noscript>
          <![endif]-->
          <div style="margin: 0; padding: 0; background-color: #f6f9fc; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Google+Sans:wght@400;500;700&display=swap');
              
              body, table, td, th, p, h1, h2, h3, h4, span, a, div {
                font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif !important;
              }
            </style>
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f6f9fc; padding: 20px 10px;">
              <tr>
                <td align="center">
                  <table width="560" cellpadding="0" cellspacing="0" border="0" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.02); overflow: hidden;">
                    
                    <!-- Header Card Border -->
                    <tr>
                      <td style="background-color: #7c3aed; height: 6px; font-size: 0; line-height: 0;">&nbsp;</td>
                    </tr>

                    <!-- Header Content -->
                    <tr>
                      <td style="padding: 24px 30px; border-bottom: 1px solid #f1f5f9;">
                        <table width="100%" cellpadding="0" cellspacing="0" border="0">
                          <tr>
                            <td style="vertical-align: middle;">
                              <span style="font-size: 24px; vertical-align: middle; margin-right: 8px;">🚢</span>
                              <span style="font-size: 20px; font-weight: 800; color: #0f172a; letter-spacing: -0.5px; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; vertical-align: middle;">${digestWorkspaceName}</span>
                            </td>
                            <td align="right" style="vertical-align: middle;">
                              <span style="font-size: 11px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">Sync Digest</span>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>

                    <!-- Greeting & Intro -->
                    <tr>
                      <td style="padding: 30px 30px 15px 30px;">
                        <h3 style="margin: 0 0 12px 0; font-size: 16px; font-weight: 700; color: #1e293b; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">Hello team,</h3>
                        <p style="margin: 0 0 16px 0; font-size: 13px; line-height: 1.6; color: #475569; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                          Here is the summary of product shipments and operational metrics. Please review the digest below:
                        </p>
                      </td>
                    </tr>

                    <!-- Analytics Status Banner UIUX (CSS-driven, no external images) -->
                    <tr>
                      <td style="padding: 0 30px 20px 30px;">
                        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid ${isMetricsGood ? '#bbf7d0' : '#fee2e2'}; border-radius: 12px; background: ${isMetricsGood ? 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)' : 'linear-gradient(135deg, #fff5f5 0%, #fee2e2 100%)'}; background-color: ${isMetricsGood ? '#f0fdf4' : '#fff5f5'}; padding: 20px; box-sizing: border-box;">
                          <tr>
                            <td align="center">
                              <!-- Badge -->
                              <table cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 12px;">
                                <tr>
                                  <td style="background-color: ${isMetricsGood ? '#16a34a' : '#dc2626'}; color: #ffffff; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; padding: 4px 10px; border-radius: 20px; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                                    ${isMetricsGood ? '🟢 Excellent Performance' : '⚠️ Attention Required'}
                                  </td>
                                </tr>
                              </table>
                              
                              <!-- Main Metric Percentage -->
                              <div style="font-size: 48px; font-weight: 800; color: #0f172a; line-height: 1; margin: 4px 0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                                ${releasedPercent}%
                              </div>
                              
                              <!-- Label -->
                              <div style="font-size: 12px; font-weight: 600; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 16px; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                                Overall Task Release Rate
                              </div>

                              <!-- Progress Bar Track -->
                              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: ${isMetricsGood ? '#dcfce7' : '#fecaca'}; border-radius: 10px; height: 10px; overflow: hidden; margin-bottom: 8px;">
                                <tr>
                                  <!-- Progress Bar Fill -->
                                  <td width="${releasedPercent}%" style="background-color: ${isMetricsGood ? '#16a34a' : '#dc2626'}; border-radius: 10px; height: 10px; font-size: 0; line-height: 0;">&nbsp;</td>
                                  <!-- Empty space -->
                                  <td width="${100 - releasedPercent}%" style="font-size: 0; line-height: 0;">&nbsp;</td>
                                </tr>
                              </table>

                              <!-- Released (Total Tasks) stat -->
                              <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 12px; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                                🚀 Released (Total Tasks): <span style="color: ${isMetricsGood ? '#16a34a' : '#dc2626'};">${releasedCompleted} / ${releasedTotal}</span>
                              </div>

                              <!-- Status Description Message -->
                              <div style="font-size: 13px; line-height: 1.5; color: #334155; max-width: 400px; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                                ${isMetricsGood
            ? `Great job! The release rate is above target. Excellent pace of shipping new features and updates.`
            : `System status is warm. Release rate is below target. Action needed to resolve blockers and accelerate pending tasks.`
          }
                              </div>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>

                    <!-- Operations & Weekly Status Table -->
                    <tr>
                      <td style="padding: 15px 30px;">
                        <h4 style="margin: 0 0 12px 0; font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                          📋 Operations Status Log
                        </h4>
                        
                        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden; background-color: #fafbfc;">
                          <!-- Headers -->
                          <tr style="background-color: #f1f5f9;">
                            <th align="left" style="padding: 10px 14px; font-size: 10px; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #e2e8f0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">Category</th>
                            <th align="right" style="padding: 10px 14px; font-size: 10px; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #e2e8f0; width: 120px; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">Unresolved Tasks</th>
                            <th align="right" style="padding: 10px 14px; font-size: 10px; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #e2e8f0; width: 100px; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">Progress</th>
                          </tr>

                          <!-- Stakeholder 1 Row -->
                          <tr>
                            <td align="left" style="padding: 12px 14px; font-size: 12px; font-weight: 600; color: #0f172a; border-bottom: 1px solid #e2e8f0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              ${digestStakeholderLabels['tarun-meetings'] || 'Stakeholder 1'} <span style="font-weight: 400; color: #64748b; font-size: 11px;">(${tarunCallsCount} calls)</span>
                            </td>
                            <td align="right" style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #ea580c; border-bottom: 1px solid #e2e8f0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              ${tarunPending} / ${tarunTotal} pending
                            </td>
                            <td align="right" style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #475569; border-bottom: 1px solid #e2e8f0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              ${tarunPercent}%
                            </td>
                          </tr>

                          <!-- Stakeholder 2 Row -->
                          <tr>
                            <td align="left" style="padding: 12px 14px; font-size: 12px; font-weight: 600; color: #0f172a; border-bottom: 1px solid #e2e8f0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              📞 ${digestStakeholderLabels['admin'] || 'Stakeholder 2'} <span style="font-weight: 400; color: #64748b; font-size: 11px;">(${weeklyCallsCount} calls)</span>
                            </td>
                            <td align="right" style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #ea580c; border-bottom: 1px solid #e2e8f0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              ${adminPending} / ${adminTotal} pending
                            </td>
                            <td align="right" style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #475569; border-bottom: 1px solid #e2e8f0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              ${adminPercent}%
                            </td>
                          </tr>

                          <!-- Stakeholder 3 Row -->
                          <tr>
                            <td align="left" style="padding: 12px 14px; font-size: 12px; font-weight: 600; color: #0f172a; border-bottom: 1px solid #e2e8f0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              🎥 ${digestStakeholderLabels['meetings'] || 'Stakeholder 3'} <span style="font-weight: 400; color: #64748b; font-size: 11px;">(${amaCallsCount} sessions)</span>
                            </td>
                            <td align="right" style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #2563eb; border-bottom: 1px solid #e2e8f0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              ${amaPending} / ${amaTotal} pending
                            </td>
                            <td align="right" style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #475569; border-bottom: 1px solid #e2e8f0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              ${amaPercent}%
                            </td>
                          </tr>

                          <!-- Daily Issues Log -->
                          <tr>
                            <td align="left" style="padding: 12px 14px; font-size: 12px; font-weight: 600; color: #0f172a; border-bottom: 1px solid #e2e8f0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              ⚠️ Daily Issues Log
                            </td>
                            <td align="right" style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #dc2626; border-bottom: 1px solid #e2e8f0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              ${issuesPending} / ${issuesTotal} unresolved
                            </td>
                            <td align="right" style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #475569; border-bottom: 1px solid #e2e8f0; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              ${issuesPercent}%
                            </td>
                          </tr>

                          <!-- Released (Last 30 Days) Row -->
                          <tr style="background-color: #faf5ff;">
                            <td align="left" style="padding: 12px 14px; font-size: 12px; font-weight: 700; color: #7c3aed; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              🚀 Released (Last 30 Days)
                            </td>
                            <td align="right" style="padding: 12px 14px; font-size: 13px; font-weight: 800; color: #7c3aed; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              ${releasedInLast30DaysCount} tasks
                            </td>
                            <td align="right" style="padding: 12px 14px; font-size: 11px; font-weight: 600; color: #a78bfa; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                              &nbsp;
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>

                    <!-- User & Student Feedback Cards -->
                    <tr>
                      <td style="padding: 15px 30px;">
                        <h4 style="margin: 0 0 12px 0; font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                          💬 User & Student Feedback Radar
                        </h4>
                        
                        <table width="100%" cellpadding="0" cellspacing="0" border="0">
                          <tr>
                            <!-- AMA Feedback Card -->
                            <td width="48%" style="vertical-align: top;">
                              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; background-color: #ffffff;">
                                <tr>
                                  <td style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding-bottom: 4px;">
                                    AMA Sessions Rating
                                  </td>
                                </tr>
                                <tr>
                                  <td style="padding-bottom: 6px;">
                                    <span style="font-size: 22px; font-weight: 800; color: #7c3aed; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">${amaAvgRating !== null ? amaAvgRating : '—'}</span>
                                    ${amaAvgRating !== null ? `<span style="font-size: 10px; color: #94a3b8; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">/ 5.0</span>` : ''}
                                    <span style="color: ${amaAvgRating !== null ? '#fbbf24' : '#cbd5e1'}; font-size: 12px; margin-left: 6px; letter-spacing: 1px;">${getStars(amaAvgRating)}</span>
                                  </td>
                                </tr>
                                <tr>
                                  <td style="font-size: 10px; font-weight: 600; color: #475569; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                                    ${amaFeedbackCount} feedback submissions
                                  </td>
                                </tr>
                              </table>
                            </td>

                            <!-- Spacer -->
                            <td width="4%">&nbsp;</td>

                            <!-- Weekly Calls Card -->
                            <td width="48%" style="vertical-align: top;">
                              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; background-color: #ffffff;">
                                <tr>
                                  <td style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding-bottom: 4px;">
                                    Weekly Calls Rating
                                  </td>
                                </tr>
                                <tr>
                                  <td style="padding-bottom: 6px;">
                                    <span style="font-size: 22px; font-weight: 800; color: #7c3aed; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">${weeklyAvgRating !== null ? weeklyAvgRating : '—'}</span>
                                    ${weeklyAvgRating !== null ? `<span style="font-size: 10px; color: #94a3b8; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">/ 5.0</span>` : ''}
                                    <span style="color: ${weeklyAvgRating !== null ? '#fbbf24' : '#cbd5e1'}; font-size: 12px; margin-left: 6px; letter-spacing: 1px;">${getStars(weeklyAvgRating)}</span>
                                  </td>
                                </tr>
                                <tr>
                                  <td style="font-size: 10px; font-weight: 600; color: #475569; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                                    ${weeklyFeedbackCount} feedback submissions
                                  </td>
                                </tr>
                              </table>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>

                    <!-- Call To Action Button -->
                    <tr>
                      <td style="padding: 24px 30px; text-align: center; border-top: 1px solid #f1f5f9; background-color: #fafbfc;">
                        <a href="${appUrl}" style="background-color: #7c3aed; color: #ffffff; text-decoration: none; padding: 10px 24px; border-radius: 6px; font-weight: 700; font-size: 13px; display: inline-block; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; letter-spacing: -0.2px;">
                          Open Product Ship
                        </a>
                      </td>
                    </tr>

                    <!-- Footer Details -->
                    <tr>
                      <td style="background-color: #f1f5f9; padding: 16px 30px; font-size: 10px; color: #94a3b8; text-align: center; font-family: 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.4;">
                        This digest was auto-generated by the internal Product Ship Management Tool.<br>
                        To manage email notifications or view detailed logs, visit the Configuration portal.
                      </td>
                    </tr>

                  </table>
                </td>
              </tr>
            </table>
          </div>
        `;

        let transporter;
        if (smtpHost && smtpUser && smtpPass) {
          transporter = nodemailer.createTransport({
            host: smtpHost,
            port: Number(smtpPort),
            secure: Number(smtpPort) === 465,
            auth: {
              user: smtpUser,
              pass: smtpPass
            }
          });
        } else {
          const testAccount = await nodemailer.createTestAccount();
          transporter = nodemailer.createTransport({
            host: "smtp.ethereal.email",
            port: 587,
            secure: false,
            auth: {
              user: testAccount.user,
              pass: testAccount.pass
            }
          });
        }

        const mailOptions = {
          from: smtpUser ? `Product Ship Console <${smtpUser}>` : 'Product Ship Console <digest@productship.com>',
          to: recipient,
          subject: '🚢 Product Ship Digest — Delivery & Status',
          html: emailHtml
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('Email sent:', info.messageId);

        let testLink = '';
        if (!smtpHost) {
          testLink = nodemailer.getTestMessageUrl(info);
        }

        return res.status(200).json({ success: true, message: 'Email digest sent successfully!', testLink });
      } catch (err: any) {
        console.error('Send email digest error:', err);
        return res.status(500).json({ success: false, error: err.message });
      }
    }

    // 1. Authorization check for write actions
    const isPublicFeedbackSubmit = action === 'create' && type === 'feedbackSubmissions';
    if (!isPublicFeedbackSubmit) {
      const userId = req.headers['x-user-id'];
      const authHeader = String(req.headers.authorization || '');
      let isAuthenticated = false;
      const host = req.headers.host || '';
      const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');

      if (authHeader.startsWith('Bearer ')) {
        const { ctx } = await resolveWorkspaceContext(req, activeWorkspaceId);
        if (ctx) isAuthenticated = true;
      } else if (isLocalhost) {
        isAuthenticated = true;
      } else if (userId) {
        const [speaker, member] = await Promise.all([
          modelsMap['speakers'].findOne(wsScope({ id: userId })).lean(),
          WorkspaceMemberModel.findOne({ workspaceId: activeWorkspaceId, userId }).lean()
        ]);
        if (speaker || member) {
          isAuthenticated = true;
        }
      }
      if (!isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Unauthorized write operation.' });
      }

      // Restrict guest users to ONLY raising feature requests (create dailyIssues) or commenting (create comments)
      if (userId && String(userId).startsWith('guest-')) {
        const isGuestAllowed = action === 'create' && (type === 'dailyIssues' || type === 'comments');
        if (!isGuestAllowed) {
          return res.status(401).json({ success: false, error: 'Unauthorized write operation for Guest users.' });
        }
      }
    }

    const Model = modelsMap[type];
    if (!Model) {
      return res.status(400).json({ success: false, error: `Invalid entity type: ${type}` });
    }

    if (data && typeof data === 'object' && Object.keys(data).some(key => key.startsWith('$'))) {
      return res.status(400).json({ success: false, error: 'MongoDB update operators are not allowed.' });
    }

    if (type === 'dailyIssues' && data && typeof data === 'object') {
      for (const field of [
        'externalSource', 'organizationId', 'environment', 'externalTicketId', 'clickupTaskId',
        'clickupLinkUpdatedAt', 'clickupLinkUpdatedBySource', 'statusUpdatedAt',
        'statusUpdatedBySource', 'coachlmsStatusUpdatedAt', 'coachlmsStatusUpdatedBySource',
        'committedDateUpdatedAt', 'committedDateUpdatedBySource'
      ]) delete data[field];
    }

    // Campaign planning is editable only by users who have edit access.
    if (type === 'campaigns') {
      const campaignUserId = req.headers['x-user-id'];
      const host = req.headers.host || '';
      const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
      if (!isLocalhost) {
        const campaignUser = campaignUserId
          ? await ConfigSpeakerModel.findOne({ id: campaignUserId }).lean() as any
          : null;
        if (!campaignUser || campaignUser.canEdit === false || String(campaignUser.role || '').toLowerCase() === 'guest') {
          return res.status(403).json({ success: false, error: 'Campaigns can only be changed by users with edit access.' });
        }
      }
    }

    try {
      if (action === 'move-directory-contact-group') {
        const { sourceId, targetParentId, categoryId } = data || {};
        if (!sourceId || !targetParentId || !categoryId || sourceId === targetParentId) {
          return res.status(400).json({ success: false, error: 'Valid source, target, and category are required.' });
        }

        const [source, target, sourceChildren, targetChildCount] = await Promise.all([
          Model.findOne({ id: sourceId }).lean(),
          Model.findOne({ id: targetParentId, parentId: { $in: ['', null] } }).lean(),
          Model.find({ parentId: sourceId }).sort({ order: 1, name: 1 }).lean(),
          Model.countDocuments({ parentId: targetParentId })
        ]);
        if (!source || source.parentId) {
          return res.status(409).json({ success: false, error: 'Only a main contact can be moved inside another contact.' });
        }
        if (!target) {
          return res.status(404).json({ success: false, error: 'Destination contact not found.' });
        }

        const operations = [
          {
            updateOne: {
              filter: { id: sourceId, parentId: { $in: ['', null] } },
              update: { $set: { parentId: targetParentId, categoryId, programId: '', cohortId: '', order: targetChildCount } }
            }
          },
          ...sourceChildren.map((child: any, index: number) => ({
            updateOne: {
              filter: { id: child.id, parentId: sourceId },
              update: { $set: { parentId: targetParentId, categoryId, programId: '', cohortId: '', order: targetChildCount + index + 1 } }
            }
          }))
        ];

        const session = await Model.db.startSession();
        try {
          await session.withTransaction(async () => {
            await Model.bulkWrite(operations, { session, ordered: true });
          });
        } finally {
          await session.endSession();
        }
        return res.status(200).json({ success: true, movedCount: operations.length });
      }

      if (type === 'campaigns' && (action === 'create' || action === 'update')) {
        const campaignName = String(data?.name || '').trim();
        const rawFeatures = Array.isArray(data?.features) ? data.features : [];
        const seenFeatureIds = new Set<string>();
        const features = rawFeatures.filter((feature: any) => {
          const featureId = String(feature?.id || '').trim();
          if (!featureId || seenFeatureIds.has(featureId)) return false;
          seenFeatureIds.add(featureId);
          return true;
        });
        if (!campaignName) {
          return res.status(400).json({ success: false, error: 'Campaign name is required.' });
        }
        data.name = campaignName;
        data.features = features;
        if (!Array.isArray(data.activities)) data.activities = [];
      }

      if (action === 'delete-all-completed-notes') {
        const userId = req.headers['x-user-id'];
        await Model.deleteMany({ userId: userId || '', completed: true });
        return res.status(200).json({ success: true });
      }

      if (action === 'restore-all-completed-notes') {
        const userId = req.headers['x-user-id'];
        await Model.updateMany({ userId: userId || '', completed: true }, { $set: { completed: false } });
        return res.status(200).json({ success: true });
      }

      if (action === 'create') {
        let commentSyncParent: any = null;
        if (type === 'comments') {
          const userId = String(req.headers['x-user-id'] || '');
          const authenticatedUser: any = userId && !userId.startsWith('guest-')
            ? await ConfigSpeakerModel.findOne({ id: userId }).lean()
            : null;
          data.authorName = authenticatedUser?.name || (userId.startsWith('guest-') ? userId.slice(6).split('@')[0] : data.authorName);
          data.authorEmail = authenticatedUser?.email || (userId.startsWith('guest-') ? userId.slice(6) : data.authorEmail || '');
          data.source = 'productship';
          data.organizationId = '';
          data.externalCommentId = '';
          data.originEventId = '';
          commentSyncParent = await DailyIssueModel.findOne({ id: data.itemId }).lean();
          data.syncStatus = commentSyncParent?.externalSource === 'coachlms' ? 'pending' : 'local';
        }
        if (type === 'organizations') {
          const orgName = String(data?.name || '').trim();
          if (!orgName) {
            return res.status(400).json({ success: false, error: 'Organization name is required.' });
          }
          const duplicate = await Model.findOne({ name: { $regex: `^${orgName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }).lean();
          if (duplicate) {
            return res.status(409).json({ success: false, error: `An organization named "${orgName}" already exists.` });
          }
          data.name = orgName;
        }
        if (type === 'categories') {
          const categoryName = String(data?.name || '').trim();
          if (!categoryName) {
            return res.status(400).json({ success: false, error: 'Category name is required.' });
          }
          const duplicate = await Model.findOne({ name: { $regex: `^${categoryName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }).lean();
          if (duplicate) {
            return res.status(409).json({ success: false, error: `A category named "${categoryName}" already exists.` });
          }
          data.name = categoryName;
        }
        if (data && typeof data === 'object') {
          data.workspaceId = activeWorkspaceId;
        }
        const newItem = new Model(data);
        await newItem.save();
        if (type === 'comments') {
          try {
            if (commentSyncParent?.externalSource === 'coachlms') {
              await enqueuePortalEvent(commentSyncParent, 'ticket_comment_created', {
                comment: {
                  externalCommentId: newItem.id,
                  content: newItem.content,
                  author: { name: newItem.authorName, email: newItem.authorEmail || null },
                  createdAt: newItem.createdAt.toISOString()
                }
              }, newItem.createdAt, newItem.id);
            }
          } catch (syncError) {
            await newItem.deleteOne();
            console.error('[CoachLMS Sync] Failed to enqueue comment:', syncError);
            throw syncError;
          }

          void (async () => {
            try {
              const itemIdStr = String(newItem.itemId || '');
              const [pDoc, dDoc, spDoc, smDoc, plDoc, ciDoc, priorComments] = await Promise.all([
                commentSyncParent ? Promise.resolve(null) : ProductItemModel.findOne({ id: itemIdStr }).lean(),
                commentSyncParent ? Promise.resolve(commentSyncParent) : DailyIssueModel.findOne({ id: itemIdStr }).lean(),
                StudentProjectModel.findOne({ id: itemIdStr }).lean(),
                StudentMeetingModel.findOne({ id: itemIdStr }).lean(),
                PlanItemModel.findOne({ id: itemIdStr }).lean(),
                ContentItemModel.findOne({ id: itemIdStr }).lean(),
                CommentModel.find({ itemId: itemIdStr, id: { $ne: newItem.id } }, 'authorName').lean() as Promise<any[]>
              ]);
              const parentItem = dDoc || pDoc || spDoc || smDoc || plDoc || ciDoc;
              const parentType = dDoc ? 'dailyIssues' : pDoc ? 'products' : spDoc ? 'projects' : smDoc ? 'studentMeetings' : plDoc ? 'plans' : 'contentItems';
              if (parentItem) {
                const authUser = await resolveAuthenticatedUser(req).catch(() => null);
                await dispatchTaskNotifications({
                  workspaceId: (parentItem as any).workspaceId || activeWorkspaceId,
                  type: 'comment_added',
                  item: parentItem,
                  itemType: parentType,
                  actorUserId: authUser?.id,
                  actorName: newItem.authorName,
                  actorEmail: newItem.authorEmail,
                  title: `${newItem.authorName || 'Someone'} commented on ${extractTaskTitle(parentItem)}`,
                  preview: stripHtmlForPreview(newItem.content),
                  meta: { source: 'productship' },
                  extraParticipantNames: priorComments.map(c => c.authorName)
                });
              }
            } catch (nErr) {
              console.error('[Notifications] comment_added dispatch error:', nErr);
            }
          })();
        }
        const activeTabHeader = String(req.headers['x-active-tab'] || '').trim();
        void resolveAuthenticatedUser(req).then(u => {
          if (u) {
            void recordUserActivity(u.id, {
              workspaceId: activeWorkspaceId,
              tabId: activeTabHeader,
              eventType: 'create',
              detail: `Created ${type}${newItem?.title || newItem?.name ? `: ${newItem.title || newItem.name}` : ''}`
            });
          }
        }).catch(() => null);
        return res.status(201).json({ success: true, item: newItem });
      }

      if (action === 'update') {
        if (!id) return res.status(400).json({ success: false, error: 'ID is required for update' });
        
        // Use key for settings, and id for all other tables (scoped to activeWorkspaceId)
        const query = wsScope(type === 'settings' ? { key: id } : { id });
        const syncBefore: any = type === 'dailyIssues' ? await Model.findOne(query).lean() : null;
        if (syncBefore?.externalSource === 'coachlms') {
          if (data.taskLink !== undefined && String(data.taskLink || '').trim() && !extractClickupTaskId(data.taskLink)) {
            return res.status(400).json({ success: false, error: 'ClickUp link must be a valid HTTPS ClickUp task URL.' });
          }
          if (data.committedDate !== undefined && String(data.committedDate || '').trim() && !parseDate(String(data.committedDate))) {
            return res.status(400).json({ success: false, error: 'Committed Date is invalid.' });
          }
        }

        if (type === 'organizations' && data?.name !== undefined) {
          const orgName = String(data.name).trim();
          if (!orgName) {
            return res.status(400).json({ success: false, error: 'Organization name is required.' });
          }
          const duplicate = await Model.findOne({
            id: { $ne: id },
            name: { $regex: `^${orgName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
          }).lean();
          if (duplicate) {
            return res.status(409).json({ success: false, error: `An organization named "${orgName}" already exists.` });
          }
          data.name = orgName;
        }

        if (type === 'categories' && data?.name !== undefined) {
          const categoryName = String(data.name).trim();
          if (!categoryName) {
            return res.status(400).json({ success: false, error: 'Category name is required.' });
          }
          const duplicate = await Model.findOne({
            id: { $ne: id },
            name: { $regex: `^${categoryName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
          }).lean();
          if (duplicate) {
            return res.status(409).json({ success: false, error: `A category named "${categoryName}" already exists.` });
          }
          data.name = categoryName;
        }

        if (type === 'products') {
          const userId = req.headers['x-user-id'];
          const host = req.headers.host || '';
          const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
          
          if (!isLocalhost) {
            if (!userId) {
              return res.status(401).json({ success: false, error: 'Unauthorized: Missing user credentials.' });
            }
            
            let speaker: any = null;
            if (typeof userId === 'string' && userId.startsWith('guest-')) {
              const guestEmail = userId.replace('guest-', '');
              const guestName = guestEmail.split('@')[0];
              speaker = {
                id: userId,
                name: guestName,
                email: guestEmail,
                role: 'Guest',
                isGuest: true,
                canEdit: false
              };
            } else {
              const ConfigSpeaker = modelsMap['speakers'];
              speaker = await ConfigSpeaker.findOne({ id: userId }).lean() as any;
            }

            if (!speaker) {
              return res.status(401).json({ success: false, error: 'Unauthorized: User profile not found.' });
            }
            
            const existingProduct = await Model.findOne(query).lean() as any;
            if (existingProduct) {
              const userName = (speaker.name || '').toLowerCase().trim();
              const userEmail = (speaker.email || '').toLowerCase().trim();
              const docPoc = (existingProduct.poc || '').toLowerCase().trim();
              const docAssignee = (existingProduct.clickupAssignee || '').toLowerCase().trim();
              
              // Team members registered in ConfigSpeaker (who aren't explicitly denied edit rights) or admins are authorized
              const isAdmin = speaker.isAdmin === true || speaker.role === 'Admin' || speaker.id === 'speaker-1' || userName.includes('tarun');
              const isTeamMember = !speaker.isGuest && speaker.role !== 'Guest' && speaker.canEdit !== false;
              
              const nameParts = userName.split(/\s+/).filter((part: string) => part.length > 2);
              const isPocMatched = !docPoc || 
                (docPoc && nameParts.some((part: string) => docPoc.includes(part))) || 
                (docPoc && docPoc.includes(userName)) ||
                (userEmail && docPoc.includes(userEmail));

              const isAssigneeMatched = docAssignee && (
                nameParts.some((part: string) => docAssignee.includes(part)) ||
                docAssignee.includes(userName) ||
                (userEmail && docAssignee.includes(userEmail))
              );
              
              // Only restrict if someone is explicitly editing the description text
              const isEditingDescription = data && data.description !== undefined && (data.description || '') !== (existingProduct.description || '');
              
              if (isEditingDescription) {
                if (!isAdmin && !isTeamMember && !isPocMatched && !isAssigneeMatched) {
                  return res.status(403).json({ success: false, error: 'Access Denied: You are not authorized as a Point of Contact (POC) to edit this document.' });
                }
              }
            }
          }
        }

        // --- CASCADING UPDATES FOR PROGRAM & COHORT RENAMES ---
        if (type === 'programs' || type === 'cohorts') {
          try {
            const existing = await Model.findOne(query).lean() as any;
            if (existing && existing.name && data && data.name && existing.name !== data.name) {
              const oldName = existing.name;
              const newName = data.name;

              if (type === 'programs') {
                await Promise.all([
                  modelsMap['amaSessions'].updateMany({ program: oldName }, { $set: { program: newName } }),
                  modelsMap['adminCalls'].updateMany({ program: oldName }, { $set: { program: newName } }),
                  modelsMap['tarunSirMeetings'].updateMany({ program: oldName }, { $set: { program: newName } }),
                  modelsMap['featureAdoptions'].updateMany({ program: oldName }, { $set: { program: newName } }),
                  modelsMap['studentMeetings'].updateMany({ product: oldName }, { $set: { product: newName } }),
                  modelsMap['dailyIssues'].updateMany({ product: oldName }, { $set: { product: newName } }),
                  modelsMap['products'].updateMany({ product: oldName }, { $set: { product: newName } }),
                  modelsMap['projects'].updateMany({ product: oldName }, { $set: { product: newName } }),
                  modelsMap['contentItems'].updateMany({ product: oldName }, { $set: { product: newName } })
                ]);
                console.log(`Cascaded Program rename from "${oldName}" to "${newName}"`);
              } else if (type === 'cohorts') {
                await Promise.all([
                  modelsMap['amaSessions'].updateMany({ cohort: oldName }, { $set: { cohort: newName } }),
                  modelsMap['featureAdoptions'].updateMany({ cohort: oldName }, { $set: { cohort: newName } }),
                  modelsMap['studentMeetings'].updateMany({ cohort: oldName }, { $set: { cohort: newName } }),
                  modelsMap['dailyIssues'].updateMany({ cohort: oldName }, { $set: { cohort: newName } })
                ]);
                console.log(`Cascaded Cohort rename from "${oldName}" to "${newName}"`);
              }
            }
          } catch (cascadeErr) {
            console.error('Cascading update failed:', cascadeErr);
          }
        }

        // --- Change Logging System ---
        const loggedTables = ['products', 'plans', 'projects', 'contentItems', 'studentMeetings', 'dailyIssues'];
        if (loggedTables.includes(type) && data) {
          try {
            const existingItem = await Model.findOne(query).lean() as any;
            if (existingItem) {
              const userId = req.headers['x-user-id'];
              let changerName = 'Unknown User';
              if (userId) {
                const ConfigSpeaker = modelsMap['speakers'];
                if (ConfigSpeaker) {
                  const speaker = await ConfigSpeaker.findOne({ id: userId }).lean();
                  if (speaker) {
                    changerName = speaker.name;
                  } else if (String(userId).startsWith('guest-')) {
                    changerName = `Guest (${userId.replace('guest-', '')})`;
                  } else {
                    changerName = String(userId);
                  }
                }
              }
              
              const fieldsToTrack = ['productDeadline', 'uiux', 'review', 'deadline', 'finalRelease', 'poc', 'committedDate', 'clickupStatus', 'clickupAssignee'];
              const ChangeHistory = modelsMap['changeHistories'];
              if (ChangeHistory) {
                for (const field of fieldsToTrack) {
                  if (data[field] !== undefined) {
                    const oldValue = String(existingItem[field] || '').trim();
                    const newValue = String(data[field] || '').trim();
                    if (oldValue !== newValue) {
                      // Deduplicate logs created within 2 seconds
                      const twoSecondsAgo = new Date(Date.now() - 2000);
                      const duplicateLog = await ChangeHistory.findOne({
                        itemId: id,
                        fieldName: field,
                        oldValue,
                        newValue,
                        createdAt: { $gte: twoSecondsAgo }
                      }).lean();

                      if (!duplicateLog) {
                        const logEntry = new ChangeHistory({
                          id: `change-log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                          itemId: id,
                          fieldName: field,
                          oldValue,
                          newValue,
                          changedBy: changerName,
                          changedById: String(userId || '')
                        });
                        await logEntry.save();
                        if (field === 'clickupStatus' || field === 'clickupAssignee') {
                          const authUser = await resolveAuthenticatedUser(req).catch(() => null);
                          const isStatus = field === 'clickupStatus';
                          void dispatchTaskNotifications({
                            workspaceId: existingItem.workspaceId || activeWorkspaceId,
                            type: isStatus ? 'clickup_status_changed' : 'clickup_assignee_changed',
                            item: isStatus
                              ? existingItem
                              : { ...existingItem, clickupAssignee: newValue || existingItem.clickupAssignee },
                            itemType: type,
                            actorUserId: authUser?.id,
                            actorName: changerName,
                            actorEmail: authUser?.email,
                            title: isStatus
                              ? `ClickUp status updated on ${extractTaskTitle(existingItem)}`
                              : `ClickUp assignee updated on ${extractTaskTitle(existingItem)}`,
                            preview: isStatus
                              ? `${oldValue || 'None'} → ${newValue}`
                              : `${oldValue || 'Unassigned'} → ${newValue || 'Unassigned'}`,
                            meta: { oldValue, newValue, source: 'manual-sync' },
                            extraParticipantNames: !isStatus && oldValue ? [oldValue] : []
                          });
                        }
                      }
                    }
                  }
                }
              }
            }
          } catch (logErr) {
            console.error('Audit change logging error:', logErr);
          }
        }
        // ------------------------------
        
        // If updating clickupApiKey or geminiApiKey, check if it is masked
        if (type === 'settings' && (id === 'clickupApiKey' || id === 'geminiApiKey')) {
          if (data && data.value === '••••••••') {
            // Do not overwrite existing settings value with masked symbols
            const existingSetting = await Model.findOne({ key: id }).lean();
            return res.status(200).json({ success: true, item: existingSetting });
          }
        }

        // Bypassing Mongoose immutable flag for createdAt update
        if (data && data.createdAt) {
          try {
            const existingItem = await Model.findOne(query).lean() as any;
            if (existingItem && existingItem.createdAt) {
              const oldTime = new Date(existingItem.createdAt).getTime();
              const newTime = new Date(data.createdAt).getTime();
              if (oldTime !== newTime) {
                await Model.collection.updateOne(
                  query,
                  { $set: { createdAt: new Date(data.createdAt) } }
                );
              }
            }
          } catch (rawErr) {
            console.error('Failed to update raw createdAt timestamp:', rawErr);
          }
        }

        const updatedItem = await Model.findOneAndUpdate(query, data, {
          new: true,
          upsert: true,
          strict: type === 'campaigns',
          runValidators: type === 'campaigns'
        });

        if (type === 'dailyIssues' && syncBefore?.externalSource === 'coachlms' && updatedItem) {
          const queuedEventIds: string[] = [];
          try {
            const after: any = updatedItem.toObject();
            const changedByUser: any = req.headers['x-user-id']
              ? await ConfigSpeakerModel.findOne({ id: req.headers['x-user-id'] }).lean()
              : null;
            const changedBy = {
              name: changedByUser?.name || String(req.headers['x-user-id'] || 'ProductShip User'),
              email: changedByUser?.email || null
            };
            const now = new Date();
            const metadataUpdates: Record<string, unknown> = {};

            if (String(syncBefore.taskLink || '') !== String(after.taskLink || '')) {
              const clickupLink = String(after.taskLink || '').trim() || null;
              const clickupTaskId = clickupLink ? extractClickupTaskId(clickupLink) : null;
              if (!clickupLink || clickupTaskId) {
                const queuedId = await enqueuePortalEvent(after, 'ticket_clickup_link_updated', { clickupLink, clickupTaskId, changedBy }, now);
                if (queuedId) queuedEventIds.push(queuedId);
                metadataUpdates.clickupLinkUpdatedAt = now;
                metadataUpdates.clickupLinkUpdatedBySource = 'productship';
              }
            }

            const statusChanged = String(syncBefore.status || '') !== String(after.status || '') && String(after.status || '').trim();
            const coachlmsStatusChanged = String(syncBefore.coachlmsStatus || '') !== String(after.coachlmsStatus || '') && String(after.coachlmsStatus || '').trim();

            if (coachlmsStatusChanged) {
              const statusToSend = mapStatusForCoachLmsOutbound(after, after.coachlmsStatus);
              metadataUpdates.coachlmsStatus = statusToSend;
              metadataUpdates.coachlmsStatusUpdatedAt = now;
              metadataUpdates.coachlmsStatusUpdatedBySource = 'productship';

              const queuedId = await enqueuePortalEvent(after, 'ticket_status_updated', { status: statusToSend, changedBy }, now);
              if (queuedId) queuedEventIds.push(queuedId);
            }

            if (statusChanged) {
              metadataUpdates.statusUpdatedAt = now;
              metadataUpdates.statusUpdatedBySource = 'productship';
            }

            if (String(syncBefore.committedDate || '') !== String(after.committedDate || '')) {
              const parsedCommittedDate = after.committedDate ? parseDate(String(after.committedDate)) : null;
              const deadline = parsedCommittedDate
                ? new Date(Date.UTC(parsedCommittedDate.getUTCFullYear(), parsedCommittedDate.getUTCMonth(), parsedCommittedDate.getUTCDate())).toISOString()
                : null;
              const queuedId = await enqueuePortalEvent(after, 'ticket_deadline_updated', { deadline, changedBy }, now);
              if (queuedId) queuedEventIds.push(queuedId);
              metadataUpdates.committedDateUpdatedAt = now;
              metadataUpdates.committedDateUpdatedBySource = 'productship';
            }

            if (Object.keys(metadataUpdates).length > 0) {
              await DailyIssueModel.updateOne({ id }, { $set: metadataUpdates });
              Object.assign(updatedItem, metadataUpdates);
            }
          } catch (syncError) {
            await WebhookOutboxModel.deleteMany({ eventId: { $in: queuedEventIds } }).catch(() => undefined);
            await DailyIssueModel.updateOne({ id }, {
              $set: {
                taskLink: syncBefore.taskLink || '',
                status: syncBefore.status || '',
                coachlmsStatus: syncBefore.coachlmsStatus || '',
                committedDate: syncBefore.committedDate || '',
                clickupLinkUpdatedAt: syncBefore.clickupLinkUpdatedAt,
                clickupLinkUpdatedBySource: syncBefore.clickupLinkUpdatedBySource || '',
                statusUpdatedAt: syncBefore.statusUpdatedAt,
                statusUpdatedBySource: syncBefore.statusUpdatedBySource || '',
                coachlmsStatusUpdatedAt: syncBefore.coachlmsStatusUpdatedAt,
                coachlmsStatusUpdatedBySource: syncBefore.coachlmsStatusUpdatedBySource || '',
                committedDateUpdatedAt: syncBefore.committedDateUpdatedAt,
                committedDateUpdatedBySource: syncBefore.committedDateUpdatedBySource || ''
              }
            }).catch(() => undefined);
            console.error('[CoachLMS Sync] Failed to enqueue ticket update:', syncError);
            throw syncError;
          }
        }

        const activeTabHeader = String(req.headers['x-active-tab'] || '').trim();
        void resolveAuthenticatedUser(req).then(u => {
          if (u) {
            void recordUserActivity(u.id, {
              workspaceId: activeWorkspaceId,
              tabId: activeTabHeader,
              eventType: 'update',
              detail: `Updated ${type}${updatedItem?.title || updatedItem?.name ? `: ${updatedItem.title || updatedItem.name}` : ''}`
            });
          }
        }).catch(() => null);

        return res.status(200).json({ success: true, item: updatedItem });
      }

      if (action === 'delete') {
        if (!id) return res.status(400).json({ success: false, error: 'ID is required for delete' });

        let actorName = '';
        if (type !== 'stickyNotes' && type !== 'comments') {
          const reqUserId = String(req.headers['x-user-id'] || '').trim();
          const host = req.headers.host || '';
          const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
          if (reqUserId) {
            if (reqUserId.startsWith('guest-')) {
              return res.status(403).json({ success: false, error: 'Delete is restricted to Admin users.' });
            }
            const actor = await ConfigSpeakerModel.findOne({ id: reqUserId }).lean() as any;
            if (actor) actorName = actor.name || '';
            if (actor && actor.isAdmin === false) {
              return res.status(403).json({ success: false, error: 'Delete is restricted to Admin users.' });
            }
            if (!isLocalhost && !actor) {
              return res.status(403).json({ success: false, error: 'Delete is restricted to Admin users.' });
            }
          } else if (!isLocalhost) {
            return res.status(403).json({ success: false, error: 'Delete is restricted to Admin users.' });
          }
        }
        
        // Use key for settings, and id for all other tables (scoped to activeWorkspaceId)
        const query = wsScope(type === 'settings' ? { key: id } : { id });
        if (type === 'organizations') {
          await modelsMap['categories'].updateMany({ organizationId: id }, { $set: { organizationId: '' } });
        }
        if (type === 'categories') {
          await Promise.all([
            modelsMap['programs'].updateMany({ categoryId: id }, { $set: { categoryId: '' } }),
            modelsMap['adminCalls'].updateMany({ categoryId: id }, { $set: { categoryId: '' } }),
            modelsMap['tarunSirMeetings'].updateMany({ categoryId: id }, { $set: { categoryId: '' } })
          ]);
        }
        if (SOFT_DELETE_TYPES.has(type) && !data?.permanent) {
          await Model.findOneAndUpdate(query, {
            $set: {
              isDeleted: true,
              deletedAt: new Date().toISOString(),
              deletedBy: actorName
            }
          });
          return res.status(200).json({ success: true, softDeleted: true });
        }
        await Model.findOneAndDelete(query);
        return res.status(200).json({ success: true });
      }

      if (action === 'restore') {
        if (!id) return res.status(400).json({ success: false, error: 'ID is required for restore' });
        if (!SOFT_DELETE_TYPES.has(type)) {
          return res.status(400).json({ success: false, error: 'Restore is not supported for this entity type' });
        }
        await Model.findOneAndUpdate({ id }, {
          $set: {
            isDeleted: false,
            deletedAt: '',
            deletedBy: ''
          }
        });
        return res.status(200).json({ success: true });
      }

      if (action === 'batch-import') {
        if (!Array.isArray(data)) {
          return res.status(400).json({ success: false, error: 'Batch import data must be an array' });
        }
        // Insert many (skipping duplicates where id matches)
        const operations = data.map((item: any) => ({
          updateOne: {
            filter: { id: item.id },
            update: { $set: item },
            upsert: true
          }
        }));
        await Model.bulkWrite(operations);
        return res.status(200).json({ success: true });
      }

      return res.status(400).json({ success: false, error: `Invalid action: ${action}` });
    } catch (err: any) {
      console.error(`POST (${action}) error:`, err);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  res.setHeader('Allow', ['GET', 'POST']);
  return res.status(405).json({ success: false, error: `Method ${method} Not Allowed` });
}
