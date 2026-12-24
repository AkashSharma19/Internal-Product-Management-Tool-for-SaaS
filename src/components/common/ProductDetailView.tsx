import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useDashboard } from '../../context/DashboardContext';
import { toDisplayTaskId } from '../../constants/tabs';
import { RichTextEditor } from '../RichTextEditor';
import {
  Trash2,
  ExternalLink,
  X,
  Check,
  ArrowLeft,
  AlertCircle,
  AlertTriangle,
  Palette,
  Eye,
  Code,
  Sparkles,
  Calendar,
  User,
  Flag,
  CheckSquare,
  Star,
  Link,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Plus,
  Layers,
  Copy,
  History,
  Mail,
  FileText,
  Tag,
  Presentation,
  Search
} from 'lucide-react';
import type {
  ProductItem,
  SupportDocItem,
  BlockerItem
} from '../../types';
import {
  getSupportDocs,
  getInitials,
  getAssigneeColor,
  formatClickupAssignee,
  extractClickupTaskId,
  formatDateToShortPattern,
  getDateDiffDays,
  getWorkingDaysDiffCount,
  getWorkingHoursBetween,
  isCompletedStatus,
  isDateOverdue
} from './tableUtils';
import type { HighlightedDate } from './TableShared';
import {
  CustomDatePicker,
  FieldHistoryModal,
  CreateClickupTaskModal,
  AttendeeFeedbackDetails,
  StatusDropdown
} from './TableShared';

export interface ProductDetailViewProps {
  item: ProductItem;
  onBack: () => void;
  onUpdate: (id: string, updated: Partial<ProductItem>) => void;
}

const linkifyText = (text: string) => {
  return String(text || '')
    .split(/(https?:\/\/[^\s<>()]+(?:\([^\s<>()]*\)[^\s<>()]*)*)/gi)
    .map((part, idx) => {
      if (!/^https?:\/\//i.test(part)) return <React.Fragment key={idx}>{part}</React.Fragment>;
      let cleanUrl = part;
      let trailing = '';
      const match = part.match(/[.,;:?!]+$/);
      if (match) {
        cleanUrl = part.slice(0, -match[0].length);
        trailing = match[0];
      }
      return (
        <React.Fragment key={idx}>
          <a
            href={cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--primary)', textDecoration: 'underline', wordBreak: 'break-all' }}
          >
            {cleanUrl}
          </a>
          {trailing}
        </React.Fragment>
      );
    });
};

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({ item, onBack, onUpdate }) => {
  const { studentProjects, speakers: configSpeakers, productGroups, categories: configCategories, statuses: configStatuses, clickupApiKey, syncClickupTask, activeTab, canUserEdit, canUserDelete, currentUser, productItems, contentItems, dailyIssues, studentMeetings, setActiveSubtasksTaskLink, setPreviewProductId, deleteProductItem, deleteDailyIssue, deleteStudentProject, deleteContentItem, deleteStudentMeeting, updateDailyIssue, comments, addComment, deleteComment, confirm, workingDays, holidays, workingHoursPerDay, teamClickupMembers, clickupMemberRoles, getStakeholderTabLabel } = useDashboard();
  const isDailyNeed = activeTab === 'issues' || dailyIssues.some(d => d.id === item.id);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [copiedClickup, setCopiedClickup] = useState(false);
  const [historyField, setHistoryField] = useState<{ name: string; label: string } | null>(null);
  const [isCreateTaskModalOpen, setIsCreateTaskModalOpen] = useState(false);
  const [activeDiscussionTab, setActiveDiscussionTab] = useState<'local' | 'clickup'>('local');
  const blockerInputRef = useRef<HTMLInputElement>(null);
  const [clickupComments, setClickupComments] = useState<any[]>([]);
  const [pastClickupAssignees, setPastClickupAssignees] = useState<string[]>([]);
  const [dismissedSuggestions, setDismissedSuggestions] = useState<Record<string, boolean>>({});
  const [descriptionDraft, setDescriptionDraft] = useState<string>(item.description || '');
  const [descSaveStatus, setDescSaveStatus] = useState<'idle' | 'pending' | 'saved'>('idle');
  const descSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingDescRef = useRef<{ id: string; value: string } | null>(null);
  const handleFieldUpdateRef = useRef<(field: any, val: any) => void>(() => {});

  useEffect(() => {
    // Flush any pending description save when switching items
    if (descSaveTimerRef.current) {
      clearTimeout(descSaveTimerRef.current);
      descSaveTimerRef.current = null;
      if (pendingDescRef.current && pendingDescRef.current.id !== item.id) {
        handleFieldUpdateRef.current('description', pendingDescRef.current.value);
      }
      pendingDescRef.current = null;
    }
    setDescriptionDraft(item.description || '');
    setDescSaveStatus('idle');
    setDismissedSuggestions({});
  }, [item.id]);

  useEffect(() => {
    let cancelled = false;
    setPastClickupAssignees([]);
    if (!item.id) return;
    const loadAssigneeHistory = async () => {
      try {
        const savedUserId = localStorage.getItem('logged-in-user-id') || '';
        const res = await fetch(`/api/data?action=get-change-history&itemId=${encodeURIComponent(item.id)}`, {
          headers: savedUserId ? { 'x-user-id': savedUserId } : {}
        });
        if (!res.ok) return;
        const json = await res.json();
        if (cancelled || !json.success || !Array.isArray(json.data)) return;
        const names: string[] = [];
        const seen = new Set<string>();
        json.data
          .filter((l: any) => l.fieldName === 'clickupAssignee')
          .forEach((l: any) => {
            [l.newValue, l.oldValue].forEach((val: any) => {
              String(val || '')
                .split(',')
                .map(s => s.trim())
                .filter(Boolean)
                .forEach(name => {
                  const key = name.toLowerCase();
                  if (!seen.has(key)) {
                    seen.add(key);
                    names.push(name);
                  }
                });
            });
          });
        if (!cancelled) setPastClickupAssignees(names);
      } catch {
        // ignore history fetch errors
      }
    };
    loadAssigneeHistory();
    return () => { cancelled = true; };
  }, [item.id, item.clickupAssignee]);

  useEffect(() => {
    if (!descSaveTimerRef.current && !pendingDescRef.current) {
      setDescriptionDraft(item.description || '');
    }
  }, [item.description]);

  useEffect(() => {
    return () => {
      if (descSaveTimerRef.current) {
        clearTimeout(descSaveTimerRef.current);
        descSaveTimerRef.current = null;
        if (pendingDescRef.current) {
          handleFieldUpdateRef.current('description', pendingDescRef.current.value);
          pendingDescRef.current = null;
        }
      }
    };
  }, []);

  const [openMilestonePocKey, setOpenMilestonePocKey] = useState<string | null>(null);
  const [milestonePocSearch, setMilestonePocSearch] = useState('');
  const milestonePocRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMilestonePocKey) return;
    const handleOutside = (e: MouseEvent) => {
      if (milestonePocRef.current && !milestonePocRef.current.contains(e.target as Node)) {
        setOpenMilestonePocKey(null);
        setMilestonePocSearch('');
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMilestonePocKey(null);
        setMilestonePocSearch('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openMilestonePocKey]);
  const [clickupMembers, setClickupMembers] = useState<Array<{ name: string; email: string }>>(() => {
    try {
      const cached = sessionStorage.getItem('clickup-members-v2-cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    if (!clickupApiKey || clickupMembers.length > 0) return;
    let cancelled = false;
    const loadClickupMembers = async () => {
      try {
        const savedUserId = localStorage.getItem('logged-in-user-id') || '';
        const res = await fetch('/api/data?action=clickup-teams', {
          headers: savedUserId ? { 'x-user-id': savedUserId } : {}
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && json.success && Array.isArray(json.teams)) {
          const map = new Map<string, { name: string; email: string }>();
          json.teams.forEach((team: any) => {
            if (Array.isArray(team.members)) {
              team.members.forEach((m: any) => {
                const name = String(m?.user?.username || m?.user?.email || '').trim();
                const email = String(m?.user?.email || '').trim();
                if (name && !map.has(name.toLowerCase())) {
                  map.set(name.toLowerCase(), { name, email });
                }
              });
            }
          });
          const sorted = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
          setClickupMembers(sorted);
          try {
            sessionStorage.setItem('clickup-members-v2-cache', JSON.stringify(sorted));
          } catch {}
        }
      } catch {
        // ignore ClickUp team fetch errors
      }
    };
    loadClickupMembers();
    return () => { cancelled = true; };
  }, [clickupApiKey, clickupMembers.length]);
  const [loadingCuComments, setLoadingCuComments] = useState(false);
  const [cuCommentError, setCuCommentError] = useState<string | null>(null); const fetchClickupComments = async () => {
    const taskId = extractClickupTaskId(item.taskLink);
    if (!taskId) return;
    setLoadingCuComments(true);
    setCuCommentError(null);
    try {
      const savedUserId = localStorage.getItem('logged-in-user-id') || '';
      const response = await fetch(`/api/data?action=clickup-comments&taskId=${encodeURIComponent(taskId)}`, {
        headers: { 'x-user-id': savedUserId }
      });
      const resData = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(resData?.error || 'Failed to fetch comments from ClickUp');
      }
      if (resData?.success) {
        setClickupComments(resData.comments || []);
      } else {
        setCuCommentError(resData?.error || 'Failed to fetch ClickUp comments');
      }
    } catch (err: any) {
      setCuCommentError(err.message || 'Error fetching comments');
    } finally {
      setLoadingCuComments(false);
    }
  };

  useEffect(() => {
    if (activeDiscussionTab === 'clickup' && item.taskLink) {
      fetchClickupComments();
    }
  }, [activeDiscussionTab, item.taskLink]);

  const handleCopyClickupLink = async () => {
    if (!item.taskLink) return;
    try {
      await navigator.clipboard.writeText(item.taskLink);
      setCopiedClickup(true);
      setTimeout(() => setCopiedClickup(false), 2000);
    } catch (err) {
      console.error('Failed to copy clickup link', err);
    }
  };
  const [isEditingCreatedAt, setIsEditingCreatedAt] = useState(false);
  const [isEditingSpecsDate, setIsEditingSpecsDate] = useState(false);
  const [isEditingUiuxDate, setIsEditingUiuxDate] = useState(false);
  const [isEditingReviewDate, setIsEditingReviewDate] = useState(false);
  const [isEditingDevDate, setIsEditingDevDate] = useState(false);
  const [isEditingReleaseDate, setIsEditingReleaseDate] = useState(false);
  const [isEditingCommittedDate, setIsEditingCommittedDate] = useState(false);

  const [newCommentText, setNewCommentText] = useState('');
  const commentTextareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = commentTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [newCommentText]);
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [postAsBlocker, setPostAsBlocker] = useState(false);
  const [newBlockerText, setNewBlockerText] = useState('');

  const [newDocName, setNewDocName] = useState('');
  const [newDocLink, setNewDocLink] = useState('');
  const [copiedDocId, setCopiedDocId] = useState<string | null>(null);

  const [isChatCollapsed, setIsChatCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('task_drawer_chat_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleChatCollapse = () => {
    setIsChatCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('task_drawer_chat_collapsed', String(next));
      } catch { }
      return next;
    });
  };

  const handleAddDocToProduct = () => {
    const trimmedLink = newDocLink.trim();
    if (!trimmedLink) return;
    const trimmedName = newDocName.trim() || 'Document';
    const currentDocs = getSupportDocs(item);
    const newDocItem: SupportDocItem = {
      id: `doc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      name: trimmedName,
      link: trimmedLink
    };
    const updatedDocs = [...currentDocs, newDocItem];
    onUpdate(item.id, {
      supportDocs: updatedDocs,
      supportDocLink: updatedDocs[0]?.link || ''
    });
    setNewDocName('');
    setNewDocLink('');
  };

  const handleDeleteDocFromProduct = (docId: string) => {
    const currentDocs = getSupportDocs(item);
    const updatedDocs = currentDocs.filter(d => d.id !== docId);
    onUpdate(item.id, {
      supportDocs: updatedDocs,
      supportDocLink: updatedDocs[0]?.link || ''
    });
  };

  // Initialize blockers from item.blockers or legacy item.blocker string
  const getInitialBlockers = useCallback((): BlockerItem[] => {
    if (Array.isArray(item.blockers)) {
      return item.blockers;
    }
    if (item.blocker && typeof item.blocker === 'string' && item.blocker.trim()) {
      const parts = item.blocker.split(';').map(p => p.trim()).filter(Boolean);
      return parts.map((text, idx) => ({
        id: `blk-legacy-${idx}`,
        text,
        resolved: false,
        createdAt: item.createdAt || new Date().toISOString(),
        createdBy: item.poc || 'Initial'
      }));
    }
    return [];
  }, [item.blockers, item.blocker, item.createdAt, item.poc]);

  const [blockersList, setBlockersList] = useState<BlockerItem[]>(getInitialBlockers);

  useEffect(() => {
    setBlockersList(getInitialBlockers());
  }, [item.id, item.blockers, item.blocker, getInitialBlockers]);

  const activeBlockers = useMemo(() => {
    return blockersList.filter(b => !b.resolved);
  }, [blockersList]);

  const saveBlockers = (updatedBlockers: BlockerItem[]) => {
    setBlockersList(updatedBlockers);
    const active = updatedBlockers.filter(b => !b.resolved);
    const blockerString = active.map(b => b.text.trim()).join('; ');
    if (canUserEdit) {
      onUpdate(item.id, { blockers: updatedBlockers, blocker: blockerString } as any);
    }
  };

  const handleAddBlocker = (text?: string) => {
    const textToAdd = (text !== undefined ? text : newBlockerText).trim();
    if (!textToAdd) return;
    const newB: BlockerItem = {
      id: `blk-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      text: textToAdd,
      resolved: false,
      createdAt: new Date().toISOString(),
      createdBy: currentUser?.name || 'User'
    };
    const next = [...blockersList, newB];
    saveBlockers(next);
    if (text === undefined) {
      setNewBlockerText('');
    }
  };

  const handleToggleResolveBlocker = (blockerId: string) => {
    const next = blockersList.map(b => {
      if (b.id === blockerId) {
        const nextResolved = !b.resolved;
        return {
          ...b,
          resolved: nextResolved,
          resolvedAt: nextResolved ? new Date().toISOString() : undefined,
          resolvedBy: nextResolved ? (currentUser?.name || 'User') : undefined
        };
      }
      return b;
    });
    saveBlockers(next);
  };

  const handleDeleteBlocker = (blockerId: string) => {
    const next = blockersList.filter(b => b.id !== blockerId);
    saveBlockers(next);
  };

  const handlePostComment = async () => {
    if (!newCommentText.trim()) return;
    setIsPostingComment(true);
    setCommentError('');
    try {
      const commentContent = newCommentText;
      const res = await addComment(item.id, commentContent, postAsBlocker);
      if (res.success) {
        if (postAsBlocker) {
          handleAddBlocker(commentContent);
          setPostAsBlocker(false);
        }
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



  const [isLinkingSearchOpen, setIsLinkingSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchedTasks, setSearchedTasks] = useState<(ProductItem & { sourceType?: 'products' | 'dailyIssues' })[]>([]);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searchPage, setSearchPage] = useState(1);
  const [isSearchingLink, setIsSearchingLink] = useState(false);
  const SEARCH_PAGE_SIZE = 5;

  // DB-backed search with debounce + pagination for the "Link to Task" widget
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchedTasks([]);
      setSearchTotal(0);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearchingLink(true);
      try {
        const headers: Record<string, string> = {};
        const savedUserId = localStorage.getItem('logged-in-user-id');
        if (savedUserId) headers['x-user-id'] = savedUserId;
        // Product tasks can link to Requested Features/Bugs too, but not the reverse.
        const isCoachLms = item.externalSource === 'coachlms' || (typeof item.id === 'string' && item.id.startsWith('productship:')) || !!item.coachlmsStatus;
        const includeDailyIssues = !isDailyNeed && !isCoachLms;
        const res = await fetch(
          `/api/data?action=suggest-similar&query=${encodeURIComponent(q)}&excludeId=${item.id}&page=${searchPage}${includeDailyIssues ? '&includeDailyIssues=true' : ''}`,
          { headers }
        );
        if (!cancelled && res.ok) {
          const json = await res.json();
          if (json.success) {
            setSearchedTasks(json.data || []);
            setSearchTotal(json.total ?? 0);
          }
        }
      } catch (err) {
        console.error('Link search failed:', err);
      } finally {
        if (!cancelled) setIsSearchingLink(false);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [searchQuery, searchPage, item.id]);

  const [featureText, setFeatureText] = useState(item.feature || '');
  const [isFocused, setIsFocused] = useState(false);

  const titleTextareaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (titleTextareaRef.current) {
      titleTextareaRef.current.style.height = 'auto';
      titleTextareaRef.current.style.height = `${titleTextareaRef.current.scrollHeight}px`;
    }
  }, [featureText]);

  useEffect(() => {
    setFeatureText(item.feature || '');
  }, [item.feature]);

  const [similarTasks, setSimilarTasks] = useState<ProductItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const query = featureText.trim();
    if (query.length < 3) {
      setSimilarTasks([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const headers: Record<string, string> = {};
        const savedUserId = localStorage.getItem('logged-in-user-id');
        if (savedUserId) {
          headers['x-user-id'] = savedUserId;
        }

        const response = await fetch(`/api/data?action=suggest-similar&query=${encodeURIComponent(query)}&excludeId=${item.id}`, { headers });
        if (response.ok) {
          const resData = await response.json();
          if (resData.success && resData.data) {
            setSimilarTasks(resData.data);
          }
        }
      } catch (err) {
        console.error('Failed to fetch similar task suggestions:', err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [featureText, item.id]);

  const sessionInfo = useMemo(() => {
    const notesStr = item.notes || '';
    const match = notesStr.match(/(AMA Session|Admin Call|Tarun Sir Meeting) ID:\s*([^\s|]+)/);
    if (!match) return null;
    return {
      type: match[1],
      id: match[2],
      fullTag: `${match[1]} ID: ${match[2]}`
    };
  }, [item.notes]);

  const handleLinkTask = (targetTask: ProductItem & { sourceType?: 'products' | 'dailyIssues' }) => {
    // Cross-reference both sides instead of deleting the source task. The source stays
    // wherever it originally lived (e.g. in its meeting/call's "Related Feature Requests"
    // list) and is marked as linked; the target gets a pointer back to the source.
    const sourceLabel = item.feature || `Task #${item.id}`;
    const targetLabel = targetTask.feature || `Task #${targetTask.id}`;

    const existingTargetNotes = targetTask.notes || '';
    const newTargetNotes = existingTargetNotes
      ? `${existingTargetNotes} | Linked Task: true | Linked From: ${item.id} (${sourceLabel})`
      : `Linked Task: true | Linked From: ${item.id} (${sourceLabel})`;

    const existingSourceNotes = item.notes || '';
    const newSourceNotes = existingSourceNotes
      ? `${existingSourceNotes} | Linked Task: true | Linked To: ${targetTask.id} (${targetLabel})`
      : `Linked Task: true | Linked To: ${targetTask.id} (${targetLabel})`;

    if (targetTask.sourceType === 'dailyIssues') {
      // Target is a Requested Feature/Bug (DailyIssue) — update it through the
      // dailyIssues collection, not the products collection.
      updateDailyIssue(targetTask.id, { notes: newTargetNotes });
    } else {
      onUpdate(targetTask.id, { notes: newTargetNotes });
    }
    // Mark the current (source) task as linked too, so it keeps showing up wherever it
    // lives (e.g. the meeting's "Related Feature Requests" table) with a "Linked" badge.
    onUpdate(item.id, { notes: newSourceNotes });
    // Switch preview to the target task so the user lands on what they just linked to.
    setPreviewProductId(targetTask.id);
  };



  const pocList = configSpeakers.map(s => s.name);
  const productList = productGroups.map(g => g.name);
  const isCurrentUserAdmin = currentUser ? (currentUser.isAdmin !== false) : false;

  // Visual Workload Indicators mapping
  const pocActiveTaskCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    pocList.forEach(name => {
      counts[name] = 0;
    });

    const isTaskActive = (task: any) => {
      return !task.finalReleaseCompleted;
    };

    productItems.forEach((pi: ProductItem) => {
      if (pi.poc && isTaskActive(pi)) {
        counts[pi.poc] = (counts[pi.poc] || 0) + 1;
      }
    });

    if (Array.isArray(studentProjects)) {
      studentProjects.forEach((pi: any) => {
        if (pi.poc && isTaskActive(pi)) {
          counts[pi.poc] = (counts[pi.poc] || 0) + 1;
        }
      });
    }

    if (Array.isArray(contentItems)) {
      contentItems.forEach((pi: any) => {
        if (pi.poc && isTaskActive(pi)) {
          counts[pi.poc] = (counts[pi.poc] || 0) + 1;
        }
      });
    }

    if (Array.isArray(dailyIssues)) {
      dailyIssues.forEach((pi: any) => {
        const poc = pi.poc;
        if (poc && isTaskActive(pi)) {
          counts[poc] = (counts[poc] || 0) + 1;
        }
      });
    }

    if (Array.isArray(studentMeetings)) {
      studentMeetings.forEach((pi: any) => {
        if (pi.poc && isTaskActive(pi)) {
          counts[pi.poc] = (counts[pi.poc] || 0) + 1;
        }
      });
    }

    return counts;
  }, [productItems, studentProjects, contentItems, dailyIssues, studentMeetings, pocList]);

  // Overdue milestones flags
  const specsOverdue = isDateOverdue(item.productDeadline, item.productDeadlineCompleted);
  const uiuxOverdue = isDateOverdue(item.uiux, item.uiuxCompleted);
  const reviewOverdue = isDateOverdue(item.review, item.reviewCompleted);
  const devOverdue = isDateOverdue(item.deadline, item.deadlineCompleted);
  const releaseOverdue = !item.finalReleaseCancelled && isDateOverdue(item.finalRelease, item.finalReleaseCompleted);
  const isOverallCompleted = isCompletedStatus(item.status);
  const committedOverdue = !item.finalReleaseCancelled && isDateOverdue(item.committedDate, !!item.finalReleaseCompleted || isOverallCompleted);

  const realProjectId = item.id.startsWith('prod-temp-') ? item.id.replace('prod-temp-', '') : item.id;
  const isProject = item.id.startsWith('proj-') || studentProjects.some(p => p.id === realProjectId);
  const isCoachLmsTicket = item.externalSource === 'coachlms' || (typeof item.id === 'string' && item.id.startsWith('productship:')) || !!item.coachlmsStatus;

  const productStatuses = configStatuses;
  // Raw Coach LMS ticket statuses. Displayed and stored verbatim; translated back to one
  // of the 4 ProductShip statuses before being sent to Coach LMS (see api/lib/productShipSync.ts).
  const isBug = String(item.type || '').toUpperCase() === 'BUG' || String(item.type || '').toLowerCase().includes('bug') || String(item.type || '').toLowerCase().includes('defect');

  const COACHLMS_BUG_STATUSES = [
    { id: 'coachlms-open', label: 'Open', color: '#6b7280' },
    { id: 'coachlms-in-progress', label: 'In-Progress', color: '#f59e0b' },
    { id: 'coachlms-resolved', label: 'Resolved', color: '#10b981' },
    { id: 'coachlms-closed', label: 'Closed', color: '#6b7280' }
  ];

  const COACHLMS_REQUEST_STATUSES = [
    { id: 'coachlms-open', label: 'Open', color: '#6b7280' },
    { id: 'coachlms-in-progress', label: 'In Progress', color: '#f59e0b' },
    { id: 'coachlms-in-design', label: 'In Design', color: '#8b5cf6' },
    { id: 'coachlms-under-review', label: 'Under Review', color: '#8b5cf6' },
    { id: 'coachlms-development', label: 'Development', color: '#f59e0b' },
    { id: 'coachlms-testing', label: 'Testing', color: '#3b82f6' },
    { id: 'coachlms-tested', label: 'Tested', color: '#10b981' },
    { id: 'coachlms-completed', label: 'Completed', color: '#10b981' },
    { id: 'coachlms-closed', label: 'Closed', color: '#6b7280' },
    { id: 'coachlms-cancelled', label: 'Cancelled', color: '#ef4444' }
  ];

  const currentCoachLmsStatuses = isBug ? COACHLMS_BUG_STATUSES : COACHLMS_REQUEST_STATUSES;




  const getClickupStatusColor = (status: string) => {
    if (!status) return 'var(--text-secondary)';
    const s = status.toLowerCase().trim();
    if (['closed', 'done', 'completed', 'delivered', 'complete', 'resolved'].includes(s)) return '#10b981'; // Green
    if (['open', 'todo', 'to do', 'backlog', 'unstarted'].includes(s)) return '#6b7280'; // Grey
    if (['in progress', 'active', 'development', 'dev', 'in design', 'design', 'building'].includes(s)) return '#3b82f6'; // Blue
    if (['under review', 'review', 'discuss', 'discussing', 'discuss/review', 'in review', 'to review'].includes(s)) return '#f97316'; // Orange
    if (['testing', 'tested', 'qa', 'quality assurance', 'bug verification'].includes(s)) return '#a855f7'; // Purple
    if (['on hold', 'hold', 'paused', 'blocked', 'stuck', 'cancelled'].includes(s)) return '#ef4444'; // Red

    // Fallback to a stable hex color using hash
    let hash = 0;
    for (let i = 0; i < s.length; i++) {
      hash = s.charCodeAt(i) + ((hash << 5) - hash);
    }
    const hexColors = [
      '#7c3aed', '#db2777', '#0284c7', '#059669', '#ea580c', '#e11d48', '#4f46e5', '#0891b2', '#ca8a04'
    ];
    return hexColors[Math.abs(hash) % hexColors.length];
  };

  const getPriorityFlagColor = (prio: string) => {
    switch (prio) {
      case 'P0': return '#ef4444'; // Red
      case 'P1': return '#f97316'; // Orange
      case 'P2': return '#3b82f6'; // Blue
      case 'P3': return '#eab308'; // Yellow
      case 'P4': return '#9ca3af'; // Grey
      default: return '#9ca3af';
    }
  };

  const handleFieldUpdate = (field: keyof ProductItem, newValue: any) => {
    if (!canUserEdit) return;
    const oldValue = item[field];
    if (oldValue === newValue) return;

    // Call parent update
    if (field === 'taskLink' && !newValue) {
      onUpdate(item.id, { taskLink: '', clickupStatus: '' });
    } else {
      onUpdate(item.id, { [field]: newValue });
    }
  };

  const handleSyncClickup = async (taskLinkValue: string) => {
    if (!canUserEdit || !taskLinkValue) return;
    setIsSyncing(true);
    setSyncError(null);
    try {
      const res = await syncClickupTask(taskLinkValue);
      if (res) {
        const updates: Partial<ProductItem> = {
          clickupStatus: res.status,
          clickupSubtasksCount: res.subtasksCount,
          clickupAssignee: res.assignee
        };
        if (res.createdBy && (!item.clickupCreatedBy || res.hasProductshipCreator)) {
          updates.clickupCreatedBy = res.createdBy;
        }
        const currentName = (item.feature || '').trim();
        const isDefaultName =
          currentName === '' ||
          currentName === 'New Priority Request' ||
          currentName === 'New Project' ||
          currentName === 'New Task' ||
          currentName === 'New Sprint Task Description' ||
          currentName === 'New Issue Logged' ||
          currentName.startsWith('Issue #') ||
          currentName.startsWith('Request #') ||
          currentName.toLowerCase().startsWith('new ') ||
          currentName.toLowerCase().startsWith('feature for ') ||
          currentName.toLowerCase().startsWith('related feature');
        if (res.name && isDefaultName) {
          updates.feature = res.name;
          setFeatureText(res.name);
        }
        onUpdate(item.id, updates);
      } else {
        setSyncError('Could not fetch status from ClickUp API. Please check your credentials or connection.');
      }
    } catch (err: any) {
      setSyncError(err.message || 'Sync failed.');
    } finally {
      setIsSyncing(false);
    }
  };







  const taskMilestoneHighlights = useMemo((): HighlightedDate[] => {
    const list: HighlightedDate[] = [];
    if (item.createdAt) list.push({ date: item.createdAt, label: 'Created', color: '#10b981' });
    if (item.productDeadline) list.push({ date: item.productDeadline, label: 'Specs', color: '#3b82f6' });
    if (item.uiux) list.push({ date: item.uiux, label: 'UI/UX', color: '#8b5cf6' });
    if (item.review) list.push({ date: item.review, label: 'Review', color: '#14b8a6' });
    if (item.deadline) list.push({ date: item.deadline, label: 'Dev', color: '#f59e0b' });
    if (item.finalRelease) list.push({ date: item.finalRelease, label: 'Release', color: '#ec4899' });
    if (item.committedDate) list.push({ date: item.committedDate, label: 'Committed', color: '#6366f1' });
    return list;
  }, [item.createdAt, item.productDeadline, item.uiux, item.review, item.deadline, item.finalRelease, item.committedDate]);

  const steps = [
    {
      label: 'Created',
      date: item.createdAt,
      dateVal: item.createdAt ? formatDateToShortPattern(item.createdAt) : 'Set Date',
      completed: true,
      classStr: 'completed',
      isEditing: isEditingCreatedAt,
      setIsEditing: setIsEditingCreatedAt,
      icon: <CheckCircle size={14} />,
      historyField: null,
      completedKey: null
    },
    {
      label: 'Specs Date',
      date: item.productDeadline,
      dateVal: item.productDeadline ? formatDateToShortPattern(item.productDeadline) : 'Set Date',
      completed: !!item.productDeadlineCompleted,
      classStr: item.productDeadlineCompleted ? 'completed' : specsOverdue ? 'overdue' : 'active',
      isEditing: isEditingSpecsDate,
      setIsEditing: setIsEditingSpecsDate,
      icon: item.productDeadlineCompleted ? <Check size={14} /> : <Calendar size={14} />,
      historyField: 'productDeadline',
      historyLabel: 'Specs Date',
      completedKey: 'productDeadlineCompleted',
      pocField: 'productDeadlinePoc',
      pocVal: item.productDeadlinePoc || '',
      diffDays: item.productDeadline ? getDateDiffDays(item.createdAt, item.productDeadline) : null,
      diffTitle: 'Days since Created Date'
    },
    {
      label: 'UI/UX Date',
      date: item.uiux,
      dateVal: item.uiux ? formatDateToShortPattern(item.uiux) : 'Set Date',
      completed: !!item.uiuxCompleted,
      classStr: item.uiuxCompleted ? 'completed' : uiuxOverdue ? 'overdue' : (item.productDeadlineCompleted ? 'active' : 'pending'),
      isEditing: isEditingUiuxDate,
      setIsEditing: setIsEditingUiuxDate,
      icon: item.uiuxCompleted ? <Check size={14} /> : <Palette size={14} />,
      historyField: 'uiux',
      historyLabel: 'UI/UX Date',
      completedKey: 'uiuxCompleted',
      pocField: 'uiuxPoc',
      pocVal: item.uiuxPoc || '',
      diffDays: item.uiux ? getDateDiffDays(item.productDeadline || item.createdAt, item.uiux) : null,
      diffTitle: item.productDeadline ? 'Days since Specs Date' : 'Days since Created Date'
    },
    {
      label: 'Review Date',
      date: item.review,
      dateVal: item.review ? formatDateToShortPattern(item.review) : 'Set Date',
      completed: !!item.reviewCompleted,
      classStr: item.reviewCompleted ? 'completed' : reviewOverdue ? 'overdue' : (item.uiuxCompleted ? 'active' : 'pending'),
      isEditing: isEditingReviewDate,
      setIsEditing: setIsEditingReviewDate,
      icon: item.reviewCompleted ? <Check size={14} /> : <Eye size={14} />,
      historyField: 'review',
      historyLabel: 'Review Date',
      completedKey: 'reviewCompleted',
      pocField: 'reviewPoc',
      pocVal: item.reviewPoc || '',
      diffDays: item.review ? getDateDiffDays(item.uiux || item.productDeadline || item.createdAt, item.review) : null,
      diffTitle: item.uiux ? 'Days since UI/UX Date' : item.productDeadline ? 'Days since Specs Date' : 'Days since Created Date'
    },
    {
      label: 'Dev Date',
      date: item.deadline,
      dateVal: item.deadline ? formatDateToShortPattern(item.deadline) : 'Set Date',
      completed: !!item.deadlineCompleted,
      classStr: item.deadlineCompleted ? 'completed' : devOverdue ? 'overdue' : (item.reviewCompleted ? 'active' : 'pending'),
      isEditing: isEditingDevDate,
      setIsEditing: setIsEditingDevDate,
      icon: item.deadlineCompleted ? <Check size={14} /> : <Code size={14} />,
      historyField: 'deadline',
      historyLabel: 'Dev Date',
      completedKey: 'deadlineCompleted',
      pocField: 'deadlinePoc',
      pocVal: item.deadlinePoc || '',
      diffDays: item.deadline ? getDateDiffDays(item.review || item.uiux || item.productDeadline || item.createdAt, item.deadline) : null,
      diffTitle: item.review ? 'Days since Review Date' : item.uiux ? 'Days since UI/UX Date' : item.productDeadline ? 'Days since Specs Date' : 'Days since Created Date'
    },
    {
      label: 'Release Date',
      date: item.finalRelease,
      dateVal: item.finalRelease ? formatDateToShortPattern(item.finalRelease) : 'Set Date',
      completed: !!item.finalReleaseCompleted,
      cancelled: !!item.finalReleaseCancelled,
      classStr: item.finalReleaseCompleted ? 'completed' : item.finalReleaseCancelled ? 'overdue' : releaseOverdue ? 'overdue' : (item.deadlineCompleted ? 'active' : 'pending'),
      isEditing: isEditingReleaseDate,
      setIsEditing: setIsEditingReleaseDate,
      icon: item.finalReleaseCompleted ? <Check size={14} /> : item.finalReleaseCancelled ? <X size={14} /> : <Sparkles size={14} />,
      historyField: 'finalRelease',
      historyLabel: 'Release Date',
      completedKey: 'finalReleaseCompleted',
      pocField: 'finalReleasePoc',
      pocVal: item.finalReleasePoc || '',
      diffDays: item.finalRelease ? getDateDiffDays(item.deadline || item.review || item.uiux || item.productDeadline || item.createdAt, item.finalRelease) : null,
      diffTitle: item.deadline ? 'Days since Dev Date' : item.review ? 'Days since Review Date' : item.uiux ? 'Days since UI/UX Date' : item.productDeadline ? 'Days since Specs Date' : 'Days since Created Date'
    },
    {
      label: 'Commited Date',
      date: item.committedDate,
      dateVal: item.committedDate ? formatDateToShortPattern(item.committedDate) : 'Set Date',
      completed: !!item.finalReleaseCompleted,
      classStr: item.finalReleaseCompleted ? 'completed' : committedOverdue ? 'overdue' : 'active',
      isEditing: isEditingCommittedDate,
      setIsEditing: setIsEditingCommittedDate,
      icon: item.finalReleaseCompleted ? <Check size={14} /> : <Calendar size={14} />,
      historyField: 'committedDate',
      historyLabel: 'Commited Date',
      completedKey: 'committedDateCompleted',
      diffDays: item.committedDate ? getDateDiffDays(item.finalRelease || item.deadline || item.review || item.uiux || item.productDeadline || item.createdAt, item.committedDate) : null,
      diffTitle: item.finalRelease ? 'Days since Release Date' : 'Days since Created Date'
    }
  ];

  return (
    <div className="premium-workspace product-detail-workspace animate-fade-in" key={item.id} style={{ display: 'flex', flexDirection: 'column', padding: '1.5rem', height: '100%', overflow: 'hidden', position: 'relative' }}>

      {/* Top Navigation & Breadcrumbs */}
      <div className="product-detail-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.5rem', flexShrink: 0 }}>
        <div className="premium-breadcrumb">
          <button className="btn-back" style={{ width: '24px', height: '24px', borderRadius: '6px', marginRight: '0.25rem' }} onClick={onBack} title="Back to Table">
            <ArrowLeft size={12} />
          </button>
          <span>
            {({
              dashboard: 'Dashboard',
              'my-tasks': 'My Tasks',
              plan: 'Sprint Planning',
              calendar: 'Calendar View',
              analytics: 'Analytics',
              'product-wise': 'Product Breakdown',
              'feature-requests': 'Requested Features',
              issues: 'Daily Needs',
              challenges: 'Challenges Tracker',
              campaigns: 'Campaign Builder',
              repository: 'Repository',
              'tarun-meetings': getStakeholderTabLabel('tarun-meetings'),
              admin: getStakeholderTabLabel('admin'),
              meetings: getStakeholderTabLabel('meetings'),
              projects: 'Student Projects',
              content: 'Content Pipeline',
              deleted: 'Deleted',
            } as Record<string, string>)[activeTab] || (activeTab.startsWith('stakeholder-') ? getStakeholderTabLabel(activeTab) : 'Priority Requests')}
          </span>
          <span>/</span>
          <span style={{ color: !item.product ? '#f97316' : 'var(--text-primary)', fontWeight: 600 }}>
            {item.product || '— Select Product Group —'}
          </span>
        </div>

        <div className="product-detail-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {canUserDelete && (
            <button
              onClick={async () => {
                const confirmed = await confirm("Are you sure you want to delete this item?", "Delete Item");
                if (confirmed) {
                  if (dailyIssues.some(d => d.id === item.id) || item.id.startsWith('issue-')) {
                    deleteDailyIssue(item.id);
                  } else if (isProject) {
                    deleteStudentProject(realProjectId);
                  } else if (contentItems.some(c => c.id === item.id) || item.id.startsWith('cont-')) {
                    deleteContentItem(item.id);
                  } else if (studentMeetings.some(m => m.id === item.id) || item.id.startsWith('meet-')) {
                    deleteStudentMeeting(item.id);
                  } else {
                    deleteProductItem(item.id);
                  }
                  onBack();
                }
              }}
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                borderRadius: '6px',
                padding: '4px 10px',
                fontSize: '0.725rem',
                fontWeight: 600,
                color: '#ef4444',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                marginRight: '0.5rem'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.2)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)'; }}
              title="Delete Feature"
            >
              <Trash2 size={12} />
              Delete
            </button>
          )}
          <span style={{
            backgroundColor: 'var(--background-alt)',
            border: '1px solid var(--border)',
            borderRadius: '4px',
            padding: '2px 8px',
            fontSize: '0.675rem',
            fontWeight: 700,
            color: 'var(--text-muted)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px'
          }}>
            Task <span style={{ color: 'var(--text-primary)' }}>#{toDisplayTaskId(item.id)}</span>
          </span>
        </div>
      </div>

      {/* TWO COLUMN CONTENT LAYOUT */}
      <div className="product-detail-body" style={{ display: 'flex', gap: isChatCollapsed ? '0' : '1.5rem', flex: 1, minHeight: 0, marginTop: '1rem', position: 'relative' }}>

        {/* LEFT COLUMN: Main details (scrollable) */}
        <div className="product-detail-main" style={{ flex: '1 1 0%', overflowY: 'auto', paddingRight: isChatCollapsed ? '0.25rem' : '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', minWidth: 0, transition: 'padding 0.2s ease' }}>
          <div style={{ pointerEvents: canUserEdit ? 'auto' : 'none', opacity: canUserEdit ? 1 : 0.95, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>

            {/* Task Title (Editable) + inline link button */}
            <div style={{ position: 'relative' }}>
              {isDailyNeed && (
                <div style={{ marginBottom: '6px' }}>
                  <span style={{
                    backgroundColor: isBug ? 'rgba(239, 68, 68, 0.12)' : 'rgba(59, 130, 246, 0.12)',
                    color: isBug ? '#dc2626' : '#2563eb',
                    border: `1px solid ${isBug ? 'rgba(239, 68, 68, 0.3)' : 'rgba(59, 130, 246, 0.3)'}`,
                    padding: '2px 8px',
                    fontSize: '0.7rem',
                    borderRadius: '4px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}>
                    <Tag size={10} />
                    {item.type || (isBug ? 'Bug' : 'New Feature')}
                  </span>
                </div>
              )}
              <textarea
                ref={titleTextareaRef}
                className="premium-title-input"
                style={{ paddingLeft: 0, fontSize: '1.5rem', borderBottom: '2px solid transparent', width: '100%', height: 'auto', resize: 'none', overflow: 'hidden', fontFamily: 'inherit', wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}
                onFocus={() => setIsFocused(true)}
                onBlur={() => {
                  setIsFocused(false);
                  if (featureText.trim() && featureText !== item.feature) {
                    handleFieldUpdate('feature', featureText.trim());
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                value={featureText}
                onChange={(e) => setFeatureText(e.target.value)}
                placeholder="Task name"
                rows={1}
              />
              {/* Inline "Link to task" button — sits right below the title, no separate row */}
              {!isLinkingSearchOpen && (
                <button
                  onClick={() => setIsLinkingSearchOpen(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.675rem',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    marginTop: '2px',
                    opacity: 0.65,
                    transition: 'opacity 0.15s ease'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
                  onMouseLeave={(e) => e.currentTarget.style.opacity = '0.65'}
                >
                  🔗 Link to a Task with different name
                </button>
              )}
              {isFocused && (similarTasks.length > 0 || isSearching) && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  backgroundColor: 'var(--panel-bg)',
                  border: '1.5px solid var(--border)',
                  borderRadius: '8px',
                  boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                  zIndex: 1000,
                  marginTop: '4px',
                  overflow: 'hidden'
                }}>
                  <div style={{
                    padding: '6px 12px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    color: 'var(--text-secondary)',
                    borderBottom: '1px solid var(--border)',
                    backgroundColor: 'var(--background-alt)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}>
                    <span>Similar Tasks Found ({similarTasks.length})</span>
                    {isSearching && <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 400 }}>Searching DB...</span>}
                  </div>
                  {isSearching && similarTasks.length === 0 ? (
                    <div style={{
                      padding: '20px',
                      textAlign: 'center',
                      color: 'var(--text-muted)',
                      fontSize: '0.8rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px'
                    }}>
                      <style>{`
                        @keyframes spin {
                          0% { transform: rotate(0deg); }
                          100% { transform: rotate(360deg); }
                        }
                      `}</style>
                      <div className="spinner-loader" style={{
                        width: '14px',
                        height: '14px',
                        border: '2px solid var(--text-muted)',
                        borderTop: '2px solid var(--primary)',
                        borderRadius: '50%',
                        animation: 'spin 0.8s linear infinite'
                      }} />
                      <span>Searching similar features...</span>
                    </div>
                  ) : (
                    similarTasks.map(t => {
                      const isAlreadyLinked = sessionInfo && t.notes && t.notes.includes(sessionInfo.fullTag);
                      return (
                        <div
                          key={t.id}
                          style={{
                            padding: '8px 12px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderBottom: '1px solid var(--border)',
                            transition: 'background-color 0.15s ease'
                          }}
                          className="similar-task-item"
                        >
                          <div
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setPreviewProductId(t.id);
                            }}
                            style={{ display: 'flex', flexDirection: 'column', gap: '2px', maxWidth: '65%', cursor: 'pointer' }}
                            title="Click to view task details"
                          >
                            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                              {t.feature}
                            </span>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              Product: {t.product || '—'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            {t.status && (
                              <span className={`badge badge-${t.status.toLowerCase().replace(/\s+/g, '-')}`} style={{ fontSize: '0.65rem' }}>
                                {t.status}
                              </span>
                            )}
                            {sessionInfo && (
                              isAlreadyLinked ? (
                                <span style={{ padding: '3px 8px', fontSize: '0.7rem', borderRadius: '4px', backgroundColor: 'var(--background-alt)', color: 'var(--text-muted)', border: '1px solid var(--border)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  🔗 Linked
                                </span>
                              ) : (
                                <button
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    handleLinkTask(t);
                                  }}
                                  className="btn btn-primary"
                                  style={{ padding: '3px 8px', fontSize: '0.7rem', borderRadius: '4px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
                                >
                                  🔗 Link Task
                                </button>
                              )
                            )}
                            <button
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setPreviewProductId(t.id);
                              }}
                              className="btn btn-secondary"
                              style={{ padding: '3px 8px', fontSize: '0.7rem', borderRadius: '4px', fontWeight: 600, cursor: 'pointer' }}
                            >
                              View &rarr;
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Inline Search & Link Widget — DB-backed with pagination */}
            {isLinkingSearchOpen && (
              <div style={{ padding: '8px 12px', borderRadius: '8px', border: '1.5px dashed var(--primary-light)', backgroundColor: 'var(--primary-glow)', position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)' }}>🔗 Search & Link Any Task</span>
                  <button
                    onClick={() => { setIsLinkingSearchOpen(false); setSearchQuery(''); setSearchPage(1); setSearchedTasks([]); setSearchTotal(0); }}
                    style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600 }}
                  >
                    Cancel
                  </button>
                </div>
                <div style={{ position: 'relative', width: '100%' }}>
                  <input
                    type="text"
                    className="premium-input"
                    style={{ width: '100%', padding: '6px 28px 6px 10px', fontSize: '0.8rem', borderRadius: '6px', border: '1px solid var(--border)', backgroundColor: 'var(--background)' }}
                    placeholder="Search across all tasks in DB..."
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setSearchPage(1); }}
                    autoFocus
                  />
                  {isSearchingLink && (
                    <div style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', width: '12px', height: '12px', border: '2px solid var(--border)', borderTop: '2px solid var(--primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                  )}
                  {searchQuery && !isSearchingLink && (
                    <button className="search-clear-btn" onClick={() => { setSearchQuery(''); setSearchPage(1); setSearchedTasks([]); setSearchTotal(0); }} title="Clear search" style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', zIndex: 10, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', outline: 'none' }}>
                      <X size={12} />
                    </button>
                  )}
                </div>
                {searchQuery.trim().length >= 2 && (
                  <div style={{ marginTop: '6px', backgroundColor: 'var(--panel-bg)', border: '1px solid var(--border)', borderRadius: '6px', overflow: 'hidden' }}>
                    {isSearchingLink && searchedTasks.length === 0 ? (
                      <div style={{ padding: '16px 12px', fontSize: '0.775rem', color: 'var(--text-muted)', textAlign: 'center' }}>Searching…</div>
                    ) : searchedTasks.length === 0 ? (
                      <div style={{ padding: '10px 12px', fontSize: '0.775rem', color: 'var(--text-muted)' }}>No tasks found matching "{searchQuery}"</div>
                    ) : (
                      <>
                        {searchedTasks.map(t => {
                          const isAlreadyLinked = sessionInfo && t.notes && t.notes.includes(sessionInfo.fullTag);
                          return (
                            <div key={t.id} style={{ padding: '7px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-light)', transition: 'background 0.1s' }}
                              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--background-alt)'}
                              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = ''}
                            >
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', maxWidth: '72%' }}>
                                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.feature}</span>
                                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                                  #{t.id} · {t.product || '—'}
                                  {t.sourceType === 'dailyIssues' ? <span style={{ marginLeft: '6px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', border: '1px solid var(--primary-light)', borderRadius: '3px', padding: '0 4px', fontSize: '0.65rem', fontWeight: 600 }}>Requested Feature</span> : null}
                                  {t.status ? <span style={{ marginLeft: '6px', backgroundColor: 'var(--background-alt)', border: '1px solid var(--border-light)', borderRadius: '3px', padding: '0 4px', fontSize: '0.65rem', fontWeight: 600 }}>{t.status}</span> : null}
                                </span>
                              </div>
                              <div>
                                {isAlreadyLinked ? (
                                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>🔗 Linked</span>
                                ) : (
                                  <button onMouseDown={(e) => { e.preventDefault(); handleLinkTask(t); setIsLinkingSearchOpen(false); setSearchQuery(''); setSearchPage(1); setSearchedTasks([]); setSearchTotal(0); }} className="btn btn-primary" style={{ padding: '3px 10px', fontSize: '0.7rem', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}>Link</button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                        {/* Pagination bar */}
                        {searchTotal > SEARCH_PAGE_SIZE && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 12px', borderTop: '1px solid var(--border)', backgroundColor: 'var(--background-alt)' }}>
                            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                              {((searchPage - 1) * SEARCH_PAGE_SIZE) + 1}–{Math.min(searchPage * SEARCH_PAGE_SIZE, searchTotal)} of {searchTotal}
                            </span>
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <button
                                disabled={searchPage <= 1 || isSearchingLink}
                                onClick={() => setSearchPage(p => Math.max(1, p - 1))}
                                style={{ padding: '2px 8px', fontSize: '0.7rem', borderRadius: '4px', border: '1px solid var(--border)', background: 'var(--background)', color: searchPage <= 1 ? 'var(--text-muted)' : 'var(--text-primary)', cursor: searchPage <= 1 ? 'default' : 'pointer', fontWeight: 600, opacity: searchPage <= 1 ? 0.5 : 1 }}
                              >← Prev</button>
                              <button
                                disabled={searchPage * SEARCH_PAGE_SIZE >= searchTotal || isSearchingLink}
                                onClick={() => setSearchPage(p => p + 1)}
                                style={{ padding: '2px 8px', fontSize: '0.7rem', borderRadius: '4px', border: '1px solid var(--border)', background: 'var(--background)', color: searchPage * SEARCH_PAGE_SIZE >= searchTotal ? 'var(--text-muted)' : 'var(--text-primary)', cursor: searchPage * SEARCH_PAGE_SIZE >= searchTotal ? 'default' : 'pointer', fontWeight: 600, opacity: searchPage * SEARCH_PAGE_SIZE >= searchTotal ? 0.5 : 1 }}
                              >Next →</button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* HORIZONTAL TIMELINE FOR MILESTONES */}
            <div className="premium-timeline-container" style={{ position: 'relative', zIndex: (steps.some(s => s.isEditing) || Boolean(openMilestonePocKey)) ? 100 : 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                <h4 className="premium-timeline-title" style={{ margin: 0 }}>Milestone Checkpoints</h4>
                {(() => {
                  void workingDays;
                  void holidays;
                  const latestMilestone = item.finalRelease || item.committedDate || item.deadline || item.review || item.uiux || item.productDeadline;
                  const totalDays = item.createdAt && latestMilestone ? getWorkingDaysDiffCount(item.createdAt, latestMilestone) : null;
                  const totalHours = item.createdAt && latestMilestone ? getWorkingHoursBetween(item.createdAt, latestMilestone) : null;
                  if (totalHours === null || totalDays === null) return null;
                  return (
                    <span
                      title={`Calculated from Created (${formatDateToShortPattern(item.createdAt || '')}) to ${formatDateToShortPattern(latestMilestone || '')} excluding non-working days & holidays`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '3px 10px',
                        borderRadius: '999px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        backgroundColor: 'var(--primary-glow)',
                        color: 'var(--primary)',
                        border: '1px solid rgba(99, 102, 241, 0.25)'
                      }}
                    >
                      Total Working Hours: {totalHours}h ({totalDays}d × {workingHoursPerDay}h)
                    </span>
                  );
                })()}
              </div>
              <div className="premium-timeline-track-wrapper">
                <div className="premium-timeline-line-connector">
                  <div
                    className="premium-timeline-progress-line"
                    style={{
                      width: (() => {
                        const stepStates = [
                          true,
                          !!item.productDeadlineCompleted,
                          !!item.uiuxCompleted,
                          !!item.reviewCompleted,
                          !!item.deadlineCompleted,
                          !!item.finalReleaseCompleted,
                          !!item.finalReleaseCompleted
                        ];
                        const completedCount = stepStates.filter(Boolean).length;
                        return `${((completedCount - 1) / (stepStates.length - 1)) * 100}%`;
                      })()
                    }}
                  />
                </div>
                <div className="premium-timeline-track">
                  {steps.map((step, idx) => (
                    <div key={idx} className={`premium-timeline-node ${step.classStr}`} style={{ position: 'relative', zIndex: step.isEditing ? 100 : 2 }}>
                      <div
                        className="premium-timeline-circle"
                        onClick={() => step.setIsEditing(true)}
                        title={`Click to edit ${step.label}`}
                      >
                        {step.icon}
                      </div>
                      <div className="premium-timeline-content">
                        <span className="premium-timeline-label" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          {step.label.replace(' Date', '')}
                          {step.historyField && (
                            <span
                              title="View Change History"
                              style={{ display: 'inline-flex', cursor: 'pointer', opacity: 0.6 }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setHistoryField({ name: step.historyField!, label: step.historyLabel! });
                              }}
                            >
                              <History size={10} />
                            </span>
                          )}
                        </span>

                        <span
                          className="premium-timeline-date"
                          onClick={() => step.setIsEditing(true)}
                        >
                          {step.label === 'Created' ? (item.createdAt ? formatDateToShortPattern(item.createdAt) : 'Set Date') : step.dateVal}
                        </span>

                        {step.isEditing && (
                          <CustomDatePicker
                            value={step.label === 'Created' ? (item.createdAt ? item.createdAt.substring(0, 10) : '') : (step.date || '')}
                            onChange={(date) => handleFieldUpdate(step.label === 'Created' ? 'createdAt' : step.historyField as any, date)}
                            onClose={() => step.setIsEditing(false)}
                            align={idx <= 1 ? 'left' : 'right'}
                            highlightedDates={taskMilestoneHighlights}
                          />
                        )}

                        <div className="premium-timeline-meta">
                          {step.label === 'Release Date' ? (
                            <div style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              border: '1px solid var(--border)',
                              borderRadius: '6px',
                              overflow: 'hidden',
                              height: '20px',
                              backgroundColor: 'var(--background)'
                            }}>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!canUserEdit) return;
                                  const nextCompleted = !item.finalReleaseCompleted;
                                  onUpdate(item.id, {
                                    finalReleaseCompleted: nextCompleted,
                                    finalReleaseCancelled: false
                                  });
                                }}
                                disabled={!canUserEdit}
                                title={item.finalReleaseCompleted ? 'Released (click to clear)' : 'Mark as Released'}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  width: '22px',
                                  height: '100%',
                                  border: 'none',
                                  borderRight: '1px solid var(--border)',
                                  padding: 0,
                                  cursor: canUserEdit ? 'pointer' : 'not-allowed',
                                  backgroundColor: item.finalReleaseCompleted ? 'rgba(16, 185, 129, 0.16)' : 'transparent',
                                  color: item.finalReleaseCompleted ? '#059669' : 'var(--text-muted)'
                                }}
                              >
                                <Check size={11} strokeWidth={2.5} />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!canUserEdit) return;
                                  const nextCancelled = !item.finalReleaseCancelled;
                                  onUpdate(item.id, {
                                    finalReleaseCancelled: nextCancelled,
                                    finalReleaseCompleted: false
                                  });
                                }}
                                disabled={!canUserEdit}
                                title={item.finalReleaseCancelled ? 'Cancelled (click to clear)' : 'Mark as Cancelled'}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  width: '22px',
                                  height: '100%',
                                  border: 'none',
                                  padding: 0,
                                  cursor: canUserEdit ? 'pointer' : 'not-allowed',
                                  backgroundColor: item.finalReleaseCancelled ? 'rgba(239, 68, 68, 0.14)' : 'transparent',
                                  color: item.finalReleaseCancelled ? '#dc2626' : 'var(--text-muted)'
                                }}
                              >
                                <X size={11} strokeWidth={2.5} />
                              </button>
                            </div>
                          ) : step.completedKey ? (
                            <input
                              type="checkbox"
                              className="premium-timeline-checkbox"
                              checked={step.completed}
                              onChange={(e) => {
                                if (step.label !== 'Commited Date') {
                                  handleFieldUpdate(step.completedKey as any, e.target.checked);
                                }
                              }}
                              disabled={step.label === 'Commited Date'}
                              style={step.label === 'Commited Date' ? { cursor: 'not-allowed', opacity: 0.8 } : undefined}
                              title={step.label === 'Commited Date' ? "Auto-checked when Release is completed" : `Mark ${step.label} as Completed`}
                            />
                          ) : null}
                          {step.diffDays && (
                            <span className={`premium-timeline-diff-tag ${step.classStr === 'overdue' ? 'overdue' : ''}`} title={step.diffTitle}>
                              {step.diffDays}
                            </span>
                          )}
                        </div>
                        {(step as any).pocField && (() => {
                          const pocField = (step as any).pocField as string;
                          const rawPoc = String((step as any).pocVal || '');
                          const selectedPocs = rawPoc.split(',').map(s => s.trim()).filter(Boolean);
                          const isOpen = openMilestonePocKey === pocField;
                          const roleMap: Record<string, string> = {
                            productDeadlinePoc: 'specs',
                            uiuxPoc: 'uiux',
                            reviewPoc: 'review',
                            deadlinePoc: 'dev',
                            finalReleasePoc: 'release'
                          };
                          const stageRoleKey = roleMap[pocField] || '';
                          const allowedSet = new Set(teamClickupMembers.map(m => m.toLowerCase()));
                          const visibleMembers = teamClickupMembers.length > 0
                            ? clickupMembers.filter(m => allowedSet.has(m.name.toLowerCase()))
                            : clickupMembers;

                          // Build ClickUp-based POC suggestions for this milestone stage
                          const suggestions: Array<{ name: string; email: string; reason: string }> = [];
                          const suggestedKeys = new Set<string>();
                          const addSuggestion = (rawName: string, reason: string) => {
                            const clean = rawName.trim();
                            if (!clean) return;
                            const key = clean.toLowerCase();
                            if (suggestedKeys.has(key)) return;
                            const roles = clickupMemberRoles[key] || [];
                            if (!stageRoleKey || !roles.includes(stageRoleKey)) return;
                            const memberObj = clickupMembers.find(m => m.name.toLowerCase() === key);
                            suggestedKeys.add(key);
                            suggestions.push({
                              name: memberObj?.name || clean,
                              email: memberObj?.email || '',
                              reason
                            });
                          };

                          String(item.clickupAssignee || '')
                            .split(',')
                            .map(s => s.trim())
                            .filter(Boolean)
                            .forEach(name => addSuggestion(name, 'ClickUp Assignee'));

                          pastClickupAssignees.forEach(name => addSuggestion(name, 'Past ClickUp'));

                          if (stageRoleKey === 'specs' && item.poc) {
                            addSuggestion(item.poc, 'Feature Owner');
                          }

                          const unselectedSuggestions = suggestions.filter(
                            s => !selectedPocs.some(p => p.toLowerCase() === s.name.toLowerCase())
                          );

                          const optionsMap = new Map<string, { name: string; email: string }>();
                          visibleMembers.forEach(m => optionsMap.set(m.name.toLowerCase(), m));
                          selectedPocs.forEach(p => {
                            if (!optionsMap.has(p.toLowerCase())) {
                              const found = clickupMembers.find(m => m.name.toLowerCase() === p.toLowerCase());
                              optionsMap.set(p.toLowerCase(), found || { name: p, email: '' });
                            }
                          });
                          suggestions.forEach(s => {
                            if (!optionsMap.has(s.name.toLowerCase())) {
                              optionsMap.set(s.name.toLowerCase(), { name: s.name, email: s.email });
                            }
                          });
                          const allOptions = Array.from(optionsMap.values()).sort((a, b) => {
                            const aRoleMatch = stageRoleKey && (clickupMemberRoles[a.name.toLowerCase()] || []).includes(stageRoleKey) ? 1 : 0;
                            const bRoleMatch = stageRoleKey && (clickupMemberRoles[b.name.toLowerCase()] || []).includes(stageRoleKey) ? 1 : 0;
                            if (aRoleMatch !== bRoleMatch) return bRoleMatch - aRoleMatch;
                            return a.name.localeCompare(b.name);
                          });
                          const q = milestonePocSearch.trim().toLowerCase();
                          const filteredOptions = allOptions.filter(m =>
                            !q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)
                          );
                          const filteredSuggestions = suggestions.filter(s =>
                            !q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
                          );
                          const filteredRegularOptions = filteredOptions.filter(
                            m => !filteredSuggestions.some(s => s.name.toLowerCase() === m.name.toLowerCase())
                          );
                          const labelText = selectedPocs.length === 0
                            ? 'POC'
                            : selectedPocs.length === 1
                              ? selectedPocs[0]
                              : `${selectedPocs[0].split(' ')[0]} +${selectedPocs.length - 1}`;

                          const togglePoc = (member: string) => {
                            if (!canUserEdit) return;
                            const exists = selectedPocs.some(s => s.toLowerCase() === member.toLowerCase());
                            const next = exists
                              ? selectedPocs.filter(s => s.toLowerCase() !== member.toLowerCase())
                              : [...selectedPocs, member];
                            handleFieldUpdate(pocField as any, next.join(', '));
                          };

                          return (
                            <div
                              ref={isOpen ? milestonePocRef : undefined}
                              onClick={(e) => e.stopPropagation()}
                              style={{ position: 'relative', marginTop: '5px', zIndex: isOpen ? 80 : 1 }}
                            >
                              <button
                                type="button"
                                disabled={!canUserEdit}
                                onClick={() => {
                                  if (!canUserEdit) return;
                                  setOpenMilestonePocKey(isOpen ? null : pocField);
                                  setMilestonePocSearch('');
                                }}
                                title={selectedPocs.length > 0 ? selectedPocs.join(', ') : `Select ${step.label.replace(' Date', '')} POC(s)`}
                                style={{
                                  maxWidth: '112px',
                                  fontSize: '0.66rem',
                                  fontWeight: 600,
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  border: `1px solid ${isOpen ? 'var(--primary)' : selectedPocs.length > 0 ? 'rgba(123, 97, 255, 0.35)' : 'var(--border)'}`,
                                  backgroundColor: isOpen
                                    ? 'rgba(123, 97, 255, 0.1)'
                                    : selectedPocs.length > 0
                                      ? 'rgba(123, 97, 255, 0.06)'
                                      : 'var(--background)',
                                  color: selectedPocs.length > 0 ? 'var(--primary)' : 'var(--text-muted)',
                                  cursor: canUserEdit ? 'pointer' : 'default',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                <User size={10} style={{ flexShrink: 0, opacity: 0.85 }} />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{labelText}</span>
                                <ChevronDown size={10} style={{ flexShrink: 0, opacity: 0.75, transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
                              </button>

                              {isOpen && (
                                <div
                                  style={{
                                    position: 'absolute',
                                    top: 'calc(100% + 6px)',
                                    left: '50%',
                                    transform: 'translateX(-50%)',
                                    width: '240px',
                                    backgroundColor: 'var(--panel-bg)',
                                    border: '1px solid var(--border)',
                                    borderRadius: '10px',
                                    boxShadow: '0 12px 32px rgba(15, 23, 42, 0.18)',
                                    zIndex: 120,
                                    overflow: 'hidden',
                                    textAlign: 'left',
                                    userSelect: 'none'
                                  }}
                                >
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      padding: '7px 10px',
                                      borderBottom: '1px solid var(--border)',
                                      backgroundColor: 'var(--background-alt)'
                                    }}
                                  >
                                    <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                      {step.label.replace(' Date', '')} POC {selectedPocs.length > 0 ? `(${selectedPocs.length})` : ''}
                                    </span>
                                    {selectedPocs.length > 0 && canUserEdit && (
                                      <button
                                        type="button"
                                        onClick={() => handleFieldUpdate(pocField as any, '')}
                                        style={{
                                          background: 'none',
                                          border: 'none',
                                          padding: 0,
                                          fontSize: '0.68rem',
                                          fontWeight: 600,
                                          color: 'var(--danger)',
                                          cursor: 'pointer'
                                        }}
                                      >
                                        Clear
                                      </button>
                                    )}
                                  </div>

                                  <div style={{ padding: '7px 8px 4px', position: 'relative' }}>
                                    <Search size={12} style={{ position: 'absolute', left: '16px', top: '16px', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                                    <input
                                      type="text"
                                      autoFocus
                                      value={milestonePocSearch}
                                      onChange={(e) => setMilestonePocSearch(e.target.value)}
                                      placeholder="Search ClickUp member..."
                                      style={{
                                        width: '100%',
                                        padding: '5px 24px 5px 24px',
                                        fontSize: '0.74rem',
                                        border: '1px solid var(--border)',
                                        borderRadius: '6px',
                                        backgroundColor: 'var(--background)',
                                        color: 'var(--text-primary)',
                                        outline: 'none'
                                      }}
                                    />
                                    {milestonePocSearch && (
                                      <button
                                        type="button"
                                        onClick={() => setMilestonePocSearch('')}
                                        style={{
                                          position: 'absolute',
                                          right: '14px',
                                          top: '14px',
                                          background: 'none',
                                          border: 'none',
                                          padding: 0,
                                          cursor: 'pointer',
                                          color: 'var(--text-muted)',
                                          display: 'flex'
                                        }}
                                      >
                                        <X size={12} />
                                      </button>
                                    )}
                                  </div>

                                  <div style={{ maxHeight: '220px', overflowY: 'auto', padding: '4px 6px 6px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                    {filteredSuggestions.length > 0 && (
                                      <>
                                        <div style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.04em', padding: '3px 7px 2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                          <Sparkles size={10} /> Suggested
                                        </div>
                                        {filteredSuggestions.map(s => {
                                          const checked = selectedPocs.some(p => p.toLowerCase() === s.name.toLowerCase());
                                          const initials = s.name
                                            .split(/\s+/)
                                            .filter(Boolean)
                                            .slice(0, 2)
                                            .map(part => part[0]?.toUpperCase() || '')
                                            .join('');
                                          return (
                                            <button
                                              key={`sug-${s.name}`}
                                              type="button"
                                              onClick={() => togglePoc(s.name)}
                                              style={{
                                                width: '100%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '8px',
                                                padding: '5px 7px',
                                                border: '1px solid rgba(123, 97, 255, 0.22)',
                                                borderRadius: '6px',
                                                cursor: 'pointer',
                                                fontSize: '0.75rem',
                                                textAlign: 'left',
                                                color: checked ? 'var(--primary)' : 'var(--text-primary)',
                                                backgroundColor: checked ? 'rgba(123, 97, 255, 0.14)' : 'rgba(123, 97, 255, 0.05)',
                                                fontWeight: 600,
                                                marginBottom: '2px'
                                              }}
                                            >
                                              <span
                                                style={{
                                                  width: '20px',
                                                  height: '20px',
                                                  borderRadius: '999px',
                                                  backgroundColor: checked ? 'var(--primary)' : 'rgba(123, 97, 255, 0.16)',
                                                  color: checked ? '#fff' : 'var(--primary)',
                                                  fontSize: '0.6rem',
                                                  fontWeight: 700,
                                                  display: 'inline-flex',
                                                  alignItems: 'center',
                                                  justifyContent: 'center',
                                                  flexShrink: 0
                                                }}
                                              >
                                                {initials || '?'}
                                              </span>
                                              <span style={{ flex: 1, minWidth: 0 }}>
                                                <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                  {s.name}
                                                </span>
                                                <span style={{ display: 'block', fontSize: '0.62rem', fontWeight: 500, color: 'var(--primary)', opacity: 0.85, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                  {s.reason}
                                                </span>
                                              </span>
                                              {checked && <Check size={13} style={{ flexShrink: 0, color: 'var(--primary)' }} />}
                                            </button>
                                          );
                                        })}
                                        {filteredRegularOptions.length > 0 && (
                                          <div style={{ height: '1px', backgroundColor: 'var(--border)', margin: '4px 2px' }} />
                                        )}
                                      </>
                                    )}
                                    {filteredSuggestions.length === 0 && filteredRegularOptions.length === 0 ? (
                                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', padding: '10px 6px', textAlign: 'center' }}>
                                        No matching POCs
                                      </div>
                                    ) : (
                                      filteredRegularOptions.map(m => {
                                        const checked = selectedPocs.some(s => s.toLowerCase() === m.name.toLowerCase());
                                        const initials = m.name
                                          .split(/\s+/)
                                          .filter(Boolean)
                                          .slice(0, 2)
                                          .map(part => part[0]?.toUpperCase() || '')
                                          .join('');
                                        return (
                                          <button
                                            key={m.name}
                                            type="button"
                                            onClick={() => togglePoc(m.name)}
                                            style={{
                                              width: '100%',
                                              display: 'flex',
                                              alignItems: 'center',
                                              gap: '8px',
                                              padding: '5px 7px',
                                              border: 'none',
                                              borderRadius: '6px',
                                              cursor: 'pointer',
                                              fontSize: '0.75rem',
                                              textAlign: 'left',
                                              color: checked ? 'var(--primary)' : 'var(--text-primary)',
                                              backgroundColor: checked ? 'rgba(123, 97, 255, 0.1)' : 'transparent',
                                              fontWeight: checked ? 600 : 500,
                                              transition: 'background-color 0.12s ease'
                                            }}
                                            onMouseEnter={(e) => {
                                              if (!checked) e.currentTarget.style.backgroundColor = 'var(--bg-hover, rgba(148,163,184,0.1))';
                                            }}
                                            onMouseLeave={(e) => {
                                              if (!checked) e.currentTarget.style.backgroundColor = 'transparent';
                                            }}
                                          >
                                            <span
                                              style={{
                                                width: '20px',
                                                height: '20px',
                                                borderRadius: '999px',
                                                backgroundColor: checked ? 'var(--primary)' : 'var(--background-alt, rgba(148,163,184,0.2))',
                                                color: checked ? '#fff' : 'var(--text-secondary)',
                                                fontSize: '0.6rem',
                                                fontWeight: 700,
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                flexShrink: 0
                                              }}
                                            >
                                              {initials || '?'}
                                            </span>
                                            <span style={{ flex: 1, minWidth: 0 }}>
                                              <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {m.name}
                                              </span>
                                              {m.email && (
                                                <span style={{ display: 'block', fontSize: '0.64rem', fontWeight: 400, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                  {m.email}
                                                </span>
                                              )}
                                            </span>
                                            {checked && <Check size={13} style={{ flexShrink: 0, color: 'var(--primary)' }} />}
                                          </button>
                                        );
                                      })
                                    )}
                                  </div>
                                </div>
                              )}

                              {canUserEdit && selectedPocs.length === 0 && unselectedSuggestions.length > 0 && !dismissedSuggestions[pocField] && (
                                <div style={{ marginTop: '4px', display: 'inline-flex', alignItems: 'center', gap: '2px', maxWidth: '124px' }}>
                                  <button
                                    type="button"
                                    onClick={() => togglePoc(unselectedSuggestions[0].name)}
                                    title={`Suggested (${unselectedSuggestions[0].reason}): Click to assign ${unselectedSuggestions[0].name}`}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '3px',
                                      padding: '1px 6px',
                                      borderRadius: '999px',
                                      border: '1px dashed rgba(123, 97, 255, 0.45)',
                                      backgroundColor: 'rgba(123, 97, 255, 0.06)',
                                      color: 'var(--primary)',
                                      fontSize: '0.62rem',
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                      maxWidth: '106px',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap'
                                    }}
                                  >
                                    <Sparkles size={9} style={{ flexShrink: 0 }} />
                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                      + {unselectedSuggestions[0].name.split(' ')[0]}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    title="Dismiss suggestion"
                                    onClick={() => setDismissedSuggestions(prev => ({ ...prev, [pocField]: true }))}
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      padding: '1px',
                                      cursor: 'pointer',
                                      color: 'var(--text-muted)',
                                      display: 'inline-flex',
                                      alignItems: 'center'
                                    }}
                                  >
                                    <X size={9} />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 2-COLUMN PROPERTIES GRID DASHBOARD */}
            <div className="premium-properties-dashboard">

              {/* PANEL 1: Lifecycle & Integration */}
              <div className="properties-panel" style={{ position: 'relative', zIndex: 30 }}>
                <h4 className="properties-panel-title">Lifecycle & Integration</h4>

                {/* Product Group */}
                <div className="property-row-flat">
                  <span className="premium-property-label" style={{ color: !item.product ? '#f97316' : undefined, fontWeight: !item.product ? '700' : undefined, whiteSpace: 'nowrap', flexShrink: 0 }}>
                    <Layers size={13} style={{ color: !item.product ? '#f97316' : undefined, flexShrink: 0 }} /> Product Group
                  </span>
                  <div className="premium-property-value" style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, justifyContent: 'flex-end' }}>
                    <div className={`premium-select-pill ${!item.product ? 'warning-highlight' : ''}`} style={{ minWidth: 0, maxWidth: '100%' }}>
                      <select
                        value={item.product || ''}
                        onChange={(e) => handleFieldUpdate('product', e.target.value)}
                        style={{ textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden', maxWidth: '130px' }}
                      >
                        <option value="">— Select Product Group —</option>
                        {productList.map(p => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                        {item.product && !productList.includes(item.product) && (
                          <option value={item.product}>{item.product}</option>
                        )}
                      </select>
                    </div>
                    {!item.product && (
                      <span className="animate-pulse" style={{ color: '#f97316', fontSize: '0.65rem', fontWeight: 'bold', whiteSpace: 'nowrap', flexShrink: 0 }}>Required</span>
                    )}
                  </div>
                </div>

                {/* Category */}
                <div className="property-row-flat">
                  <span className="premium-property-label">
                    <Tag size={13} /> Category
                  </span>
                  <div className="premium-property-value">
                    <div className="premium-select-pill" style={{ minWidth: 0, maxWidth: '100%' }}>
                      <select
                        value={item.category || ''}
                        onChange={(e) => handleFieldUpdate('category', e.target.value)}
                        style={{ textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden', maxWidth: '145px' }}
                      >
                        <option value="">— Select Category —</option>
                        {(configCategories || []).map((cat) => (
                          <option key={cat.id} value={cat.name}>{cat.name}</option>
                        ))}
                        {item.category && !(configCategories || []).some(c => c.name === item.category) && (
                          <option value={item.category}>{item.category}</option>
                        )}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Status */}
                <div className="property-row-flat">
                  <span className="premium-property-label">
                    <CheckSquare size={13} /> status
                  </span>
                  <div className="premium-property-value">
                    <StatusDropdown
                      value={item.status}
                      onChange={(val) => handleFieldUpdate('status', val)}
                      productStatuses={productStatuses}
                    />
                  </div>
                </div>

                {/* Coach LMS Status - Only for tickets synced from Coach LMS */}
                {isCoachLmsTicket && (
                  <div className="property-row-flat">
                    <span className="premium-property-label">
                      <RefreshCw size={13} /> Coach LMS Status
                    </span>
                    <div className="premium-property-value">
                      <StatusDropdown
                        value={item.coachlmsStatus || ''}
                        onChange={(val) => handleFieldUpdate('coachlmsStatus', val)}
                        productStatuses={currentCoachLmsStatuses}
                      />
                    </div>
                  </div>
                )}

                {/* Need Type - Only for Daily Needs */}
                {isDailyNeed && (
                  <div className="property-row-flat">
                    <span className="premium-property-label">
                      <Tag size={13} /> Need Type
                    </span>
                    <div className="premium-property-value">
                      <div className="premium-select-pill">
                        <select
                          value={item.type || 'Bug'}
                          onChange={(e) => handleFieldUpdate('type', e.target.value)}
                        >
                          <option value="Bug">Bug</option>
                          <option value="Improvement">Improvement</option>
                          <option value="New Feature">New Feature</option>
                          <option value="Enhancement">Enhancement</option>
                          <option value="Feature Gap">Feature Gap</option>
                          {item.type && !['Bug', 'Improvement', 'New Feature', 'Enhancement', 'Feature Gap'].includes(item.type) && (
                            <option value={item.type}>{item.type}</option>
                          )}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* ClickUp Task Link */}
                <div className="property-row-flat">
                  <span className="premium-property-label" style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
                    <Link size={13} style={{ flexShrink: 0 }} /> ClickUp Task
                    {item.taskLink && item.clickupCreatedBy && (
                      <span
                        title={`Created by ${item.clickupCreatedBy}`}
                        style={{ color: 'var(--text-muted)', fontWeight: 400, marginLeft: '4px' }}
                      >
                        ({item.clickupCreatedBy})
                      </span>
                    )}
                  </span>
                  <div className="premium-property-value" style={{ display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0, flex: 1, justifyContent: 'flex-end' }}>
                    <input
                      type="text"
                      style={{
                        color: 'var(--accent)',
                        minWidth: 0,
                        maxWidth: '120px',
                        flex: 1,
                        textAlign: 'right',
                        fontWeight: 500,
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden'
                      }}
                      placeholder="Empty Link"
                      onBlur={(e) => {
                        const val = e.target.value.trim();
                        if (val !== item.taskLink) {
                          handleFieldUpdate('taskLink', val);
                          if (val) {
                            handleSyncClickup(val);
                          }
                        }
                      }}
                      defaultValue={item.taskLink}
                    />
                    {item.taskLink ? (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', pointerEvents: 'auto', flexShrink: 0, marginLeft: '2px' }}>
                        <a href={item.taskLink} target="_blank" rel="noreferrer" title="Open ClickUp Task" style={{ display: 'inline-flex', alignItems: 'center' }}>
                          <ExternalLink size={11} style={{ color: 'var(--text-muted)' }} />
                        </a>
                        <button
                          onClick={handleCopyClickupLink}
                          title={copiedClickup ? "Copied!" : "Copy ClickUp Link"}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            padding: 0,
                            color: copiedClickup ? '#10b981' : 'var(--text-muted)',
                            transition: 'color 0.15s ease'
                          }}
                        >
                          {copiedClickup ? <Check size={11} /> : <Copy size={11} />}
                        </button>
                      </div>
                    ) : (
                      clickupApiKey && (
                        <button
                          type="button"
                          onClick={() => setIsCreateTaskModalOpen(true)}
                          style={{
                            background: 'rgba(123, 97, 255, 0.08)',
                            border: '1px solid rgba(123, 97, 255, 0.25)',
                            borderRadius: '4px',
                            color: '#7b61ff',
                            cursor: 'pointer',
                            fontSize: '0.65rem',
                            fontWeight: 600,
                            padding: '2px 8px',
                            marginLeft: '6px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '2px',
                            flexShrink: 0,
                            whiteSpace: 'nowrap',
                            transition: 'all 0.15s ease'
                          }}
                          title="Create this task directly on ClickUp"
                        >
                          <Plus size={10} /> Create
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* ClickUp Status */}
                {item.taskLink && (
                  <div className="property-row-flat">
                    <span className="premium-property-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <RefreshCw size={13} /> ClickUp Status
                      <span title="View ClickUp Status Change History" style={{ display: 'inline-flex', cursor: 'pointer', opacity: 0.6 }}>
                        <History
                          size={12}
                          onClick={() => setHistoryField({ name: 'clickupStatus', label: 'ClickUp Status' })}
                        />
                      </span>
                    </span>
                    <div className="premium-property-value" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span
                        className="premium-clickup-badge"
                        style={{
                          borderColor: getClickupStatusColor(item.clickupStatus),
                          color: getClickupStatusColor(item.clickupStatus),
                          fontSize: '0.675rem',
                          padding: '3px 8px',
                          width: 'auto',
                          minWidth: '70px',
                          textAlign: 'center',
                          fontWeight: 700,
                          borderRadius: '6px',
                          backgroundColor: 'var(--background)',
                          border: '1px solid',
                          display: 'inline-block'
                        }}
                      >
                        {item.clickupStatus || 'None'}
                      </span>
                      {item.clickupSubtasksCount !== undefined && item.clickupSubtasksCount > 0 && (
                        <span
                          onClick={() => setActiveSubtasksTaskLink(item.taskLink)}
                          style={{ fontSize: '0.75rem', color: 'var(--primary)', marginLeft: '4px', cursor: 'pointer', textDecoration: 'underline', fontWeight: 600 }}
                          title="Click to view subtasks breakdown"
                        >
                          ({item.clickupSubtasksCount} subtasks)
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSyncClickup(item.taskLink)}
                        disabled={isSyncing || !clickupApiKey}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: (isSyncing || !clickupApiKey) ? 'not-allowed' : 'pointer',
                          color: 'var(--text-muted)',
                          padding: '1px',
                          display: 'flex',
                          alignItems: 'center',
                          opacity: !clickupApiKey ? 0.3 : 1
                        }}
                        title={!clickupApiKey ? "Configure API Key in Settings to sync" : "Sync status with ClickUp"}
                      >
                        <RefreshCw size={11} style={{ animation: isSyncing ? 'spin 1s linear infinite' : 'none' }} />
                      </button>
                      {syncError && (
                        <span style={{ color: 'var(--danger)', display: 'inline-flex', alignItems: 'center', cursor: 'help' }} title={syncError}>
                          <AlertCircle size={11} />
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* ClickUp Assignee */}
                {item.taskLink && (
                  <div className="property-row-flat">
                    <span className="premium-property-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <User size={13} /> ClickUp Assignee
                      <span title="View ClickUp Assignee Change History" style={{ display: 'inline-flex', cursor: 'pointer', opacity: 0.6 }}>
                        <History
                          size={12}
                          onClick={() => setHistoryField({ name: 'clickupAssignee', label: 'ClickUp Assignee' })}
                        />
                      </span>
                    </span>
                    <div className="premium-property-value">
                      {item.clickupAssignee ? (
                        <div className="cu-tooltip-container" style={{ display: 'inline-flex', alignItems: 'center' }}>
                          <span style={{
                            fontSize: '0.8rem',
                            fontWeight: 500,
                            color: 'var(--text-primary)',
                            borderBottom: '1px dashed var(--text-muted)',
                            cursor: 'help'
                          }}>
                            {formatClickupAssignee(item.clickupAssignee)}
                          </span>
                          <span className="cu-tooltip-text" style={{ left: 'auto', right: '105%', transform: 'translateY(-50%) translateX(4px)' }}>
                            {item.clickupAssignee.split(',').map(s => s.trim()).join('\n')}
                          </span>
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Unassigned</span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* PANEL 2: Governance & Ownership */}
              <div className="properties-panel" style={{ position: 'relative', zIndex: 20 }}>
                <h4 className="properties-panel-title">Governance & Ownership</h4>

                {/* Assignees */}
                <div className="property-row-flat">
                  <span className="premium-property-label" style={{ display: 'flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap', flexShrink: 0 }}>
                    <User size={13} style={{ flexShrink: 0 }} /> assignees
                    <span title="View Change History" style={{ display: 'inline-flex', flexShrink: 0 }}>
                      <History
                        size={12}
                        style={{ cursor: 'pointer', opacity: 0.6 }}
                        onClick={() => setHistoryField({ name: 'poc', label: 'POC Owner' })}
                      />
                    </span>
                  </span>
                  <div className="premium-property-value" style={{ display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0, justifyContent: 'flex-end' }}>
                    <div className="premium-select-pill" style={{ paddingLeft: '4px', minWidth: 0, flexShrink: 1 }}>
                      <div
                        className="clickup-avatar-circle"
                        style={{
                          backgroundColor: getAssigneeColor(item.poc),
                          width: '18px',
                          height: '18px',
                          borderRadius: '50%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          color: 'white',
                          flexShrink: 0
                        }}
                      >
                        {getInitials(item.poc)}
                      </div>
                      <select
                        value={item.poc || ''}
                        onChange={(e) => handleFieldUpdate('poc', e.target.value)}
                        style={{ flex: 1, minWidth: 0, textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden' }}
                      >
                        <option value="">— Select POC —</option>
                        {pocList.map(p => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                        {item.poc && !pocList.includes(item.poc) && (
                          <option value={item.poc}>{item.poc}</option>
                        )}
                      </select>
                    </div>
                    {item.poc && (
                      <span
                        style={{
                          fontSize: '0.625rem',
                          backgroundColor: 'var(--primary-glow)',
                          border: '1px solid var(--primary-border)',
                          borderRadius: '10px',
                          padding: '2px 6px',
                          color: 'var(--primary)',
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                          flexShrink: 0
                        }}
                        title="Total active tasks managed by this POC"
                      >
                        {pocActiveTaskCounts[item.poc] || 0} active
                      </span>
                    )}
                  </div>
                </div>

                {/* Blockers */}
                <div className="property-row-flat">
                  <span className="premium-property-label" style={{ color: activeBlockers.length > 0 ? 'var(--danger)' : 'var(--text-muted)' }}>
                    <AlertCircle size={13} /> blockers
                  </span>
                  <div className="premium-property-value">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDiscussionTab('local');
                        setTimeout(() => {
                          blockerInputRef.current?.focus();
                        }, 50);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        background: activeBlockers.length > 0 ? 'rgba(239, 68, 68, 0.1)' : 'transparent',
                        border: activeBlockers.length > 0 ? '1px solid rgba(239, 68, 68, 0.35)' : '1px solid var(--border-light)',
                        borderRadius: '6px',
                        padding: '3px 8px',
                        fontSize: '0.725rem',
                        fontWeight: 700,
                        color: activeBlockers.length > 0 ? 'var(--danger, #ef4444)' : blockersList.length > 0 ? '#10b981' : 'var(--text-muted)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                      title="Manage blockers in Discussion Area"
                    >
                      {activeBlockers.length > 0 ? (
                        <>
                          <AlertTriangle size={12} />
                          <span>{activeBlockers.length} active {activeBlockers.length === 1 ? 'blocker' : 'blockers'}</span>
                        </>
                      ) : blockersList.length > 0 ? (
                        <>
                          <Check size={12} />
                          <span>All {blockersList.length} resolved</span>
                        </>
                      ) : (
                        <span>+ Add blocker</span>
                      )}
                    </button>
                  </div>
                </div>

                {/* Stakeholder Verified */}
                <div className="property-row-flat">
                  <span className="premium-property-label">
                    <CheckSquare size={13} /> Stakeholder verified
                  </span>
                  <div className="premium-property-value">
                    <label
                      className="premium-toggle-wrapper"
                      style={{ opacity: isCurrentUserAdmin ? 1 : 0.6, cursor: isCurrentUserAdmin ? 'pointer' : 'not-allowed' }}
                      title={isCurrentUserAdmin ? 'Toggle verification status' : 'Only admins can toggle verification status'}
                    >
                      <input
                        type="checkbox"
                        className="premium-toggle-checkbox"
                        checked={item.tarunSirApproval}
                        disabled={!isCurrentUserAdmin}
                        onChange={(e) => handleFieldUpdate('tarunSirApproval', e.target.checked)}
                      />
                      <span className="premium-toggle-slider" />
                    </label>
                  </div>
                </div>

                {/* Super Priority */}
                <div className="property-row-flat">
                  <span className="premium-property-label">
                    <Star size={13} /> Super Priority
                  </span>
                  <div className="premium-property-value">
                    <label className="premium-toggle-wrapper">
                      <input
                        type="checkbox"
                        className="premium-toggle-checkbox"
                        checked={item.raisedByTarunSir}
                        onChange={(e) => handleFieldUpdate('raisedByTarunSir', e.target.checked)}
                      />
                      <span className="premium-toggle-slider" />
                    </label>
                  </div>
                </div>

                {/* Priority */}
                <div className="property-row-flat">
                  <span className="premium-property-label">
                    <Flag size={13} /> priority
                  </span>
                  <div className="premium-property-value">
                    <div className="premium-select-pill">
                      <Flag size={11} fill={getPriorityFlagColor(item.priority)} color={getPriorityFlagColor(item.priority)} style={{ marginRight: '2px' }} />
                      <select
                        value={item.priority || ''}
                        onChange={(e) => handleFieldUpdate('priority', e.target.value as any)}
                      >
                        <option value="">— Select Priority —</option>
                        <option value="P0">P0 (Critical)</option>
                        <option value="P1">P1 (High)</option>
                        <option value="P2">P2 (Medium)</option>
                        <option value="P3">P3 (Normal)</option>
                        <option value="P4">P4 (Low)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* PANEL 3: Release & Enablement */}
              <div className="properties-panel" style={{ position: 'relative', zIndex: 10 }}>
                <h4 className="properties-panel-title">Release & Enablement</h4>

                {/* Conduct Demo */}
                <div className="property-row-flat">
                  <span className="premium-property-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Presentation size={13} /> Conduct Demo
                  </span>
                  <div className="premium-property-value">
                    <label className="premium-toggle-wrapper">
                      <input
                        type="checkbox"
                        className="premium-toggle-checkbox"
                        checked={!!item.conductDemo}
                        onChange={(e) => handleFieldUpdate('conductDemo', e.target.checked)}
                      />
                      <span className="premium-toggle-slider" />
                    </label>
                  </div>
                </div>

                {/* Required Support Docs */}
                <div className="property-row-flat">
                  <span className="premium-property-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <FileText size={13} /> Required Support Docs
                  </span>
                  <div className="premium-property-value">
                    <label className="premium-toggle-wrapper">
                      <input
                        type="checkbox"
                        className="premium-toggle-checkbox"
                        checked={!!item.supportDocsRequired}
                        onChange={(e) => handleFieldUpdate('supportDocsRequired', e.target.checked)}
                      />
                      <span className="premium-toggle-slider" />
                    </label>
                  </div>
                </div>

                {/* Support Documentation (visible when supportDocsRequired is ON) */}
                {item.supportDocsRequired && (
                  <div style={{
                    marginTop: '0.25rem',
                    marginBottom: '0.25rem',
                    padding: '0.75rem',
                    background: 'var(--background-alt, rgba(255, 255, 255, 0.02))',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem',
                    minWidth: 0,
                    width: '100%',
                    boxSizing: 'border-box',
                    overflow: 'hidden'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minWidth: 0 }}>
                      <span className="premium-property-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', margin: 0, fontWeight: 700, minWidth: 0 }}>
                        <FileText size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} /> Support Documents
                      </span>
                      {getSupportDocs(item).length > 0 && (
                        <span style={{
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--primary-glow)',
                          color: 'var(--primary)',
                          border: '1px solid var(--primary-border)',
                          flexShrink: 0
                        }}>
                          {getSupportDocs(item).length}
                        </span>
                      )}
                    </div>

                    {/* List of existing docs */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '180px', overflowY: 'auto', minWidth: 0, paddingRight: '2px' }}>
                      {getSupportDocs(item).length === 0 ? (
                        <div style={{ fontSize: '0.725rem', color: 'var(--text-muted)', fontStyle: 'italic', padding: '4px 0' }}>
                          No documents added yet. Add one below.
                        </div>
                      ) : (
                        getSupportDocs(item).map((doc) => (
                          <div
                            key={doc.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '6px',
                              padding: '5px 8px',
                              background: 'var(--card-bg, var(--panel-bg))',
                              border: '1px solid var(--border-light)',
                              borderRadius: '6px',
                              minWidth: 0,
                              width: '100%',
                              boxSizing: 'border-box'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0, flex: 1, overflow: 'hidden' }}>
                              <FileText size={11} style={{ color: 'var(--primary)', flexShrink: 0, opacity: 0.8 }} />
                              <a
                                href={doc.link.startsWith('http') ? doc.link : `https://${doc.link}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                  color: 'var(--primary)',
                                  textDecoration: 'none',
                                  fontSize: '0.75rem',
                                  fontWeight: 650,
                                  minWidth: 0,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap'
                                }}
                                title={`${doc.name}: ${doc.link}`}
                              >
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc.name || 'Document'}</span>
                                <ExternalLink size={10} style={{ opacity: 0.7, flexShrink: 0 }} />
                              </a>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const fullLink = doc.link.startsWith('http') ? doc.link : `https://${doc.link}`;
                                  navigator.clipboard.writeText(fullLink);
                                  setCopiedDocId(doc.id);
                                  setTimeout(() => setCopiedDocId(null), 2000);
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  cursor: 'pointer',
                                  color: copiedDocId === doc.id ? '#10b981' : 'var(--text-muted)',
                                  padding: '3px',
                                  borderRadius: '4px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  transition: 'color 0.15s ease'
                                }}
                                title={copiedDocId === doc.id ? "Copied!" : "Copy link"}
                              >
                                {copiedDocId === doc.id ? <Check size={12} /> : <Copy size={12} />}
                              </button>

                              {canUserEdit && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDocFromProduct(doc.id)}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    color: '#ef4444',
                                    padding: '3px',
                                    borderRadius: '4px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    opacity: 0.8,
                                    transition: 'opacity 0.15s ease'
                                  }}
                                  onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
                                  onMouseLeave={(e) => e.currentTarget.style.opacity = '0.8'}
                                  title="Delete document"
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Add new doc inline */}
                    {canUserEdit && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '4px', paddingTop: '6px', borderTop: '1px solid var(--border-light)', minWidth: 0, width: '100%', boxSizing: 'border-box' }}>
                        <input
                          type="text"
                          placeholder="Document Name (e.g. User Guide)"
                          value={newDocName}
                          onChange={(e) => setNewDocName(e.target.value)}
                          style={{
                            width: '100%',
                            minWidth: 0,
                            boxSizing: 'border-box',
                            fontSize: '0.725rem',
                            padding: '5px 8px',
                            borderRadius: '5px',
                            border: '1px solid var(--border)',
                            background: 'var(--background)',
                            color: 'var(--text-primary)',
                            outline: 'none'
                          }}
                        />
                        <div style={{ display: 'flex', gap: '4px', width: '100%', minWidth: 0 }}>
                          <input
                            type="text"
                            placeholder="Link (https://...)"
                            value={newDocLink}
                            onChange={(e) => setNewDocLink(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddDocToProduct();
                              }
                            }}
                            style={{
                              flex: 1,
                              minWidth: 0,
                              boxSizing: 'border-box',
                              fontSize: '0.725rem',
                              padding: '5px 8px',
                              borderRadius: '5px',
                              border: '1px solid var(--border)',
                              background: 'var(--background)',
                              color: 'var(--text-primary)',
                              outline: 'none'
                            }}
                          />
                          <button
                            type="button"
                            onClick={handleAddDocToProduct}
                            disabled={!newDocLink.trim()}
                            style={{
                              padding: '4px 10px',
                              fontSize: '0.7rem',
                              fontWeight: 650,
                              borderRadius: '5px',
                              border: '1px solid var(--primary)',
                              background: 'var(--primary)',
                              color: '#fff',
                              cursor: newDocLink.trim() ? 'pointer' : 'not-allowed',
                              opacity: newDocLink.trim() ? 1 : 0.6,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '2px',
                              flexShrink: 0,
                              whiteSpace: 'nowrap'
                            }}
                          >
                            <Plus size={11} /> Add
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Notification Sent */}
                <div className="property-row-flat">
                  <span className="premium-property-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Mail size={13} /> Notification Sent
                  </span>
                  <div className="premium-property-value">
                    <label className="premium-toggle-wrapper">
                      <input
                        type="checkbox"
                        className="premium-toggle-checkbox"
                        checked={!!item.notificationSent}
                        onChange={(e) => handleFieldUpdate('notificationSent', e.target.checked)}
                      />
                      <span className="premium-toggle-slider" />
                    </label>
                  </div>
                </div>
              </div>

            </div>



            {/* Description card */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: '0.25rem', margin: '0 0 0.5rem 0' }}>
                <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em', margin: 0 }}>
                  Description
                </p>
                {descSaveStatus === 'pending' && (
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Saving...</span>
                )}
                {descSaveStatus === 'saved' && (
                  <span style={{ fontSize: '0.68rem', color: '#10b981', fontWeight: 600 }}>Saved ✓</span>
                )}
              </div>
              <RichTextEditor
                value={descriptionDraft}
                itemId={item.id}
                featureName={item.feature || ''}
                onChange={(newValue) => {
                  setDescriptionDraft(newValue);
                  handleFieldUpdateRef.current = handleFieldUpdate;
                  if (newValue === (item.description || '') && !pendingDescRef.current) return;
                  if (descSaveTimerRef.current) clearTimeout(descSaveTimerRef.current);
                  pendingDescRef.current = { id: item.id, value: newValue };
                  setDescSaveStatus('pending');
                  descSaveTimerRef.current = setTimeout(() => {
                    descSaveTimerRef.current = null;
                    const pending = pendingDescRef.current;
                    pendingDescRef.current = null;
                    if (pending && pending.value !== (item.description || '')) {
                      handleFieldUpdate('description', pending.value);
                    }
                    setDescSaveStatus('saved');
                  }, 800);
                }}
                placeholder="Enter feature description..."
                canEdit={canUserEdit}
              />
            </div>

            {isProject && (
              <>
                <hr style={{ border: 'none', borderTop: '1px solid var(--border)' }} />
                <AttendeeFeedbackDetails itemId={realProjectId} category="student-projects" />
              </>
            )}

          </div>
        </div>

        {/* RIGHT COLUMN: Pinned Chat / Discussion sidebar */}
        <div
          className={`product-detail-discussion ${isChatCollapsed ? 'is-collapsed' : 'is-open'}`}
          style={{
            width: isChatCollapsed ? '0px' : '380px',
            minWidth: isChatCollapsed ? '0px' : '340px',
            flexShrink: 0,
            height: '100%',
            minHeight: 0,
            overflow: isChatCollapsed ? 'hidden' : 'visible',
            opacity: isChatCollapsed ? 0 : 1,
            pointerEvents: isChatCollapsed ? 'none' : 'auto',
            transition: 'width 0.25s cubic-bezier(0.4, 0, 0.2, 1), min-width 0.25s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.2s ease',
            position: 'relative'
          }}
        >
          {/* EXPANDED COLLAPSE TAB HANDLE */}
          {!isChatCollapsed && (
            <button
              type="button"
              onClick={toggleChatCollapse}
              className="drawer-chat-toggle-tab expanded"
              title="Hide Discussion & Comments"
              aria-label="Hide Discussion & Comments"
            >
              <ChevronRight size={13} />
            </button>
          )}

          <div className="premium-discussion-sidebar" style={{ width: '100%', height: '100%' }}>
            <div className="discussion-sidebar-header" style={{ flexDirection: 'column', gap: '8px', alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', borderBottom: '1px solid var(--border-light)', width: '100%', paddingBottom: '4px' }}>
                <button
                  type="button"
                  onClick={() => setActiveDiscussionTab('local')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: activeDiscussionTab === 'local' ? 'var(--primary)' : 'var(--text-muted)',
                    fontWeight: 750,
                    fontSize: '0.775rem',
                    cursor: 'pointer',
                    paddingBottom: '6px',
                    borderBottom: activeDiscussionTab === 'local' ? '2px solid var(--primary)' : '2px solid transparent',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    outline: 'none'
                  }}
                >
                  <span>Discussion ({comments.filter((c: any) => c.itemId === item.id).length})</span>
                  {activeBlockers.length > 0 && (
                    <span style={{
                      backgroundColor: 'rgba(239, 68, 68, 0.15)',
                      border: '1px solid rgba(239, 68, 68, 0.35)',
                      color: 'var(--danger, #ef4444)',
                      borderRadius: '10px',
                      padding: '1px 6px',
                      fontSize: '0.625rem',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px'
                    }}>
                      <AlertCircle size={10} />
                      {activeBlockers.length} {activeBlockers.length === 1 ? 'blocker' : 'blockers'}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (item.taskLink) {
                      setActiveDiscussionTab('clickup');
                    }
                  }}
                  disabled={!item.taskLink}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: !item.taskLink
                      ? 'var(--text-muted)'
                      : activeDiscussionTab === 'clickup'
                        ? 'var(--primary)'
                        : 'var(--text-secondary)',
                    fontWeight: 750,
                    fontSize: '0.775rem',
                    cursor: item.taskLink ? 'pointer' : 'not-allowed',
                    opacity: !item.taskLink ? 0.4 : 1,
                    paddingBottom: '6px',
                    borderBottom: activeDiscussionTab === 'clickup' ? '2px solid var(--primary)' : '2px solid transparent',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    outline: 'none'
                  }}
                  title={!item.taskLink ? "Link a ClickUp task to enable ClickUp Comments" : ""}
                >
                  ClickUp Comments {item.taskLink && `(${clickupComments.length})`}
                </button>

                <button
                  type="button"
                  onClick={toggleChatCollapse}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-muted)',
                    padding: '3px 5px',
                    borderRadius: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    marginLeft: 'auto',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = 'var(--text-primary)';
                    e.currentTarget.style.backgroundColor = 'var(--panel-bg-alt)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = 'var(--text-muted)';
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                  title="Hide chat window"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            {activeDiscussionTab === 'local' ? (
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                {/* PREMIUM INLINE BLOCKERS */}
                <div style={{
                  padding: '10px 14px',
                  background: 'var(--panel-bg-alt, rgba(0, 0, 0, 0.02))',
                  borderBottom: '1px solid var(--border-light)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  flexShrink: 0
                }}>
                  {/* Header */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <AlertCircle size={13} style={{ color: activeBlockers.length > 0 ? '#ef4444' : 'var(--text-muted)' }} />
                      <span style={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        color: activeBlockers.length > 0 ? 'var(--text-primary)' : 'var(--text-secondary)'
                      }}>
                        Blockers
                      </span>
                      {activeBlockers.length > 0 ? (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '999px',
                          backgroundColor: 'rgba(239, 68, 68, 0.1)',
                          color: '#ef4444',
                          border: '1px solid rgba(239, 68, 68, 0.2)'
                        }}>
                          <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#ef4444' }} />
                          {activeBlockers.length} active
                        </span>
                      ) : blockersList.length > 0 ? (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '999px',
                          backgroundColor: 'rgba(16, 185, 129, 0.1)',
                          color: '#10b981',
                          border: '1px solid rgba(16, 185, 129, 0.2)'
                        }}>
                          <Check size={10} strokeWidth={3} />
                          All resolved
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Blockers list */}
                  {blockersList.length > 0 && (
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '5px',
                      maxHeight: '160px',
                      overflowY: 'auto',
                      paddingRight: '2px'
                    }}>
                      {blockersList.map(b => (
                        <div
                          key={b.id}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            justifyContent: 'space-between',
                            gap: '8px',
                            padding: '6px 8px',
                            borderRadius: '6px',
                            backgroundColor: b.resolved ? 'transparent' : 'rgba(239, 68, 68, 0.04)',
                            border: b.resolved ? '1px dashed var(--border-light)' : '1px solid rgba(239, 68, 68, 0.22)',
                            borderLeft: b.resolved ? '3px solid #10b981' : '3px solid #ef4444',
                            opacity: b.resolved ? 0.72 : 1,
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', flex: 1, minWidth: 0 }}>
                            {/* Custom rounded checkbox */}
                            <button
                              type="button"
                              onClick={() => handleToggleResolveBlocker(b.id)}
                              title={b.resolved ? 'Mark as active blocker' : 'Mark as resolved'}
                              style={{
                                width: '15px',
                                height: '15px',
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                flexShrink: 0,
                                marginTop: '1.5px',
                                transition: 'all 0.15s ease',
                                backgroundColor: b.resolved ? '#10b981' : 'var(--background)',
                                border: b.resolved ? '1.5px solid #10b981' : '1.5px solid rgba(239, 68, 68, 0.6)',
                                padding: 0
                              }}
                            >
                              {b.resolved && <Check size={10} strokeWidth={3.5} color="#ffffff" />}
                            </button>

                            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                              <span
                                title={b.text}
                                style={{
                                  fontSize: '0.74rem',
                                  lineHeight: '1.4',
                                  color: b.resolved ? 'var(--text-muted)' : 'var(--text-primary)',
                                  textDecoration: b.resolved ? 'line-through' : 'none',
                                  wordBreak: 'break-word',
                                  overflowWrap: 'anywhere',
                                  whiteSpace: 'pre-wrap',
                                  fontWeight: b.resolved ? 400 : 500
                                }}
                              >
                                {b.text}
                              </span>
                              {b.resolved && b.resolvedBy ? (
                                <span style={{ fontSize: '0.62rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                  Resolved by {b.resolvedBy}
                                </span>
                              ) : b.createdBy ? (
                                <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                                  by {b.createdBy}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteBlocker(b.id)}
                            title="Delete blocker"
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--text-muted)',
                              cursor: 'pointer',
                              padding: '2px 4px',
                              borderRadius: '4px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: 0.35,
                              transition: 'all 0.15s ease',
                              flexShrink: 0,
                              marginTop: '1px'
                            }}
                            onMouseEnter={e => {
                              e.currentTarget.style.opacity = '1';
                              e.currentTarget.style.color = '#ef4444';
                              e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
                            }}
                            onMouseLeave={e => {
                              e.currentTarget.style.opacity = '0.35';
                              e.currentTarget.style.color = 'var(--text-muted)';
                              e.currentTarget.style.backgroundColor = 'transparent';
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Seamless Linear-style input */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      backgroundColor: 'var(--input-bg, var(--background))',
                      border: '1px solid var(--border-light)',
                      borderRadius: '6px',
                      padding: '4px 8px',
                      transition: 'border-color 0.2s, box-shadow 0.2s'
                    }}
                    onFocusCapture={e => {
                      e.currentTarget.style.borderColor = '#ef4444';
                      e.currentTarget.style.boxShadow = '0 0 0 2px rgba(239, 68, 68, 0.12)';
                    }}
                    onBlurCapture={e => {
                      e.currentTarget.style.borderColor = 'var(--border-light)';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                    <Plus size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    <input
                      ref={blockerInputRef}
                      type="text"
                      placeholder="Add a blocker... (press Enter)"
                      value={newBlockerText}
                      onChange={(e) => setNewBlockerText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddBlocker();
                        }
                      }}
                      style={{
                        flex: 1,
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        fontSize: '0.74rem',
                        color: 'var(--text-primary)',
                        padding: '2px 0'
                      }}
                    />
                    {newBlockerText.trim() && (
                      <button
                        type="button"
                        onClick={() => handleAddBlocker()}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          backgroundColor: '#ef4444',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '4px',
                          padding: '2px 8px',
                          fontSize: '0.675rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          transition: 'background-color 0.15s'
                        }}
                        onMouseEnter={e => (e.currentTarget.style.backgroundColor = '#dc2626')}
                        onMouseLeave={e => (e.currentTarget.style.backgroundColor = '#ef4444')}
                      >
                        <span>Add</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Comments list */}
                <div className="discussion-messages-container" style={{ flex: 1, overflowY: 'auto' }}>
                  {(() => {
                    const taskComments = comments.filter((c: any) => c.itemId === item.id);
                    return taskComments.length === 0 ? (
                      <div style={{
                        padding: '1.5rem',
                        background: 'var(--background-alt)',
                        borderRadius: '8px',
                        border: '1px dashed var(--border-light)',
                        color: 'var(--text-muted)',
                        fontSize: '0.775rem',
                        textAlign: 'center',
                        margin: 'auto 0'
                      }}>
                        No comments yet on this task.
                      </div>
                    ) : (
                      taskComments.map((comment: any) => {
                        const isBlockerComment = comment.isBlocker || (comment.content && comment.content.toLowerCase().includes('blocker'));
                        const isAuthor = currentUser && (currentUser.name === comment.authorName || currentUser.email === comment.authorEmail);
                        return (
                          <div
                            key={comment.id}
                            className="discussion-message-card"
                            style={{
                              borderLeft: isBlockerComment ? '3px solid #ef4444' : '3px solid var(--primary)',
                              backgroundColor: isBlockerComment ? 'rgba(239, 68, 68, 0.03)' : 'var(--card-bg, var(--panel-bg))',
                              fontFamily: 'var(--font-family-base)'
                            }}
                          >
                            <div className="discussion-message-header">
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <div
                                  className="clickup-avatar-circle"
                                  style={{
                                    backgroundColor: getAssigneeColor(comment.authorName),
                                    width: '18px',
                                    height: '18px',
                                    borderRadius: '50%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '0.6rem',
                                    fontWeight: 700,
                                    color: 'white',
                                    flexShrink: 0
                                  }}
                                >
                                  {getInitials(comment.authorName)}
                                </div>
                                <span className="discussion-message-author" style={{ fontFamily: 'var(--font-family-base)', color: 'var(--text-primary)', fontWeight: 650 }}>
                                  {comment.authorName}
                                </span>
                                {isBlockerComment && (
                                  <span style={{
                                    fontSize: '0.6rem',
                                    fontWeight: 700,
                                    color: '#ef4444',
                                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                    border: '1px solid rgba(239, 68, 68, 0.25)',
                                    borderRadius: '4px',
                                    padding: '1px 5px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '2px'
                                  }}>
                                    <AlertCircle size={9} /> Blocker
                                  </span>
                                )}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span className="discussion-message-time" style={{ fontFamily: 'var(--font-family-base)', fontSize: '0.675rem' }}>
                                  {new Date(comment.createdAt).toLocaleDateString('default', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                </span>
                                {(canUserEdit || isAuthor) && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const ok = await confirm('Delete Comment', 'Are you sure you want to delete this comment?');
                                      if (ok) {
                                        deleteComment(comment.id);
                                      }
                                    }}
                                    title="Delete comment"
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      cursor: 'pointer',
                                      color: 'var(--text-muted)',
                                      padding: '2px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      opacity: 0.45,
                                      transition: 'opacity 0.15s, color 0.15s'
                                    }}
                                    onMouseEnter={e => {
                                      e.currentTarget.style.opacity = '1';
                                      e.currentTarget.style.color = '#ef4444';
                                    }}
                                    onMouseLeave={e => {
                                      e.currentTarget.style.opacity = '0.45';
                                      e.currentTarget.style.color = 'var(--text-muted)';
                                    }}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="discussion-message-content" style={{ fontFamily: 'var(--font-family-base)', fontSize: '0.8rem', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                              {linkifyText(comment.content || '')}
                            </div>
                          </div>
                        );
                      })
                    );
                  })()}
                </div>

                {/* Add comment textarea */}
                <div className="discussion-input-area">
                  <textarea
                    ref={commentTextareaRef}
                    className="discussion-textarea"
                    placeholder="Post a reply..."
                    value={newCommentText}
                    onChange={(e) => setNewCommentText(e.target.value)}
                    rows={2}
                  />
                  {commentError && (
                    <span style={{ fontSize: '0.725rem', color: 'var(--danger, #ef4444)' }}>
                      {commentError}
                    </span>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '6px' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.7rem', cursor: 'pointer', color: postAsBlocker ? 'var(--danger, #ef4444)' : 'var(--text-muted)', fontWeight: postAsBlocker ? 700 : 500, userSelect: 'none' }}>
                      <input
                        type="checkbox"
                        checked={postAsBlocker}
                        onChange={(e) => setPostAsBlocker(e.target.checked)}
                        style={{ cursor: 'pointer', accentColor: '#ef4444' }}
                      />
                      <AlertCircle size={11} style={{ color: postAsBlocker ? '#ef4444' : 'currentColor' }} />
                      <span>Flag as Blocker</span>
                    </label>
                    <button
                      onClick={handlePostComment}
                      disabled={isPostingComment || !newCommentText.trim()}
                      className="btn btn-primary discussion-submit-btn"
                    >
                      {isPostingComment ? 'Posting...' : 'Post Reply'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* ClickUp Comments list */}
                <div className="discussion-messages-container">
                  {loadingCuComments ? (
                    <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', margin: 'auto 0' }}>
                      <RefreshCw size={18} style={{ animation: 'spin 1s linear infinite' }} />
                      <div>Loading comments from ClickUp...</div>
                    </div>
                  ) : cuCommentError ? (
                    <div style={{ color: 'var(--danger)', padding: '1rem', textAlign: 'center', fontSize: '0.75rem' }}>
                      {cuCommentError}
                    </div>
                  ) : clickupComments.length === 0 ? (
                    <div style={{
                      padding: '1.5rem',
                      background: 'var(--background-alt)',
                      borderRadius: '8px',
                      border: '1px dashed var(--border-light)',
                      color: 'var(--text-muted)',
                      fontSize: '0.775rem',
                      textAlign: 'center',
                      margin: 'auto 0'
                    }}>
                      No ClickUp comments found on this task.
                    </div>
                  ) : (
                    clickupComments.map((comment: any) => {
                      const cuDate = comment.date ? new Date(Number(comment.date)) : new Date();
                      return (
                        <div key={comment.id} className="discussion-message-card" style={{ borderLeft: '3px solid #7b61ff' }}>
                          <div className="discussion-message-header">
                            <span className="discussion-message-author" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: '16px',
                                height: '16px',
                                borderRadius: '50%',
                                fontSize: '0.55rem',
                                fontWeight: 700,
                                backgroundColor: comment.user?.color || '#7b61ff',
                                color: '#fff',
                                marginRight: '2px'
                              }}>
                                {comment.user?.initials || 'CU'}
                              </span>
                              {comment.user?.username || 'ClickUp User'}
                            </span>
                            <span className="discussion-message-time">
                              {cuDate.toLocaleDateString('default', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <div className="discussion-message-content" style={{ whiteSpace: 'pre-wrap' }}>
                            {(() => {
                              if (Array.isArray(comment.comment) && comment.comment.length > 0) {
                                return comment.comment.map((part: any, idx: number) => {
                                  if (!part) return null;
                                  const embedUrl = part.bookmark?.url || part.frame?.url || part.attachment?.url;
                                  if (embedUrl) {
                                    const label = part.bookmark?.title || part.frame?.title || part.attachment?.title || embedUrl;
                                    return (
                                      <div key={idx} style={{ margin: '4px 0' }}>
                                        <a
                                          href={embedUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '5px',
                                            padding: '4px 8px',
                                            borderRadius: '6px',
                                            border: '1px solid var(--border)',
                                            backgroundColor: 'var(--background-alt)',
                                            color: 'var(--primary)',
                                            fontSize: '0.76rem',
                                            fontWeight: 600,
                                            textDecoration: 'none',
                                            maxWidth: '100%',
                                            wordBreak: 'break-all'
                                          }}
                                        >
                                          <ExternalLink size={12} style={{ flexShrink: 0 }} />
                                          <span>{label}</span>
                                        </a>
                                      </div>
                                    );
                                  }
                                  if (part.type === 'tag' && part.user?.username) {
                                    return (
                                      <span key={idx} style={{ color: 'var(--primary)', fontWeight: 600 }}>
                                        @{part.user.username}
                                      </span>
                                    );
                                  }
                                  const rawText = typeof part.text === 'string' ? part.text : '';
                                  if (!rawText) return null;
                                  if (part.attributes?.link) {
                                    return (
                                      <a
                                        key={idx}
                                        href={part.attributes.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        style={{ color: 'var(--primary)', textDecoration: 'underline', wordBreak: 'break-all' }}
                                      >
                                        {rawText}
                                      </a>
                                    );
                                  }
                                  return <React.Fragment key={idx}>{linkifyText(rawText)}</React.Fragment>;
                                });
                              }
                              let text = comment.comment_text || '';
                              if (text.startsWith('undefined')) {
                                text = text.slice(9);
                              }
                              return linkifyText(text);
                            })()}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>

      </div>

      {historyField && (
        <FieldHistoryModal
          itemId={item.id}
          fieldName={historyField.name}
          fieldLabel={historyField.label}
          onClose={() => setHistoryField(null)}
        />
      )}
      <CreateClickupTaskModal
        isOpen={isCreateTaskModalOpen}
        onClose={() => setIsCreateTaskModalOpen(false)}
        featureTitle={item.feature || `Task #${item.id}`}
        featureDesc={item.description || item.notes || ''}
        onTaskCreated={(taskUrl, taskStatus, taskAssignee, createdBy) => {
          const creatorName = createdBy || currentUser?.name || '';
          onUpdate(item.id, {
            taskLink: taskUrl,
            clickupStatus: taskStatus,
            clickupAssignee: taskAssignee,
            clickupSubtasksCount: 0,
            ...(creatorName ? { clickupCreatedBy: creatorName } : {})
          });
        }}
      />

      {/* COLLAPSED EXPAND TAB HANDLE (Pinned flush to the very end of the drawer) */}
      {isChatCollapsed && (
        <button
          type="button"
          onClick={toggleChatCollapse}
          className="drawer-chat-toggle-tab collapsed"
          title="Show Discussion & Comments"
          aria-label="Show Discussion & Comments"
        >
          <ChevronLeft size={16} />
          {(comments.filter((c: any) => c.itemId === item.id).length > 0 || (item.taskLink && clickupComments.length > 0)) && (
            <span className="drawer-chat-toggle-badge">
              {comments.filter((c: any) => c.itemId === item.id).length + (item.taskLink ? clickupComments.length : 0)}
            </span>
          )}
        </button>
      )}
    </div>
  );
};