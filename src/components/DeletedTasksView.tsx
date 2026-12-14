import React, { useState, useEffect, useCallback } from 'react';
import { Trash2, RotateCcw, RefreshCw } from 'lucide-react';
import { TabContainer } from './TabContainer';
import { useDashboard } from '../context/DashboardContext';

interface DeletedTaskRow {
  id: string;
  collectionType: string;
  source: string;
  title: string;
  product?: string;
  poc?: string;
  status?: string;
  clickupStatus?: string;
  deletedAt?: string;
  deletedBy?: string;
}

export const DeletedTasksView: React.FC = () => {
  const { canUserDelete, confirm, alert, refreshAllData } = useDashboard();
  const [items, setItems] = useState<DeletedTaskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadDeleted = useCallback(async () => {
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      const userId = localStorage.getItem('logged-in-user-id');
      if (userId) headers['x-user-id'] = userId;
      const res = await fetch('/api/data?action=deleted-items', { headers });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setItems(json.data);
      }
    } catch (err) {
      console.error('Failed to load deleted items:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDeleted();
  }, [loadDeleted]);

  const handleRestore = async (row: DeletedTaskRow) => {
    setBusyId(row.id);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const userId = localStorage.getItem('logged-in-user-id');
      if (userId) headers['x-user-id'] = userId;
      const res = await fetch('/api/data', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'restore', type: row.collectionType, id: row.id })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        await alert(json.error || 'Failed to restore item.', 'Restore Failed', 'OK', 'danger');
        return;
      }
      setItems(prev => prev.filter(i => !(i.id === row.id && i.collectionType === row.collectionType)));
      await refreshAllData();
    } catch (err: any) {
      await alert(err.message || 'Failed to restore item.', 'Restore Failed', 'OK', 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async (row: DeletedTaskRow) => {
    if (!canUserDelete) return;
    const ok = await confirm(
      `Permanently delete "${row.title}"? This action cannot be undone.`,
      'Permanent Delete'
    );
    if (!ok) return;

    setBusyId(row.id);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const userId = localStorage.getItem('logged-in-user-id');
      if (userId) headers['x-user-id'] = userId;
      const res = await fetch('/api/data', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'delete',
          type: row.collectionType,
          id: row.id,
          data: { permanent: true }
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        await alert(json.error || 'Failed to permanently delete item.', 'Delete Failed', 'OK', 'danger');
        return;
      }
      setItems(prev => prev.filter(i => !(i.id === row.id && i.collectionType === row.collectionType)));
    } catch (err: any) {
      await alert(err.message || 'Failed to permanently delete item.', 'Delete Failed', 'OK', 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const sources = Array.from(new Set(items.map(i => i.source))).sort();
  const filtered = items.filter(i => {
    const matchSource = sourceFilter === 'All' || i.source === sourceFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchSearch = !q ||
      i.title.toLowerCase().includes(q) ||
      (i.product || '').toLowerCase().includes(q) ||
      (i.poc || '').toLowerCase().includes(q) ||
      i.source.toLowerCase().includes(q);
    return matchSource && matchSearch;
  });

  const formatDeletedDate = (iso?: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <TabContainer
      title="Deleted"
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      searchPlaceholder="Search deleted tasks..."
      filterComponent={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            style={{
              height: '32px',
              padding: '0 8px',
              borderRadius: '6px',
              border: '1px solid var(--border)',
              backgroundColor: 'var(--panel-bg)',
              color: 'var(--text-secondary)',
              fontSize: '0.78rem',
              fontFamily: 'inherit'
            }}
          >
            <option value="All">All Sources ({items.length})</option>
            {sources.map(src => (
              <option key={src} value={src}>{src}</option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={loadDeleted}
            disabled={loading}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', height: '32px' }}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      }
    >
      {loading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          Loading deleted tasks...
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          No deleted tasks found.
        </div>
      ) : (
        <div className="table-responsive">
          <table className="grid-table">
            <thead>
              <tr>
                <th style={{ width: '36%' }}>Task</th>
                <th>Source</th>
                <th>Product</th>
                <th>POC</th>
                <th>Deleted At</th>
                <th>Deleted By</th>
                <th style={{ width: '190px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(row => {
                const isBusy = busyId === row.id;
                return (
                  <tr key={`${row.collectionType}-${row.id}`}>
                    <td style={{ fontWeight: 600, whiteSpace: 'normal', wordBreak: 'break-word' }}>{row.title}</td>
                    <td>
                      <span style={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        padding: '2px 7px',
                        borderRadius: '4px',
                        backgroundColor: 'var(--background-alt)',
                        border: '1px solid var(--border)',
                        color: 'var(--text-secondary)'
                      }}>
                        {row.source}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{row.product || '—'}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{row.poc || '—'}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{formatDeletedDate(row.deletedAt)}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{row.deletedBy || '—'}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={isBusy}
                          onClick={() => handleRestore(row)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', fontSize: '0.72rem' }}
                          title="Restore task"
                        >
                          <RotateCcw size={12} />
                          Restore
                        </button>
                        {canUserDelete && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handlePermanentDelete(row)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '3px 8px',
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              borderRadius: '6px',
                              border: '1px solid rgba(239, 68, 68, 0.3)',
                              backgroundColor: 'rgba(239, 68, 68, 0.1)',
                              color: '#ef4444',
                              cursor: 'pointer'
                            }}
                            title="Permanently delete task"
                          >
                            <Trash2 size={12} />
                            Delete Forever
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </TabContainer>
  );
};
