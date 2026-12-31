import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { AlertCircle, CheckCircle, Info } from 'lucide-react';
import { triggerReleaseConfetti } from '../utils/confetti';
import { setWorkingScheduleConfig, type HolidayEntry } from '../components/common/tableUtils';
import {
  toDisplayTaskId,
  resolveTaskIdParam,
  getUrlParamForTab,
  resolveValidTabParam
} from '../constants/tabs';
import type {
  ProductItem,
  PlanItem,
  StudentProject,
  AMASession,
  StudentMeeting,
  AdminCall,
  TarunSirMeeting,
  StakeholderTabConfig,
  StakeholderMeeting,
  WorkspaceSummary,
  WorkspaceInvite,
  AppNotification,
  ContentItem,
  DailyIssue,
  FeatureAdoption,
  Campaign,
  ConfigSpeaker,
  ConfigProductGroup,
  ConfigStatus,
  ConfigOrganization,
  ConfigCategory,
  ConfigProgram,
  ConfigCohort,
  FeedbackFormConfig,
  FeedbackSubmission,
  TeamContact,
  ProgramCohortRow,
  DirectoryContact,
  RepoTab,
  RepoDoc,
  Challenge,
  StickyNote
} from '../types';

import {
  initialSpeakers,
  initialProductGroups,
  initialStatuses,
  initialCategories,
  initialPrograms,
  initialCohorts,
  initialTeamContacts,
  initialProgramCohortRows
} from '../mockData';

interface DashboardContextType {
  activeTab: string;
  setActiveTab: (tab: string) => void;

  productItems: ProductItem[];
  setProductItems: React.Dispatch<React.SetStateAction<ProductItem[]>>;
  updateProductItem: (id: string, updated: Partial<ProductItem>) => void;
  addProductItem: (item: ProductItem) => void;
  deleteProductItem: (id: string) => void;

  planItems: PlanItem[];
  setPlanItems: React.Dispatch<React.SetStateAction<PlanItem[]>>;
  updatePlanItem: (id: string, updated: Partial<PlanItem>) => void;
  addPlanItem: (item: PlanItem) => void;
  deletePlanItem: (id: string) => void;

  studentProjects: StudentProject[];
  setStudentProjects: React.Dispatch<React.SetStateAction<StudentProject[]>>;
  updateStudentProject: (id: string, updated: Partial<StudentProject>) => void;
  addStudentProject: (item: StudentProject) => void;
  deleteStudentProject: (id: string) => void;

  amaSessions: AMASession[];
  setAMASessions: React.Dispatch<React.SetStateAction<AMASession[]>>;
  updateAMASession: (id: string, updated: Partial<AMASession>) => void;
  addAMASession: (item: AMASession) => void;
  deleteAMASession: (id: string) => void;

  studentMeetings: StudentMeeting[];
  setStudentMeetings: React.Dispatch<React.SetStateAction<StudentMeeting[]>>;
  updateStudentMeeting: (id: string, updated: Partial<StudentMeeting>) => void;
  addStudentMeeting: (item: StudentMeeting) => void;
  deleteStudentMeeting: (id: string) => void;

  adminCalls: AdminCall[];
  setAdminCalls: React.Dispatch<React.SetStateAction<AdminCall[]>>;
  updateAdminCall: (id: string, updated: Partial<AdminCall>) => void;
  addAdminCall: (item: AdminCall) => void;
  deleteAdminCall: (id: string) => void;

  tarunSirMeetings: TarunSirMeeting[];
  setTarunSirMeetings: React.Dispatch<React.SetStateAction<TarunSirMeeting[]>>;
  stakeholderMeetings: StakeholderMeeting[];
  setStakeholderMeetings: React.Dispatch<React.SetStateAction<StakeholderMeeting[]>>;
  stakeholderTabs: StakeholderTabConfig[];
  updateStakeholderTabs: (tabs: StakeholderTabConfig[]) => void;
  getStakeholderTabLabel: (tabId: string) => string;
  workspaceName: string;
  workspaceLogoUrl: string;
  updateWorkspaceBranding: (name: string, logoUrl: string) => void;
  updateTarunSirMeeting: (id: string, updated: Partial<TarunSirMeeting>) => void;
  addTarunSirMeeting: (item: TarunSirMeeting) => void;
  deleteTarunSirMeeting: (id: string) => void;

  contentItems: ContentItem[];
  setContentItems: React.Dispatch<React.SetStateAction<ContentItem[]>>;
  updateContentItem: (id: string, updated: Partial<ContentItem>) => void;
  addContentItem: (item: ContentItem) => void;
  deleteContentItem: (id: string) => void;

  dailyIssues: DailyIssue[];
  setDailyIssues: React.Dispatch<React.SetStateAction<DailyIssue[]>>;
  updateDailyIssue: (id: string, updated: Partial<DailyIssue>) => void;
  addDailyIssue: (item: DailyIssue) => void;
  deleteDailyIssue: (id: string) => void;

  challenges: Challenge[];
  setChallenges: React.Dispatch<React.SetStateAction<Challenge[]>>;
  updateChallenge: (id: string, updated: Partial<Challenge>) => void;
  addChallenge: (item: Challenge) => void;
  deleteChallenge: (id: string) => void;

  stickyNotes: StickyNote[];
  setStickyNotes: React.Dispatch<React.SetStateAction<StickyNote[]>>;
  updateStickyNote: (id: string, updated: Partial<StickyNote>) => void;
  addStickyNote: (item: StickyNote) => void;
  deleteStickyNote: (id: string, isCompleted?: boolean) => void;
  completedNotesCount: number;
  setCompletedNotesCount: React.Dispatch<React.SetStateAction<number>>;
  deleteAllCompletedNotes: () => Promise<void>;
  restoreAllCompletedNotes: (restoredNotes: StickyNote[]) => Promise<void>;

  featureAdoptions: FeatureAdoption[];
  setFeatureAdoptions: React.Dispatch<React.SetStateAction<FeatureAdoption[]>>;
  updateFeatureAdoption: (id: string, updated: Partial<FeatureAdoption>) => void;
  addFeatureAdoption: (item: FeatureAdoption) => void;
  deleteFeatureAdoption: (id: string) => void;

  campaigns: Campaign[];
  setCampaigns: React.Dispatch<React.SetStateAction<Campaign[]>>;
  updateCampaign: (id: string, updated: Partial<Campaign>) => Promise<boolean>;
  addCampaign: (item: Campaign) => Promise<boolean>;
  deleteCampaign: (id: string) => Promise<boolean>;
  campaignCalendarTarget: { campaignId: string; activityId: string; occurrenceId: string } | null;
  setCampaignCalendarTarget: React.Dispatch<React.SetStateAction<{ campaignId: string; activityId: string; occurrenceId: string } | null>>;

  teamContacts: TeamContact[];
  setTeamContacts: React.Dispatch<React.SetStateAction<TeamContact[]>>;
  updateTeamContact: (id: string, updated: Partial<TeamContact>) => void;
  addTeamContact: (item: TeamContact) => void;
  deleteTeamContact: (id: string) => void;

  programCohortRows: ProgramCohortRow[];
  setProgramCohortRows: React.Dispatch<React.SetStateAction<ProgramCohortRow[]>>;
  updateProgramCohortRow: (id: string, updated: Partial<ProgramCohortRow>) => void;
  addProgramCohortRow: (item: ProgramCohortRow) => void;
  deleteProgramCohortRow: (id: string) => void;


  previewProductId: string | null;
  setPreviewProductId: (id: string | null) => void;
  openPreviewForFeature: (featureName: string, fallbackData?: Partial<ProductItem>) => void;
  activeSubtasksTaskLink: string | null;
  setActiveSubtasksTaskLink: (link: string | null) => void;
  previousTab: string | null;
  setPreviousTab: (tab: string | null) => void;
  tabScrollPositions: Record<string, number>;
  setTabScrollPosition: (tab: string, pos: number) => void;

  // Configuration
  speakers: ConfigSpeaker[];
  addSpeaker: (item: ConfigSpeaker) => void;
  updateSpeaker: (id: string, updated: Partial<ConfigSpeaker>) => void;
  deleteSpeaker: (id: string) => void;

  productGroups: ConfigProductGroup[];
  addProductGroup: (item: ConfigProductGroup) => void;
  updateProductGroup: (id: string, updated: Partial<ConfigProductGroup>) => void;
  deleteProductGroup: (id: string) => void;

  statuses: ConfigStatus[];
  addStatus: (item: ConfigStatus) => void;
  updateStatus: (id: string, updated: Partial<ConfigStatus>) => void;
  deleteStatus: (id: string) => void;

  organizations: ConfigOrganization[];
  addOrganization: (item: ConfigOrganization) => Promise<boolean>;
  updateOrganization: (id: string, updated: Partial<ConfigOrganization>) => Promise<boolean>;
  deleteOrganization: (id: string) => void;

  categories: ConfigCategory[];
  addCategory: (item: ConfigCategory) => Promise<boolean>;
  updateCategory: (id: string, updated: Partial<ConfigCategory>) => Promise<boolean>;
  deleteCategory: (id: string) => void;

  programs: ConfigProgram[];
  addProgram: (item: ConfigProgram) => void;
  updateProgram: (id: string, updated: Partial<ConfigProgram>) => void;
  deleteProgram: (id: string) => void;

  cohorts: ConfigCohort[];
  addCohort: (item: ConfigCohort) => void;
  updateCohort: (id: string, updated: Partial<ConfigCohort>) => void;
  deleteCohort: (id: string) => void;

  directoryContacts: DirectoryContact[];
  addDirectoryContact: (item: DirectoryContact) => void;
  updateDirectoryContact: (id: string, updated: Partial<DirectoryContact>) => void;
  deleteDirectoryContact: (id: string) => void;
  moveDirectoryContactGroup: (sourceId: string, targetParentId: string, categoryId: string) => Promise<boolean>;

  repoTabs: RepoTab[];
  addRepoTab: (item: RepoTab) => void;
  updateRepoTab: (id: string, updated: Partial<RepoTab>) => void;
  deleteRepoTab: (id: string) => void;

  repoDocs: RepoDoc[];
  addRepoDoc: (item: RepoDoc) => void;
  updateRepoDoc: (id: string, updated: Partial<RepoDoc>) => void;
  deleteRepoDoc: (id: string) => void;

  // Release Notes
  releaseNotes: any[];
  addReleaseNote: (item: any) => Promise<void>;
  updateReleaseNote: (id: string, updated: any) => Promise<void>;
  deleteReleaseNote: (id: string) => Promise<void>;

  // ClickUp Integration
  clickupApiKey: string;
  setClickupApiKey: (key: string) => void;
  geminiApiKey: string;
  setGeminiApiKey: (key: string) => void;
  geminiModel: string;
  setGeminiModel: (model: string) => void;
  syncClickupTask: (taskIdOrUrl: string) => Promise<{ status: string; subtasksCount: number; assignee: string; name?: string; createdBy?: string; hasProductshipCreator?: boolean } | null>;
  refreshAllClickupStatuses: () => Promise<{ success: boolean; totalScanned: number; updatedCount: number; error?: string }>;
  registerClickupWebhook: () => Promise<{ success: boolean; error?: string }>;
  checkClickupWebhookStatus: () => Promise<{ success: boolean; registered: boolean; error?: string }>;
  refreshAllData: () => Promise<{ success: boolean; updatedSheets: number; error?: string }>;
  sendEmailDigest: (testRecipient?: string) => Promise<{ success: boolean; message: string; testLink?: string; error?: string }>;

  // Google OAuth Settings
  googleClientId: string;
  setGoogleClientId: (val: string) => void;
  requireGoogleLogin: boolean;
  setRequireGoogleLogin: (val: boolean) => void;
  googleAllowedDomains: string;
  setGoogleAllowedDomains: (val: string) => void;
  sharableCalendarSources: string;
  updateSharableCalendarSources: (val: string) => void;
  sharableCalendarStages: string;
  updateSharableCalendarStages: (val: string) => void;
  workingDays: number[];
  updateWorkingDays: (days: number[]) => void;
  addStakeholderMeeting: (item: StakeholderMeeting) => void;
  updateStakeholderMeeting: (id: string, updated: Partial<StakeholderMeeting>) => void;
  deleteStakeholderMeeting: (id: string) => void;
  holidays: HolidayEntry[];
  updateHolidays: (list: HolidayEntry[]) => void;
  workingHoursPerDay: number;
  updateWorkingHoursPerDay: (hrs: number) => void;
  clickupStatusOrder: string[];
  updateClickupStatusOrder: (order: string[]) => void;
  teamClickupMembers: string[];
  updateTeamClickupMembers: (members: string[]) => void;
  clickupMemberRoles: Record<string, string[]>;
  updateClickupMemberRoles: (roles: Record<string, string[]>) => void;

  // Email Digest Settings
  digestRecipient: string;
  updateDigestRecipient: (val: string) => void;
  digestAppUrl: string;
  updateDigestAppUrl: (val: string) => void;
  digestSMTPHost: string;
  updateDigestSMTPHost: (val: string) => void;
  digestSMTPPort: string;
  updateDigestSMTPPort: (val: string) => void;
  digestSMTPUser: string;
  updateDigestSMTPUser: (val: string) => void;
  digestSMTPPass: string;
  updateDigestSMTPPass: (val: string) => void;
  digestFrequency: string;
  updateDigestFrequency: (val: string) => void;
  digestTime: string;
  updateDigestTime: (val: string) => void;
  digestDayOfWeek: string;
  updateDigestDayOfWeek: (val: string) => void;

  // User Authentication & Multi-Workspace
  currentUser: ConfigSpeaker | null;
  canUserEdit: boolean;
  canUserDelete: boolean;
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary | null;
  pendingInvites: WorkspaceInvite[];
  ownedWorkspaceCount: number;
  maxOwnedWorkspaces: number;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  createWorkspace: (name: string, logoUrl?: string) => Promise<{ success: boolean; error?: string; workspace?: WorkspaceSummary }>;
  acceptWorkspaceInvite: (idOrToken: string, isToken?: boolean) => Promise<{ success: boolean; error?: string }>;
  declineWorkspaceInvite: (inviteId: string) => Promise<void>;
  refreshMyWorkspaces: () => Promise<void>;
  notifications: AppNotification[];
  unreadNotificationCount: number;
  refreshNotifications: () => Promise<void>;
  markNotificationsRead: (opts: { id?: string; all?: boolean }) => Promise<void>;
  loginUser: (speakerId: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginUserByEmail: (credential: string) => Promise<{ success: boolean; error?: string }>;
  logoutUser: () => void;

  isLoading: boolean;
  syncStatus: 'syncing' | 'synced' | 'error';
  lastSyncError: string | null;
  confirm: (
    message: string,
    title?: string,
    confirmText?: string,
    cancelText?: string,
    variant?: 'danger' | 'warning' | 'primary' | 'success'
  ) => Promise<boolean>;
  alert: (
    message: string,
    title?: string,
    confirmText?: string,
    variant?: 'danger' | 'warning' | 'primary' | 'success'
  ) => Promise<void>;

  formConfigs: FeedbackFormConfig[];
  setFormConfigs: React.Dispatch<React.SetStateAction<FeedbackFormConfig[]>>;
  saveFormConfig: (config: FeedbackFormConfig) => Promise<void>;
  deleteFormConfig: (id: string) => Promise<void>;

  feedbackSubmissions: FeedbackSubmission[];
  setFeedbackSubmissions: React.Dispatch<React.SetStateAction<FeedbackSubmission[]>>;
  addFeedbackSubmission: (submission: Omit<FeedbackSubmission, 'id'>) => Promise<FeedbackSubmission>;
  deleteFeedbackSubmission: (id: string) => Promise<void>;

  // Comments
  comments: any[];
  addComment: (itemId: string, content: string, isBlocker?: boolean) => Promise<{ success: boolean; comment?: any; error?: string }>;
  deleteComment: (id: string) => Promise<void>;
  lastOpenedMap: Record<string, number>;
  markTaskAsRead: (itemId: string) => void;

  // Meeting unreleased task counts
  unreleasedMeetingCounts: {
    'tarun-meetings': number;
    'meetings': number;
    'admin': number;
    'issues': number;
    'feature-requests': number;
  };
  fetchUnreleasedMeetingCounts: () => Promise<void>;

  // Scalable additions
  dashboardCounts: any;
  isLoadingCounts: boolean;
  fetchDashboardCounts: (
    dateRangeType: string,
    customStartDate?: string,
    customEndDate?: string,
    statusType?: string,
    hideReleased?: boolean
  ) => Promise<void>;
  fetchDashboardList: (
    source: string,
    poc: string,
    status: string,
    statusType: string,
    productGroup: string,
    meetingCategory: string,
    dateRangeType: string,
    customStartDate?: string,
    customEndDate?: string,
    extraParams?: Record<string, string>,
    page?: number,
    limit?: number
  ) => Promise<{ tasks: any[]; total: number }>;
  calendarEvents: any[];
  isLoadingCalendar: boolean;
  loadCalendarMonth: (year: number, month: number) => Promise<void>;
  loadCommentsForTask: (itemId: string) => Promise<void>;
  loadTabData: (type: string) => Promise<void>;
  isLoadingSprint: boolean;
  fetchSprintData: (monthLabel: string) => Promise<void>;
  fetchProductBreakdownData: (options: {
    product: string;
    page: number;
    limit: number;
    search?: string;
    superPriority?: boolean;
    statuses?: string[];
    pocs?: string[];
    sortField?: string;
    sortAsc?: boolean;
    exportAll?: boolean;
  }) => Promise<{ success: boolean; data: any[]; totalItems: number; totalPages: number; productCounts?: Record<string, { total: number; completed: number }>; completedItems?: number; error?: string }>;
  fetchSupportDocsData: (options: {
    page: number;
    limit: number;
    search?: string;
    docStatus?: 'all' | 'has-link' | 'missing-link';
    sortField?: string;
    sortAsc?: boolean;
  }) => Promise<{
    success: boolean;
    data: any[];
    totalItems: number;
    totalPages: number;
    page: number;
    limit: number;
    totalRequired: number;
    totalWithDocs: number;
    totalMissing: number;
  }>;
  fetchTeamAssignees: (options: {
    page: number;
    limit: number;
    search?: string;
    hideReleased?: boolean;
    sortField?: string;
    sortAsc?: boolean;
  }) => Promise<{ success: boolean; data: any[]; totalItems: number; totalPages: number; totalActiveCount?: number }>;
  fetchTeamMemberTasks: (options: {
    name: string;
    hideReleased?: boolean;
    search?: string;
  }) => Promise<{ success: boolean; data: any[] }>;
  fetchPaginatedMeetingsData: (options: {
    type: 'amaSessions' | 'adminCalls' | 'tarunSirMeetings' | 'stakeholderMeetings' | 'amaFeedback' | 'adminFeedback' | 'tarunFeedback' | 'stakeholderFeedback' | 'dailyIssues' | 'featureRequests' | 'challenges';
    tabId?: string;
    page: number;
    limit: number;
    search?: string;
    superPriority?: boolean;
    priority?: string;
    product?: string;
    statuses?: string[];
    categories?: string[];
    programs?: string[];
    pocs?: string[];
    sortField?: string;
    sortAsc?: boolean;
    departments?: string[];
    cohorts?: string[];
    blockersOnly?: boolean;
    requestType?: 'BUG' | 'FEATURE';
    issueType?: 'Bug' | 'Improvement' | 'All';
  }) => Promise<{
    success: boolean;
    data: any[];
    totalItems: number;
    totalPages: number;
    completedItems?: number;
    totalBugs?: number;
    completedBugs?: number;
    totalImprovements?: number;
    completedImprovements?: number;
  }>;
  searchGlobalTasks: (query: string) => Promise<{ success: boolean; data: any[] }>;
  highlightedCallId: string | null;
  setHighlightedCallId: (id: string | null) => void;
  meetingSearchQuery: string;
  setMeetingSearchQuery: (query: string) => void;
  loadedTabs: string[];
  calendarMonth: Date;
  setCalendarMonth: React.Dispatch<React.SetStateAction<Date>>;
}


const DashboardContext = createContext<DashboardContextType | undefined>(undefined);

export const DashboardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // ── Data version reset ──────────────────────────────────────────────────────
  // Bump this version string whenever a clean-slate wipe is needed.
  // Any browser that has an older (or missing) version key will have all
  // its cached data cleared before the state initialisers run below.
  const DATA_VERSION = 'v2-clean';
  if (localStorage.getItem('data-version') !== DATA_VERSION) {
    const keysToRemove = [
      'data-products', 'data-plans', 'data-student-projects',
      'data-ama-sessions', 'data-student-meetings', 'data-admin-calls',
      'data-content-items', 'data-daily-issues', 'data-feature-adoptions',
      'config-speakers', 'config-product-groups', 'config-statuses',
      'config-categories', 'config-programs', 'config-cohorts',
    ];
    keysToRemove.forEach(k => localStorage.removeItem(k));
    localStorage.setItem('data-version', DATA_VERSION);
  }
  // ────────────────────────────────────────────────────────────────────────────

  // Set static light theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'light');
  }, []);

  // StrictMode & double-mount prevention refs
  const hasInitializedRef = useRef(false);
  const activeFetchesRef = useRef<Record<string, Promise<Response> | undefined>>({});
  const pendingWritesRef = useRef<Promise<any>>(Promise.resolve());

  // Deduplicate concurrent GET requests
  const dedupedFetch = useCallback(async (url: string, options?: RequestInit): Promise<Response> => {
    const isGet = !options || !options.method || options.method.toUpperCase() === 'GET';
    if (!isGet) {
      return fetch(url, options);
    }

    // Wait for all pending database writes to complete BEFORE sending any GET requests
    await pendingWritesRef.current;

    // Add a 1-second rounded cache-buster to prevent browser caching while preserving concurrent deduplication
    const separator = url.includes('?') ? '&' : '?';
    const finalUrl = `${url}${separator}_b=${Math.floor(Date.now() / 1000)}`;

    const mergedHeaders: Record<string, string> = {
      ...((options?.headers as Record<string, string>) || {})
    };
    const activeWsId = localStorage.getItem('active-workspace-id') || 'ws-default';
    if (!mergedHeaders['x-workspace-id']) {
      mergedHeaders['x-workspace-id'] = activeWsId;
    }
    const authToken = localStorage.getItem('auth-token');
    if (authToken && !mergedHeaders['Authorization']) {
      mergedHeaders['Authorization'] = `Bearer ${authToken}`;
    }
    const finalOptions = { ...options, headers: mergedHeaders };

    const headersKey = JSON.stringify(mergedHeaders);
    const key = `${finalUrl}::${headersKey}`;

    if (activeFetchesRef.current[key]) {
      const res = await activeFetchesRef.current[key];
      return res.clone();
    }

    const promise = fetch(finalUrl, finalOptions);
    activeFetchesRef.current[key] = promise;

    try {
      const res = await promise;
      return res.clone();
    } finally {
      delete activeFetchesRef.current[key];
    }
  }, []);

  const DEFAULT_STAKEHOLDER_TABS: StakeholderTabConfig[] = [
    { id: 'tarun-meetings', label: 'Stakeholder 1', color: '#ef4444', legacyKey: 'tarun', order: 0 },
    { id: 'admin', label: 'Stakeholder 2', color: '#3b82f6', legacyKey: 'admin', order: 1 },
    { id: 'meetings', label: 'Stakeholder 3', color: '#8b5cf6', legacyKey: 'student', order: 2 }
  ];

  const loadInitialStakeholderTabs = (): StakeholderTabConfig[] => {
    try {
      const saved = localStorage.getItem('config-stakeholder-tabs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { }
    return DEFAULT_STAKEHOLDER_TABS;
  };

  const [stakeholderTabs, setStakeholderTabs] = useState<StakeholderTabConfig[]>(loadInitialStakeholderTabs);

  // Active Tab state
  const [activeTab, rawSetActiveTab] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const resolved = resolveValidTabParam(params.get('tab'), loadInitialStakeholderTabs());
    if (resolved) {
      return resolved;
    }
    return localStorage.getItem('active-tab') || 'dashboard';
  });

  const pendingInitialUrlTabRef = useRef<string | null>(
    (() => {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (!tabParam) return null;
      return resolveValidTabParam(tabParam, loadInitialStakeholderTabs()) ? null : tabParam;
    })()
  );

  const [previewProductId, setPreviewProductId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return resolveTaskIdParam(params.get('task'));
  });
  const [activeSubtasksTaskLink, setActiveSubtasksTaskLink] = useState<string | null>(null);

  const [previousTab, setPreviousTab] = useState<string | null>(null);
  const [tabScrollPositions, setTabScrollPositions] = useState<Record<string, number>>({});

  const setTabScrollPosition = (tab: string, pos: number) => {
    setTabScrollPositions(prev => ({ ...prev, [tab]: pos }));
  };

  const [dialogState, setDialogState] = useState<DialogState | null>(null);

  const confirm = (
    message: string,
    title = 'Confirm Action',
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    variant: 'danger' | 'warning' | 'primary' | 'success' = 'danger'
  ): Promise<boolean> => {
    return new Promise((resolve) => {
      setDialogState({
        isOpen: true,
        type: 'confirm',
        message,
        title,
        confirmText,
        cancelText,
        variant,
        resolve,
      });
    });
  };

  const alert = (
    message: string,
    title = 'Information',
    confirmText = 'OK',
    variant: 'danger' | 'warning' | 'primary' | 'success' = 'primary'
  ): Promise<void> => {
    return new Promise((resolve) => {
      setDialogState({
        isOpen: true,
        type: 'alert',
        message,
        title,
        confirmText,
        cancelText: '',
        variant,
        resolve: () => resolve(),
      });
    });
  };

  const handleDialogClose = (result: boolean) => {
    if (dialogState) {
      dialogState.resolve(result);
      setDialogState(null);
    }
  };

  useEffect(() => {
    if (!previewProductId) {
      setPreviousTab(null);
    }
  }, [previewProductId]);

  const setActiveTab = (tab: string) => {
    pendingInitialUrlTabRef.current = null;
    rawSetActiveTab(tab);
    setPreviewProductId(null);
  };

  const lastTrackedTabRef = useRef<string>('');

  // Sync state changes to browser URL search parameters (only when signed in)
  useEffect(() => {
    if (pendingInitialUrlTabRef.current) return;
    const savedUserId = localStorage.getItem('logged-in-user-id');
    if (!savedUserId) return;

    const wsId = localStorage.getItem('active-workspace-id') || 'ws-default';
    const trackKey = `${wsId}::${activeTab}`;
    if (lastTrackedTabRef.current !== trackKey) {
      lastTrackedTabRef.current = trackKey;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-workspace-id': wsId,
        'x-user-id': savedUserId
      };
      const authToken = localStorage.getItem('auth-token');
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      fetch('/api/data', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'track-tab-visit', type: 'workspaces', id: null, data: { tabId: activeTab } })
      }).catch(() => null);
    }

    const url = new URL(window.location.href);
    const currentTab = url.searchParams.get('tab');
    const currentTask = url.searchParams.get('task');
    const targetUrlTab = getUrlParamForTab(activeTab, stakeholderTabs);
    const targetUrlTask = previewProductId ? toDisplayTaskId(previewProductId) : null;

    if (currentTab !== targetUrlTab || currentTask !== targetUrlTask) {
      const currentResolvedTab = resolveValidTabParam(currentTab, stakeholderTabs);
      const currentResolvedTask = resolveTaskIdParam(currentTask);
      const isOnlySlugNormalization = currentResolvedTab === activeTab && currentResolvedTask === previewProductId;
      url.searchParams.set('tab', targetUrlTab);
      if (targetUrlTask) {
        url.searchParams.set('task', targetUrlTask);
      } else {
        url.searchParams.delete('task');
      }
      if (isOnlySlugNormalization) {
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      } else {
        window.history.pushState({}, '', url.pathname + url.search + url.hash);
      }
      localStorage.setItem('active-tab', activeTab);
    }
  }, [activeTab, previewProductId, stakeholderTabs]);

  // Handle browser back/forward history navigation (popstate)
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const resolvedTab = resolveValidTabParam(params.get('tab'), stakeholderTabs);
      const taskParam = resolveTaskIdParam(params.get('task'));

      if (resolvedTab) {
        rawSetActiveTab(resolvedTab);
      }
      setPreviewProductId(taskParam);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const openPreviewForFeature = (featureName: string, fallbackData?: Partial<ProductItem>) => {
    if (!featureName && !fallbackData?.feature) return;
    const name = featureName || fallbackData?.feature || '';

    const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanName = clean(name);

    // 1. Check exact ID match if fallbackData.id is provided (including temporary IDs)
    let match = fallbackData?.id ? productItems.find(item => item.id === fallbackData.id || item.id === `prod-temp-${fallbackData.id}`) : undefined;

    if (!match && fallbackData?.id) {
      const existsInOtherCollection =
        dailyIssues.some(i => i.id === fallbackData.id) ||
        studentProjects.some(i => i.id === fallbackData.id) ||
        studentMeetings.some(i => i.id === fallbackData.id) ||
        contentItems.some(i => i.id === fallbackData.id);
      if (existsInOtherCollection || !String(fallbackData.id).startsWith('prod-temp-')) {
        setPreviewProductId(fallbackData.id);
        return;
      }
    }

    // 2. Check exact or substring match in productItems (only when no explicit ID was provided)
    if (!match && !fallbackData?.id && cleanName) {
      match = productItems.find(item => {
        const cleanFeature = clean(item.feature);
        return cleanFeature && (cleanName.includes(cleanFeature) || cleanFeature.includes(cleanName));
      });
    }

    // 3. Token overlap match (2+ common words with length > 3, only when no explicit ID was provided)
    if (!match && !fallbackData?.id && name) {
      const nameWords = name.toLowerCase().split(/\s+/).filter(w => w.length > 3);
      match = productItems.find(item => {
        const featureWords = item.feature.toLowerCase().split(/\s+/).filter(w => w.length > 3);
        const common = nameWords.filter(w => featureWords.includes(w));
        return common.length >= 2;
      });
    }

    if (match) {
      if (fallbackData) {
        // Synchronize the existing match with the latest fallback data
        let productStatus = fallbackData.status || '';
        const statusLower = productStatus.toLowerCase();
        if (statusLower === 'delivered' || statusLower === 'completed') {
          productStatus = 'Completed';
        } else if (statusLower === 'cancelled' || statusLower === 'on hold') {
          productStatus = 'On Hold';
        } else if (statusLower === 'in-progress' || statusLower === 'in progress') {
          productStatus = 'In Progress';
        }

        setProductItems(prev => prev.map(item => {
          if (item.id === match.id) {
            return {
              ...item,
              description: fallbackData.description !== undefined ? fallbackData.description : item.description,
              tarunSirApproval: fallbackData.tarunSirApproval !== undefined ? fallbackData.tarunSirApproval : item.tarunSirApproval,
              raisedByTarunSir: fallbackData.raisedByTarunSir !== undefined ? fallbackData.raisedByTarunSir : item.raisedByTarunSir,
              priority: (fallbackData.priority as any) !== undefined ? fallbackData.priority : item.priority,
              poc: fallbackData.poc !== undefined ? fallbackData.poc : item.poc,
              status: (productStatus || item.status) as any,
              clickupStatus: fallbackData.clickupStatus !== undefined ? fallbackData.clickupStatus : item.clickupStatus,
              taskLink: fallbackData.taskLink !== undefined ? fallbackData.taskLink : item.taskLink,
              blocker: fallbackData.blocker !== undefined ? fallbackData.blocker : item.blocker,
              blockers: fallbackData.blockers !== undefined ? fallbackData.blockers : item.blockers,
              deadline: fallbackData.deadline !== undefined ? fallbackData.deadline : item.deadline,
              notes: fallbackData.notes !== undefined ? fallbackData.notes : item.notes,
              product: fallbackData.product !== undefined ? fallbackData.product : item.product,
              module: fallbackData.module !== undefined ? fallbackData.module : item.module,
              type: fallbackData.type !== undefined ? fallbackData.type : item.type,
              uiux: fallbackData.uiux !== undefined ? fallbackData.uiux : item.uiux,
              review: fallbackData.review !== undefined ? fallbackData.review : item.review,
              finalRelease: fallbackData.finalRelease !== undefined ? fallbackData.finalRelease : item.finalRelease,
              productDeadline: fallbackData.productDeadline !== undefined ? fallbackData.productDeadline : item.productDeadline,
              productDeadlineCompleted: fallbackData.productDeadlineCompleted !== undefined ? fallbackData.productDeadlineCompleted : item.productDeadlineCompleted,
              uiuxCompleted: fallbackData.uiuxCompleted !== undefined ? fallbackData.uiuxCompleted : item.uiuxCompleted,
              reviewCompleted: fallbackData.reviewCompleted !== undefined ? fallbackData.reviewCompleted : item.reviewCompleted,
              deadlineCompleted: fallbackData.deadlineCompleted !== undefined ? fallbackData.deadlineCompleted : item.deadlineCompleted,
              finalReleaseCompleted: fallbackData.finalReleaseCompleted !== undefined ? fallbackData.finalReleaseCompleted : item.finalReleaseCompleted,
              committedDate: fallbackData.committedDate !== undefined ? fallbackData.committedDate : item.committedDate,
              createdAt: fallbackData.createdAt !== undefined ? fallbackData.createdAt : item.createdAt,
              clickupSubtasksCount: fallbackData.clickupSubtasksCount !== undefined ? fallbackData.clickupSubtasksCount : item.clickupSubtasksCount,
              clickupAssignee: fallbackData.clickupAssignee !== undefined ? fallbackData.clickupAssignee : item.clickupAssignee,
            } as ProductItem;
          }
          return item;
        }));
      }
      setPreviewProductId(match.id);
    } else {
      // Map statuses from other task types to ProductItem statuses
      let productStatus = fallbackData?.status || '';
      const statusLower = productStatus.toLowerCase();
      if (statusLower === 'delivered' || statusLower === 'completed') {
        productStatus = 'Completed';
      } else if (statusLower === 'cancelled' || statusLower === 'on hold') {
        productStatus = 'On Hold';
      } else if (statusLower === 'in-progress' || statusLower === 'in progress') {
        productStatus = 'In Progress';
      }

      const tempId = fallbackData?.id ? `prod-temp-${fallbackData.id}` : `prod-temp-${Date.now()}`;
      // Create a temporary mock product item using the fallbackData or title so they still see it in the premium feature layout!
      const newTempProduct: ProductItem = {
        id: tempId,
        feature: featureName,
        description: fallbackData?.description || '',
        tarunSirApproval: fallbackData?.tarunSirApproval || false,
        raisedByTarunSir: fallbackData?.raisedByTarunSir || false,
        priority: (fallbackData?.priority as any) || '',
        poc: fallbackData?.poc || currentUser?.name || 'Akash Sharma',
        status: productStatus as any,
        clickupStatus: fallbackData?.clickupStatus || '',
        taskLink: fallbackData?.taskLink || '',
        blocker: fallbackData?.blocker || '',
        deadline: fallbackData?.deadline || '',
        notes: fallbackData?.notes || '',
        product: fallbackData?.product || '',
        module: fallbackData?.module || '',
        type: fallbackData?.type || '',
        uiux: fallbackData?.uiux || '',
        review: fallbackData?.review || '',
        finalRelease: fallbackData?.finalRelease || '',
        productDeadline: fallbackData?.productDeadline || '',
        productDeadlineCompleted: fallbackData?.productDeadlineCompleted || false,
        uiuxCompleted: fallbackData?.uiuxCompleted || false,
        reviewCompleted: fallbackData?.reviewCompleted || false,
        deadlineCompleted: fallbackData?.deadlineCompleted || false,
        finalReleaseCompleted: fallbackData?.finalReleaseCompleted || false,
        committedDate: fallbackData?.committedDate || '',
        createdAt: fallbackData?.createdAt || new Date().toISOString(),
        clickupSubtasksCount: fallbackData?.clickupSubtasksCount,
        clickupAssignee: fallbackData?.clickupAssignee || ''
      };

      setProductItems(prev => [...prev, newTempProduct]);
      setPreviewProductId(newTempProduct.id);
    }
  };

  // Data states loaded dynamically
  const [productItems, setProductItems] = useState<ProductItem[]>([]);
  const [planItems, setPlanItems] = useState<PlanItem[]>([]);
  const [studentProjects, setStudentProjects] = useState<StudentProject[]>([]);
  const [amaSessions, setAMASessions] = useState<AMASession[]>([]);
  const [studentMeetings, setStudentMeetings] = useState<StudentMeeting[]>([]);
  const [adminCalls, setAdminCalls] = useState<AdminCall[]>([]);
  const [tarunSirMeetings, setTarunSirMeetings] = useState<TarunSirMeeting[]>([]);
  const [stakeholderMeetings, setStakeholderMeetings] = useState<StakeholderMeeting[]>([]);
  const [workspaceName, setWorkspaceName] = useState<string>(() => localStorage.getItem('config-workspace-name') || 'ProductShip');
  const [workspaceLogoUrl, setWorkspaceLogoUrl] = useState<string>(() => localStorage.getItem('config-workspace-logo-url') || '');

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = workspaceName || 'ProductShip';
    }
  }, [workspaceName]);
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [dailyIssues, setDailyIssues] = useState<DailyIssue[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [featureAdoptions, setFeatureAdoptions] = useState<FeatureAdoption[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [campaignCalendarTarget, setCampaignCalendarTarget] = useState<{ campaignId: string; activityId: string; occurrenceId: string } | null>(null);
  const [directoryContacts, setDirectoryContacts] = useState<DirectoryContact[]>([]);
  const [repoTabs, setRepoTabs] = useState<RepoTab[]>([]);
  const [repoDocs, setRepoDocs] = useState<RepoDoc[]>([]);
  const [releaseNotes, setReleaseNotes] = useState<any[]>([]);

  const [stickyNotes, setStickyNotes] = useState<StickyNote[]>(() => {
    const data = localStorage.getItem('data-sticky-notes');
    return data ? JSON.parse(data) : [];
  });

  const [completedNotesCount, setCompletedNotesCount] = useState<number>(0);

  useEffect(() => {
    localStorage.setItem('data-sticky-notes', JSON.stringify(stickyNotes));
  }, [stickyNotes]);

  const [teamContacts, setTeamContacts] = useState<TeamContact[]>(() => {
    const data = localStorage.getItem('team-contacts');
    return data ? JSON.parse(data) : initialTeamContacts;
  });

  useEffect(() => {
    localStorage.setItem('team-contacts', JSON.stringify(teamContacts));
  }, [teamContacts]);

  const updateTeamContact = (id: string, updated: Partial<TeamContact>) => {
    setTeamContacts(prev => {
      const updatedItem = prev.find(item => item.id === id);
      if (updatedItem) persistChange('update', 'teamContacts' as any, id, { ...updatedItem, ...updated });
      return prev.map(item => item.id === id ? { ...item, ...updated, updatedAt: new Date().toISOString() } : item);
    });
  };

  const addTeamContact = (item: TeamContact) => {
    setTeamContacts(prev => [item, ...prev]);
    persistChange('create', 'teamContacts' as any, null, item);
  };

  const deleteTeamContact = (id: string) => {
    setTeamContacts(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'teamContacts' as any, id, null);
  };

  const [programCohortRows, setProgramCohortRows] = useState<ProgramCohortRow[]>(() => {
    const data = localStorage.getItem('program-cohort-rows');
    return data ? JSON.parse(data) : initialProgramCohortRows;
  });

  useEffect(() => {
    localStorage.setItem('program-cohort-rows', JSON.stringify(programCohortRows));
  }, [programCohortRows]);

  const updateProgramCohortRow = (id: string, updated: Partial<ProgramCohortRow>) => {
    setProgramCohortRows(prev => prev.map(item => item.id === id ? { ...item, ...updated } : item));
  };

  const addProgramCohortRow = (item: ProgramCohortRow) => {
    setProgramCohortRows(prev => [...prev, item]);
  };

  const deleteProgramCohortRow = (id: string) => {
    setProgramCohortRows(prev => prev.filter(item => item.id !== id));
  };


  // Config state
  const [speakers, setSpeakers] = useState<ConfigSpeaker[]>(() => {
    const data = localStorage.getItem('config-speakers');
    return data ? JSON.parse(data) : initialSpeakers;
  });

  const [productGroups, setProductGroups] = useState<ConfigProductGroup[]>(() => {
    const data = localStorage.getItem('config-product-groups');
    return data ? JSON.parse(data) : initialProductGroups;
  });

  const [statuses, setStatuses] = useState<ConfigStatus[]>(() => {
    const data = localStorage.getItem('config-statuses');
    return data ? JSON.parse(data) : initialStatuses;
  });

  const [organizations, setOrganizations] = useState<ConfigOrganization[]>(() => {
    const data = localStorage.getItem('config-organizations');
    return data ? JSON.parse(data) : [];
  });

  const [categories, setCategories] = useState<ConfigCategory[]>(() => {
    const data = localStorage.getItem('config-categories');
    return data ? JSON.parse(data) : initialCategories;
  });

  const [programs, setPrograms] = useState<ConfigProgram[]>(() => {
    const data = localStorage.getItem('config-programs');
    return data ? JSON.parse(data) : initialPrograms;
  });

  const [cohorts, setCohorts] = useState<ConfigCohort[]>(() => {
    const data = localStorage.getItem('config-cohorts');
    return data ? JSON.parse(data) : initialCohorts;
  });

  const [clickupApiKey, setClickupApiKey] = useState<string>(() => {
    return localStorage.getItem('config-clickup-api-key') || '';
  });

  const [geminiApiKey, setGeminiApiKey] = useState<string>(() => {
    return localStorage.getItem('config-gemini-api-key') || '';
  });

  const [geminiModel, setGeminiModel] = useState<string>(() => {
    return localStorage.getItem('config-gemini-model') || 'gemini-1.5-flash-latest';
  });

  const [googleClientId, setGoogleClientId] = useState<string>(() => {
    return localStorage.getItem('config-google-client-id') || '';
  });

  const [requireGoogleLogin, setRequireGoogleLogin] = useState<boolean>(() => {
    return localStorage.getItem('config-require-google-login') === 'true';
  });

  const [googleAllowedDomains, setGoogleAllowedDomains] = useState<string>(() => {
    return localStorage.getItem('config-google-allowed-domains') || '';
  });

  const [sharableCalendarSources, setSharableCalendarSources] = useState<string>(() => {
    return localStorage.getItem('config-sharable-calendar-sources') || 'product,projects,meetings,admin,tarun-meetings,content,issues';
  });

  const [sharableCalendarStages, setSharableCalendarStages] = useState<string>(() => {
    return localStorage.getItem('config-sharable-calendar-stages') || 'Specs,UI/UX,Review,Dev,Release';
  });

  const [workingDays, setWorkingDays] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('config-working-days');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch { }
    return [1, 2, 3, 4, 5];
  });

  const [holidays, setHolidays] = useState<HolidayEntry[]>(() => {
    try {
      const saved = localStorage.getItem('config-holidays');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch { }
    return [];
  });

  const [workingHoursPerDay, setWorkingHoursPerDay] = useState<number>(() => {
    const saved = parseFloat(localStorage.getItem('config-working-hours-per-day') || '');
    return Number.isFinite(saved) && saved > 0 ? saved : 8;
  });

  useEffect(() => {
    localStorage.setItem('config-working-days', JSON.stringify(workingDays));
    localStorage.setItem('config-holidays', JSON.stringify(holidays));
    localStorage.setItem('config-working-hours-per-day', String(workingHoursPerDay));
    setWorkingScheduleConfig(workingDays, holidays, workingHoursPerDay);
  }, [workingDays, holidays, workingHoursPerDay]);

  const [clickupStatusOrder, setClickupStatusOrder] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('config-clickup-status-order');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch { }
    return [];
  });

  const [teamClickupMembers, setTeamClickupMembers] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('config-team-clickup-members');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch { }
    return [];
  });

  useEffect(() => {
    localStorage.setItem('config-team-clickup-members', JSON.stringify(teamClickupMembers));
  }, [teamClickupMembers]);

  const [clickupMemberRoles, setClickupMemberRoles] = useState<Record<string, string[]>>(() => {
    try {
      const saved = localStorage.getItem('config-clickup-member-roles');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      }
    } catch { }
    return {};
  });

  useEffect(() => {
    localStorage.setItem('config-clickup-member-roles', JSON.stringify(clickupMemberRoles));
  }, [clickupMemberRoles]);

  useEffect(() => {
    localStorage.setItem('config-clickup-status-order', JSON.stringify(clickupStatusOrder));
  }, [clickupStatusOrder]);

  const [digestRecipient, setDigestRecipient] = useState<string>(() => {
    return localStorage.getItem('config-digest-recipient') || '';
  });
  const [digestAppUrl, setDigestAppUrl] = useState<string>(() => {
    return localStorage.getItem('config-digest-app-url') || '';
  });
  const [digestSMTPHost, setDigestSMTPHost] = useState<string>(() => {
    return localStorage.getItem('config-digest-smtp-host') || '';
  });
  const [digestSMTPPort, setDigestSMTPPort] = useState<string>(() => {
    return localStorage.getItem('config-digest-smtp-port') || '';
  });
  const [digestSMTPUser, setDigestSMTPUser] = useState<string>(() => {
    return localStorage.getItem('config-digest-smtp-user') || '';
  });
  const [digestSMTPPass, setDigestSMTPPass] = useState<string>(() => {
    return localStorage.getItem('config-digest-smtp-pass') || '';
  });
  const [digestFrequency, setDigestFrequency] = useState<string>(() => {
    return localStorage.getItem('config-digest-frequency') || 'weekly';
  });
  const [digestTime, setDigestTime] = useState<string>(() => {
    return localStorage.getItem('config-digest-time') || '09:00';
  });
  const [digestDayOfWeek, setDigestDayOfWeek] = useState<string>(() => {
    return localStorage.getItem('config-digest-day-of-week') || 'Monday';
  });

  useEffect(() => {
    localStorage.setItem('config-digest-frequency', digestFrequency);
  }, [digestFrequency]);
  useEffect(() => {
    localStorage.setItem('config-digest-time', digestTime);
  }, [digestTime]);
  useEffect(() => {
    localStorage.setItem('config-digest-day-of-week', digestDayOfWeek);
  }, [digestDayOfWeek]);

  const [formConfigs, setFormConfigs] = useState<FeedbackFormConfig[]>(() => {
    const data = localStorage.getItem('config-form-configs');
    return data ? JSON.parse(data) : [];
  });

  const [feedbackSubmissions, setFeedbackSubmissions] = useState<FeedbackSubmission[]>(() => {
    const data = localStorage.getItem('data-feedback-submissions');
    return data ? JSON.parse(data) : [];
  });

  useEffect(() => {
    localStorage.setItem('config-form-configs', JSON.stringify(formConfigs));
  }, [formConfigs]);

  useEffect(() => {
    localStorage.setItem('data-feedback-submissions', JSON.stringify(feedbackSubmissions));
  }, [feedbackSubmissions]);

  const [comments, setComments] = useState<any[]>(() => {
    const data = localStorage.getItem('data-comments');
    return data ? JSON.parse(data) : [];
  });

  useEffect(() => {
    localStorage.setItem('data-comments', JSON.stringify(comments));
  }, [comments]);

  const [lastOpenedMap, setLastOpenedMap] = useState<Record<string, number>>(() => {
    try {
      const data = localStorage.getItem('task-last-opened-times');
      return data ? JSON.parse(data) : {};
    } catch {
      return {};
    }
  });

  const markTaskAsRead = useCallback((itemId: string) => {
    setLastOpenedMap(prev => {
      const updated = { ...prev, [itemId]: Date.now() };
      localStorage.setItem('task-last-opened-times', JSON.stringify(updated));
      return updated;
    });
  }, []);

  useEffect(() => {
    if (previewProductId) {
      const baseId = previewProductId.replace('prod-temp-', '');
      markTaskAsRead(baseId);
      markTaskAsRead(previewProductId);
      loadCommentsForTask(baseId);
    }
  }, [previewProductId, markTaskAsRead]);

  // Load single product task details on-demand if missing from local memory (since lazy load is disabled)
  useEffect(() => {
    if (previewProductId && previewProductId.startsWith('prod-') && !previewProductId.startsWith('prod-temp-')) {
      const exists = productItems.some(i => i.id === previewProductId);
      if (!exists) {
        const fetchSingleProduct = async () => {
          try {
            const headers: Record<string, string> = {};
            const savedUserId = localStorage.getItem('logged-in-user-id');
            if (savedUserId) {
              headers['x-user-id'] = savedUserId;
            }
            const response = await dedupedFetch(`/api/data?action=single-task&id=${encodeURIComponent(previewProductId)}`, { headers });
            if (response.ok) {
              const resData = await response.json();
              if (resData.success && resData.data) {
                setProductItems(prev => {
                  const alreadyPresent = prev.some(i => i.id === resData.data.id);
                  if (alreadyPresent) return prev;
                  return [...prev, resData.data];
                });
              }
            }
          } catch (e) {
            console.error('Failed to fetch single product:', e);
          }
        };
        fetchSingleProduct();
      }
    }
  }, [previewProductId, productItems]);

  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>(() => {
    try {
      const saved = localStorage.getItem('user-workspaces');
      if (saved) return JSON.parse(saved);
    } catch { }
    return [];
  });
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceSummary | null>(() => {
    try {
      const saved = localStorage.getItem('active-workspace');
      if (saved) return JSON.parse(saved);
    } catch { }
    return null;
  });
  const [pendingInvites, setPendingInvites] = useState<WorkspaceInvite[]>([]);
  const [ownedWorkspaceCount, setOwnedWorkspaceCount] = useState<number>(0);
  const [maxOwnedWorkspaces, setMaxOwnedWorkspaces] = useState<number>(2);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState<number>(0);

  useEffect(() => {
    const urlWs = new URLSearchParams(window.location.search).get('ws');
    if (urlWs && !localStorage.getItem('active-workspace-id')) {
      localStorage.setItem('active-workspace-id', urlWs);
    }
  }, []);

  const [currentUser, setCurrentUser] = useState<ConfigSpeaker | null>(() => {
    const savedUserData = localStorage.getItem('logged-in-user-data');
    if (savedUserData) {
      try {
        return JSON.parse(savedUserData);
      } catch (e) {
        return null;
      }
    }
    return null;
  });
  const canUserEdit = currentUser ? (currentUser.role !== 'Guest' && currentUser.canEdit !== false) : true;
  const canUserDelete = currentUser ? (currentUser.role !== 'Guest' && currentUser.isAdmin !== false) : true;

  const loginUser = async (speakerId: string, password: string): Promise<{ success: boolean; error?: string }> => {
    const speaker = speakers.find(s => s.id === speakerId);
    if (!speaker) {
      return { success: false, error: 'User not found' };
    }
    const dbPassword = speaker.password || '1234';
    if (dbPassword !== password) {
      return { success: false, error: 'Incorrect password' };
    }
    setCurrentUser(speaker);
    localStorage.setItem('logged-in-user-id', speakerId);
    localStorage.setItem('logged-in-user-data', JSON.stringify(speaker));
    return { success: true };
  };

  const refreshMyWorkspaces = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      const authToken = localStorage.getItem('auth-token');
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      if (savedUserId) headers['x-user-id'] = savedUserId;
      const res = await fetch('/api/data?action=me-workspaces', { headers });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.success) return;
      const wsList: WorkspaceSummary[] = Array.isArray(data.workspaces) ? data.workspaces : [];
      setWorkspaces(wsList);
      localStorage.setItem('user-workspaces', JSON.stringify(wsList));
      setPendingInvites(Array.isArray(data.pendingInvites) ? data.pendingInvites : []);
      setOwnedWorkspaceCount(Number(data.ownedCount || 0));
      setMaxOwnedWorkspaces(Number(data.maxOwnedWorkspaces || 2));

      const urlWs = new URLSearchParams(window.location.search).get('ws');
      const savedWsId = localStorage.getItem('active-workspace-id');
      const chosen = (urlWs && wsList.find(w => w.id === urlWs || w.slug === urlWs))
        || (savedWsId && wsList.find(w => w.id === savedWsId || w.slug === savedWsId))
        || wsList.find(w => w.id === data.user?.lastActiveWorkspaceId)
        || wsList[0]
        || null;

      if (chosen) {
        setActiveWorkspace(chosen);
        localStorage.setItem('active-workspace', JSON.stringify(chosen));
        localStorage.setItem('active-workspace-id', chosen.id);
      }
    } catch (e) {
      console.warn('refreshMyWorkspaces failed:', e);
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const wsId = activeWorkspace?.id || localStorage.getItem('active-workspace-id') || 'ws-default';
      const headers: Record<string, string> = { 'x-workspace-id': wsId };
      const authToken = localStorage.getItem('auth-token');
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      if (savedUserId) headers['x-user-id'] = savedUserId;
      const res = await fetch('/api/data?action=notifications', { headers });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
        setUnreadNotificationCount(Number(data.unreadCount || 0));
      }
    } catch {
      // ignore transient notification polling errors
    }
  }, [activeWorkspace?.id]);

  const markNotificationsRead = useCallback(async (opts: { id?: string; all?: boolean }) => {
    try {
      if (opts.all) {
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
        setUnreadNotificationCount(0);
      } else if (opts.id) {
        setNotifications(prev => prev.map(n => (n.id === opts.id ? { ...n, isRead: true } : n)));
        setUnreadNotificationCount(prev => Math.max(0, prev - 1));
      }
      const wsId = activeWorkspace?.id || localStorage.getItem('active-workspace-id') || 'ws-default';
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-workspace-id': wsId
      };
      const authToken = localStorage.getItem('auth-token');
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      if (savedUserId) headers['x-user-id'] = savedUserId;
      const res = await fetch('/api/data', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'mark-notifications-read', type: 'notifications', id: opts.id || null, data: opts })
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.unreadCount === 'number') {
          setUnreadNotificationCount(data.unreadCount);
        }
      }
    } catch {
      // ignore
    }
  }, [activeWorkspace?.id]);

  useEffect(() => {
    if (!currentUser || !activeWorkspace?.id) return;
    void refreshNotifications();
    const interval = setInterval(() => {
      void refreshNotifications();
    }, 30000);
    const onFocus = () => { void refreshNotifications(); };
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [currentUser?.id, activeWorkspace?.id, refreshNotifications]);

  const switchWorkspace = async (workspaceId: string) => {
    const target = workspaces.find(w => w.id === workspaceId || w.slug === workspaceId);
    if (!target) return;
    setActiveWorkspace(target);
    localStorage.setItem('active-workspace', JSON.stringify(target));
    localStorage.setItem('active-workspace-id', target.id);
    if (currentUser) {
      const updatedUser = {
        ...currentUser,
        isAdmin: target.isAdmin,
        allowedTabs: target.allowedTabs ?? undefined
      };
      setCurrentUser(updatedUser);
      localStorage.setItem('logged-in-user-data', JSON.stringify(updatedUser));
    }
    const url = new URL(window.location.href);
    url.searchParams.set('ws', target.slug);
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const authToken = localStorage.getItem('auth-token');
    const savedUserId = localStorage.getItem('logged-in-user-id');
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    if (savedUserId) headers['x-user-id'] = savedUserId;
    await fetch('/api/data', {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'switch-workspace', type: 'workspaces', id: target.id, data: { workspaceId: target.id } })
    }).catch(() => null);

    setLoadedTabs([]);
    setPreviewProductId(null);
    await refreshAllData();
  };

  const createWorkspace = async (name: string, logoUrl = ''): Promise<{ success: boolean; error?: string; workspace?: WorkspaceSummary }> => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const authToken = localStorage.getItem('auth-token');
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      if (savedUserId) headers['x-user-id'] = savedUserId;

      const res = await fetch('/api/data', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'create-workspace', type: 'workspaces', id: null, data: { name, logoUrl } })
      });
      const resData = await res.json();
      if (!res.ok || !resData.success) {
        return { success: false, error: resData.error || 'Failed to create workspace.' };
      }
      const created: WorkspaceSummary = resData.workspace;
      const nextList = [...workspaces, created];
      setWorkspaces(nextList);
      localStorage.setItem('user-workspaces', JSON.stringify(nextList));
      setOwnedWorkspaceCount(prev => prev + 1);
      setActiveWorkspace(created);
      localStorage.setItem('active-workspace', JSON.stringify(created));
      localStorage.setItem('active-workspace-id', created.id);
      if (currentUser) {
        const updatedUser = { ...currentUser, isAdmin: true, allowedTabs: undefined };
        setCurrentUser(updatedUser);
        localStorage.setItem('logged-in-user-data', JSON.stringify(updatedUser));
      }
      const url = new URL(window.location.href);
      url.searchParams.set('ws', created.slug);
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      setLoadedTabs([]);
      setPreviewProductId(null);
      await refreshAllData();
      return { success: true, workspace: created };
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error creating workspace.' };
    }
  };

  const acceptWorkspaceInvite = async (idOrToken: string, isToken = false): Promise<{ success: boolean; error?: string }> => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const authToken = localStorage.getItem('auth-token');
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      if (savedUserId) headers['x-user-id'] = savedUserId;

      const res = await fetch('/api/data', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'accept-invite',
          type: 'workspaces',
          id: null,
          data: isToken ? { token: idOrToken } : { inviteId: idOrToken }
        })
      });
      const resData = await res.json();
      if (!res.ok || !resData.success) {
        return { success: false, error: resData.error || 'Failed to accept invite.' };
      }
      await refreshMyWorkspaces();
      if (resData.workspace) {
        setActiveWorkspace(resData.workspace);
        localStorage.setItem('active-workspace', JSON.stringify(resData.workspace));
        localStorage.setItem('active-workspace-id', resData.workspace.id);
        setLoadedTabs([]);
        await refreshAllData();
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error accepting invite.' };
    }
  };

  const declineWorkspaceInvite = async (inviteId: string) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const authToken = localStorage.getItem('auth-token');
    const savedUserId = localStorage.getItem('logged-in-user-id');
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    if (savedUserId) headers['x-user-id'] = savedUserId;
    await fetch('/api/data', {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'decline-invite', type: 'workspaces', id: inviteId, data: { inviteId } })
    }).catch(() => null);
    setPendingInvites(prev => prev.filter(i => i.id !== inviteId));
  };

  const loginUserByEmail = async (credential: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const response = await fetch('/api/data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action: 'login',
          type: 'speakers',
          id: null,
          data: { credential }
        })
      });

      const resData = await response.json();
      if (!response.ok || !resData.success) {
        return { success: false, error: resData.error || 'Authentication failed' };
      }

      if (resData.token) {
        localStorage.setItem('auth-token', resData.token);
      }
      const wsList: WorkspaceSummary[] = Array.isArray(resData.workspaces) ? resData.workspaces : [];
      setWorkspaces(wsList);
      localStorage.setItem('user-workspaces', JSON.stringify(wsList));
      setPendingInvites(Array.isArray(resData.pendingInvites) ? resData.pendingInvites : []);
      setOwnedWorkspaceCount(Number(resData.ownedCount || 0));
      setMaxOwnedWorkspaces(Number(resData.maxOwnedWorkspaces || 2));

      const chosenWs: WorkspaceSummary | null = resData.activeWorkspace || wsList[0] || null;
      if (chosenWs) {
        setActiveWorkspace(chosenWs);
        localStorage.setItem('active-workspace', JSON.stringify(chosenWs));
        localStorage.setItem('active-workspace-id', chosenWs.id);
      } else {
        setActiveWorkspace(null);
        localStorage.removeItem('active-workspace');
        localStorage.removeItem('active-workspace-id');
      }

      const speaker = resData.user;
      setCurrentUser(speaker);
      localStorage.setItem('logged-in-user-id', speaker.id);
      localStorage.setItem('logged-in-user-data', JSON.stringify(speaker));

      if (chosenWs) {
        await refreshAllData();
      }

      return { success: true };
    } catch (err: any) {
      console.error('loginUserByEmail error:', err);
      return { success: false, error: err.message || 'Network error during Google Sign-in verification.' };
    }
  };

  const logoutUser = () => {
    setCurrentUser(null);
    setWorkspaces([]);
    setActiveWorkspace(null);
    setPendingInvites([]);
    localStorage.removeItem('logged-in-user-id');
    localStorage.removeItem('logged-in-user-data');
    localStorage.removeItem('auth-token');
    localStorage.removeItem('user-workspaces');
    localStorage.removeItem('active-workspace');
    localStorage.removeItem('active-workspace-id');
    const url = new URL(window.location.href);
    url.searchParams.delete('tab');
    url.searchParams.delete('task');
    url.searchParams.delete('ws');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  };


  useEffect(() => {
    localStorage.setItem('active-tab', activeTab);
  }, [activeTab]);

  // Persist datasets (config lists only)

  useEffect(() => {
    localStorage.setItem('config-speakers', JSON.stringify(speakers));
  }, [speakers]);

  useEffect(() => {
    localStorage.setItem('config-product-groups', JSON.stringify(productGroups));
  }, [productGroups]);

  useEffect(() => {
    localStorage.setItem('config-statuses', JSON.stringify(statuses));
  }, [statuses]);

  useEffect(() => {
    localStorage.setItem('config-categories', JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem('config-programs', JSON.stringify(programs));
  }, [programs]);

  useEffect(() => {
    localStorage.setItem('config-cohorts', JSON.stringify(cohorts));
  }, [cohorts]);

  useEffect(() => {
    localStorage.setItem('config-clickup-api-key', clickupApiKey);
  }, [clickupApiKey]);

  useEffect(() => {
    localStorage.setItem('config-gemini-api-key', geminiApiKey);
  }, [geminiApiKey]);

  useEffect(() => {
    localStorage.setItem('config-gemini-model', geminiModel);
  }, [geminiModel]);

  useEffect(() => {
    localStorage.setItem('config-google-client-id', googleClientId);
  }, [googleClientId]);

  useEffect(() => {
    localStorage.setItem('config-require-google-login', String(requireGoogleLogin));
  }, [requireGoogleLogin]);

  useEffect(() => {
    localStorage.setItem('config-google-allowed-domains', googleAllowedDomains);
  }, [googleAllowedDomains]);

  useEffect(() => {
    localStorage.setItem('config-sharable-calendar-sources', sharableCalendarSources);
  }, [sharableCalendarSources]);

  useEffect(() => {
    localStorage.setItem('config-sharable-calendar-stages', sharableCalendarStages);
  }, [sharableCalendarStages]);

  useEffect(() => {
    localStorage.setItem('config-digest-recipient', digestRecipient);
  }, [digestRecipient]);

  useEffect(() => {
    localStorage.setItem('config-digest-app-url', digestAppUrl);
  }, [digestAppUrl]);

  useEffect(() => {
    localStorage.setItem('config-digest-smtp-host', digestSMTPHost);
  }, [digestSMTPHost]);

  useEffect(() => {
    localStorage.setItem('config-digest-smtp-port', digestSMTPPort);
  }, [digestSMTPPort]);

  useEffect(() => {
    localStorage.setItem('config-digest-smtp-user', digestSMTPUser);
  }, [digestSMTPUser]);

  useEffect(() => {
    localStorage.setItem('config-digest-smtp-pass', digestSMTPPass);
  }, [digestSMTPPass]);


  // Helper to persist to API
  const [syncStatus, setSyncStatus] = useState<'syncing' | 'synced' | 'error'>('synced');
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);

  const persistChange = async (action: 'create' | 'update' | 'delete' | 'batch-import', type: string, id: string | null, data: any) => {
    setSyncStatus('syncing');
    const writePromise = pendingWritesRef.current.then(async () => {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'x-workspace-id': localStorage.getItem('active-workspace-id') || 'ws-default',
          'x-active-tab': localStorage.getItem('active-tab') || ''
        };
        const savedUserId = localStorage.getItem('logged-in-user-id');
        if (savedUserId) {
          headers['x-user-id'] = savedUserId;
        }
        const authToken = localStorage.getItem('auth-token');
        if (authToken) {
          headers['Authorization'] = `Bearer ${authToken}`;
        }

        const response = await fetch('/api/data', {
          method: 'POST',
          headers,
          body: JSON.stringify({ action, type, id, data })
        });
        if (response.ok) {
          setSyncStatus('synced');
          setLastSyncError(null);
          return { success: true as const };
        }
        const errorText = await response.text();
        let errorMessage = 'Validation error. Change was not saved.';
        try {
          const parsed = JSON.parse(errorText);
          if (parsed?.error) errorMessage = parsed.error;
        } catch {
          // response wasn't JSON, keep default message
        }
        console.error(`Persist failed for ${type} ${action}:`, errorText);
        setSyncStatus('error');
        setLastSyncError(errorMessage);
        return { success: false as const, error: errorMessage };
      } catch (err: any) {
        console.error(`Failed to connect to API for ${type} ${action}:`, err);
        setSyncStatus('error');
        setLastSyncError('Network error. Check your connection.');
        return { success: false as const, error: 'Network error. Check your connection.' };
      }
    });

    pendingWritesRef.current = writePromise.then(() => undefined, () => undefined);
    return writePromise;
  };

  // Mounting effect to fetch all data from MongoDB
  const [isLoading, setIsLoading] = useState(true);

  const [unreleasedMeetingCounts, setUnreleasedMeetingCounts] = useState<{
    'tarun-meetings': number;
    'meetings': number;
    'admin': number;
    'issues': number;
    'feature-requests': number;
  }>({
    'tarun-meetings': 0,
    'meetings': 0,
    'admin': 0,
    'issues': 0,
    'feature-requests': 0
  });

  const fetchUnreleasedMeetingCounts = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }
      const response = await dedupedFetch('/api/data?action=unreleased-meeting-task-counts', { headers });
      if (response.ok) {
        const resData = await response.json();
        if (resData.success && resData.counts) {
          setUnreleasedMeetingCounts(resData.counts);
        }
      }
    } catch (err) {
      console.error('Failed to fetch unreleased meeting task counts:', err);
    }
  }, []);

  const [dashboardCounts, setDashboardCounts] = useState<any>(null);
  const [isLoadingCounts, setIsLoadingCounts] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [isLoadingCalendar, setIsLoadingCalendar] = useState(false);
  const [isLoadingSprint, setIsLoadingSprint] = useState(false);
  const [loadedTabs, setLoadedTabs] = useState<string[]>([]);
  const [highlightedCallId, setHighlightedCallId] = useState<string | null>(null);
  const [meetingSearchQuery, setMeetingSearchQuery] = useState<string>('');
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());

  // Helper to load tab dataset on-demand
  const loadTabData = useCallback(async (tabName: string) => {
    const tabToType: Record<string, string[]> = {
      'product': ['products'],
      'plan': ['plans', 'products', 'projects', 'contentItems', 'dailyIssues'],
      'projects': ['projects'],
      'meetings': ['studentMeetings', 'amaSessions', 'products'],
      'admin': ['adminCalls', 'products'],
      'tarun-meetings': ['tarunSirMeetings', 'products'],
      'content': ['contentItems'],
      'product-wise': [],
      'issues': ['dailyIssues'],
      'feature-requests': ['dailyIssues'],
      'adoption': ['featureAdoptions'],
      'campaigns': ['campaigns'],
      'challenges': ['challenges', 'products']
    };

    const typesToLoad = tabToType[tabName] || [];
    if (typesToLoad.length === 0) return;

    const shouldRefresh = tabName === 'campaigns';
    const allAlreadyLoaded = typesToLoad.every(type => loadedTabs.includes(type));
    if (allAlreadyLoaded && !shouldRefresh) return;

    setSyncStatus('syncing');
    try {
      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }

      await Promise.all(typesToLoad.map(async (type) => {
        if (loadedTabs.includes(type) && !shouldRefresh) return;

        const response = await dedupedFetch(`/api/data?action=tab-data&type=${type}`, { headers });
        if (response.ok) {
          const resData = await response.json();
          if (resData.success && resData.data) {
            const dataList = resData.data;
            if (type === 'products') setProductItems(dataList);
            if (type === 'plans') setPlanItems(dataList);
            if (type === 'projects') setStudentProjects(dataList);
            if (type === 'amaSessions') setAMASessions(dataList);
            if (type === 'studentMeetings') setStudentMeetings(dataList);
            if (type === 'adminCalls') setAdminCalls(dataList);
            if (type === 'tarunSirMeetings') setTarunSirMeetings(dataList);
            if (type === 'contentItems') setContentItems(dataList);
            if (type === 'dailyIssues') setDailyIssues(dataList);
            if (type === 'challenges') setChallenges(dataList);
            if (type === 'featureAdoptions') setFeatureAdoptions(dataList);
            if (type === 'campaigns') setCampaigns(dataList);

            setLoadedTabs(prev => prev.includes(type) ? prev : [...prev, type]);
          }
        }
      }));
      setSyncStatus('synced');
    } catch (err) {
      console.error(`Failed to lazy load tab data for ${tabName}:`, err);
      setSyncStatus('error');
    }
  }, [loadedTabs]);

  // Effect to lazy-load tab datasets when activeTab changes
  useEffect(() => {
    if (activeTab && activeTab !== 'dashboard' && activeTab !== 'calendar' && activeTab !== 'config') {
      loadTabData(activeTab);
    }
  }, [activeTab]);


  const fetchDashboardCounts = useCallback(async (
    dateRangeType: string,
    customStartDate?: string,
    customEndDate?: string,
    statusType?: string,
    hideReleased?: boolean
  ) => {
    setIsLoadingCounts(true);
    setSyncStatus('syncing');
    try {
      const params = new URLSearchParams();
      params.append('action', 'dashboard-counts');
      if (dateRangeType) params.append('dateRangeType', dateRangeType);
      if (statusType) params.append('statusType', statusType);
      if (customStartDate) params.append('startDate', customStartDate);
      if (customEndDate) params.append('endDate', customEndDate);
      if (hideReleased) params.append('hideReleased', 'true');

      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }

      const response = await dedupedFetch(`/api/data?${params.toString().replace(/\+/g, '%20')}`, { headers });
      if (response.ok) {
        const resData = await response.json();
        if (resData.success && resData.data) {
          setDashboardCounts(resData.data);
          setSyncStatus('synced');
        }
      } else {
        setSyncStatus('error');
      }
    } catch (err) {
      console.error('Failed to fetch dashboard counts:', err);
      setSyncStatus('error');
    } finally {
      setIsLoadingCounts(false);
    }
  }, []);

  // Refresh dashboard counts when user navigates to the dashboard tab
  useEffect(() => {
    if (activeTab === 'dashboard' && !isLoading) {
      fetchDashboardCounts('all', '', '', 'clickup', true);
    }
  }, [activeTab, isLoading, fetchDashboardCounts]);

  const fetchDashboardList = useCallback(async (
    source: string,
    poc: string,
    status: string,
    statusType: string,
    productGroup: string,
    meetingCategory: string,
    dateRangeType: string,
    customStartDate?: string,
    customEndDate?: string,
    extraParams?: Record<string, string>,
    page = 1,
    limit = 10
  ): Promise<{ tasks: any[]; total: number }> => {
    setSyncStatus('syncing');
    try {
      const params = new URLSearchParams();
      params.append('action', 'dashboard-list');
      if (source) params.append('source', source);
      if (poc) params.append('poc', poc);
      if (status) params.append('status', status);
      if (statusType) params.append('statusType', statusType);
      if (productGroup) params.append('productGroup', productGroup);
      if (meetingCategory) params.append('meetingCategory', meetingCategory);
      if (dateRangeType) params.append('dateRangeType', dateRangeType);
      if (customStartDate) params.append('startDate', customStartDate);
      if (customEndDate) params.append('endDate', customEndDate);
      params.append('page', String(page));
      params.append('limit', String(limit));
      if (extraParams) {
        Object.entries(extraParams).forEach(([k, v]) => {
          if (v) params.append(k, v);
        });
      }

      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }

      const response = await dedupedFetch(`/api/data?${params.toString().replace(/\+/g, '%20')}`, { headers });
      if (response.ok) {
        const resData = await response.json();
        setSyncStatus('synced');
        if (resData.success && resData.data) {
          return { tasks: resData.data, total: resData.total || 0 };
        }
      }
      setSyncStatus('error');
      return { tasks: [], total: 0 };
    } catch (err) {
      console.error('Failed to fetch dashboard list:', err);
      setSyncStatus('error');
      return { tasks: [], total: 0 };
    }
  }, []);

  const fetchProductBreakdownData = useCallback(async (options: {
    product: string;
    page: number;
    limit: number;
    search?: string;
    superPriority?: boolean;
    statuses?: string[];
    pocs?: string[];
    sortField?: string;
    sortAsc?: boolean;
    exportAll?: boolean;
  }) => {
    setSyncStatus('syncing');
    try {
      const params = new URLSearchParams();
      params.append('action', 'product-breakdown-data');
      params.append('product', options.product);
      params.append('page', String(options.page));
      params.append('limit', String(options.limit));
      if (options.exportAll) params.append('exportAll', 'true');
      if (options.search) params.append('search', options.search);
      if (options.superPriority) params.append('superPriority', 'true');
      if (options.statuses && options.statuses.length > 0) {
        params.append('statuses', options.statuses.join(','));
      }
      if (options.pocs && options.pocs.length > 0) {
        params.append('pocs', options.pocs.join(','));
      }
      if (options.sortField) params.append('sortField', options.sortField);
      if (options.sortAsc !== undefined) params.append('sortAsc', String(options.sortAsc));

      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }

      const response = await dedupedFetch(`/api/data?${params.toString().replace(/\+/g, '%20')}`, { headers });
      if (response.ok) {
        const resData = await response.json();
        setSyncStatus('synced');
        return resData;
      }
      setSyncStatus('error');
      return { success: false, data: [], totalItems: 0, totalPages: 1 };
    } catch (err) {
      console.error('Failed to fetch product breakdown data:', err);
      setSyncStatus('error');
      return { success: false, data: [], totalItems: 0, totalPages: 1 };
    }
  }, []);

  const fetchSupportDocsData = useCallback(async (options: {
    page: number;
    limit: number;
    search?: string;
    docStatus?: 'all' | 'has-link' | 'missing-link';
    sortField?: string;
    sortAsc?: boolean;
  }) => {
    setSyncStatus('syncing');
    try {
      const params = new URLSearchParams();
      params.append('action', 'support-docs-data');
      params.append('page', String(options.page));
      params.append('limit', String(options.limit));
      if (options.search) params.append('search', options.search);
      if (options.docStatus) params.append('docStatus', options.docStatus);
      if (options.sortField) params.append('sortField', options.sortField);
      if (options.sortAsc !== undefined) params.append('sortAsc', String(options.sortAsc));

      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }

      const response = await dedupedFetch(`/api/data?${params.toString().replace(/\+/g, '%20')}`, { headers });
      if (response.ok) {
        const resData = await response.json();
        setSyncStatus('synced');
        return resData;
      }
      setSyncStatus('error');
      return { success: false, data: [], totalItems: 0, totalPages: 1, page: 1, limit: options.limit, totalRequired: 0, totalWithDocs: 0, totalMissing: 0 };
    } catch (err) {
      console.error('Failed to fetch support docs data:', err);
      setSyncStatus('error');
      return { success: false, data: [], totalItems: 0, totalPages: 1, page: 1, limit: options.limit, totalRequired: 0, totalWithDocs: 0, totalMissing: 0 };
    }
  }, []);

  const fetchTeamAssignees = useCallback(async (options: {
    page: number;
    limit: number;
    search?: string;
    hideReleased?: boolean;
    sortField?: string;
    sortAsc?: boolean;
  }) => {
    setSyncStatus('syncing');
    try {
      const params = new URLSearchParams();
      params.append('action', 'team-assignees');
      params.append('page', String(options.page));
      params.append('limit', String(options.limit));
      if (options.search) params.append('search', options.search);
      if (options.hideReleased) params.append('hideReleased', 'true');
      if (options.sortField) params.append('sortField', options.sortField);
      if (options.sortAsc !== undefined) params.append('sortAsc', String(options.sortAsc));

      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }

      const response = await dedupedFetch(`/api/data?${params.toString().replace(/\+/g, '%20')}`, { headers });
      if (response.ok) {
        const resData = await response.json();
        setSyncStatus('synced');
        return resData;
      }
      setSyncStatus('error');
      return { success: false, data: [], totalItems: 0, totalPages: 1 };
    } catch (err) {
      console.error('Failed to fetch team assignees:', err);
      setSyncStatus('error');
      return { success: false, data: [], totalItems: 0, totalPages: 1 };
    }
  }, []);

  const fetchTeamMemberTasks = useCallback(async (options: {
    name: string;
    hideReleased?: boolean;
    search?: string;
  }) => {
    setSyncStatus('syncing');
    try {
      const params = new URLSearchParams();
      params.append('action', 'team-member-tasks');
      params.append('name', options.name);
      if (options.hideReleased) params.append('hideReleased', 'true');
      if (options.search) params.append('search', options.search);

      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }

      const response = await dedupedFetch(`/api/data?${params.toString().replace(/\+/g, '%20')}`, { headers });
      if (response.ok) {
        const resData = await response.json();
        setSyncStatus('synced');
        return resData;
      }
      setSyncStatus('error');
      return { success: false, data: [] };
    } catch (err) {
      console.error('Failed to fetch team member tasks:', err);
      setSyncStatus('error');
      return { success: false, data: [] };
    }
  }, []);

  const fetchPaginatedMeetingsData = useCallback(async (options: {
    type: 'amaSessions' | 'adminCalls' | 'tarunSirMeetings' | 'stakeholderMeetings' | 'amaFeedback' | 'adminFeedback' | 'tarunFeedback' | 'stakeholderFeedback' | 'dailyIssues' | 'featureRequests' | 'challenges';
    tabId?: string;
    page: number;
    limit: number;
    search?: string;
    superPriority?: boolean;
    priority?: string;
    product?: string;
    statuses?: string[];
    categories?: string[];
    programs?: string[];
    pocs?: string[];
    sortField?: string;
    sortAsc?: boolean;
    departments?: string[];
    cohorts?: string[];
    blockersOnly?: boolean;
    requestType?: 'BUG' | 'FEATURE';
    issueType?: 'Bug' | 'Improvement' | 'All';
  }) => {
    setSyncStatus('syncing');
    try {
      const params = new URLSearchParams();
      params.append('action', 'paginated-meetings-data');
      params.append('type', options.type);
      if (options.tabId) params.append('tabId', options.tabId);
      params.append('page', String(options.page));
      params.append('limit', String(options.limit));
      if (options.search) params.append('search', options.search);
      if (options.superPriority) params.append('superPriority', 'true');
      if (options.priority) params.append('priority', options.priority);
      if (options.product) params.append('product', options.product);
      if (options.statuses && options.statuses.length > 0) {
        params.append('statuses', options.statuses.join(','));
      }
      if (options.categories && options.categories.length > 0) {
        params.append('categories', options.categories.join(','));
      }
      if (options.programs && options.programs.length > 0) {
        params.append('programs', options.programs.join(','));
      }
      if (options.pocs && options.pocs.length > 0) {
        params.append('pocs', options.pocs.join(','));
      }
      if (options.departments && options.departments.length > 0) {
        params.append('departments', options.departments.join(','));
      }
      if (options.cohorts && options.cohorts.length > 0) {
        params.append('cohorts', options.cohorts.join(','));
      }
      if (options.blockersOnly) {
        params.append('blockersOnly', 'true');
      }
      if (options.requestType) {
        params.append('requestType', options.requestType);
      }
      if (options.issueType) {
        params.append('issueType', options.issueType);
      }
      if (options.sortField) params.append('sortField', options.sortField);
      if (options.sortAsc !== undefined) params.append('sortAsc', String(options.sortAsc));

      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }

      const response = await dedupedFetch(`/api/data?${params.toString().replace(/\+/g, '%20')}`, { headers });
      if (response.ok) {
        const resData = await response.json();
        setSyncStatus('synced');
        return resData;
      }
      setSyncStatus('error');
      return { success: false, data: [], totalItems: 0, totalPages: 1 };
    } catch (err) {
      console.error('Failed to fetch paginated meetings data:', err);
      setSyncStatus('error');
      return { success: false, data: [], totalItems: 0, totalPages: 1 };
    }
  }, []);

  const searchGlobalTasks = useCallback(async (query: string) => {
    try {
      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }
      const response = await dedupedFetch(`/api/data?action=global-search&q=${encodeURIComponent(query)}`, { headers });
      if (response.ok) {
        return await response.json();
      }
    } catch (err) {
      console.error('Failed to perform global search:', err);
    }
    return { success: false, data: [] };
  }, []);

  const loadCalendarMonth = useCallback(async (year: number, month: number) => {
    setIsLoadingCalendar(true);
    setSyncStatus('syncing');
    try {
      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }

      const searchParams = new URLSearchParams(window.location.search);
      const isPublicCalendar = searchParams.get('public-calendar') === 'true';
      let url = `/api/data?action=calendar-events&year=${year}&month=${month}`;
      if (isPublicCalendar) {
        url += '&public-calendar=true';
      }

      const response = await dedupedFetch(url, { headers });
      if (response.ok) {
        const resData = await response.json();
        if (resData.success && resData.data) {
          setCalendarEvents(resData.data);
          setSyncStatus('synced');
        }
      } else {
        setSyncStatus('error');
      }
    } catch (err) {
      console.error('Failed to fetch calendar events:', err);
      setSyncStatus('error');
    } finally {
      setIsLoadingCalendar(false);
    }
  }, []);

  // PWA App Badge Overdue Count Calculator
  const totalOverdueCount = useMemo(() => {
    const seen = new Set<string>();
    const allEvts = (calendarEvents || [])
      .filter((evt: any) => {
        if (seen.has(evt.id)) return false;
        seen.add(evt.id);
        return true;
      });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return allEvts.filter(evt => {
      if (evt.isCompleted || evt.isResolved) return false;
      const evtDate = new Date(evt.dateStr);
      evtDate.setHours(0, 0, 0, 0);
      return evtDate < today;
    }).length;
  }, [calendarEvents]);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && 'setAppBadge' in navigator) {
      if (totalOverdueCount > 0) {
        navigator.setAppBadge(totalOverdueCount).catch(err => {
          console.error('Failed to set app badge:', err);
        });
      } else {
        navigator.clearAppBadge().catch(err => {
          console.error('Failed to clear app badge:', err);
        });
      }
    }
  }, [totalOverdueCount]);



  const loadCommentsForTask = useCallback(async (itemId: string) => {
    setSyncStatus('syncing');
    try {
      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }

      const response = await dedupedFetch(`/api/data?action=comments&itemId=${itemId}`, { headers });
      if (response.ok) {
        const resData = await response.json();
        if (resData.success && resData.data) {
          setComments(prev => {
            const filtered = prev.filter(c => c.itemId !== itemId);
            return [...filtered, ...resData.data];
          });
          setSyncStatus('synced');
        }
      } else {
        setSyncStatus('error');
      }
    } catch (err) {
      console.error('Failed to load comments for task:', err);
      setSyncStatus('error');
    }
  }, []);

  const fetchSprintData = useCallback(async (monthLabel: string) => {
    setIsLoadingSprint(true);
    setSyncStatus('syncing');
    try {
      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }

      const response = await dedupedFetch(`/api/data?action=sprint-planning-data&monthLabel=${encodeURIComponent(monthLabel)}`, { headers });
      if (response.ok) {
        const resData = await response.json();
        if (resData.success && resData.data) {
          const { plans, products, projects, contentItems, dailyIssues, studentMeetings } = resData.data;
          setPlanItems(plans);
          setProductItems(products);
          setStudentProjects(projects);
          setContentItems(contentItems);
          setDailyIssues(dailyIssues);
          if (studentMeetings !== undefined) {
            setStudentMeetings(studentMeetings);
          }

          // Clear loaded status for lists so they fetch full content if switched back
          setLoadedTabs(prev => prev.filter(t => !['products', 'projects', 'contentItems', 'dailyIssues', 'studentMeetings'].includes(t)));
          setSyncStatus('synced');
        }
      } else {
        setSyncStatus('error');
      }
    } catch (err) {
      console.error('Failed to fetch sprint data:', err);
      setSyncStatus('error');
    } finally {
      setIsLoadingSprint(false);
    }
  }, []);

  // Reusable data fetch — used on mount AND by the "Refresh Data" button
  const refreshAllData = async (): Promise<{ success: boolean; updatedSheets: number; error?: string }> => {
    setSyncStatus('syncing');
    let updatedSheets = 0;
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const feedbackId = searchParams.get('feedback');
      const feedbackCategory = searchParams.get('category');
      const isPublicCalendar = searchParams.get('public-calendar') === 'true';

      let url = '/api/data';
      const params = new URLSearchParams();
      if (feedbackId) {
        params.append('feedback', feedbackId);
        if (feedbackCategory) {
          params.append('category', feedbackCategory);
        }
      } else if (isPublicCalendar) {
        params.append('public-calendar', 'true');
      } else {
        params.append('action', 'init');
      }
      params.append('_t', Date.now().toString());
      const queryString = params.toString().replace(/\+/g, '%20');
      if (queryString) {
        url += `?${queryString}`;
      }

      const headers: Record<string, string> = {};
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (savedUserId) {
        headers['x-user-id'] = savedUserId;
      }

      const response = await dedupedFetch(url, { headers });
      if (!response.ok) {
        setSyncStatus('error');
        return { success: false, updatedSheets: 0, error: 'Server returned an error' };
      }
      const resData = await response.json();
      if (resData.success && resData.data) {
        const db = resData.data;
        if (db.products !== undefined) { setProductItems(db.products); updatedSheets++; }
        if (db.plans !== undefined) { setPlanItems(db.plans); updatedSheets++; }
        if (db.projects !== undefined) { setStudentProjects(db.projects); updatedSheets++; }
        if (db.amaSessions !== undefined) { setAMASessions(db.amaSessions); updatedSheets++; }
        if (db.studentMeetings !== undefined) { setStudentMeetings(db.studentMeetings); updatedSheets++; }
        if (db.adminCalls !== undefined) { setAdminCalls(db.adminCalls); updatedSheets++; }
        if (db.tarunSirMeetings !== undefined) { setTarunSirMeetings(db.tarunSirMeetings); updatedSheets++; }
        if (db.stakeholderMeetings !== undefined) { setStakeholderMeetings(db.stakeholderMeetings); updatedSheets++; }
        if (db.contentItems !== undefined) { setContentItems(db.contentItems); updatedSheets++; }
        if (db.dailyIssues !== undefined) { setDailyIssues(db.dailyIssues); updatedSheets++; }
        if (db.challenges !== undefined) { setChallenges(db.challenges); updatedSheets++; }
        if (db.featureAdoptions !== undefined) { setFeatureAdoptions(db.featureAdoptions); updatedSheets++; }
        if (db.campaigns !== undefined) { setCampaigns(db.campaigns); updatedSheets++; }
        if (db.directoryContacts !== undefined) { setDirectoryContacts(db.directoryContacts); updatedSheets++; }
        if (db.repoTabs !== undefined) { setRepoTabs(db.repoTabs); updatedSheets++; }
        if (db.repoDocs !== undefined) { setRepoDocs(db.repoDocs); updatedSheets++; }
        if (db.releaseNotes !== undefined) { setReleaseNotes(db.releaseNotes); updatedSheets++; }
        if (db.stickyNotes !== undefined) { setStickyNotes(db.stickyNotes); updatedSheets++; }
        if (db.stickyNotesCompletedCount !== undefined) {
          setCompletedNotesCount(db.stickyNotesCompletedCount[0]?.count || 0);
        }

        if (db.speakers !== undefined) {
          setSpeakers(db.speakers);
          const savedUserId = localStorage.getItem('logged-in-user-id');
          if (savedUserId) {
            if (savedUserId.startsWith('guest-')) {
              const savedUserData = localStorage.getItem('logged-in-user-data');
              if (savedUserData) {
                try {
                  setCurrentUser(JSON.parse(savedUserData));
                } catch (e) {
                  const email = savedUserId.replace('guest-', '');
                  setCurrentUser({
                    id: savedUserId,
                    name: email.split('@')[0],
                    email,
                    role: 'Guest',
                    isGuest: true
                  } as any);
                }
              }
            } else {
              const matchedUser = db.speakers.find((s: any) => s.id === savedUserId);
              if (matchedUser) {
                setCurrentUser(matchedUser);
                localStorage.setItem('logged-in-user-data', JSON.stringify(matchedUser));
              }
            }
          }
          updatedSheets++;
        }
        if (db.productGroups !== undefined) { setProductGroups(db.productGroups); updatedSheets++; }
        if (db.statuses !== undefined) { setStatuses(db.statuses); updatedSheets++; }
        if (db.organizations !== undefined) { setOrganizations(db.organizations); updatedSheets++; }
        if (db.categories !== undefined) { setCategories(db.categories); updatedSheets++; }
        if (db.programs !== undefined) { setPrograms(db.programs); updatedSheets++; }
        if (db.cohorts !== undefined) { setCohorts(db.cohorts); updatedSheets++; }
        if (db.comments !== undefined) { setComments(db.comments); updatedSheets++; }

        if (db.formConfigs) { setFormConfigs(db.formConfigs); }
        if (db.feedbackSubmissions) { setFeedbackSubmissions(db.feedbackSubmissions); }

        if (db.settings) {
          const clickupSetting = db.settings.find((s: any) => s.key === 'clickupApiKey');
          if (clickupSetting) setClickupApiKey(clickupSetting.value || '');

          const geminiSetting = db.settings.find((s: any) => s.key === 'geminiApiKey');
          if (geminiSetting) setGeminiApiKey(geminiSetting.value || '');

          const geminiModelSetting = db.settings.find((s: any) => s.key === 'geminiModel');
          if (geminiModelSetting) setGeminiModel(geminiModelSetting.value || 'gemini-1.5-flash-latest');

          const gClientIdSetting = db.settings.find((s: any) => s.key === 'googleClientId');
          if (gClientIdSetting) setGoogleClientId(gClientIdSetting.value || '');

          const gReqLoginSetting = db.settings.find((s: any) => s.key === 'requireGoogleLogin');
          if (gReqLoginSetting) setRequireGoogleLogin(gReqLoginSetting.value === 'true');

          const gAllowedDomainsSetting = db.settings.find((s: any) => s.key === 'googleAllowedDomains');
          if (gAllowedDomainsSetting) setGoogleAllowedDomains(gAllowedDomainsSetting.value || '');

          const calSourcesSetting = db.settings.find((s: any) => s.key === 'sharableCalendarSources');
          if (calSourcesSetting) setSharableCalendarSources(calSourcesSetting.value || '');

          const calStagesSetting = db.settings.find((s: any) => s.key === 'sharableCalendarStages');
          if (calStagesSetting) setSharableCalendarStages(calStagesSetting.value || 'Specs,UI/UX,Review,Dev,Release');

          const workspaceNameSetting = db.settings.find((s: any) => s.key === 'workspaceName');
          if (workspaceNameSetting && workspaceNameSetting.value) {
            setWorkspaceName(workspaceNameSetting.value);
            localStorage.setItem('config-workspace-name', workspaceNameSetting.value);
          }
          const workspaceLogoSetting = db.settings.find((s: any) => s.key === 'workspaceLogoUrl');
          if (workspaceLogoSetting !== undefined) {
            const logoVal = workspaceLogoSetting.value || '';
            setWorkspaceLogoUrl(logoVal);
            localStorage.setItem('config-workspace-logo-url', logoVal);
          }

          const workingDaysSetting = db.settings.find((s: any) => s.key === 'workingDays');
          const stakeholderTabsSetting = db.settings.find((s: any) => s.key === 'stakeholderTabs');
          if (stakeholderTabsSetting) {
            try {
              const parsed = JSON.parse(stakeholderTabsSetting.value || '[]');
              if (Array.isArray(parsed) && parsed.length > 0) {
                setStakeholderTabs(parsed);
                localStorage.setItem('config-stakeholder-tabs', JSON.stringify(parsed));
                if (pendingInitialUrlTabRef.current) {
                  const resolved = resolveValidTabParam(pendingInitialUrlTabRef.current, parsed);
                  pendingInitialUrlTabRef.current = null;
                  if (resolved) {
                    rawSetActiveTab(resolved);
                  }
                }
              }
            } catch { }
          }
          if (pendingInitialUrlTabRef.current) {
            pendingInitialUrlTabRef.current = null;
          }
          if (workingDaysSetting) {
            try {
              const parsed = JSON.parse(workingDaysSetting.value || '[]');
              if (Array.isArray(parsed)) setWorkingDays(parsed);
            } catch { }
          }

          const clickupStatusOrderSetting = db.settings.find((s: any) => s.key === 'clickupStatusOrder');
          if (clickupStatusOrderSetting) {
            try {
              const parsed = JSON.parse(clickupStatusOrderSetting.value || '[]');
              if (Array.isArray(parsed)) setClickupStatusOrder(parsed);
            } catch { }
          }

          const holidaysSetting = db.settings.find((s: any) => s.key === 'holidays');
          if (holidaysSetting) {
            try {
              const parsed = JSON.parse(holidaysSetting.value || '[]');
              if (Array.isArray(parsed)) setHolidays(parsed);
            } catch { }
          }

          const workingHoursSetting = db.settings.find((s: any) => s.key === 'workingHoursPerDay');
          if (workingHoursSetting) {
            const parsed = parseFloat(workingHoursSetting.value || '');
            if (Number.isFinite(parsed) && parsed > 0) setWorkingHoursPerDay(parsed);
          }

          const teamClickupSetting = db.settings.find((s: any) => s.key === 'teamClickupMembers');
          if (teamClickupSetting) {
            try {
              const parsed = JSON.parse(teamClickupSetting.value || '[]');
              if (Array.isArray(parsed)) setTeamClickupMembers(parsed);
            } catch { }
          }

          const clickupRolesSetting = db.settings.find((s: any) => s.key === 'clickupMemberRoles');
          if (clickupRolesSetting) {
            try {
              const parsed = JSON.parse(clickupRolesSetting.value || '{}');
              if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) setClickupMemberRoles(parsed);
            } catch { }
          }

          const recipientSetting = db.settings.find((s: any) => s.key === 'digestRecipient');
          if (recipientSetting) setDigestRecipient(recipientSetting.value || '');

          const appUrlSetting = db.settings.find((s: any) => s.key === 'digestAppUrl');
          if (appUrlSetting) setDigestAppUrl(appUrlSetting.value || '');

          const smtpHostSetting = db.settings.find((s: any) => s.key === 'digestSMTPHost');
          if (smtpHostSetting) setDigestSMTPHost(smtpHostSetting.value || '');

          const smtpPortSetting = db.settings.find((s: any) => s.key === 'digestSMTPPort');
          if (smtpPortSetting) setDigestSMTPPort(smtpPortSetting.value || '');

          const smtpUserSetting = db.settings.find((s: any) => s.key === 'digestSMTPUser');
          if (smtpUserSetting) setDigestSMTPUser(smtpUserSetting.value || '');

          const smtpPassSetting = db.settings.find((s: any) => s.key === 'digestSMTPPass');
          if (smtpPassSetting) setDigestSMTPPass(smtpPassSetting.value || '');

          const freqSetting = db.settings.find((s: any) => s.key === 'digestFrequency');
          if (freqSetting) setDigestFrequency(freqSetting.value || 'weekly');

          const timeSetting = db.settings.find((s: any) => s.key === 'digestTime');
          if (timeSetting) setDigestTime(timeSetting.value || '09:00');

          const daySetting = db.settings.find((s: any) => s.key === 'digestDayOfWeek');
          if (daySetting) setDigestDayOfWeek(daySetting.value || 'Monday');
        }
        setSyncStatus('synced');

        // Also fetch active tab data or dashboard data initially if authenticated
        const host = window.location.host || '';
        const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1') || host.includes('3000') || host.includes('5173');
        if (savedUserId || isLocalhost) {
          // Always preload calendar events for overdue badge accuracy
          const today = new Date();
          loadCalendarMonth(today.getFullYear(), today.getMonth());
          fetchUnreleasedMeetingCounts();
        }

        const loadedKeys = [
          'products', 'plans', 'projects', 'amaSessions', 'studentMeetings',
          'adminCalls', 'tarunSirMeetings', 'contentItems', 'dailyIssues',
          'challenges', 'featureAdoptions'
        ];
        setLoadedTabs(prev => {
          const next = new Set([...prev, ...loadedKeys]);
          return Array.from(next);
        });

        return { success: true, updatedSheets };
      }
      setSyncStatus('error');
      return { success: false, updatedSheets: 0, error: 'No data returned from server' };
    } catch (err: any) {
      console.error('Failed to load database data:', err);
      setSyncStatus('error');
      return { success: false, updatedSheets: 0, error: err.message || 'Network error' };
    }
  };

  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;
    refreshMyWorkspaces().finally(() => {
      refreshAllData().finally(() => setIsLoading(false));
    });
  }, []);

  // Auto-sync Admin Call status based on related tasks
  useEffect(() => {
    if (isLoading) return;

    let changed = false;
    const updatedCalls = adminCalls.map(call => {
      const relatedTasks = productItems.filter(item =>
        !item.id.startsWith('prod-temp-') &&
        item.notes &&
        item.notes.includes(`Admin Call ID: ${call.id}`)
      );

      if (relatedTasks.length > 0) {
        const allDone = relatedTasks.every(task => {
          if (task.finalReleaseCompleted) return true;
          if (!task.status) return false;
          const s = task.status.toLowerCase();
          return s === 'delivered' || s === 'completed' || s === 'done' || s === 'closed';
        });
        const targetStatus = allDone ? 'Completed' : 'Pending Actions';

        if (call.status !== targetStatus) {
          changed = true;
          const updatedCall = { ...call, status: targetStatus as any };
          persistChange('update', 'adminCalls', call.id, updatedCall);
          return updatedCall;
        }
      }
      return call;
    });

    if (changed) {
      setAdminCalls(updatedCalls);
    }
  }, [productItems, adminCalls, isLoading]);

  // Auto-sync AMA Session status based on related tasks
  useEffect(() => {
    if (isLoading) return;

    let changed = false;
    const updatedSessions = amaSessions.map(session => {
      const relatedTasks = productItems.filter(item =>
        !item.id.startsWith('prod-temp-') &&
        item.notes &&
        item.notes.includes(`AMA Session ID: ${session.id}`)
      );

      if (relatedTasks.length > 0) {
        const allDone = relatedTasks.every(task => {
          if (task.finalReleaseCompleted) return true;
          if (!task.status) return false;
          const s = task.status.toLowerCase();
          return s === 'delivered' || s === 'completed' || s === 'done' || s === 'closed';
        });
        const targetStatus = allDone ? 'Completed' : 'Pending Actions';

        if (session.status !== targetStatus) {
          changed = true;
          const updatedSession = { ...session, status: targetStatus as any };
          persistChange('update', 'amaSessions', session.id, updatedSession);
          return updatedSession;
        }
      }
      return session;
    });

    if (changed) {
      setAMASessions(updatedSessions);
    }
  }, [productItems, amaSessions, isLoading]);

  // Auto-sync Tarun Sir Meeting status based on related tasks
  useEffect(() => {
    if (isLoading) return;

    let changed = false;
    const updatedMeetings = tarunSirMeetings.map(meeting => {
      const relatedTasks = productItems.filter(item =>
        !item.id.startsWith('prod-temp-') &&
        item.notes &&
        item.notes.includes(`Tarun Sir Meeting ID: ${meeting.id}`)
      );

      if (relatedTasks.length > 0) {
        const allDone = relatedTasks.every(task => {
          if (task.finalReleaseCompleted) return true;
          if (!task.status) return false;
          const s = task.status.toLowerCase();
          return s === 'delivered' || s === 'completed' || s === 'done' || s === 'closed';
        });
        const targetStatus = allDone ? 'Completed' : 'Pending Actions';

        if (meeting.status !== targetStatus) {
          changed = true;
          const updatedMeeting = { ...meeting, status: targetStatus as any };
          persistChange('update', 'tarunSirMeetings', meeting.id, updatedMeeting);
          return updatedMeeting;
        }
      }
      return meeting;
    });

    if (changed) {
      setTarunSirMeetings(updatedMeetings);
    }
  }, [productItems, tarunSirMeetings, isLoading]);



  const updateClickupApiKey = (key: string) => {
    setClickupApiKey(key);
    persistChange('update', 'settings', 'clickupApiKey', { id: 'clickupApiKey', key: 'clickupApiKey', value: key });
  };

  const updateGeminiApiKey = (key: string) => {
    setGeminiApiKey(key);
    persistChange('update', 'settings', 'geminiApiKey', { id: 'geminiApiKey', key: 'geminiApiKey', value: key });
  };

  const updateGeminiModel = (model: string) => {
    setGeminiModel(model);
    persistChange('update', 'settings', 'geminiModel', { id: 'geminiModel', key: 'geminiModel', value: model });
  };

  const updateGoogleClientId = (val: string) => {
    setGoogleClientId(val);
    persistChange('update', 'settings', 'googleClientId', { id: 'googleClientId', key: 'googleClientId', value: val });
  };

  const updateRequireGoogleLogin = (val: boolean) => {
    setRequireGoogleLogin(val);
    persistChange('update', 'settings', 'requireGoogleLogin', { id: 'requireGoogleLogin', key: 'requireGoogleLogin', value: String(val) });
  };

  const updateGoogleAllowedDomains = (val: string) => {
    setGoogleAllowedDomains(val);
    persistChange('update', 'settings', 'googleAllowedDomains', { id: 'googleAllowedDomains', key: 'googleAllowedDomains', value: val });
  };

  const updateSharableCalendarSources = (val: string) => {
    setSharableCalendarSources(val);
    persistChange('update', 'settings', 'sharableCalendarSources', { id: 'sharableCalendarSources', key: 'sharableCalendarSources', value: val });
  };

  const updateSharableCalendarStages = (val: string) => {
    setSharableCalendarStages(val);
    persistChange('update', 'settings', 'sharableCalendarStages', { id: 'sharableCalendarStages', key: 'sharableCalendarStages', value: val });
  };

  const updateStakeholderTabs = (tabs: StakeholderTabConfig[]) => {
    const clean = [...tabs].sort((a, b) => (a.order || 0) - (b.order || 0)).map((t, i) => ({ ...t, order: i }));
    setStakeholderTabs(clean);
    localStorage.setItem('config-stakeholder-tabs', JSON.stringify(clean));
    persistChange('update', 'settings', 'stakeholderTabs', { id: 'stakeholderTabs', key: 'stakeholderTabs', value: JSON.stringify(clean) });
  };

  const updateWorkspaceBranding = (name: string, logoUrl: string) => {
    const cleanName = name.trim() || 'ProductShip';
    const cleanLogo = logoUrl.trim();
    setWorkspaceName(cleanName);
    setWorkspaceLogoUrl(cleanLogo);
    localStorage.setItem('config-workspace-name', cleanName);
    localStorage.setItem('config-workspace-logo-url', cleanLogo);
    persistChange('update', 'settings', 'workspaceName', { id: 'workspaceName', key: 'workspaceName', value: cleanName });
    persistChange('update', 'settings', 'workspaceLogoUrl', { id: 'workspaceLogoUrl', key: 'workspaceLogoUrl', value: cleanLogo });
  };

  const getStakeholderTabLabel = useCallback((tabId: string) => {
    const found = stakeholderTabs.find(t => t.id === tabId);
    if (found) return found.label;
    if (tabId === 'tarun-meetings') return 'Stakeholder 1';
    if (tabId === 'admin') return 'Stakeholder 2';
    if (tabId === 'meetings') return 'Stakeholder 3';
    return tabId;
  }, [stakeholderTabs]);

  const updateWorkingDays = (days: number[]) => {
    const clean = Array.from(new Set(days)).filter(d => d >= 0 && d <= 6).sort((a, b) => a - b);
    setWorkingDays(clean);
    setWorkingScheduleConfig(clean, holidays, workingHoursPerDay);
    persistChange('update', 'settings', 'workingDays', { id: 'workingDays', key: 'workingDays', value: JSON.stringify(clean) });
  };

  const updateHolidays = (list: HolidayEntry[]) => {
    const clean = [...list].sort((a, b) => a.date.localeCompare(b.date));
    setHolidays(clean);
    setWorkingScheduleConfig(workingDays, clean, workingHoursPerDay);
    persistChange('update', 'settings', 'holidays', { id: 'holidays', key: 'holidays', value: JSON.stringify(clean) });
  };

  const updateWorkingHoursPerDay = (hrs: number) => {
    const clean = Number.isFinite(hrs) && hrs > 0 ? Math.min(24, hrs) : 8;
    setWorkingHoursPerDay(clean);
    setWorkingScheduleConfig(workingDays, holidays, clean);
    persistChange('update', 'settings', 'workingHoursPerDay', { id: 'workingHoursPerDay', key: 'workingHoursPerDay', value: String(clean) });
  };

  const updateClickupStatusOrder = (order: string[]) => {
    const clean = Array.from(new Set(order.map(s => String(s || '').trim().toLowerCase()).filter(Boolean)));
    setClickupStatusOrder(clean);
    persistChange('update', 'settings', 'clickupStatusOrder', {
      id: 'clickupStatusOrder',
      key: 'clickupStatusOrder',
      value: JSON.stringify(clean)
    });
  };

  const updateTeamClickupMembers = (members: string[]) => {
    const clean = Array.from(new Set(members.map(s => String(s || '').trim()).filter(Boolean)));
    setTeamClickupMembers(clean);
    persistChange('update', 'settings', 'teamClickupMembers', {
      id: 'teamClickupMembers',
      key: 'teamClickupMembers',
      value: JSON.stringify(clean)
    });
  };

  const updateClickupMemberRoles = (roles: Record<string, string[]>) => {
    const clean: Record<string, string[]> = {};
    Object.entries(roles || {}).forEach(([k, v]) => {
      const key = String(k || '').trim().toLowerCase();
      if (!key || !Array.isArray(v)) return;
      const cleanRoles = Array.from(new Set(v.map(r => String(r || '').trim().toLowerCase()).filter(Boolean)));
      if (cleanRoles.length > 0) clean[key] = cleanRoles;
    });
    setClickupMemberRoles(clean);
    persistChange('update', 'settings', 'clickupMemberRoles', {
      id: 'clickupMemberRoles',
      key: 'clickupMemberRoles',
      value: JSON.stringify(clean)
    });
  };

  const updateDigestRecipient = (val: string) => {
    setDigestRecipient(val);
    persistChange('update', 'settings', 'digestRecipient', { id: 'digestRecipient', key: 'digestRecipient', value: val });
  };
  const updateDigestAppUrl = (val: string) => {
    setDigestAppUrl(val);
    persistChange('update', 'settings', 'digestAppUrl', { id: 'digestAppUrl', key: 'digestAppUrl', value: val });
  };
  const updateDigestSMTPHost = (val: string) => {
    setDigestSMTPHost(val);
    persistChange('update', 'settings', 'digestSMTPHost', { id: 'digestSMTPHost', key: 'digestSMTPHost', value: val });
  };
  const updateDigestSMTPPort = (val: string) => {
    setDigestSMTPPort(val);
    persistChange('update', 'settings', 'digestSMTPPort', { id: 'digestSMTPPort', key: 'digestSMTPPort', value: val });
  };
  const updateDigestSMTPUser = (val: string) => {
    setDigestSMTPUser(val);
    persistChange('update', 'settings', 'digestSMTPUser', { id: 'digestSMTPUser', key: 'digestSMTPUser', value: val });
  };
  const updateDigestSMTPPass = (val: string) => {
    setDigestSMTPPass(val);
    persistChange('update', 'settings', 'digestSMTPPass', { id: 'digestSMTPPass', key: 'digestSMTPPass', value: val });
  };
  const updateDigestFrequency = (val: string) => {
    setDigestFrequency(val);
    persistChange('update', 'settings', 'digestFrequency', { id: 'digestFrequency', key: 'digestFrequency', value: val });
  };
  const updateDigestTime = (val: string) => {
    setDigestTime(val);
    persistChange('update', 'settings', 'digestTime', { id: 'digestTime', key: 'digestTime', value: val });
  };
  const updateDigestDayOfWeek = (val: string) => {
    setDigestDayOfWeek(val);
    persistChange('update', 'settings', 'digestDayOfWeek', { id: 'digestDayOfWeek', key: 'digestDayOfWeek', value: val });
  };

  // Helper Updaters
  const updateProductItem = (id: string, updated: Partial<ProductItem>) => {
    setProductItems(prev => {
      const oldItem = prev.find(item => item.id === id);
      if (
        (updated.finalReleaseCompleted === true && !oldItem?.finalReleaseCompleted) ||
        (updated.status && ['Released', 'Completed', 'Done', 'released'].includes(updated.status) && oldItem?.status !== updated.status)
      ) {
        triggerReleaseConfetti();
      }
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) {
        persistChange('update', 'products', id, updatedItem);
        setCalendarEvents(evts => evts.map(evt => {
          if (evt.rawItem?.id === id || evt.id?.startsWith(`${id}-`)) {
            return {
              ...evt,
              blocker: updatedItem.blocker !== undefined ? updatedItem.blocker : evt.blocker,
              blockers: updatedItem.blockers !== undefined ? updatedItem.blockers : evt.blockers,
              rawItem: {
                ...evt.rawItem,
                ...updatedItem
              }
            };
          }
          return evt;
        }));
        setStudentProjects(sp => sp.map(p => {
          const oldFeatureName = (oldItem?.feature || '').trim();
          const featureName = (updatedItem.feature || '').trim();
          const projectTitle = (p.title || '').trim();
          if (
            (featureName && projectTitle && projectTitle.toLowerCase() === featureName.toLowerCase()) ||
            (oldFeatureName && projectTitle && projectTitle.toLowerCase() === oldFeatureName.toLowerCase()) ||
            id === `prod-temp-${p.id}`
          ) {
            const updatedP = {
              ...p,
              title: updatedItem.feature !== undefined ? updatedItem.feature : p.title,
              description: updatedItem.description !== undefined ? updatedItem.description : p.description,
              status: (
                updatedItem.status === 'Completed' ? 'Delivered' :
                  updatedItem.status === 'On Hold' ? 'Cancelled' :
                    updatedItem.status === 'In Progress' ? 'In-Progress' :
                      updatedItem.status !== undefined ? updatedItem.status : p.status
              ) as any,
              blocker: updatedItem.blocker !== undefined ? updatedItem.blocker : p.blocker,
              blockers: updatedItem.blockers !== undefined ? updatedItem.blockers : p.blockers,
              completeInfoDate: updatedItem.deadline !== undefined ? updatedItem.deadline : p.completeInfoDate,
              priority: updatedItem.priority !== undefined ? (updatedItem.priority || undefined) : p.priority,
              poc: updatedItem.poc !== undefined ? updatedItem.poc : p.poc,
              clickupStatus: updatedItem.clickupStatus !== undefined ? updatedItem.clickupStatus : p.clickupStatus,
              taskLink: updatedItem.taskLink !== undefined ? updatedItem.taskLink : p.taskLink,
              productDeadline: updatedItem.productDeadline !== undefined ? updatedItem.productDeadline : p.productDeadline,
              uiux: updatedItem.uiux !== undefined ? updatedItem.uiux : p.uiux,
              review: updatedItem.review !== undefined ? updatedItem.review : p.review,
              deadline: updatedItem.deadline !== undefined ? updatedItem.deadline : p.deadline,
              finalRelease: updatedItem.finalRelease !== undefined ? updatedItem.finalRelease : p.finalRelease,
              raisedByTarunSir: updatedItem.raisedByTarunSir !== undefined ? updatedItem.raisedByTarunSir : p.raisedByTarunSir,
              tarunSirApproval: updatedItem.tarunSirApproval !== undefined ? updatedItem.tarunSirApproval : p.tarunSirApproval,
              product: updatedItem.product !== undefined ? updatedItem.product : p.product,
              module: updatedItem.module !== undefined ? updatedItem.module : p.module,
              type: updatedItem.type !== undefined ? updatedItem.type : p.type,
              productDeadlineCompleted: updatedItem.productDeadlineCompleted !== undefined ? updatedItem.productDeadlineCompleted : p.productDeadlineCompleted,
              uiuxCompleted: updatedItem.uiuxCompleted !== undefined ? updatedItem.uiuxCompleted : p.uiuxCompleted,
              reviewCompleted: updatedItem.reviewCompleted !== undefined ? updatedItem.reviewCompleted : p.reviewCompleted,
              deadlineCompleted: updatedItem.deadlineCompleted !== undefined ? updatedItem.deadlineCompleted : p.deadlineCompleted,
              finalReleaseCompleted: updatedItem.finalReleaseCompleted !== undefined ? updatedItem.finalReleaseCompleted : p.finalReleaseCompleted,
              committedDate: updatedItem.committedDate !== undefined ? updatedItem.committedDate : p.committedDate
            };
            persistChange('update', 'projects', p.id, updatedP);
            return updatedP;
          }
          return p;
        }));
        setStudentMeetings(sm => sm.map(m => {
          const featureName = (updatedItem.feature || '').trim();
          const meetingCohort = (m.cohort || '').trim();
          if ((featureName && meetingCohort && meetingCohort.toLowerCase() === featureName.toLowerCase()) || id === `prod-temp-${m.id}`) {
            const updatedM = {
              ...m,
              cohort: updatedItem.feature !== undefined ? updatedItem.feature : m.cohort,
              summary: updatedItem.description !== undefined ? updatedItem.description : m.summary,
              status: updatedItem.status !== undefined ? updatedItem.status : m.status,
              blocker: updatedItem.blocker !== undefined ? updatedItem.blocker : m.blocker,
              priority: updatedItem.priority !== undefined ? (updatedItem.priority || undefined) : m.priority,
              poc: updatedItem.poc !== undefined ? updatedItem.poc : m.poc,
              clickupStatus: updatedItem.clickupStatus !== undefined ? updatedItem.clickupStatus : m.clickupStatus,
              taskLink: updatedItem.taskLink !== undefined ? updatedItem.taskLink : m.taskLink,
              productDeadline: updatedItem.productDeadline !== undefined ? updatedItem.productDeadline : m.productDeadline,
              uiux: updatedItem.uiux !== undefined ? updatedItem.uiux : m.uiux,
              review: updatedItem.review !== undefined ? updatedItem.review : m.review,
              deadline: updatedItem.deadline !== undefined ? updatedItem.deadline : m.deadline,
              finalRelease: updatedItem.finalRelease !== undefined ? updatedItem.finalRelease : m.finalRelease,
              raisedByTarunSir: updatedItem.raisedByTarunSir !== undefined ? updatedItem.raisedByTarunSir : m.raisedByTarunSir,
              tarunSirApproval: updatedItem.tarunSirApproval !== undefined ? updatedItem.tarunSirApproval : m.tarunSirApproval,
              product: updatedItem.product !== undefined ? updatedItem.product : m.product,
              module: updatedItem.module !== undefined ? updatedItem.module : m.module,
              type: updatedItem.type !== undefined ? updatedItem.type : m.type,
              productDeadlineCompleted: updatedItem.productDeadlineCompleted !== undefined ? updatedItem.productDeadlineCompleted : m.productDeadlineCompleted,
              uiuxCompleted: updatedItem.uiuxCompleted !== undefined ? updatedItem.uiuxCompleted : m.uiuxCompleted,
              reviewCompleted: updatedItem.reviewCompleted !== undefined ? updatedItem.reviewCompleted : m.reviewCompleted,
              deadlineCompleted: updatedItem.deadlineCompleted !== undefined ? updatedItem.deadlineCompleted : m.deadlineCompleted,
              finalReleaseCompleted: updatedItem.finalReleaseCompleted !== undefined ? updatedItem.finalReleaseCompleted : m.finalReleaseCompleted,
              committedDate: updatedItem.committedDate !== undefined ? updatedItem.committedDate : m.committedDate
            };
            persistChange('update', 'studentMeetings', m.id, updatedM);
            return updatedM;
          }
          return m;
        }));
        setContentItems(ci => ci.map(p => {
          const featureName = (updatedItem.feature || '').trim();
          const contentModule = (p.module || '').trim();
          if ((featureName && contentModule && contentModule.toLowerCase() === featureName.toLowerCase()) || id === `prod-temp-${p.id}`) {
            const updatedCI = {
              ...p,
              module: updatedItem.feature !== undefined ? updatedItem.feature : p.module,
              product: updatedItem.product !== undefined ? updatedItem.product : p.product,
              priority: updatedItem.priority !== undefined ? updatedItem.priority : p.priority,
              poc: updatedItem.poc !== undefined ? updatedItem.poc : p.poc,
              clickupStatus: updatedItem.clickupStatus !== undefined ? updatedItem.clickupStatus : p.clickupStatus,
              productDeadline: updatedItem.productDeadline !== undefined ? updatedItem.productDeadline : p.productDeadline,
              uiux: updatedItem.uiux !== undefined ? updatedItem.uiux : p.uiux,
              review: updatedItem.review !== undefined ? updatedItem.review : p.review,
              deadline: updatedItem.deadline !== undefined ? updatedItem.deadline : p.deadline,
              finalRelease: updatedItem.finalRelease !== undefined ? updatedItem.finalRelease : p.finalRelease,
              productDeadlineCompleted: updatedItem.productDeadlineCompleted !== undefined ? updatedItem.productDeadlineCompleted : p.productDeadlineCompleted,
              uiuxCompleted: updatedItem.uiuxCompleted !== undefined ? updatedItem.uiuxCompleted : p.uiuxCompleted,
              reviewCompleted: updatedItem.reviewCompleted !== undefined ? updatedItem.reviewCompleted : p.reviewCompleted,
              deadlineCompleted: updatedItem.deadlineCompleted !== undefined ? updatedItem.deadlineCompleted : p.deadlineCompleted,
              finalReleaseCompleted: updatedItem.finalReleaseCompleted !== undefined ? updatedItem.finalReleaseCompleted : p.finalReleaseCompleted,
              status: updatedItem.status !== undefined ? updatedItem.status : p.status,
              blocker: updatedItem.blocker !== undefined ? updatedItem.blocker : p.blocker,
              blockers: updatedItem.blockers !== undefined ? updatedItem.blockers : p.blockers,
              committedDate: updatedItem.committedDate !== undefined ? updatedItem.committedDate : p.committedDate,
              raisedByTarunSir: updatedItem.raisedByTarunSir !== undefined ? updatedItem.raisedByTarunSir : p.raisedByTarunSir
            };
            persistChange('update', 'contentItems', p.id, updatedCI);
            return updatedCI;
          }
          return p;
        }));
        setDailyIssues(di => di.map(issue => {
          const featureName = (updatedItem.feature || '').trim();
          const issueModule = (issue.module || '').trim();
          if ((featureName && issueModule && issueModule.toLowerCase() === featureName.toLowerCase()) || id === `prod-temp-${issue.id}`) {
            const updatedIssue = {
              ...issue,
              module: updatedItem.feature !== undefined ? updatedItem.feature : issue.module,
              product: updatedItem.product !== undefined ? updatedItem.product : issue.product,
              priority: updatedItem.priority !== undefined ? updatedItem.priority : issue.priority,
              poc: updatedItem.poc !== undefined ? updatedItem.poc : issue.poc,
              clickupStatus: updatedItem.clickupStatus !== undefined ? updatedItem.clickupStatus : issue.clickupStatus,
              productDeadline: updatedItem.productDeadline !== undefined ? updatedItem.productDeadline : issue.productDeadline,
              uiux: updatedItem.uiux !== undefined ? updatedItem.uiux : issue.uiux,
              review: updatedItem.review !== undefined ? updatedItem.review : issue.review,
              deadline: updatedItem.deadline !== undefined ? updatedItem.deadline : issue.deadline,
              finalRelease: updatedItem.finalRelease !== undefined ? updatedItem.finalRelease : issue.finalRelease,
              productDeadlineCompleted: updatedItem.productDeadlineCompleted !== undefined ? updatedItem.productDeadlineCompleted : issue.productDeadlineCompleted,
              uiuxCompleted: updatedItem.uiuxCompleted !== undefined ? updatedItem.uiuxCompleted : issue.uiuxCompleted,
              reviewCompleted: updatedItem.reviewCompleted !== undefined ? updatedItem.reviewCompleted : issue.reviewCompleted,
              deadlineCompleted: updatedItem.deadlineCompleted !== undefined ? updatedItem.deadlineCompleted : issue.deadlineCompleted,
              finalReleaseCompleted: updatedItem.finalReleaseCompleted !== undefined ? updatedItem.finalReleaseCompleted : issue.finalReleaseCompleted,
              status: updatedItem.status !== undefined ? updatedItem.status : issue.status,
              blocker: updatedItem.blocker !== undefined ? updatedItem.blocker : issue.blocker,
              blockers: updatedItem.blockers !== undefined ? updatedItem.blockers : issue.blockers,
              committedDate: updatedItem.committedDate !== undefined ? updatedItem.committedDate : issue.committedDate,
              raisedByTarunSir: updatedItem.raisedByTarunSir !== undefined ? updatedItem.raisedByTarunSir : issue.raisedByTarunSir
            };
            persistChange('update', 'dailyIssues', issue.id, updatedIssue);
            return updatedIssue;
          }
          return issue;
        }));
      } else {
        persistChange('update', 'products', id, { id, ...updated });
      }
      return next;
    });
  };
  const addProductItem = (item: ProductItem) => {
    const itemWithDate = {
      ...item,
      createdAt: item.createdAt || new Date().toISOString()
    };
    setProductItems(prev => [itemWithDate, ...prev]);
    persistChange('create', 'products', null, itemWithDate);
  };
  const deleteProductItem = (id: string) => {
    setProductItems(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'products', id, null);
  };

  const updatePlanItem = (id: string, updated: Partial<PlanItem>) => {
    setPlanItems(prev => {
      const oldItem = prev.find(item => item.id === id);
      if (
        (updated.completed === true && !oldItem?.completed) ||
        (updated.status && ['Released', 'Completed', 'Done', 'released'].includes(updated.status) && oldItem?.status !== updated.status)
      ) {
        triggerReleaseConfetti();
      }
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) persistChange('update', 'plans', id, updatedItem);
      return next;
    });
  };
  const addPlanItem = (item: PlanItem) => {
    setPlanItems(prev => [item, ...prev]);
    persistChange('create', 'plans', null, item);
  };
  const deletePlanItem = (id: string) => {
    setPlanItems(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'plans', id, null);
  };

  const updateStudentProject = (id: string, updated: Partial<StudentProject>) => {
    setStudentProjects(prev => {
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) {
        persistChange('update', 'projects', id, updatedItem);
        setCalendarEvents(evts => evts.map(evt => {
          if (evt.rawItem?.id === id || evt.id?.startsWith(`${id}-`)) {
            return {
              ...evt,
              blocker: updatedItem.blocker !== undefined ? updatedItem.blocker : evt.blocker,
              blockers: updatedItem.blockers !== undefined ? updatedItem.blockers : evt.blockers,
              rawItem: {
                ...evt.rawItem,
                ...updatedItem
              }
            };
          }
          return evt;
        }));
        setProductItems(prod => prod.map(p => {
          if ((p.feature && updatedItem.title && p.feature.toLowerCase() === updatedItem.title.toLowerCase()) || p.id === `prod-temp-${updatedItem.id}`) {
            const updatedP = {
              ...p,
              feature: updatedItem.title,
              description: updatedItem.description !== undefined ? updatedItem.description : p.description,
              priority: (updatedItem.priority as any) !== undefined ? (updatedItem.priority || '') : p.priority,
              poc: updatedItem.poc !== undefined ? updatedItem.poc : p.poc,
              status: (
                updatedItem.status === 'Delivered' || (updatedItem.status as string) === 'Completed' ? 'Completed' :
                  updatedItem.status === 'Cancelled' || (updatedItem.status as string) === 'On Hold' ? 'On Hold' :
                    updatedItem.status === 'In-Progress' || (updatedItem.status as string) === 'In Progress' ? 'In Progress' :
                      updatedItem.status !== undefined ? (updatedItem.status || '') : (p.status || '')
              ) as any,
              clickupStatus: updatedItem.clickupStatus !== undefined ? updatedItem.clickupStatus : p.clickupStatus,
              productDeadline: updatedItem.productDeadline !== undefined ? updatedItem.productDeadline : p.productDeadline,
              uiux: updatedItem.uiux !== undefined ? updatedItem.uiux : p.uiux,
              review: updatedItem.review !== undefined ? updatedItem.review : p.review,
              deadline: updatedItem.deadline !== undefined ? updatedItem.deadline : p.deadline,
              finalRelease: updatedItem.finalRelease !== undefined ? updatedItem.finalRelease : p.finalRelease,
              raisedByTarunSir: updatedItem.raisedByTarunSir !== undefined ? updatedItem.raisedByTarunSir : p.raisedByTarunSir,
              tarunSirApproval: updatedItem.tarunSirApproval !== undefined ? updatedItem.tarunSirApproval : p.tarunSirApproval,
              product: updatedItem.product !== undefined ? updatedItem.product : p.product,
              productDeadlineCompleted: updatedItem.productDeadlineCompleted !== undefined ? updatedItem.productDeadlineCompleted : p.productDeadlineCompleted,
              uiuxCompleted: updatedItem.uiuxCompleted !== undefined ? updatedItem.uiuxCompleted : p.uiuxCompleted,
              reviewCompleted: updatedItem.reviewCompleted !== undefined ? updatedItem.reviewCompleted : p.reviewCompleted,
              deadlineCompleted: updatedItem.deadlineCompleted !== undefined ? updatedItem.deadlineCompleted : p.deadlineCompleted,
              finalReleaseCompleted: updatedItem.finalReleaseCompleted !== undefined ? updatedItem.finalReleaseCompleted : p.finalReleaseCompleted,
              createdAt: updatedItem.createdAt !== undefined ? updatedItem.createdAt : p.createdAt,
              clickupSubtasksCount: updatedItem.clickupSubtasksCount !== undefined ? updatedItem.clickupSubtasksCount : p.clickupSubtasksCount,
              clickupAssignee: updatedItem.clickupAssignee !== undefined ? updatedItem.clickupAssignee : p.clickupAssignee,
              taskLink: updatedItem.taskLink !== undefined ? updatedItem.taskLink : p.taskLink,
              blocker: updatedItem.blocker !== undefined ? updatedItem.blocker : p.blocker,
              blockers: updatedItem.blockers !== undefined ? updatedItem.blockers : p.blockers
            };
            persistChange('update', 'products', p.id, updatedP);
            return updatedP;
          }
          return p;
        }));
      }
      return next;
    });
  };
  const addStudentProject = (item: StudentProject) => {
    setStudentProjects(prev => [item, ...prev]);
    persistChange('create', 'projects', null, item);
  };
  const deleteStudentProject = (id: string) => {
    setStudentProjects(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'projects', id, null);
  };

  const updateAMASession = (id: string, updated: Partial<AMASession>) => {
    setAMASessions(prev => {
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) persistChange('update', 'amaSessions', id, updatedItem);
      return next;
    });
  };
  const addAMASession = (item: AMASession) => {
    setAMASessions(prev => [item, ...prev]);
    persistChange('create', 'amaSessions', null, item);
  };
  const deleteAMASession = (id: string) => {
    setAMASessions(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'amaSessions', id, null);

    setProductItems(prev => {
      const itemsToDelete = prev.filter(item =>
        item.id.startsWith('prod-ama-') &&
        item.notes &&
        item.notes.includes(`AMA Session ID: ${id}`)
      );
      itemsToDelete.forEach(item => {
        persistChange('delete', 'products', item.id, null);
      });
      return prev.filter(item => !itemsToDelete.some(d => d.id === item.id));
    });
  };

  const updateDirectoryContact = (id: string, updated: Partial<DirectoryContact>) => {
    setDirectoryContacts(prev => {
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) persistChange('update', 'directoryContacts', id, updatedItem);
      return next;
    });
  };
  const addDirectoryContact = (item: DirectoryContact) => {
    setDirectoryContacts(prev => [item, ...prev]);
    persistChange('create', 'directoryContacts', null, item);
  };
  const deleteDirectoryContact = (id: string) => {
    setDirectoryContacts(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'directoryContacts', id, null);
  };
  const moveDirectoryContactGroup = async (sourceId: string, targetParentId: string, categoryId: string): Promise<boolean> => {
    const source = directoryContacts.find(contact => contact.id === sourceId && !contact.parentId);
    if (!source) return false;

    const targetChildCount = directoryContacts.filter(contact => contact.parentId === targetParentId).length;
    const sourceChildren = directoryContacts
      .filter(contact => contact.parentId === sourceId)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    // Compatibility path for servers that predate the atomic move action or
    // Mongo deployments without transaction support. Children move first and
    // the parent moves last, so an interrupted operation cannot hide children
    // beneath a contact that is no longer rendered at the outer level.
    for (let index = 0; index < sourceChildren.length; index += 1) {
      const child = sourceChildren[index];
      const updatedChild = {
        ...child,
        parentId: targetParentId,
        categoryId,
        programId: '',
        cohortId: '',
        order: targetChildCount + index + 1
      };
      const childSaved = await persistChange('update', 'directoryContacts', child.id, updatedChild);
      if (!childSaved) return false;
    }

    const updatedSource = {
      ...source,
      parentId: targetParentId,
      categoryId,
      programId: '',
      cohortId: '',
      order: targetChildCount
    };
    const sourceSaved = await persistChange('update', 'directoryContacts', source.id, updatedSource);
    if (!sourceSaved) return false;

    const movedById = new Map<string, DirectoryContact>([
      [source.id, updatedSource],
      ...sourceChildren.map((child, index) => [child.id, {
        ...child,
        parentId: targetParentId,
        categoryId,
        programId: '',
        cohortId: '',
        order: targetChildCount + index + 1
      }] as [string, DirectoryContact])
    ]);
    setDirectoryContacts(previous => previous.map(contact => movedById.get(contact.id) || contact));
    return true;
  };

  const addRepoTab = (item: RepoTab) => {
    setRepoTabs(prev => [...prev, item]);
    persistChange('create', 'repoTabs', null, item);
  };
  const updateRepoTab = (id: string, updated: Partial<RepoTab>) => {
    setRepoTabs(prev => {
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) persistChange('update', 'repoTabs', id, updatedItem);
      return next;
    });
  };
  const deleteRepoTab = (id: string) => {
    setRepoTabs(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'repoTabs', id, null);
    setRepoDocs(prev => {
      const remainingDocs = prev.filter(doc => doc.tabId === id);
      remainingDocs.forEach(doc => {
        persistChange('delete', 'repoDocs', doc.id, null);
      });
      return prev.filter(doc => doc.tabId !== id);
    });
  };

  const addRepoDoc = (item: RepoDoc) => {
    setRepoDocs(prev => [...prev, item]);
    persistChange('create', 'repoDocs', null, item);
  };
  const updateRepoDoc = (id: string, updated: Partial<RepoDoc>) => {
    setRepoDocs(prev => {
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) persistChange('update', 'repoDocs', id, updatedItem);
      return next;
    });
  };
  const deleteRepoDoc = (id: string) => {
    setRepoDocs(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'repoDocs', id, null);
  };

  const updateStudentMeeting = (id: string, updated: Partial<StudentMeeting>) => {
    setStudentMeetings(prev => {
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) {
        persistChange('update', 'studentMeetings', id, updatedItem);
        setProductItems(prod => prod.map(p => {
          if ((p.feature && updatedItem.cohort && p.feature.toLowerCase() === updatedItem.cohort.toLowerCase()) || p.id === `prod-temp-${updatedItem.id}`) {
            const updatedP = {
              ...p,
              feature: updatedItem.cohort,
              description: updatedItem.summary || p.description,
              priority: (updatedItem.priority as any) || p.priority,
              poc: updatedItem.poc || p.poc,
              status: updatedItem.status || p.status,
              clickupStatus: updatedItem.clickupStatus || p.clickupStatus,
              productDeadline: updatedItem.productDeadline || p.productDeadline,
              uiux: updatedItem.uiux || p.uiux,
              review: updatedItem.review || p.review,
              deadline: updatedItem.deadline || p.deadline,
              finalRelease: updatedItem.finalRelease || p.finalRelease,
              raisedByTarunSir: updatedItem.raisedByTarunSir !== undefined ? updatedItem.raisedByTarunSir : p.raisedByTarunSir,
              tarunSirApproval: updatedItem.tarunSirApproval !== undefined ? updatedItem.tarunSirApproval : p.tarunSirApproval,
              product: updatedItem.product || p.product,
              productDeadlineCompleted: updatedItem.productDeadlineCompleted !== undefined ? updatedItem.productDeadlineCompleted : p.productDeadlineCompleted,
              uiuxCompleted: updatedItem.uiuxCompleted !== undefined ? updatedItem.uiuxCompleted : p.uiuxCompleted,
              reviewCompleted: updatedItem.reviewCompleted !== undefined ? updatedItem.reviewCompleted : p.reviewCompleted,
              deadlineCompleted: updatedItem.deadlineCompleted !== undefined ? updatedItem.deadlineCompleted : p.deadlineCompleted,
              finalReleaseCompleted: updatedItem.finalReleaseCompleted !== undefined ? updatedItem.finalReleaseCompleted : p.finalReleaseCompleted,
              createdAt: updatedItem.createdAt || p.createdAt,
              clickupSubtasksCount: updatedItem.clickupSubtasksCount !== undefined ? updatedItem.clickupSubtasksCount : p.clickupSubtasksCount,
              clickupAssignee: updatedItem.clickupAssignee || p.clickupAssignee
            };
            persistChange('update', 'products', p.id, updatedP);
            return updatedP;
          }
          return p;
        }));
      }
      return next;
    });
  };
  const addStudentMeeting = (item: StudentMeeting) => {
    setStudentMeetings(prev => [item, ...prev]);
    persistChange('create', 'studentMeetings', null, item);
  };
  const deleteStudentMeeting = (id: string) => {
    setStudentMeetings(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'studentMeetings', id, null);
  };

  const updateAdminCall = (id: string, updated: Partial<AdminCall>) => {
    setAdminCalls(prev => {
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) persistChange('update', 'adminCalls', id, updatedItem);
      return next;
    });
  };
  const addAdminCall = (item: AdminCall) => {
    setAdminCalls(prev => [item, ...prev]);
    persistChange('create', 'adminCalls', null, item);
  };
  const deleteAdminCall = (id: string) => {
    setAdminCalls(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'adminCalls', id, null);

    setProductItems(prev => {
      const itemsToDelete = prev.filter(item =>
        item.id.startsWith('prod-call-') &&
        item.notes &&
        item.notes.includes(`Admin Call ID: ${id}`)
      );
      itemsToDelete.forEach(item => {
        persistChange('delete', 'products', item.id, null);
      });
      return prev.filter(item => !itemsToDelete.some(d => d.id === item.id));
    });
  };

  const updateTarunSirMeeting = (id: string, updated: Partial<TarunSirMeeting>) => {
    setTarunSirMeetings(prev => {
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) persistChange('update', 'tarunSirMeetings', id, updatedItem);
      return next;
    });
  };
  const addTarunSirMeeting = (item: TarunSirMeeting) => {
    setTarunSirMeetings(prev => [item, ...prev]);
    persistChange('create', 'tarunSirMeetings', null, item);
  };
  const deleteTarunSirMeeting = (id: string) => {
    setTarunSirMeetings(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'tarunSirMeetings', id, null);

    setProductItems(prev => {
      const itemsToDelete = prev.filter(item =>
        item.id.startsWith('prod-tarun-') &&
        item.notes &&
        item.notes.includes(`Tarun Sir Meeting ID: ${id}`)
      );
      itemsToDelete.forEach(item => {
        persistChange('delete', 'products', item.id, null);
      });
      return prev.filter(item => !itemsToDelete.some(d => d.id === item.id));
    });
  };

  const addStakeholderMeeting = (item: StakeholderMeeting) => {
    setStakeholderMeetings(prev => [item, ...prev]);
    persistChange('create', 'stakeholderMeetings', null, item);
  };
  const updateStakeholderMeeting = (id: string, updated: Partial<StakeholderMeeting>) => {
    setStakeholderMeetings(prev => {
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const item = next.find(m => m.id === id);
      if (item) persistChange('update', 'stakeholderMeetings', id, item);
      return next;
    });
  };
  const deleteStakeholderMeeting = (id: string) => {
    setStakeholderMeetings(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'stakeholderMeetings', id, null);
    setProductItems(prev => {
      const itemsToDelete = prev.filter(item =>
        item.id.startsWith('prod-sh-') &&
        item.notes &&
        item.notes.includes(`Stakeholder Meeting ID: ${id}`)
      );
      itemsToDelete.forEach(item => {
        persistChange('delete', 'products', item.id, null);
      });
      return prev.filter(item => !itemsToDelete.some(d => d.id === item.id));
    });
  };

  const updateContentItem = (id: string, updated: Partial<ContentItem>) => {
    setContentItems(prev => {
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) {
        persistChange('update', 'contentItems', id, updatedItem);
        setProductItems(prod => prod.map(p => {
          if (p.feature.toLowerCase() === updatedItem.module.toLowerCase() || p.id === `prod-temp-${updatedItem.id}`) {
            const updatedP = {
              ...p,
              feature: updatedItem.module,
              product: updatedItem.product || p.product,
              priority: updatedItem.priority || p.priority,
              poc: updatedItem.poc || p.poc,
              clickupStatus: updatedItem.clickupStatus || p.clickupStatus,
              productDeadline: updatedItem.productDeadline || p.productDeadline,
              uiux: updatedItem.uiux || p.uiux,
              review: updatedItem.review || p.review,
              deadline: updatedItem.deadline || p.deadline,
              finalRelease: updatedItem.finalRelease || p.finalRelease,
              productDeadlineCompleted: updatedItem.productDeadlineCompleted !== undefined ? updatedItem.productDeadlineCompleted : p.productDeadlineCompleted,
              uiuxCompleted: updatedItem.uiuxCompleted !== undefined ? updatedItem.uiuxCompleted : p.uiuxCompleted,
              reviewCompleted: updatedItem.reviewCompleted !== undefined ? updatedItem.reviewCompleted : p.reviewCompleted,
              deadlineCompleted: updatedItem.deadlineCompleted !== undefined ? updatedItem.deadlineCompleted : p.deadlineCompleted,
              finalReleaseCompleted: updatedItem.finalReleaseCompleted !== undefined ? updatedItem.finalReleaseCompleted : p.finalReleaseCompleted,
              status: updatedItem.status as ProductItem['status'],
              raisedByTarunSir: !!updatedItem.raisedByTarunSir,
              createdAt: updatedItem.createdAt || p.createdAt,
              clickupSubtasksCount: updatedItem.clickupSubtasksCount !== undefined ? updatedItem.clickupSubtasksCount : p.clickupSubtasksCount,
              clickupAssignee: updatedItem.clickupAssignee || p.clickupAssignee,
              blocker: updatedItem.blocker !== undefined ? updatedItem.blocker : p.blocker,
              blockers: updatedItem.blockers !== undefined ? updatedItem.blockers : p.blockers
            };
            persistChange('update', 'products', p.id, updatedP);
            return updatedP;
          }
          return p;
        }));
      }
      return next;
    });
  };
  const addContentItem = (item: ContentItem) => {
    setContentItems(prev => [item, ...prev]);
    persistChange('create', 'contentItems', null, item);
  };
  const deleteContentItem = (id: string) => {
    setContentItems(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'contentItems', id, null);
  };

  const updateDailyIssue = (id: string, updated: Partial<DailyIssue>) => {
    const previousItem = dailyIssues.find(item => item.id === id);
    setDailyIssues(prev => {
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) {
        persistChange('update', 'dailyIssues', id, updated).then(result => {
          if (!result.success && previousItem) {
            // Roll back the optimistic update so the UI reflects what's actually saved
            const revertFields = Object.keys(updated).reduce((acc, key) => {
              (acc as any)[key] = (previousItem as any)[key];
              return acc;
            }, {} as Partial<DailyIssue>);
            setDailyIssues(cur => cur.map(item => item.id === id ? { ...item, ...revertFields } : item));
          }
        });
        setCalendarEvents(evts => evts.map(evt => {
          if (evt.rawItem?.id === id || evt.id?.startsWith(`${id}-`)) {
            return {
              ...evt,
              blocker: updatedItem.blocker !== undefined ? updatedItem.blocker : evt.blocker,
              blockers: updatedItem.blockers !== undefined ? updatedItem.blockers : evt.blockers,
              rawItem: {
                ...evt.rawItem,
                ...updatedItem
              }
            };
          }
          return evt;
        }));
        setProductItems(prod => prod.map(p => {
          if (p.feature.toLowerCase() === updatedItem.module.toLowerCase() || p.id === `prod-temp-${updatedItem.id}`) {
            const updatedP = {
              ...p,
              feature: updatedItem.module,
              product: updatedItem.product || p.product,
              priority: updatedItem.priority || p.priority,
              poc: updatedItem.poc || p.poc,
              clickupStatus: updatedItem.clickupStatus || p.clickupStatus,
              productDeadline: updatedItem.productDeadline || p.productDeadline,
              uiux: updatedItem.uiux || p.uiux,
              review: updatedItem.review || p.review,
              deadline: updatedItem.deadline || p.deadline,
              finalRelease: updatedItem.finalRelease || p.finalRelease,
              productDeadlineCompleted: updatedItem.productDeadlineCompleted !== undefined ? updatedItem.productDeadlineCompleted : p.productDeadlineCompleted,
              uiuxCompleted: updatedItem.uiuxCompleted !== undefined ? updatedItem.uiuxCompleted : p.uiuxCompleted,
              reviewCompleted: updatedItem.reviewCompleted !== undefined ? updatedItem.reviewCompleted : p.reviewCompleted,
              deadlineCompleted: updatedItem.deadlineCompleted !== undefined ? updatedItem.deadlineCompleted : p.deadlineCompleted,
              finalReleaseCompleted: updatedItem.finalReleaseCompleted !== undefined ? updatedItem.finalReleaseCompleted : p.finalReleaseCompleted,
              status: updatedItem.status as ProductItem['status'],
              raisedByTarunSir: !!updatedItem.raisedByTarunSir,
              tarunSirApproval: updatedItem.tarunSirApproval !== undefined ? updatedItem.tarunSirApproval : p.tarunSirApproval,
              createdAt: updatedItem.createdAt || p.createdAt,
              clickupSubtasksCount: updatedItem.clickupSubtasksCount !== undefined ? updatedItem.clickupSubtasksCount : p.clickupSubtasksCount,
              clickupAssignee: updatedItem.clickupAssignee || p.clickupAssignee,
              blocker: updatedItem.blocker !== undefined ? updatedItem.blocker : p.blocker,
              blockers: updatedItem.blockers !== undefined ? updatedItem.blockers : p.blockers
            };
            persistChange('update', 'products', p.id, updatedP);
            return updatedP;
          }
          return p;
        }));
      }
      return next;
    });
  };
  const addDailyIssue = (item: DailyIssue) => {
    setDailyIssues(prev => [item, ...prev]);
    persistChange('create', 'dailyIssues', null, item);
  };
  const deleteDailyIssue = (id: string) => {
    setDailyIssues(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'dailyIssues', id, null);
  };

  const updateChallenge = (id: string, updated: Partial<Challenge>) => {
    setChallenges(prev => {
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) persistChange('update', 'challenges', id, updatedItem);
      return next;
    });
  };
  const addChallenge = (item: Challenge) => {
    setChallenges(prev => [item, ...prev]);
    persistChange('create', 'challenges', null, item);
  };
  const deleteChallenge = (id: string) => {
    setChallenges(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'challenges', id, null);
  };

  const updateFeatureAdoption = (id: string, updated: Partial<FeatureAdoption>) => {
    setFeatureAdoptions(prev => {
      const next = prev.map(item => item.id === id ? { ...item, ...updated } : item);
      const updatedItem = next.find(item => item.id === id);
      if (updatedItem) persistChange('update', 'featureAdoptions', id, updatedItem);
      return next;
    });
  };
  const addFeatureAdoption = (item: FeatureAdoption) => {
    setFeatureAdoptions(prev => [item, ...prev]);
    persistChange('create', 'featureAdoptions', null, item);
  };
  const deleteFeatureAdoption = (id: string) => {
    setFeatureAdoptions(prev => prev.filter(item => item.id !== id));
    persistChange('delete', 'featureAdoptions', id, null);
  };

  const addCampaign = async (item: Campaign): Promise<boolean> => {
    setCampaigns(prev => [item, ...prev]);
    const saved = await persistChange('create', 'campaigns', null, item);
    if (!saved.success) setCampaigns(prev => prev.filter(campaign => campaign.id !== item.id));
    return saved.success;
  };

  const updateCampaign = async (id: string, updated: Partial<Campaign>): Promise<boolean> => {
    const previous = campaigns.find(campaign => campaign.id === id);
    if (!previous) return false;
    const nextItem = { ...previous, ...updated };
    setCampaigns(prev => prev.map(campaign => campaign.id === id ? nextItem : campaign));
    const saved = await persistChange('update', 'campaigns', id, nextItem);
    if (!saved.success) setCampaigns(prev => prev.map(campaign => campaign.id === id ? previous : campaign));
    return saved.success;
  };

  const deleteCampaign = async (id: string): Promise<boolean> => {
    const previous = campaigns.find(campaign => campaign.id === id);
    setCampaigns(prev => prev.filter(campaign => campaign.id !== id));
    const saved = await persistChange('delete', 'campaigns', id, null);
    if (!saved.success && previous) setCampaigns(prev => [previous, ...prev]);
    return saved.success;
  };

  // Config CRUD helpers
  const addSpeaker = (item: ConfigSpeaker) => {
    const newItem = { ...item, canEdit: item.canEdit !== false };
    setSpeakers(prev => [...prev, newItem]);
    persistChange('create', 'speakers', null, newItem);
  };
  const updateSpeaker = (id: string, updated: Partial<ConfigSpeaker>) => {
    setSpeakers(prev => {
      const next = prev.map(s => s.id === id ? { ...s, ...updated } : s);
      const item = next.find(s => s.id === id);
      if (item) {
        persistChange('update', 'speakers', id, item);
        if (currentUser && currentUser.id === id) {
          setCurrentUser(item);
          localStorage.setItem('logged-in-user-data', JSON.stringify(item));
        }
      }
      return next;
    });
  };
  const deleteSpeaker = (id: string) => {
    setSpeakers(prev => prev.filter(s => s.id !== id));
    persistChange('delete', 'speakers', id, null);
  };

  const addProductGroup = (item: ConfigProductGroup) => {
    setProductGroups(prev => [...prev, item]);
    persistChange('create', 'productGroups', null, item);
  };
  const updateProductGroup = (id: string, updated: Partial<ConfigProductGroup>) => {
    setProductGroups(prev => {
      const next = prev.map(g => g.id === id ? { ...g, ...updated } : g);
      const item = next.find(g => g.id === id);
      if (item) persistChange('update', 'productGroups', id, item);
      return next;
    });
  };
  const deleteProductGroup = (id: string) => {
    setProductGroups(prev => prev.filter(g => g.id !== id));
    persistChange('delete', 'productGroups', id, null);
  };

  const addStatus = (item: ConfigStatus) => {
    setStatuses(prev => [...prev, item]);
    persistChange('create', 'statuses', null, item);
  };
  const updateStatus = (id: string, updated: Partial<ConfigStatus>) => {
    setStatuses(prev => {
      const next = prev.map(s => s.id === id ? { ...s, ...updated } : s);
      const item = next.find(s => s.id === id);
      if (item) persistChange('update', 'statuses', id, item);
      return next;
    });
  };
  const deleteStatus = (id: string) => {
    setStatuses(prev => prev.filter(s => s.id !== id));
    persistChange('delete', 'statuses', id, null);
  };

  const addOrganization = async (item: ConfigOrganization): Promise<boolean> => {
    setOrganizations(prev => [...prev, item]);
    const saved = await persistChange('create', 'organizations', null, item);
    if (!saved.success) setOrganizations(prev => prev.filter(org => org.id !== item.id));
    return saved.success;
  };
  const updateOrganization = async (id: string, updated: Partial<ConfigOrganization>): Promise<boolean> => {
    const previous = organizations.find(org => org.id === id);
    const nextItem = previous ? { ...previous, ...updated } : undefined;
    if (!nextItem) return false;
    setOrganizations(prev => prev.map(org => org.id === id ? nextItem : org));
    const saved = await persistChange('update', 'organizations', id, nextItem);
    if (!saved.success && previous) {
      setOrganizations(prev => prev.map(org => org.id === id ? previous : org));
    }
    return saved.success;
  };
  const deleteOrganization = (id: string) => {
    setCategories(prev => prev.map(cat => {
      if (cat.organizationId !== id) return cat;
      const updated = { ...cat, organizationId: '' };
      persistChange('update', 'categories', cat.id, updated);
      return updated;
    }));
    setOrganizations(prev => prev.filter(org => org.id !== id));
    persistChange('delete', 'organizations', id, null);
  };

  const addCategory = async (item: ConfigCategory): Promise<boolean> => {
    setCategories(prev => [...prev, item]);
    const saved = await persistChange('create', 'categories', null, item);
    if (!saved.success) setCategories(prev => prev.filter(category => category.id !== item.id));
    return saved.success;
  };
  const updateCategory = async (id: string, updated: Partial<ConfigCategory>): Promise<boolean> => {
    const previous = categories.find(category => category.id === id);
    const nextItem = previous ? { ...previous, ...updated } : undefined;
    if (!nextItem) return false;
    setCategories(prev => prev.map(category => category.id === id ? nextItem : category));
    const saved = await persistChange('update', 'categories', id, nextItem);
    if (!saved.success && previous) {
      setCategories(prev => prev.map(category => category.id === id ? previous : category));
    }
    return saved.success;
  };
  const deleteCategory = (id: string) => {
    setPrograms(prev => prev.map(p => {
      if (p.categoryId !== id) return p;
      const updated = { ...p, categoryId: '' };
      persistChange('update', 'programs', p.id, updated);
      return updated;
    }));
    setAdminCalls(prev => prev.map(call => call.categoryId === id ? { ...call, categoryId: '' } : call));
    setTarunSirMeetings(prev => prev.map(meeting => meeting.categoryId === id ? { ...meeting, categoryId: '' } : meeting));
    setCategories(prev => prev.filter(c => c.id !== id));
    persistChange('delete', 'categories', id, null);
  };

  const addProgram = (item: ConfigProgram) => {
    setPrograms(prev => [...prev, item]);
    persistChange('create', 'programs', null, item);
  };
  const updateProgram = (id: string, updated: Partial<ConfigProgram>) => {
    setPrograms(prev => {
      const next = prev.map(p => p.id === id ? { ...p, ...updated } : p);
      const item = next.find(p => p.id === id);
      if (item) persistChange('update', 'programs', id, item);
      return next;
    });
  };
  const deleteProgram = (id: string) => {
    setPrograms(prev => prev.filter(p => p.id !== id));
    persistChange('delete', 'programs', id, null);
  };

  const addCohort = (item: ConfigCohort) => {
    setCohorts(prev => [...prev, item]);
    persistChange('create', 'cohorts', null, item);
  };
  const updateCohort = (id: string, updated: Partial<ConfigCohort>) => {
    setCohorts(prev => {
      const next = prev.map(c => c.id === id ? { ...c, ...updated } : c);
      const item = next.find(c => c.id === id);
      if (item) persistChange('update', 'cohorts', id, item);
      return next;
    });
  };
  const deleteCohort = (id: string) => {
    setCohorts(prev => prev.filter(c => c.id !== id));
    persistChange('delete', 'cohorts', id, null);
  };

  const saveFormConfig = async (config: FeedbackFormConfig) => {
    setFormConfigs(prev => {
      let updated = prev.map(c => {
        if (c.id === config.id) {
          return config;
        }
        // If the saved config is set as default, clear isDefault for others in this category
        if (config.isDefault && c.category === config.category) {
          return { ...c, isDefault: false };
        }
        return c;
      });
      const exists = prev.some(c => c.id === config.id);
      if (!exists) {
        if (config.isDefault) {
          updated = updated.map(c => c.category === config.category ? { ...c, isDefault: false } : c);
        }
        updated.push(config);
      }
      return updated;
    });
    await persistChange('update', 'formConfigs', config.id, config);
  };

  const deleteFormConfig = async (id: string) => {
    setFormConfigs(prev => prev.filter(c => c.id !== id));
    await persistChange('delete', 'formConfigs', id, null);
  };

  const addFeedbackSubmission = async (submission: Omit<FeedbackSubmission, 'id'>) => {
    const id = `sub-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newSubmission: FeedbackSubmission = {
      ...submission,
      id,
      createdAt: new Date().toISOString()
    };
    setFeedbackSubmissions(prev => [newSubmission, ...prev]);
    await persistChange('create', 'feedbackSubmissions', null, newSubmission);
    return newSubmission;
  };

  const deleteFeedbackSubmission = async (id: string) => {
    setFeedbackSubmissions(prev => prev.filter(sub => sub.id !== id));
    await persistChange('delete', 'feedbackSubmissions', id, null);
  };

  const extractClickupTaskId = (url: string): string | null => {
    if (!url) return null;
    const trimmed = url.trim();
    if (/^[a-zA-Z0-9\-_]{7,12}$/.test(trimmed)) {
      return trimmed;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.hostname.includes('clickup.com')) {
        const pathParts = parsed.pathname.split('/').filter(Boolean);
        const tIndex = pathParts.indexOf('t');
        if (tIndex !== -1 && tIndex < pathParts.length - 1) {
          const nextPart = pathParts[tIndex + 1];
          if (nextPart === 'h' && tIndex < pathParts.length - 2) {
            return pathParts[tIndex + 2];
          }
          const lastPart = pathParts[pathParts.length - 1];
          if (/^[a-zA-Z0-9\-_]{7,12}$/.test(lastPart)) {
            return lastPart;
          }
        }
      }
    } catch (e) { }
    const match = trimmed.match(/\/t\/(?:h\/)?(?:[a-zA-Z0-9\-]+\/)?([a-zA-Z0-9\-_]{7,12})/);
    if (match) return match[1];
    const endMatch = trimmed.match(/\/([a-zA-Z0-9\-_]{7,12})(?:\?|$)/);
    if (endMatch) return endMatch[1];
    return null;
  };

  const syncClickupTask = async (taskIdOrUrl: string): Promise<{ status: string; subtasksCount: number; assignee: string; name?: string; createdBy?: string; hasProductshipCreator?: boolean } | null> => {
    const taskId = extractClickupTaskId(taskIdOrUrl);
    if (!taskId) return null;
    if (!clickupApiKey.trim()) return null;

    try {
      const savedUserId = localStorage.getItem('logged-in-user-id') || '';
      const response = await fetch('/api/data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': savedUserId
        },
        body: JSON.stringify({
          action: 'clickup-sync',
          type: 'settings',
          id: null,
          data: { taskId }
        })
      });
      if (response.ok) {
        const resData = await response.json();
        if (resData.success && resData.data) {
          return resData.data;
        }
      }
    } catch (err) {
      console.warn('ClickUp API proxy call failed:', err);
    }
    return null;
  };

  const sendEmailDigest = async (testRecipient?: string): Promise<{ success: boolean; message: string; testLink?: string; error?: string }> => {
    try {
      const savedUserId = localStorage.getItem('logged-in-user-id') || '';
      const response = await fetch('/api/data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': savedUserId
        },
        body: JSON.stringify({
          action: 'send-product-ship-digest',
          testRecipient
        })
      });
      const data = await response.json();
      return data;
    } catch (err: any) {
      return { success: false, message: 'Failed to send digest email.', error: err.message };
    }
  };

  const refreshAllClickupStatuses = async (): Promise<{ success: boolean; totalScanned: number; updatedCount: number; error?: string }> => {
    if (!clickupApiKey.trim()) {
      return { success: false, totalScanned: 0, updatedCount: 0, error: 'ClickUp API key is not configured' };
    }

    try {
      const savedUserId = localStorage.getItem('logged-in-user-id') || '';
      const response = await fetch('/api/data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': savedUserId
        },
        body: JSON.stringify({
          action: 'clickup-bulk-sync',
          type: 'settings',
          id: null,
          data: {}
        })
      });

      if (!response.ok) {
        return { success: false, totalScanned: 0, updatedCount: 0, error: 'Bulk sync failed on server' };
      }

      const resData = await response.json();
      if (resData.success) {
        await refreshAllData();
        return {
          success: true,
          totalScanned: resData.totalScanned,
          updatedCount: resData.updatedCount
        };
      }
      return { success: false, totalScanned: 0, updatedCount: 0, error: resData.error || 'Sync failed' };
    } catch (error: any) {
      console.error('Refresh all ClickUp statuses failed:', error);
      return { success: false, totalScanned: 0, updatedCount: 0, error: error.message || 'Unknown error' };
    }
  };

  const registerClickupWebhook = async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const savedUserId = localStorage.getItem('logged-in-user-id') || '';
      const response = await fetch('/api/data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': savedUserId
        },
        body: JSON.stringify({
          action: 'clickup-register-webhook',
          type: 'settings',
          id: null,
          data: {}
        })
      });
      const resData = await response.json();
      if (response.ok && resData.success) {
        return { success: true };
      }
      return { success: false, error: resData.error || 'Webhook registration failed.' };
    } catch (err: any) {
      console.warn('ClickUp Webhook registration failed:', err);
      return { success: false, error: err.message };
    }
  };

  const checkClickupWebhookStatus = async (): Promise<{ success: boolean; registered: boolean; error?: string }> => {
    try {
      const savedUserId = localStorage.getItem('logged-in-user-id') || '';
      const response = await fetch('/api/data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': savedUserId
        },
        body: JSON.stringify({
          action: 'clickup-check-webhook',
          type: 'settings',
          id: null,
          data: {}
        })
      });
      const resData = await response.json();
      if (response.ok && resData.success) {
        return { success: true, registered: resData.registered };
      }
      return { success: false, registered: false, error: resData.error || 'Check failed.' };
    } catch (err: any) {
      console.warn('ClickUp Webhook check failed:', err);
      return { success: false, registered: false, error: err.message };
    }
  };

  const addComment = async (itemId: string, content: string, isBlocker: boolean = false) => {
    if (!currentUser) return { success: false, error: 'User must be signed in to comment' };

    const newComment = {
      id: `comment-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      itemId,
      authorName: currentUser.name || currentUser.email || 'Guest',
      authorEmail: currentUser.email || '',
      content: content.trim(),
      isBlocker: !!isBlocker
    };

    // Save to server
    const saved = await persistChange('create', 'comments', newComment.id, newComment);
    if (!saved) {
      return { success: false, error: 'Failed to save comment' };
    }

    // Update local state after persistence succeeds
    setComments(prev => [...prev, newComment]);

    return { success: true, comment: newComment };
  };

  const deleteComment = async (id: string) => {
    setComments(prev => prev.filter(c => c.id !== id));
    await persistChange('delete', 'comments', id, null);
  };

  const addStickyNote = async (item: StickyNote) => {
    setStickyNotes(prev => [item, ...prev]);
    await persistChange('create', 'stickyNotes', item.id, item);
  };

  const updateStickyNote = async (id: string, updated: Partial<StickyNote>) => {
    setStickyNotes(prev => {
      // If marking a note as completed: remove it from the active list
      if (updated.completed === true) {
        setCompletedNotesCount(c => c + 1);
        return prev.filter(item => item.id !== id);
      }
      // If restoring a note: add it back to the active list
      if (updated.completed === false) {
        setCompletedNotesCount(c => Math.max(0, c - 1));
        const exists = prev.some(item => item.id === id);
        if (exists) return prev;
        return [updated as StickyNote, ...prev];
      }
      return prev.map(item => item.id === id ? { ...item, ...updated } : item);
    });
    await persistChange('update', 'stickyNotes', id, updated);
  };

  const deleteStickyNote = async (id: string, isCompleted = false) => {
    if (isCompleted) {
      setCompletedNotesCount(c => Math.max(0, c - 1));
    } else {
      setStickyNotes(prev => prev.filter(item => item.id !== id));
    }
    await persistChange('delete', 'stickyNotes', id, null);
  };

  const deleteAllCompletedNotes = async () => {
    setCompletedNotesCount(0);
    await persistChange('delete-all-completed-notes' as any, 'stickyNotes', null, null);
  };

  const restoreAllCompletedNotes = async (restoredNotes: StickyNote[]) => {
    setCompletedNotesCount(0);
    setStickyNotes(prev => {
      const restoredActive = restoredNotes.map(n => ({ ...n, completed: false }));
      const newActive = [...restoredActive, ...prev];
      const unique: Record<string, StickyNote> = {};
      newActive.forEach(item => { unique[item.id] = item; });
      return Object.values(unique);
    });
    await persistChange('restore-all-completed-notes' as any, 'stickyNotes', null, null);
  };

  const addReleaseNote = async (item: any) => {
    setReleaseNotes(prev => [...prev, item]);
    await persistChange('create', 'releaseNotes', item.id, item);
  };

  const updateReleaseNote = async (id: string, updated: any) => {
    setReleaseNotes(prev => prev.map(item => item.id === id ? { ...item, ...updated } : item));
    await persistChange('update', 'releaseNotes', id, updated);
  };

  const deleteReleaseNote = async (id: string) => {
    setReleaseNotes(prev => prev.filter(item => item.id !== id));
    await persistChange('delete', 'releaseNotes', id, null);
  };

  return (
    <DashboardContext.Provider value={{
      comments, addComment, deleteComment, lastOpenedMap, markTaskAsRead,
      activeTab, setActiveTab,
      releaseNotes, addReleaseNote, updateReleaseNote, deleteReleaseNote,
      productItems, setProductItems, updateProductItem, addProductItem, deleteProductItem,
      planItems, setPlanItems, updatePlanItem, addPlanItem, deletePlanItem,
      studentProjects, setStudentProjects, updateStudentProject, addStudentProject, deleteStudentProject,
      amaSessions, setAMASessions, updateAMASession, addAMASession, deleteAMASession,
      studentMeetings, setStudentMeetings, updateStudentMeeting, addStudentMeeting, deleteStudentMeeting,
      adminCalls, setAdminCalls, updateAdminCall, addAdminCall, deleteAdminCall,
      tarunSirMeetings, setTarunSirMeetings, updateTarunSirMeeting, addTarunSirMeeting, deleteTarunSirMeeting,
      stakeholderMeetings, setStakeholderMeetings, addStakeholderMeeting, updateStakeholderMeeting, deleteStakeholderMeeting,
      stakeholderTabs, updateStakeholderTabs, getStakeholderTabLabel,
      workspaceName, workspaceLogoUrl, updateWorkspaceBranding,
      contentItems, setContentItems, updateContentItem, addContentItem, deleteContentItem,
      dailyIssues, setDailyIssues, updateDailyIssue, addDailyIssue, deleteDailyIssue,
      challenges, setChallenges, updateChallenge, addChallenge, deleteChallenge,
      stickyNotes, setStickyNotes, updateStickyNote, addStickyNote, deleteStickyNote,
      completedNotesCount, setCompletedNotesCount, deleteAllCompletedNotes, restoreAllCompletedNotes,
      featureAdoptions, setFeatureAdoptions, updateFeatureAdoption, addFeatureAdoption, deleteFeatureAdoption,
      campaigns, setCampaigns, updateCampaign, addCampaign, deleteCampaign,
      campaignCalendarTarget, setCampaignCalendarTarget,
      teamContacts, setTeamContacts, updateTeamContact, addTeamContact, deleteTeamContact,
      directoryContacts, updateDirectoryContact, addDirectoryContact, deleteDirectoryContact, moveDirectoryContactGroup,
      repoTabs, addRepoTab, updateRepoTab, deleteRepoTab,
      repoDocs, addRepoDoc, updateRepoDoc, deleteRepoDoc,
      programCohortRows, setProgramCohortRows, updateProgramCohortRow, addProgramCohortRow, deleteProgramCohortRow,
      previewProductId, setPreviewProductId, openPreviewForFeature,
      activeSubtasksTaskLink, setActiveSubtasksTaskLink,
      previousTab, setPreviousTab,
      tabScrollPositions, setTabScrollPosition,
      speakers, addSpeaker, updateSpeaker, deleteSpeaker,
      productGroups, addProductGroup, updateProductGroup, deleteProductGroup,
      statuses, addStatus, updateStatus, deleteStatus,
      organizations, addOrganization, updateOrganization, deleteOrganization,
      categories, addCategory, updateCategory, deleteCategory,
      programs, addProgram, updateProgram, deleteProgram,
      cohorts, addCohort, updateCohort, deleteCohort,
      clickupApiKey, setClickupApiKey: updateClickupApiKey, syncClickupTask,
      geminiApiKey, setGeminiApiKey: updateGeminiApiKey,
      geminiModel, setGeminiModel: updateGeminiModel,
      refreshAllClickupStatuses,
      sendEmailDigest,
      registerClickupWebhook,
      checkClickupWebhookStatus,
      refreshAllData,
      googleClientId, setGoogleClientId: updateGoogleClientId,
      requireGoogleLogin, setRequireGoogleLogin: updateRequireGoogleLogin,
      googleAllowedDomains, setGoogleAllowedDomains: updateGoogleAllowedDomains,
      sharableCalendarSources, updateSharableCalendarSources,
      sharableCalendarStages, updateSharableCalendarStages,
      workingDays, updateWorkingDays,
      holidays, updateHolidays,
      workingHoursPerDay, updateWorkingHoursPerDay,
      clickupStatusOrder, updateClickupStatusOrder,
      teamClickupMembers, updateTeamClickupMembers,
      clickupMemberRoles, updateClickupMemberRoles,
      currentUser, canUserEdit, canUserDelete, loginUser, loginUserByEmail, logoutUser,
      workspaces, activeWorkspace, pendingInvites, ownedWorkspaceCount, maxOwnedWorkspaces,
      switchWorkspace, createWorkspace, acceptWorkspaceInvite, declineWorkspaceInvite, refreshMyWorkspaces,
      notifications, unreadNotificationCount, refreshNotifications, markNotificationsRead,
      isLoading, syncStatus, lastSyncError,
      confirm,
      alert,
      formConfigs, setFormConfigs, saveFormConfig, deleteFormConfig,
      feedbackSubmissions, setFeedbackSubmissions, addFeedbackSubmission, deleteFeedbackSubmission,

      // Scalable additions
      unreleasedMeetingCounts,
      fetchUnreleasedMeetingCounts,
      dashboardCounts,
      isLoadingCounts,
      fetchDashboardCounts,
      fetchDashboardList,
      calendarEvents,
      isLoadingCalendar,
      loadCalendarMonth,
      loadCommentsForTask,
      loadTabData,
      loadedTabs,
      isLoadingSprint,
      fetchSprintData,
      fetchProductBreakdownData,
      fetchSupportDocsData,
      fetchTeamAssignees,
      fetchTeamMemberTasks,
      fetchPaginatedMeetingsData,
      searchGlobalTasks,
      highlightedCallId,
      setHighlightedCallId,
      meetingSearchQuery,
      setMeetingSearchQuery,
      calendarMonth,
      setCalendarMonth,
      digestRecipient,
      updateDigestRecipient,
      digestAppUrl,
      updateDigestAppUrl,
      digestSMTPHost,
      updateDigestSMTPHost,
      digestSMTPPort,
      updateDigestSMTPPort,
      digestSMTPUser,
      updateDigestSMTPUser,
      digestSMTPPass,
      updateDigestSMTPPass,
      digestFrequency,
      updateDigestFrequency,
      digestTime,
      updateDigestTime,
      digestDayOfWeek,
      updateDigestDayOfWeek
    }}>
      {children}
      {dialogState && (
        <UnifiedDialogModal
          isOpen={dialogState.isOpen}
          type={dialogState.type}
          title={dialogState.title}
          message={dialogState.message}
          confirmText={dialogState.confirmText}
          cancelText={dialogState.cancelText}
          variant={dialogState.variant}
          onConfirm={() => handleDialogClose(true)}
          onCancel={() => handleDialogClose(false)}
        />
      )}
    </DashboardContext.Provider>
  );
};


export const useDashboard = () => {
  const context = useContext(DashboardContext);
  if (!context) {
    throw new Error('useDashboard must be used within a DashboardProvider');
  }
  return context;
};

interface DialogState {
  isOpen: boolean;
  type: 'confirm' | 'alert';
  message: string;
  title: string;
  confirmText: string;
  cancelText: string;
  variant: 'danger' | 'warning' | 'primary' | 'success';
  resolve: (value: boolean) => void;
}

const UnifiedDialogModal: React.FC<{
  isOpen: boolean;
  type: 'confirm' | 'alert';
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  variant: 'danger' | 'warning' | 'primary' | 'success';
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ isOpen, type, title, message, confirmText, cancelText, variant, onConfirm, onCancel }) => {
  if (!isOpen) return null;

  // Variant styling
  const variantStyles = {
    danger: {
      icon: <AlertCircle size={28} />,
      iconColor: '#ef4444',
      iconBg: 'rgba(239, 68, 68, 0.1)',
      confirmBg: '#ef4444',
    },
    warning: {
      icon: <AlertCircle size={28} />,
      iconColor: '#f59e0b',
      iconBg: 'rgba(245, 158, 11, 0.1)',
      confirmBg: '#f59e0b',
    },
    success: {
      icon: <CheckCircle size={28} />,
      iconColor: '#10b981',
      iconBg: 'rgba(16, 185, 129, 0.1)',
      confirmBg: '#10b981',
    },
    primary: {
      icon: <Info size={28} />,
      iconColor: '#7c3aed',
      iconBg: 'rgba(124, 58, 237, 0.1)',
      confirmBg: '#7c3aed',
    },
  }[variant];

  return (
    <div className="modal-overlay" onClick={type === 'confirm' ? onCancel : onConfirm} style={{ zIndex: 9999 }}>
      <div
        className="modal-content"
        style={{ maxWidth: '420px', textAlign: 'center', padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            backgroundColor: variantStyles.iconBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: variantStyles.iconColor,
            marginBottom: '0.25rem'
          }}>
            {variantStyles.icon}
          </div>

          <h3 style={{ margin: 0, fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Outfit', sans-serif", fontSize: '1.35rem', color: 'var(--text-primary)', fontWeight: 600 }}>
            {title}
          </h3>

          <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-secondary)', lineHeight: '1.6', whiteSpace: 'pre-line' }}>
            {message}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px', marginTop: '0.5rem' }}>
          {type === 'confirm' && (
            <button
              onClick={onCancel}
              style={{
                flex: 1,
                padding: '0.75rem',
                borderRadius: '10px',
                border: '1px solid var(--border)',
                backgroundColor: 'transparent',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '0.875rem',
                transition: 'background-color 0.2s, color 0.2s'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
                e.currentTarget.style.color = 'var(--text-primary)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.color = 'var(--text-secondary)';
              }}
            >
              {cancelText || 'Cancel'}
            </button>
          )}
          <button
            onClick={onConfirm}
            style={{
              flex: 1,
              padding: '0.75rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: variantStyles.confirmBg,
              color: '#ffffff',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '0.875rem',
              transition: 'opacity 0.2s, transform 0.1s'
            }}
            onMouseOver={(e) => (e.currentTarget.style.opacity = '0.9')}
            onMouseOut={(e) => (e.currentTarget.style.opacity = '1')}
            onMouseDown={(e) => (e.currentTarget.style.transform = 'scale(0.98)')}
            onMouseUp={(e) => (e.currentTarget.style.transform = 'scale(1)')}
          >
            {confirmText || 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
};
