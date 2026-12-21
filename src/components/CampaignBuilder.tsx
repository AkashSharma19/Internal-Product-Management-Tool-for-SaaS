import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Edit3,
  Megaphone,
  Trash2,
  X
} from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import { TabContainer } from './TabContainer';
import type { Campaign, CampaignRecipientProgress } from '../types';
import { normalizeCampaignDate } from '../utils/campaigns';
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
    return { state: 'scheduled' as const, label: 'Scheduled', detail: `${totalDays}d window`, color: '#6366f1', endDate };
  }
  const daysElapsed = Math.floor((today.getTime() - sent.getTime()) / 86_400_000) + 1;
  if (daysElapsed <= totalDays) {
    const left = totalDays - daysElapsed;
    return {
      state: 'active' as const,
      label: `Day ${daysElapsed} of ${totalDays}`,
      detail: left === 0 ? 'Ends today' : `${left}d left`,
      color: '#2563eb',
      endDate
    };
  }
  return { state: 'completed' as const, label: `Completed (${totalDays}d)`, detail: 'Window ended', color: '#10b981', endDate };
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
  const [ownerFilter, setOwnerFilter] = useState('');
  const [dateSortOrder, setDateSortOrder] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [expandedCampaignId, setExpandedCampaignId] = useState<string | null>(null);
  const [featureEditor, setFeatureEditor] = useState<Campaign | null>(null);
  const [customRecipientInput, setCustomRecipientInput] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const owners = useMemo(() => speakers.filter(speaker => speaker.role !== 'Guest'), [speakers]);

  const organizationRecipients = useMemo(() => {
    const set = new Set<string>();
    organizations.forEach(o => o.name && set.add(o.name.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [organizations]);

  const allRecipients = useMemo(() => {
    const set = new Set<string>(organizationRecipients);
    campaigns.forEach(c => {
      (c.sentTo || []).forEach(r => r && set.add(r.trim()));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [organizationRecipients, campaigns]);

  const allChannels = useMemo(() => {
    const set = new Set<string>(CHANNEL_PRESETS);
    campaigns.forEach(c => {
      if (c.channel && c.channel.trim()) set.add(c.channel.trim());
    });
    return Array.from(set);
  }, [campaigns]);

  const filteredCampaigns = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return campaigns.filter(campaign => {
      const recipients = campaign.sentTo || [];
      const trackingInfo = getTrackingStatusInfo(campaign.sentDate, campaign.trackingDays);

      const searchText = [
        campaign.name,
        campaign.channel || '',
        campaign.ownerName,
        campaign.description || '',
        ...recipients
      ].join(' ').toLowerCase();

      return (!query || searchText.includes(query))
        && (!sentToFilter || recipients.some(r => r.toLowerCase() === sentToFilter.toLowerCase()))
        && (!channelFilter || (campaign.channel || '').toLowerCase() === channelFilter.toLowerCase())
        && (!trackingFilter || trackingInfo.state === trackingFilter)
        && (!ownerFilter || campaign.ownerId === ownerFilter);
    }).sort((a, b) => {
      const ta = a.sentDate ? new Date(a.sentDate).getTime() : NaN;
      const tb = b.sentDate ? new Date(b.sentDate).getTime() : NaN;
      const aValid = Number.isFinite(ta);
      const bValid = Number.isFinite(tb);
      if (!aValid && !bValid) return 0;
      if (!aValid) return 1;
      if (!bValid) return -1;
      return dateSortOrder === 'asc' ? ta - tb : tb - ta;
    });
  }, [campaigns, searchQuery, sentToFilter, channelFilter, trackingFilter, ownerFilter, dateSortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / pageSize));
  const activePage = Math.min(currentPage, totalPages);
  const startIndex = filteredCampaigns.length === 0 ? 0 : (activePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredCampaigns.length);
  const paginatedCampaigns = filteredCampaigns.slice(startIndex, endIndex);

  const openAddFeature = () => {
    setFormError('');
    setCustomRecipientInput('');
    setFeatureEditor(createFeatureCampaign(currentUser?.id || '', currentUser?.name || ''));
  };

  const openEditFeature = (campaign: Campaign) => {
    setFormError('');
    setCustomRecipientInput('');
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
      const exists = campaigns.some(item => item.id === featureEditor.id);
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
    }
  };

  const handleCampaignOwnerChange = async (campaign: Campaign, ownerId: string) => {
    if (!canUserEdit) return;
    const owner = owners.find(item => item.id === ownerId);
    if (!owner) return;
    await updateCampaign(campaign.id, { ownerId: owner.id, ownerName: owner.name });
  };

  const handleCampaignViewsUpdate = async (campaign: Campaign, nextViewsRaw: string) => {
    if (!canUserEdit) return;
    const parsed = Math.max(0, Math.floor(Number(nextViewsRaw) || 0));
    if (parsed === (campaign.viewsCount || 0) && campaign.viewsUpdatedAt) return;
    await updateCampaign(campaign.id, {
      viewsCount: parsed,
      viewsUpdatedAt: new Date().toISOString()
    });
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
    await updateCampaign(campaign.id, updates);
  };

  return (
    <TabContainer
      title="Campaign Builder"
      searchQuery={searchQuery}
      setSearchQuery={(value) => { setSearchQuery(value); setCurrentPage(1); }}
      searchPlaceholder="Search comms, campaigns, or recipients..."
      onAddClick={openAddFeature}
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
        </div>
      }
    >
      <div className="campaign-table-shell">
        <div className="table-responsive">
          <table className="grid-table campaign-parent-table">
            <thead>
              <tr>
                <th style={{ minWidth: 230 }}>Announcement / Campaign</th>
                <th style={{ minWidth: 110 }}>Channel</th>
                <th style={{ minWidth: 190 }}>Sent To</th>
                <th
                  style={{ minWidth: 185, cursor: 'pointer', userSelect: 'none' }}
                  onClick={() => {
                    setDateSortOrder(prev => (prev === 'desc' ? 'asc' : 'desc'));
                    setCurrentPage(1);
                  }}
                  title="Click to toggle date sort order"
                >
                  Sent &amp; Tracking {dateSortOrder === 'asc' ? '▲' : '▼'}
                </th>
                <th style={{ minWidth: 145 }}>Views Received</th>
                <th style={{ minWidth: 200 }}>Notes</th>
                <th style={{ minWidth: 150 }}>Owner</th>
                <th style={{ width: 80 }}></th>
              </tr>
            </thead>
            <tbody>
              {filteredCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={8} className="campaign-empty-cell">
                    <Megaphone size={30} />
                    <strong>{campaigns.length ? 'No campaigns match your filters.' : 'No campaigns yet.'}</strong>
                    <span>Create an announcement or campaign, tag recipients, and track views.</span>
                  </td>
                </tr>
              ) : (
                paginatedCampaigns.map(campaign => {
                  const recipients = campaign.sentTo || [];
                  const recipientRows = getMergedRecipientRows(campaign);
                  const doneCount = recipientRows.filter(r => r.done).length;
                  const leftCount = recipientRows.length - doneCount;
                  const isExpanded = expandedCampaignId === campaign.id;
                  const tracking = getTrackingStatusInfo(campaign.sentDate, campaign.trackingDays);
                  return (
                    <React.Fragment key={campaign.id}>
                      <tr
                        data-campaign-id={campaign.id}
                        className={isExpanded ? 'campaign-parent-expanded' : ''}
                        onClick={() => setExpandedCampaignId(isExpanded ? null : campaign.id)}
                        style={{ cursor: 'pointer' }}
                      >
                        <td>
                          <div className="campaign-feature-cell">
                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                            <div>
                              <strong>{campaign.name}</strong>
                              <div className="campaign-muted">
                                {recipientRows.length > 0
                                  ? `${doneCount}/${recipientRows.length} done • ${leftCount} left`
                                  : 'No recipients'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          {campaign.channel ? (
                            <span className="campaign-badge">{campaign.channel}</span>
                          ) : (
                            <span className="campaign-muted">—</span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                            {recipientRows.length > 0 ? recipientRows.map(rec => (
                              <span
                                key={rec.recipient}
                                style={{
                                  fontSize: '0.7rem',
                                  fontWeight: 600,
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  background: rec.done ? 'rgba(16, 185, 129, 0.12)' : 'rgba(123, 97, 255, 0.1)',
                                  color: rec.done ? '#059669' : 'var(--primary)',
                                  border: `1px solid ${rec.done ? 'rgba(16, 185, 129, 0.28)' : 'rgba(123, 97, 255, 0.22)'}`
                                }}
                              >
                                {rec.done ? '✓ ' : ''}{rec.recipient}
                              </span>
                            )) : <span className="campaign-muted">—</span>}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                            <span style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                              {campaign.sentDate ? formatDate(campaign.sentDate) : 'Not sent'}
                            </span>
                            <span style={{ fontSize: '0.7rem', fontWeight: 600, color: tracking.color }}>
                              {tracking.label} • {tracking.detail}
                            </span>
                          </div>
                        </td>
                        <td onClick={event => event.stopPropagation()}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            {canUserEdit ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <input
                                  type="number"
                                  min={0}
                                  defaultValue={campaign.viewsCount ?? 0}
                                  key={`${campaign.id}-views-${campaign.viewsCount ?? 0}`}
                                  onBlur={(e) => handleCampaignViewsUpdate(campaign, e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      (e.target as HTMLInputElement).blur();
                                    }
                                  }}
                                  style={{
                                    width: '74px',
                                    padding: '3px 6px',
                                    fontSize: '0.8rem',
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
                              <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{campaign.viewsCount ?? 0} views</span>
                            )}
                            {campaign.viewsUpdatedAt && (
                              <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                                Updated {new Date(campaign.viewsUpdatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ whiteSpace: 'normal', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                          {campaign.description || <span className="campaign-muted">—</span>}
                        </td>
                        <td onClick={event => event.stopPropagation()}>
                          {canUserEdit ? (
                            <select
                              className="campaign-inline-select"
                              value={campaign.ownerId}
                              onChange={event => handleCampaignOwnerChange(campaign, event.target.value)}
                            >
                              {owners.map(owner => <option key={owner.id} value={owner.id}>{owner.name}</option>)}
                            </select>
                          ) : (
                            campaign.ownerName
                          )}
                        </td>
                        <td onClick={event => event.stopPropagation()}>
                          <div className="campaign-row-actions">
                            {canUserEdit && (
                              <>
                                <button title="Edit campaign" onClick={() => openEditFeature(campaign)}><Edit3 size={13} /></button>
                                <button className="danger" title="Delete campaign" onClick={() => handleFeatureDelete(campaign)}><Trash2 size={13} /></button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="campaign-expanded-row">
                          <td colSpan={8}>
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
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="campaign-pagination">
          <div className="campaign-pagination-summary">
            Showing {filteredCampaigns.length === 0 ? 0 : startIndex + 1} to {endIndex} of {filteredCampaigns.length} entries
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
                <h2>{campaigns.some(campaign => campaign.id === featureEditor.id) ? 'Edit Campaign' : 'Create Campaign'}</h2>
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
                    value={featureEditor.trackingDays ?? 7}
                    onChange={event => setFeatureEditor({ ...featureEditor, trackingDays: Math.max(1, Number(event.target.value) || 1) })}
                  />
                  {featureEditor.sentDate && (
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
                    value={featureEditor.viewsCount ?? 0}
                    onChange={event => setFeatureEditor({
                      ...featureEditor,
                      viewsCount: Math.max(0, Number(event.target.value) || 0),
                      viewsUpdatedAt: new Date().toISOString()
                    })}
                  />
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
