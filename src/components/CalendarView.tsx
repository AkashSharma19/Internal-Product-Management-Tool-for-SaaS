import React, { useState, useMemo, useEffect } from 'react';
import { useDashboard } from '../context/DashboardContext';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Calendar,
  Search,
  X,
  RefreshCw,
  Copy,
  Check,
  AlertTriangle,
  Filter,
  CheckCheck,
  ExternalLink
} from 'lucide-react';
import { getClickupBadgeStyle } from './Tables';
import type { ProductItem } from '../types';
import { ensureHtmlDescription } from '../utils/text';

// Safe local-timezone date string: avoids UTC shift from .toISOString()
const toLocalDateStr = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

// Helper to normalize any date string to YYYY-MM-DD
const parseDateToYYYYMMDD = (dateStr: string | undefined): string => {
  if (!dateStr) return '';
  const cleaned = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;

  if (/^\d{2}-\d{2}-\d{4}$/.test(cleaned)) {
    const [d, m, y] = cleaned.split('-');
    return `${y}-${m}-${d}`;
  }

  const parts = cleaned.split(/\s+/);
  if (parts.length === 3) {
    const day = parts[0].padStart(2, '0');
    const monthStr = parts[1].toLowerCase();
    const year = parts[2];

    const months: Record<string, string> = {
      jan: '01', january: '01',
      feb: '02', february: '02',
      mar: '03', march: '03',
      apr: '04', april: '04',
      may: '05',
      jun: '06', june: '06',
      jul: '07', july: '07',
      aug: '08', august: '08',
      sep: '09', september: '09', sept: '09',
      oct: '10', october: '10',
      nov: '11', november: '11',
      dec: '12', december: '12'
    };

    const month = months[monthStr.slice(0, 3)] || '01';
    if (/^\d{2}$/.test(day) && /^\d{4}$/.test(year)) {
      return `${year}-${month}-${day}`;
    }
  }

  try {
    const d = new Date(cleaned);
    if (!isNaN(d.getTime())) {
      // Use local date parts to avoid UTC timezone shift
      return toLocalDateStr(d);
    }
  } catch (e) { }

  return '';
};

// Helper to check status equivalence
const isCompletedStatus = (status?: string): boolean => {
  if (!status) return false;
  const s = status.toLowerCase().trim();
  return ['completed', 'delivered', 'done', 'closed', 'tested', 'used', 'published'].includes(s);
};

interface CalendarEvent {
  id: string;
  source: string;
  title: string;
  stage: 'Specs' | 'UI/UX' | 'Review' | 'Dev' | 'Final Release' | 'AMA Date' | 'Call Date' | 'Meeting Date' | 'Publish Date' | 'Deadline' | 'Commited' | 'Communication Date';
  dateStr: string; // normalized YYYY-MM-DD
  poc: string;
  priority?: string;
  status?: string;
  taskLink?: string;
  blocker?: string;
  blockers?: any[];
  rawItem: any;
  tab: string;
  isCompleted: boolean;
  isResolved?: boolean;
}

export type MilestoneCategoryKey = 'dev' | 'uiux' | 'review' | 'specs' | 'release' | 'committed' | 'meetings' | 'communications';

export const ALL_MILESTONE_KEYS: MilestoneCategoryKey[] = ['dev', 'uiux', 'review', 'specs', 'release', 'committed', 'meetings', 'communications'];

const CALENDAR_MILESTONES_STORAGE_KEY = 'calendar_milestone_filters_v2';

export interface MilestoneCategoryConfig {
  key: MilestoneCategoryKey;
  label: string;
  shortLabel: string;
  stages: string[];
  color: string;
  bgLight: string;
  description: string;
}

export const MILESTONE_CATEGORIES: MilestoneCategoryConfig[] = [
  {
    key: 'dev',
    label: 'Dev Deadline',
    shortLabel: 'Dev',
    stages: ['Dev'],
    color: '#3b82f6',
    bgLight: 'rgba(59, 130, 246, 0.14)',
    description: 'Development milestone & deadline tasks'
  },
  {
    key: 'uiux',
    label: 'UI/UX Date',
    shortLabel: 'UI/UX',
    stages: ['UI/UX'],
    color: '#ec4899',
    bgLight: 'rgba(236, 72, 153, 0.14)',
    description: 'Design, wireframing & UX review tasks'
  },
  {
    key: 'review',
    label: 'Review Date',
    shortLabel: 'Review',
    stages: ['Review'],
    color: '#14b8a6',
    bgLight: 'rgba(20, 184, 166, 0.14)',
    description: 'Post UI/UX review milestone tasks'
  },
  {
    key: 'specs',
    label: 'Specs Date',
    shortLabel: 'Specs',
    stages: ['Specs'],
    color: '#6366f1',
    bgLight: 'rgba(99, 102, 241, 0.14)',
    description: 'Product scope & specification dates'
  },
  {
    key: 'release',
    label: 'Release Date',
    shortLabel: 'Release',
    stages: ['Final Release', 'Publish Date', 'Deadline'],
    color: '#8b5cf6',
    bgLight: 'rgba(139, 92, 246, 0.14)',
    description: 'Final release and publish milestones'
  },
  {
    key: 'committed',
    label: 'Committed Date',
    shortLabel: 'Committed',
    stages: ['Commited'],
    color: '#10b981',
    bgLight: 'rgba(16, 185, 129, 0.14)',
    description: 'Target committed release dates'
  },
  {
    key: 'meetings',
    label: 'Meetings / Calls',
    shortLabel: 'Meetings',
    stages: ['AMA Date', 'Call Date', 'Meeting Date'],
    color: '#f97316',
    bgLight: 'rgba(249, 115, 22, 0.14)',
    description: 'AMA sessions, admin calls & student meetings'
  },
  {
    key: 'communications',
    label: 'Campaign Communications',
    shortLabel: 'Comms',
    stages: ['Communication Date'],
    color: '#0d9488',
    bgLight: 'rgba(13, 148, 136, 0.14)',
    description: 'Campaign emails, announcements, demos & other communications'
  }
];

export const getEventMilestoneCategory = (stage: string): MilestoneCategoryKey | null => {
  if (stage === 'Dev') return 'dev';
  if (stage === 'UI/UX') return 'uiux';
  if (stage === 'Review') return 'review';
  if (stage === 'Specs') return 'specs';
  if (stage === 'Final Release' || stage === 'Publish Date' || stage === 'Deadline') return 'release';
  if (stage === 'Commited') return 'committed';
  if (stage === 'AMA Date' || stage === 'Call Date' || stage === 'Meeting Date') return 'meetings';
  if (stage === 'Communication Date') return 'communications';
  return null;
};

export const matchesMilestoneFilter = (stage: string, activeKeys: MilestoneCategoryKey[]): boolean => {
  const cat = getEventMilestoneCategory(stage);
  if (!cat) return true;
  return activeKeys.includes(cat);
};

// Helper to extract the unique task identifier (stripping milestone stage suffixes)
export const getEventTaskId = (evt: CalendarEvent): string => {
  if (evt.rawItem && evt.rawItem.id) {
    return String(evt.rawItem.id);
  }
  if (evt.id) {
    const match = evt.id.match(/^(.*?)(?:-(?:Specs|UI\/UX|Review|Dev|Final Release|Publish Date|Deadline|Commited|AMA Date|Call Date|Meeting Date|Communication Date))?$/);
    if (match && match[1]) {
      return match[1];
    }
    return evt.id;
  }
  return evt.title || 'unknown';
};

// Determine active blocker text. If structured blockers are present, only active (unresolved)
// blockers are considered. When all blockers are resolved, this returns an empty string.
const getEventBlocker = (evt: CalendarEvent): string => {
  const rawItem = evt.rawItem;
  const blockers = (Array.isArray(rawItem?.blockers) && rawItem.blockers.length > 0)
    ? rawItem.blockers
    : (Array.isArray(evt.blockers) && evt.blockers.length > 0)
      ? evt.blockers
      : null;

  if (blockers) {
    const active = blockers.filter((b: any) => !b.resolved);
    return active.map((b: any) => (typeof b.text === 'string' ? b.text.trim() : '')).filter(Boolean).join('; ');
  }
  const blocker = evt.blocker ?? rawItem?.blocker;
  return typeof blocker === 'string' ? blocker.trim() : '';
};

const isCalendarEventOverdue = (evt: CalendarEvent): boolean => {
  return !evt.isCompleted && !evt.isResolved && evt.dateStr < toLocalDateStr(new Date());
};

const getPocInitials = (name: string): string => {
  if (!name.trim()) return '—';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase();
};

const isLinkedToMeetingOrCall = (notes: string | undefined) => {
  if (!notes) return false;
  return notes.includes('AMA Session ID:') || notes.includes('Admin Call ID:') || notes.includes('Tarun Sir Meeting ID:');
};

const formatReleaseDate = (rawDate: string | undefined) => {
  if (!rawDate) return 'No date set';
  const d = new Date(rawDate);
  if (isNaN(d.getTime())) return rawDate;
  return d.toLocaleDateString('default', { day: 'numeric', month: 'long', year: 'numeric' });
};

const formatCommentDate = (dateStr: string) => {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('default', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

const cleanDescriptionText = (desc: string): string => {
  if (!desc) return '';

  let cleaned = desc;

  // Replace Admin Call ID pattern
  cleaned = cleaned.replace(/Admin Call ID:\s*[^\r\n|]+\s*\|\s*Admin Call:\s*([^\r\n]+)/gi, 'Linked to Admin Call: $1');

  // Replace AMA Session ID pattern
  cleaned = cleaned.replace(/AMA Session ID:\s*[^\r\n|]+\s*\|\s*(AMA Topic|AMA Session):\s*([^\r\n]+)/gi, 'Linked to AMA Session: $2');

  // Replace Tarun Sir Meeting ID pattern
  cleaned = cleaned.replace(/Tarun Sir Meeting ID:\s*[^\r\n|]+\s*\|\s*Tarun Sir Meeting:\s*([^\r\n]+)/gi, 'Linked to Tarun Sir Meeting: $1');

  // Strip any raw leftover ID lines if they didn't match the full pattern above
  cleaned = cleaned.replace(/(Admin Call ID|AMA Session ID|Tarun Sir Meeting ID):\s*[^\r\n]+/gi, '');

  return cleaned.trim();
};

const getEventDetails = (evt: CalendarEvent) => {
  const item = evt.rawItem || {};
  const name = evt.title || item.feature || item.module || item.title || item.cohortTopic || 'Unnamed Task';

  const rawDescription = item.description || item.issues || item.notes || item.topic || item.cohortTopic || item.discussion || '';
  const description = cleanDescriptionText(rawDescription);

  // Format release/target date
  const rawDate = item.finalRelease || item.date || item.publishDate || item.deadline || evt.dateStr;
  const releaseDate = formatReleaseDate(rawDate);

  const manualStatus = evt.status || item.status || 'Active';
  const clickupStatus = item.clickupStatus || '';
  const pocOwner = evt.poc || item.poc || item.speaker || item.adminPoc || 'Unassigned';
  const link = evt.taskLink || item.taskLink || item.link || '';

  return { name, description, releaseDate, manualStatus, clickupStatus, pocOwner, link };
};

const CalendarSkeleton = () => {
  return (
    <div className="animate-pulse" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', height: '100%', width: '100%', boxSizing: 'border-box' }}>
      {/* Grid Header (Days of week) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '6px', height: '24px' }}>
        {[1, 2, 3, 4, 5, 6, 7].map(i => (
          <div key={i} style={{ height: '14px', backgroundColor: 'var(--border-light)', borderRadius: '4px', margin: 'auto', width: '50%' }} />
        ))}
      </div>
      {/* Grid Days */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gridTemplateRows: 'repeat(6, 1fr)', gap: '6px', flex: 1, minHeight: 0 }}>
        {Array.from({ length: 42 }).map((_, i) => (
          <div key={i} style={{
            backgroundColor: 'var(--background-alt)',
            border: '1px solid var(--border-light)',
            borderRadius: '8px',
            padding: '8px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            minHeight: '80px'
          }}>
            <div style={{ width: '20px', height: '14px', backgroundColor: 'var(--border-light)', borderRadius: '4px' }} />
            {i % 3 === 0 && <div style={{ width: '80%', height: '10px', backgroundColor: 'var(--border-light)', borderRadius: '3px' }} />}
            {i % 4 === 0 && <div style={{ width: '60%', height: '10px', backgroundColor: 'var(--border-light)', borderRadius: '3px' }} />}
          </div>
        ))}
      </div>
    </div>
  );
};

export const CalendarView: React.FC<{ isPublic?: boolean }> = ({ isPublic = false }) => {
  const {
    productItems,
    studentProjects,
    amaSessions,
    studentMeetings,
    adminCalls,
    tarunSirMeetings,
    stakeholderMeetings,
    stakeholderTabs,
    contentItems,
    dailyIssues,
    setActiveTab,
    setPreviewProductId,
    openPreviewForFeature,
    activeTab,
    setPreviousTab,
    setCampaignCalendarTarget,
    sharableCalendarSources,
    currentUser,
    comments,
    addComment,
    updateProductItem,
    updateStudentProject,
    updateContentItem,
    updateDailyIssue,
    updateStudentMeeting,
    updateAdminCall,
    updateAMASession,
    updateTarunSirMeeting,

    // Scalable additions
    calendarEvents,
    isLoadingCalendar,
    loadCalendarMonth,
    calendarMonth,
    setCalendarMonth,
    getStakeholderTabLabel,
    workingDays,
    holidays
  } = useDashboard();

  // Persist calendar month selection globally across routes/drawers
  const currentMonth = calendarMonth;
  const setCurrentMonth = setCalendarMonth;

  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => {
    return toLocalDateStr(new Date());
  });
  const [gridMode, setGridMode] = useState<'month' | 'week'>(() => {
    try {
      return localStorage.getItem('calendar-grid-mode') === 'week' ? 'week' : 'month';
    } catch {
      return 'month';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('calendar-grid-mode', gridMode);
    } catch { }
  }, [gridMode]);

  const { holidayByDate, holidayByRecurringMMDD } = useMemo(() => {
    const exact = new Map<string, string>();
    const recurring = new Map<string, string>();
    (holidays || []).forEach(h => {
      const d = String(h?.date || '').trim().slice(0, 10);
      if (!d) return;
      const label = h.name || 'Holiday';
      exact.set(d, label);
      if (h?.recurring && d.length >= 10) {
        recurring.set(d.slice(5, 10), label);
      }
    });
    return { holidayByDate: exact, holidayByRecurringMMDD: recurring };
  }, [holidays]);

  const getHolidayName = (dateStr: string) =>
    holidayByDate.get(dateStr) || holidayByRecurringMMDD.get(dateStr.slice(5, 10));

  const getDisplaySource = (src: string) => {
    if (src === 'Admin Calls' || src === 'Admin Meetings') return getStakeholderTabLabel('admin') || 'Stakeholder 2';
    if (src === 'Tarun Sir Meetings') return getStakeholderTabLabel('tarun-meetings') || 'Stakeholder 1';
    if (src === 'Student Meetings') return getStakeholderTabLabel('meetings') || 'Stakeholder 3';
    return src;
  };

  // Persistent milestone date filters: all ON by default, persisted across browser refreshes
  const [selectedMilestones, setSelectedMilestones] = useState<MilestoneCategoryKey[]>(() => {
    try {
      const saved = localStorage.getItem(CALENDAR_MILESTONES_STORAGE_KEY);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((k: any): k is MilestoneCategoryKey => ALL_MILESTONE_KEYS.includes(k));
        }
      }
    } catch (e) {
      console.warn('Failed to parse saved calendar milestone filters:', e);
    }
    return ALL_MILESTONE_KEYS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(CALENDAR_MILESTONES_STORAGE_KEY, JSON.stringify(selectedMilestones));
    } catch (e) {
      console.warn('Failed to save calendar milestone filters:', e);
    }
  }, [selectedMilestones]);

  const toggleMilestone = (key: MilestoneCategoryKey, e?: React.MouseEvent) => {
    if (e && e.altKey) {
      // Alt-click isolates to just this category
      setSelectedMilestones([key]);
      return;
    }
    setSelectedMilestones(prev => {
      if (prev.includes(key)) {
        return prev.filter(k => k !== key);
      } else {
        return [...prev, key];
      }
    });
  };

  const selectAllMilestones = () => {
    setSelectedMilestones(ALL_MILESTONE_KEYS);
  };

  const clearAllMilestones = () => {
    setSelectedMilestones([]);
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPublicEvent, setSelectedPublicEvent] = useState<CalendarEvent | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyLink = (e: React.MouseEvent, id: string, link: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(link).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    });
  };
  const [newCommentText, setNewCommentText] = useState('');
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [commentError, setCommentError] = useState('');

  // Drag & drop state
  const [draggedEvent, setDraggedEvent] = useState<CalendarEvent | null>(null);
  const [dragOverDateStr, setDragOverDateStr] = useState<string | null>(null);
  const [rescheduleToast, setRescheduleToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const handleDragStart = (e: React.DragEvent, evt: CalendarEvent) => {
    if (isPublic || evt.source === 'Campaign Communications') return;
    setDraggedEvent(evt);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', evt.id);
  };

  const handleDragEnd = () => {
    setDraggedEvent(null);
    setDragOverDateStr(null);
  };

  const handleDragOver = (e: React.DragEvent, dateStr: string) => {
    if (isPublic || !draggedEvent) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverDateStr !== dateStr) {
      setDragOverDateStr(dateStr);
    }
  };

  const handleDragLeave = (_e: React.DragEvent, dateStr: string) => {
    if (dragOverDateStr === dateStr) {
      setDragOverDateStr(null);
    }
  };

  const handleDropOnDate = async (e: React.DragEvent, targetDateStr: string) => {
    e.preventDefault();
    setDragOverDateStr(null);
    if (!draggedEvent || isPublic || draggedEvent.source === 'Campaign Communications') return;
    if (draggedEvent.dateStr === targetDateStr) return;

    const evt = draggedEvent;
    setDraggedEvent(null);

    // Determine target date property based on stage
    let fieldToUpdate = '';
    if (evt.stage === 'Specs') fieldToUpdate = 'productDeadline';
    else if (evt.stage === 'UI/UX') fieldToUpdate = 'uiux';
    else if (evt.stage === 'Review') fieldToUpdate = 'review';
    else if (evt.stage === 'Dev') fieldToUpdate = 'deadline';
    else if (evt.stage === 'Final Release') fieldToUpdate = 'finalRelease';
    else if (evt.stage === 'Publish Date') fieldToUpdate = 'finalRelease';
    else if (evt.stage === 'Commited') fieldToUpdate = 'committedDate';
    else if (evt.stage === 'AMA Date' || evt.stage === 'Call Date' || evt.stage === 'Meeting Date') fieldToUpdate = 'date';
    else fieldToUpdate = 'deadline';

    try {
      if (evt.source === 'Priority Requests') {
        updateProductItem(evt.rawItem.id, { [fieldToUpdate]: targetDateStr });
      } else if (evt.source === 'Student Projects') {
        updateStudentProject(evt.rawItem.id, { [fieldToUpdate]: targetDateStr });
      } else if (evt.source === 'Content Pipeline') {
        if (fieldToUpdate === 'finalRelease') {
          updateContentItem(evt.rawItem.id, { finalRelease: targetDateStr, publishDate: targetDateStr });
        } else {
          updateContentItem(evt.rawItem.id, { [fieldToUpdate]: targetDateStr });
        }
      } else if (evt.source === 'Daily Issues Log' || evt.source === 'Daily Needs') {
        updateDailyIssue(evt.rawItem.id, { [fieldToUpdate]: targetDateStr });
      } else if (evt.source === 'Student Meetings' || evt.source === getStakeholderTabLabel('meetings')) {
        updateStudentMeeting(evt.rawItem.id, { [fieldToUpdate]: targetDateStr });
      } else if (evt.source === 'Admin Calls' || evt.source === 'Admin Meetings' || evt.source === getStakeholderTabLabel('admin')) {
        updateAdminCall(evt.rawItem.id, { [fieldToUpdate]: targetDateStr });
      } else if (evt.source === 'AMA Sessions') {
        updateAMASession(evt.rawItem.id, { [fieldToUpdate]: targetDateStr });
      } else if (evt.source === 'Tarun Sir Meetings' || evt.source === getStakeholderTabLabel('tarun-meetings')) {
        updateTarunSirMeeting(evt.rawItem.id, { [fieldToUpdate]: targetDateStr });
      }

      setRescheduleToast({
        message: `Rescheduled "${evt.title}" (${evt.stage}) to ${targetDateStr}`,
        type: 'success'
      });
      setTimeout(() => setRescheduleToast(null), 3500);

      // Refresh monthly events
      setTimeout(() => {
        loadCalendarMonth(currentMonth.getFullYear(), currentMonth.getMonth());
      }, 300);
    } catch (err: any) {
      console.error('Failed to reschedule milestone:', err);
      setRescheduleToast({ message: 'Failed to reschedule milestone', type: 'error' });
      setTimeout(() => setRescheduleToast(null), 3500);
    }
  };

  // Load monthly calendar events on mount & month navigation
  useEffect(() => {
    loadCalendarMonth(currentMonth.getFullYear(), currentMonth.getMonth());
  }, [currentMonth, loadCalendarMonth]);

  // 1. Get monthly events from DashboardContext (calendarEvents)
  // Deduplicate by event id as a safety net (a task linked to multiple sessions
  // could otherwise appear more than once).
  const allEvents = useMemo<CalendarEvent[]>(() => {
    const seen = new Set<string>();
    return (calendarEvents || [])
      .filter((evt: CalendarEvent) => {
        if (seen.has(evt.id)) return false;
        seen.add(evt.id);
        return true;
      })
      .sort((a: CalendarEvent, b: CalendarEvent) => {
        if (a.isCompleted && !b.isCompleted) return 1;
        if (!a.isCompleted && b.isCompleted) return -1;
        return 0;
      });
  }, [calendarEvents]);

  // 1b. Collect tasks with no date (Only calculated for public view)
  const undatedTasks = useMemo(() => {
    if (!isPublic) return [];
    const list: { id: string; title: string; source: string; poc: string; priority?: string; status?: string; taskLink?: string; isCompleted: boolean; rawItem?: any }[] = [];
    const allowed = sharableCalendarSources ? sharableCalendarSources.split(',') : [];

    if (allowed.includes('product')) {
      productItems.forEach(item => {
        if (item.id.startsWith('prod-temp-')) return;
        if (isLinkedToMeetingOrCall(item.notes)) return;
        const hasDate = !!parseDateToYYYYMMDD(item.finalRelease);
        if (!hasDate) {
          const isCompleted = !!item.finalReleaseCompleted || isCompletedStatus(item.status);
          list.push({
            id: item.id,
            title: item.feature,
            source: 'Priority Requests',
            poc: item.poc,
            priority: item.priority,
            status: item.status,
            taskLink: item.taskLink,
            isCompleted,
            rawItem: item
          });
        }
      });
    }

    if (allowed.includes('projects')) {
      studentProjects.forEach(item => {
        const hasDate = !!parseDateToYYYYMMDD(item.finalRelease);
        if (!hasDate) {
          const isCompleted = !!item.finalReleaseCompleted || isCompletedStatus(item.status);
          list.push({
            id: item.id,
            title: item.title,
            source: 'Student Projects',
            poc: item.poc || '',
            priority: item.priority,
            status: item.status,
            taskLink: item.taskLink,
            isCompleted,
            rawItem: item
          });
        }
      });
    }

    if (allowed.includes('meetings')) {
      amaSessions.forEach(item => {
        const linked = productItems.filter(p =>
          !p.id.startsWith('prod-temp-') &&
          p.notes &&
          p.notes.includes(`AMA Session ID: ${item.id}`)
        );
        linked.forEach(task => {
          const hasDate = !!parseDateToYYYYMMDD(task.finalRelease);
          if (!hasDate) {
            const isCompleted = !!task.finalReleaseCompleted || isCompletedStatus(task.status);
            list.push({
              id: task.id,
              title: task.feature,
              source: 'AMA Sessions',
              poc: task.poc,
              priority: task.priority,
              status: task.status,
              taskLink: task.taskLink,
              isCompleted,
              rawItem: task
            });
          }
        });
      });
      studentMeetings.forEach(item => {
        const hasDate = !!parseDateToYYYYMMDD(item.finalRelease);
        if (!hasDate) {
          const isCompleted = !!item.finalReleaseCompleted || isCompletedStatus(item.status);
          list.push({
            id: item.id,
            title: item.cohort,
            source: getStakeholderTabLabel('meetings'),
            poc: item.poc || '',
            priority: item.priority,
            status: item.status,
            taskLink: item.taskLink,
            isCompleted,
            rawItem: item
          });
        }
      });
    }

    if (allowed.includes('admin')) {
      adminCalls.forEach(item => {
        const linked = productItems.filter(p =>
          !p.id.startsWith('prod-temp-') &&
          p.notes &&
          p.notes.includes(`Admin Call ID: ${item.id}`)
        );
        linked.forEach(task => {
          const hasDate = !!parseDateToYYYYMMDD(task.finalRelease);
          if (!hasDate) {
            const isCompleted = !!task.finalReleaseCompleted || isCompletedStatus(task.status);
            list.push({
              id: task.id,
              title: task.feature,
              source: getStakeholderTabLabel('admin'),
              poc: task.poc,
              priority: task.priority,
              status: task.status,
              taskLink: task.taskLink,
              isCompleted,
              rawItem: task
            });
          }
        });
      });
    }

    if (allowed.includes('tarun-meetings')) {
      tarunSirMeetings.forEach(item => {
        const linked = productItems.filter(p =>
          !p.id.startsWith('prod-temp-') &&
          p.notes &&
          p.notes.includes(`Tarun Sir Meeting ID: ${item.id}`)
        );
        linked.forEach(task => {
          const hasDate = !!parseDateToYYYYMMDD(task.finalRelease);
          if (!hasDate) {
            const isCompleted = !!task.finalReleaseCompleted || isCompletedStatus(task.status);
            list.push({
              id: task.id,
              title: task.feature,
              source: getStakeholderTabLabel('tarun-meetings'),
              poc: task.poc,
              priority: task.priority,
              status: task.status,
              taskLink: task.taskLink,
              isCompleted,
              rawItem: task
            });
          }
        });
      });
    }

    stakeholderTabs.filter(t => !t.legacyKey).forEach(tab => {
      if (!allowed.includes(tab.id)) return;
      stakeholderMeetings.filter(m => m.tabId === tab.id).forEach(item => {
        const linked = productItems.filter(p =>
          !p.id.startsWith('prod-temp-') &&
          p.notes &&
          p.notes.includes(`Stakeholder Meeting ID: ${item.id}`)
        );
        linked.forEach(task => {
          const hasDate = !!parseDateToYYYYMMDD(task.finalRelease);
          if (!hasDate) {
            const isCompleted = !!task.finalReleaseCompleted || isCompletedStatus(task.status);
            list.push({
              id: task.id,
              title: task.feature,
              source: tab.label,
              poc: task.poc,
              priority: task.priority,
              status: task.status,
              taskLink: task.taskLink,
              isCompleted,
              rawItem: task
            });
          }
        });
      });
    });

    if (allowed.includes('content')) {
      contentItems.forEach(item => {
        const hasDate = !!parseDateToYYYYMMDD(item.finalRelease || item.publishDate);
        if (!hasDate) {
          const isCompleted = !!item.finalReleaseCompleted || isCompletedStatus(item.status);
          list.push({
            id: item.id,
            title: item.module,
            source: 'Content Pipeline',
            poc: item.poc,
            priority: item.priority,
            status: item.status,
            taskLink: item.draftLink,
            isCompleted,
            rawItem: item
          });
        }
      });
    }

    if (allowed.includes('issues')) {
      dailyIssues.forEach(item => {
        if (item.type === 'Feature Gap' || item.type === 'Enhancement') {
          const hasDate = !!parseDateToYYYYMMDD(item.finalRelease);
          if (!hasDate) {
            const isCompleted = !!item.finalReleaseCompleted || isCompletedStatus(item.status);
            list.push({
              id: item.id,
              title: item.module || `Request #${item.id}`,
              source: 'Priority Requests',
              poc: item.poc || '',
              priority: item.priority,
              status: item.status,
              taskLink: item.taskLink,
              isCompleted,
              rawItem: item
            });
          }
        } else {
          const hasDate = !!parseDateToYYYYMMDD(item.deadline);
          if (!hasDate) {
            const isCompleted = !!item.deadlineCompleted || isCompletedStatus(item.status);
            list.push({
              id: item.id,
              title: item.module || `Issue #${item.id}`,
              source: 'Daily Needs',
              poc: item.poc || '',
              priority: item.priority,
              status: item.status,
              taskLink: item.taskLink,
              isCompleted,
              rawItem: item
            });
          }
        }
      });
    }

    return list.sort((a, b) => {
      if (a.isCompleted && !b.isCompleted) return 1;
      if (!a.isCompleted && b.isCompleted) return -1;
      return 0;
    });
  }, [productItems, studentProjects, amaSessions, studentMeetings, adminCalls, tarunSirMeetings, stakeholderMeetings, stakeholderTabs, contentItems, dailyIssues, sharableCalendarSources, isPublic]);

  // Events that belong to the currently viewed month (excluding out-of-month overdue items loaded for the header badge)
  const monthEvents = useMemo<CalendarEvent[]>(() => {
    const targetYear = currentMonth.getFullYear();
    const targetMonth = currentMonth.getMonth();
    return (allEvents || []).filter(evt => {
      if (!evt.dateStr) return false;
      const [y, m] = evt.dateStr.split('-').map(Number);
      return y === targetYear && (m - 1) === targetMonth;
    });
  }, [allEvents, currentMonth]);

  // Counts of unique tasks per milestone category for the current month
  const milestoneCounts = useMemo<Record<MilestoneCategoryKey, number>>(() => {
    const taskSets: Record<MilestoneCategoryKey, Set<string>> = {
      dev: new Set(),
      uiux: new Set(),
      review: new Set(),
      specs: new Set(),
      release: new Set(),
      committed: new Set(),
      meetings: new Set(),
      communications: new Set(),
    };
    monthEvents.forEach(evt => {
      const cat = getEventMilestoneCategory(evt.stage);
      if (cat && taskSets[cat]) {
        taskSets[cat].add(getEventTaskId(evt));
      }
    });
    return {
      dev: taskSets.dev.size,
      uiux: taskSets.uiux.size,
      review: taskSets.review.size,
      specs: taskSets.specs.size,
      release: taskSets.release.size,
      committed: taskSets.committed.size,
      meetings: taskSets.meetings.size,
      communications: taskSets.communications.size,
    };
  }, [monthEvents]);

  // 2. Filter events by milestone selection and search query (scoped to the viewed month)
  const filteredEvents = useMemo(() => {
    return monthEvents.filter(evt => {
      // Milestone filter check
      if (!matchesMilestoneFilter(evt.stage, selectedMilestones)) {
        return false;
      }

      // Search query check
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const cuAssignee = String(evt.rawItem?.clickupAssignee || '').toLowerCase();
        const matchesQuery =
          evt.title.toLowerCase().includes(query) ||
          evt.poc.toLowerCase().includes(query) ||
          cuAssignee.includes(query) ||
          evt.source.toLowerCase().includes(query) ||
          (evt.priority && evt.priority.toLowerCase().includes(query)) ||
          (evt.status && evt.status.toLowerCase().includes(query)) ||
          (typeof evt.rawItem?.audience === 'string' && evt.rawItem.audience.toLowerCase().includes(query));
        if (!matchesQuery) return false;
      }

      return true;
    });
  }, [monthEvents, selectedMilestones, searchQuery]);

  // Number of unique tasks matching the current milestone filters and search query in this month
  const uniqueFilteredTasksCount = useMemo(() => {
    const taskIds = new Set<string>();
    filteredEvents.forEach(evt => {
      taskIds.add(getEventTaskId(evt));
    });
    return taskIds.size;
  }, [filteredEvents]);

  // 3. Group filtered events by date
  const eventsByDate = useMemo<Record<string, CalendarEvent[]>>(() => {
    const groups: Record<string, CalendarEvent[]> = {};
    filteredEvents.forEach(evt => {
      if (!groups[evt.dateStr]) {
        groups[evt.dateStr] = [];
      }
      groups[evt.dateStr].push(evt);
    });
    return groups;
  }, [filteredEvents]);

  // 4. Month grid calculations
  const monthData = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const startMonth = new Date(year, month, 1);
    const endMonth = new Date(year, month + 1, 0);

    const startDayOfWeek = startMonth.getDay(); // 0 (Sun) - 6 (Sat)
    const totalDays = endMonth.getDate();

    const prevMonthEnd = new Date(year, month, 0);
    const prevMonthDays = prevMonthEnd.getDate();

    const gridCells: { date: Date; dateStr: string; isCurrentMonth: boolean; isToday: boolean }[] = [];
    const todayStr = toLocalDateStr(new Date());

    // Previous month offset days
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthDays - i);
      const str = toLocalDateStr(d);
      gridCells.push({
        date: d,
        dateStr: str,
        isCurrentMonth: false,
        isToday: str === todayStr
      });
    }

    // Active month days
    for (let i = 1; i <= totalDays; i++) {
      const d = new Date(year, month, i);
      const str = toLocalDateStr(d);
      gridCells.push({
        date: d,
        dateStr: str,
        isCurrentMonth: true,
        isToday: str === todayStr
      });
    }

    // Next month offset days
    const remainingCells = 42 - gridCells.length;
    for (let i = 1; i <= remainingCells; i++) {
      const d = new Date(year, month + 1, i);
      const str = toLocalDateStr(d);
      gridCells.push({
        date: d,
        dateStr: str,
        isCurrentMonth: false,
        isToday: str === todayStr
      });
    }

    return gridCells;
  }, [currentMonth]);

  // Chunk monthData into weeks (6 rows of 7 days)
  const weeks = useMemo(() => {
    const rows = [];
    for (let i = 0; i < monthData.length; i += 7) {
      rows.push(monthData.slice(i, i + 7));
    }
    return rows;
  }, [monthData]);

  // 7-day Week view cells containing selectedDateStr
  const weekCells = useMemo(() => {
    const parts = selectedDateStr.split('-').map(Number);
    const anchor = parts.length === 3 && !isNaN(parts[0])
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const startOfWeek = new Date(anchor);
    startOfWeek.setDate(anchor.getDate() - anchor.getDay());
    const todayStr = toLocalDateStr(new Date());
    const cells = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const dateStr = toLocalDateStr(d);
      cells.push({
        date: d,
        dateStr,
        isCurrentMonth: d.getMonth() === currentMonth.getMonth(),
        isToday: dateStr === todayStr
      });
    }
    return cells;
  }, [selectedDateStr, currentMonth]);

  // Navigation handlers
  const handlePrevPeriod = () => {
    if (gridMode === 'week') {
      const parts = selectedDateStr.split('-').map(Number);
      const d = new Date(parts[0], parts[1] - 1, parts[2] - 7);
      setSelectedDateStr(toLocalDateStr(d));
      if (d.getMonth() !== currentMonth.getMonth() || d.getFullYear() !== currentMonth.getFullYear()) {
        setCurrentMonth(new Date(d.getFullYear(), d.getMonth(), 1));
      }
      return;
    }
    setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextPeriod = () => {
    if (gridMode === 'week') {
      const parts = selectedDateStr.split('-').map(Number);
      const d = new Date(parts[0], parts[1] - 1, parts[2] + 7);
      setSelectedDateStr(toLocalDateStr(d));
      if (d.getMonth() !== currentMonth.getMonth() || d.getFullYear() !== currentMonth.getFullYear()) {
        setCurrentMonth(new Date(d.getFullYear(), d.getMonth(), 1));
      }
      return;
    }
    setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleToday = () => {
    const now = new Date();
    setCurrentMonth(now);
    setSelectedDateStr(toLocalDateStr(now));
  };

  const handlePostComment = async (itemId: string) => {
    if (!newCommentText.trim()) return;
    setIsPostingComment(true);
    setCommentError('');
    try {
      const res = await addComment(itemId, newCommentText);
      if (res.success) {
        setNewCommentText('');
      } else {
        setCommentError(res.error || 'Failed to post comment');
      }
    } catch (err: any) {
      setCommentError(err.message || 'Failed to post comment');
    } finally {
      setIsPostingComment(false);
    }
  };

  // Event item selector (opens task drawer)
  const handleEventClick = (evt: CalendarEvent) => {
    if (isPublic) {
      setSelectedPublicEvent(evt);
      return;
    }
    setPreviousTab(activeTab);
    if (evt.source === 'Campaign Communications') {
      setCampaignCalendarTarget({
        campaignId: String(evt.rawItem?.campaignId || ''),
        activityId: String(evt.rawItem?.activityId || ''),
        occurrenceId: String(evt.rawItem?.occurrenceId || '')
      });
    }
    setActiveTab(evt.tab);
    setTimeout(() => {
      // Direct drawer preview if the rawItem represents a Priority Request task
      if (evt.rawItem && evt.rawItem.id && (evt.rawItem.id.startsWith('prod-') || evt.rawItem.id.startsWith('prod-temp-'))) {
        setPreviewProductId(evt.rawItem.id);
      } else if (evt.source === 'Priority Requests') {
        setPreviewProductId(evt.rawItem.id);
      } else if (evt.source === 'Student Projects') {
        openPreviewForFeature(evt.title, evt.rawItem as unknown as Partial<ProductItem>);
      } else if (evt.source === 'AMA Sessions') {
        openPreviewForFeature(evt.title, {
          notes: evt.rawItem.cohort,
          taskLink: evt.rawItem.link,
          status: evt.rawItem.status as any
        });
      } else if (evt.source === 'Student Meetings' || evt.source === getStakeholderTabLabel('meetings')) {
        openPreviewForFeature(evt.title, evt.rawItem as unknown as Partial<ProductItem>);
      } else if (evt.source === 'Admin Calls' || evt.source === 'Admin Meetings' || evt.source === getStakeholderTabLabel('admin')) {
        openPreviewForFeature(evt.title, {
          notes: evt.rawItem.discussion,
          description: evt.rawItem.actions,
          status: evt.rawItem.status as any
        });
      } else if (evt.source === 'Tarun Sir Meetings' || evt.source === getStakeholderTabLabel('tarun-meetings')) {
        openPreviewForFeature(evt.title, evt.rawItem as unknown as Partial<ProductItem>);
      } else if (evt.source === 'Content Pipeline') {
        setPreviewProductId(evt.rawItem.id);
      } else if (evt.source === 'Daily Issues Log' || evt.source === 'Daily Needs') {
        setPreviewProductId(evt.rawItem.id);
      }
    }, 50);
  };

  // Stage-based color palette — makes each milestone type visually distinct
  const STAGE_COLORS: Record<string, { bg: string; label: string; css: string }> = {
    'Specs': { bg: '#6366f1', label: 'Specs', css: 'bg-stage-specs' },
    'UI/UX': { bg: '#ec4899', label: 'UI/UX', css: 'bg-stage-uiux' },
    'Review': { bg: '#14b8a6', label: 'Review', css: 'bg-stage-review' },
    'Dev': { bg: '#3b82f6', label: 'Dev', css: 'bg-stage-dev' },
    'Final Release': { bg: '#8b5cf6', label: 'Release', css: 'bg-stage-release' },
    'Publish Date': { bg: '#8b5cf6', label: 'Release', css: 'bg-stage-release' },
    'AMA Date': { bg: '#f97316', label: 'AMA', css: 'bg-stage-meeting' },
    'Call Date': { bg: '#f97316', label: 'Call', css: 'bg-stage-meeting' },
    'Deadline': { bg: '#8b5cf6', label: 'Release', css: 'bg-stage-release' },
    'Commited': { bg: '#10b981', label: 'Commited', css: 'bg-stage-committed' },
    'Communication Date': { bg: '#0d9488', label: 'Comms', css: 'bg-stage-communication' },
  };

  const getStageColor = (stage: string): string => {
    return STAGE_COLORS[stage]?.bg || '#6b7280';
  };

  const getStageClass = (stage: string): string => {
    return STAGE_COLORS[stage]?.css || 'bg-stage-specs';
  };

  const getStageLabel = (stage: string): string => {
    return STAGE_COLORS[stage]?.label || stage;
  };

  const getEventClass = (evt: CalendarEvent) => {
    if (evt.isCompleted) return 'bg-completed';
    if (isCalendarEventOverdue(evt)) return 'bg-overdue';
    return getStageClass(evt.stage);
  };

  const getEventColor = (evt: CalendarEvent) => {
    if (evt.isCompleted) return '#10b981';
    if (isCalendarEventOverdue(evt)) return '#ef4444';
    return getStageColor(evt.stage);
  };


  const selectedDateEvents = useMemo(() => {
    const evts = eventsByDate[selectedDateStr] || [];
    return [...evts].sort((a, b) => {
      if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;

      const aBlocked = Boolean(getEventBlocker(a));
      const bBlocked = Boolean(getEventBlocker(b));
      if (aBlocked !== bBlocked) return aBlocked ? -1 : 1;

      const aOverdue = isCalendarEventOverdue(a);
      const bOverdue = isCalendarEventOverdue(b);
      if (aOverdue !== bOverdue) return aOverdue ? -1 : 1;

      return a.title.localeCompare(b.title);
    });
  }, [selectedDateStr, eventsByDate]);

  const selectedDateLabel = useMemo(() => {
    const [year, month, day] = selectedDateStr.split('-').map(Number);
    const d = new Date(year, month - 1, day);
    if (isNaN(d.getTime())) return selectedDateStr;
    return d.toLocaleDateString('default', { day: 'numeric', month: 'long', year: 'numeric' });
  }, [selectedDateStr]);

  const shiftSelectedDate = (days: number) => {
    const [year, month, day] = selectedDateStr.split('-').map(Number);
    const nextDate = new Date(year, month - 1, day + days);
    if (isNaN(nextDate.getTime())) return;

    setSelectedDateStr(toLocalDateStr(nextDate));
    if (nextDate.getFullYear() !== currentMonth.getFullYear() || nextDate.getMonth() !== currentMonth.getMonth()) {
      setCurrentMonth(new Date(nextDate.getFullYear(), nextDate.getMonth(), 1));
    }
  };

  // Count overdue unique tasks: not completed, date is before today (reflects active filters)
  const overdueCount = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const overdueTaskIds = new Set<string>();
    filteredEvents.forEach(evt => {
      if (!evt.isCompleted && !evt.isResolved) {
        const evtDate = new Date(evt.dateStr);
        evtDate.setHours(0, 0, 0, 0);
        if (evtDate < today) {
          overdueTaskIds.add(getEventTaskId(evt));
        }
      }
    });
    return overdueTaskIds.size;
  }, [filteredEvents]);

  return (
    <div className="full-canvas-workspace">
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
        <div className={`calendar-dashboard-layout animate-slide-in ${isPublic ? 'public-calendar-layout' : ''}`}>

          {/* Left Undated Tasks Panel (Only for Public View) */}
          {isPublic && (
            <div className="calendar-sidebar-panel" style={{
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              width: '100%',
              background: 'var(--panel-bg)',
              borderRight: '1px solid var(--border-light)',
              borderLeft: 'none',
              borderTop: 'none',
              borderBottom: 'none',
              borderRadius: '0',
              overflow: 'hidden',
              padding: '0'
            }}>
              <div className="calendar-sidebar-header" style={{
                padding: '0.75rem 1.25rem',
                background: 'var(--background-alt)',
                borderBottom: '1px solid var(--border-light)',
                height: '56px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                flexShrink: 0,
                boxSizing: 'border-box'
              }}>
                <h4 className="calendar-sidebar-title" style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '-0.01em' }}>Tasks with No Date</h4>
                <p className="calendar-sidebar-subtitle" style={{ margin: '2px 0 0 0', fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>Visible release-date backlog</p>
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: '1rem' }}>
                {undatedTasks.length === 0 ? (
                  <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                    No undated backlog items.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {undatedTasks.map(task => (
                      <div
                        key={task.id}
                        onClick={() => {
                          const dummyEvent: CalendarEvent = {
                            id: task.id,
                            source: task.source as any,
                            title: task.title,
                            stage: 'Final Release',
                            dateStr: '',
                            poc: task.poc,
                            priority: task.priority,
                            status: task.status,
                            taskLink: task.taskLink,
                            rawItem: task.rawItem || task,
                            tab: '',
                            isCompleted: task.isCompleted
                          };
                          handleEventClick(dummyEvent);
                        }}
                        style={{
                          padding: '10px 12px',
                          borderRadius: '8px',
                          backgroundColor: task.isCompleted ? 'rgba(16, 185, 129, 0.04)' : 'var(--background-alt)',
                          border: task.isCompleted ? '1px solid var(--success, #10b981)' : '1px solid var(--border-light)',
                          cursor: 'pointer',
                          transition: 'transform 0.15s, background-color 0.15s',
                          opacity: task.isCompleted ? 0.75 : 1
                        }}
                        onMouseEnter={e => {
                          e.currentTarget.style.transform = 'translateY(-1px)';
                          e.currentTarget.style.backgroundColor = task.isCompleted ? 'rgba(16, 185, 129, 0.08)' : 'var(--surface-elevated)';
                        }}
                        onMouseLeave={e => {
                          e.currentTarget.style.transform = 'none';
                          e.currentTarget.style.backgroundColor = task.isCompleted ? 'rgba(16, 185, 129, 0.04)' : 'var(--background-alt)';
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.775rem', color: 'var(--text-primary)', lineHeight: 1.3, marginBottom: '4px' }}>
                          {task.title}
                        </div>
                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <span className={`badge badge-${task.status ? task.status.toLowerCase().replace(/\s+/g, '-') : 'default'}`} style={{ fontSize: '0.55rem', padding: '1px 4px' }}>
                            {task.status || 'Active'}
                          </span>
                          {task.priority && (
                            <span className={`badge badge-${task.priority.toLowerCase()}`} style={{ fontSize: '0.55rem', padding: '1px 4px' }}>
                              {task.priority}
                            </span>
                          )}
                          <span style={{ fontSize: '0.55rem', color: 'var(--text-muted)' }}>
                            {task.source}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px' }}>
                          {task.poc && (
                            <div style={{ fontSize: '0.675rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                              POC: {task.poc.split(' ')[0]}
                            </div>
                          )}
                          {task.taskLink && (
                            <button
                              onClick={(e) => handleCopyLink(e, task.id, task.taskLink!)}
                              title={copiedId === task.id ? 'Copied!' : 'Copy ClickUp link'}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                background: copiedId === task.id ? 'rgba(16, 185, 129, 0.12)' : 'transparent',
                                border: `1px solid ${copiedId === task.id ? 'rgba(16, 185, 129, 0.4)' : 'var(--border-light)'}`,
                                borderRadius: '4px',
                                padding: '2px 6px',
                                cursor: 'pointer',
                                fontSize: '0.55rem',
                                fontWeight: 700,
                                color: copiedId === task.id ? '#10b981' : 'var(--text-secondary)',
                                transition: 'all 0.2s',
                                flexShrink: 0,
                                marginLeft: 'auto'
                              }}
                            >
                              {copiedId === task.id
                                ? <><Check size={9} /> Copied</>
                                : <><Copy size={9} /> ClickUp</>}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Left Grid Panel */}
          <div className="calendar-grid-panel" style={isPublic ? {
            borderRadius: '0',
            borderRight: '1px solid var(--border-light)',
            borderLeft: 'none',
            borderTop: 'none',
            borderBottom: 'none',
            padding: '0'
          } : undefined}>
            <div className="calendar-header" style={isPublic ? {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              height: '56px',
              boxSizing: 'border-box'
            } : undefined}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <h3 className="calendar-title" style={{ margin: 0 }}>
                  <Calendar size={18} color="var(--primary)" />
                  {gridMode === 'week' && weekCells.length === 7
                    ? `${weekCells[0].date.toLocaleDateString('default', { day: 'numeric', month: 'short' })} – ${weekCells[6].date.toLocaleDateString('default', { day: 'numeric', month: 'short', year: 'numeric' })}`
                    : currentMonth.toLocaleDateString('default', { month: 'long', year: 'numeric' })}
                  {isLoadingCalendar && (
                    <RefreshCw className="animate-spin" size={14} style={{ marginLeft: '8px', color: 'var(--primary)', display: 'inline-block', verticalAlign: 'middle' }} />
                  )}
                  {overdueCount > 0 && (
                    <span
                      title={`${overdueCount} overdue deadline${overdueCount !== 1 ? 's' : ''} across all sheets`}
                      className="animate-shake-once"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        marginLeft: '8px',
                        backgroundColor: 'rgba(239,68,68,0.12)',
                        border: '1px solid rgba(239,68,68,0.35)',
                        borderRadius: '999px',
                        padding: '2px 9px 2px 6px',
                        fontSize: '0.675rem',
                        fontWeight: 700,
                        color: '#ef4444',
                        letterSpacing: '0.01em',
                        cursor: 'default',
                        verticalAlign: 'middle',
                        animation: 'shake 0.55s ease 0.4s 1 both, pulse 2s cubic-bezier(0.4,0,0.6,1) 1s infinite'
                      }}
                    >
                      <span style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        backgroundColor: '#ef4444',
                        flexShrink: 0,
                        animation: 'pulse 1.5s ease-in-out infinite'
                      }} />
                      {overdueCount} overdue
                    </span>
                  )}
                </h3>
                <div className="search-input-wrapper" style={{ width: '215px', minWidth: '205px', maxWidth: '230px', height: '32px', position: 'relative' }}>
                  <Search size={14} />
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search events, POC..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{ height: '100%', fontSize: '0.75rem' }}
                  />
                  {searchQuery && (
                    <button
                      className="search-clear-btn"
                      onClick={() => setSearchQuery('')}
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
                        color: 'var(--text-muted)',
                        padding: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        outline: 'none'
                      }}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>
              <div className="calendar-nav-buttons" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ display: 'inline-flex', background: 'var(--background-alt)', border: '1px solid var(--border)', borderRadius: '8px', padding: '2px', gap: '2px', marginRight: '4px' }}>
                  <button
                    type="button"
                    onClick={() => setGridMode('month')}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      background: gridMode === 'month' ? 'var(--panel-bg)' : 'transparent',
                      color: gridMode === 'month' ? 'var(--primary)' : 'var(--text-muted)',
                      boxShadow: gridMode === 'month' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
                    }}
                  >
                    Month
                  </button>
                  <button
                    type="button"
                    onClick={() => setGridMode('week')}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      background: gridMode === 'week' ? 'var(--panel-bg)' : 'transparent',
                      color: gridMode === 'week' ? 'var(--primary)' : 'var(--text-muted)',
                      boxShadow: gridMode === 'week' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
                    }}
                  >
                    Week
                  </button>
                </div>
                <button className="calendar-nav-btn" onClick={handlePrevPeriod}>
                  <ChevronLeft size={16} />
                </button>
                <button className="calendar-nav-btn" onClick={handleToday}>
                  Today
                </button>
                <button className="calendar-nav-btn" onClick={handleNextPeriod}>
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            {/* Milestone Task Date Filter Toolbar */}
            <div
              className="calendar-milestones-toolbar"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '7px 1.25rem',
                backgroundColor: 'var(--background-alt)',
                borderBottom: '1px solid var(--border-light)',
                flexShrink: 0,
                flexWrap: 'wrap',
                minHeight: '44px',
                boxSizing: 'border-box'
              }}
            >
              {/* Left side: Section Label & Milestone Category Badges */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    color: 'var(--text-muted)',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    marginRight: '2px',
                    userSelect: 'none'
                  }}
                  title="Select which milestone date tasks are shown on the calendar"
                >
                  <Filter size={13} style={{ color: 'var(--primary)' }} />
                  <span>Task Dates:</span>
                </div>

                {MILESTONE_CATEGORIES.map(cat => {
                  const isSelected = selectedMilestones.includes(cat.key);
                  const count = milestoneCounts[cat.key] || 0;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={(e) => toggleMilestone(cat.key, e)}
                      title={`${cat.label} (${count} tasks this month) • Click to toggle, Alt+click to isolate`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '2px 8px',
                        borderRadius: '999px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        transition: 'all 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
                        border: isSelected
                          ? `1.5px solid ${cat.color}`
                          : '1.5px solid var(--border-light)',
                        backgroundColor: isSelected
                          ? cat.bgLight
                          : 'var(--background)',
                        color: isSelected
                          ? cat.color
                          : 'var(--text-muted)',
                        boxShadow: isSelected
                          ? `0 1px 3px ${cat.color}25`
                          : 'none',
                        opacity: isSelected ? 1 : 0.65,
                        transform: isSelected ? 'none' : 'scale(0.98)',
                        userSelect: 'none'
                      }}
                    >
                      <span
                        style={{
                          width: '7px',
                          height: '7px',
                          borderRadius: '50%',
                          backgroundColor: isSelected ? cat.color : 'var(--text-muted)',
                          boxShadow: isSelected ? `0 0 5px ${cat.color}` : 'none',
                          flexShrink: 0,
                          transition: 'all 0.18s ease'
                        }}
                      />
                      <span>{cat.shortLabel}</span>
                      <span
                        style={{
                          fontSize: '0.63rem',
                          fontWeight: 800,
                          padding: '1px 5px',
                          borderRadius: '8px',
                          backgroundColor: isSelected ? 'rgba(255, 255, 255, 0.25)' : 'var(--border-light)',
                          color: isSelected ? 'currentColor' : 'var(--text-muted)',
                          lineHeight: 1.2
                        }}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right side: Quick Actions & Unique Tasks Count Display */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                <span
                  style={{
                    fontSize: '0.68rem',
                    color: 'var(--text-muted)',
                    fontWeight: 700,
                    marginRight: '2px',
                    whiteSpace: 'nowrap'
                  }}
                  title={`${uniqueFilteredTasksCount} unique tasks scheduled across ${filteredEvents.length} milestone dates`}
                >
                  {uniqueFilteredTasksCount} {uniqueFilteredTasksCount === 1 ? 'task' : 'tasks'}
                </span>

                {selectedMilestones.length < ALL_MILESTONE_KEYS.length ? (
                  <button
                    type="button"
                    onClick={selectAllMilestones}
                    title="Turn on all milestone filters"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 9px',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      color: 'var(--primary)',
                      backgroundColor: 'rgba(99, 102, 241, 0.08)',
                      border: '1px solid var(--primary)',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <CheckCheck size={12} />
                    <span>Show All</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={clearAllMilestones}
                    title="Clear all milestone filters"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 8px',
                      fontSize: '0.68rem',
                      fontWeight: 600,
                      color: 'var(--text-muted)',
                      backgroundColor: 'transparent',
                      border: '1px solid var(--border-light)',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            {/* Notice when all milestone filters are unchecked */}
            {selectedMilestones.length === 0 && (
              <div
                style={{
                  padding: '6px 1.25rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.08)',
                  borderBottom: '1px solid rgba(239, 68, 68, 0.2)',
                  fontSize: '0.72rem',
                  color: 'var(--text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexShrink: 0
                }}
              >
                <span>All milestone date filters are currently OFF. No tasks are shown on the calendar.</span>
                <button
                  type="button"
                  onClick={selectAllMilestones}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--primary)',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: '0.72rem',
                    textDecoration: 'underline',
                    padding: 0
                  }}
                >
                  Turn all ON
                </button>
              </div>
            )}

            {isLoadingCalendar ? (
              <div className="calendar-grid-wrapper" style={{ flex: 1, minHeight: 0 }}>
                <CalendarSkeleton />
              </div>
            ) : gridMode === 'week' ? (
              <div className="calendar-grid-wrapper" style={{ position: 'relative', flex: 1, minWidth: 0, minHeight: 0, height: '100%', width: '100%', display: 'grid', gridTemplateColumns: 'repeat(7, minmax(115px, 1fr))', gridTemplateRows: 'minmax(0, 1fr)', gap: '8px', overflowX: 'auto', overflowY: 'hidden', padding: '6px' }}>
                {weekCells.map(cell => {
                  const dayEvents = eventsByDate[cell.dateStr] || [];
                  const isSelected = cell.dateStr === selectedDateStr;
                  const holidayName = getHolidayName(cell.dateStr);
                  const isOffDay = Array.isArray(workingDays) && workingDays.length > 0 && !workingDays.includes(cell.date.getDay());
                  const dayBg = dragOverDateStr === cell.dateStr
                    ? 'rgba(99, 102, 241, 0.15)'
                    : holidayName
                      ? 'rgba(245, 158, 11, 0.08)'
                      : isOffDay
                        ? 'rgba(148, 163, 184, 0.08)'
                        : 'var(--panel-bg)';

                  return (
                    <div
                      key={cell.dateStr}
                      onClick={() => setSelectedDateStr(cell.dateStr)}
                      onDragOver={(e) => handleDragOver(e, cell.dateStr)}
                      onDragLeave={(e) => handleDragLeave(e, cell.dateStr)}
                      onDrop={(e) => handleDropOnDate(e, cell.dateStr)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        minHeight: 0,
                        borderRadius: '10px',
                        border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                        outline: dragOverDateStr === cell.dateStr ? '2px dashed var(--primary)' : undefined,
                        backgroundColor: dayBg,
                        overflow: 'hidden',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{
                        padding: '8px 10px',
                        borderBottom: '1px solid var(--border)',
                        background: cell.isToday ? 'rgba(123, 97, 255, 0.1)' : 'var(--background-alt)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '3px',
                        flexShrink: 0
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', color: cell.isToday ? 'var(--primary)' : 'var(--text-muted)' }}>
                              {cell.date.toLocaleDateString('default', { weekday: 'short' })}
                            </span>
                            {dayEvents.length > 0 && (
                              <span style={{ fontSize: '0.6rem', fontWeight: 700, padding: '0 5px', borderRadius: '999px', background: 'var(--panel-bg)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                                {dayEvents.length}
                              </span>
                            )}
                          </div>
                          <span style={{
                            fontSize: '0.78rem',
                            fontWeight: 800,
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: cell.isToday ? 'var(--primary)' : 'transparent',
                            color: cell.isToday ? '#ffffff' : 'var(--text-primary)'
                          }}>
                            {cell.date.getDate()}
                          </span>
                        </div>
                        {holidayName && (
                          <span title={holidayName} style={{ fontSize: '0.62rem', fontWeight: 700, color: '#b45309', background: 'rgba(245, 158, 11, 0.16)', padding: '1px 6px', borderRadius: '999px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {holidayName}
                          </span>
                        )}
                        {!holidayName && isOffDay && (
                          <span style={{ fontSize: '0.6rem', fontWeight: 600, color: 'var(--text-muted)' }}>Non-working day</span>
                        )}
                      </div>

                    <div className="no-scrollbar" style={{ flex: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none', padding: '6px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {dayEvents.length === 0 ? (
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center', paddingTop: '1rem', opacity: 0.6 }}>—</div>
                      ) : dayEvents.map(evt => (
                        <div
                          key={evt.id}
                          draggable={!isPublic && evt.source !== 'Campaign Communications'}
                          onDragStart={(e) => handleDragStart(e, evt)}
                          onDragEnd={handleDragEnd}
                          className={`calendar-mini-event-badge ${getEventClass(evt)}`}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'flex-start',
                            gap: '5px',
                            flexShrink: 0,
                            opacity: draggedEvent?.id === evt.id ? 0.45 : 1,
                            cursor: isPublic || evt.source === 'Campaign Communications' ? 'pointer' : 'grab',
                            whiteSpace: 'normal',
                            padding: '8px 9px',
                            borderRadius: '8px',
                            width: '100%',
                            boxSizing: 'border-box',
                            color: '#ffffff',
                            textShadow: '0 1px 2px rgba(0, 0, 0, 0.26)',
                            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
                          }}
                          title={getEventBlocker(evt)
                            ? `Blocker: ${getEventBlocker(evt)} · [${getStageLabel(evt.stage)}] ${evt.title}${evt.isCompleted ? ' ✓' : ''}`
                            : `[${getStageLabel(evt.stage)}] ${evt.title}${evt.isCompleted ? ' ✓' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEventClick(evt);
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '4px' }}>
                            <span style={{
                              fontSize: '0.58rem',
                              fontWeight: 800,
                              textTransform: 'uppercase',
                              letterSpacing: '0.04em',
                              background: 'rgba(0, 0, 0, 0.22)',
                              color: '#ffffff',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              textShadow: 'none'
                            }}>
                              {getStageLabel(evt.stage)}
                            </span>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              {getEventBlocker(evt) && <AlertTriangle size={11} aria-hidden="true" />}
                              {evt.isCompleted && <Check size={11} strokeWidth={3} aria-hidden="true" />}
                            </div>
                          </div>
                          <div style={{
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            lineHeight: 1.35,
                            width: '100%',
                            color: '#ffffff',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            overflowWrap: 'anywhere'
                          }}>
                            {evt.title}
                          </div>
                          {(() => {
                            const cuAssignee = String(evt.rawItem?.clickupAssignee || '').trim();
                            const displayAssignee = cuAssignee || evt.poc;
                            if (!displayAssignee) return null;
                            return (
                              <div
                                title={cuAssignee ? `ClickUp Assignee: ${cuAssignee}` : `POC: ${evt.poc}`}
                                style={{
                                  fontSize: '0.65rem',
                                  fontWeight: 600,
                                  color: 'rgba(255, 255, 255, 0.94)',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  width: '100%'
                                }}
                              >
                                {displayAssignee}
                              </div>
                            );
                          })()}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="calendar-grid-wrapper" style={{ position: 'relative', flex: 1, minWidth: 0, width: '100%' }}>
              <table className="grid-table calendar-grid-table" style={{ width: '100%', height: '100%', tableLayout: 'fixed', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                      <th key={day} style={{ textAlign: 'center', width: '14.28%', padding: '6px', fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                  <tbody>
                    {weeks.map((week, weekIdx) => (
                      <tr key={weekIdx} style={{ height: '16.66%' }}>
                        {week.map(cell => {
                          const dayEvents = eventsByDate[cell.dateStr] || [];
                          const isSelected = cell.dateStr === selectedDateStr;
                          const holidayName = getHolidayName(cell.dateStr);
                          const isOffDay = Array.isArray(workingDays) && workingDays.length > 0 && !workingDays.includes(cell.date.getDay());
                          const cellBg = dragOverDateStr === cell.dateStr
                            ? 'rgba(99, 102, 241, 0.15)'
                            : holidayName
                              ? 'rgba(245, 158, 11, 0.08)'
                              : isOffDay
                                ? 'rgba(148, 163, 184, 0.08)'
                                : undefined;
                          return (
                            <td
                              key={cell.dateStr}
                              className={`calendar-day-cell ${cell.isCurrentMonth ? '' : 'other-month'} ${cell.isToday ? 'is-today' : ''} ${isSelected ? 'selected-day' : ''}`}
                              onClick={() => setSelectedDateStr(cell.dateStr)}
                              onDragOver={(e) => handleDragOver(e, cell.dateStr)}
                              onDragLeave={(e) => handleDragLeave(e, cell.dateStr)}
                              onDrop={(e) => handleDropOnDate(e, cell.dateStr)}
                              style={{
                                width: '14.28%',
                                verticalAlign: 'top',
                                padding: '6px',
                                cursor: 'pointer',
                                backgroundColor: cellBg,
                                outline: dragOverDateStr === cell.dateStr ? '2px dashed var(--primary)' : undefined,
                                transition: 'background-color 0.15s ease, outline 0.15s ease'
                              }}
                            >
                              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '4px' }}>
                                <div className="calendar-day-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                                  <span className="calendar-day-number-badge">
                                    {cell.date.getDate()}
                                  </span>
                                  {holidayName && (
                                    <span title={holidayName} style={{ fontSize: '0.58rem', fontWeight: 700, color: '#b45309', background: 'rgba(245, 158, 11, 0.16)', padding: '1px 5px', borderRadius: '999px', maxWidth: '85px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {holidayName}
                                    </span>
                                  )}
                                </div>

                                <div className="calendar-day-events-container">
                                  {dayEvents.slice(0, 3).map(evt => (
                                    <div
                                      key={evt.id}
                                      draggable={!isPublic && evt.source !== 'Campaign Communications'}
                                      onDragStart={(e) => handleDragStart(e, evt)}
                                      onDragEnd={handleDragEnd}
                                      className={`calendar-mini-event-badge ${getEventClass(evt)}`}
                                      style={{
                                        opacity: draggedEvent?.id === evt.id ? 0.4 : evt.isCompleted ? 0.6 : 1,
                                        cursor: isPublic || evt.source === 'Campaign Communications' ? 'pointer' : 'grab'
                                      }}
                                      title={getEventBlocker(evt)
                                        ? `Blocker: ${getEventBlocker(evt)} · [${getStageLabel(evt.stage)}] ${evt.title}${evt.isCompleted ? ' ✓' : ''}`
                                        : `[${getStageLabel(evt.stage)}] ${evt.title}${evt.isCompleted ? ' ✓' : ''}${isPublic || evt.source === 'Campaign Communications' ? '' : ' (Drag to reschedule)'}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleEventClick(evt);
                                      }}
                                    >
                                      <span style={{
                                        display: 'inline-block',
                                        fontSize: '0.5rem',
                                        fontWeight: 800,
                                        letterSpacing: '0.02em',
                                        opacity: 0.85,
                                        marginRight: '3px',
                                        textTransform: 'uppercase'
                                      }}>
                                        {getStageLabel(evt.stage)}
                                      </span>
                                      {getEventBlocker(evt) && (
                                        <span
                                          className="calendar-blocker-warning"
                                          role="img"
                                          aria-label={`Blocker: ${getEventBlocker(evt)}`}
                                          title={`Blocker: ${getEventBlocker(evt)}`}
                                        >
                                          <AlertTriangle size={10} aria-hidden="true" />
                                        </span>
                                      )}
                                      <span className="calendar-mini-event-title">{evt.title}</span>
                                    </div>
                                  ))}
                                  {dayEvents.length > 3 && (
                                    <div className="calendar-more-indicator">
                                      +{dayEvents.length - 3} more
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right Sidebar Panel */}
          <div className="calendar-sidebar-panel calendar-agenda-panel">
            <div className="calendar-sidebar-header calendar-agenda-header">
              <div className="calendar-agenda-heading-row">
                <div>
                  <h4 className="calendar-sidebar-title">Selected Date</h4>
                  <p className="calendar-sidebar-subtitle">{selectedDateLabel}</p>
                </div>
                <div className="calendar-agenda-date-nav" aria-label="Selected date navigation">
                  <button type="button" onClick={() => shiftSelectedDate(-1)} aria-label="Previous date" title="Previous date">
                    <ChevronLeft size={14} />
                  </button>
                  <button type="button" onClick={() => shiftSelectedDate(1)} aria-label="Next date" title="Next date">
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>

            </div>

            <div
              key={selectedDateStr}
              className="calendar-sidebar-content-enter calendar-agenda-content"
            >
              {selectedDateEvents.length === 0 ? (
                <div className="calendar-sidebar-empty-state">
                  <div className="calendar-sidebar-empty-icon">
                    <Clock size={20} />
                  </div>
                  <p style={{ margin: 0, fontSize: '0.7rem', fontWeight: 500 }}>Nothing scheduled</p>
                  <span style={{ fontSize: '0.675rem', color: 'var(--text-muted)' }}>
                    There are no milestones or calls planned for this date.
                  </span>
                  <button type="button" className="calendar-agenda-clear-btn" onClick={handleToday}>Go to today</button>
                </div>
              ) : (
                <div className="calendar-agenda-list">
                  {selectedDateEvents.map(evt => {
                    const blocker = getEventBlocker(evt);
                    const isOverdue = isCalendarEventOverdue(evt);
                    const taskLink = evt.taskLink || evt.rawItem?.taskLink || '';

                    return (
                      <article
                        key={evt.id}
                        className={`calendar-agenda-card ${blocker ? 'is-blocked' : ''} ${isOverdue ? 'is-overdue' : ''} ${evt.isCompleted ? 'is-completed' : ''}`}
                        draggable={!isPublic && evt.source !== 'Campaign Communications'}
                        tabIndex={0}
                        aria-label={`${evt.title}, ${getStageLabel(evt.stage)}${blocker ? `, blocked: ${blocker}` : ''}`}
                        onDragStart={(e) => handleDragStart(e, evt)}
                        onDragEnd={handleDragEnd}
                        onClick={() => handleEventClick(evt)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleEventClick(evt);
                          }
                        }}
                        style={{
                          borderLeftColor: blocker ? '#f97316' : evt.isCompleted ? 'var(--success, #10b981)' : getEventColor(evt),
                          opacity: draggedEvent?.id === evt.id ? 0.45 : 1,
                          cursor: isPublic || evt.source === 'Campaign Communications' ? 'pointer' : 'grab'
                        }}
                      >
                        <div className="calendar-agenda-card-topline">
                          <span
                            className="calendar-agenda-stage"
                            style={{ backgroundColor: evt.isCompleted ? 'var(--success, #10b981)' : getEventColor(evt) }}
                          >
                            {getStageLabel(evt.stage)}
                          </span>
                          <div className="calendar-agenda-state-badges">
                            {blocker && <span className="blocked"><AlertTriangle size={10} /> Blocked</span>}
                            {isOverdue && <span className="overdue"><Clock size={10} /> Overdue</span>}
                            {evt.isCompleted && <span className="completed"><Check size={10} /> Completed</span>}
                          </div>
                        </div>

                        <h5 className="calendar-agenda-task-title">{evt.title}</h5>

                        {blocker && (
                          <div className="calendar-agenda-blocker" title={blocker}>
                            <AlertTriangle size={13} aria-hidden="true" />
                            <span><strong>Blocker:</strong> {blocker}</span>
                          </div>
                        )}

                        <div className="calendar-agenda-meta">
                          <span>{evt.status || 'Active'}</span>
                          {evt.priority && <span className={`priority ${evt.priority.toLowerCase()}`}>{evt.priority}</span>}
                          <span>{getDisplaySource(evt.source)}</span>
                        </div>

                        <div className="calendar-agenda-card-footer">
                          {(() => {
                            const displayAssignee = String(evt.rawItem?.clickupAssignee || '').trim() || evt.poc;
                            return (
                              <div className="calendar-agenda-poc" title={displayAssignee || 'Unassigned'}>
                                <span className="calendar-agenda-avatar">{getPocInitials(displayAssignee || '')}</span>
                                <span>{displayAssignee || 'Unassigned'}</span>
                              </div>
                            );
                          })()}

                          {taskLink && (evt.source === 'Campaign Communications' ? (
                            <a
                              className="calendar-agenda-clickup"
                              href={taskLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              title="Open supporting link"
                            >
                              <ExternalLink size={11} /> Supporting link
                            </a>
                          ) : (
                            <button
                              type="button"
                              className={`calendar-agenda-clickup ${copiedId === evt.id ? 'copied' : ''}`}
                              onClick={(e) => handleCopyLink(e, evt.id, taskLink)}
                              title={copiedId === evt.id ? 'Copied!' : 'Copy ClickUp link'}
                            >
                              {copiedId === evt.id ? <><Check size={11} /> Copied</> : <><Copy size={11} /> ClickUp</>}
                            </button>
                          ))}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {selectedPublicEvent && (() => {
          const details = getEventDetails(selectedPublicEvent);
          const baseId = selectedPublicEvent.rawItem?.id || selectedPublicEvent.id.split('-')[0];
          const taskComments = comments.filter((c: any) => c.itemId === baseId);

          return (
            <div style={{
              position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.6)', backdropFilter: 'blur(4px)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999,
              fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Outfit', sans-serif"
            }}>
              <div style={{
                background: 'var(--panel-bg)', border: '1px solid var(--border)',
                borderRadius: '16px', padding: '2rem', width: '780px', maxWidth: '95%',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 10px 10px -5px rgba(0, 0, 0, 0.2)',
                position: 'relative', display: 'flex', flexDirection: 'column', gap: '1.25rem'
              }}>
                <button
                  onClick={() => {
                    setSelectedPublicEvent(null);
                    setCommentError('');
                    setNewCommentText('');
                  }}
                  style={{
                    position: 'absolute', top: '16px', right: '16px', background: 'none',
                    border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '1.25rem', lineHeight: 1,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4px', borderRadius: '50%'
                  }}
                  title="Close"
                >
                  <X size={18} />
                </button>

                <div>
                  <span style={{
                    fontSize: '0.65rem', fontWeight: 850, textTransform: 'uppercase',
                    letterSpacing: '0.05em', color: 'var(--primary)', background: 'var(--primary-glow)',
                    padding: '3px 8px', borderRadius: '6px', display: 'inline-block', marginBottom: '0.5rem'
                  }}>
                    {selectedPublicEvent.source}
                  </span>
                  <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                    {details.name}
                  </h3>
                </div>

                {/* Two-Column Grid */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1.2fr 1fr',
                  gap: '1.75rem',
                  borderTop: '1px solid var(--border-light)',
                  paddingTop: '1.25rem'
                }}>
                  {/* Left Column: Details */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <div>
                      <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                        Description / Notes
                      </h4>
                      {details.description ? (
                        <div
                          style={{
                            margin: 0, fontSize: '0.85rem', color: 'var(--text-primary)',
                            lineHeight: 1.5, background: 'var(--background-alt)', padding: '0.75rem 1rem',
                            borderRadius: '8px', border: '1px solid var(--border-light)',
                            maxHeight: '130px', overflowY: 'auto'
                          }}
                          dangerouslySetInnerHTML={{ __html: ensureHtmlDescription(details.description) }}
                        />
                      ) : (
                        <div style={{
                          margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)',
                          fontStyle: 'italic', background: 'var(--background-alt)', padding: '0.75rem 1rem',
                          borderRadius: '8px', border: '1px solid var(--border-light)'
                        }}>
                          No description provided.
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      <div>
                        <h4 style={{ margin: '0 0 0.4rem 0', fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                          Release Date
                        </h4>
                        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                          {details.releaseDate}
                        </span>
                      </div>

                      <div>
                        <h4 style={{ margin: '0 0 0.4rem 0', fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                          POC Owner
                        </h4>
                        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                          {details.pocOwner}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', borderTop: '1px solid var(--border-light)', paddingTop: '1rem' }}>
                      <div>
                        <h4 style={{ margin: '0 0 0.4rem 0', fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                          Status (POC)
                        </h4>
                        <span className={`badge badge-${details.manualStatus ? details.manualStatus.toLowerCase().replace(/\s+/g, '-') : 'default'}`} style={{
                          padding: '4px 10px', fontSize: '0.725rem', fontWeight: 700
                        }}>
                          {details.manualStatus || 'Active'}
                        </span>
                      </div>

                      <div>
                        <h4 style={{ margin: '0 0 0.4rem 0', fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                          ClickUp Status
                        </h4>
                        {details.clickupStatus ? (
                          <span style={{
                            ...getClickupBadgeStyle(details.clickupStatus),
                            padding: '4px 10px', fontSize: '0.725rem', fontWeight: 750, textTransform: 'uppercase', borderRadius: '4px'
                          }}>
                            {details.clickupStatus}
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.825rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                            No ClickUp task linked
                          </span>
                        )}
                      </div>
                    </div>

                    {details.link && (
                      <div style={{ display: 'flex', justifyContent: 'flex-start', borderTop: '1px solid var(--border-light)', paddingTop: '1rem' }}>
                        <a
                          href={details.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-primary"
                          style={{
                            padding: '8px 16px', fontSize: '0.825rem', fontWeight: 600, borderRadius: '8px',
                            display: 'inline-flex', alignItems: 'center', gap: '0.5rem', textDecoration: 'none'
                          }}
                        >
                          Open ClickUp Task
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Comments/Discussion */}
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    height: '360px',
                    borderLeft: '1px solid var(--border-light)',
                    paddingLeft: '1.75rem',
                    boxSizing: 'border-box'
                  }}>
                    <h4 style={{ margin: '0 0 0.75rem 0', fontSize: '0.875rem', fontWeight: 800, color: 'var(--text-secondary)' }}>
                      Discussion ({taskComments.length})
                    </h4>

                    {/* Comments list */}
                    <div style={{
                      flex: 1,
                      overflowY: 'auto',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.75rem',
                      marginBottom: '0.75rem',
                      paddingRight: '6px'
                    }}>
                      {taskComments.length === 0 ? (
                        <div style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          height: '100%',
                          color: 'var(--text-muted)',
                          fontSize: '0.75rem',
                          textAlign: 'center',
                          padding: '1.5rem',
                          background: 'var(--background-alt)',
                          borderRadius: '8px',
                          border: '1px dashed var(--border-light)',
                          boxSizing: 'border-box'
                        }}>
                          No comments yet.<br />Be the first to share your thoughts!
                        </div>
                      ) : (
                        taskComments.map((comment: any) => (
                          <div
                            key={comment.id}
                            style={{
                              background: 'var(--background-alt)',
                              padding: '8px 12px',
                              borderRadius: '8px',
                              border: '1px solid var(--border-light)',
                              fontSize: '0.8rem',
                              lineHeight: 1.4
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '0.725rem' }}>
                              <span style={{ fontWeight: 800, color: 'var(--primary)' }}>
                                {comment.authorName}
                              </span>
                              <span style={{ color: 'var(--text-muted)' }}>
                                {formatCommentDate(comment.createdAt || new Date().toISOString())}
                              </span>
                            </div>
                            <div style={{ color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>
                              {comment.content}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Add Comment input */}
                    {currentUser ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <textarea
                          placeholder="Write a comment..."
                          value={newCommentText}
                          onChange={(e) => setNewCommentText(e.target.value)}
                          rows={2}
                          style={{
                            width: '100%',
                            padding: '8px 10px',
                            fontSize: '0.8rem',
                            borderRadius: '8px',
                            background: 'var(--background-alt)',
                            border: '1px solid var(--border)',
                            color: 'var(--text-primary)',
                            resize: 'none',
                            fontFamily: 'inherit',
                            boxSizing: 'border-box'
                          }}
                        />
                        {commentError && (
                          <span style={{ fontSize: '0.7rem', color: 'var(--danger, #ef4444)' }}>
                            {commentError}
                          </span>
                        )}
                        <button
                          onClick={() => handlePostComment(baseId)}
                          disabled={isPostingComment || !newCommentText.trim()}
                          className="btn btn-primary"
                          style={{
                            alignSelf: 'flex-end',
                            padding: '6px 12px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            borderRadius: '6px',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          {isPostingComment ? 'Posting...' : 'Post Comment'}
                        </button>
                      </div>
                    ) : (
                      <div style={{
                        padding: '10px 12px',
                        background: 'var(--primary-glow)',
                        borderRadius: '8px',
                        fontSize: '0.75rem',
                        color: 'var(--text-secondary)',
                        textAlign: 'center',
                        lineHeight: 1.4
                      }}>
                        Sign in to leave a comment.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {rescheduleToast && (
        <div style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          zIndex: 9999,
          backgroundColor: rescheduleToast.type === 'success' ? '#10b981' : '#ef4444',
          color: '#ffffff',
          padding: '10px 16px',
          borderRadius: '8px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
          fontWeight: 600,
          fontSize: '0.825rem',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          animation: 'slideInUp 0.2s ease-out'
        }}>
          <span>{rescheduleToast.message}</span>
        </div>
      )}
    </div>
  );
};
