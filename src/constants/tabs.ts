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
      { id: 'tarun-meetings', label: 'Tarun Sir Meetings' },
      { id: 'admin', label: 'Admin Meetings' },
      { id: 'meetings', label: 'Student Meetings' },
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
