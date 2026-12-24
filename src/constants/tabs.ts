export interface AppTabItem {
  id: string;
  label: string;
}

export interface AppTabGroup {
  title: string;
  items: AppTabItem[];
}

export const APP_TAB_GROUPS: AppTabGroup[] = [
  {
    title: 'Overview & Planning',
    items: [
      { id: 'dashboard', label: 'Dashboard' },
      { id: 'my-tasks', label: 'My Tasks' },
      { id: 'plan', label: 'Sprint Planning' },
      { id: 'calendar', label: 'Calendar View' },
      { id: 'analytics', label: 'Analytics' }
    ]
  },
  {
    title: 'Product & Intake',
    items: [
      { id: 'product-wise', label: 'Product Breakdown' },
      { id: 'feature-requests', label: 'Requested Features' },
      { id: 'issues', label: 'Daily Needs' },
      { id: 'challenges', label: 'Challenges Tracker' },
      { id: 'campaigns', label: 'Campaign Builder' },
      { id: 'repository', label: 'Repository' }
    ]
  },
  {
    title: 'Meetings & People',
    items: [
      { id: 'tarun-meetings', label: 'Stakeholder 1' },
      { id: 'admin', label: 'Stakeholder 2' },
      { id: 'meetings', label: 'Stakeholder 3' },
      { id: 'projects', label: 'Student Projects' },
      { id: 'team', label: 'Team' },
      { id: 'contacts', label: 'Contacts Directory' }
    ]
  },
  {
    title: 'System Settings',
    items: [
      { id: 'deleted', label: 'Deleted' },
      { id: 'config', label: 'Configuration' }
    ]
  }
];

export const ALL_APP_TAB_IDS: string[] = APP_TAB_GROUPS.flatMap(g => g.items.map(i => i.id));

export const toDisplayTaskId = (id: string): string => {
  if (!id) return id;
  if (id.startsWith('prod-tarun-')) return `prod-sh1-${id.slice('prod-tarun-'.length)}`;
  if (id.startsWith('prod-call-')) return `prod-sh2-${id.slice('prod-call-'.length)}`;
  if (id.startsWith('prod-ama-')) return `prod-sh3-${id.slice('prod-ama-'.length)}`;
  return id;
};

export const resolveTaskIdParam = (id: string | null): string | null => {
  if (!id) return null;
  if (id.startsWith('prod-sh1-')) return `prod-tarun-${id.slice('prod-sh1-'.length)}`;
  if (id.startsWith('prod-sh2-')) return `prod-call-${id.slice('prod-sh2-'.length)}`;
  if (id.startsWith('prod-sh3-')) return `prod-ama-${id.slice('prod-sh3-'.length)}`;
  return id;
};

export const LEGACY_TAB_ALIASES: Record<string, string> = {
  'tarun-sir-meetings': 'tarun-meetings',
  'admin-calls': 'admin',
  'ama-meetings': 'meetings'
};

export const NON_STAKEHOLDER_STATIC_TABS = new Set<string>(
  ALL_APP_TAB_IDS.filter(id => !['tarun-meetings', 'admin', 'meetings'].includes(id)).concat(['product', 'content', 'adoption'])
);

export const STATIC_VALID_TABS = new Set<string>([
  ...ALL_APP_TAB_IDS,
  'product',
  'content',
  'adoption'
]);

export const toTabUrlSlug = (label: string): string =>
  label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export const getUrlParamForTab = (
  tabId: string,
  stakeholderTabsList: Array<{ id: string; label: string }>
): string => {
  const sh = stakeholderTabsList.find(t => t.id === tabId);
  if (!sh) return tabId;
  const slug = toTabUrlSlug(sh.label);
  if (!slug || NON_STAKEHOLDER_STATIC_TABS.has(slug)) return sh.id;
  const firstWithSlug = stakeholderTabsList.find(t => toTabUrlSlug(t.label) === slug);
  return firstWithSlug && firstWithSlug.id === sh.id ? slug : sh.id;
};

export const resolveValidTabParam = (
  tabParam: string | null,
  stakeholderTabsList: Array<{ id: string; label: string }>
): string | null => {
  if (!tabParam) return null;
  const trimmed = tabParam.trim();
  const normalized = LEGACY_TAB_ALIASES[trimmed] || trimmed;
  if (STATIC_VALID_TABS.has(normalized)) return normalized;
  const slugLower = normalized.toLowerCase();
  const matchedSh = stakeholderTabsList.find(
    t => t.id === normalized || toTabUrlSlug(t.label) === slugLower
  );
  if (matchedSh) return matchedSh.id;
  return null;
};

export const canUserAccessTab = (
  user: { isAdmin?: boolean; allowedTabs?: string[] | null } | null | undefined,
  tabId: string
): boolean => {
  if (!user) return true;
  if (!Array.isArray(user.allowedTabs)) return true;
  // Prevent admins from locking themselves out of Configuration
  if (tabId === 'config' && user.isAdmin !== false) return true;
  return user.allowedTabs.includes(tabId);
};
