import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  X,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Send,
  Copy,
  Check
} from 'lucide-react';
import { TabContainer } from './TabContainer';
import { useDashboard } from '../context/DashboardContext';
import { getClickupBadgeStyle, formatDateToShortPattern } from './common/tableUtils';
import { AnalyticsSkeleton, SkeletonTableRows } from './common/Skeleton';

interface AnalyticsSummary {
  total: number;
  released: number;
  cancelled?: number;
  active: number;
  blockers: number;
  overdue: number;
  releaseRate: number;
  onTimeRate: number | null;
  onTimeEligible: number;
  avgCycleDays: number | null;
  avgCycleHours: number | null;
  cycleCount: number;
  kpiDeltas?: {
    total: number | null;
    releaseRate: number | null;
    onTimeRate: number | null;
    avgCycleHours: number | null;
    overdue: number | null;
    blockers: number | null;
    cancelled?: number | null;
    compareLabel?: string;
  } | null;
  stageRows: Array<{ index: number; label: string; count: number; avgDays: number | null; avgHours: number | null }>;
  productRows: Array<{ name: string; total: number; active: number; released: number; overdue: number; cycleDaysSum: number; cycleHoursSum: number; cycleCount: number }>;
  sourceRows: Array<{ name: string; total: number; active: number; released: number; overdue: number; cycleDaysSum?: number; cycleHoursSum?: number; cycleCount?: number }>;
  clickupStatusRows: Array<{
    status: string;
    count: number;
    aging?: { '0-7d': number; '8-14d': number; '15-30d': number; '30d+': number };
  }>;
  weeklyTrend: Array<{ label: string; startIso: string; endIso: string; created: number; released: number }>;
  agingRows?: Array<{ key: string; label: string; count: number }>;
  milestonePocRows?: Array<{
    poc: string;
    assigned: number;
    completed: number;
    overdue: number;
    completionRate: number;
    avgDays: number | null;
    avgHours: number | null;
    prevMonthAvgHours?: number | null;
    avgHoursDelta?: number | null;
  }>;
  campaignAnalytics?: {
    totalCampaigns: number;
    trackingActiveCount: number;
    trackingCompletedCount: number;
    totalViews: number;
    totalRecipientsDone: number;
    totalRecipientsTotal: number;
    byChannel?: Array<{ channel: string; campaigns: number; done: number; left: number; views: number }>;
    byRecipient: Array<{ recipient: string; campaigns: number; done: number; left: number; views: number }>;
  };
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
  ageRange?: string;
  campaignFilter?: string;
  campaignRecipient?: string;
  campaignChannel?: string;
  rowMilestonePoc?: string;
  milestoneFilter?: string;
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
  durationDays?: number | null;
  durationHours?: number | null;
}

type DatePreset = 'all' | '7d' | '30d' | '90d' | 'this-month' | 'custom';

export const AnalyticsView: React.FC = () => {
  const { productGroups, workingDays, workingHoursPerDay, setPreviewProductId } = useDashboard();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [sourcesList, setSourcesList] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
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

  // AI Executive Summary & Ask Analytics state
  const [aiInsight, setAiInsight] = useState<{
    headline: string;
    bullets: string[];
    risks: string[];
    nextAction: string;
  } | null>(null);
  const [aiSummaryLoading, setAiSummaryLoading] = useState(false);
  const [aiSummaryError, setAiSummaryError] = useState<string | null>(null);
  const [aiCopied, setAiCopied] = useState(false);

  const [aiQuestion, setAiQuestion] = useState('');
  const [aiQueryLoading, setAiQueryLoading] = useState(false);
  const [aiQueryError, setAiQueryError] = useState<string | null>(null);
  const [aiQueryNote, setAiQueryNote] = useState<string | null>(null);
  const [aiAnswerResult, setAiAnswerResult] = useState<{
    answer: string;
    bullets: string[];
    cfg?: DrilldownConfig;
  } | null>(null);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [tableSorts, setTableSorts] = useState<Record<string, { field: string; asc: boolean }>>({});

  const toggleTableSort = (tableKey: string, field: string, defaultAsc = false) => {
    setTableSorts(prev => {
      const current = prev[tableKey];
      if (current && current.field === field) {
        return { ...prev, [tableKey]: { field, asc: !current.asc } };
      }
      return { ...prev, [tableKey]: { field, asc: defaultAsc } };
    });
  };

  const renderSortTh = (tableKey: string, field: string, label: string, defaultAsc = false) => {
    const current = tableSorts[tableKey];
    const isActive = current?.field === field;
    return (
      <th
        onClick={() => toggleTableSort(tableKey, field, defaultAsc)}
        style={{ cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}
        title={`Sort by ${label}`}
      >
        {label} {isActive ? (current.asc ? '▲' : '▼') : ''}
      </th>
    );
  };

  const sortRows = <T,>(rows: T[], tableKey: string, getValue: (row: T, field: string) => string | number | null): T[] => {
    const sortCfg = tableSorts[tableKey];
    if (!sortCfg) return rows;
    const { field, asc } = sortCfg;
    return [...rows].sort((a, b) => {
      const va = getValue(a, field);
      const vb = getValue(b, field);
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      if (typeof va === 'number' && typeof vb === 'number') {
        return asc ? va - vb : vb - va;
      }
      return asc
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
  };

  const buildBaseParams = useCallback(() => {
    const params = new URLSearchParams();
    params.set('datePreset', datePreset);
    if (datePreset === 'custom') {
      if (customStartDate) params.set('startDate', customStartDate);
      if (customEndDate) params.set('endDate', customEndDate);
    }
    params.set('product', productFilter);
    params.set('source', sourceFilter);
    if (superPriorityOnly) params.set('superPriority', 'true');
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    return params;
  }, [datePreset, customStartDate, customEndDate, productFilter, sourceFilter, superPriorityOnly, searchQuery]);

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
      if (cfg.ageRange) params.set('ageRange', cfg.ageRange);
      if (cfg.campaignFilter) params.set('campaignFilter', cfg.campaignFilter);
      if (cfg.campaignRecipient) params.set('campaignRecipient', cfg.campaignRecipient);
      if (cfg.campaignChannel) params.set('campaignChannel', cfg.campaignChannel);
      if (cfg.rowMilestonePoc) params.set('rowMilestonePoc', cfg.rowMilestonePoc);
      if (cfg.milestoneFilter) params.set('milestoneFilter', cfg.milestoneFilter);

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

  const getApiHeaders = () => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-workspace-id': localStorage.getItem('active-workspace-id') || 'ws-default'
    };
    const userId = localStorage.getItem('logged-in-user-id');
    const authToken = localStorage.getItem('auth-token');
    if (userId) headers['x-user-id'] = userId;
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    return headers;
  };

  const handleGenerateAiSummary = async () => {
    if (!summary || aiSummaryLoading) return;
    setAiSummaryLoading(true);
    setAiSummaryError(null);
    try {
      const res = await fetch('/api/data', {
        method: 'POST',
        headers: getApiHeaders(),
        body: JSON.stringify({
          action: 'analytics-ai-summary',
          data: {
            summary,
            filters: { datePreset, productFilter, sourceFilter, superPriorityOnly }
          }
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setAiSummaryError(json.error || 'Failed to generate AI summary.');
      } else {
        setAiInsight(json.insight || null);
      }
    } catch (err: any) {
      setAiSummaryError(err.message || 'Network error.');
    } finally {
      setAiSummaryLoading(false);
    }
  };

  const handleCopyAiSummary = () => {
    if (!aiInsight) return;
    const lines = [
      `*Analytics Summary:* ${aiInsight.headline}`,
      '',
      '*Key Insights:*',
      ...(aiInsight.bullets || []).map(b => `• ${b}`),
      '',
      '*Risks:*',
      ...(aiInsight.risks || []).map(r => `• ${r}`),
      '',
      `*Recommended Next Action:* ${aiInsight.nextAction}`
    ].join('\n');
    navigator.clipboard.writeText(lines);
    setAiCopied(true);
    setTimeout(() => setAiCopied(false), 2000);
  };

  const handleAskAnalytics = async (customQuestion?: string) => {
    const q = (customQuestion ?? aiQuestion).trim();
    if (!q || !summary || aiQueryLoading) return;
    if (customQuestion) setAiQuestion(customQuestion);
    setAiQueryLoading(true);
    setAiQueryError(null);
    setAiQueryNote(null);
    setAiAnswerResult(null);
    try {
      const res = await fetch('/api/data', {
        method: 'POST',
        headers: getApiHeaders(),
        body: JSON.stringify({
          action: 'analytics-ai-query',
          data: {
            question: q,
            summary,
            availableProducts: (summary.productRows || []).map(r => r.name),
            availableSources: (summary.sourceRows || []).map(r => r.name),
            availableClickupStatuses: (summary.clickupStatusRows || []).map(r => r.status),
            availableMilestonePocs: (summary.milestonePocRows || []).map(r => r.poc)
          }
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.queryConfig) {
        setAiQueryError(json.error || 'Could not interpret that question.');
        return;
      }
      const qc = json.queryConfig;
      const cfg: DrilldownConfig = {
        title: qc.title || `AI: ${q}`,
        bucket: qc.bucket || 'all',
        rowProduct: qc.rowProduct || undefined,
        rowSource: qc.rowSource || undefined,
        rowClickupStatus: qc.rowClickupStatus || undefined,
        ageRange: qc.ageRange || undefined,
        stageIndex: typeof qc.stageIndex === 'number' ? qc.stageIndex : undefined,
        rowMilestonePoc: qc.rowMilestonePoc || undefined,
        milestoneFilter: qc.milestoneFilter || undefined,
        campaignFilter: qc.campaignFilter || undefined,
        campaignChannel: qc.campaignChannel || undefined
      };
      if (json.mode === 'answer' && json.answer) {
        setAiAnswerResult({
          answer: json.answer,
          bullets: Array.isArray(json.bullets) ? json.bullets : [],
          cfg: qc.bucket ? cfg : undefined
        });
      } else {
        if (qc.explanation) setAiQueryNote(qc.explanation);
        openDrilldown(cfg);
      }
    } catch (err: any) {
      setAiQueryError(err.message || 'Network error.');
    } finally {
      setAiQueryLoading(false);
    }
  };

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
            className="filter-select"
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value as DatePreset)}
          >
            <option value="all">All Time</option>
            <option value="this-month">This Month</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="custom">Custom Range</option>
          </select>
          {datePreset === 'custom' && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <input
                type="date"
                aria-label="Start date"
                value={customStartDate}
                max={customEndDate || undefined}
                onChange={(e) => setCustomStartDate(e.target.value)}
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
              />
              <span style={{ color: 'var(--text-muted)', fontSize: '0.74rem', fontWeight: 600 }}>to</span>
              <input
                type="date"
                aria-label="End date"
                value={customEndDate}
                min={customStartDate || undefined}
                onChange={(e) => setCustomEndDate(e.target.value)}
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
              />
              {(customStartDate || customEndDate) && (
                <button
                  type="button"
                  title="Clear date range"
                  onClick={() => {
                    setCustomStartDate('');
                    setCustomEndDate('');
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '28px',
                    height: '32px',
                    borderRadius: '6px',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--panel-bg)',
                    color: 'var(--text-muted)',
                    cursor: 'pointer'
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          )}
          <select
            className="filter-select"
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
          >
            <option value="All">All Products</option>
            {productGroups.map(pg => (
              <option key={pg.id || pg.name} value={pg.name}>{pg.name}</option>
            ))}
          </select>
          <select
            className="filter-select"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
          >
            <option value="All">All Sources</option>
            {sourcesList.map(src => (
              <option key={src} value={src}>{src}</option>
            ))}
          </select>
          <label style={{ cursor: 'pointer', userSelect: 'none' }}>
            <input
              type="checkbox"
              className="form-checkbox"
              checked={superPriorityOnly}
              onChange={(e) => setSuperPriorityOnly(e.target.checked)}
              style={{ cursor: 'pointer' }}
            />
            Super Priority Only
          </label>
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
      rightExtra={
        <button
          type="button"
          onClick={() => setShowAiPanel(prev => !prev)}
          className="btn btn-sm"
          title="Open AI Analytics Assistant"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            height: '32px',
            padding: '0 12px',
            borderRadius: '8px',
            fontWeight: 700,
            fontSize: '0.78rem',
            cursor: 'pointer',
            border: '1px solid rgba(123, 97, 255, 0.45)',
            background: showAiPanel ? 'var(--primary)' : 'rgba(123, 97, 255, 0.1)',
            color: showAiPanel ? '#ffffff' : 'var(--primary)',
            transition: 'all 0.15s ease'
          }}
        >
          <Sparkles size={14} />
          Ask AI
        </button>
      }
    >
      {loading || !summary ? (
        <AnalyticsSkeleton />
      ) : (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '1rem 1.25rem 2rem 1.25rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* 0. AI Ask & Executive Summary Strip (toggled from top-right Ask AI button) */}
          {showAiPanel && (
          <div style={{
            border: '1px solid rgba(123, 97, 255, 0.28)',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, rgba(123, 97, 255, 0.05) 0%, rgba(16, 185, 129, 0.03) 100%)',
            padding: '0.75rem 0.9rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--primary)', fontWeight: 700, fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                <Sparkles size={15} />
                <span>Ask Analytics</span>
              </div>
              <form
                onSubmit={(e) => { e.preventDefault(); void handleAskAnalytics(); }}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: '240px' }}
              >
                <input
                  type="text"
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  placeholder="Ask in plain English (e.g. 'Coach LMS tasks stuck in Testing 15+ days' or 'Overdue tasks for Akash Sharma')..."
                  style={{
                    flex: 1,
                    height: '32px',
                    padding: '0 10px',
                    borderRadius: '8px',
                    border: '1px solid var(--border)',
                    background: 'var(--panel-bg)',
                    color: 'var(--text-primary)',
                    fontSize: '0.78rem',
                    outline: 'none'
                  }}
                />
                <button
                  type="submit"
                  disabled={aiQueryLoading || !aiQuestion.trim()}
                  className="btn btn-primary btn-sm"
                  style={{ height: '32px', padding: '0 12px', display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' }}
                >
                  <Send size={12} />
                  {aiQueryLoading ? 'Thinking...' : 'Ask'}
                </button>
              </form>
              <button
                type="button"
                onClick={() => void handleGenerateAiSummary()}
                disabled={aiSummaryLoading}
                className="btn btn-secondary btn-sm"
                style={{ height: '32px', padding: '0 12px', display: 'inline-flex', alignItems: 'center', gap: '5px', borderColor: 'rgba(123, 97, 255, 0.35)', color: 'var(--primary)', whiteSpace: 'nowrap' }}
              >
                <Sparkles size={13} className={aiSummaryLoading ? 'animate-spin' : ''} />
                {aiSummaryLoading ? 'Summarizing...' : aiInsight ? 'Refresh AI Summary' : 'AI Executive Summary'}
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Try:</span>
              {[
                'Tasks stuck 30+ days stale',
                'Blocked active tasks',
                'Tasks in Testing over 15 days',
                'Overdue Dev milestones'
              ].map(sample => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => void handleAskAnalytics(sample)}
                  style={{
                    fontSize: '0.68rem',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    border: '1px solid var(--border)',
                    background: 'var(--panel-bg)',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer'
                  }}
                >
                  {sample}
                </button>
              ))}
              {aiQueryNote && (
                <span style={{ fontSize: '0.72rem', color: 'var(--primary)', fontWeight: 600, marginLeft: 'auto' }}>
                  {aiQueryNote}
                </span>
              )}
            </div>

            {(aiQueryError || aiSummaryError) && (
              <div style={{ fontSize: '0.75rem', color: '#ef4444', fontWeight: 600 }}>
                {aiQueryError || aiSummaryError}
              </div>
            )}

            {aiAnswerResult && (
              <div style={{
                background: 'var(--panel-bg)',
                border: '1px solid rgba(123, 97, 255, 0.3)',
                borderRadius: '8px',
                padding: '0.75rem 0.9rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.4 }}>
                    {aiAnswerResult.answer}
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    {aiAnswerResult.cfg && (
                      <button
                        type="button"
                        onClick={() => openDrilldown(aiAnswerResult.cfg!)}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '3px 9px', fontSize: '0.72rem', color: 'var(--primary)', borderColor: 'rgba(123, 97, 255, 0.35)' }}
                      >
                        View Matching Tasks →
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAiAnswerResult(null)}
                      title="Dismiss answer"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '2px' }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
                {aiAnswerResult.bullets.length > 0 && (
                  <ul style={{ margin: 0, paddingLeft: '1.15rem', fontSize: '0.76rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {aiAnswerResult.bullets.map((b, i) => <li key={i}>{b}</li>)}
                  </ul>
                )}
              </div>
            )}

            {aiInsight && (
              <div style={{
                background: 'var(--panel-bg)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                padding: '0.8rem 0.95rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.35 }}>
                    {aiInsight.headline}
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={handleCopyAiSummary}
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '3px 9px', fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      {aiCopied ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiInsight(null)}
                      title="Dismiss summary"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '2px' }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.75rem' }}>
                  <div>
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      Key Insights
                    </div>
                    <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {(aiInsight.bullets || []).map((b, i) => <li key={i}>{b}</li>)}
                    </ul>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', color: '#ef4444', marginBottom: '4px' }}>
                      Risks & Bottlenecks
                    </div>
                    <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {(aiInsight.risks || []).map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                    {aiInsight.nextAction && (
                      <div style={{ marginTop: '6px', fontSize: '0.76rem', fontWeight: 600, color: 'var(--primary)' }}>
                        Next: {aiInsight.nextAction}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
          )}

          {/* 1. Top KPI Strip */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            border: '1px solid var(--border)',
            borderRadius: '10px',
            overflow: 'hidden',
            backgroundColor: 'var(--panel-bg)'
          }}>
            {[
              {
                label: 'Tasks & Release Rate',
                value: (
                  <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: '8px' }}>
                    <span>{summary.total}</span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#10b981' }}>
                      {summary.releaseRate}% shipped
                    </span>
                  </span>
                ),
                sub: `${summary.active} active · ${summary.released} released`,
                icon: <BarChart3 size={15} style={{ color: 'var(--primary)' }} />,
                cfg: { title: 'All Matching Tasks', bucket: 'all' },
                clickable: summary.total > 0,
                delta: summary.kpiDeltas?.releaseRate ?? null,
                deltaUnit: '%',
                higherIsBetter: true
              },
              {
                label: 'On-Time Delivery',
                value: summary.onTimeRate !== null ? `${summary.onTimeRate}%` : '—',
                sub: summary.onTimeEligible > 0 ? `Based on ${summary.onTimeEligible} committed tasks` : 'No committed dates yet',
                icon: <CheckCircle2 size={15} style={{ color: '#0ea5e9' }} />,
                cfg: { title: 'On-Time Released Tasks', bucket: 'on-time' },
                clickable: summary.onTimeEligible > 0,
                delta: summary.kpiDeltas?.onTimeRate ?? null,
                deltaUnit: '%',
                higherIsBetter: true
              },
              {
                label: 'Avg Cycle Time',
                value: summary.avgCycleHours !== null ? `${summary.avgCycleHours}h` : '—',
                sub: summary.avgCycleDays !== null ? `${summary.avgCycleDays} working days (${workingHoursPerDay}h/day)` : 'Needs Created & Release dates',
                icon: <Clock size={15} style={{ color: '#8b5cf6' }} />,
                cfg: { title: `Cycle Time Tasks (${summary.cycleCount})`, bucket: 'cycle' },
                clickable: summary.cycleCount > 0,
                delta: summary.kpiDeltas?.avgCycleHours ?? null,
                deltaUnit: 'h',
                higherIsBetter: false
              },
              {
                label: 'Overdue Milestones',
                value: summary.overdue,
                sub: 'Active tasks past planned date',
                icon: <AlertTriangle size={15} style={{ color: '#f59e0b' }} />,
                cfg: { title: 'Overdue Active Tasks', bucket: 'overdue' },
                clickable: summary.overdue > 0,
                delta: summary.kpiDeltas?.overdue ?? null,
                deltaUnit: '',
                higherIsBetter: false
              },
              {
                label: 'Active Blockers',
                value: summary.blockers,
                sub: 'Tasks currently flagged blocked',
                icon: <ShieldAlert size={15} style={{ color: '#ef4444' }} />,
                cfg: { title: 'Blocked Active Tasks', bucket: 'blockers' },
                clickable: summary.blockers > 0,
                delta: summary.kpiDeltas?.blockers ?? null,
                deltaUnit: '',
                higherIsBetter: false
              },
              {
                label: 'Cancelled',
                value: summary.cancelled ?? 0,
                sub: 'Requests marked cancelled',
                icon: <XCircle size={15} style={{ color: '#64748b' }} />,
                cfg: { title: 'Cancelled Tasks', bucket: 'cancelled' },
                clickable: (summary.cancelled ?? 0) > 0,
                delta: summary.kpiDeltas?.cancelled ?? null,
                deltaUnit: '',
                higherIsBetter: false
              }
            ].map((kpi, idx) => {
              const delta = kpi.delta;
              const isGood = delta !== null && (kpi.higherIsBetter ? delta > 0 : delta < 0);
              const isBad = delta !== null && (kpi.higherIsBetter ? delta < 0 : delta > 0);
              const deltaColor = isGood ? '#10b981' : isBad ? '#ef4444' : 'var(--text-muted)';
              const deltaText = delta === null
                ? null
                : delta > 0
                  ? `↑ +${delta}${kpi.deltaUnit}`
                  : delta < 0
                    ? `↓ ${Math.abs(delta)}${kpi.deltaUnit}`
                    : `0${kpi.deltaUnit}`;
              return (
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
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                    {kpi.value}
                  </span>
                  {deltaText !== null && (
                    <span
                      title={summary.kpiDeltas?.compareLabel || 'Compared to last month'}
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        color: deltaColor,
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {deltaText}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                  {kpi.sub}
                </div>
              </div>
              );
            })}
          </div>

          {/* 2. Stage Bottlenecks + Weekly Trend */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '1rem', alignItems: 'stretch' }}>
            <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden', backgroundColor: 'var(--panel-bg)' }}>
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

            <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden', backgroundColor: 'var(--panel-bg)' }}>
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
              {(() => {
                const niceMax = Math.max(4, Math.ceil(maxTrendVal / 10) * 10);
                const midVal = Math.round(niceMax / 2);
                const plotHeight = 148;
                return (
                  <div style={{ padding: '1rem 1rem 0.85rem 0.75rem' }}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'stretch' }}>
                      {/* Y-axis ticks */}
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          alignItems: 'flex-end',
                          height: `${plotHeight}px`,
                          paddingRight: '4px',
                          fontSize: '0.65rem',
                          color: 'var(--text-muted)',
                          fontWeight: 600,
                          userSelect: 'none',
                          flexShrink: 0,
                          minWidth: '24px'
                        }}
                      >
                        <span>{niceMax}</span>
                        <span>{midVal}</span>
                        <span>0</span>
                      </div>

                      {/* Plot area with horizontal gridlines + bars */}
                      <div style={{ flex: 1, position: 'relative' }}>
                        {/* Gridlines */}
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            height: `${plotHeight}px`,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            pointerEvents: 'none'
                          }}
                        >
                          <div style={{ borderTop: '1px dashed var(--border)', width: '100%' }} />
                          <div style={{ borderTop: '1px dashed var(--border)', width: '100%' }} />
                          <div style={{ borderTop: '1px solid var(--border)', width: '100%' }} />
                        </div>

                        {/* Week columns */}
                        <div
                          style={{
                            position: 'relative',
                            display: 'grid',
                            gridTemplateColumns: 'repeat(8, 1fr)',
                            gap: '0.4rem',
                            height: `${plotHeight}px`,
                            alignItems: 'end',
                            padding: '0 4px'
                          }}
                        >
                          {summary.weeklyTrend.map(w => {
                            const cH = Math.round((w.created / niceMax) * (plotHeight - 20));
                            const rH = Math.round((w.released / niceMax) * (plotHeight - 20));
                            return (
                              <div
                                key={w.startIso}
                                style={{
                                  display: 'flex',
                                  alignItems: 'flex-end',
                                  justifyContent: 'center',
                                  gap: '4px',
                                  height: '100%'
                                }}
                              >
                                {/* Created bar + label directly above bar */}
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                                  <span style={{ fontSize: '0.65rem', fontWeight: 700, lineHeight: 1 }}>
                                    {renderClickableNum(w.created, { title: `Created Week of ${w.label}`, bucket: 'weekly-created', weekStart: w.startIso, weekEnd: w.endIso }, 'var(--primary)')}
                                  </span>
                                  <div
                                    onClick={() => w.created > 0 && openDrilldown({ title: `Created Week of ${w.label}`, bucket: 'weekly-created', weekStart: w.startIso, weekEnd: w.endIso }, w.created)}
                                    title={`Week of ${w.label} — Created: ${w.created} (click to view)`}
                                    style={{
                                      width: '18px',
                                      height: `${Math.max(w.created > 0 ? 4 : 0, cH)}px`,
                                      backgroundColor: 'var(--primary)',
                                      borderRadius: '2px 2px 0 0',
                                      cursor: w.created > 0 ? 'pointer' : 'default',
                                      transition: 'height 0.25s ease'
                                    }}
                                  />
                                </div>

                                {/* Released bar + label directly above bar */}
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                                  <span style={{ fontSize: '0.65rem', fontWeight: 700, lineHeight: 1 }}>
                                    {renderClickableNum(w.released, { title: `Released Week of ${w.label}`, bucket: 'weekly-released', weekStart: w.startIso, weekEnd: w.endIso }, '#10b981')}
                                  </span>
                                  <div
                                    onClick={() => w.released > 0 && openDrilldown({ title: `Released Week of ${w.label}`, bucket: 'weekly-released', weekStart: w.startIso, weekEnd: w.endIso }, w.released)}
                                    title={`Week of ${w.label} — Released: ${w.released} (click to view)`}
                                    style={{
                                      width: '18px',
                                      height: `${Math.max(w.released > 0 ? 4 : 0, rH)}px`,
                                      backgroundColor: '#10b981',
                                      borderRadius: '2px 2px 0 0',
                                      cursor: w.released > 0 ? 'pointer' : 'default',
                                      transition: 'height 0.25s ease'
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* X-axis week labels */}
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(8, 1fr)',
                            gap: '0.4rem',
                            padding: '6px 4px 0'
                          }}
                        >
                          {summary.weeklyTrend.map((w, idx) => {
                            const shortMos = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                            const [, sm, sd] = (w.startIso || '').split('-').map(Number);
                            const [, em, ed] = (w.endIso || '').split('-').map(Number);
                            const isCurrentWeek = idx === summary.weeklyTrend.length - 1;
                            const sameMonth = sm && em && sm === em;
                            return (
                              <div
                                key={`${w.startIso}-label`}
                                title={`${w.startIso} to ${w.endIso}`}
                                style={{
                                  textAlign: 'center',
                                  fontSize: '0.64rem',
                                  color: isCurrentWeek ? 'var(--primary)' : 'var(--text-secondary)',
                                  fontWeight: isCurrentWeek ? 700 : 600,
                                  lineHeight: 1.25
                                }}
                              >
                                {sameMonth ? (
                                  <div>{sd}–{ed} {shortMos[sm - 1]}</div>
                                ) : sm && em ? (
                                  <>
                                    <div>{sd} {shortMos[sm - 1]} –</div>
                                    <div>{ed} {shortMos[em - 1]}</div>
                                  </>
                                ) : (
                                  <div>{w.label}</div>
                                )}
                                {isCurrentWeek && (
                                  <div style={{ fontSize: '0.58rem', color: 'var(--primary)', fontWeight: 700, marginTop: '1px' }}>
                                    This Week
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* 3. Product Group + Aging (left) & By Source (right) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '1rem', alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden', backgroundColor: 'var(--panel-bg)' }}>
              <div style={{ padding: '0.65rem 0.9rem', borderBottom: '1px solid var(--border)', backgroundColor: 'var(--background-alt)', fontSize: '0.8rem', fontWeight: 700 }}>
                By Product Group
              </div>
              <div className="table-responsive">
                <table className="grid-table">
                  <thead>
                    <tr>
                      {renderSortTh('product', 'name', 'Product', true)}
                      {renderSortTh('product', 'total', 'Total')}
                      {renderSortTh('product', 'active', 'Active')}
                      {renderSortTh('product', 'released', 'Released')}
                      {renderSortTh('product', 'overdue', 'Overdue')}
                      {renderSortTh('product', 'avgCycle', 'Avg Cycle')}
                    </tr>
                  </thead>
                  <tbody>
                    {sortRows(summary.productRows, 'product', (r, f) => {
                      if (f === 'name') return r.name;
                      if (f === 'total') return r.total;
                      if (f === 'active') return r.active;
                      if (f === 'released') return r.released;
                      if (f === 'overdue') return r.overdue;
                      if (f === 'avgCycle') return r.cycleCount > 0 ? r.cycleHoursSum / r.cycleCount : null;
                      return 0;
                    }).map(r => (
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

              <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden', backgroundColor: 'var(--panel-bg)' }}>
                <div style={{
                  padding: '0.65rem 0.9rem',
                  borderBottom: '1px solid var(--border)',
                  backgroundColor: 'var(--background-alt)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Active Task Aging / Stale Queue
                  </span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                    Working days since created
                  </span>
                </div>
                <div className="table-responsive">
                  <table className="grid-table">
                    <thead>
                      <tr>
                        {renderSortTh('aging', 'label', 'Age Bucket', true)}
                        {renderSortTh('aging', 'count', 'Active Tasks')}
                        {renderSortTh('aging', 'share', 'Share')}
                      </tr>
                    </thead>
                    <tbody>
                      {sortRows(summary.agingRows || [], 'aging', (row, f) => {
                        if (f === 'label') return row.label;
                        if (f === 'count' || f === 'share') return row.count;
                        return 0;
                      }).map(row => {
                        const share = summary.active > 0 ? Math.round((row.count / summary.active) * 100) : 0;
                        const isStale = row.key === '30d+';
                        const isMid = row.key === '15-30d';
                        const color = isStale ? '#ef4444' : isMid ? '#f59e0b' : 'var(--text-primary)';
                        return (
                          <tr key={row.key}>
                            <td style={{ fontWeight: 600, color: isStale ? '#ef4444' : 'var(--text-primary)' }}>
                              {row.label}
                            </td>
                            <td>
                              {renderClickableNum(
                                row.count,
                                { title: `Active Tasks — ${row.label}`, bucket: 'aging', ageRange: row.key },
                                color,
                                isStale || isMid
                              )}
                            </td>
                            <td style={{ color: 'var(--text-secondary)' }}>{share}%</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden', backgroundColor: 'var(--panel-bg)' }}>
              <div style={{ padding: '0.65rem 0.9rem', borderBottom: '1px solid var(--border)', backgroundColor: 'var(--background-alt)', fontSize: '0.8rem', fontWeight: 700 }}>
                By Source
              </div>
              <div className="table-responsive">
                <table className="grid-table">
                  <thead>
                    <tr>
                      {renderSortTh('source', 'name', 'Source', true)}
                      {renderSortTh('source', 'total', 'Total')}
                      {renderSortTh('source', 'active', 'Active')}
                      {renderSortTh('source', 'released', 'Released')}
                      {renderSortTh('source', 'completion', 'Completion')}
                      {renderSortTh('source', 'avgRelease', 'Avg Release')}
                    </tr>
                  </thead>
                  <tbody>
                    {sortRows(summary.sourceRows, 'source', (r, f) => {
                      if (f === 'name') return r.name;
                      if (f === 'total') return r.total;
                      if (f === 'active') return r.active;
                      if (f === 'released') return r.released;
                      if (f === 'completion') return r.total > 0 ? (r.released / r.total) * 100 : 0;
                      if (f === 'avgRelease') return r.cycleCount ? (r.cycleHoursSum || 0) / r.cycleCount : null;
                      return 0;
                    }).map(r => {
                      const pct = r.total > 0 ? Math.round((r.released / r.total) * 100) : 0;
                      return (
                        <tr key={r.name}>
                          <td style={{ fontWeight: 600 }}>{r.name}</td>
                          <td>{renderClickableNum(r.total, { title: `${r.name} — All Tasks`, bucket: 'all', rowSource: r.name })}</td>
                          <td>{renderClickableNum(r.active, { title: `${r.name} — Active Tasks`, bucket: 'active', rowSource: r.name })}</td>
                          <td>{renderClickableNum(r.released, { title: `${r.name} — Released Tasks`, bucket: 'released', rowSource: r.name }, '#10b981', true)}</td>
                          <td>{pct}%</td>
                          <td style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                            {r.cycleCount && r.cycleCount > 0
                              ? `${Math.round(((r.cycleDaysSum || 0) / r.cycleCount) * 10) / 10}d (${Math.round(((r.cycleHoursSum || 0) / r.cycleCount) * 10) / 10}h)`
                              : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* 3. Active Tasks by ClickUp Status (Heatmap Matrix) */}
          <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden', backgroundColor: 'var(--panel-bg)' }}>
            <div style={{
              padding: '0.6rem 0.9rem',
              borderBottom: '1px solid var(--border)',
              backgroundColor: 'var(--background-alt)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem'
            }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Active Tasks by ClickUp Status — Time in Status Heatmap
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                <span>Working days in current status · Low</span>
                <div style={{ display: 'inline-flex', gap: '2px' }}>
                  {[0.12, 0.28, 0.5, 0.78].map(alpha => (
                    <span
                      key={alpha}
                      style={{
                        width: '12px',
                        height: '12px',
                        borderRadius: '3px',
                        backgroundColor: `rgba(123, 97, 255, ${alpha})`,
                        border: '1px solid var(--border-light)'
                      }}
                    />
                  ))}
                </div>
                <span>High · Click any cell to drill down</span>
              </div>
            </div>
            {(() => {
              const ageCols: Array<{ key: '0-7d' | '8-14d' | '15-30d' | '30d+'; label: string; rgb: string }> = [
                { key: '0-7d', label: '0–7d', rgb: '123, 97, 255' },
                { key: '8-14d', label: '8–14d', rgb: '59, 130, 246' },
                { key: '15-30d', label: '15–30d', rgb: '245, 158, 11' },
                { key: '30d+', label: '30d+ (Stale)', rgb: '239, 68, 68' }
              ];
              const maxCell = Math.max(
                1,
                ...summary.clickupStatusRows.flatMap(r => ageCols.map(c => r.aging?.[c.key] || 0))
              );
              return (
                <div className="table-responsive">
                  <table className="grid-table">
                    <thead>
                      <tr>
                        {renderSortTh('clickupStatus', 'status', 'ClickUp Status', true)}
                        {ageCols.map(col => (
                          <th key={col.key} style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>{col.label}</th>
                        ))}
                        {renderSortTh('clickupStatus', 'count', 'Total')}
                        {renderSortTh('clickupStatus', 'share', 'Share')}
                      </tr>
                    </thead>
                    <tbody>
                      {sortRows(summary.clickupStatusRows, 'clickupStatus', (r, f) => {
                        if (f === 'status') return r.status;
                        if (f === 'count' || f === 'share') return r.count;
                        return 0;
                      }).map(r => {
                        const share = summary.active > 0 ? Math.round((r.count / summary.active) * 100) : 0;
                        return (
                          <tr key={r.status}>
                            <td>
                              {r.status === 'NO CLICKUP STATUS' ? (
                                <span style={{ color: 'var(--text-muted)', fontSize: '0.74rem', fontWeight: 600 }}>No ClickUp Status</span>
                              ) : (
                                <span style={getClickupBadgeStyle(r.status)}>{r.status}</span>
                              )}
                            </td>
                            {ageCols.map(col => {
                              const val = r.aging?.[col.key] || 0;
                              const ratio = val > 0 ? val / maxCell : 0;
                              const alpha = val > 0 ? Math.min(0.82, 0.12 + ratio * 0.7) : 0;
                              const useWhiteText = ratio > 0.58;
                              return (
                                <td
                                  key={col.key}
                                  onClick={() => val > 0 && openDrilldown({
                                    title: `${r.status} · ${col.label}`,
                                    bucket: 'aging',
                                    rowClickupStatus: r.status,
                                    ageRange: col.key
                                  }, val)}
                                  title={val > 0 ? `View ${val} active task${val === 1 ? '' : 's'} in ${r.status} (${col.label})` : undefined}
                                  style={{
                                    textAlign: 'center',
                                    fontWeight: val > 0 ? 700 : 500,
                                    backgroundColor: val > 0 ? `rgba(${col.rgb}, ${alpha})` : 'transparent',
                                    color: val === 0 ? 'var(--text-muted)' : useWhiteText ? '#ffffff' : 'var(--text-primary)',
                                    cursor: val > 0 ? 'pointer' : 'default',
                                    transition: 'filter 0.15s',
                                    borderLeft: '1px solid var(--border-light)'
                                  }}
                                >
                                  {val > 0 ? val : '—'}
                                </td>
                              );
                            })}
                            <td style={{ borderLeft: '1px solid var(--border-light)' }}>
                              {renderClickableNum(r.count, { title: `ClickUp Status: ${r.status}`, bucket: 'active', rowClickupStatus: r.status }, 'var(--text-primary)', true)}
                            </td>
                            <td style={{ color: 'var(--text-secondary)' }}>{share}%</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>

          {/* 4. Campaign / Comms Analytics */}
          <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden', backgroundColor: 'var(--panel-bg)' }}>
              <div style={{
                padding: '0.65rem 0.9rem',
                borderBottom: '1px solid var(--border)',
                backgroundColor: 'var(--background-alt)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Campaign / Comms Analytics
                </span>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  {summary.campaignAnalytics?.totalViews ?? 0} total views
                </span>
              </div>
              {summary.campaignAnalytics && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', borderBottom: '1px solid var(--border)' }}>
                    <div style={{ padding: '0.65rem 0.75rem', borderRight: '1px solid var(--border)' }}>
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Comms</div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '2px' }}>
                        {renderClickableNum(summary.campaignAnalytics.totalCampaigns, { title: 'All Campaigns / Comms', bucket: 'campaigns' }, 'var(--text-primary)', true)}
                      </div>
                    </div>
                    <div style={{ padding: '0.65rem 0.75rem', borderRight: '1px solid var(--border)' }}>
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Tracking</div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '2px' }}>
                        {renderClickableNum(summary.campaignAnalytics.trackingActiveCount, { title: 'Campaigns — Tracking Active', bucket: 'campaigns', campaignFilter: 'tracking-active' }, '#2563eb', true)}
                      </div>
                    </div>
                    <div style={{ padding: '0.65rem 0.75rem', borderRight: '1px solid var(--border)' }}>
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Completed</div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '2px' }}>
                        {renderClickableNum(summary.campaignAnalytics.trackingCompletedCount, { title: 'Campaigns — Window Completed', bucket: 'campaigns', campaignFilter: 'tracking-completed' }, '#10b981', true)}
                      </div>
                    </div>
                    <div style={{ padding: '0.65rem 0.75rem' }}>
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Views</div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--primary)', marginTop: '2px' }}>
                        {summary.campaignAnalytics.totalViews}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', alignItems: 'start' }}>
                  <div className="table-responsive" style={{ borderRight: '1px solid var(--border)' }}>
                    <table className="grid-table" style={{ tableLayout: 'fixed', width: '100%' }}>
                      <colgroup>
                        <col style={{ width: '36%' }} />
                        <col style={{ width: '16%' }} />
                        <col style={{ width: '16%' }} />
                        <col style={{ width: '16%' }} />
                        <col style={{ width: '16%' }} />
                      </colgroup>
                      <thead>
                        <tr>
                          {renderSortTh('campaignChannel', 'channel', 'Channel', true)}
                          {renderSortTh('campaignChannel', 'campaigns', 'Comms')}
                          {renderSortTh('campaignChannel', 'done', 'Done')}
                          {renderSortTh('campaignChannel', 'left', 'Left')}
                          {renderSortTh('campaignChannel', 'views', 'Views')}
                        </tr>
                      </thead>
                      <tbody>
                        {(!summary.campaignAnalytics.byChannel || summary.campaignAnalytics.byChannel.length === 0) ? (
                          <tr>
                            <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1rem' }}>
                              No campaign channels recorded yet.
                            </td>
                          </tr>
                        ) : (
                          sortRows(summary.campaignAnalytics.byChannel, 'campaignChannel', (r, f) => {
                            if (f === 'channel') return r.channel;
                            if (f === 'campaigns') return r.campaigns;
                            if (f === 'done') return r.done;
                            if (f === 'left') return r.left;
                            if (f === 'views') return r.views;
                            return 0;
                          }).map(r => (
                            <tr key={r.channel}>
                              <td style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.channel}>{r.channel}</td>
                              <td>{renderClickableNum(r.campaigns, { title: `Campaigns via ${r.channel}`, bucket: 'campaigns', campaignChannel: r.channel }, 'var(--text-primary)', true)}</td>
                              <td style={{ color: '#10b981', fontWeight: 600 }}>{r.done}</td>
                              <td style={{ color: r.left > 0 ? '#f59e0b' : 'var(--text-muted)', fontWeight: 600 }}>{r.left}</td>
                              <td style={{ fontWeight: 600 }}>{r.views}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="table-responsive">
                    <table className="grid-table" style={{ tableLayout: 'fixed', width: '100%' }}>
                      <colgroup>
                        <col style={{ width: '36%' }} />
                        <col style={{ width: '16%' }} />
                        <col style={{ width: '16%' }} />
                        <col style={{ width: '16%' }} />
                        <col style={{ width: '16%' }} />
                      </colgroup>
                      <thead>
                        <tr>
                          {renderSortTh('campaign', 'recipient', 'Recipient', true)}
                          {renderSortTh('campaign', 'campaigns', 'Comms')}
                          {renderSortTh('campaign', 'done', 'Done')}
                          {renderSortTh('campaign', 'left', 'Left')}
                          {renderSortTh('campaign', 'views', 'Views')}
                        </tr>
                      </thead>
                      <tbody>
                        {summary.campaignAnalytics.byRecipient.length === 0 ? (
                          <tr>
                            <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.25rem' }}>
                              No recipients tagged on campaigns yet.
                            </td>
                          </tr>
                        ) : (
                          sortRows(summary.campaignAnalytics.byRecipient, 'campaign', (r, f) => {
                            if (f === 'recipient') return r.recipient;
                            if (f === 'campaigns') return r.campaigns;
                            if (f === 'done') return r.done;
                            if (f === 'left') return r.left;
                            if (f === 'views') return r.views;
                            return 0;
                          }).map(r => (
                            <tr key={r.recipient}>
                              <td style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.recipient}>{r.recipient}</td>
                              <td>{renderClickableNum(r.campaigns, { title: `Campaigns sent to ${r.recipient}`, bucket: 'campaigns', campaignRecipient: r.recipient }, 'var(--text-primary)', true)}</td>
                              <td style={{ color: '#10b981', fontWeight: 600 }}>{r.done}</td>
                              <td style={{ color: r.left > 0 ? '#f59e0b' : 'var(--text-muted)', fontWeight: 600 }}>{r.left}</td>
                              <td style={{ fontWeight: 600 }}>{r.views}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  </div>
                </>
              )}
          </div>

          {/* 5. Milestone POC Performance (Full Width — No Clipping) */}
          <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden', backgroundColor: 'var(--panel-bg)' }}>
            <div style={{
              padding: '0.65rem 0.9rem',
              borderBottom: '1px solid var(--border)',
              backgroundColor: 'var(--background-alt)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Milestone POC Performance (Specs · UI/UX · Review · Dev · Release)
              </span>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                Based on per-milestone ClickUp POCs
              </span>
            </div>
            <div className="table-responsive">
              <table className="grid-table">
                <thead>
                  <tr>
                    {renderSortTh('milestonePoc', 'poc', 'POC', true)}
                    {renderSortTh('milestonePoc', 'assigned', 'Milestones')}
                    {renderSortTh('milestonePoc', 'completed', 'Completed')}
                    {renderSortTh('milestonePoc', 'overdue', 'Overdue')}
                    {renderSortTh('milestonePoc', 'completionRate', 'Completion %')}
                    {renderSortTh('milestonePoc', 'avgStageTime', 'Avg Stage Time')}
                  </tr>
                </thead>
                <tbody>
                  {(!summary.milestonePocRows || summary.milestonePocRows.length === 0) ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.25rem' }}>
                        No milestone POCs assigned yet. Select POCs on Specs, UI/UX, Review, Dev, or Release checkpoints.
                      </td>
                    </tr>
                  ) : (
                    sortRows(summary.milestonePocRows, 'milestonePoc', (r, f) => {
                      if (f === 'poc') return r.poc;
                      if (f === 'assigned') return r.assigned;
                      if (f === 'completed') return r.completed;
                      if (f === 'overdue') return r.overdue;
                      if (f === 'completionRate') return r.completionRate;
                      if (f === 'avgStageTime') return r.avgHours;
                      return 0;
                    }).map(r => (
                      <tr key={r.poc}>
                        <td style={{ fontWeight: 600 }}>{r.poc}</td>
                        <td>{renderClickableNum(r.assigned, { title: `${r.poc} — Assigned Milestones`, bucket: 'milestone-poc', rowMilestonePoc: r.poc, milestoneFilter: 'assigned' }, 'var(--text-primary)', true)}</td>
                        <td>{renderClickableNum(r.completed, { title: `${r.poc} — Completed Milestones`, bucket: 'milestone-poc', rowMilestonePoc: r.poc, milestoneFilter: 'completed' }, '#10b981', true)}</td>
                        <td>{renderClickableNum(r.overdue, { title: `${r.poc} — Overdue Milestones`, bucket: 'milestone-poc', rowMilestonePoc: r.poc, milestoneFilter: 'overdue' }, '#ef4444', true)}</td>
                        <td style={{ fontWeight: 600 }}>{r.completionRate}%</td>
                        <td style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                          {r.avgDays !== null ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <span>{`${r.avgDays}d (${r.avgHours}h)`}</span>
                              {r.avgHoursDelta !== undefined && r.avgHoursDelta !== null && (
                                <span
                                  title={`Last month: ${r.prevMonthAvgHours}h`}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '2px',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    color: r.avgHoursDelta < 0 ? '#10b981' : r.avgHoursDelta > 0 ? '#ef4444' : 'var(--text-muted)'
                                  }}
                                >
                                  {r.avgHoursDelta < 0 ? `↓ ${Math.abs(r.avgHoursDelta)}h` : r.avgHoursDelta > 0 ? `↑ +${r.avgHoursDelta}h` : '0h'}
                                </span>
                              )}
                            </span>
                          ) : '—'}
                        </td>
                      </tr>
                    ))
                  )}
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
                <table className="grid-table" style={{ width: '100%', minWidth: 0, tableLayout: 'fixed' }}>
                  <thead>
                    <tr>
                      <th style={{ width: '38%' }}>Task</th>
                      <th style={{ width: '16%' }}>Status</th>
                      <th style={{ width: '18%' }}>POC / CU</th>
                      <th style={{ width: '14%' }}>Release</th>
                      <th style={{ width: '14%', textAlign: 'right' }}>Time Took</th>
                    </tr>
                  </thead>
                  <tbody>
                    <SkeletonTableRows rows={6} cols={5} />
                  </tbody>
                </table>
              ) : drilldownTasks.length === 0 ? (
                <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  No tasks match this filter.
                </div>
              ) : (
                <table className="grid-table" style={{ width: '100%', minWidth: 0, tableLayout: 'fixed' }}>
                  <thead>
                    <tr>
                      <th style={{ width: '38%' }}>Task</th>
                      <th style={{ width: '16%' }}>Status</th>
                      <th style={{ width: '18%' }}>POC / CU</th>
                      <th style={{ width: '14%' }}>Release</th>
                      <th style={{ width: '14%', textAlign: 'right' }}>Time Took</th>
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
                        <td style={{ textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                          {typeof t.durationDays === 'number' ? (
                            <span title={typeof t.durationHours === 'number' ? `${t.durationHours} working hours` : undefined}>
                              {t.durationDays}d{typeof t.durationHours === 'number' ? ` · ${t.durationHours}h` : ''}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>—</span>
                          )}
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
