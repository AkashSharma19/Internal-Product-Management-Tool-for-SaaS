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
  DirectoryContactModel,
  StickyNoteModel,
  FeedbackFormConfigModel,
  FeedbackSubmissionModel,
  CommentModel,
  WebhookInboxModel,
  WebhookOutboxModel,
  ChangeHistoryModel,
  RepoTabModel,
  RepoDocModel,
  ChallengeModel,
  CampaignModel,
  FeedbackAnalysisModel,
  ReleaseNoteModel,
  PublicDocViewModel,
  UserModel,
  WorkspaceModel,
  WorkspaceMemberModel
} from './models.js';

export const DEFAULT_WORKSPACE_ID = 'ws-default';
export const DEFAULT_WORKSPACE_NAME = 'Coach ecosystem';
export const DEFAULT_WORKSPACE_SLUG = 'coach-ecosystem';
export const MAX_OWNED_WORKSPACES_PER_USER = 2;

export const toWorkspaceSlug = (name: string): string => {
  const base = String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `ws-${Date.now()}`;
};

export const withWorkspaceFilter = (filter: Record<string, any> = {}, workspaceId: string = DEFAULT_WORKSPACE_ID): Record<string, any> => {
  const ws = workspaceId || DEFAULT_WORKSPACE_ID;
  const wsCond = ws === DEFAULT_WORKSPACE_ID
    ? { $or: [{ workspaceId: DEFAULT_WORKSPACE_ID }, { workspaceId: { $exists: false } }] }
    : { workspaceId: ws };

  if (!filter || Object.keys(filter).length === 0) {
    return wsCond;
  }
  return { $and: [filter, wsCond] };
};

const TENANT_MODELS: any[] = [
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
  DirectoryContactModel,
  StickyNoteModel,
  FeedbackFormConfigModel,
  FeedbackSubmissionModel,
  CommentModel,
  WebhookInboxModel,
  WebhookOutboxModel,
  ChangeHistoryModel,
  RepoTabModel,
  RepoDocModel,
  ChallengeModel,
  CampaignModel,
  FeedbackAnalysisModel,
  ReleaseNoteModel,
  PublicDocViewModel
];

let migrationPromise: Promise<void> | null = null;

export const ensureDefaultWorkspaceMigrated = async (): Promise<void> => {
  if (!migrationPromise) {
    migrationPromise = runDefaultWorkspaceMigration().catch(err => {
      migrationPromise = null;
      throw err;
    });
  }
  return migrationPromise;
};

const runDefaultWorkspaceMigration = async (): Promise<void> => {
  // 1. Drop legacy global unique index on GlobalSettings.key if present
  try {
    const indexes = await GlobalSettingsModel.collection.indexes();
    const legacyKeyIdx = indexes.find((idx: any) => idx.name === 'key_1' && idx.unique);
    if (legacyKeyIdx) {
      await GlobalSettingsModel.collection.dropIndex('key_1');
    }
  } catch {
    // Ignore if collection does not exist yet
  }

  // 2. Backfill workspaceId = 'ws-default' on any legacy records missing workspaceId
  await Promise.all(
    TENANT_MODELS.map(model =>
      model.updateMany(
        { workspaceId: { $exists: false } },
        { $set: { workspaceId: DEFAULT_WORKSPACE_ID } }
      ).catch(() => null)
    )
  );

  // 3. Ensure default workspace "Coach ecosystem" exists
  const existingWs = await WorkspaceModel.findOne({ id: DEFAULT_WORKSPACE_ID }).lean();
  const speakers: any[] = await ConfigSpeakerModel.find(withWorkspaceFilter({}, DEFAULT_WORKSPACE_ID)).lean();
  const primaryAdmin = speakers.find(s => s.id === 'speaker-1')
    || speakers.find(s => s.isAdmin !== false && s.email)
    || speakers[0];

  const ownerUserId = primaryAdmin?.id || 'user-default-owner';

  if (!existingWs) {
    const logoSetting: any = await GlobalSettingsModel.findOne(withWorkspaceFilter({ key: 'workspaceLogoUrl' }, DEFAULT_WORKSPACE_ID)).lean();
    await WorkspaceModel.create({
      id: DEFAULT_WORKSPACE_ID,
      name: DEFAULT_WORKSPACE_NAME,
      slug: DEFAULT_WORKSPACE_SLUG,
      logoUrl: logoSetting?.value || '',
      ownerUserId
    });
    await GlobalSettingsModel.updateOne(
      { workspaceId: DEFAULT_WORKSPACE_ID, key: 'workspaceName' },
      { $set: { workspaceId: DEFAULT_WORKSPACE_ID, key: 'workspaceName', value: DEFAULT_WORKSPACE_NAME } },
      { upsert: true }
    );
  }

  // 4. Convert existing ConfigSpeaker records into global Users + WorkspaceMembers on ws-default
  for (const sp of speakers) {
    const email = String(sp.email || '').trim().toLowerCase();
    if (!email) continue;

    let user: any = await UserModel.findOne({ email }).lean();
    if (!user) {
      user = await UserModel.create({
        id: sp.id || `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        email,
        name: sp.name || email.split('@')[0],
        avatarUrl: '',
        lastActiveWorkspaceId: DEFAULT_WORKSPACE_ID
      });
    }

    const isOwner = sp.id === ownerUserId;
    const isAdmin = isOwner || sp.isAdmin !== false;
    await WorkspaceMemberModel.updateOne(
      { workspaceId: DEFAULT_WORKSPACE_ID, userId: user.id },
      {
        $setOnInsert: {
          id: `mem-${DEFAULT_WORKSPACE_ID}-${user.id}`,
          workspaceId: DEFAULT_WORKSPACE_ID,
          userId: user.id,
          email,
          name: sp.name || user.name,
          role: isOwner ? 'owner' : isAdmin ? 'admin' : 'member',
          isAdmin,
          allowedTabs: Array.isArray(sp.allowedTabs) ? sp.allowedTabs : null,
          allowedClickupStatuses: Array.isArray(sp.allowedClickupStatuses) ? sp.allowedClickupStatuses : [],
          joinedAt: new Date()
        }
      },
      { upsert: true }
    );
  }
};

export const seedNewWorkspaceDefaults = async (
  workspaceId: string,
  workspaceName: string,
  ownerUser: { id: string; name: string; email: string }
): Promise<void> => {
  const defaultStatuses = [
    { id: `st-${workspaceId}-1`, workspaceId, label: 'Product', color: '#8b5cf6', order: 0 },
    { id: `st-${workspaceId}-2`, workspaceId, label: 'In Design', color: '#ec4899', order: 1 },
    { id: `st-${workspaceId}-3`, workspaceId, label: 'Development', color: '#3b82f6', order: 2 },
    { id: `st-${workspaceId}-4`, workspaceId, label: 'Released', color: '#10b981', order: 3 },
    { id: `st-${workspaceId}-5`, workspaceId, label: 'Closed', color: '#64748b', order: 4 }
  ];
  await ConfigStatusModel.insertMany(defaultStatuses).catch(() => null);

  const defaultStakeholderTabs = [
    { id: 'tarun-meetings', label: 'Stakeholder 1', color: '#ef4444', legacyKey: 'tarun', order: 0 },
    { id: 'admin', label: 'Stakeholder 2', color: '#3b82f6', legacyKey: 'admin', order: 1 },
    { id: 'meetings', label: 'Stakeholder 3', color: '#8b5cf6', legacyKey: 'student', order: 2 }
  ];

  await GlobalSettingsModel.insertMany([
    { workspaceId, key: 'workspaceName', value: workspaceName },
    { workspaceId, key: 'stakeholderTabs', value: JSON.stringify(defaultStakeholderTabs) },
    { workspaceId, key: 'workingDays', value: JSON.stringify([1, 2, 3, 4, 5]) },
    { workspaceId, key: 'workingHoursPerDay', value: '8' }
  ]).catch(() => null);

  await ConfigSpeakerModel.updateOne(
    { workspaceId, email: ownerUser.email },
    {
      $setOnInsert: {
        id: ownerUser.id,
        workspaceId,
        name: ownerUser.name,
        email: ownerUser.email,
        role: 'Workspace Owner',
        isAdmin: true,
        allowedTabs: null,
        allowedClickupStatuses: []
      }
    },
    { upsert: true }
  );
};
