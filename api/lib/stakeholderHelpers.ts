export interface StakeholderTabMeta {
  id: string;
  label: string;
  legacyKey?: string;
  order: number;
}

export const DEFAULT_STAKEHOLDER_TABS: StakeholderTabMeta[] = [
  { id: 'tarun-meetings', label: 'Stakeholder 1', legacyKey: 'tarun', order: 0 },
  { id: 'admin', label: 'Stakeholder 2', legacyKey: 'admin', order: 1 },
  { id: 'meetings', label: 'Stakeholder 3', legacyKey: 'student', order: 2 }
];

export const getStakeholderTabsFromSettings = (settingsInput: any) => {
  const settingsList = Array.isArray(settingsInput) ? settingsInput : settingsInput ? [settingsInput] : [];
  const row = settingsList.find((s: any) => s?.key === 'stakeholderTabs');
  let tabs: StakeholderTabMeta[] = [...DEFAULT_STAKEHOLDER_TABS];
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
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      }
    } catch {}
  }
  const labelMap: Record<string, string> = {};
  DEFAULT_STAKEHOLDER_TABS.forEach(t => {
    labelMap[t.id] = t.label;
  });
  tabs.forEach(t => {
    labelMap[t.id] = t.label;
  });
  return { tabs, labelMap };
};

export const resolveLegacyTaskId = (id: string): string => {
  if (id.startsWith('prod-sh1-')) return `prod-tarun-${id.slice('prod-sh1-'.length)}`;
  if (id.startsWith('prod-sh2-')) return `prod-call-${id.slice('prod-sh2-'.length)}`;
  if (id.startsWith('prod-sh3-')) return `prod-ama-${id.slice('prod-sh3-'.length)}`;
  return id;
};

export const getProductSourceLabel = (item: any, labelMap: Record<string, string>): string => {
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
