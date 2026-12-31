import {
  NotificationModel,
  WorkspaceModel,
  WorkspaceMemberModel,
  ConfigSpeakerModel,
  UserModel
} from './models.js';
import { DEFAULT_WORKSPACE_ID } from './tenantScope.js';

export type NotificationType =
  | 'comment_added'
  | 'clickup_status_changed'
  | 'clickup_assignee_changed';

export const extractTaskTitle = (item: any): string => {
  if (!item) return 'Untitled Task';
  return String(
    item.feature ||
    item.title ||
    item.issues ||
    item.summary ||
    item.topic ||
    item.module ||
    item.name ||
    'Untitled Task'
  ).trim();
};

export const stripHtmlForPreview = (raw: string, maxLen = 110): string => {
  const plain = String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= maxLen) return plain;
  return `${plain.slice(0, maxLen - 1).trimEnd()}…`;
};

const splitNames = (raw: any): string[] =>
  String(raw || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

export interface DispatchNotificationInput {
  workspaceId?: string;
  type: NotificationType;
  item: any;
  itemType?: string;
  actorUserId?: string;
  actorName?: string;
  actorEmail?: string;
  title: string;
  preview?: string;
  meta?: {
    oldValue?: string;
    newValue?: string;
    source?: string;
  };
  extraParticipantNames?: string[];
}

/**
 * Resolves task stakeholders + all workspace owners and inserts NotificationModel records.
 * Workspace owners always receive every notification in their workspace (excluding self-actions).
 */
export const dispatchTaskNotifications = async (input: DispatchNotificationInput): Promise<void> => {
  try {
    const item = input.item;
    if (!item?.id) return;

    const workspaceId = String(input.workspaceId || item.workspaceId || DEFAULT_WORKSPACE_ID).trim() || DEFAULT_WORKSPACE_ID;

    const [wsDoc, members, speakers] = await Promise.all([
      WorkspaceModel.findOne({ id: workspaceId }).lean() as Promise<any>,
      WorkspaceMemberModel.find({ workspaceId }).lean() as Promise<any[]>,
      ConfigSpeakerModel.find({ workspaceId }).lean() as Promise<any[]>
    ]);

    // Build lookup maps for workspace members by lowercase email and lowercase name
    const memberByUserId = new Map<string, any>();
    const memberByEmail = new Map<string, any>();
    const memberByName = new Map<string, any>();

    for (const m of members) {
      if (m.userId) memberByUserId.set(String(m.userId), m);
      if (m.email) memberByEmail.set(String(m.email).trim().toLowerCase(), m);
      if (m.name) memberByName.set(String(m.name).trim().toLowerCase(), m);
    }

    // Also map speaker names -> speaker emails -> workspace members
    const speakerEmailsByName = new Map<string, string[]>();
    for (const sp of speakers) {
      const spName = String(sp.name || '').trim().toLowerCase();
      if (!spName) continue;
      const emails = String(sp.email || '')
        .split(',')
        .map(e => e.trim().toLowerCase())
        .filter(Boolean);
      if (emails.length > 0) {
        speakerEmailsByName.set(spName, emails);
      }
    }

    const recipients = new Map<string, { userId: string; email: string }>();
    const addRecipient = (userId: string, email = '') => {
      const cleanId = String(userId || '').trim();
      if (!cleanId) return;
      if (!recipients.has(cleanId)) {
        recipients.set(cleanId, { userId: cleanId, email: String(email || '').trim().toLowerCase() });
      }
    };

    // 1. Always include workspace owner(s) so they see every notification
    if (wsDoc?.ownerUserId) {
      const ownerMem = memberByUserId.get(String(wsDoc.ownerUserId));
      if (ownerMem) {
        addRecipient(ownerMem.userId, ownerMem.email);
      } else {
        const ownerUser: any = await UserModel.findOne({ id: String(wsDoc.ownerUserId) }).lean();
        addRecipient(String(wsDoc.ownerUserId), ownerUser?.email || '');
      }
    }
    for (const m of members) {
      if (m.role === 'owner' && m.userId) {
        addRecipient(m.userId, m.email);
      }
    }

    // 2. Include task stakeholders (Feature Owner, Milestone POCs, ClickUp Assignees, extra participants)
    const candidateNames = new Set<string>([
      ...splitNames(item.poc),
      ...splitNames(item.productDeadlinePoc),
      ...splitNames(item.uiuxPoc),
      ...splitNames(item.reviewPoc),
      ...splitNames(item.deadlinePoc),
      ...splitNames(item.finalReleasePoc),
      ...splitNames(item.clickupAssignee),
      ...(input.extraParticipantNames || []).flatMap(splitNames)
    ]);

    for (const rawName of candidateNames) {
      const key = rawName.toLowerCase();
      const byName = memberByName.get(key);
      if (byName?.userId) {
        addRecipient(byName.userId, byName.email);
        continue;
      }
      const byEmail = memberByEmail.get(key);
      if (byEmail?.userId) {
        addRecipient(byEmail.userId, byEmail.email);
        continue;
      }
      const spEmails = speakerEmailsByName.get(key) || [];
      for (const em of spEmails) {
        const m = memberByEmail.get(em);
        if (m?.userId) {
          addRecipient(m.userId, m.email);
        }
      }
    }

    // 3. Exclude the actor who triggered this event (avoid self-notifications)
    const actorIdClean = String(input.actorUserId || '').trim();
    const actorEmailClean = String(input.actorEmail || '').trim().toLowerCase();
    const actorNameClean = String(input.actorName || '').trim().toLowerCase();

    if (actorIdClean) recipients.delete(actorIdClean);
    if (actorEmailClean) {
      const actorMem = memberByEmail.get(actorEmailClean);
      if (actorMem?.userId) recipients.delete(String(actorMem.userId));
    }
    if (actorNameClean) {
      const actorMem = memberByName.get(actorNameClean);
      if (actorMem?.userId) recipients.delete(String(actorMem.userId));
    }

    if (recipients.size === 0) return;

    const itemTitle = extractTaskTitle(item);
    const docs = Array.from(recipients.values()).map(r => ({
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      workspaceId,
      recipientUserId: r.userId,
      recipientEmail: r.email,
      type: input.type,
      itemId: String(item.id),
      itemTitle,
      itemType: String(input.itemType || 'products'),
      actorName: String(input.actorName || '').trim(),
      title: input.title,
      preview: String(input.preview || '').trim(),
      meta: {
        oldValue: String(input.meta?.oldValue || ''),
        newValue: String(input.meta?.newValue || ''),
        source: String(input.meta?.source || '')
      },
      isRead: false,
      readAt: null
    }));

    await NotificationModel.insertMany(docs);
  } catch (err: any) {
    console.error('[Notifications] Failed to dispatch notifications:', err?.message || err);
  }
};
