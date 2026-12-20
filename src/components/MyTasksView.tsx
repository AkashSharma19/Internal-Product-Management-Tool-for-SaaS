import React, { useEffect, useState } from 'react';
import { useDashboard } from '../context/DashboardContext';
import { MultiSelectDropdown } from './common/TableShared';
import { formatDateToUserPattern, getDateSpanStyle } from './common/tableUtils';
import { ExternalLink, Search, Tag, X } from 'lucide-react';

interface UnifiedMyTaskRow {
  id: string;
  title: string;
  source: string;
  product: string;
  clickupStatus: string;
  poc: string;
  clickupAssignee: string;
  releaseDate: string;
  finalReleaseCompleted?: boolean;
  taskLink: string;
}

interface StatusCountItem {
  label: string;
  count: number;
}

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
  const { currentUser, clickupStatusOrder, setPreviewProductId } = useDashboard();

  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [filterProducts, setFilterProducts] = useState<string[]>([]);
  const [hideReleased, setHideReleased] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [items, setItems] = useState<UnifiedMyTaskRow[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalAllCount, setTotalAllCount] = useState(0);
  const [noClickupStatusCount, setNoClickupStatusCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [allowedStatuses, setAllowedStatuses] = useState<string[]>([]);
  const [statusCounts, setStatusCounts] = useState<StatusCountItem[]>([]);
  const [productOptions, setProductOptions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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
        const params = new URLSearchParams({
          action: 'my-tasks',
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

        const res = await fetch(`/api/data?${params.toString()}`, {
          headers: savedUserId ? { 'x-user-id': savedUserId } : {}
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && json.success && json.data) {
          setItems(json.data.items || []);
          setTotalItems(json.data.totalItems || 0);
          setTotalAllCount(json.data.totalAllCount || 0);
          setNoClickupStatusCount(json.data.noClickupStatusCount || 0);
          setTotalPages(json.data.totalPages || 1);
          setAllowedStatuses(json.data.allowedStatuses || []);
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
    clickupStatusOrder,
    selectedStatus,
    filterProducts,
    hideReleased,
    debouncedSearch,
    currentPage,
    pageSize
  ]);

  const activePage = Math.min(currentPage, totalPages);
  const startIndex = totalItems === 0 ? 0 : (activePage - 1) * pageSize + 1;
  const endIndex = Math.min(activePage * pageSize, totalItems);

  return (
    <div className="full-canvas-workspace">
      {/* Header matching standard sheet pages */}
      <div className="sheet-toolbar" style={{ borderBottom: allowedStatuses.length > 0 ? 'none' : '1px solid var(--border)' }}>
        <div className="toolbar-left">
          <h2 style={{ fontSize: '1.1rem', marginRight: '0.25rem', whiteSpace: 'nowrap', flexShrink: 0 }}>
            My Tasks
          </h2>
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
        <div className="toolbar-right" />
      </div>

      {/* Sub-tabs strip matching Product Breakdown */}
      {allowedStatuses.length > 0 && (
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
            const color = getClickupStatusColor(sc.label);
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

          {/* No ClickUp Status Tab (always last) */}
          <button
            type="button"
            onClick={() => {
              setSelectedStatus(selectedStatus === 'No ClickUp Status' ? 'ALL' : 'No ClickUp Status');
              setCurrentPage(1);
            }}
            style={{
              padding: '0.65rem 0.25rem',
              border: 'none',
              background: 'none',
              borderBottom: selectedStatus === 'No ClickUp Status' ? '2px solid var(--primary)' : '2px solid transparent',
              color: selectedStatus === 'No ClickUp Status' ? 'var(--text-primary)' : 'var(--text-muted)',
              fontWeight: 600,
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap'
            }}
          >
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#9ca3af' }} />
            <span>No ClickUp Status</span>
            <span
              style={{
                fontSize: '0.68rem',
                padding: '1px 6px',
                borderRadius: '8px',
                backgroundColor: selectedStatus === 'No ClickUp Status' ? 'rgba(124, 58, 237, 0.12)' : 'var(--bg-hover)',
                color: selectedStatus === 'No ClickUp Status' ? 'var(--primary)' : 'var(--text-secondary)',
                border: selectedStatus === 'No ClickUp Status' ? '1px solid rgba(124, 58, 237, 0.2)' : '1px solid var(--border)',
                fontWeight: 600
              }}
            >
              {noClickupStatusCount}
            </span>
          </button>
        </div>
      )}

      {/* Full Canvas Table */}
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, width: '100%' }}>
        {!isLoading && allowedStatuses.length === 0 ? (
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
                  No tasks match your tagged ClickUp statuses{debouncedSearch || filterProducts.length > 0 ? ' and active filters' : ''}.
                </div>
              ) : (
                <table className="grid-table">
                  <thead>
                    <tr>
                      <th style={{ width: '40%', minWidth: '280px' }}>Feature</th>
                      <th style={{ width: '14%' }}>Product</th>
                      <th style={{ width: '14%' }}>POC Owner</th>
                      <th style={{ width: '14%' }}>Clickup</th>
                      <th style={{ width: '12%' }}>Release Date</th>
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
                                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                  {task.source}
                                </span>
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
                            </td>
                            <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                              {task.releaseDate && task.releaseDate !== '—' ? (
                                <span style={getDateSpanStyle(task.releaseDate, task.finalReleaseCompleted)}>
                                  {formatDateToUserPattern(task.releaseDate) || task.releaseDate}
                                </span>
                              ) : (
                                '—'
                              )}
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
