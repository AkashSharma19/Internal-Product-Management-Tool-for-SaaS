import React, { useState, useEffect, useMemo } from 'react';
import { useDashboard } from '../../context/DashboardContext';
import { TabContainer } from '../TabContainer';
import { WeeklyReportModal } from '../WeeklyReportModal';
import {
  Trash2,
  ExternalLink,
  X,
  Palette,
  Code,
  Sparkles,
  Inbox,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ChevronsUpDown,
  ChevronsDownUp,
  Rocket,
  MessageSquare,
  Eye,
  Calendar,
  FileText,
  RotateCcw
} from 'lucide-react';
import type {
  PlanItem
} from '../../types';
import {
  getClickupBadgeStyle,
  parseDateToYYYYMMDD,
  formatDateToUserPattern,
  getDateSpanStyle
} from '../common/tableUtils';

interface PlanDetailModalProps {
  item: PlanItem;
  onClose: () => void;
  onUpdate: (id: string, updated: Partial<PlanItem>) => void;
}

const PlanDetailModal: React.FC<PlanDetailModalProps> = ({ item, onClose, onUpdate }) => {
  const { canUserEdit } = useDashboard();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<PlanItem>({ ...item });

  React.useEffect(() => {
    setDraft({ ...item });
  }, [item]);

  const handleSave = () => {
    onUpdate(item.id, draft);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setDraft({ ...item });
    setIsEditing(false);
  };

  return (
    <div className="detail-overlay" onClick={onClose}>
      <div className="detail-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title" style={{ fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Outfit', sans-serif", color: 'var(--primary)' }}>
            {isEditing ? 'Edit Planned Task' : 'Planned Task Details'}
          </h3>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>

        {isEditing ? (
          <div className="form-grid">
            <div className="form-group form-group-full">
              <label className="form-label">Task Description</label>
              <textarea
                className="form-input"
                style={{ height: '70px', resize: 'vertical', fontFamily: 'inherit' }}
                value={draft.task}
                onChange={(e) => setDraft({ ...draft, task: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Sprint Month</label>
              <input
                type="text"
                className="form-input"
                value={draft.month}
                onChange={(e) => setDraft({ ...draft, month: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Category</label>
              <select
                className="filter-select w-full"
                style={{ height: '38px' }}
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value as any })}
              >
                <option value="Development">Development</option>
                <option value="UI/UX">UI/UX</option>
                <option value="Product">Product</option>
                <option value="Release">Release</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Status</label>
              <select
                className="filter-select w-full"
                style={{ height: '38px' }}
                value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value as any })}
              >
                <option value="open">Product</option>
                <option value="in design">In Design</option>
                <option value="development">Development</option>
                <option value="released">Released</option>
                <option value="closed">Closed</option>
                <option value="Done">Done</option>
              </select>
            </div>

            <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1.8rem' }}>
              <input
                type="checkbox"
                id="task-completed-checkbox"
                checked={!!draft.completed}
                onChange={(e) => setDraft({ ...draft, completed: e.target.checked })}
                style={{ width: '18px', height: '18px', cursor: 'pointer' }}
              />
              <label htmlFor="task-completed-checkbox" className="form-label" style={{ margin: 0, cursor: 'pointer' }}>Mark as Completed</label>
            </div>

            <div className="form-group">
              <label className="form-label">Sprint Link / References</label>
              <input
                type="text"
                className="form-input"
                value={draft.link}
                onChange={(e) => setDraft({ ...draft, link: e.target.value })}
                placeholder="e.g. ClickUp URL or documentation"
              />
            </div>

            <div className="form-group">
              <label className="form-label">ClickUp Status</label>
              <input
                type="text"
                className="form-input"
                value={draft.clickupStatus || ''}
                onChange={(e) => setDraft({ ...draft, clickupStatus: e.target.value })}
                placeholder="Syncs from ClickUp or manual input"
              />
            </div>
          </div>
        ) : (
          <div className="detail-grid">
            <div className="detail-group detail-group-full">
              <span className="detail-label">Task / Deliverable</span>
              <span className="detail-value" style={{ fontSize: '1rem', fontWeight: 600 }}>{item.task}</span>
            </div>

            <div className="detail-group">
              <span className="detail-label">Sprint Month</span>
              <span className="detail-value">{item.month}</span>
            </div>

            <div className="detail-group">
              <span className="detail-label">Category</span>
              <span className="detail-value">{item.category}</span>
            </div>

            <div className="detail-group">
              <span className="detail-label">Sprint Status</span>
              <div>
                <span className={`badge ${item.status === 'Done' ? 'status-done' :
                  item.status === 'released' ? 'status-released' :
                    item.status === 'development' ? 'clickup-development' :
                      item.status === 'closed' ? 'clickup-closed' : 'clickup-open'
                  }`}>
                  {item.status === 'open' ? 'Product' : item.status}
                </span>
              </div>
            </div>

            <div className="detail-group">
              <span className="detail-label">Completion Status</span>
              <div>
                {item.completed ? (
                  <span className="badge status-done" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    <CheckCircle size={12} /> Completed
                  </span>
                ) : (
                  <span className="badge clickup-open">Active</span>
                )}
              </div>
            </div>

            {item.clickupStatus && (
              <div className="detail-group">
                <span className="detail-label">ClickUp Status</span>
                <div>
                  <span style={getClickupBadgeStyle(item.clickupStatus)}>
                    {item.clickupStatus}{item.clickupSubtasksCount ? ` (${item.clickupSubtasksCount})` : ""}
                  </span>
                </div>
              </div>
            )}

            <div className="detail-group detail-group-full">
              <span className="detail-label">Sprint Reference Link</span>
              <div>
                {item.link ? (
                  <a href={item.link} target="_blank" rel="noreferrer" className="detail-link">
                    Open Task Reference <ExternalLink size={14} />
                  </a>
                ) : (
                  <span className="detail-value" style={{ color: 'var(--text-muted)' }}>No reference link attached</span>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="form-actions">
          {isEditing ? (
            <>
              <button className="btn btn-secondary" onClick={handleCancel}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSave}>Save</button>
            </>
          ) : (
            <>
              <button className="btn btn-secondary" onClick={onClose}>Close</button>
              {canUserEdit && <button className="btn btn-primary" onClick={() => setIsEditing(true)}>Edit Details</button>}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const formatCuAssignee = (str?: string): string => {
  if (!str) return '';
  const parts = str.split(',').map(s => s.trim()).filter(Boolean);
  if (parts.length === 0) return '';
  return parts.length > 1 ? `${parts[0]} +${parts.length - 1}` : parts[0];
};

const renderCuAssignee = (assignee?: string) => {
  if (!assignee) return null;
  return (
    <div
      title={`ClickUp Assignee: ${assignee}`}
      style={{
        fontSize: '0.65rem',
        color: 'var(--text-muted)',
        marginTop: '2px',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        lineHeight: 1.2
      }}
    >
      CU: {formatCuAssignee(assignee)}
    </div>
  );
};

export const PlanTable: React.FC = () => {
  const {
    planItems, updatePlanItem, deletePlanItem,
    productItems, updateProductItem,
    studentProjects, updateStudentProject,
    contentItems, updateContentItem,
    studentMeetings, updateStudentMeeting,
    dailyIssues, updateDailyIssue,
    productGroups: configProductGroups,
    openPreviewForFeature, canUserEdit, canUserDelete, confirm, comments, lastOpenedMap,
    isLoadingSprint, fetchSprintData,
    getStakeholderTabLabel,
    stakeholderTabs
  } = useDashboard();
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.toLocaleString('default', { month: 'long' })} ${now.getFullYear()}`;
  });

  useEffect(() => {
    fetchSprintData(selectedMonth);
  }, [selectedMonth, fetchSprintData]);

  const [searchQuery, setSearchQuery] = useState('');
  const [editingItem, setEditingItem] = useState<PlanItem | null>(null);
  const [draggedOverColumn, setDraggedOverColumn] = useState<string | null>(null);
  const [filterSuperPriorityOnly, setFilterSuperPriorityOnly] = useState(false);
  const [selectedWeekId, setSelectedWeekId] = useState<string>('all');
  const [selectedPoc, setSelectedPoc] = useState<string>('All');
  const [backlogTab, setBacklogTab] = useState<string>('All');
  const [showRollover, setShowRollover] = useState<boolean>(true);
  const [showWeeklyDocModal, setShowWeeklyDocModal] = useState<boolean>(false);
  const [groupBy, setGroupBy] = useState<'milestone' | 'clickup'>('milestone');
  const [expandedClickupGroups, setExpandedClickupGroups] = useState<Record<string, boolean>>({});
  const isClickupGroupExpanded = (key: string) => expandedClickupGroups[key] !== false;
  const toggleClickupGroup = (key: string) => {
    setExpandedClickupGroups(prev => ({ ...prev, [key]: prev[key] === false }));
  };
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>({
    product: true,
    design: true,
    review: true,
    dev: true,
    release: true,
    committed: true
  });

  const toggleStage = (stageId: string) => {
    setExpandedStages(prev => ({ ...prev, [stageId]: !prev[stageId] }));
  };

  // Helper to find a matching product item to read completion status
  const findMatchingProductItem = (title: string) => {
    if (!title) return null;
    const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanName = clean(title);

    let match = productItems.find(item => {
      const cleanFeature = clean(item.feature);
      return cleanName.includes(cleanFeature) || cleanFeature.includes(cleanName);
    });

    if (!match) {
      const nameWords = title.toLowerCase().split(/\s+/).filter(w => w.length > 3);
      match = productItems.find(item => {
        const featureWords = item.feature.toLowerCase().split(/\s+/).filter(w => w.length > 3);
        const common = nameWords.filter(w => featureWords.includes(w));
        return common.length >= 2;
      });
    }
    return match;
  };

  // ── Month options ──────────────────────────────────────────────────────────
  const getMonthSortValue = (monthStr: string): number => {
    const months: Record<string, number> = {
      january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
      july: 6, august: 7, september: 8, october: 9, november: 10, december: 11
    };
    const parts = monthStr.trim().split(/\s+/);
    if (parts.length !== 2) return 0;
    const m = months[parts[0].toLowerCase()];
    const y = parseInt(parts[1], 10);
    if (m === undefined || isNaN(y)) return 0;
    return y * 12 + m;
  };

  const manualMonths = Array.from(new Set(planItems.map(item => item.month)));
  const extraMonths = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'].flatMap(m =>
      ['2026', '2027'].map(y => `${m} ${y}`)
    );
  const allMonths = Array.from(new Set([...manualMonths, ...extraMonths]));
  allMonths.sort((a, b) => getMonthSortValue(a) - getMonthSortValue(b));

  const currentIndex = allMonths.indexOf(selectedMonth);

  const handlePrevMonth = () => {
    if (currentIndex > 0) {
      setSelectedMonth(allMonths[currentIndex - 1]);
    }
  };

  const handleNextMonth = () => {
    if (currentIndex < allMonths.length - 1) {
      setSelectedMonth(allMonths[currentIndex + 1]);
    }
  };

  const handleToday = () => {
    const now = new Date();
    const todayMonthStr = `${now.toLocaleString('default', { month: 'long' })} ${now.getFullYear()}`;
    setSelectedMonth(todayMonthStr);
  };

  // ── Parse a date string → { year, month } (1-indexed) ─────────────────────
  const parseDateMonth = (dateStr: string | undefined): { year: number; month: number } | null => {
    if (!dateStr) return null;
    const iso = parseDateToYYYYMMDD(dateStr);
    if (!iso) return null;
    const [y, m] = iso.split('-').map(Number);
    if (!y || !m) return null;
    return { year: y, month: m };
  };

  const parseSelectedMonth = (): { year: number; month: number } | null => {
    const months: Record<string, number> = {
      january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
      july: 7, august: 8, september: 9, october: 10, november: 11, december: 12
    };
    const parts = selectedMonth.trim().split(/\s+/);
    if (parts.length !== 2) return null;
    const m = months[parts[0].toLowerCase()];
    const y = parseInt(parts[1], 10);
    if (!m || !y) return null;
    return { year: y, month: m };
  };

  const dateInSelectedMonth = (dateStr: string | undefined): boolean => {
    const sm = parseSelectedMonth();
    if (!sm) return false;
    const dm = parseDateMonth(dateStr);
    if (!dm) return false;
    return dm.year === sm.year && dm.month === sm.month;
  };

  interface SprintWeek {
    id: string;
    label: string;
    shortLabel: string;
    startIso: string;
    endIso: string;
  }

  const sprintWeeks = useMemo<SprintWeek[]>(() => {
    const sm = parseSelectedMonth();
    if (!sm) return [];
    const monthStart = new Date(sm.year, sm.month - 1, 1);
    const monthEnd = new Date(sm.year, sm.month, 0);
    const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const fmt = (d: Date) => `${d.getDate()} ${shortMonths[d.getMonth()]}`;
    const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const firstDow = monthStart.getDay();
    const diffToMon = firstDow === 0 ? -6 : 1 - firstDow;
    const cursor = new Date(monthStart);
    cursor.setDate(monthStart.getDate() + diffToMon);

    const weeks: SprintWeek[] = [];
    let idx = 1;
    while (cursor <= monthEnd) {
      const mon = new Date(cursor);
      const fri = new Date(mon);
      fri.setDate(mon.getDate() + 4);
      const sun = new Date(mon);
      sun.setDate(mon.getDate() + 6);
      weeks.push({
        id: `w${idx}`,
        label: `W${idx}: ${fmt(mon)} – ${fmt(fri)}`,
        shortLabel: `${fmt(mon)} – ${fmt(fri)}`,
        startIso: toIso(mon),
        endIso: toIso(sun)
      });
      cursor.setDate(cursor.getDate() + 7);
      idx++;
    }
    return weeks;
  }, [selectedMonth]);

  useEffect(() => {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const matchingWeek = sprintWeeks.find(w => todayIso >= w.startIso && todayIso <= w.endIso);
    if (matchingWeek) {
      setSelectedWeekId(matchingWeek.id);
    } else {
      setSelectedWeekId('all');
    }
  }, [selectedMonth, sprintWeeks]);

  const selectedWeek = sprintWeeks.find(w => w.id === selectedWeekId) || null;
  const weekFilterOptions = ['all', ...sprintWeeks.map(w => w.id)];
  const currentWeekIndex = weekFilterOptions.indexOf(selectedWeekId);

  const handlePrevWeek = () => {
    if (currentWeekIndex > 0) {
      setSelectedWeekId(weekFilterOptions[currentWeekIndex - 1]);
    }
  };

  const handleNextWeek = () => {
    if (currentWeekIndex < weekFilterOptions.length - 1) {
      setSelectedWeekId(weekFilterOptions[currentWeekIndex + 1]);
    }
  };

  const handleWeekCenterClick = () => {
    if (selectedWeekId !== 'all') {
      setSelectedWeekId('all');
      return;
    }
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const matchingWeek = sprintWeeks.find(w => todayIso >= w.startIso && todayIso <= w.endIso);
    if (matchingWeek) {
      setSelectedWeekId(matchingWeek.id);
    } else if (sprintWeeks.length > 0) {
      setSelectedWeekId(sprintWeeks[0].id);
    }
  };

  const dateInSelectedSprint = (dateStr: string | undefined): boolean => {
    if (!dateStr) return false;
    const iso = parseDateToYYYYMMDD(dateStr);
    if (!iso) return false;
    if (selectedWeek) {
      return iso >= selectedWeek.startIso && iso <= selectedWeek.endIso;
    }
    return dateInSelectedMonth(dateStr);
  };

  const getDefaultDateForSelectedMonth = (): string => {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (selectedWeek) {
      if (todayIso >= selectedWeek.startIso && todayIso <= selectedWeek.endIso) return todayIso;
      // Default to Friday of the selected week (startIso + 4 days)
      const start = new Date(selectedWeek.startIso);
      start.setDate(start.getDate() + 4);
      return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
    }
    const sm = parseSelectedMonth();
    if (sm && sm.year === now.getFullYear() && sm.month === now.getMonth() + 1) {
      return todayIso;
    }
    if (sm) {
      return `${sm.year}-${String(sm.month).padStart(2, '0')}-01`;
    }
    return todayIso;
  };

  type SourceTabName = string;

  type StageId = 'product' | 'design' | 'review' | 'dev' | 'release' | 'committed';
  type StageField = 'productDeadline' | 'uiux' | 'review' | 'deadline' | 'finalRelease' | 'committedDate';

  interface NormalizedRecord {
    id: string;
    table: 'products' | 'projects' | 'content' | 'meetings' | 'dailyIssues';
    title: string;
    source: SourceTabName;
    priority?: string;
    poc?: string;
    product?: string;
    status?: string;
    clickupStatus?: string;
    clickupAssignee?: string;
    raisedByTarunSir?: boolean;
    productDeadline?: string;
    productDeadlineCompleted?: boolean;
    uiux?: string;
    uiuxCompleted?: boolean;
    review?: string;
    reviewCompleted?: boolean;
    deadline?: string;
    deadlineCompleted?: boolean;
    finalRelease?: string;
    finalReleaseCompleted?: boolean;
    committedDate?: string;
    rawItem: any;
  }

  const isReleasedOrDone = (status?: string, finalReleaseCompleted?: boolean) => {
    if (finalReleaseCompleted) return true;
    const s = String(status || '').trim().toLowerCase();
    return ['completed', 'delivered', 'done', 'closed', 'released', 'cancelled', 'canceled', 'not feasible', 'removed'].includes(s);
  };

  const normalizedRecords = useMemo<NormalizedRecord[]>(() => {
    const list: NormalizedRecord[] = [];

    const tarunLabel = getStakeholderTabLabel('tarun-meetings');
    const adminLabel = getStakeholderTabLabel('admin');
    const meetingsLabel = getStakeholderTabLabel('meetings');

    productItems.forEach(item => {
      if (item.id.startsWith('prod-temp-')) return;
      let source: SourceTabName = 'Priority Requests';
      if (item.id.startsWith('prod-ama-')) {
        source = meetingsLabel;
      } else if (item.id.startsWith('prod-call-')) {
        source = adminLabel;
      } else if (item.id.startsWith('prod-tarun-')) {
        source = tarunLabel;
      } else if (item.id.startsWith('prod-sh-')) {
        const tabMatch = item.notes && String(item.notes).match(/Tab:\s*([^\s|;\]]+)/);
        source = (tabMatch && tabMatch[1]) ? getStakeholderTabLabel(tabMatch[1]) : 'Stakeholder Meetings';
      } else if (item.id.startsWith('prod-breakdown-')) {
        source = 'Product Breakdown';
      }
      list.push({
        id: item.id,
        table: 'products',
        title: item.feature,
        source,
        priority: item.priority,
        poc: item.poc,
        product: item.product,
        status: item.status,
        clickupStatus: item.clickupStatus,
        clickupAssignee: item.clickupAssignee,
        raisedByTarunSir: !!item.raisedByTarunSir,
        productDeadline: item.productDeadline,
        productDeadlineCompleted: !!item.productDeadlineCompleted,
        uiux: item.uiux,
        uiuxCompleted: !!item.uiuxCompleted,
        review: item.review,
        reviewCompleted: !!item.reviewCompleted,
        deadline: item.deadline,
        deadlineCompleted: !!item.deadlineCompleted,
        finalRelease: item.finalRelease,
        finalReleaseCompleted: !!item.finalReleaseCompleted,
        committedDate: item.committedDate,
        rawItem: item
      });
    });

    studentProjects.forEach(p => {
      list.push({
        id: p.id,
        table: 'projects',
        title: p.title,
        source: 'Student Projects',
        priority: p.priority,
        poc: p.poc,
        product: p.product,
        status: p.status,
        clickupStatus: p.clickupStatus,
        clickupAssignee: p.clickupAssignee,
        raisedByTarunSir: !!p.raisedByTarunSir,
        productDeadline: p.productDeadline,
        productDeadlineCompleted: !!p.productDeadlineCompleted,
        uiux: p.uiux,
        uiuxCompleted: !!p.uiuxCompleted,
        review: p.review,
        reviewCompleted: !!p.reviewCompleted,
        deadline: p.deadline || p.completeInfoDate,
        deadlineCompleted: !!p.deadlineCompleted,
        finalRelease: p.finalRelease,
        finalReleaseCompleted: !!p.finalReleaseCompleted,
        committedDate: p.committedDate,
        rawItem: p
      });
    });

    contentItems.forEach(c => {
      list.push({
        id: c.id,
        table: 'content',
        title: c.module,
        source: 'Content Pipeline',
        priority: c.priority,
        poc: c.poc,
        product: c.product,
        status: c.status,
        clickupStatus: c.clickupStatus,
        clickupAssignee: c.clickupAssignee,
        raisedByTarunSir: !!c.raisedByTarunSir,
        productDeadline: c.productDeadline,
        productDeadlineCompleted: !!c.productDeadlineCompleted,
        uiux: c.uiux,
        uiuxCompleted: !!c.uiuxCompleted,
        review: c.review,
        reviewCompleted: !!c.reviewCompleted,
        deadline: c.deadline,
        deadlineCompleted: !!c.deadlineCompleted,
        finalRelease: c.finalRelease,
        finalReleaseCompleted: !!c.finalReleaseCompleted,
        committedDate: c.committedDate,
        rawItem: c
      });
    });

    studentMeetings.forEach(m => {
      list.push({
        id: m.id,
        table: 'meetings',
        title: m.cohort || m.summary,
        source: getStakeholderTabLabel('meetings'),
        priority: m.priority,
        poc: m.poc,
        product: m.product,
        status: m.status,
        clickupStatus: m.clickupStatus,
        clickupAssignee: m.clickupAssignee,
        raisedByTarunSir: !!m.raisedByTarunSir,
        productDeadline: m.productDeadline,
        productDeadlineCompleted: !!m.productDeadlineCompleted,
        uiux: m.uiux,
        uiuxCompleted: !!m.uiuxCompleted,
        review: m.review,
        reviewCompleted: !!m.reviewCompleted,
        deadline: m.deadline,
        deadlineCompleted: !!m.deadlineCompleted,
        finalRelease: m.finalRelease,
        finalReleaseCompleted: !!m.finalReleaseCompleted,
        committedDate: m.committedDate,
        rawItem: m
      });
    });

    dailyIssues.forEach(i => {
      const isFeatureReq = ['Feature Gap', 'Enhancement', 'BUG', 'New Feature', 'Data Needed', 'Term Report/ Transcript'].includes(i.type);
      list.push({
        id: i.id,
        table: 'dailyIssues',
        title: i.module || `Issue #${i.id}`,
        source: isFeatureReq ? 'Requested Features' : 'Daily Issues',
        priority: i.priority,
        poc: i.poc || '',
        product: i.product,
        status: i.status,
        clickupStatus: i.clickupStatus,
        clickupAssignee: i.clickupAssignee,
        raisedByTarunSir: !!i.raisedByTarunSir,
        productDeadline: i.productDeadline,
        productDeadlineCompleted: !!i.productDeadlineCompleted,
        uiux: i.uiux,
        uiuxCompleted: !!i.uiuxCompleted,
        review: i.review,
        reviewCompleted: !!i.reviewCompleted,
        deadline: i.deadline,
        deadlineCompleted: !!i.deadlineCompleted,
        finalRelease: i.finalRelease,
        finalReleaseCompleted: !!i.finalReleaseCompleted,
        committedDate: i.committedDate,
        rawItem: i
      });
    });

    return list;
  }, [productItems, studentProjects, contentItems, studentMeetings, dailyIssues]);

  // ── Build aggregated "auto" items for the selected month ───────────────────
  interface AutoItem {
    id: string;
    title: string;
    source: SourceTabName;
    column: StageId;
    priority?: string;
    poc?: string;
    clickupAssignee?: string;
    status?: string;
    date: string;
    dateLabel: string;
    isCompleted: boolean;
    rawItem: any;
  }

  const updateRecordFields = (table: NormalizedRecord['table'], id: string, payload: Record<string, any>) => {
    if (!canUserEdit) return;
    if (table === 'products') updateProductItem(id, payload);
    else if (table === 'projects') updateStudentProject(id, payload);
    else if (table === 'content') updateContentItem(id, payload);
    else if (table === 'meetings') updateStudentMeeting(id, payload);
    else if (table === 'dailyIssues') updateDailyIssue(id, payload);
  };

  interface SprintAutoItem extends AutoItem {
    recordId: string;
    table: NormalizedRecord['table'];
    stageField: StageField;
  }

  const autoItems: SprintAutoItem[] = [];
  const stageDefinitions: Array<{
    id: StageId;
    title: string;
    field: StageField;
    completedKey: keyof NormalizedRecord;
    label: string;
    statuses: string[];
    icon: React.ReactNode;
    accentColor: string;
  }> = [
      { id: 'product', title: 'Specs', field: 'productDeadline', completedKey: 'productDeadlineCompleted', label: 'Specs', statuses: ['open'], icon: <Inbox size={14} style={{ color: 'var(--text-muted)' }} />, accentColor: '#6366f1' },
      { id: 'design', title: 'UI/UX', field: 'uiux', completedKey: 'uiuxCompleted', label: 'UI/UX', statuses: ['in design'], icon: <Palette size={14} style={{ color: 'var(--primary)' }} />, accentColor: '#8b5cf6' },
      { id: 'review', title: 'Review', field: 'review', completedKey: 'reviewCompleted', label: 'Review', statuses: [], icon: <Eye size={14} style={{ color: '#f59e0b' }} />, accentColor: '#f59e0b' },
      { id: 'dev', title: 'Dev', field: 'deadline', completedKey: 'deadlineCompleted', label: 'Dev', statuses: ['development', 'testing', 'tested'], icon: <Code size={14} style={{ color: 'var(--info)' }} />, accentColor: '#0284c7' },
      { id: 'release', title: 'Release', field: 'finalRelease', completedKey: 'finalReleaseCompleted', label: 'Release', statuses: ['released', 'closed', 'Done'], icon: <Rocket size={14} style={{ color: 'hsl(142,65%,38%)' }} />, accentColor: '#10b981' },
      { id: 'committed', title: 'Committed', field: 'committedDate', completedKey: 'finalReleaseCompleted', label: 'Committed', statuses: [], icon: <Calendar size={14} style={{ color: '#ec4899' }} />, accentColor: '#ec4899' }
    ];
  const rolloverItems: Array<{
    key: string;
    rec: NormalizedRecord;
    stageId: StageId;
    stageLabel: string;
    stageField: StageField;
    date: string;
  }> = [];

  const rolloverCutoff = (() => {
    if (selectedWeek) {
      const start = new Date(selectedWeek.startIso);
      const end = new Date(start);
      end.setDate(start.getDate() - 1);
      const winStart = new Date(start);
      winStart.setDate(start.getDate() - 14);
      const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      return { startIso: toIso(winStart), endIso: toIso(end) };
    }
    const sm = parseSelectedMonth();
    if (!sm) return null;
    const monthStart = new Date(sm.year, sm.month - 1, 1);
    const end = new Date(monthStart);
    end.setDate(monthStart.getDate() - 1);
    const winStart = new Date(monthStart);
    winStart.setDate(monthStart.getDate() - 14);
    const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { startIso: toIso(winStart), endIso: toIso(end) };
  })();

  normalizedRecords.forEach(rec => {
    if (isReleasedOrDone(rec.status, false)) return;
    if (rec.table === 'projects' && (rec.status === 'Delivered' || rec.status === 'Cancelled')) return;

    stageDefinitions.forEach(st => {
      const dateVal = rec[st.field] as string | undefined;
      if (!dateVal) return;
      const isDone = Boolean(rec[st.completedKey]) || isReleasedOrDone(rec.status, rec.finalReleaseCompleted);

      if (dateInSelectedSprint(dateVal)) {
        autoItems.push({
          id: `auto-${rec.table}-${st.id}-${rec.id}`,
          recordId: rec.id,
          table: rec.table,
          stageField: st.field,
          title: rec.title,
          source: rec.source,
          column: st.id,
          priority: rec.priority,
          poc: rec.poc,
          clickupAssignee: rec.clickupAssignee,
          status: rec.status,
          date: dateVal,
          dateLabel: st.label,
          isCompleted: isDone,
          rawItem: rec.rawItem
        });
      } else if (!isDone && rolloverCutoff) {
        const iso = parseDateToYYYYMMDD(dateVal);
        if (iso && iso >= rolloverCutoff.startIso && iso <= rolloverCutoff.endIso) {
          rolloverItems.push({
            key: `roll-${rec.table}-${st.id}-${rec.id}`,
            rec,
            stageId: st.id,
            stageLabel: st.label,
            stageField: st.field,
            date: dateVal
          });
        }
      }
    });
  });

  autoItems.sort((a, b) => parseDateToYYYYMMDD(a.date).localeCompare(parseDateToYYYYMMDD(b.date)));
  rolloverItems.sort((a, b) => parseDateToYYYYMMDD(a.date).localeCompare(parseDateToYYYYMMDD(b.date)));

  // ── ClickUp Assignee Workload Counts (for the selected sprint) ─────────────
  const cuAssigneeCounts = useMemo(() => {
    const map: Record<string, number> = {};
    let unassigned = 0;
    autoItems.forEach(a => {
      if (a.isCompleted) return;
      const raw = (a.clickupAssignee || a.rawItem?.clickupAssignee || '').trim();
      const parts = raw ? raw.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
      if (parts.length === 0) {
        unassigned++;
      } else {
        parts.forEach((p: string) => {
          map[p] = (map[p] || 0) + 1;
        });
      }
    });
    return { map, unassigned, totalActive: autoItems.filter(a => !a.isCompleted).length };
  }, [autoItems]);

  const matchesSelectedCuAssignee = (cuVal?: string) => {
    if (selectedPoc === 'All') return true;
    const raw = (cuVal || '').trim();
    const parts = raw ? raw.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
    if (selectedPoc === 'Unassigned') return parts.length === 0;
    return parts.includes(selectedPoc);
  };

  // ── Manual plan items ──────────────────────────────────────────────────────
  const filteredPlan = planItems.filter(item => {
    const matchesMonth = item.month === selectedMonth;
    const matchesSearch = item.task.toLowerCase().includes(searchQuery.toLowerCase());
    const matchedProduct = findMatchingProductItem(item.task);
    const matchesSuperPriority = !filterSuperPriorityOnly || !!matchedProduct?.raisedByTarunSir;
    return matchesMonth && matchesSearch && matchesSuperPriority && selectedPoc === 'All';
  });

  // ── Filtered auto items & rollover items ───────────────────────────────────
  const filteredAuto = autoItems.filter(a => {
    const matchesSearch = a.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSuperPriority = !filterSuperPriorityOnly || !!a.rawItem?.raisedByTarunSir;
    return matchesSearch && matchesSuperPriority && matchesSelectedCuAssignee(a.clickupAssignee || a.rawItem?.clickupAssignee);
  });

  const filteredRollover = rolloverItems.filter(r => {
    const matchesSearch = r.rec.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSuperPriority = !filterSuperPriorityOnly || !!r.rec.raisedByTarunSir;
    return matchesSearch && matchesSuperPriority && matchesSelectedCuAssignee(r.rec.clickupAssignee || r.rec.rawItem?.clickupAssignee);
  });

  const clickupGroups = useMemo(() => {
    const byRecord = new Map<string, { item: SprintAutoItem; stages: string[] }>();
    filteredAuto.forEach(a => {
      const key = `${a.table}:${a.recordId}`;
      const existing = byRecord.get(key);
      if (!existing) {
        byRecord.set(key, { item: a, stages: [a.dateLabel] });
      } else {
        if (!existing.stages.includes(a.dateLabel)) {
          existing.stages.push(a.dateLabel);
        }
        if (existing.item.isCompleted && !a.isCompleted) {
          existing.item = a;
        }
      }
    });

    const groups = new Map<string, {
      key: string;
      label: string;
      isNoLink: boolean;
      isNoStatus: boolean;
      items: Array<{ item: SprintAutoItem; stages: string[] }>;
    }>();

    byRecord.forEach(entry => {
      const a = entry.item;
      const matchedProduct = a.rawItem?.id ? null : findMatchingProductItem(a.title);
      const taskLink = String(a.rawItem?.taskLink || matchedProduct?.taskLink || '').trim();
      const rawStatus = String(a.rawItem?.clickupStatus || matchedProduct?.clickupStatus || '').trim();

      let key: string;
      let label: string;
      let isNoLink = false;
      let isNoStatus = false;

      if (!taskLink && !rawStatus) {
        key = '__NO_CLICKUP_LINK__';
        label = 'No ClickUp Link';
        isNoLink = true;
      } else if (!rawStatus) {
        key = '__NO_CLICKUP_STATUS__';
        label = 'No ClickUp Status';
        isNoStatus = true;
      } else {
        label = rawStatus.toUpperCase();
        key = label;
      }

      if (!groups.has(key)) {
        groups.set(key, { key, label, isNoLink, isNoStatus, items: [] });
      }
      groups.get(key)!.items.push(entry);
    });

    const list = Array.from(groups.values());
    list.forEach(g => {
      g.items.sort((x, y) => {
        if (x.item.isCompleted !== y.item.isCompleted) return x.item.isCompleted ? 1 : -1;
        return parseDateToYYYYMMDD(x.item.date).localeCompare(parseDateToYYYYMMDD(y.item.date));
      });
    });

    list.sort((a, b) => {
      if (a.isNoLink !== b.isNoLink) return a.isNoLink ? 1 : -1;
      if (a.isNoStatus !== b.isNoStatus) return a.isNoStatus ? 1 : -1;
      return b.items.length - a.items.length || a.label.localeCompare(b.label);
    });

    return list;
  }, [filteredAuto, productItems]);

  const hasPendingMilestone = (rec: NormalizedRecord): boolean => Boolean(
    (rec.productDeadline && !rec.productDeadlineCompleted) ||
    (rec.uiux && !rec.uiuxCompleted) ||
    (rec.review && !rec.reviewCompleted) ||
    (rec.deadline && !rec.deadlineCompleted) ||
    (rec.finalRelease && !rec.finalReleaseCompleted) ||
    (rec.committedDate && !rec.rawItem?.committedDateCompleted)
  );

  const getLastCompletedStageLabel = (rec: NormalizedRecord): string | null => {
    if (rec.committedDate && rec.rawItem?.committedDateCompleted) return 'Committed Done';
    if (rec.finalRelease && rec.finalReleaseCompleted) return 'Release Done';
    if (rec.deadline && rec.deadlineCompleted) return 'Dev Done';
    if (rec.review && rec.reviewCompleted) return 'Review Done';
    if (rec.uiux && rec.uiuxCompleted) return 'UI/UX Done';
    if (rec.productDeadline && rec.productDeadlineCompleted) return 'Specs Done';
    return null;
  };

  // ── Right Panel: Unscheduled Backlog (not released & no pending stage) ──
  const backlogRecords = useMemo(() => {
    return normalizedRecords
      .filter(rec => {
        if (!rec.title || !rec.title.trim()) return false;
        if (isReleasedOrDone(rec.status, rec.finalReleaseCompleted)) return false;
        const hasAnyDate = Boolean(
          rec.productDeadline ||
          rec.uiux ||
          rec.review ||
          rec.deadline ||
          rec.finalRelease ||
          rec.committedDate
        );
        if (hasAnyDate && hasPendingMilestone(rec)) return false;
        if (searchQuery.trim() && !rec.title.toLowerCase().includes(searchQuery.toLowerCase())) return false;
        if (filterSuperPriorityOnly && !rec.raisedByTarunSir) return false;
        return true;
      })
      .sort((a, b) => (getLastCompletedStageLabel(b) ? 1 : 0) - (getLastCompletedStageLabel(a) ? 1 : 0));
  }, [normalizedRecords, searchQuery, filterSuperPriorityOnly]);

  const backlogTabCounts = useMemo(() => {
    const counts: Record<string, number> = {
      All: backlogRecords.length,
      'Needs Next Stage': 0
    };
    backlogRecords.forEach(r => {
      if (getLastCompletedStageLabel(r)) {
        counts['Needs Next Stage'] = (counts['Needs Next Stage'] || 0) + 1;
      }
      counts[r.source] = (counts[r.source] || 0) + 1;
    });
    return counts;
  }, [backlogRecords]);

  const tarunLabel = getStakeholderTabLabel('tarun-meetings');
  const adminLabel = getStakeholderTabLabel('admin');
  const meetingsLabel = getStakeholderTabLabel('meetings');
  const customStakeholderTabs = stakeholderTabs.filter(t => !t.legacyKey);

  const orderedBacklogTabs: Array<'All' | 'Needs Next Stage' | SourceTabName> = [
    'All',
    'Needs Next Stage',
    'Priority Requests',
    tarunLabel,
    meetingsLabel,
    adminLabel,
    ...customStakeholderTabs.map(t => t.label),
    'Requested Features',
    'Student Projects',
    'Daily Issues',
    'Product Breakdown'
  ];

  const visibleBacklogTabs = orderedBacklogTabs.filter(
    tab => tab === 'All' || (backlogTabCounts[tab] || 0) > 0 || backlogTab === tab
  );

  const filteredBacklog = backlogTab === 'All'
    ? backlogRecords
    : backlogTab === 'Needs Next Stage'
      ? backlogRecords.filter(r => Boolean(getLastCompletedStageLabel(r)))
      : backlogRecords.filter(r => r.source === backlogTab);

  // Schedule a backlog record into a stage
  const assignStageDate = (rec: NormalizedRecord, field: StageField, dateValue: string) => {
    if (!canUserEdit || !dateValue) return;
    updateRecordFields(rec.table, rec.id, { [field]: dateValue });
  };

  // HTML5 Drag-and-drop operations (manual items + backlog items)
  const handleDragStart = (e: React.DragEvent, id: string) => {
    if (!canUserEdit) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', id);
  };
  const handleBacklogDragStart = (e: React.DragEvent, rec: NormalizedRecord) => {
    if (!canUserEdit) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('application/x-backlog-record', JSON.stringify({ id: rec.id, table: rec.table }));
  };
  const handleDragOver = (e: React.DragEvent, colId: string) => {
    if (!canUserEdit) return;
    e.preventDefault();
    setDraggedOverColumn(colId);
  };
  const handleDragLeave = () => setDraggedOverColumn(null);
  const handleDrop = (e: React.DragEvent, targetColId: StageId) => {
    if (!canUserEdit) return;
    e.preventDefault();
    setDraggedOverColumn(null);

    const backlogPayload = e.dataTransfer.getData('application/x-backlog-record');
    if (backlogPayload) {
      try {
        const { id, table } = JSON.parse(backlogPayload);
        const rec = backlogRecords.find(r => r.id === id && r.table === table);
        const stageDef = stageDefinitions.find(s => s.id === targetColId);
        if (rec && stageDef) {
          assignStageDate(rec, stageDef.field, getDefaultDateForSelectedMonth());
          setExpandedStages(prev => ({ ...prev, [targetColId]: true }));
        }
      } catch {
        // ignore invalid payload
      }
      return;
    }

    const itemId = e.dataTransfer.getData('text/plain');
    if (!itemId || itemId.startsWith('auto-')) return;
    const statusMap: Record<string, string> = {
      product: 'open',
      design: 'in design',
      dev: 'development',
      release: 'released'
    };
    if (statusMap[targetColId]) updatePlanItem(itemId, { status: statusMap[targetColId] as any });
  };

  const customSourceColors: Record<string, { bg: string; color: string }> = {};
  customStakeholderTabs.forEach(t => {
    const col = t.color || '#7b61ff';
    customSourceColors[t.label] = { bg: `${col}1f`, color: col };
  });

  const sourceColors: Record<string, { bg: string; color: string }> = {
    'Priority Requests': { bg: 'hsla(245,80%,60%,0.12)', color: 'hsl(245,70%,50%)' },
    [tarunLabel]: { bg: 'hsla(0,72%,50%,0.12)', color: 'hsl(0,72%,45%)' },
    [meetingsLabel]: { bg: 'hsla(142,70%,45%,0.12)', color: 'hsl(142,65%,32%)' },
    [adminLabel]: { bg: 'hsla(342,80%,55%,0.12)', color: 'hsl(342,70%,45%)' },
    ...customSourceColors,
    'Requested Features': { bg: 'hsla(325,80%,60%,0.12)', color: 'hsl(325,70%,50%)' },
    'Student Projects': { bg: 'hsla(199,80%,50%,0.12)', color: 'hsl(199,80%,38%)' },
    'Content Pipeline': { bg: 'hsla(38,90%,50%,0.12)', color: 'hsl(38,85%,38%)' },
    'Product Breakdown': { bg: 'hsla(271,80%,60%,0.12)', color: 'hsl(271,70%,50%)' },
    'Daily Issues': { bg: 'hsla(20,85%,55%,0.12)', color: 'hsl(20,80%,42%)' }
  };

  const getUnreadCount = (baseId?: string) => {
    if (!baseId) return 0;
    const itemComments = comments.filter((c: any) => c.itemId === baseId);
    const lastOpened = lastOpenedMap[baseId];
    return itemComments.filter((c: any) => {
      if (!lastOpened) return true;
      return new Date(c.createdAt).getTime() > lastOpened;
    }).length;
  };

  return (
    <>
      <TabContainer
        title="Sprint Planning"
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        filterComponent={
          <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'nowrap' }}>
            <div className="calendar-nav-buttons" style={{ height: '32px' }}>
              <button
                type="button"
                className="calendar-nav-btn"
                onClick={handlePrevMonth}
                disabled={currentIndex <= 0}
                style={{ height: '100%', minWidth: '24px', padding: '0 4px', opacity: currentIndex <= 0 ? 0.5 : 1, cursor: currentIndex <= 0 ? 'not-allowed' : 'pointer' }}
                title="Previous Month"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                className="calendar-nav-btn"
                onClick={handleToday}
                style={{ height: '100%', minWidth: '80px', padding: '0 6px', fontSize: '0.74rem', textAlign: 'center', whiteSpace: 'nowrap' }}
                title="Jump to Current Month"
              >
                {selectedMonth.replace(/^([A-Za-z]{3})[a-z]+\s+/, '$1 ')}
              </button>
              <button
                type="button"
                className="calendar-nav-btn"
                onClick={handleNextMonth}
                disabled={currentIndex >= allMonths.length - 1}
                style={{ height: '100%', minWidth: '24px', padding: '0 4px', opacity: currentIndex >= allMonths.length - 1 ? 0.5 : 1, cursor: currentIndex >= allMonths.length - 1 ? 'not-allowed' : 'pointer' }}
                title="Next Month"
              >
                <ChevronRight size={14} />
              </button>
            </div>
            <div className="calendar-nav-buttons" style={{ height: '32px' }}>
              <button
                type="button"
                className="calendar-nav-btn"
                onClick={handlePrevWeek}
                disabled={currentWeekIndex <= 0}
                style={{ height: '100%', minWidth: '24px', padding: '0 4px', opacity: currentWeekIndex <= 0 ? 0.5 : 1, cursor: currentWeekIndex <= 0 ? 'not-allowed' : 'pointer' }}
                title="Previous Week"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                className="calendar-nav-btn"
                onClick={handleWeekCenterClick}
                style={{ height: '100%', minWidth: '115px', padding: '0 6px', fontSize: '0.74rem', textAlign: 'center', whiteSpace: 'nowrap' }}
                title={selectedWeekId === 'all' ? 'Jump to Current Week' : `Show All ${selectedMonth.split(' ')[0]}`}
              >
                {selectedWeek ? selectedWeek.label : `All ${selectedMonth.slice(0, 3)}`}
              </button>
              <button
                type="button"
                className="calendar-nav-btn"
                onClick={handleNextWeek}
                disabled={currentWeekIndex >= weekFilterOptions.length - 1}
                style={{ height: '100%', minWidth: '24px', padding: '0 4px', opacity: currentWeekIndex >= weekFilterOptions.length - 1 ? 0.5 : 1, cursor: currentWeekIndex >= weekFilterOptions.length - 1 ? 'not-allowed' : 'pointer' }}
                title="Next Week"
              >
                <ChevronRight size={14} />
              </button>
            </div>
            <select
              className="filter-select"
              value={selectedPoc}
              onChange={(e) => setSelectedPoc(e.target.value)}
              title="Filter by ClickUp Assignee (POC Load)"
              style={{
                maxWidth: '132px',
                borderColor: selectedPoc !== 'All' ? 'var(--primary)' : undefined,
                color: selectedPoc !== 'All' ? 'var(--primary)' : undefined
              }}
            >
              <option value="All">POC: All ({cuAssigneeCounts.totalActive})</option>
              {Object.entries(cuAssigneeCounts.map)
                .sort((a, b) => b[1] - a[1])
                .map(([cuName, count]) => (
                  <option key={cuName} value={cuName}>
                    {cuName} ({count})
                  </option>
                ))}
              {cuAssigneeCounts.unassigned > 0 && (
                <option value="Unassigned">Unassigned ({cuAssigneeCounts.unassigned})</option>
              )}
            </select>
            <div className="calendar-nav-buttons" style={{ height: '32px' }} title="Group Sprint View">
              <button
                type="button"
                className="calendar-nav-btn"
                onClick={() => setGroupBy('milestone')}
                style={{
                  height: '100%',
                  padding: '0 8px',
                  fontSize: '0.72rem',
                  fontWeight: groupBy === 'milestone' ? 700 : 500,
                  backgroundColor: groupBy === 'milestone' ? 'var(--primary)' : undefined,
                  color: groupBy === 'milestone' ? '#fff' : undefined,
                  whiteSpace: 'nowrap'
                }}
              >
                Milestones
              </button>
              <button
                type="button"
                className="calendar-nav-btn"
                onClick={() => setGroupBy('clickup')}
                style={{
                  height: '100%',
                  padding: '0 8px',
                  fontSize: '0.72rem',
                  fontWeight: groupBy === 'clickup' ? 700 : 500,
                  backgroundColor: groupBy === 'clickup' ? 'var(--primary)' : undefined,
                  color: groupBy === 'clickup' ? '#fff' : undefined,
                  whiteSpace: 'nowrap'
                }}
              >
                ClickUp
              </button>
            </div>
            {(() => {
              const allExpanded = groupBy === 'milestone'
                ? Object.values(expandedStages).every(Boolean)
                : clickupGroups.length > 0 && clickupGroups.every(g => isClickupGroupExpanded(g.key));
              return (
                <button
                  type="button"
                  className="calendar-nav-btn"
                  onClick={() => {
                    const target = !allExpanded;
                    if (groupBy === 'milestone') {
                      setExpandedStages({
                        product: target,
                        design: target,
                        review: target,
                        dev: target,
                        release: target,
                        committed: target
                      });
                    } else {
                      const next: Record<string, boolean> = {};
                      clickupGroups.forEach(g => { next[g.key] = target; });
                      setExpandedClickupGroups(next);
                    }
                  }}
                  style={{
                    height: '32px',
                    width: '32px',
                    padding: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '6px',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--panel-bg)'
                  }}
                  title={allExpanded ? 'Collapse All' : 'Expand All'}
                >
                  {allExpanded ? <ChevronsDownUp size={14} /> : <ChevronsUpDown size={14} />}
                </button>
              );
            })()}
            <button
              type="button"
              onClick={() => setFilterSuperPriorityOnly(prev => !prev)}
              title="Super Priority Only"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                height: '32px',
                padding: '0 8px',
                borderRadius: '6px',
                fontSize: '0.74rem',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                border: filterSuperPriorityOnly ? '1px solid #f59e0b' : '1px solid var(--border)',
                backgroundColor: filterSuperPriorityOnly ? 'rgba(245, 158, 11, 0.14)' : 'var(--panel-bg)',
                color: filterSuperPriorityOnly ? '#b45309' : 'var(--text-secondary)'
              }}
            >
              <Sparkles size={12} />
              <span>Super</span>
            </button>
            <button
              type="button"
              onClick={() => setShowWeeklyDocModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.74rem',
                color: '#fff',
                backgroundColor: 'var(--primary)',
                border: '1px solid var(--primary)',
                padding: '0 9px',
                borderRadius: '6px',
                fontWeight: 600,
                cursor: 'pointer',
                height: '32px',
                whiteSpace: 'nowrap'
              }}
              title="Export Weekly Update Doc for this Sprint"
            >
              <FileText size={13} />
              <span>Doc</span>
            </button>
          </div>
        }
      >

        {isLoadingSprint ? (
          <div className="animate-pulse" style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '1.25rem', height: '100%', minHeight: '500px' }}>
            {[1, 2].map(col => (
              <div key={col} style={{
                backgroundColor: 'var(--background-alt)',
                border: '1px solid var(--border-light)',
                borderRadius: '12px',
                padding: '1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem'
              }}>
                <div style={{ width: '40%', height: '18px', backgroundColor: 'var(--border-light)', borderRadius: '4px' }} />
                {[1, 2, 3, 4].map(row => (
                  <div key={row} style={{
                    backgroundColor: 'var(--panel-bg)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '8px',
                    padding: '0.75rem',
                    height: '64px'
                  }} />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0, height: '100%', minHeight: 0 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 0.85fr)',
                gap: 0,
                flex: 1,
                minHeight: 0,
                alignItems: 'stretch',
                borderTop: '1px solid var(--border)'
              }}
            >
              {/* LEFT PANEL: Rollover + Stage Accordions */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 0,
                  overflowY: 'auto',
                  paddingRight: 0,
                  borderRight: '1px solid var(--border)',
                  minHeight: 0
                }}
              >
                {/* Carry-Over / Rollover Queue (Incomplete from Last Week) */}
                {filteredRollover.length > 0 && (
                  <div
                    style={{
                      backgroundColor: 'var(--panel-bg)',
                      border: 'none',
                      borderBottom: '1px solid var(--border)',
                      borderLeft: '3px solid #f59e0b',
                      borderRadius: 0,
                      overflow: 'hidden',
                      flexShrink: 0
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setShowRollover(!showRollover)}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.55rem 0.85rem',
                        backgroundColor: 'var(--background-alt)',
                        border: 'none',
                        borderBottom: showRollover ? '1px solid var(--border)' : 'none',
                        cursor: 'pointer',
                        color: '#b45309'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', fontWeight: 700 }}>
                        <RotateCcw size={14} />
                        <span>Incomplete from Last Week (Rollover)</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '1px 7px', borderRadius: '999px', backgroundColor: 'rgba(245, 158, 11, 0.2)' }}>
                          {filteredRollover.length}
                        </span>
                        {showRollover ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </div>
                    </button>
                    {showRollover && (
                      <div className="table-responsive" style={{ overflowX: 'auto' }}>
                        <table className="grid-table" style={{ width: '100%', minWidth: 0, tableLayout: 'fixed', fontFamily: 'inherit' }}>
                          <thead>
                            <tr>
                              <th style={{ textAlign: 'left', padding: '6px 8px', width: '50%' }}>Task</th>
                              <th style={{ textAlign: 'left', padding: '6px 6px', width: '12%' }}>Stage</th>
                              <th style={{ textAlign: 'left', padding: '6px 6px', width: '19%' }}>Target Date</th>
                              <th style={{ textAlign: 'left', padding: '6px 6px', width: '19%' }}>POC</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredRollover.map(item => (
                              <tr
                                key={item.key}
                                onClick={() => openPreviewForFeature(item.rec.title, item.rec.rawItem)}
                                style={{ cursor: 'pointer' }}
                              >
                                <td style={{ padding: '6px 10px', fontWeight: 600, whiteSpace: 'normal', wordBreak: 'break-word' }} title={item.rec.title}>
                                  <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: 1.35 }}>
                                    {item.rec.title}
                                  </span>
                                </td>
                                <td style={{ padding: '6px 8px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{item.stageLabel}</td>
                                <td style={{ padding: '6px 8px', color: '#b45309', fontWeight: 600, whiteSpace: 'nowrap' }}>{formatDateToUserPattern(item.date)}</td>
                                <td style={{ padding: '6px 8px', color: 'var(--text-muted)', overflow: 'hidden' }}>
                                  <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.rec.poc || '—'}</div>
                                  {renderCuAssignee(item.rec.clickupAssignee || item.rec.rawItem?.clickupAssignee)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {groupBy === 'clickup' ? (
                  clickupGroups.length === 0 ? (
                    <div style={{
                      textAlign: 'center',
                      padding: '2rem 1rem',
                      color: 'var(--text-muted)',
                      fontSize: '0.8rem'
                    }}>
                      No tasks scheduled for {selectedWeek ? selectedWeek.shortLabel : selectedMonth}
                    </div>
                  ) : (
                    clickupGroups.map(grp => {
                      const isExpanded = isClickupGroupExpanded(grp.key);
                      const completedCount = grp.items.filter(x => x.item.isCompleted).length;
                      const totalCount = grp.items.length;

                      return (
                        <div
                          key={grp.key}
                          style={{
                            backgroundColor: 'var(--panel-bg)',
                            border: 'none',
                            borderBottom: '1px solid var(--border)',
                            borderRadius: 0,
                            overflow: 'hidden',
                            flexShrink: 0
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => toggleClickupGroup(grp.key)}
                            style={{
                              width: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '0.65rem 0.9rem',
                              backgroundColor: 'var(--background-alt)',
                              border: 'none',
                              borderBottom: isExpanded ? '1px solid var(--border-light)' : 'none',
                              cursor: 'pointer',
                              color: 'var(--text-primary)'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              {grp.isNoLink || grp.isNoStatus ? (
                                <span style={{
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  color: 'var(--text-muted)'
                                }}>
                                  {grp.label}
                                </span>
                              ) : (
                                <span style={{
                                  ...getClickupBadgeStyle(grp.label),
                                  fontSize: '0.68rem',
                                  padding: '2px 8px',
                                  borderRadius: '4px',
                                  textTransform: 'uppercase',
                                  fontWeight: 750
                                }}>
                                  {grp.label}
                                </span>
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: '999px',
                                  backgroundColor: 'var(--panel-bg)',
                                  color: 'var(--text-secondary)',
                                  border: '1px solid var(--border)'
                                }}
                              >
                                {completedCount}/{totalCount}
                              </span>
                              {isExpanded ? <ChevronUp size={15} style={{ color: 'var(--text-muted)' }} /> : <ChevronDown size={15} style={{ color: 'var(--text-muted)' }} />}
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="table-responsive" style={{ overflowX: 'hidden' }}>
                              <table className="grid-table" style={{ width: '100%', minWidth: 0, tableLayout: 'fixed', fontFamily: 'inherit' }}>
                                <thead>
                                  <tr>
                                    <th style={{ textAlign: 'left', padding: '6px 6px', width: '50%' }}>Task</th>
                                    <th style={{ textAlign: 'left', padding: '6px 4px', width: '14%' }}>Stage</th>
                                    <th style={{ textAlign: 'left', padding: '6px 4px', width: '12%' }}>Source</th>
                                    <th style={{ textAlign: 'left', padding: '6px 4px', width: '11%' }}>Date</th>
                                    <th style={{ textAlign: 'left', padding: '6px 4px', width: '13%' }}>POC</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {grp.items.map(({ item: a, stages }) => {
                                    const clr = sourceColors[a.source] || { bg: 'var(--panel-bg)', color: 'var(--text-secondary)' };
                                    const matchedProduct = a.rawItem?.id ? null : findMatchingProductItem(a.title);
                                    const baseId = a.rawItem?.id || matchedProduct?.id;
                                    const unreadCount = getUnreadCount(baseId);
                                    const clickupAssignee = a.clickupAssignee || a.rawItem?.clickupAssignee || matchedProduct?.clickupAssignee;
                                    const dynamicStyle = getDateSpanStyle(a.date, a.isCompleted);
                                    const hasHighlight = Object.keys(dynamicStyle).length > 0;

                                    return (
                                      <tr
                                        key={`${grp.key}-${a.table}-${a.recordId}`}
                                        style={{
                                          cursor: 'pointer',
                                          opacity: a.isCompleted ? 0.65 : 1
                                        }}
                                        onClick={() => {
                                          if (a.rawItem) {
                                            openPreviewForFeature(a.title || a.rawItem.feature || a.rawItem.module, {
                                              ...a.rawItem,
                                              status: (a.status || a.rawItem.status) as any,
                                              priority: (a.priority || a.rawItem.priority) as any,
                                              poc: a.poc || a.rawItem.poc,
                                            });
                                          } else {
                                            openPreviewForFeature(a.title, {
                                              status: a.status as any,
                                              priority: a.priority as any,
                                              poc: a.poc
                                            });
                                          }
                                        }}
                                      >
                                        <td style={{ padding: '6px 6px', fontWeight: 600, whiteSpace: 'normal', wordBreak: 'break-word', overflow: 'hidden' }} title={a.title}>
                                          <div style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: 1.35 }}>
                                            {a.title}
                                          </div>
                                          {(a.rawItem?.raisedByTarunSir || unreadCount > 0) && (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                                              {a.rawItem?.raisedByTarunSir && (
                                                <span className="badge-super-priority" style={{ fontSize: '0.58rem', padding: '1px 4px', gap: '2px', display: 'inline-flex', alignItems: 'center' }}>
                                                  <Sparkles size={8} /> Super
                                                </span>
                                              )}
                                              {unreadCount > 0 && (
                                                <span
                                                  style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '3px',
                                                    backgroundColor: 'var(--danger-bg, rgba(239, 68, 68, 0.12))',
                                                    border: '1px solid rgba(239, 68, 68, 0.3)',
                                                    color: 'var(--danger, #ef4444)',
                                                    fontSize: '0.625rem',
                                                    fontWeight: 800,
                                                    padding: '1px 5px',
                                                    borderRadius: '6px',
                                                    lineHeight: 1
                                                  }}
                                                  title={`${unreadCount} unread comments`}
                                                >
                                                  <MessageSquare size={9} fill="var(--danger, #ef4444)" />
                                                  {unreadCount}
                                                </span>
                                              )}
                                            </div>
                                          )}
                                        </td>
                                        <td style={{ padding: '6px 4px', overflow: 'hidden', color: 'var(--text-secondary)', fontSize: '0.72rem', fontWeight: 600 }}>
                                          <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={stages.join(', ')}>
                                            {stages.join(', ')}
                                          </div>
                                        </td>
                                        <td style={{ padding: '6px 4px', overflow: 'hidden' }}>
                                          <span style={{
                                            background: clr.bg, color: clr.color,
                                            border: `1px solid ${clr.color}44`,
                                            borderRadius: '10px', padding: '1px 6px',
                                            fontSize: '0.64rem', fontWeight: 700, whiteSpace: 'nowrap',
                                            display: 'inline-block', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis'
                                          }} title={a.source}>{a.source}</span>
                                        </td>
                                        <td style={{ padding: '6px 4px', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                                          <span style={{
                                            background: hasHighlight ? dynamicStyle.backgroundColor : 'transparent',
                                            color: hasHighlight ? dynamicStyle.color : 'var(--text-secondary)',
                                            borderRadius: '6px',
                                            padding: hasHighlight ? '1px 5px' : '0',
                                            fontSize: '0.7rem',
                                            fontWeight: 600
                                          }}>
                                            {(() => {
                                              const iso = parseDateToYYYYMMDD(a.date);
                                              if (!iso) return formatDateToUserPattern(a.date);
                                              const [y, m, d] = iso.split('-').map(Number);
                                              const mos = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                                              return d && m && y ? `${d} ${mos[m - 1]} ${y}` : formatDateToUserPattern(a.date);
                                            })()}
                                          </span>
                                        </td>
                                        <td style={{ padding: '6px 4px', color: 'var(--text-muted)', overflow: 'hidden' }}>
                                          <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.poc || '—'}</div>
                                          {renderCuAssignee(clickupAssignee)}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )
                ) : stageDefinitions.map(stage => {
                  const manualColItems = filteredPlan.filter(item => stage.statuses.includes(item.status));
                  const autoColItems = filteredAuto.filter(a => a.column === stage.id);

                  const combinedItems = [
                    ...autoColItems.map(a => ({
                      type: 'auto' as const,
                      id: a.id,
                      isCompleted: a.isCompleted,
                      data: a
                    })),
                    ...manualColItems.map(item => ({
                      type: 'manual' as const,
                      id: item.id,
                      isCompleted: !!item.completed,
                      data: item
                    }))
                  ];

                  combinedItems.sort((a, b) => (a.isCompleted ? 1 : 0) - (b.isCompleted ? 1 : 0));

                  const totalCount = combinedItems.length;
                  const completedCount = combinedItems.filter(item => item.isCompleted).length;
                  const isExpanded = !!expandedStages[stage.id];
                  const isDragTarget = draggedOverColumn === stage.id;

                  return (
                    <div
                      key={stage.id}
                      onDragOver={(e) => handleDragOver(e, stage.id)}
                      onDragLeave={handleDragLeave}
                      onDrop={(e) => handleDrop(e, stage.id)}
                      style={{
                        backgroundColor: 'var(--panel-bg)',
                        border: isDragTarget ? `2px dashed ${stage.accentColor}` : 'none',
                        borderBottom: '1px solid var(--border)',
                        borderRadius: 0,
                        overflow: 'hidden',
                        flexShrink: 0,
                        transition: 'border-color 0.15s ease'
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleStage(stage.id)}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.65rem 0.9rem',
                          backgroundColor: 'var(--background-alt)',
                          border: 'none',
                          borderBottom: isExpanded ? '1px solid var(--border-light)' : 'none',
                          cursor: 'pointer',
                          color: 'var(--text-primary)'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          {stage.icon}
                          <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>{stage.title}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '999px',
                              backgroundColor: totalCount > 0 ? `${stage.accentColor}18` : 'var(--panel-bg)',
                              color: totalCount > 0 ? stage.accentColor : 'var(--text-muted)',
                              border: `1px solid ${totalCount > 0 ? `${stage.accentColor}35` : 'var(--border)'}`
                            }}
                          >
                            {completedCount}/{totalCount}
                          </span>
                          {isExpanded ? <ChevronUp size={15} style={{ color: 'var(--text-muted)' }} /> : <ChevronDown size={15} style={{ color: 'var(--text-muted)' }} />}
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="table-responsive" style={{ overflowX: 'hidden' }}>
                          {totalCount === 0 ? (
                            <div style={{
                              textAlign: 'center', padding: '0.85rem 0.5rem',
                              color: 'var(--text-muted)', fontSize: '0.75rem'
                            }}>
                              No {stage.title} tasks for {selectedWeek ? selectedWeek.shortLabel : selectedMonth}
                            </div>
                          ) : (
                            <table className="grid-table" style={{ width: '100%', minWidth: 0, tableLayout: 'fixed', fontFamily: 'inherit' }}>
                              <thead>
                                <tr>
                                  <th style={{ textAlign: 'left', padding: '6px 6px', width: '50%' }}>Task</th>
                                  <th style={{ textAlign: 'left', padding: '6px 4px', width: '14%' }}>Source</th>
                                  <th style={{ textAlign: 'left', padding: '6px 4px', width: '12%' }}>ClickUp</th>
                                  <th style={{ textAlign: 'left', padding: '6px 4px', width: '11%' }}>Date</th>
                                  <th style={{ textAlign: 'left', padding: '6px 4px', width: '13%' }}>POC</th>
                                </tr>
                              </thead>
                              <tbody>
                                {combinedItems.map(item => {
                                  if (item.type === 'auto') {
                                    const a = item.data;
                                    const clr = sourceColors[a.source] || { bg: 'var(--panel-bg)', color: 'var(--text-secondary)' };
                                    const isCompleted = item.isCompleted;
                                    const matchedProduct = a.rawItem?.id ? null : findMatchingProductItem(a.title);
                                    const baseId = a.rawItem?.id || matchedProduct?.id;
                                    const unreadCount = getUnreadCount(baseId);
                                    const clickupStatus = a.rawItem?.clickupStatus || matchedProduct?.clickupStatus;
                                    const clickupAssignee = a.clickupAssignee || a.rawItem?.clickupAssignee || matchedProduct?.clickupAssignee;
                                    const dynamicStyle = getDateSpanStyle(a.date, isCompleted);
                                    const hasHighlight = Object.keys(dynamicStyle).length > 0;

                                    return (
                                      <tr
                                        key={a.id}
                                        style={{
                                          cursor: 'pointer',
                                          opacity: isCompleted ? 0.65 : 1
                                        }}
                                        onClick={() => {
                                          if (a.rawItem) {
                                            openPreviewForFeature(a.title || a.rawItem.feature || a.rawItem.module, {
                                              ...a.rawItem,
                                              status: (a.status || a.rawItem.status) as any,
                                              priority: (a.priority || a.rawItem.priority) as any,
                                              poc: a.poc || a.rawItem.poc,
                                            });
                                          } else {
                                            openPreviewForFeature(a.title, {
                                              status: a.status as any,
                                              priority: a.priority as any,
                                              poc: a.poc,
                                            });
                                          }
                                        }}
                                      >
                                        <td style={{ padding: '6px 6px', fontWeight: 600, whiteSpace: 'normal', wordBreak: 'break-word', overflow: 'hidden' }} title={a.title}>
                                          <div style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>
                                            {a.title}
                                          </div>
                                          {((a.rawItem?.raisedByTarunSir || matchedProduct?.raisedByTarunSir) || unreadCount > 0) && (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', marginTop: '3px' }}>
                                              {(a.rawItem?.raisedByTarunSir || matchedProduct?.raisedByTarunSir) && (
                                                <span className="badge-super-priority" style={{ fontSize: '0.6rem', padding: '1px 5px', gap: '2px', display: 'inline-flex', alignItems: 'center' }}>
                                                  <Sparkles size={8} /> Super Priority
                                                </span>
                                              )}
                                              {unreadCount > 0 && (
                                                <span
                                                  style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '3px',
                                                    backgroundColor: 'var(--danger-bg, rgba(239, 68, 68, 0.12))',
                                                    border: '1px solid rgba(239, 68, 68, 0.3)',
                                                    color: 'var(--danger, #ef4444)',
                                                    fontSize: '0.625rem',
                                                    fontWeight: 800,
                                                    padding: '1px 5px',
                                                    borderRadius: '6px',
                                                    lineHeight: 1
                                                  }}
                                                  title={`${unreadCount} unread comments`}
                                                >
                                                  <MessageSquare size={9} fill="var(--danger, #ef4444)" />
                                                  {unreadCount}
                                                </span>
                                              )}
                                            </div>
                                          )}
                                        </td>
                                        <td style={{ padding: '6px 4px', overflow: 'hidden' }}>
                                          <span style={{
                                            background: clr.bg, color: clr.color,
                                            border: `1px solid ${clr.color}44`,
                                            borderRadius: '10px', padding: '1px 6px',
                                            fontSize: '0.64rem', fontWeight: 700, whiteSpace: 'nowrap',
                                            display: 'inline-block', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis'
                                          }} title={a.source}>{a.source}</span>
                                        </td>
                                        <td style={{ padding: '6px 4px', overflow: 'hidden' }}>
                                          {clickupStatus ? (
                                            <span style={{
                                              ...getClickupBadgeStyle(clickupStatus),
                                              fontSize: '0.6rem',
                                              padding: '1.5px 5px',
                                              borderRadius: '4px',
                                              textTransform: 'uppercase',
                                              fontWeight: 750,
                                              whiteSpace: 'nowrap',
                                              display: 'inline-block',
                                              maxWidth: '100%',
                                              overflow: 'hidden',
                                              textOverflow: 'ellipsis'
                                            }} title={clickupStatus}>
                                              {clickupStatus}
                                            </span>
                                          ) : '—'}
                                        </td>
                                        <td style={{ padding: '6px 4px', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                                          <span style={{
                                            background: hasHighlight ? dynamicStyle.backgroundColor : 'transparent',
                                            color: hasHighlight ? dynamicStyle.color : 'var(--text-secondary)',
                                            borderRadius: '6px',
                                            padding: hasHighlight ? '1px 5px' : '0',
                                            fontSize: '0.7rem',
                                            fontWeight: 600
                                          }}>
                                            {(() => {
                                              const iso = parseDateToYYYYMMDD(a.date);
                                              if (!iso) return formatDateToUserPattern(a.date);
                                              const [y, m, d] = iso.split('-').map(Number);
                                              const mos = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                                              return d && m && y ? `${d} ${mos[m - 1]} ${y}` : formatDateToUserPattern(a.date);
                                            })()}
                                          </span>
                                        </td>
                                        <td style={{ padding: '6px 4px', color: 'var(--text-muted)', overflow: 'hidden' }}>
                                          <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.poc || '—'}</div>
                                          {renderCuAssignee(clickupAssignee)}
                                        </td>
                                      </tr>
                                    );
                                  } else {
                                    const manualItem = item.data;
                                    const isCompleted = item.isCompleted;
                                    const matchedProduct = findMatchingProductItem(manualItem.task);
                                    const clickupStatus = manualItem.clickupStatus || matchedProduct?.clickupStatus;

                                    return (
                                      <tr
                                        key={manualItem.id}
                                        draggable={canUserEdit}
                                        onDragStart={(e) => handleDragStart(e, manualItem.id)}
                                        onClick={() => openPreviewForFeature(manualItem.task, { status: manualItem.status as any, clickupStatus: manualItem.status, taskLink: manualItem.link })}
                                        style={{ cursor: 'pointer', opacity: isCompleted ? 0.65 : 1 }}
                                      >
                                        <td style={{ padding: '7px 10px', fontWeight: 600 }}>{manualItem.task}</td>
                                        <td style={{ padding: '7px 8px' }}>
                                          <span className={`kanban-badge-category ${manualItem.category.toLowerCase().replace('/', '')}`}>
                                            {manualItem.category}
                                          </span>
                                        </td>
                                        <td style={{ padding: '7px 8px' }}>
                                          {clickupStatus ? (
                                            <span style={{
                                              ...getClickupBadgeStyle(clickupStatus),
                                              fontSize: '0.62rem',
                                              padding: '1.5px 6px',
                                              borderRadius: '4px',
                                              textTransform: 'uppercase',
                                              fontWeight: 750
                                            }}>
                                              {clickupStatus}
                                            </span>
                                          ) : '—'}
                                        </td>
                                        <td style={{ padding: '7px 8px', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{manualItem.month}</td>
                                        <td style={{ padding: '7px 8px' }} onClick={(e) => e.stopPropagation()}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                            {canUserEdit && (
                                              <button
                                                onClick={() => updatePlanItem(manualItem.id, { completed: !manualItem.completed })}
                                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: isCompleted ? 'var(--success)' : 'var(--text-muted)', padding: '2px' }}
                                                title={isCompleted ? 'Mark Active' : 'Mark Completed'}
                                              >
                                                <CheckCircle size={12} />
                                              </button>
                                            )}
                                            {manualItem.link && (
                                              <a href={manualItem.link} target="_blank" rel="noreferrer" className="clickup-action-link" style={{ padding: '2px' }}>
                                                <ExternalLink size={12} />
                                              </a>
                                            )}
                                            {canUserDelete && (
                                              <button
                                                onClick={async () => {
                                                  if (await confirm('Are you sure you want to delete this sprint task?', 'Delete Sprint Task')) {
                                                    deletePlanItem(manualItem.id);
                                                  }
                                                }}
                                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger)', padding: '2px' }}
                                                title="Delete Task"
                                              >
                                                <Trash2 size={12} />
                                              </button>
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  }
                                })}
                              </tbody>
                            </table>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* RIGHT PANEL: Unscheduled Backlog (Not Released & No Date Added) */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  backgroundColor: 'var(--panel-bg)',
                  border: 'none',
                  borderRadius: 0,
                  overflow: 'hidden',
                  minHeight: 0
                }}
              >
                {/* Backlog Header */}
                <div
                  style={{
                    padding: '0.65rem 0.9rem',
                    borderBottom: '1px solid var(--border-light)',
                    backgroundColor: 'var(--background-alt)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    flexWrap: 'wrap',
                    flexShrink: 0
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        Backlog (Unscheduled & Unreleased)
                      </div>
                    </div>
                  </div>
                </div>

                {/* Source Tabs Filter */}
                <div
                  style={{
                    display: 'flex',
                    gap: '0.15rem',
                    padding: '0 0.75rem',
                    borderBottom: '1px solid var(--border)',
                    overflowX: 'auto',
                    flexWrap: 'wrap',
                    flexShrink: 0,
                    backgroundColor: 'var(--panel-bg)'
                  }}
                >
                  {visibleBacklogTabs.map(tab => {
                    const isActive = backlogTab === tab;
                    const count = backlogTabCounts[tab] || 0;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setBacklogTab(tab)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '0.5rem 0.6rem',
                          borderRadius: 0,
                          fontSize: '0.73rem',
                          fontWeight: isActive ? 700 : 600,
                          cursor: 'pointer',
                          border: 'none',
                          borderBottom: isActive ? '2px solid var(--primary)' : '2px solid transparent',
                          backgroundColor: 'transparent',
                          color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                          whiteSpace: 'nowrap',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <span>{tab}</span>
                        <span style={{ opacity: isActive ? 0.9 : 0.7, fontSize: '0.65rem' }}>({count})</span>
                      </button>
                    );
                  })}
                </div>

                {/* Backlog Items Table */}
                <div
                  className="table-responsive"
                  style={{
                    flex: 1,
                    overflowY: 'auto',
                    overflowX: 'hidden',
                    minHeight: 0
                  }}
                >
                  {filteredBacklog.length === 0 ? (
                    <div style={{
                      textAlign: 'center',
                      padding: '2rem 1rem',
                      margin: '0.75rem',
                      color: 'var(--text-muted)',
                      fontSize: '0.8rem',
                      border: '1px dashed var(--border)',
                      borderRadius: '8px'
                    }}>
                      No unscheduled backlog tasks in {backlogTab}.
                    </div>
                  ) : (
                    <table className="grid-table" style={{ width: '100%', minWidth: 0, tableLayout: 'fixed', fontFamily: 'inherit' }}>
                      <thead>
                        <tr>
                          <th style={{ textAlign: 'left', padding: '6px 8px', width: '50%' }}>Task</th>
                          <th style={{ textAlign: 'left', padding: '6px 4px', width: '25%' }}>Source</th>
                          <th style={{ textAlign: 'left', padding: '6px 4px', width: '25%' }}>POC</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBacklog.map(rec => {
                          const clr = sourceColors[rec.source] || { bg: 'var(--background-alt)', color: 'var(--text-secondary)' };
                          const unreadCount = getUnreadCount(rec.id);
                          const backlogKey = `${rec.table}:${rec.id}`;
                          const lastCompletedStage = getLastCompletedStageLabel(rec);

                          return (
                            <React.Fragment key={backlogKey}>
                              <tr
                                draggable={canUserEdit}
                                onDragStart={(e) => handleBacklogDragStart(e, rec)}
                                onClick={() => openPreviewForFeature(rec.title, rec.rawItem)}
                                style={{ cursor: 'pointer' }}
                              >
                                <td style={{ padding: '7px 8px', fontWeight: 600, whiteSpace: 'normal', wordBreak: 'break-word', overflow: 'hidden' }} title={rec.title}>
                                            <div style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>
                                              {rec.title}
                                            </div>
                                            {(rec.product || rec.raisedByTarunSir || unreadCount > 0 || lastCompletedStage) && (
                                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', marginTop: '3px' }}>
                                                {rec.product && (
                                                  <span style={{
                                                    fontSize: '0.62rem',
                                                    color: 'var(--text-secondary)',
                                                    backgroundColor: 'var(--background-alt)',
                                                    border: '1px solid var(--border)',
                                                    borderRadius: '4px',
                                                    padding: '1px 5px',
                                                    fontWeight: 600
                                                  }}>
                                                    {rec.product}
                                                  </span>
                                                )}
                                                {lastCompletedStage && (
                                                  <span style={{
                                                    fontSize: '0.6rem',
                                                    color: '#b45309',
                                                    backgroundColor: 'rgba(245, 158, 11, 0.12)',
                                                    border: '1px solid rgba(245, 158, 11, 0.35)',
                                                    borderRadius: '4px',
                                                    padding: '1px 5px',
                                                    fontWeight: 700
                                                  }}>
                                                    {lastCompletedStage} · Next?
                                                  </span>
                                                )}
                                                {lastCompletedStage && rec.clickupStatus && (
                                                  <span style={{
                                                    ...getClickupBadgeStyle(rec.clickupStatus),
                                                    fontSize: '0.58rem',
                                                    padding: '1px 5px',
                                                    borderRadius: '4px',
                                                    textTransform: 'uppercase',
                                                    fontWeight: 750
                                                  }}>
                                                    {rec.clickupStatus}
                                                  </span>
                                                )}
                                                {rec.raisedByTarunSir && (
                                                  <span className="badge-super-priority" style={{ fontSize: '0.6rem', padding: '1px 5px', gap: '2px', display: 'inline-flex', alignItems: 'center' }}>
                                                    <Sparkles size={8} /> Super Priority
                                                  </span>
                                                )}
                                                {unreadCount > 0 && (
                                                  <span
                                                    style={{
                                                      display: 'inline-flex',
                                                      alignItems: 'center',
                                                      gap: '3px',
                                                      backgroundColor: 'var(--danger-bg, rgba(239, 68, 68, 0.12))',
                                                      border: '1px solid rgba(239, 68, 68, 0.3)',
                                                      color: 'var(--danger, #ef4444)',
                                                      fontSize: '0.625rem',
                                                      fontWeight: 800,
                                                      padding: '1px 5px',
                                                      borderRadius: '6px',
                                                      lineHeight: 1
                                                    }}
                                                  >
                                                    <MessageSquare size={9} fill="var(--danger, #ef4444)" />
                                                    {unreadCount}
                                                  </span>
                                                )}
                                              </div>
                                            )}
                                          </td>
                                          <td style={{ padding: '7px 6px', overflow: 'hidden' }}>
                                            <span style={{
                                              background: clr.bg,
                                              color: clr.color,
                                              border: `1px solid ${clr.color}44`,
                                              borderRadius: '10px',
                                              padding: '1px 6px',
                                              fontSize: '0.65rem',
                                              fontWeight: 700,
                                              whiteSpace: 'nowrap',
                                              display: 'inline-block',
                                              maxWidth: '100%',
                                              overflow: 'hidden',
                                              textOverflow: 'ellipsis'
                                            }} title={rec.source}>
                                              {rec.source}
                                            </span>
                                          </td>
                                          <td style={{ padding: '7px 8px', color: 'var(--text-muted)', overflow: 'hidden' }}>
                                            <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{rec.poc || '—'}</div>
                                            {renderCuAssignee(rec.clickupAssignee || rec.rawItem?.clickupAssignee)}
                                          </td>
                                        </tr>
                            </React.Fragment>
                                  );
                        })}
                                </tbody>
                              </table>
                  )}
                            </div>
              </div>
                    </div >
          </div >
        )}
              </TabContainer >

              <WeeklyReportModal
                isOpen={showWeeklyDocModal}
                onClose={() => setShowWeeklyDocModal(false)}
                productGroups={configProductGroups || []}
                initialWeekStart={selectedWeek ? selectedWeek.startIso : undefined}
                initialWeekEnd={selectedWeek ? (() => {
                  const d = new Date(selectedWeek.startIso);
                  d.setDate(d.getDate() + 4);
                  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                })() : undefined}
              />

              {
                editingItem && (
                  <PlanDetailModal
                    item={planItems.find(i => i.id === editingItem.id) || editingItem}
                    onClose={() => setEditingItem(null)}
                    onUpdate={updatePlanItem}
                  />
                )
              }
            </>
            );
};


/* =========================================================================
   3. STUDENT PROJECTS TABLE MODAL & COMPONENT
   ========================================================================= */
// ProjectDetailModal is deprecated in favor of unified ProductDetailView

