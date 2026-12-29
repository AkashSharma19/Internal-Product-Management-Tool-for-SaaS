import React, { useEffect, useRef, useState } from 'react';
import { useDashboard } from '../context/DashboardContext';
import { MultiSelectDropdown } from './common/TableShared';
import { formatDateToUserPattern, getDateSpanStyle } from './common/tableUtils';
import { AlertTriangle, Clock, ExternalLink, Search, Tag, Users, User, X } from 'lucide-react';

interface UnifiedMyTaskRow {
  id: string;
  title: string;
  source: string;
  product: string;
  clickupStatus: string;
  milestoneStage?: string;
  milestoneDate?: string;
  poc: string;
  clickupAssignee: string;
  releaseDate: string;
  finalReleaseCompleted?: boolean;
  finalReleaseCancelled?: boolean;
  isBlocked?: boolean;
  isOverdue?: boolean;
  isDueSoon?: boolean;
  taskLink: string;
}

type MyTasksScope = 'mine' | 'role' | 'all';
type MyTasksTriage = 'all' | 'overdue' | 'duesoon' | 'blocked';

interface StatusCountItem {
  label: string;
  count: number;
}

const getMilestoneStageColor = (stage: string): string => {
  const s = stage.toLowerCase().trim();
  if (s === 'specs') return '#7c3aed';
  if (s === 'ui/ux') return '#ec4899';
  if (s === 'review') return '#8b5cf6';
  if (s === 'dev') return '#0284c7';
  if (s === 'release') return '#10b981';
  if (s === 'released') return '#059669';
  if (s === 'cancelled') return '#ef4444';
  return '#6b7280';
};

const getClickupStatusColor = (status: string): string => {
  const s = status.toLowerCase().trim();
  if (['closed', 'done', 'completed', 'delivered', 'complete', 'resolved'].includes(s)) return '#10b981';
  if (['open', 'todo', 'to do', 'backlog', 'unstarted'].includes(s)) return '#6b7280';
  if (['in progress', 'active', 'development', 'dev', 'in design', 'design', 'building'].includes(s)) return '#3b82f6';
  if (['under review', 'review', 'discuss', 'discussing', 'discuss/review', 'in review', 'to review'].includes(s)) return '#f97316';
  if (['testing', 'tested', 'qa', 'quality assurance', 'bug verification'].includes(s)) return '#a855f7';
  if (['on hold', 'hold', 'paused', 'blocked', 'stuck', 'cancelled'].includes(s)) return '#ef4444';

  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = s.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hexColors = ['#7c3aed', '#db2777', '#0284c7', '#059669', '#ea580c', '#e11d48', '#4f46e5', '#0891b2', '#ca8a04'];
  return hexColors[Math.abs(hash) % hexColors.length];
};

const pageBtnStyle = (disabled: boolean): React.CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '28px',
  height: '28px',
  borderRadius: '6px',
  border: '1.5px solid var(--border)',
  backgroundColor: 'var(--background)',
  color: disabled ? 'var(--text-muted)' : 'var(--text-primary)',
  cursor: disabled ? 'not-allowed' : 'pointer',
  opacity: disabled ? 0.5 : 1,
  outline: 'none',
  transition: 'all 0.2s',
  fontWeight: 'bold'
});

export const MyTasksView: React.FC = () => {
  const { currentUser, activeWorkspace, clickupStatusOrder, previewProductId, setPreviewProductId } = useDashboard();

  const [scope, setScope] = useState<MyTasksScope>('mine');
  const [triage, setTriage] = useState<MyTasksTriage>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [filterProducts, setFilterProducts] = useState<string[]>([]);
  const [hideReleased, setHideReleased] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [refreshTick, setRefreshTick] = useState(0);
  const prevPreviewRef = useRef<string | null>(previewProductId);

  const [items, setItems] = useState<UnifiedMyTaskRow[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalAllCount, setTotalAllCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [allowedStatuses, setAllowedStatuses] = useState<string[]>([]);
  const [hasExplicitAllowedStatuses, setHasExplicitAllowedStatuses] = useState(true);
  const [userRoles, setUserRoles] = useState<string[]>([]);
  const [triageCounts, setTriageCounts] = useState<{ overdue: number; dueSoon: number; blocked: number }>({
    overdue: 0,
    dueSoon: 0,
    blocked: 0
  });
  const [statusCounts, setStatusCounts] = useState<StatusCountItem[]>([]);
  const [productOptions, setProductOptions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (prevPreviewRef.current && !previewProductId) {
      setRefreshTick(t => t + 1);
    }
    prevPreviewRef.current = previewProductId;
  }, [previewProductId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    const fetchMyTasks = async () => {
      setIsLoading(true);
      try {
        const savedUserId = localStorage.getItem('logged-in-user-id') || currentUser?.id || '';
        const authToken = localStorage.getItem('auth-token') || '';
        const activeWsId = activeWorkspace?.id || localStorage.getItem('active-workspace-id') || 'ws-default';
        const params = new URLSearchParams({
          action: 'my-tasks',
          scope,
          triage,
          status: selectedStatus,
          hideReleased: String(hideReleased),
          page: String(currentPage),
          pageSize: String(pageSize)
        });
        if (filterProducts.length > 0) {
          params.set('products', filterProducts.join(','));
        }
        if (debouncedSearch) {
          params.set('search', debouncedSearch);
        }

        const headers: Record<string, string> = {
          'x-workspace-id': activeWsId
        };
        if (savedUserId) headers['x-user-id'] = savedUserId;
        if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

        const res = await fetch(`/api/data?${params.toString()}`, { headers });
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && json.success && json.data) {
          setItems(json.data.items || []);
          setTotalItems(json.data.totalItems || 0);
          setTotalAllCount(json.data.totalAllCount || 0);
          setTotalPages(json.data.totalPages || 1);
          setAllowedStatuses(json.data.allowedStatuses || []);
          setHasExplicitAllowedStatuses(json.data.hasExplicitAllowedStatuses !== false);
          setUserRoles(Array.isArray(json.data.userRoles) ? json.data.userRoles : []);
          setTriageCounts(json.data.triageCounts || { overdue: 0, dueSoon: 0, blocked: 0 });
          setStatusCounts(json.data.statusCounts || []);
          setProductOptions(json.data.productOptions || []);
        }
      } catch (err) {
        console.error('Failed to fetch My Tasks:', err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchMyTasks();
    return () => {
      cancelled = true;
    };
  }, [
    currentUser?.id,
    currentUser?.allowedClickupStatuses,
    activeWorkspace?.id,
    clickupStatusOrder,
    scope,
    triage,
    selectedStatus,
    filterProducts,
    hideReleased,
    debouncedSearch,
    currentPage,
    pageSize,
    refreshTick
  ]);

  const activePage = Math.min(currentPage, totalPages);
  const startIndex = totalItems === 0 ? 0 : (activePage - 1) * pageSize + 1;
  const endIndex = Math.min(activePage * pageSize, totalItems);

  return (
    <div className="full-canvas-workspace">
      {/* Header matching standard sheet pages */}
      <div className="sheet-toolbar" style={{ borderBottom: (statusCounts.length > 0 || allowedStatuses.length > 0) ? 'none' : '1px solid var(--border)' }}>
        <div className="toolbar-left" style={{ flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: '1.1rem', marginRight: '0.25rem', whiteSpace: 'nowrap', flexShrink: 0 }}>
            My Tasks
          </h2>

          {/* Ownership Scope Switcher */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: 'var(--background-alt)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              padding: '2px',
              gap: '2px'
            }}
          >
            <button
              type="button"
              onClick={() => { setScope('mine'); setSelectedStatus('ALL'); setCurrentPage(1); }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '4px 10px',
                borderRadius: '6px',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.75rem',
                fontWeight: 600,
                background: scope === 'mine' ? 'var(--panel-bg)' : 'transparent',
                color: scope === 'mine' ? 'var(--primary)' : 'var(--text-muted)',
                boxShadow: scope === 'mine' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
              }}
            >
              <User size={12} /> Assigned to Me
            </button>
            {userRoles.length > 0 && (
              <button
                type="button"
                onClick={() => { setScope('role'); setSelectedStatus('ALL'); setCurrentPage(1); }}
                title={`View tasks assigned to anyone in your role (${userRoles.join(', ')})`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  background: scope === 'role' ? 'var(--panel-bg)' : 'transparent',
                  color: scope === 'role' ? 'var(--primary)' : 'var(--text-muted)',
                  boxShadow: scope === 'role' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
                }}
              >
                <Users size={12} /> All {userRoles.join(' / ')}
              </button>
            )}
            {hasExplicitAllowedStatuses && (
              <button
                type="button"
                onClick={() => { setScope('all'); setSelectedStatus('ALL'); setCurrentPage(1); }}
                title="View all tasks matching your allowed ClickUp statuses"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  background: scope === 'all' ? 'var(--panel-bg)' : 'transparent',
                  color: scope === 'all' ? 'var(--primary)' : 'var(--text-muted)',
                  boxShadow: scope === 'all' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
                }}
              >
                All Statuses
              </button>
            )}
          </div>

          <div className="search-input-wrapper" style={{ position: 'relative' }}>
            <Search size={16} />
            <input
              type="text"
              className="search-input"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search tasks..."
            />
            {searchInput && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => {
                  setSearchInput('');
                  setCurrentPage(1);
                }}
                title="Clear search"
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  zIndex: 10,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  color: 'var(--text-muted)'
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>
          <MultiSelectDropdown
            options={productOptions}
            selectedValues={filterProducts}
            onChange={(vals) => {
              setFilterProducts(vals);
              setCurrentPage(1);
            }}
            placeholder="Product"
          />
          <div
            onClick={() => {
              setHideReleased(prev => !prev);
              setCurrentPage(1);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              height: '32px',
              padding: '0 10px',
              borderRadius: '8px',
              border: '1px solid var(--border)',
              backgroundColor: 'var(--background)',
              cursor: 'pointer',
              userSelect: 'none',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: hideReleased ? 'var(--text-primary)' : 'var(--text-secondary)',
              whiteSpace: 'nowrap',
              boxSizing: 'border-box',
              transition: 'border-color 0.2s'
            }}
          >
            <div
              style={{
                width: '28px',
                height: '16px',
                borderRadius: '999px',
                backgroundColor: hideReleased ? 'var(--primary)' : 'var(--border)',
                position: 'relative',
                transition: 'background-color 0.2s',
                flexShrink: 0
              }}
            >
              <div
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  backgroundColor: '#fff',
                  position: 'absolute',
                  top: '2px',
                  left: hideReleased ? '14px' : '2px',
                  transition: 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                }}
              />
            </div>
            <span>Hide Released Tasks</span>
          </div>
        </div>
        <div className="toolbar-right" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          {[
            { id: 'overdue' as const, label: 'Overdue', count: triageCounts.overdue, color: '#ef4444', icon: <Clock size={12} /> },
            { id: 'duesoon' as const, label: 'Due 7d', count: triageCounts.dueSoon, color: '#f59e0b', icon: <Clock size={12} /> },
            { id: 'blocked' as const, label: 'Blocked', count: triageCounts.blocked, color: '#dc2626', icon: <AlertTriangle size={12} /> }
          ].map(pill => {
            const active = triage === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => {
                  setTriage(active ? 'all' : pill.id);
                  setCurrentPage(1);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  height: '30px',
                  padding: '0 10px',
                  borderRadius: '999px',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: active ? `1px solid ${pill.color}` : '1px solid var(--border)',
                  background: active ? `${pill.color}16` : 'var(--background)',
                  color: active ? pill.color : 'var(--text-secondary)',
                  whiteSpace: 'nowrap'
                }}
              >
                {pill.icon}
                <span>{pill.label}</span>
                <span style={{ fontWeight: 700 }}>{pill.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-tabs strip matching Product Breakdown */}
      {(statusCounts.length > 0 || allowedStatuses.length > 0) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '1.25rem',
            padding: '0 1.25rem',
            borderBottom: '1px solid var(--border)',
            backgroundColor: 'var(--panel-bg)',
            overflowX: 'auto',
            flexShrink: 0
          }}
        >
          <button
            type="button"
            onClick={() => {
              setSelectedStatus('ALL');
              setCurrentPage(1);
            }}
            style={{
              padding: '0.65rem 0.25rem',
              border: 'none',
              background: 'none',
              borderBottom: selectedStatus === 'ALL' ? '2px solid var(--primary)' : '2px solid transparent',
              color: selectedStatus === 'ALL' ? 'var(--text-primary)' : 'var(--text-muted)',
              fontWeight: 600,
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap'
            }}
          >
            <span>All</span>
            <span
              style={{
                fontSize: '0.68rem',
                padding: '1px 6px',
                borderRadius: '8px',
                backgroundColor: selectedStatus === 'ALL' ? 'rgba(124, 58, 237, 0.12)' : 'var(--bg-hover)',
                color: selectedStatus === 'ALL' ? 'var(--primary)' : 'var(--text-secondary)',
                border: selectedStatus === 'ALL' ? '1px solid rgba(124, 58, 237, 0.2)' : '1px solid var(--border)',
                fontWeight: 600
              }}
            >
              {totalAllCount}
            </span>
          </button>

          {statusCounts.map(sc => {
            const isActive = selectedStatus.toLowerCase() === sc.label.toLowerCase();
            const color = getMilestoneStageColor(sc.label);
            return (
              <button
                key={sc.label.toLowerCase()}
                type="button"
                onClick={() => {
                  setSelectedStatus(isActive ? 'ALL' : sc.label);
                  setCurrentPage(1);
                }}
                style={{
                  padding: '0.65rem 0.25rem',
                  border: 'none',
                  background: 'none',
                  borderBottom: isActive ? '2px solid var(--primary)' : '2px solid transparent',
                  color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap'
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
                <span>{sc.label}</span>
                <span
                  style={{
                    fontSize: '0.68rem',
                    padding: '1px 6px',
                    borderRadius: '8px',
                    backgroundColor: isActive ? 'rgba(124, 58, 237, 0.12)' : 'var(--bg-hover)',
                    color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                    border: isActive ? '1px solid rgba(124, 58, 237, 0.2)' : '1px solid var(--border)',
                    fontWeight: 600
                  }}
                >
                  {sc.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Full Canvas Table */}
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, width: '100%' }}>
        {!isLoading && scope === 'all' && allowedStatuses.length === 0 ? (
          <div style={{ padding: '3rem 1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <Tag size={28} style={{ opacity: 0.4, marginBottom: '8px' }} />
            <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
              No ClickUp statuses assigned
            </div>
            <div style={{ fontSize: '0.8rem' }}>
              Ask an admin to tag your user under <strong>Configuration → Groups &amp; Statuses → ClickUp Statuses</strong>.
            </div>
          </div>
        ) : (
          <>
            <div className="table-responsive" style={{ flex: 1, width: '100%', border: 'none', borderRadius: 0 }}>
              {!isLoading && items.length === 0 ? (
                <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  No tasks match {scope === 'mine' ? 'your assigned POC / ClickUp Assignee' : scope === 'role' ? `your ${userRoles.join(' / ')} team` : 'your tagged ClickUp statuses'}{debouncedSearch || filterProducts.length > 0 || triage !== 'all' ? ' and active filters' : ''}.
                </div>
              ) : (
                <table className="grid-table">
                  <thead>
                    <tr>
                      <th style={{ width: '36%', minWidth: '260px' }}>Feature</th>
                      <th style={{ width: '13%' }}>Product</th>
                      <th style={{ width: '14%' }}>POC Owner</th>
                      <th style={{ width: '13%' }}>Clickup</th>
                      <th style={{ width: '18%' }}>Deadline</th>
                      <th style={{ width: '6%' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading ? (
                      Array.from({ length: Math.min(pageSize, 8) }).map((_, idx) => (
                        <tr key={`skeleton-${idx}`} style={{ height: '56px' }}>
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ height: '10px', width: '35%', marginBottom: '6px', borderRadius: '4px', background: 'var(--border)', opacity: 0.35 }} />
                            <div style={{ height: '14px', width: '75%', borderRadius: '4px', background: 'var(--border)', opacity: 0.35 }} />
                          </td>
                          <td style={{ padding: '12px 16px' }}><div style={{ height: '14px', width: '70px', borderRadius: '4px', background: 'var(--border)', opacity: 0.35 }} /></td>
                          <td style={{ padding: '12px 16px' }}><div style={{ height: '14px', width: '80px', borderRadius: '4px', background: 'var(--border)', opacity: 0.35 }} /></td>
                          <td style={{ padding: '12px 16px' }}><div style={{ height: '20px', width: '72px', borderRadius: '6px', background: 'var(--border)', opacity: 0.35 }} /></td>
                          <td style={{ padding: '12px 16px' }}><div style={{ height: '14px', width: '65px', borderRadius: '4px', background: 'var(--border)', opacity: 0.35 }} /></td>
                          <td></td>
                        </tr>
                      ))
                    ) : (
                      items.map(task => {
                        const statusColor = getClickupStatusColor(task.clickupStatus);
                        return (
                          <tr
                            key={`${task.source}-${task.id}`}
                            onClick={() => setPreviewProductId(task.id)}
                            style={{ cursor: 'pointer' }}
                          >
                            <td style={{ fontWeight: 600, whiteSpace: 'normal' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.2rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    {task.source}
                                  </span>
                                  {task.milestoneStage && (
                                    <span style={{
                                      fontSize: '0.62rem',
                                      fontWeight: 700,
                                      padding: '1px 6px',
                                      borderRadius: '999px',
                                      background: `${getMilestoneStageColor(task.milestoneStage)}16`,
                                      color: getMilestoneStageColor(task.milestoneStage)
                                    }}>
                                      {task.milestoneStage}
                                    </span>
                                  )}
                                  {task.isBlocked && (
                                    <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '1px 6px', borderRadius: '999px', background: 'rgba(239,68,68,0.12)', color: '#dc2626' }}>
                                      Blocked
                                    </span>
                                  )}
                                  {task.finalReleaseCancelled && (
                                    <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '1px 6px', borderRadius: '999px', background: 'rgba(239,68,68,0.1)', color: '#dc2626' }}>
                                      Cancelled
                                    </span>
                                  )}
                                </div>
                                <span
                                  title={task.title}
                                  style={{
                                    display: '-webkit-box',
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: 'vertical',
                                    overflow: 'hidden',
                                    color: 'var(--text-primary)'
                                  }}
                                >
                                  {task.title}
                                </span>
                              </div>
                            </td>
                            <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{task.product}</td>
                            <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                              <div>{task.poc}</div>
                              {task.clickupAssignee && (
                                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>CU: {task.clickupAssignee}</div>
                              )}
                            </td>
                            <td>
                              {task.clickupStatus ? (
                                <span
                                  style={{
                                    display: 'inline-block',
                                    padding: '2px 8px',
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    borderRadius: '6px',
                                    border: `1px solid ${statusColor}`,
                                    color: statusColor,
                                    background: `${statusColor}12`,
                                    textTransform: 'uppercase'
                                  }}
                                >
                                  {task.clickupStatus}
                                </span>
                              ) : (
                                <span style={{ color: 'var(--text-muted)' }}>—</span>
                              )}
                            </td>
                            <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                              {(() => {
                                const stageDate = task.milestoneDate && task.milestoneDate !== '—' ? task.milestoneDate : '';
                                const formatted = stageDate ? (formatDateToUserPattern(stageDate) || stageDate) : '';
                                const isAllView = selectedStatus === 'ALL';
                                if (isAllView) {
                                  return (
                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                                      {task.milestoneStage && (
                                        <span style={{ fontWeight: 700, fontSize: '0.74rem', color: getMilestoneStageColor(task.milestoneStage) }}>
                                          {task.milestoneStage}:
                                        </span>
                                      )}
                                      {formatted ? (
                                        <span style={getDateSpanStyle(stageDate, task.finalReleaseCompleted)}>
                                          {formatted}
                                        </span>
                                      ) : (
                                        <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>—</span>
                                      )}
                                    </div>
                                  );
                                }
                                return formatted ? (
                                  <span style={getDateSpanStyle(stageDate, task.finalReleaseCompleted)}>
                                    {formatted}
                                  </span>
                                ) : '—';
                              })()}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              {task.taskLink && (
                                <a
                                  href={task.taskLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  title="Open ClickUp Task"
                                  style={{ color: 'var(--text-muted)', display: 'inline-flex' }}
                                >
                                  <ExternalLink size={13} />
                                </a>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination Footer matching Product Breakdown */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.65rem 1.25rem',
                borderTop: '1px solid var(--border)',
                backgroundColor: 'var(--panel-bg)',
                fontSize: '0.8rem',
                color: 'var(--text-secondary)',
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}
            >
              <div>
                Showing <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{startIndex}</span> to{' '}
                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{endIndex}</span> of{' '}
                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{totalItems}</span> tasks
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span>Rows per page:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    style={{
                      padding: '4px 24px 4px 8px',
                      borderRadius: '6px',
                      border: '1.5px solid var(--border)',
                      backgroundColor: 'var(--background)',
                      color: 'var(--text-primary)',
                      fontSize: '0.75rem',
                      outline: 'none',
                      cursor: 'pointer',
                      fontWeight: 600
                    }}
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <button
                    onClick={() => setCurrentPage(1)}
                    disabled={activePage === 1 || isLoading}
                    style={pageBtnStyle(activePage === 1 || isLoading)}
                    title="First Page"
                  >
                    «
                  </button>
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={activePage === 1 || isLoading}
                    style={pageBtnStyle(activePage === 1 || isLoading)}
                    title="Previous Page"
                  >
                    ‹
                  </button>
                  <span style={{ fontSize: '0.75rem', padding: '0 0.5rem', fontWeight: 650 }}>
                    Page {activePage} of {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                    disabled={activePage === totalPages || isLoading}
                    style={pageBtnStyle(activePage === totalPages || isLoading)}
                    title="Next Page"
                  >
                    ›
                  </button>
                  <button
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={activePage === totalPages || isLoading}
                    style={pageBtnStyle(activePage === totalPages || isLoading)}
                    title="Last Page"
                  >
                    »
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
