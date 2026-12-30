import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Edit3,
  Kanban,
  LayoutList,
  Plus,
  Trash2,
  X
} from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import { TabContainer } from './TabContainer';
import type { Campaign, CampaignRecipientProgress } from '../types';
import { normalizeCampaignDate } from '../utils/campaigns';
import { getWorkingDaysDiffCount } from './common/tableUtils';
import './CampaignBuilder.css';

const makeId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const formatDate = (value: string) => {
  const normalized = normalizeCampaignDate(value);
  if (!normalized) return value || '—';
  const [year, month, day] = normalized.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric'
  });
};

const getTrackingStatusInfo = (sentDate?: string, trackingDays?: number) => {
  const totalDays = Math.max(1, Number(trackingDays) || 7);
  const normalized = normalizeCampaignDate(sentDate || '');
  if (!normalized) {
    return { state: 'not-sent' as const, label: 'Not sent', detail: `${totalDays}d window`, color: '#6b7280', endDate: '' };
  }
  const [y, m, d] = normalized.split('-').map(Number);
  const sent = new Date(y, m - 1, d);
  const endObj = new Date(y, m - 1, d + totalDays - 1);
  const endDate = `${endObj.getFullYear()}-${String(endObj.getMonth() + 1).padStart(2, '0')}-${String(endObj.getDate()).padStart(2, '0')}`;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (today < sent) {
    return { state: 'scheduled' as const, label: 'Scheduled', detail: `${totalDays}d window`, color: '#6366f1', endDate, progressPct: 0, daysLeft: totalDays };
  }
  const daysElapsed = Math.floor((today.getTime() - sent.getTime()) / 86_400_000) + 1;
  if (daysElapsed <= totalDays) {
    const left = totalDays - daysElapsed;
    const progressPct = Math.min(100, Math.round((daysElapsed / totalDays) * 100));
    return {
      state: 'active' as const,
      label: `Day ${daysElapsed} of ${totalDays}`,
      detail: left === 0 ? 'Ends today' : `${left}d left`,
      color: left <= 1 ? '#d97706' : '#2563eb',
      endDate,
      progressPct,
      daysLeft: left
    };
  }
  return { state: 'completed' as const, label: `Completed (${totalDays}d)`, detail: 'Window ended', color: '#10b981', endDate, progressPct: 100, daysLeft: 0 };
};

const getChannelBadgeStyle = (channel?: string): React.CSSProperties => {
  const c = (channel || '').trim().toLowerCase();
  if (c === 'email') return { background: 'rgba(59, 130, 246, 0.12)', color: '#2563eb', borderColor: 'rgba(59, 130, 246, 0.28)' };
  if (c === 'lms') return { background: 'rgba(139, 92, 246, 0.12)', color: '#7c3aed', borderColor: 'rgba(139, 92, 246, 0.28)' };
  if (c === 'video') return { background: 'rgba(236, 72, 153, 0.12)', color: '#db2777', borderColor: 'rgba(236, 72, 153, 0.28)' };
  if (c === 'whatsapp') return { background: 'rgba(16, 185, 129, 0.12)', color: '#059669', borderColor: 'rgba(16, 185, 129, 0.28)' };
  return { background: 'var(--bg-secondary)', color: 'var(--text-secondary)', borderColor: 'var(--border)' };
};

const CHANNEL_PRESETS = ['Email', 'LMS', 'WhatsApp', 'Video'];

const createFeatureCampaign = (ownerId = '', ownerName = ''): Campaign => ({
  id: makeId('campaign'),
  name: '',
  objective: 'Feature awareness',
  description: '',
  audience: 'Students',
  ownerId,
  ownerName,
  priority: 'Medium',
  startDate: '',
  endDate: '',
  sentTo: [],
  channel: '',
  recipientProgress: [],
  sentDate: '',
  trackingDays: 7,
  viewsCount: 0,
  viewsUpdatedAt: '',
  viewsNotTrackable: false,
  status: 'Active',
  features: [],
  activities: [],
  createdById: ownerId,
  createdByName: ownerName
});

export const CampaignBuilder: React.FC = () => {
  const {
    campaigns,
    speakers,
    organizations,
    currentUser,
    canUserEdit,
    addCampaign,
    updateCampaign,
    deleteCampaign,
    confirm,
    alert
  } = useDashboard();

  const [searchQuery, setSearchQuery] = useState('');
  const [sentToFilter, setSentToFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [trackingFilter, setTrackingFilter] = useState('');
  const [quickFocusFilter, setQuickFocusFilter] = useState<'all' | 'needs-update' | 'pending-recipients'>('all');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [dateSortOrder, setDateSortOrder] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = useState<'timeline' | 'kanban'>(() => {
    try {
      return localStorage.getItem('campaign-view-mode') === 'kanban' ? 'kanban' : 'timeline';
    } catch {
      return 'timeline';
    }
  });
  const nextUpColRef = useRef<HTMLDivElement>(null);
  const autoScrolledKanbanRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem('campaign-view-mode', viewMode);
    } catch {
      // ignore storage errors
    }
    if (viewMode !== 'kanban') {
      autoScrolledKanbanRef.current = false;
    }
  }, [viewMode]);
  const [draggedCampaignId, setDraggedCampaignId] = useState<string | null>(null);
  const [dragOverDateKey, setDragOverDateKey] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [pageItems, setPageItems] = useState<Campaign[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [activePage, setActivePage] = useState(1);
  const [isLoadingPage, setIsLoadingPage] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [serverStats, setServerStats] = useState({
    total: 0,
    active: 0,
    needsUpdate: 0,
    pendingRecipients: 0,
    scheduled: 0,
    totalViews: 0
  });
  const [serverFilterOptions, setServerFilterOptions] = useState<{ recipients: string[]; channels: string[] }>({
    recipients: [],
    channels: CHANNEL_PRESETS
  });
  const [expandedCampaignId, setExpandedCampaignId] = useState<string | null>(null);
  const [featureEditor, setFeatureEditor] = useState<Campaign | null>(null);
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [customRecipientInput, setCustomRecipientInput] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const owners = useMemo(() => speakers.filter(speaker => speaker.role !== 'Guest'), [speakers]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const fetchCampaignsPage = useCallback(async () => {
    setIsLoadingPage(true);
    try {
      const savedUserId = localStorage.getItem('logged-in-user-id') || currentUser?.id || '';
      const params = new URLSearchParams({
        action: 'campaigns-paginated',
        page: String(currentPage),
        pageSize: String(pageSize),
        sortOrder: dateSortOrder,
        quickFocus: quickFocusFilter
      });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (sentToFilter) params.set('recipient', sentToFilter);
      if (channelFilter) params.set('channel', channelFilter);
      if (trackingFilter) params.set('tracking', trackingFilter);
      if (ownerFilter) params.set('ownerId', ownerFilter);

      const res = await fetch(`/api/data?${params.toString()}`, {
        headers: savedUserId ? { 'x-user-id': savedUserId } : {}
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json.success && json.data) {
        setPageItems(json.data.items || []);
        setTotalItems(json.data.totalItems || 0);
        setTotalPages(json.data.totalPages || 1);
        setActivePage(json.data.page || 1);
        if (json.data.stats) setServerStats(json.data.stats);
        if (json.data.filterOptions) setServerFilterOptions(json.data.filterOptions);
      }
    } catch (err) {
      console.error('Failed to load paginated campaigns:', err);
    } finally {
      setIsLoadingPage(false);
    }
  }, [currentPage, pageSize, dateSortOrder, quickFocusFilter, debouncedSearch, sentToFilter, channelFilter, trackingFilter, ownerFilter, currentUser?.id, reloadNonce]);

  useEffect(() => {
    fetchCampaignsPage();
  }, [fetchCampaignsPage]);

  const organizationRecipients = useMemo(() => {
    const set = new Set<string>();
    organizations.forEach(o => o.name && set.add(o.name.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [organizations]);

  const allRecipients = useMemo(() => {
    const set = new Set<string>([...organizationRecipients, ...(serverFilterOptions.recipients || [])]);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [organizationRecipients, serverFilterOptions.recipients]);

  const allChannels = useMemo(() => {
    const set = new Set<string>([...CHANNEL_PRESETS, ...(serverFilterOptions.channels || [])]);
    return Array.from(set);
  }, [serverFilterOptions.channels]);

  const campaignStats = serverStats;
  const startIndex = totalItems === 0 ? 0 : (activePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageItems.length, totalItems);
  const paginatedCampaigns = pageItems;

  const openAddFeature = (prefillDate?: string) => {
    setFormError('');
    setCustomRecipientInput('');
    setIsEditingExisting(false);
    const base = createFeatureCampaign(currentUser?.id || '', currentUser?.name || '');
    if (prefillDate) base.sentDate = prefillDate;
    setFeatureEditor(base);
  };

  const openEditFeature = (campaign: Campaign) => {
    setFormError('');
    setCustomRecipientInput('');
    setIsEditingExisting(true);
    setFeatureEditor(JSON.parse(JSON.stringify(campaign)));
  };

  const saveFeature = async () => {
    if (!featureEditor) return;
    if (!featureEditor.name.trim()) return setFormError('Announcement / Campaign name is required.');
    const owner = owners.find(item => item.id === featureEditor.ownerId);
    if (!owner) return setFormError('Select a campaign owner.');
    setIsSaving(true);
    setFormError('');
    try {
      const exists = isEditingExisting || campaigns.some(item => item.id === featureEditor.id);
      const payload: Campaign = {
        ...featureEditor,
        name: featureEditor.name.trim(),
        ownerName: owner.name
      };
      const saved = exists ? await updateCampaign(featureEditor.id, payload) : await addCampaign(payload);
      if (!saved) {
        await alert('Save Failed', 'Unable to save campaign. Please check your connection and try again.');
        return;
      }
      setFeatureEditor(null);
      setReloadNonce(n => n + 1);
    } finally {
      setIsSaving(false);
    }
  };

  const handleFeatureDelete = async (campaign: Campaign) => {
    if (!canUserEdit) return;
    const confirmed = await confirm('Delete Campaign', `Delete "${campaign.name}"?`);
    if (!confirmed) return;
    const deleted = await deleteCampaign(campaign.id);
    if (!deleted) {
      await alert('Delete Failed', 'Unable to delete campaign. Please try again.');
      return;
    }
    setReloadNonce(n => n + 1);
  };

  const handleCampaignViewsUpdate = async (campaign: Campaign, nextViewsRaw: string) => {
    if (!canUserEdit) return;
    const parsed = Math.max(0, Math.floor(Number(nextViewsRaw) || 0));
    if (parsed === (campaign.viewsCount || 0) && campaign.viewsUpdatedAt) return;
    const viewsUpdatedAt = new Date().toISOString();
    setPageItems(prev => prev.map(item => item.id === campaign.id ? { ...item, viewsCount: parsed, viewsUpdatedAt } : item));
    await updateCampaign(campaign.id, {
      viewsCount: parsed,
      viewsUpdatedAt
    });
    setReloadNonce(n => n + 1);
  };

  const handleToggleViewsNotTrackable = async (campaign: Campaign) => {
    if (!canUserEdit) return;
    const nextVal = !campaign.viewsNotTrackable;
    setPageItems(prev => prev.map(item => item.id === campaign.id ? { ...item, viewsNotTrackable: nextVal } : item));
    await updateCampaign(campaign.id, { viewsNotTrackable: nextVal });
    setReloadNonce(n => n + 1);
  };

  const handleDropCampaignOnDate = async (campaignId: string, targetDateKey: string) => {
    setDraggedCampaignId(null);
    setDragOverDateKey(null);
    if (!canUserEdit || !campaignId) return;
    const targetCampaign = pageItems.find(c => c.id === campaignId);
    if (!targetCampaign) return;
    const nextSentDate = targetDateKey === '__unscheduled__' ? '' : targetDateKey;
    const currentNorm = normalizeCampaignDate(targetCampaign.sentDate || '') || '';
    if (currentNorm === nextSentDate) return;

    setPageItems(prev => prev.map(item => item.id === campaignId ? { ...item, sentDate: nextSentDate } : item));
    await updateCampaign(campaignId, { sentDate: nextSentDate });
    setReloadNonce(n => n + 1);
  };

  const toggleEditorRecipient = (recipient: string) => {
    if (!featureEditor) return;
    const current = Array.isArray(featureEditor.sentTo) ? featureEditor.sentTo : [];
    const exists = current.some(r => r.toLowerCase() === recipient.toLowerCase());
    setFeatureEditor({
      ...featureEditor,
      sentTo: exists ? current.filter(r => r.toLowerCase() !== recipient.toLowerCase()) : [...current, recipient]
    });
  };

  const addCustomRecipient = () => {
    const val = customRecipientInput.trim();
    if (!val || !featureEditor) return;
    const current = Array.isArray(featureEditor.sentTo) ? featureEditor.sentTo : [];
    if (!current.some(r => r.toLowerCase() === val.toLowerCase())) {
      setFeatureEditor({ ...featureEditor, sentTo: [...current, val] });
    }
    setCustomRecipientInput('');
  };

  const getMergedRecipientRows = (campaign: Campaign): CampaignRecipientProgress[] => {
    const recipients = Array.isArray(campaign.sentTo) ? campaign.sentTo : [];
    const existing = Array.isArray(campaign.recipientProgress) ? campaign.recipientProgress : [];
    const existingMap = new Map<string, CampaignRecipientProgress>();
    existing.forEach(item => {
      if (item?.recipient) existingMap.set(item.recipient.toLowerCase(), item);
    });
    return recipients.map(rec => {
      const found = existingMap.get(rec.toLowerCase());
      return found
        ? { ...found, recipient: rec }
        : { recipient: rec, done: false, sentDate: campaign.sentDate || '', viewsCount: 0, viewsUpdatedAt: '' };
    });
  };

  const updateRecipientRow = async (
    campaign: Campaign,
    recipientName: string,
    patch: Partial<CampaignRecipientProgress>
  ) => {
    if (!canUserEdit) return;
    const rows = getMergedRecipientRows(campaign);
    const nextRows = rows.map(row =>
      row.recipient.toLowerCase() === recipientName.toLowerCase() ? { ...row, ...patch } : row
    );
    const updates: Partial<Campaign> = { recipientProgress: nextRows };
    if (patch.viewsCount !== undefined) {
      const sumViews = nextRows.reduce((acc, r) => acc + (Number(r.viewsCount) || 0), 0);
      updates.viewsCount = sumViews;
      updates.viewsUpdatedAt = new Date().toISOString();
    }
    setPageItems(prev => prev.map(item => item.id === campaign.id ? { ...item, ...updates } : item));
    await updateCampaign(campaign.id, updates);
    setReloadNonce(n => n + 1);
  };

  const agendaGroups = useMemo(() => {
    const groups = new Map<string, Campaign[]>();
    paginatedCampaigns.forEach(c => {
      const key = normalizeCampaignDate(c.sentDate || '') || '__unscheduled__';
      const list = groups.get(key) || [];
      list.push(c);
      groups.set(key, list);
    });
    return Array.from(groups.entries()).sort(([a], [b]) => {
      if (a === '__unscheduled__') return 1;
      if (b === '__unscheduled__') return -1;
      return dateSortOrder === 'asc' ? a.localeCompare(b) : b.localeCompare(a);
    });
  }, [paginatedCampaigns, dateSortOrder]);

  const nextUpDateKey = useMemo(() => {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const upcomingDates = agendaGroups
      .map(([dk]) => dk)
      .filter(dk => dk !== '__unscheduled__' && dk >= todayIso);
    return upcomingDates.length > 0
      ? upcomingDates.reduce((min, cur) => (cur < min ? cur : min))
      : null;
  }, [agendaGroups]);

  const scrollToNextUp = useCallback(() => {
    if (nextUpColRef.current) {
      nextUpColRef.current.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, []);

  useEffect(() => {
    if (viewMode === 'kanban' && !isLoadingPage && nextUpDateKey && !autoScrolledKanbanRef.current) {
      autoScrolledKanbanRef.current = true;
      requestAnimationFrame(() => {
        scrollToNextUp();
      });
    }
  }, [viewMode, isLoadingPage, nextUpDateKey, scrollToNextUp]);

  const renderRecipientsChecklist = (campaign: Campaign) => {
    const recipients = campaign.sentTo || [];
    const recipientRows = getMergedRecipientRows(campaign);
    const doneCount = recipientRows.filter(r => r.done).length;
    const leftCount = recipientRows.length - doneCount;
    return (
      <div className="campaign-related-wrap">
        <div className="campaign-expanded-card">
          <div className="campaign-related-header" style={{ marginBottom: '10px' }}>
            <div>
              <strong>Recipients Checklist ({recipients.length})</strong>
              <span>{doneCount} done • {leftCount} left</span>
            </div>
          </div>
          {recipientRows.length === 0 ? (
            <div className="campaign-muted" style={{ padding: '12px 0' }}>
              No recipients tagged yet. Edit this campaign to add recipients.
            </div>
          ) : (
            <div className="table-responsive campaign-related-table-wrap">
              <table className="grid-table campaign-related-table">
                <thead>
                  <tr>
                    <th style={{ width: 60 }}>Done</th>
                    <th style={{ minWidth: 180 }}>Recipient</th>
                    <th style={{ width: 110 }}>Status</th>
                    <th style={{ width: 150 }}>Sent Date</th>
                    <th style={{ width: 160 }}>Views Received</th>
                  </tr>
                </thead>
                <tbody>
                  {recipientRows.map(rec => (
                    <tr key={rec.recipient}>
                      <td>
                        <input
                          type="checkbox"
                          className="campaign-done-checkbox"
                          disabled={!canUserEdit}
                          checked={Boolean(rec.done)}
                          onChange={(e) => updateRecipientRow(campaign, rec.recipient, {
                            done: e.target.checked,
                            sentDate: e.target.checked && !rec.sentDate
                              ? (campaign.sentDate || new Date().toISOString().slice(0, 10))
                              : rec.sentDate
                          })}
                        />
                      </td>
                      <td style={{ fontWeight: 600 }}>{rec.recipient}</td>
                      <td>
                        <span
                          className="campaign-badge"
                          style={{
                            color: rec.done ? '#059669' : '#d97706',
                            background: rec.done ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)'
                          }}
                        >
                          {rec.done ? 'Done' : 'Left'}
                        </span>
                      </td>
                      <td>
                        {canUserEdit ? (
                          <input
                            type="date"
                            value={normalizeCampaignDate(rec.sentDate || '')}
                            onChange={(e) => updateRecipientRow(campaign, rec.recipient, { sentDate: e.target.value })}
                            style={{
                              padding: '3px 6px',
                              fontSize: '0.76rem',
                              border: '1px solid var(--border)',
                              borderRadius: '6px',
                              background: 'var(--bg-primary)',
                              color: 'var(--text-primary)'
                            }}
                          />
                        ) : (
                          rec.sentDate ? formatDate(rec.sentDate) : '—'
                        )}
                      </td>
                      <td>
                        {canUserEdit ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <input
                              type="number"
                              min={0}
                              defaultValue={rec.viewsCount ?? 0}
                              key={`${campaign.id}-${rec.recipient}-views-${rec.viewsCount ?? 0}`}
                              onBlur={(e) => {
                                const val = Math.max(0, Math.floor(Number(e.target.value) || 0));
                                if (val !== (rec.viewsCount ?? 0)) {
                                  updateRecipientRow(campaign, rec.recipient, {
                                    viewsCount: val,
                                    viewsUpdatedAt: new Date().toISOString()
                                  });
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                              }}
                              style={{
                                width: '72px',
                                padding: '3px 6px',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                border: '1px solid var(--border)',
                                borderRadius: '6px',
                                background: 'var(--bg-primary)',
                                color: 'var(--text-primary)'
                              }}
                            />
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>views</span>
                          </div>
                        ) : (
                          <span>{rec.viewsCount ?? 0} views</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <TabContainer
      title="Campaign Builder"
      searchQuery={searchQuery}
      setSearchQuery={(value) => { setSearchQuery(value); setCurrentPage(1); }}
      searchPlaceholder="Search comms, campaigns, or recipients..."
      onAddClick={() => openAddFeature()}
      addLabel="Create Campaign"
      filterComponent={
        <div className="campaign-filters">
          <select className="filter-select" value={sentToFilter} onChange={event => { setSentToFilter(event.target.value); setCurrentPage(1); }}>
            <option value="">All recipients</option>
            {allRecipients.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
          <select className="filter-select" value={channelFilter} onChange={event => { setChannelFilter(event.target.value); setCurrentPage(1); }}>
            <option value="">All channels</option>
            {allChannels.map(ch => <option key={ch} value={ch}>{ch}</option>)}
          </select>
          <select className="filter-select" value={trackingFilter} onChange={event => { setTrackingFilter(event.target.value); setCurrentPage(1); }}>
            <option value="">All tracking</option>
            <option value="active">Tracking active</option>
            <option value="completed">Window completed</option>
            <option value="scheduled">Scheduled</option>
            <option value="not-sent">Not sent yet</option>
          </select>
          <select className="filter-select" value={ownerFilter} onChange={event => { setOwnerFilter(event.target.value); setCurrentPage(1); }}>
            <option value="">All owners</option>
            {owners.map(owner => <option key={owner.id} value={owner.id}>{owner.name}</option>)}
          </select>
          <select
            className="filter-select"
            value={dateSortOrder}
            onChange={event => { setDateSortOrder(event.target.value as 'asc' | 'desc'); setCurrentPage(1); }}
            title="Sort timeline by sent date"
          >
            <option value="desc">Date: Newest first</option>
            <option value="asc">Date: Oldest first</option>
          </select>
          <div style={{ display: 'inline-flex', alignItems: 'center', background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '8px', padding: '2px', gap: '2px' }}>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              title="Timeline view"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '5px 8px',
                borderRadius: '6px',
                border: 'none',
                cursor: 'pointer',
                background: viewMode === 'timeline' ? 'var(--panel-bg)' : 'transparent',
                color: viewMode === 'timeline' ? 'var(--primary)' : 'var(--text-muted)',
                boxShadow: viewMode === 'timeline' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
              }}
            >
              <LayoutList size={15} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              title="Kanban view"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '5px 8px',
                borderRadius: '6px',
                border: 'none',
                cursor: 'pointer',
                background: viewMode === 'kanban' ? 'var(--panel-bg)' : 'transparent',
                color: viewMode === 'kanban' ? 'var(--primary)' : 'var(--text-muted)',
                boxShadow: viewMode === 'kanban' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
              }}
            >
              <Kanban size={15} />
            </button>
          </div>
          {viewMode === 'kanban' && nextUpDateKey && (
            <button
              type="button"
              onClick={scrollToNextUp}
              title={`Scroll to Up Next (${formatDate(nextUpDateKey)})`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 10px',
                borderRadius: '8px',
                border: '1px solid var(--primary)',
                background: 'rgba(123, 97, 255, 0.1)',
                color: 'var(--primary)',
                fontSize: '0.74rem',
                fontWeight: 700,
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              Jump to Up Next
            </button>
          )}
        </div>
      }
    >
      <div className="campaign-table-shell">
        {/* Top Summary KPI & Quick Filters */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-secondary)',
          flexShrink: 0
        }}>
          {[
            {
              label: 'All Comms',
              value: campaignStats.total,
              color: 'var(--text-primary)',
              active: !trackingFilter && quickFocusFilter === 'all',
              onClick: () => { setTrackingFilter(''); setQuickFocusFilter('all'); setCurrentPage(1); }
            },
            {
              label: 'Active Tracking',
              value: campaignStats.active,
              color: '#2563eb',
              active: trackingFilter === 'active' && quickFocusFilter === 'all',
              onClick: () => { setTrackingFilter(trackingFilter === 'active' ? '' : 'active'); setQuickFocusFilter('all'); setCurrentPage(1); }
            },
            {
              label: 'Needs Update',
              value: campaignStats.needsUpdate,
              color: campaignStats.needsUpdate > 0 ? '#d97706' : 'var(--text-muted)',
              active: quickFocusFilter === 'needs-update',
              onClick: () => { setTrackingFilter(''); setQuickFocusFilter(quickFocusFilter === 'needs-update' ? 'all' : 'needs-update'); setCurrentPage(1); }
            },
            {
              label: 'Pending Recipients',
              value: campaignStats.pendingRecipients,
              color: campaignStats.pendingRecipients > 0 ? '#7c3aed' : 'var(--text-muted)',
              active: quickFocusFilter === 'pending-recipients',
              onClick: () => { setTrackingFilter(''); setQuickFocusFilter(quickFocusFilter === 'pending-recipients' ? 'all' : 'pending-recipients'); setCurrentPage(1); }
            },
            {
              label: 'Scheduled',
              value: campaignStats.scheduled,
              color: '#6366f1',
              active: trackingFilter === 'scheduled' && quickFocusFilter === 'all',
              onClick: () => { setTrackingFilter(trackingFilter === 'scheduled' ? '' : 'scheduled'); setQuickFocusFilter('all'); setCurrentPage(1); }
            },
            {
              label: 'Total Views',
              value: campaignStats.totalViews.toLocaleString(),
              color: '#10b981',
              active: false,
              onClick: () => { setTrackingFilter(''); setQuickFocusFilter('all'); setCurrentPage(1); }
            }
          ].map((card, i) => (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              style={{
                textAlign: 'left',
                padding: '0.65rem 0.9rem',
                border: 'none',
                borderRight: i < 5 ? '1px solid var(--border)' : 'none',
                borderBottom: card.active ? '2px solid var(--primary)' : '2px solid transparent',
                background: card.active ? 'rgba(123, 97, 255, 0.08)' : 'transparent',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '2px'
              }}
            >
              <span style={{ fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
                {card.label}
              </span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: card.color }}>
                {card.value}
              </span>
            </button>
          ))}
        </div>

        <div style={{
          flex: 1,
          minHeight: 0,
          overflowY: viewMode === 'kanban' ? 'hidden' : 'auto',
          padding: viewMode === 'kanban' ? '1rem 1.25rem 0 1.25rem' : '1rem 1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem'
        }}>
            {isLoadingPage && pageItems.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                Loading campaigns...
              </div>
            ) : agendaGroups.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                No campaigns match your filters.
              </div>
            ) : viewMode === 'kanban' ? (() => {
              const now = new Date();
              const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

              return (
              <div style={{
                flex: 1,
                display: 'flex',
                gap: '0.9rem',
                alignItems: 'flex-start',
                overflowX: 'auto',
                overflowY: 'auto',
                paddingBottom: '1rem',
                minHeight: 0
              }}>
                {agendaGroups.map(([dateKey, items]) => {
                  const isUnscheduled = dateKey === '__unscheduled__';
                  const isToday = dateKey === todayIso;
                  const isFuture = !isUnscheduled && dateKey > todayIso;
                  const isNextUp = dateKey === nextUpDateKey;
                  const isDragTarget = dragOverDateKey === dateKey;
                  const dotColor = isUnscheduled ? '#9ca3af' : isNextUp ? 'var(--primary)' : isToday ? 'var(--primary)' : isFuture ? '#6366f1' : '#10b981';
                  const dateTag = isUnscheduled ? 'No send date' : isNextUp ? (isToday ? 'Today • Up Next' : 'Up Next') : isToday ? 'Today' : isFuture ? 'Scheduled' : 'Sent';

                  return (
                    <div
                      key={dateKey}
                      ref={isNextUp ? nextUpColRef : undefined}
                      onDragOver={(e) => {
                        if (!canUserEdit || !draggedCampaignId) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverDateKey !== dateKey) setDragOverDateKey(dateKey);
                      }}
                      onDragLeave={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                          if (dragOverDateKey === dateKey) setDragOverDateKey(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const cid = e.dataTransfer.getData('text/plain') || draggedCampaignId;
                        if (cid) void handleDropCampaignOnDate(cid, dateKey);
                      }}
                      style={{
                        flex: '0 0 300px',
                        background: isDragTarget ? 'rgba(123, 97, 255, 0.1)' : isNextUp ? 'rgba(123, 97, 255, 0.05)' : 'var(--bg-secondary)',
                        border: isDragTarget ? '2px dashed var(--primary)' : isNextUp ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                        boxShadow: isNextUp ? '0 4px 16px rgba(123, 97, 255, 0.12)' : 'none',
                        borderRadius: '12px',
                        padding: '0.75rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.65rem',
                        transition: 'border-color 0.15s ease, background 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.45rem', borderBottom: '1px solid var(--border)', gap: '6px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: dotColor, flexShrink: 0 }} />
                          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: isNextUp ? 'var(--primary)' : 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                            {isUnscheduled ? 'Unscheduled' : formatDate(dateKey)}
                          </span>
                          <span style={{
                            fontSize: '0.64rem',
                            fontWeight: 700,
                            padding: '1px 7px',
                            borderRadius: '999px',
                            background: isNextUp ? 'var(--primary)' : `${dotColor}18`,
                            color: isNextUp ? '#ffffff' : dotColor,
                            whiteSpace: 'nowrap'
                          }}>
                            {dateTag}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '1px 6px', borderRadius: '999px', background: 'var(--panel-bg)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                            {items.length}
                          </span>
                          {canUserEdit && !isUnscheduled && (
                            <button
                              type="button"
                              onClick={() => openAddFeature(dateKey)}
                              title={`Add campaign on ${formatDate(dateKey)}`}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                padding: '2px 5px',
                                borderRadius: '6px',
                                border: '1px solid var(--border)',
                                background: 'var(--panel-bg)',
                                color: 'var(--text-secondary)',
                                cursor: 'pointer'
                              }}
                            >
                              <Plus size={12} />
                            </button>
                          )}
                        </div>
                      </div>

                      {items.map(campaign => {
                        const badgeStyle = getChannelBadgeStyle(campaign.channel);
                        const views = Number(campaign.viewsCount) || 0;
                        const isNotTrackable = Boolean(campaign.viewsNotTrackable);
                        const tracking = getTrackingStatusInfo(campaign.sentDate, campaign.trackingDays);
                        const needsViews = !isNotTrackable && tracking.state === 'completed' && views === 0;
                        const recipientRows: CampaignRecipientProgress[] = (campaign.sentTo || []).map(rec => {
                          const found = (campaign.recipientProgress || []).find(r => r.recipient.toLowerCase() === rec.toLowerCase());
                          return found
                            ? { ...found, recipient: rec }
                            : { recipient: rec, done: false, sentDate: campaign.sentDate || '', viewsCount: 0, viewsUpdatedAt: '' };
                        });

                        return (
                          <div
                            key={campaign.id}
                            draggable={canUserEdit}
                            onDragStart={(e) => {
                              if (!canUserEdit) return;
                              setDraggedCampaignId(campaign.id);
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', campaign.id);
                            }}
                            onDragEnd={() => {
                              setDraggedCampaignId(null);
                              setDragOverDateKey(null);
                            }}
                            style={{
                              background: 'var(--panel-bg)',
                              border: `1px solid ${needsViews ? '#f59e0b' : 'var(--border)'}`,
                              borderLeft: `3px solid ${badgeStyle.color as string}`,
                              borderRadius: '10px',
                              padding: '0.7rem 0.75rem',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.5rem',
                              cursor: canUserEdit ? 'grab' : 'default',
                              opacity: draggedCampaignId === campaign.id ? 0.45 : 1,
                              transition: 'opacity 0.15s ease'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                              <span style={{ fontSize: '0.66rem', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', background: badgeStyle.background, color: badgeStyle.color }}>
                                {campaign.channel || 'Comm'}
                              </span>
                            </div>

                            <strong style={{ fontSize: '0.82rem', color: 'var(--text-primary)', display: 'block', lineHeight: 1.3 }}>
                              {campaign.name}
                            </strong>

                            {recipientRows.length > 0 && (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                {recipientRows.map(rec => (
                                  <button
                                    key={rec.recipient}
                                    type="button"
                                    disabled={!canUserEdit}
                                    onClick={() => updateRecipientRow(campaign, rec.recipient, {
                                      done: !rec.done,
                                      sentDate: !rec.done && !rec.sentDate ? (campaign.sentDate || new Date().toISOString().slice(0, 10)) : rec.sentDate
                                    })}
                                    style={{
                                      fontSize: '0.66rem',
                                      fontWeight: 600,
                                      padding: '1px 6px',
                                      borderRadius: '999px',
                                      cursor: canUserEdit ? 'pointer' : 'default',
                                      background: rec.done ? 'rgba(16, 185, 129, 0.14)' : 'rgba(123, 97, 255, 0.1)',
                                      color: rec.done ? '#059669' : 'var(--primary)',
                                      border: `1px solid ${rec.done ? 'rgba(16, 185, 129, 0.3)' : 'rgba(123, 97, 255, 0.25)'}`
                                    }}
                                  >
                                    {rec.done ? '✓ ' : ''}{rec.recipient}
                                  </button>
                                ))}
                              </div>
                            )}

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '0.35rem', borderTop: '1px solid var(--border)' }}>
                              <div>
                                {isNotTrackable ? (
                                  <span style={{ fontSize: '0.68rem', fontWeight: 600, padding: '2px 7px', borderRadius: '999px', background: 'var(--bg-secondary)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                                    Views Not Tracked
                                  </span>
                                ) : isFuture && views === 0 ? (
                                  <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#6366f1' }}>Scheduled</span>
                                ) : canUserEdit ? (
                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                    <input
                                      type="number"
                                      min={0}
                                      defaultValue={views}
                                      key={`kb-${campaign.id}-views-${views}`}
                                      onBlur={(e) => handleCampaignViewsUpdate(campaign, e.target.value)}
                                      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                                      style={{
                                        width: '64px',
                                        padding: '2px 6px',
                                        fontSize: '0.75rem',
                                        fontWeight: 600,
                                        border: `1px solid ${needsViews ? '#f59e0b' : 'var(--border)'}`,
                                        borderRadius: '6px',
                                        background: 'var(--bg-primary)',
                                        color: 'var(--text-primary)'
                                      }}
                                    />
                                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>views</span>
                                  </div>
                                ) : (
                                  <span style={{ fontSize: '0.74rem', fontWeight: 600 }}>{views.toLocaleString()} views</span>
                                )}
                              </div>
                              {canUserEdit && (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <button type="button" onClick={() => openEditFeature(campaign)} title="Edit campaign" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '3px' }}>
                                    <Edit3 size={13} />
                                  </button>
                                  <button type="button" onClick={() => handleFeatureDelete(campaign)} title="Delete campaign" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger, #ef4444)', padding: '3px' }}>
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
              );
            })() : (
              <div style={{ position: 'relative', paddingLeft: '36px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                {/* Vertical timeline spine */}
                <div style={{
                  position: 'absolute',
                  left: '14px',
                  top: '10px',
                  bottom: '10px',
                  width: '2px',
                  background: 'var(--border)'
                }} />

                {agendaGroups.map(([dateKey, items], groupIdx) => {
                  const isUnscheduled = dateKey === '__unscheduled__';
                  const now = new Date();
                  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                  const isToday = dateKey === todayIso;
                  const isFuture = !isUnscheduled && dateKey > todayIso;
                  const dotColor = isUnscheduled ? '#9ca3af' : isToday ? 'var(--primary)' : isFuture ? '#6366f1' : '#10b981';
                  const dateTag = isUnscheduled ? 'No send date' : isToday ? 'Today' : isFuture ? 'Scheduled' : 'Sent';

                  const nextDateKey = agendaGroups[groupIdx + 1]?.[0];
                  let dayGap: number | null = null;
                  if (!isUnscheduled && nextDateKey && nextDateKey !== '__unscheduled__') {
                    const workingDiff = getWorkingDaysDiffCount(dateKey, nextDateKey);
                    if (workingDiff !== null && Math.abs(workingDiff) > 0) {
                      dayGap = Math.abs(workingDiff);
                    }
                  }

                  return (
                    <div key={dateKey} style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {/* Timeline node dot */}
                      <div style={{
                        position: 'absolute',
                        left: '-27px',
                        top: '5px',
                        width: '12px',
                        height: '12px',
                        borderRadius: '999px',
                        background: dotColor,
                        border: '2px solid var(--panel-bg)',
                        boxShadow: `0 0 0 2px ${dotColor}33`
                      }} />

                      {/* Date header */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                            {isUnscheduled ? 'Unscheduled' : formatDate(dateKey)}
                          </strong>
                          <span style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '1px 7px',
                            borderRadius: '999px',
                            background: `${dotColor}18`,
                            color: dotColor
                          }}>
                            {dateTag}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            ({items.length} {items.length === 1 ? 'comm' : 'comms'})
                          </span>
                        </div>
                        {canUserEdit && !isUnscheduled && (
                          <button
                            type="button"
                            onClick={() => openAddFeature(dateKey)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              background: 'none',
                              border: '1px solid var(--border)',
                              borderRadius: '6px',
                              padding: '2px 8px',
                              fontSize: '0.7rem',
                              fontWeight: 600,
                              color: 'var(--text-secondary)',
                              cursor: 'pointer'
                            }}
                          >
                            <Plus size={11} /> Add
                          </button>
                        )}
                      </div>

                      {/* Comms on this sent date */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {items.map(campaign => {
                          const recipientRows = getMergedRecipientRows(campaign);
                          const doneCount = recipientRows.filter(r => r.done).length;
                          const badgeStyle = getChannelBadgeStyle(campaign.channel);
                          const tracking = getTrackingStatusInfo(campaign.sentDate, campaign.trackingDays);
                          const views = Number(campaign.viewsCount) || 0;
                          const isNotTrackable = Boolean(campaign.viewsNotTrackable);
                          const needsViews = !isNotTrackable && tracking.state === 'completed' && views === 0;
                          const isExpanded = expandedCampaignId === campaign.id;
                          const rowBorderColor = needsViews ? '#f59e0b' : isExpanded ? 'var(--primary)' : 'var(--border)';
                          return (
                            <div
                              key={campaign.id}
                              style={{
                                borderRadius: '8px',
                                borderTop: `1px solid ${rowBorderColor}`,
                                borderRight: `1px solid ${rowBorderColor}`,
                                borderBottom: `1px solid ${rowBorderColor}`,
                                borderLeft: `3px solid ${badgeStyle.color as string}`,
                                background: 'var(--panel-bg)',
                                overflow: 'hidden'
                              }}
                            >
                              <div
                                onClick={() => setExpandedCampaignId(isExpanded ? null : campaign.id)}
                                style={{
                                  display: 'grid',
                                  gridTemplateColumns: '16px 80px minmax(200px, 1.35fr) minmax(180px, 1fr) 170px',
                                  alignItems: 'center',
                                  gap: '12px',
                                  padding: '0.55rem 0.85rem',
                                  cursor: 'pointer'
                                }}
                              >
                                {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text-muted)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />}
                                <span style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: '999px',
                                  background: badgeStyle.background,
                                  color: badgeStyle.color,
                                  width: '76px',
                                  textAlign: 'center',
                                  justifySelf: 'start'
                                }}>
                                  {campaign.channel || 'Comm'}
                                </span>

                                <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '1px' }}>
                                  <strong style={{ fontSize: '0.82rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={campaign.name}>
                                    {campaign.name}
                                  </strong>
                                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                                    {campaign.ownerName}
                                    {recipientRows.length > 0 ? ` • ${doneCount}/${recipientRows.length} done` : ''}
                                  </span>
                                </div>

                                {/* Inline clickable recipient chips */}
                                <div onClick={e => e.stopPropagation()} style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', minWidth: 0 }}>
                                  {recipientRows.map(rec => (
                                    <button
                                      key={rec.recipient}
                                      type="button"
                                      disabled={!canUserEdit}
                                      onClick={() => updateRecipientRow(campaign, rec.recipient, {
                                        done: !rec.done,
                                        sentDate: !rec.done && !rec.sentDate ? (campaign.sentDate || new Date().toISOString().slice(0, 10)) : rec.sentDate
                                      })}
                                      style={{
                                        fontSize: '0.68rem',
                                        fontWeight: 600,
                                        padding: '2px 7px',
                                        borderRadius: '999px',
                                        cursor: canUserEdit ? 'pointer' : 'default',
                                        background: rec.done ? 'rgba(16, 185, 129, 0.14)' : 'rgba(123, 97, 255, 0.1)',
                                        color: rec.done ? '#059669' : 'var(--primary)',
                                        border: `1px solid ${rec.done ? 'rgba(16, 185, 129, 0.3)' : 'rgba(123, 97, 255, 0.25)'}`
                                      }}
                                    >
                                      {rec.done ? '✓ ' : ''}{rec.recipient}
                                    </button>
                                  ))}
                                </div>

                                {/* Inline views */}
                                <div onClick={e => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                                  {isNotTrackable ? (
                                    <button
                                      type="button"
                                      onClick={() => canUserEdit && handleToggleViewsNotTrackable(campaign)}
                                      title={canUserEdit ? 'Views marked as not trackable — click to enable tracking' : 'Views cannot be tracked'}
                                      style={{
                                        fontSize: '0.7rem',
                                        fontWeight: 600,
                                        padding: '2px 8px',
                                        borderRadius: '999px',
                                        background: 'var(--bg-secondary)',
                                        color: 'var(--text-muted)',
                                        border: '1px solid var(--border)',
                                        cursor: canUserEdit ? 'pointer' : 'default'
                                      }}
                                    >
                                      Views Not Tracked
                                    </button>
                                  ) : isFuture && views === 0 ? (
                                    <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#6366f1' }}>Scheduled</span>
                                  ) : canUserEdit ? (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                      <input
                                        type="number"
                                        min={0}
                                        defaultValue={views}
                                        key={`tl-${campaign.id}-views-${views}`}
                                        onBlur={(e) => handleCampaignViewsUpdate(campaign, e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                                        style={{
                                          width: '72px',
                                          padding: '2px 6px',
                                          fontSize: '0.78rem',
                                          fontWeight: 600,
                                          border: `1px solid ${needsViews ? '#f59e0b' : 'var(--border)'}`,
                                          borderRadius: '6px',
                                          background: 'var(--bg-primary)',
                                          color: 'var(--text-primary)'
                                        }}
                                      />
                                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>views</span>
                                    </div>
                                  ) : (
                                    <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>{views.toLocaleString()} views</span>
                                  )}
                                  {canUserEdit && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => openEditFeature(campaign)}
                                        title="Edit campaign"
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '3px' }}
                                      >
                                        <Edit3 size={13} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleFeatureDelete(campaign)}
                                        title="Delete campaign"
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger, #ef4444)', padding: '3px' }}
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                              {isExpanded && (
                                <div style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
                                  {renderRecipientsChecklist(campaign)}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      {dayGap !== null && (
                        <div
                          title={`${dayGap} working day${dayGap === 1 ? '' : 's'} between ${formatDate(dateKey)} and ${formatDate(nextDateKey)}`}
                          style={{
                            position: 'absolute',
                            left: '-21px',
                            bottom: '-20px',
                            transform: 'translateX(-50%)',
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            padding: '1px 5px',
                            borderRadius: '999px',
                            background: 'var(--panel-bg)',
                            border: '1px solid var(--border)',
                            color: 'var(--text-muted)',
                            zIndex: 2,
                            whiteSpace: 'nowrap'
                          }}
                        >
                          +{dayGap}d
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        <div className="campaign-pagination" style={{ flexShrink: 0 }}>
          <div className="campaign-pagination-summary">
            Showing {totalItems === 0 ? 0 : startIndex + 1} to {endIndex} of {totalItems} comms
          </div>
          <div className="campaign-pagination-controls">
            <label>
              <span>Rows per page:</span>
              <select value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setCurrentPage(1); }}>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>
            <button className="btn btn-secondary btn-sm" disabled={activePage === 1} onClick={() => setCurrentPage(Math.max(1, activePage - 1))}>Previous</button>
            <span>Page {activePage} of {totalPages}</span>
            <button className="btn btn-secondary btn-sm" disabled={activePage === totalPages} onClick={() => setCurrentPage(Math.min(totalPages, activePage + 1))}>Next</button>
          </div>
        </div>
      </div>

      {featureEditor && (
        <div className="campaign-modal-overlay" onClick={() => setFeatureEditor(null)}>
          <div className="campaign-modal" onClick={event => event.stopPropagation()}>
            <div className="campaign-modal-header">
              <div>
                <h2>{isEditingExisting ? 'Edit Campaign' : 'Create Campaign'}</h2>
                <p>Track what announcement/comm was sent, to whom, and update views over the tracking window.</p>
              </div>
              <button onClick={() => setFeatureEditor(null)}><X size={18} /></button>
            </div>
            <div className="campaign-modal-body">
              {formError && <div className="campaign-error">{formError}</div>}
              <div className="campaign-field campaign-form-full campaign-name-field">
                <label>Announcement / Campaign name *</label>
                <input
                  autoFocus
                  value={featureEditor.name}
                  onChange={event => setFeatureEditor({ ...featureEditor, name: event.target.value })}
                  placeholder="e.g. How to control your coach notifications"
                />
              </div>
              <div className="campaign-field campaign-form-full" style={{ marginTop: 10 }}>
                <label>Channel</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                  {allChannels.map(ch => {
                    const selected = (featureEditor.channel || '').toLowerCase() === ch.toLowerCase();
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setFeatureEditor({ ...featureEditor, channel: selected ? '' : ch })}
                        style={{
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: `1px solid ${selected ? 'var(--primary)' : 'var(--border)'}`,
                          background: selected ? 'rgba(123, 97, 255, 0.14)' : 'var(--bg-secondary)',
                          color: selected ? 'var(--primary)' : 'var(--text-secondary)'
                        }}
                      >
                        {selected ? '✓ ' : ''}{ch}
                      </button>
                    );
                  })}
                </div>
                <input
                  value={featureEditor.channel || ''}
                  onChange={event => setFeatureEditor({ ...featureEditor, channel: event.target.value })}
                  placeholder="Or type a custom channel (e.g. Email, LMS, WhatsApp, Video)"
                />
              </div>
              <div className="campaign-field campaign-form-full" style={{ marginTop: 10 }}>
                <label>Sent To (Recipients)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                  {Array.from(new Set([...organizationRecipients, ...(featureEditor.sentTo || [])])).map(rec => {
                    const selected = (featureEditor.sentTo || []).some(r => r.toLowerCase() === rec.toLowerCase());
                    return (
                      <button
                        key={rec}
                        type="button"
                        onClick={() => toggleEditorRecipient(rec)}
                        style={{
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: `1px solid ${selected ? 'var(--primary)' : 'var(--border)'}`,
                          background: selected ? 'rgba(123, 97, 255, 0.14)' : 'var(--bg-secondary)',
                          color: selected ? 'var(--primary)' : 'var(--text-secondary)'
                        }}
                      >
                        {selected ? '✓ ' : '+ '}{rec}
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    value={customRecipientInput}
                    onChange={e => setCustomRecipientInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomRecipient();
                      }
                    }}
                    placeholder="Add custom recipient and press Enter"
                    style={{ flex: 1 }}
                  />
                  <button type="button" className="btn btn-secondary btn-sm" onClick={addCustomRecipient}>Add</button>
                </div>
              </div>
              <div className="campaign-form-grid" style={{ marginTop: 12 }}>
                <div className="campaign-field">
                  <label>Sent Date</label>
                  <input
                    type="date"
                    value={normalizeCampaignDate(featureEditor.sentDate || '')}
                    onChange={event => setFeatureEditor({ ...featureEditor, sentDate: event.target.value })}
                  />
                </div>
                <div className="campaign-field">
                  <label>Track Views For (Days)</label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    disabled={Boolean(featureEditor.viewsNotTrackable)}
                    value={featureEditor.trackingDays ?? 7}
                    onChange={event => setFeatureEditor({ ...featureEditor, trackingDays: Math.max(1, Number(event.target.value) || 1) })}
                  />
                  {featureEditor.sentDate && !featureEditor.viewsNotTrackable && (
                    <small style={{ color: 'var(--text-muted)', fontSize: '0.72rem', marginTop: '3px', display: 'block' }}>
                      Update views until {formatDate(getTrackingStatusInfo(featureEditor.sentDate, featureEditor.trackingDays).endDate)}
                    </small>
                  )}
                </div>
                <div className="campaign-field">
                  <label>Views Received</label>
                  <input
                    type="number"
                    min={0}
                    disabled={Boolean(featureEditor.viewsNotTrackable)}
                    value={featureEditor.viewsCount ?? 0}
                    onChange={event => setFeatureEditor({
                      ...featureEditor,
                      viewsCount: Math.max(0, Number(event.target.value) || 0),
                      viewsUpdatedAt: new Date().toISOString()
                    })}
                  />
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginTop: '8px', fontSize: '0.76rem', fontWeight: 500, cursor: 'pointer', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(featureEditor.viewsNotTrackable)}
                      onChange={event => setFeatureEditor({ ...featureEditor, viewsNotTrackable: event.target.checked })}
                      style={{ width: '15px', height: '15px', flexShrink: 0, margin: 0, cursor: 'pointer', accentColor: 'var(--primary)' }}
                    />
                    <span>Views not tracked</span>
                  </label>
                </div>
              </div>
              <div className="campaign-form-grid" style={{ marginTop: 14 }}>
                <div className="campaign-field campaign-form-full">
                  <label>Campaign owner *</label>
                  <select
                    value={featureEditor.ownerId}
                    onChange={event => {
                      const owner = owners.find(item => item.id === event.target.value);
                      setFeatureEditor({ ...featureEditor, ownerId: event.target.value, ownerName: owner?.name || '' });
                    }}
                  >
                    <option value="">Select owner</option>
                    {owners.map(owner => <option key={owner.id} value={owner.id}>{owner.name}</option>)}
                  </select>
                </div>
                <div className="campaign-field campaign-form-full">
                  <label>Notes</label>
                  <textarea
                    value={featureEditor.description || ''}
                    onChange={event => setFeatureEditor({ ...featureEditor, description: event.target.value })}
                    placeholder="Optional campaign notes"
                  />
                </div>
              </div>
            </div>
            <div className="campaign-modal-footer">
              <button className="btn btn-secondary" onClick={() => setFeatureEditor(null)}>Cancel</button>
              <button className="btn btn-primary" disabled={isSaving} onClick={saveFeature}>{isSaving ? 'Saving...' : 'Save Campaign'}</button>
            </div>
          </div>
        </div>
      )}
    </TabContainer>
  );
};
