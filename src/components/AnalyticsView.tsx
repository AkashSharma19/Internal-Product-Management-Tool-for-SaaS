import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Rocket,
  Sparkles,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { TabContainer } from './TabContainer';
import { useDashboard } from '../context/DashboardContext';
import { getClickupBadgeStyle, formatDateToShortPattern } from './common/tableUtils';

interface AnalyticsSummary {
  total: number;
  released: number;
  active: number;
  blockers: number;
  overdue: number;
  releaseRate: number;
  onTimeRate: number | null;
  onTimeEligible: number;
  avgCycleDays: number | null;
  avgCycleHours: number | null;
  cycleCount: number;
  stageRows: Array<{ index: number; label: string; count: number; avgDays: number | null; avgHours: number | null }>;
  productRows: Array<{ name: string; total: number; active: number; released: number; overdue: number; cycleDaysSum: number; cycleHoursSum: number; cycleCount: number }>;
  sourceRows: Array<{ name: string; total: number; active: number; released: number; overdue: number }>;
  assigneeRows: Array<{ name: string; total: number; active: number; released: number; overdue: number; cycleDaysSum: number; cycleHoursSum: number; cycleCount: number }>;
  clickupStatusRows: Array<{ status: string; count: number }>;
  weeklyTrend: Array<{ label: string; startIso: string; endIso: string; created: number; released: number }>;
}

interface DrilldownConfig {
  title: string;
  bucket: string;
  rowProduct?: string;
  rowSource?: string;
  rowAssignee?: string;
  rowClickupStatus?: string;
  stageIndex?: number;
  weekStart?: string;
  weekEnd?: string;
}

interface DrilldownTaskItem {
  id: string;
  title: string;
  source: string;
  product: string;
  poc: string;
  clickupAssignee: string;
  status: string;
  clickupStatus: string;
  productDeadline: string;
  deadline: string;
  finalRelease: string;
  finalReleaseCompleted: boolean;
}

type DatePreset = 'all' | '7d' | '30d' | '90d' | 'this-month';

export const AnalyticsView: React.FC = () => {
  const { productGroups, workingDays, workingHoursPerDay, setPreviewProductId } = useDashboard();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [sourcesList, setSourcesList] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [productFilter, setProductFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [superPriorityOnly, setSuperPriorityOnly] = useState(false);

  // Lazy-loaded drilldown modal state (fetched ONLY when a number is clicked)
  const [drilldown, setDrilldown] = useState<DrilldownConfig | null>(null);
  const [drilldownTasks, setDrilldownTasks] = useState<DrilldownTaskItem[]>([]);
  const [drilldownLoading, setDrilldownLoading] = useState(false);
  const [drilldownPage, setDrilldownPage] = useState(1);
  const [drilldownTotalPages, setDrilldownTotalPages] = useState(1);
  const [drilldownTotalItems, setDrilldownTotalItems] = useState(0);

  const buildBaseParams = useCallback(() => {
    const params = new URLSearchParams();
    params.set('datePreset', datePreset);
    params.set('product', productFilter);
    params.set('source', sourceFilter);
    if (superPriorityOnly) params.set('superPriority', 'true');
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    return params;
  }, [datePreset, productFilter, sourceFilter, superPriorityOnly, searchQuery]);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      const userId = localStorage.getItem('logged-in-user-id');
      if (userId) headers['x-user-id'] = userId;
      const params = buildBaseParams();
      params.set('action', 'analytics-data');
      const res = await fetch(`/api/data?${params.toString()}`, { headers });
      const json = await res.json();
      if (json.success && json.summary) {
        setSummary(json.summary);
        if (Array.isArray(json.sourcesList)) setSourcesList(json.sourcesList);
      }
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  }, [buildBaseParams]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadAnalytics();
    }, searchQuery ? 250 : 0);
    return () => clearTimeout(t);
  }, [loadAnalytics, searchQuery]);

  const fetchDrilldownPage = useCallback(async (cfg: DrilldownConfig, pageNum: number) => {
    setDrilldownLoading(true);
    try {
      const headers: Record<string, string> = {};
      const userId = localStorage.getItem('logged-in-user-id');
      if (userId) headers['x-user-id'] = userId;
      const params = buildBaseParams();
      params.set('action', 'analytics-list');
      params.set('bucket', cfg.bucket);
      params.set('page', String(pageNum));
      params.set('limit', '25');
      if (cfg.rowProduct) params.set('rowProduct', cfg.rowProduct);
      if (cfg.rowSource) params.set('rowSource', cfg.rowSource);
      if (cfg.rowAssignee) params.set('rowAssignee', cfg.rowAssignee);
      if (cfg.rowClickupStatus) params.set('rowClickupStatus', cfg.rowClickupStatus);
      if (cfg.stageIndex !== undefined) params.set('stageIndex', String(cfg.stageIndex));
      if (cfg.weekStart) params.set('weekStart', cfg.weekStart);
      if (cfg.weekEnd) params.set('weekEnd', cfg.weekEnd);

      const res = await fetch(`/api/data?${params.toString()}`, { headers });
      const json = await res.json();
      if (json.success) {
        setDrilldownTasks(Array.isArray(json.data) ? json.data : []);
        setDrilldownPage(json.page || 1);
        setDrilldownTotalPages(json.totalPages || 1);
        setDrilldownTotalItems(json.totalItems || 0);
      }
    } catch (err) {
      console.error('Failed to load analytics drilldown list:', err);
    } finally {
      setDrilldownLoading(false);
    }
  }, [buildBaseParams]);

  const openDrilldown = (cfg: DrilldownConfig, count?: number) => {
    if (count !== undefined && count <= 0) return;
    setDrilldown(cfg);
    setDrilldownTasks([]);
    setDrilldownPage(1);
    fetchDrilldownPage(cfg, 1);
  };

  const renderClickableNum = (
    value: number,
    cfg: DrilldownConfig,
    color?: string,
    bold: boolean = false
  ) => {
    if (value <= 0) {
      return <span style={{ color: 'var(--text-muted)' }}>0</span>;
    }
    return (
      <button
        type="button"
        onClick={() => openDrilldown(cfg, value)}
        title={`View ${value} tasks — ${cfg.title}`}
        style={{
          background: 'none',
          border: 'none',
          padding: '1px 4px',
          margin: '-1px -4px',
          cursor: 'pointer',
          fontFamily: 'inherit',
          fontSize: 'inherit',
          fontWeight: bold ? 700 : 600,
          color: color || 'var(--text-primary)',
          textDecoration: 'underline',
          textDecorationColor: 'rgba(148, 163, 184, 0.45)',
          textUnderlineOffset: '2px'
        }}
      >
        {value}
      </button>
    );
  };

  const maxTrendVal = summary
    ? Math.max(1, ...summary.weeklyTrend.flatMap(w => [w.created, w.released]))
    : 1;
  const maxStageHours = summary
    ? Math.max(1, ...summary.stageRows.map(s => s.avgHours || 0))
    : 1;

  return (
    <TabContainer
      title="Analytics"
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      searchPlaceholder="Search tasks or assignees..."
      filterComponent={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          <select
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value as DatePreset)}
            style={{
              height: '32px',
              padding: '0 8px',
              borderRadius: '6px',
              border: '1px solid var(--border)',
              backgroundColor: 'var(--panel-bg)',
              color: 'var(--text-secondary)',
              fontSize: '0.76rem',
              fontFamily: 'inherit',
              fontWeight: 600
            }}
          >
            <option value="all">All Time</option>
            <option value="this-month">This Month</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>
          <select
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            style={{
              height: '32px',
              padding: '0 8px',
              borderRadius: '6px',
              border: '1px solid var(--border)',
              backgroundColor: 'var(--panel-bg)',
              color: 'var(--text-secondary)',
              fontSize: '0.76rem',
              fontFamily: 'inherit',
              fontWeight: 600
            }}
          >
            <option value="All">All Products</option>
            {productGroups.map(pg => (
              <option key={pg.id || pg.name} value={pg.name}>{pg.name}</option>
            ))}
          </select>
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
              fontSize: '0.76rem',
              fontFamily: 'inherit',
              fontWeight: 600
            }}
          >
            <option value="All">All Sources</option>
            {sourcesList.map(src => (
              <option key={src} value={src}>{src}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setSuperPriorityOnly(p => !p)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              height: '32px',
              padding: '0 9px',
              borderRadius: '6px',
              fontSize: '0.74rem',
              fontWeight: 600,
              cursor: 'pointer',
              border: superPriorityOnly ? '1px solid #f59e0b' : '1px solid var(--border)',
              backgroundColor: superPriorityOnly ? 'rgba(245, 158, 11, 0.14)' : 'var(--panel-bg)',
              color: superPriorityOnly ? '#b45309' : 'var(--text-secondary)'
            }}
          >
            <Sparkles size={12} />
            Super Priority
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={loadAnalytics}
            disabled={loading}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', height: '32px' }}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      }
    >
      {loading || !summary ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          Loading analytics...
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '1rem 1.25rem 2rem 1.25rem', overflowY: 'auto' }}>
          {/* 1. Top KPI Strip */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            border: '1px solid var(--border)',
            backgroundColor: 'var(--panel-bg)'
          }}>
            {[
              {
                label: 'Total Tasks',
                value: summary.total,
                sub: `${summary.active} active · ${summary.released} released`,
                icon: <BarChart3 size={15} style={{ color: 'var(--primary)' }} />,
                cfg: { title: 'All Matching Tasks', bucket: 'all' },
                clickable: summary.total > 0
              },
              {
                label: 'Released Rate',
                value: `${summary.releaseRate}%`,
                sub: `${summary.released} of ${summary.total} shipped`,
                icon: <Rocket size={15} style={{ color: '#10b981' }} />,
                cfg: { title: 'Released Tasks', bucket: 'released' },
                clickable: summary.released > 0
              },
              {
                label: 'On-Time Delivery',
                value: summary.onTimeRate !== null ? `${summary.onTimeRate}%` : '—',
                sub: summary.onTimeEligible > 0 ? `Based on ${summary.onTimeEligible} committed tasks` : 'No committed dates yet',
                icon: <CheckCircle2 size={15} style={{ color: '#0ea5e9' }} />,
                cfg: { title: 'On-Time Released Tasks', bucket: 'on-time' },
                clickable: summary.onTimeEligible > 0
              },
              {
                label: 'Avg Cycle Time',
                value: summary.avgCycleHours !== null ? `${summary.avgCycleHours}h` : '—',
                sub: summary.avgCycleDays !== null ? `${summary.avgCycleDays} working days (${workingHoursPerDay}h/day)` : 'Needs Created & Release dates',
                icon: <Clock size={15} style={{ color: '#8b5cf6' }} />,
                cfg: { title: `Cycle Time Tasks (${summary.cycleCount})`, bucket: 'cycle' },
                clickable: summary.cycleCount > 0
              },
              {
                label: 'Overdue Milestones',
                value: summary.overdue,
                sub: 'Active tasks past planned date',
                icon: <AlertTriangle size={15} style={{ color: '#f59e0b' }} />,
                cfg: { title: 'Overdue Active Tasks', bucket: 'overdue' },
                clickable: summary.overdue > 0
              },
              {
                label: 'Active Blockers',
                value: summary.blockers,
                sub: 'Tasks currently flagged blocked',
                icon: <ShieldAlert size={15} style={{ color: '#ef4444' }} />,
                cfg: { title: 'Blocked Active Tasks', bucket: 'blockers' },
                clickable: summary.blockers > 0
              }
            ].map((kpi, idx) => (
              <div
                key={kpi.label}
                onClick={() => kpi.clickable && openDrilldown(kpi.cfg)}
                title={kpi.clickable ? `Click to view tasks — ${kpi.cfg.title}` : undefined}
                style={{
                  padding: '0.9rem 1rem',
                  borderRight: idx < 5 ? '1px solid var(--border)' : 'none',
                  borderBottom: '1px solid var(--border-light)',
                  cursor: kpi.clickable ? 'pointer' : 'default',
                  transition: 'background-color 0.15s'
                }}
                onMouseEnter={e => { if (kpi.clickable) e.currentTarget.style.backgroundColor = 'var(--background-alt)'; }}
                onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
                    {kpi.label}
                  </span>
                  {kpi.icon}
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                  {kpi.value}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                  {kpi.sub}
                </div>
              </div>
            ))}
          </div>

          {/* 2. Stage Bottlenecks + Weekly Trend */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '1rem' }}>
            <div style={{ border: '1px solid var(--border)', backgroundColor: 'var(--panel-bg)' }}>
              <div style={{
                padding: '0.65rem 0.9rem',
                borderBottom: '1px solid var(--border)',
                backgroundColor: 'var(--background-alt)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Milestone Stage Lead Time (Working Days & Hours)
                </span>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  {workingDays.length}d/wk · {workingHoursPerDay}h/day
                </span>
              </div>
              <div style={{ padding: '0.85rem 0.9rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                {summary.stageRows.map(stage => {
                  const pct = stage.avgHours ? Math.min(100, Math.round((stage.avgHours / maxStageHours) * 100)) : 0;
                  return (
                    <div
                      key={stage.label}
                      onClick={() => stage.count > 0 && openDrilldown({ title: `${stage.label} (${stage.count} tasks)`, bucket: 'stage', stageIndex: stage.index }, stage.count)}
                      style={{ cursor: stage.count > 0 ? 'pointer' : 'default' }}
                      title={stage.count > 0 ? `Click to view ${stage.count} tasks in ${stage.label}` : undefined}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '4px' }}>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {stage.label}{' '}
                          <span style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: stage.count > 0 ? 'underline' : 'none' }}>
                            ({stage.count})
                          </span>
                        </span>
                        <span style={{ fontWeight: 700, color: 'var(--primary)' }}>
                          {stage.avgDays !== null ? `${stage.avgDays}d · ${stage.avgHours}h` : '—'}
                        </span>
                      </div>
                      <div style={{ height: '7px', backgroundColor: 'var(--background-alt)', border: '1px solid var(--border-light)', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', backgroundColor: 'var(--primary)', transition: 'width 0.3s ease' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ border: '1px solid var(--border)', backgroundColor: 'var(--panel-bg)' }}>
              <div style={{
                padding: '0.65rem 0.9rem',
                borderBottom: '1px solid var(--border)',
                backgroundColor: 'var(--background-alt)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <TrendingUp size={14} /> Weekly Created vs. Released (Last 8 Weeks)
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.68rem', fontWeight: 600 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--primary)' }}>
                    <span style={{ width: 8, height: 8, backgroundColor: 'var(--primary)', display: 'inline-block' }} /> Created
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#10b981' }}>
                    <span style={{ width: 8, height: 8, backgroundColor: '#10b981', display: 'inline-block' }} /> Released
                  </span>
                </div>
              </div>
              <div style={{ padding: '1rem 0.9rem 0.75rem 0.9rem', display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: '0.5rem', alignItems: 'end', height: '190px' }}>
                {summary.weeklyTrend.map(w => {
                  const cH = Math.round((w.created / maxTrendVal) * 115);
                  const rH = Math.round((w.released / maxTrendVal) * 115);
                  return (
                    <div key={w.startIso} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', height: '100%', justifyContent: 'flex-end' }}>
                      <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        {renderClickableNum(w.created, { title: `Created Week of ${w.label}`, bucket: 'weekly-created', weekStart: w.startIso, weekEnd: w.endIso }, 'var(--primary)')}
                        /
                        {renderClickableNum(w.released, { title: `Released Week of ${w.label}`, bucket: 'weekly-released', weekStart: w.startIso, weekEnd: w.endIso }, '#10b981')}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '3px', height: '120px' }}>
                        <div
                          onClick={() => w.created > 0 && openDrilldown({ title: `Created Week of ${w.label}`, bucket: 'weekly-created', weekStart: w.startIso, weekEnd: w.endIso }, w.created)}
                          title={`Created: ${w.created} (click to view)`}
                          style={{ width: '12px', height: `${Math.max(w.created > 0 ? 4 : 0, cH)}px`, backgroundColor: 'var(--primary)', cursor: w.created > 0 ? 'pointer' : 'default' }}
                        />
                        <div
                          onClick={() => w.released > 0 && openDrilldown({ title: `Released Week of ${w.label}`, bucket: 'weekly-released', weekStart: w.startIso, weekEnd: w.endIso }, w.released)}
                          title={`Released: ${w.released} (click to view)`}
                          style={{ width: '12px', height: `${Math.max(w.released > 0 ? 4 : 0, rH)}px`, backgroundColor: '#10b981', cursor: w.released > 0 ? 'pointer' : 'default' }}
                        />
                      </div>
                      <div style={{ fontSize: '0.64rem', color: 'var(--text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {w.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. Product Group & Source Breakdown */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '1rem' }}>
            <div style={{ border: '1px solid var(--border)', backgroundColor: 'var(--panel-bg)' }}>
              <div style={{ padding: '0.65rem 0.9rem', borderBottom: '1px solid var(--border)', backgroundColor: 'var(--background-alt)', fontSize: '0.8rem', fontWeight: 700 }}>
                By Product Group
              </div>
              <div className="table-responsive">
                <table className="grid-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Total</th>
                      <th>Active</th>
                      <th>Released</th>
                      <th>Overdue</th>
                      <th>Avg Cycle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.productRows.map(r => (
                      <tr key={r.name}>
                        <td style={{ fontWeight: 600 }}>{r.name}</td>
                        <td>{renderClickableNum(r.total, { title: `${r.name} — All Tasks`, bucket: 'all', rowProduct: r.name })}</td>
                        <td>{renderClickableNum(r.active, { title: `${r.name} — Active Tasks`, bucket: 'active', rowProduct: r.name })}</td>
                        <td>{renderClickableNum(r.released, { title: `${r.name} — Released Tasks`, bucket: 'released', rowProduct: r.name }, '#10b981', true)}</td>
                        <td>{renderClickableNum(r.overdue, { title: `${r.name} — Overdue Tasks`, bucket: 'overdue', rowProduct: r.name }, '#ef4444', true)}</td>
                        <td style={{ color: 'var(--text-secondary)' }}>
                          {r.cycleCount > 0
                            ? `${Math.round((r.cycleDaysSum / r.cycleCount) * 10) / 10}d (${Math.round((r.cycleHoursSum / r.cycleCount) * 10) / 10}h)`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ border: '1px solid var(--border)', backgroundColor: 'var(--panel-bg)' }}>
              <div style={{ padding: '0.65rem 0.9rem', borderBottom: '1px solid var(--border)', backgroundColor: 'var(--background-alt)', fontSize: '0.8rem', fontWeight: 700 }}>
                By Source
              </div>
              <div className="table-responsive">
                <table className="grid-table">
                  <thead>
                    <tr>
                      <th>Source</th>
                      <th>Total</th>
                      <th>Active</th>
                      <th>Released</th>
                      <th>Completion</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.sourceRows.map(r => {
                      const pct = r.total > 0 ? Math.round((r.released / r.total) * 100) : 0;
                      return (
                        <tr key={r.name}>
                          <td style={{ fontWeight: 600 }}>{r.name}</td>
                          <td>{renderClickableNum(r.total, { title: `${r.name} — All Tasks`, bucket: 'all', rowSource: r.name })}</td>
                          <td>{renderClickableNum(r.active, { title: `${r.name} — Active Tasks`, bucket: 'active', rowSource: r.name })}</td>
                          <td>{renderClickableNum(r.released, { title: `${r.name} — Released Tasks`, bucket: 'released', rowSource: r.name }, '#10b981', true)}</td>
                          <td>{pct}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* 4. Team Workload & ClickUp Status Distribution */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '1rem' }}>
            <div style={{ border: '1px solid var(--border)', backgroundColor: 'var(--panel-bg)' }}>
              <div style={{ padding: '0.65rem 0.9rem', borderBottom: '1px solid var(--border)', backgroundColor: 'var(--background-alt)', fontSize: '0.8rem', fontWeight: 700 }}>
                Workload by ClickUp Assignee / POC
              </div>
              <div className="table-responsive" style={{ maxHeight: '340px', overflowY: 'auto' }}>
                <table className="grid-table">
                  <thead>
                    <tr>
                      <th>Assignee</th>
                      <th>Active</th>
                      <th>Overdue</th>
                      <th>Released</th>
                      <th>Avg Cycle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.assigneeRows.map(r => (
                      <tr key={r.name}>
                        <td style={{ fontWeight: 600 }}>{r.name}</td>
                        <td>{renderClickableNum(r.active, { title: `${r.name} — Active Tasks`, bucket: 'active', rowAssignee: r.name }, 'var(--primary)', true)}</td>
                        <td>{renderClickableNum(r.overdue, { title: `${r.name} — Overdue Tasks`, bucket: 'overdue', rowAssignee: r.name }, '#ef4444', true)}</td>
                        <td>{renderClickableNum(r.released, { title: `${r.name} — Released Tasks`, bucket: 'released', rowAssignee: r.name }, '#10b981')}</td>
                        <td style={{ color: 'var(--text-secondary)' }}>
                          {r.cycleCount > 0
                            ? `${Math.round((r.cycleDaysSum / r.cycleCount) * 10) / 10}d (${Math.round((r.cycleHoursSum / r.cycleCount) * 10) / 10}h)`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ border: '1px solid var(--border)', backgroundColor: 'var(--panel-bg)' }}>
              <div style={{ padding: '0.65rem 0.9rem', borderBottom: '1px solid var(--border)', backgroundColor: 'var(--background-alt)', fontSize: '0.8rem', fontWeight: 700 }}>
                Active Tasks by ClickUp Status
              </div>
              <div className="table-responsive" style={{ maxHeight: '340px', overflowY: 'auto' }}>
                <table className="grid-table">
                  <thead>
                    <tr>
                      <th>ClickUp Status</th>
                      <th>Active Tasks</th>
                      <th>Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.clickupStatusRows.map(r => {
                      const share = summary.active > 0 ? Math.round((r.count / summary.active) * 100) : 0;
                      return (
                        <tr key={r.status}>
                          <td>
                            {r.status === 'NO CLICKUP STATUS' ? (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.74rem' }}>No ClickUp Status</span>
                            ) : (
                              <span style={getClickupBadgeStyle(r.status)}>{r.status}</span>
                            )}
                          </td>
                          <td>{renderClickableNum(r.count, { title: `ClickUp Status: ${r.status}`, bucket: 'active', rowClickupStatus: r.status }, 'var(--text-primary)', true)}</td>
                          <td style={{ color: 'var(--text-secondary)' }}>{share}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lazy-Loaded Drilldown Side Drawer */}
      {drilldown && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            display: 'flex',
            alignItems: 'stretch',
            justifyContent: 'flex-end',
            zIndex: 1000
          }}
          onClick={() => setDrilldown(null)}
        >
          <div
            style={{
              backgroundColor: 'var(--panel-bg)',
              borderLeft: '1px solid var(--border)',
              width: 'min(760px, 94vw)',
              height: '100vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '-12px 0 40px rgba(0, 0, 0, 0.2)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{
              padding: '0.85rem 1.15rem',
              borderBottom: '1px solid var(--border)',
              backgroundColor: 'var(--background-alt)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {drilldown.title}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  {drilldownLoading ? 'Fetching matching tasks...' : `${drilldownTotalItems} task${drilldownTotalItems === 1 ? '' : 's'} found · Click a row to open preview`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrilldown(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '4px' }}
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="table-responsive" style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
              {drilldownLoading ? (
                <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Loading tasks...
                </div>
              ) : drilldownTasks.length === 0 ? (
                <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  No tasks match this filter.
                </div>
              ) : (
                <table className="grid-table" style={{ width: '100%', minWidth: 0, tableLayout: 'fixed' }}>
                  <thead>
                    <tr>
                      <th style={{ width: '46%' }}>Task</th>
                      <th style={{ width: '18%' }}>Status</th>
                      <th style={{ width: '20%' }}>POC / CU</th>
                      <th style={{ width: '16%' }}>Release</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drilldownTasks.map(t => (
                      <tr
                        key={`${t.source}-${t.id}`}
                        style={{ cursor: 'pointer' }}
                        onClick={() => {
                          setDrilldown(null);
                          setPreviewProductId(t.id);
                        }}
                      >
                        <td style={{ fontWeight: 600, whiteSpace: 'normal', wordBreak: 'break-word', overflow: 'hidden' }}>
                          <div style={{ lineHeight: 1.35 }}>{t.title}</div>
                          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 500, marginTop: '2px' }}>
                            {t.source}{t.product ? ` · ${t.product}` : ''}
                          </div>
                        </td>
                        <td style={{ overflow: 'hidden' }}>
                          {t.clickupStatus ? (
                            <span style={getClickupBadgeStyle(t.clickupStatus)}>{t.clickupStatus}</span>
                          ) : (
                            <span style={{ color: 'var(--text-secondary)', fontSize: '0.74rem' }}>{t.status || '—'}</span>
                          )}
                        </td>
                        <td style={{ color: 'var(--text-secondary)', overflow: 'hidden' }}>
                          <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.poc || '—'}</div>
                          {t.clickupAssignee && (
                            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              CU: {t.clickupAssignee}
                            </div>
                          )}
                        </td>
                        <td style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {t.finalRelease ? formatDateToShortPattern(t.finalRelease) : t.finalReleaseCompleted ? 'Delivered' : (t.deadline ? `Dev: ${formatDateToShortPattern(t.deadline)}` : '—')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {drilldownTotalPages > 1 && (
              <div style={{
                padding: '0.65rem 1.15rem',
                borderTop: '1px solid var(--border)',
                backgroundColor: 'var(--background-alt)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '0.76rem',
                color: 'var(--text-secondary)'
              }}>
                <span>Page {drilldownPage} of {drilldownTotalPages} ({drilldownTotalItems} items)</span>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={drilldownPage <= 1 || drilldownLoading}
                    onClick={() => fetchDrilldownPage(drilldown, drilldownPage - 1)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '3px 8px' }}
                  >
                    <ChevronLeft size={13} /> Prev
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={drilldownPage >= drilldownTotalPages || drilldownLoading}
                    onClick={() => fetchDrilldownPage(drilldown, drilldownPage + 1)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '3px 8px' }}
                  >
                    Next <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </TabContainer>
  );
};
