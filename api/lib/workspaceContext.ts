import https from 'https';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { UserModel, WorkspaceModel, WorkspaceMemberModel } from './models.js';
import { DEFAULT_WORKSPACE_ID, ensureDefaultWorkspaceMigrated } from './tenantScope.js';

export interface SessionPayload {
  userId: string;
  email: string;
  exp: number;
}

export interface WorkspaceAuthContext {
  userId: string;
  email: string;
  name: string;
  workspaceId: string;
  workspaceName: string;
  workspaceSlug: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
  isAdmin: boolean;
  allowedTabs: string[] | null;
  isLocalhostDev: boolean;
}

const getSessionSecret = (): string =>
  process.env.SESSION_SECRET || process.env.JWT_SECRET || 'productship-multi-ws-secret-v1';

export const signSessionToken = (payload: { userId: string; email: string }): string => {
  const full: SessionPayload = {
    userId: payload.userId,
    email: payload.email.toLowerCase(),
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000
  };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
};

export const verifySessionToken = (token: string | undefined | null): SessionPayload | null => {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded?.userId || !decoded?.email || (decoded.exp && decoded.exp < Date.now())) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
};

export const verifyGoogleIdToken = async (
  credential: string
): Promise<{ email: string; name: string; picture: string; sub: string } | null> => {
  if (!credential) return null;
  return new Promise((resolve) => {
    const url = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`;
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          if (res.statusCode !== 200) return resolve(null);
          const parsed = JSON.parse(data);
          if (!parsed?.email || parsed.email_verified === 'false') return resolve(null);
          const configuredClientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '';
          if (configuredClientId && parsed.aud && parsed.aud !== configuredClientId) {
            return resolve(null);
          }
          resolve({
            email: String(parsed.email).toLowerCase().trim(),
            name: String(parsed.name || parsed.email.split('@')[0]),
            picture: String(parsed.picture || ''),
            sub: String(parsed.sub || '')
          });
        } catch {
          resolve(null);
        }
      });
    }).on('error', () => resolve(null));
  });
};

export const isLocalhostRequest = (req: any): boolean => {
  const host = String(req?.headers?.host || '');
  return host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
};

export const resolveAuthenticatedUser = async (req: any): Promise<any | null> => {
  await ensureDefaultWorkspaceMigrated();
  const authHeader = String(req?.headers?.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    const session = verifySessionToken(authHeader.slice(7).trim());
    if (session) {
      const user = await UserModel.findOne({ id: session.userId }).lean();
      if (user) return user;
    }
  }

  const headerUserId = String(req?.headers?.['x-user-id'] || '').trim();
  if (headerUserId) {
    const user = await UserModel.findOne({ id: headerUserId }).lean();
    if (user) return user;
  }

  if (isLocalhostRequest(req)) {
    const defaultMember: any = await WorkspaceMemberModel.findOne({ workspaceId: DEFAULT_WORKSPACE_ID, isAdmin: true }).lean()
      || await WorkspaceMemberModel.findOne({ workspaceId: DEFAULT_WORKSPACE_ID }).lean();
    if (defaultMember) {
      const u = await UserModel.findOne({ id: defaultMember.userId }).lean();
      if (u) return u;
    }
    return {
      id: 'user-default-owner',
      email: 'dev@localhost',
      name: 'Local Admin',
      avatarUrl: ''
    };
  }
  return null;
};

export const resolveWorkspaceContext = async (
  req: any,
  requestedWorkspaceParam?: string
): Promise<{ ctx?: WorkspaceAuthContext; errorStatus?: number; errorMessage?: string }> => {
  await ensureDefaultWorkspaceMigrated();
  const user = await resolveAuthenticatedUser(req);
  if (!user) {
    return { errorStatus: 401, errorMessage: 'Unauthorized: please sign in with Google.' };
  }

  const rawWs = (
    requestedWorkspaceParam ||
    String(req?.headers?.['x-workspace-id'] || '') ||
    DEFAULT_WORKSPACE_ID
  ).trim();

  const workspace: any = await WorkspaceModel.findOne({
    $or: [{ id: rawWs }, { slug: rawWs.toLowerCase() }]
  }).lean();

  if (!workspace) {
    return { errorStatus: 404, errorMessage: 'Workspace not found.' };
  }

  const membership: any = await WorkspaceMemberModel.findOne({
    workspaceId: workspace.id,
    userId: user.id
  }).lean();

  if (!membership && !isLocalhostRequest(req)) {
    return { errorStatus: 403, errorMessage: 'You do not have access to this workspace.' };
  }

  const role = (membership?.role || (isLocalhostRequest(req) ? 'owner' : 'member')) as WorkspaceAuthContext['role'];
  const isAdmin = membership ? Boolean(membership.isAdmin || role === 'owner' || role === 'admin') : isLocalhostRequest(req);

  return {
    ctx: {
      userId: user.id,
      email: user.email,
      name: user.name,
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      workspaceSlug: workspace.slug,
      role,
      isAdmin,
      allowedTabs: Array.isArray(membership?.allowedTabs) ? membership.allowedTabs : null,
      isLocalhostDev: isLocalhostRequest(req)
    }
  };
};
