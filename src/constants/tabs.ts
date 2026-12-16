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
    title: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard' },
      { id: 'my-tasks', label: 'My Tasks' },
      { id: 'analytics', label: 'Analytics' },
      { id: 'calendar', label: 'Calendar View' },
      { id: 'plan', label: 'Sprint Planning' },
      { id: 'release-notes', label: 'Release Notes' },
      { id: 'support-docs', label: 'Support Docs' }
    ]
  },
  {
    title: 'Product Workspace',
    items: [
      { id: 'product-wise', label: 'Product Breakdown' },
      { id: 'repository', label: 'Repository' },
      { id: 'adoption', label: 'Demo Tracker' },
      { id: 'campaigns', label: 'Campaign Builder' },
      { id: 'team', label: 'Team' }
    ]
  },
  {
    title: 'Operations & Logs',
    items: [
      { id: 'projects', label: 'Student Projects' },
      { id: 'tarun-meetings', label: 'Tarun Sir Meetings' },
      { id: 'meetings', label: 'Student Meetings' },
      { id: 'admin', label: 'Admin Meetings' },
      { id: 'contacts', label: 'Contacts Directory' },
      { id: 'content', label: 'Content Pipeline' },
      { id: 'issues', label: 'Daily Needs' },
      { id: 'feature-requests', label: 'Requested Features' },
      { id: 'challenges', label: 'Challenges Tracker' }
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
