import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { DashboardProvider, useDashboard } from './context/DashboardContext';
import type { ProductItem, DailyIssue, ContentItem } from './types';
import {
  ProductTable,
  PlanTable,
  StudentProjectsTable,
  StudentMeetingsTable,
  AdminCallsTable,
  TarunSirMeetingsTable,
  ProductWiseSheet,
  IssuesTable,
  FeatureRequestsTable,
  ProductDetailView,
  ClickupSubtasksModal,
  ContactsDirectoryTable,
  RepositoryView,
  ChallengesTable
} from './components/Tables';
import { DashboardOverview } from './components/DashboardOverview';
import { PublicFeedbackForm } from './components/PublicFeedbackForm';
import { StakeholderMeetingsTable } from './components/tables/StakeholderMeetingsTable';
import { ALL_APP_TAB_IDS, canUserAccessTab } from './constants/tabs';

const ConfigSection = React.lazy(() => import('./components/ConfigSection').then(m => ({ default: m.ConfigSection })));
const CalendarView = React.lazy(() => import('./components/CalendarView').then(m => ({ default: m.CalendarView })));
const TeamView = React.lazy(() => import('./components/TeamView').then(m => ({ default: m.TeamView })));
const CampaignBuilder = React.lazy(() => import('./components/CampaignBuilder').then(m => ({ default: m.CampaignBuilder })));
const DeletedTasksView = React.lazy(() => import('./components/DeletedTasksView').then(m => ({ default: m.DeletedTasksView })));
const AnalyticsView = React.lazy(() => import('./components/AnalyticsView').then(m => ({ default: m.AnalyticsView })));
const MyTasksView = React.lazy(() => import('./components/MyTasksView').then(m => ({ default: m.MyTasksView })));
const LandingPage = React.lazy(() => import('./components/LandingPage').then(m => ({ default: m.LandingPage })));
import {
  LayoutDashboard,
  CheckSquare,
  BarChart3,
  Calendar,
  CalendarDays,
  FolderGit,
  Crown,
  PieChart,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Settings,
  LogOut,
  RefreshCw,
  Search,
  X,
  CornerDownLeft,
  Users,
  FolderOpen,
  Lightbulb,
  PlusCircle,
  CheckCircle,
  Volume2,
  VolumeX,
  Flame,
  UserCheck,
  Quote,
  GraduationCap,
  Briefcase,
  Megaphone,
  Trash2,
  Bell,
  MessageSquare,
  UserPlus
} from 'lucide-react';

import { isAudioMuted, toggleAudioMute, playPopSound } from './utils/audio';
import { RichTextEditor } from './components/RichTextEditor';

const SailboatIcon: React.FC<{ size?: number; className?: string; style?: React.CSSProperties }> = ({ size = 16, className, style }) => {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} style={style}>
      <path d="M12 5.5 L17.5 14.5 H12 Z" fill="currentColor" />
      <path d="M11 6.5 L6 14.5 H11 Z" fill="currentColor" opacity="0.8" />
      <path d="M4.5 15.5 H19.5 L17 18.5 H7 Z" fill="currentColor" opacity="0.95" />
    </svg>
  );
};

const ProductShipLogo: React.FC<{ size?: number; style?: React.CSSProperties }> = ({ size = 24, style }) => {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={style}>
      <defs>
        <linearGradient id="logo-grad-svg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--primary)" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="6" fill="url(#logo-grad-svg)" />
      <path d="M12 5.5 L17.5 14.5 H12 Z" fill="#ffffff" />
      <path d="M11 6.5 L6 14.5 H11 Z" fill="rgba(255, 255, 255, 0.8)" />
      <path d="M4.5 15.5 H19.5 L17 18.5 H7 Z" fill="#ffffff" opacity="0.95" />
    </svg>
  );
};

const TESTIMONIALS = [
  {
    text: "Developers stay in ClickUp while product and leadership get clear milestone dates, owners, and blockers in one place.",
    name: "Product Ship",
    role: "Built for Product & Ops Teams"
  },
  {
    text: "Every stakeholder meeting turns into tracked deliverables with real working-day timelines and shareable docs.",
    name: "Multi-Workspace",
    role: "Masters' Union • TETR • Coach LMS"
  }
];

const AvatarCircle: React.FC<{ name: string }> = ({ name }) => {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  return (
    <div style={{
      width: '40px',
      height: '40px',
      borderRadius: '50%',
      background: 'linear-gradient(135deg, var(--primary) 0%, var(--primary-hover) 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '0.85rem',
      fontWeight: 800,
      color: '#ffffff',
      border: '1.5px solid rgba(255, 255, 255, 0.3)',
      boxShadow: 'var(--shadow-sm)',
      flexShrink: 0
    }}>
      {initials}
    </div>
  );
};

const LoginView: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const { loginUserByEmail, googleClientId, isLoading } = useDashboard();
  const [error, setError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0); // 0 = Testimonial 1, 1 = Dashboard Card, 2 = Testimonial 2
  const [slideFade, setSlideFade] = useState(true);

  // Carousel auto-slide effect
  useEffect(() => {
    const slideInterval = setInterval(() => {
      setSlideFade(false);
      setTimeout(() => {
        setActiveSlide((prev) => (prev + 1) % 3);
        setSlideFade(true);
      }, 300);
    }, 7000);

    return () => clearInterval(slideInterval);
  }, []);

  useEffect(() => {
    if (!googleClientId) return;

    let isMounted = true;

    const initializeGoogleBtn = () => {
      const g = (window as any).google;
      if (g?.accounts?.id) {
        g.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (response: any) => {
            if (!isMounted) return;
            setIsLoggingIn(true);
            setError(null);
            try {
              if (response.credential) {
                const res = await loginUserByEmail(response.credential);
                if (!res.success) {
                  setError(res.error || 'Access Denied');
                }
              } else {
                setError('Failed to retrieve credential from Google Account.');
              }
            } catch (err) {
              setError('Google login failed.');
            } finally {
              setIsLoggingIn(false);
            }
          }
        });

        const btnContainer = document.getElementById('google-signin-portal-btn-container');
        if (btnContainer) {
          g.accounts.id.renderButton(btnContainer, {
            theme: 'outline',
            size: 'large',
            width: 360,
            text: 'signin_with',
            shape: 'rectangular'
          });
        }
      } else {
        setTimeout(initializeGoogleBtn, 300);
      }
    };

    initializeGoogleBtn();

    return () => {
      isMounted = false;
    };
  }, [googleClientId, loginUserByEmail]);

  return (
    <div className="login-split-container">
      {/* LEFT PANEL: Clean, minimalist Auth portal */}
      <div className="login-auth-panel">
        {/* Brand Header */}
        <div className="login-brand-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <ProductShipLogo size={38} />
            <span className="login-brand-name">Product Ship</span>
          </div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="btn btn-secondary"
              style={{ padding: '5px 10px', fontSize: '0.76rem', borderRadius: '8px' }}
            >
              ← Home
            </button>
          )}
        </div>

        {/* Welcome Text & Google Sign-In */}
        <div className="login-form-wrapper" style={{ maxWidth: '360px' }}>
          <h1 className="login-welcome-title">Sign in to Product Ship</h1>
          <p className="login-welcome-subtitle">
            Open your existing workspace or create a new one in seconds.
          </p>

          {/* Loader or Error indicator */}
          {(isLoading || isLoggingIn) && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              marginBottom: '1.5rem',
              padding: '12px',
              borderRadius: '12px',
              backgroundColor: 'var(--primary-glow)',
              border: '1px solid var(--primary-border)',
              color: 'var(--primary)',
              fontSize: '0.8rem',
              fontWeight: 600
            }}>
              <RefreshCw size={14} className="animate-spin" />
              <span>{isLoggingIn ? 'Verifying Identity...' : 'Loading console data...'}</span>
            </div>
          )}

          {error && (
            <div style={{
              backgroundColor: 'var(--danger-bg)',
              border: '1px solid rgba(239, 68, 68, 0.15)',
              borderRadius: '12px',
              padding: '12px',
              fontSize: '0.8rem',
              color: 'var(--danger)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              textAlign: 'left',
              marginBottom: '1.5rem'
            }}>
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {/* Clean Google SSO Button Container */}
          {googleClientId ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%', alignItems: 'flex-start' }}>
              <div id="google-signin-portal-btn-container" style={{ minHeight: '48px', width: '100%', display: 'flex', justifyContent: 'flex-start' }}>
                <button className="google-sso-btn" style={{ maxWidth: '360px' }}>
                  <svg className="google-sso-icon" viewBox="0 0 24 24">
                    <path fill="#EA4335" d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.2-5.136 4.2A5.626 5.626 0 0 1 8.35 13a5.626 5.626 0 0 1 5.64-5.6c1.558 0 2.973.559 4.07 1.486l3.14-3.14C19.262 3.905 16.732 3 13.99 3c-5.523 0-10 4.477-10 10s4.477 10 10 10c5.78 0 9.61-4.06 9.61-9.78 0-.66-.06-1.29-.17-1.935H12.24Z" />
                  </svg>
                  <span>Continue with Google</span>
                </button>
              </div>
              <p style={{ margin: 0, fontSize: '0.725rem', color: 'var(--text-muted)', textAlign: 'left', lineHeight: '1.4' }}>
                Create up to 2 workspaces or join teams you’ve been invited to.
              </p>
            </div>
          ) : (
            <div style={{
              backgroundColor: 'var(--danger-bg)',
              border: '1px solid rgba(239, 68, 68, 0.15)',
              borderRadius: '12px',
              padding: '16px',
              fontSize: '0.8rem',
              color: 'var(--danger)',
              textAlign: 'center',
              fontWeight: 600
            }}>
              ⚠️ Google Client ID is not configured. Please contact the system administrator.
            </div>
          )}
        </div>

        {/* Auth Panel Footer */}
        <div className="login-auth-footer">
          <span>&copy; {new Date().getFullYear()} Product Ship</span>
          <a href="#" onClick={(e) => e.preventDefault()} className="login-auth-footer-link">Privacy Policy</a>
        </div>
      </div>

      {/* RIGHT PANEL: Visual & Showcase console */}
      <div className="login-showcase-panel">
        <div className="login-showcase-gradient-card">
          {/* Showcase badge indicator */}
          <div className="showcase-badge">
            Product Ship
          </div>

          {/* Interactive Slide Animation */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', opacity: slideFade ? 1 : 0, transition: 'opacity 0.3s ease' }}>
            {activeSlide === 0 && (
              <div className="animate-fade-in">
                <h2 className="showcase-tagline">
                  Stop chasing engineers for status updates.
                </h2>
                <div className="showcase-quote-wrapper">
                  <div style={{ color: 'rgba(255, 255, 255, 0.25)', marginBottom: '0.5rem' }}>
                    <Quote size={32} fill="currentColor" stroke="none" />
                  </div>
                  <p className="showcase-quote-text">
                    "{TESTIMONIALS[0].text}"
                  </p>
                  <div className="showcase-quote-profile">
                    <AvatarCircle name={TESTIMONIALS[0].name} />
                    <div>
                      <div className="showcase-quote-name">{TESTIMONIALS[0].name}</div>
                      <div className="showcase-quote-role">{TESTIMONIALS[0].role}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeSlide === 1 && (
              <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                <h2 className="showcase-tagline">
                  Effortlessly manage your team and release pipelines.
                </h2>

                {/* Floating Mockup Card */}
                <div className="floating-dashboard-card">
                  <div className="mock-dash-top">
                    <span style={{ fontWeight: 800 }}>⚡ CONSOLE OVERVIEW</span>
                    <span style={{ color: '#34d399', fontWeight: 700 }}>● ONLINE SYNCED</span>
                  </div>
                  <div className="mock-dash-metrics">
                    <div className="mock-metric-box">
                      <span className="mock-metric-val">94.8%</span>
                      <span className="mock-metric-lbl">Adoption Rate</span>
                    </div>
                    <div className="mock-metric-box">
                      <span className="mock-metric-val">12</span>
                      <span className="mock-metric-lbl">Active Blockers</span>
                    </div>
                    <div className="mock-metric-box">
                      <span className="mock-metric-val">87%</span>
                      <span className="mock-metric-lbl">Sprint Velocity</span>
                    </div>
                  </div>
                  <div className="mock-dash-bar-container">
                    <div className="mock-bar-row">
                      <span className="mock-bar-label">Product Specs</span>
                      <div className="mock-bar-track">
                        <div className="mock-bar-fill" style={{ width: '92%' }}></div>
                      </div>
                    </div>
                    <div className="mock-bar-row">
                      <span className="mock-bar-label">Engineering Dev</span>
                      <div className="mock-bar-track">
                        <div className="mock-bar-fill" style={{ width: '74%', background: 'linear-gradient(90deg, #3b82f6, #06b6d4)' }}></div>
                      </div>
                    </div>
                    <div className="mock-bar-row">
                      <span className="mock-bar-label">QA Sign-Off</span>
                      <div className="mock-bar-track">
                        <div className="mock-bar-fill" style={{ width: '48%', background: 'linear-gradient(90deg, #f59e0b, #ef4444)' }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeSlide === 2 && (
              <div className="animate-fade-in">
                <h2 className="showcase-tagline">
                  Integrate with your existing workflows seamlessly.
                </h2>
                <div className="showcase-quote-wrapper">
                  <div style={{ color: 'rgba(255, 255, 255, 0.25)', marginBottom: '0.5rem' }}>
                    <Quote size={32} fill="currentColor" stroke="none" />
                  </div>
                  <p className="showcase-quote-text">
                    "{TESTIMONIALS[1].text}"
                  </p>
                  <div className="showcase-quote-profile">
                    <AvatarCircle name={TESTIMONIALS[1].name} />
                    <div>
                      <div className="showcase-quote-name">{TESTIMONIALS[1].name}</div>
                      <div className="showcase-quote-role">{TESTIMONIALS[1].role}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Grayscale Integrations/Partner Row */}
          <div className="showcase-partners-container">
            <div className="showcase-partners-title">POWERED BY & ALIGNED WITH</div>
            <div className="showcase-partners-row">
              <div className="partner-logo-item">ClickUp</div>
              <div className="partner-logo-item">Slack</div>
              <div className="partner-logo-item">Discord</div>
              <div className="partner-logo-item">MongoDB</div>
              <div className="partner-logo-item">Vercel</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  tab: string;
  onSelect: () => void;
  searchContent: string;
}

const CommandPalette: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    productItems,
    planItems,
    studentProjects,
    amaSessions,
    studentMeetings,
    adminCalls,
    stakeholderMeetings,
    contentItems,
    dailyIssues,
    setActiveTab,
    setPreviewProductId,
    openPreviewForFeature,
    activeTab,
    setPreviousTab,
    searchGlobalTasks,
    setHighlightedCallId,
    setMeetingSearchQuery,
    getStakeholderTabLabel
  } = useDashboard();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Auto-focus input on mount
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  // Close command palette on click outside
  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  // Compile suggestions for empty/short queries from local state
  const localSuggestions = useMemo<SearchResult[]>(() => {
    const list: SearchResult[] = [];

    // Suggest first 2 items from each category that is already in state
    productItems.slice(0, 2).forEach(item => {
      if (item.id.startsWith('prod-temp-')) return;
      list.push({
        id: `product-${item.id}`,
        title: item.feature,
        subtitle: `${item.product} • POC: ${item.poc || 'Unassigned'} • Status: ${item.status || 'Draft'}`,
        category: 'Priority Requests',
        tab: 'product',
        onSelect: () => setPreviewProductId(item.id),
        searchContent: ''
      });
    });

    planItems.slice(0, 2).forEach(item => {
      list.push({
        id: `plan-${item.id}`,
        title: item.task,
        subtitle: `Month: ${item.month} • Category: ${item.category} • Status: ${item.status || 'Open'}`,
        category: 'Sprint Planning',
        tab: 'plan',
        onSelect: () => openPreviewForFeature(item.task, {
          status: item.status as any,
          clickupStatus: item.clickupStatus || item.status,
          taskLink: item.link
        }),
        searchContent: ''
      });
    });

    studentProjects.slice(0, 2).forEach(item => {
      list.push({
        id: `project-${item.id}`,
        title: item.title,
        subtitle: `${item.product || 'No Product'} • POC: ${item.poc || 'Unassigned'} • Status: ${item.status || 'Active'}`,
        category: 'Student Projects',
        tab: 'projects',
        onSelect: () => openPreviewForFeature(item.title, item as unknown as Partial<ProductItem>),
        searchContent: ''
      });
    });

    amaSessions.slice(0, 2).forEach(item => {
      list.push({
        id: `ama-${item.id}`,
        title: item.topic,
        subtitle: `Date: ${item.date} • Speaker: ${item.speaker} • Cohort: ${item.cohort}`,
        category: 'AMA Sessions',
        tab: 'meetings',
        onSelect: () => {
          setHighlightedCallId(item.id);
          setMeetingSearchQuery(item.topic);
        },
        searchContent: ''
      });
    });

    studentMeetings.slice(0, 2).forEach(item => {
      list.push({
        id: `meeting-${item.id}`,
        title: `Meeting: ${item.cohort}`,
        subtitle: `Date: ${item.date} • Summary: ${item.summary ? item.summary.substring(0, 60) : ''}`,
        category: getStakeholderTabLabel('meetings'),
        tab: 'meetings',
        onSelect: () => {
          setHighlightedCallId(item.id);
          setMeetingSearchQuery(item.cohort);
        },
        searchContent: ''
      });
    });

    adminCalls.slice(0, 2).forEach(item => {
      list.push({
        id: `admin-${item.id}`,
        title: item.cohortTopic,
        subtitle: `Date: ${item.date} • POC: ${item.adminPoc} • Actions: ${item.actions ? item.actions.substring(0, 60) : ''}`,
        category: getStakeholderTabLabel('admin'),
        tab: 'admin',
        onSelect: () => {
          setHighlightedCallId(item.id);
          setMeetingSearchQuery(item.cohortTopic);
        },
        searchContent: ''
      });
    });

    stakeholderMeetings.slice(0, 2).forEach(item => {
      list.push({
        id: `sh-${item.id}`,
        title: item.cohortTopic,
        subtitle: `Date: ${item.date} • POC: ${item.adminPoc || 'Unassigned'} • Actions: ${item.actions ? item.actions.substring(0, 60) : ''}`,
        category: getStakeholderTabLabel(item.tabId),
        tab: item.tabId,
        onSelect: () => {
          setHighlightedCallId(item.id);
          setMeetingSearchQuery(item.cohortTopic);
        },
        searchContent: ''
      });
    });

    contentItems.slice(0, 2).forEach(item => {
      list.push({
        id: `content-${item.id}`,
        title: item.module,
        subtitle: `Subject: ${item.subject} • Type: ${item.type} • POC: ${item.poc || 'Unassigned'}`,
        category: 'Content Pipeline',
        tab: 'content',
        onSelect: () => setPreviewProductId(item.id),
        searchContent: ''
      });
    });

    dailyIssues.slice(0, 2).forEach(item => {
      list.push({
        id: `issue-${item.id}`,
        title: item.module || `Issue #${item.id}`,
        subtitle: `Product: ${item.product} • Issue: ${item.issues ? item.issues.substring(0, 60) : ''}`,
        category: 'Daily Needs',
        tab: 'issues',
        onSelect: () => setPreviewProductId(item.id),
        searchContent: ''
      });
    });

    return list.slice(0, 10);
  }, [productItems, planItems, studentProjects, amaSessions, studentMeetings, adminCalls, contentItems, dailyIssues, setPreviewProductId, openPreviewForFeature]);

  // Debounced search effect
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(localSuggestions);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const handler = setTimeout(async () => {
      const res = await searchGlobalTasks(trimmed);
      if (res.success && res.data) {
        // Map backend SearchResult entries to local onSelect handlers
        const mapped = res.data.map((item: any) => {
          let onSelect = () => { };
          const raw = item.rawItem;

          if (item.category === 'Priority Requests') {
            onSelect = () => setPreviewProductId(raw.id);
          } else if (item.category === 'Sprint Planning') {
            onSelect = () => openPreviewForFeature(raw.task, {
              status: raw.status as any,
              clickupStatus: raw.clickupStatus || raw.status,
              taskLink: raw.link
            });
          } else if (item.category === 'Student Projects') {
            onSelect = () => openPreviewForFeature(raw.title, raw as unknown as Partial<ProductItem>);
          } else if (item.category === 'AMA Sessions') {
            onSelect = () => {
              setHighlightedCallId(raw.id);
              setMeetingSearchQuery(raw.topic);
            };
          } else if (item.tab === 'meetings' && !item.id?.startsWith('ama-')) {
            onSelect = () => {
              setHighlightedCallId(raw.id);
              setMeetingSearchQuery(raw.cohort);
            };
          } else if (item.tab === 'admin') {
            onSelect = () => {
              setHighlightedCallId(raw.id);
              setMeetingSearchQuery(raw.cohortTopic);
            };
          } else if (item.tab === 'tarun-meetings') {
            onSelect = () => {
              setHighlightedCallId(raw.id);
              setMeetingSearchQuery(raw.cohortTopic);
            };
          } else if (item.tab?.startsWith('stakeholder-')) {
            onSelect = () => {
              setHighlightedCallId(raw.id);
              setMeetingSearchQuery(raw.cohortTopic || '');
            };
          } else if (item.category === 'Content Pipeline') {
            onSelect = () => setPreviewProductId(raw.id);
          } else if (item.category === 'Daily Needs') {
            onSelect = () => setPreviewProductId(raw.id);
          }

          return {
            ...item,
            onSelect,
            searchContent: ''
          } as SearchResult;
        });

        setResults(mapped);
      }
      setIsSearching(false);
    }, 200);

    return () => {
      clearTimeout(handler);
    };
  }, [query, localSuggestions, searchGlobalTasks, setPreviewProductId, openPreviewForFeature]);

  const filteredItems = results;

  // Reset selected index when search query changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Handle keyboard navigation inside search results
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1) % Math.max(1, filteredItems.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length));
      } else if (e.key === 'Enter') {
        if (filteredItems[selectedIndex]) {
          handleSelect(filteredItems[selectedIndex]);
        }
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredItems, selectedIndex]);

  // Auto-scroll selected item into view
  useEffect(() => {
    if (!listRef.current) return;
    const selectedElement = listRef.current.querySelector('.command-palette-result-row.selected');
    if (selectedElement) {
      selectedElement.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  const handleSelect = (item: SearchResult) => {
    setPreviousTab(activeTab);
    setActiveTab(item.tab);
    setTimeout(() => {
      item.onSelect();
    }, 50);
    onClose();
  };

  // Group filtered results for UI display
  const groupedResults = useMemo(() => {
    const groups: Record<string, SearchResult[]> = {};
    filteredItems.forEach(item => {
      if (!groups[item.category]) {
        groups[item.category] = [];
      }
      groups[item.category].push(item);
    });
    return groups;
  }, [filteredItems]);

  let flatIndex = 0;

  return (
    <div className="command-palette-overlay" onClick={handleOverlayClick}>
      <div className="command-palette-modal">
        <div className="command-palette-search-wrapper">
          <Search size={18} color="var(--text-muted)" style={{ flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            className="command-palette-search-input"
            placeholder="Search tasks, descriptions, or POCs..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          {query ? (
            <button
              onClick={() => setQuery('')}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                padding: '0 4px',
                outline: 'none',
                marginRight: '8px'
              }}
              title="Clear search"
            >
              <X size={16} />
            </button>
          ) : (
            <span className="command-palette-keyboard-pill">ESC</span>
          )}
        </div>

        <div className="command-palette-results" ref={listRef}>
          {isSearching ? (
            <div className="command-palette-empty-state">
              <span className="animate-spin" style={{ display: 'inline-block', width: '20px', height: '20px', border: '2px solid var(--border)', borderTopColor: 'var(--primary)', borderRadius: '50%', marginBottom: '8px' }} />
              <p>Searching database...</p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="command-palette-empty-state">
              <p>No results found for "{query}"</p>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Try searching for another keyword or name
              </span>
            </div>
          ) : (
            Object.entries(groupedResults).map(([category, items]) => (
              <div key={category}>
                <div className="command-palette-category-title">{category}</div>
                {items.map(item => {
                  const currentIndex = flatIndex++;
                  const isSelected = currentIndex === selectedIndex;
                  return (
                    <div
                      key={item.id}
                      className={`command-palette-result-row ${isSelected ? 'selected' : ''}`}
                      onClick={() => handleSelect(item)}
                      onMouseEnter={() => setSelectedIndex(currentIndex)}
                    >
                      <div className="command-palette-result-content">
                        <span className="command-palette-result-title">{item.title}</span>
                        <span className="command-palette-result-subtitle">{item.subtitle}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        <span className="command-palette-result-category-badge">{category}</span>
                        {isSelected && <CornerDownLeft size={12} color="var(--text-muted)" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="command-palette-footer">
          <div className="command-palette-shortcuts">
            <div className="command-palette-shortcut-item">
              <kbd className="command-palette-keyboard-pill">↑↓</kbd> <span>to navigate</span>
            </div>
            <div className="command-palette-shortcut-item">
              <kbd className="command-palette-keyboard-pill">↵</kbd> <span>to select</span>
            </div>
            <div className="command-palette-shortcut-item">
              <kbd className="command-palette-keyboard-pill">ESC</kbd> <span>to close</span>
            </div>
          </div>
          <div>
            <span>Search matches title, description & POC</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const TableSkeleton = () => {
  return (
    <div className="animate-pulse" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '1.5rem', height: '100%', width: '100%', boxSizing: 'border-box' }}>
      {/* Search/Controls skeleton */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', height: '40px' }}>
        <div style={{ width: '250px', height: '36px', backgroundColor: 'var(--border-light)', borderRadius: '8px' }} />
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <div style={{ width: '100px', height: '36px', backgroundColor: 'var(--border-light)', borderRadius: '8px' }} />
          <div style={{ width: '120px', height: '36px', backgroundColor: 'var(--border-light)', borderRadius: '8px' }} />
        </div>
      </div>

      {/* Table grid skeleton */}
      <div style={{
        flex: 1,
        backgroundColor: 'var(--panel-bg)',
        border: '1px solid var(--border-light)',
        borderRadius: '12px',
        padding: '1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        overflow: 'hidden'
      }}>
        {/* Table header row */}
        <div style={{ display: 'flex', gap: '1rem', borderBottom: '2px solid var(--border-light)', paddingBottom: '0.75rem' }}>
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} style={{ flex: 1, height: '18px', backgroundColor: 'var(--border-light)', borderRadius: '4px' }} />
          ))}
        </div>

        {/* Table body rows */}
        {[1, 2, 3, 4, 5, 6, 7, 8].map(row => (
          <div key={row} style={{ display: 'flex', gap: '1rem', padding: '0.75rem 0', borderBottom: '1px solid var(--border-light)' }}>
            <div style={{ flex: 1.5, height: '16px', backgroundColor: 'var(--border-light)', borderRadius: '4px' }} />
            <div style={{ flex: 1, height: '16px', backgroundColor: 'var(--border-light)', borderRadius: '4px' }} />
            <div style={{ flex: 1, height: '16px', backgroundColor: 'var(--border-light)', borderRadius: '4px' }} />
            <div style={{ flex: 1, height: '16px', backgroundColor: 'var(--border-light)', borderRadius: '4px' }} />
            <div style={{ flex: 0.8, height: '16px', backgroundColor: 'var(--border-light)', borderRadius: '4px' }} />
          </div>
        ))}
      </div>
    </div>
  );
};

const DashboardContent: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    previewProductId,
    setPreviewProductId,
    productItems,
    contentItems,
    updateProductItem,
    syncStatus,
    currentUser,
    logoutUser,
    clickupApiKey,
    refreshAllClickupStatuses,
    refreshAllData,
    dailyIssues,
    updateDailyIssue,
    updateContentItem,
    addDailyIssue,
    productGroups,
    programs,
    googleClientId,
    loginUserByEmail,
    previousTab,
    canUserEdit,
    alert,
    activeSubtasksTaskLink,
    setActiveSubtasksTaskLink,
    isLoading,
    comments,
    lastOpenedMap,
    loadedTabs,
    unreleasedMeetingCounts,
    fetchUnreleasedMeetingCounts,
    stakeholderTabs,
    workspaceName,
    workspaceLogoUrl,
    workspaces,
    activeWorkspace,
    pendingInvites,
    ownedWorkspaceCount,
    maxOwnedWorkspaces,
    switchWorkspace,
    createWorkspace,
    acceptWorkspaceInvite,
    declineWorkspaceInvite,
    notifications,
    unreadNotificationCount,
    refreshNotifications,
    markNotificationsRead
  } = useDashboard();
  const [isNotifDrawerOpen, setIsNotifDrawerOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');
  const [isWsMenuOpen, setIsWsMenuOpen] = useState(false);
  const [wsMenuPos, setWsMenuPos] = useState<{ top: number; left: number }>({ top: 54, left: 14 });
  const wsMenuBtnRef = useRef<HTMLButtonElement>(null);
  const wsMenuRef = useRef<HTMLDivElement>(null);
  const [isCreateWsOpen, setIsCreateWsOpen] = useState(false);

  useEffect(() => {
    if (!isWsMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (wsMenuRef.current?.contains(target) || wsMenuBtnRef.current?.contains(target)) return;
      setIsWsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isWsMenuOpen]);

  // Handle ?invite=<token> if user just signed in with Google
  useEffect(() => {
    const inviteToken = new URLSearchParams(window.location.search).get('invite');
    if (currentUser && inviteToken) {
      acceptWorkspaceInvite(inviteToken, true).finally(() => {
        const u = new URL(window.location.href);
        u.searchParams.delete('invite');
        window.history.replaceState({}, '', u.pathname + u.search + u.hash);
      });
    }
  }, [currentUser?.id]);
  const [newWsName, setNewWsName] = useState('');
  const [newWsLogo, setNewWsLogo] = useState('');
  const [newWsError, setNewWsError] = useState<string | null>(null);
  const [creatingWs, setCreatingWs] = useState(false);
  const [showLoginScreen, setShowLoginScreen] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return Boolean(params.get('invite') || params.get('login'));
  });
  const [isCollapsed, setIsCollapsed] = React.useState(true);
  const [hoveredNavTip, setHoveredNavTip] = React.useState<{ label: string; sub?: string; top: number; left: number } | null>(null);
  const [isRefreshingClickup, setIsRefreshingClickup] = useState(false);

  useEffect(() => {
    if (currentUser && !canUserAccessTab(currentUser, activeTab)) {
      const firstAllowed = ALL_APP_TAB_IDS.find(id => canUserAccessTab(currentUser, id));
      if (firstAllowed && firstAllowed !== activeTab) {
        setActiveTab(firstAllowed);
      }
    }
  }, [currentUser, activeTab, setActiveTab]);

  // Keep sidebar unreleased counts fresh after navigation and backend restarts.
  // The request layer deduplicates this with any concurrent initial data refresh.
  useEffect(() => {
    fetchUnreleasedMeetingCounts();
  }, [activeTab, fetchUnreleasedMeetingCounts]);

  // Public document shared link states
  interface PublicDocData {
    id: string;
    feature: string;
    description: string;
    poc: string;
    sourceTable?: string;
    uniqueViewCount: number;
  }

  const [publicDocId] = useState<string | null>(() => {
    return new URLSearchParams(window.location.search).get('publicDoc');
  });
  const [publicDoc, setPublicDoc] = useState<PublicDocData | null>(null);
  const [publicDocLoading, setPublicDocLoading] = useState(false);
  const [publicDocError, setPublicDocError] = useState<string | null>(null);
  const [isSharedGoogleSigningIn, setIsSharedGoogleSigningIn] = useState(false);
  const [sharedLoginError, setSharedLoginError] = useState<string | null>(null);
  const publicDocViewRecordedRef = useRef<string | null>(null);

  const getPublicDocViewerToken = () => {
    const storageKey = 'public-doc-viewer-id';
    try {
      const existing = localStorage.getItem(storageKey);
      if (existing) return existing;
      const token = crypto.randomUUID();
      localStorage.setItem(storageKey, token);
      return token;
    } catch {
      return `viewer-${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    }
  };

  // Load public shared document
  useEffect(() => {
    if (!publicDocId) return;

    const loadPublicDoc = async () => {
      setPublicDocLoading(true);
      setPublicDocError(null);
      try {
        const response = await fetch(`/api/data?action=get-public-doc&id=${encodeURIComponent(publicDocId)}`);
        const result = await response.json();
        if (response.ok && result.success) {
          setPublicDoc(result.data);

          if (publicDocViewRecordedRef.current !== result.data.id) {
            publicDocViewRecordedRef.current = result.data.id;
            const viewerToken = getPublicDocViewerToken();
            void fetch('/api/data', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'record-public-doc-view',
                data: { id: result.data.id, viewerToken }
              })
            })
              .then(async viewResponse => {
                const viewResult = await viewResponse.json();
                if (viewResponse.ok && viewResult.success) {
                  setPublicDoc(previous => previous ? {
                    ...previous,
                    uniqueViewCount: viewResult.uniqueViewCount
                  } : previous);
                }
              })
              .catch(error => console.error('Failed to record public document view:', error));
          }
        } else {
          setPublicDocError(result.error || 'Failed to load document');
        }
      } catch (err) {
        setPublicDocError('Network error loading document');
      } finally {
        setPublicDocLoading(false);
      }
    };

    loadPublicDoc();
  }, [publicDocId]);

  // Google Login button initialize for public share portal
  useEffect(() => {
    if (!publicDocId || currentUser || !googleClientId) return;

    let isMounted = true;
    const initializeGoogleBtn = () => {
      const g = (window as any).google;
      if (g?.accounts?.id) {
        g.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (response: any) => {
            if (!isMounted) return;
            setIsSharedGoogleSigningIn(true);
            setSharedLoginError(null);
            try {
              if (response.credential) {
                const res = await loginUserByEmail(response.credential);
                if (!res.success) {
                  setSharedLoginError(res.error || 'Access Denied');
                }
              } else {
                setSharedLoginError('Failed to retrieve credential.');
              }
            } catch (err) {
              setSharedLoginError('Google login failed.');
            } finally {
              if (isMounted) setIsSharedGoogleSigningIn(false);
            }
          }
        });

        const btnContainer = document.getElementById('google-signin-shared-btn-container');
        if (btnContainer) {
          g.accounts.id.renderButton(btnContainer, {
            theme: 'outline',
            size: 'medium',
            text: 'signin_with',
            shape: 'rectangular'
          });
        }
      } else {
        setTimeout(initializeGoogleBtn, 300);
      }
    };

    initializeGoogleBtn();
    return () => {
      isMounted = false;
    };
  }, [publicDocId, currentUser, googleClientId, loginUserByEmail]);

  // Check if current user is an authorized POC for editing
  const isAuthorizedPoc = useMemo(() => {
    if (!currentUser || !publicDoc) return false;
    
    const userName = currentUser.name.toLowerCase().trim();
    const docPoc = (publicDoc.poc || '').toLowerCase().trim();
    
    // Admin override check
    const isAdmin = currentUser.isAdmin !== false || currentUser.id === 'speaker-1' || currentUser.role === 'Admin';
    if (isAdmin) return true;
    
    // POC string check
    const nameParts = userName.split(/\s+/);
    const isMatched = nameParts.some((part: string) => part.length > 2 && docPoc.includes(part)) || 
                     docPoc.includes(userName);
                     
    return isMatched;
  }, [currentUser, publicDoc]);

  // Save document description updates in-place from the public portal
  const handleUpdatePublicDoc = async (newHtml: string) => {
    if (!publicDoc || !currentUser || !isAuthorizedPoc) return;
    
    // Optimistic update
    setPublicDoc((prev: PublicDocData | null) => prev ? { ...prev, description: newHtml } : null);
    
    const targetTable = publicDoc.sourceTable || (publicDoc.id.startsWith('productship:') || publicDoc.id.startsWith('issue-') ? 'dailyIssues' : 'products');
    const updatePayload = targetTable === 'dailyIssues'
      ? { issues: newHtml }
      : { description: newHtml };

    try {
      const response = await fetch(`/api/data?action=update&type=${targetTable}&id=${encodeURIComponent(publicDoc.id)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify(updatePayload)
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        console.error('Failed to save public document description:', result.error);
      }
    } catch (err) {
      console.error('Failed to save public document description:', err);
    }
  };

  // Toast state for auto-save notifications
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const prevSyncStatusRef = useRef(syncStatus);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (prevSyncStatusRef.current === 'syncing' && syncStatus === 'synced') {
      // Intentionally empty to disable "Changes saved to cloud" success pop-up
    } else if (syncStatus === 'error') {
      setToastMessage('Sync failed. Offline mode active.');
      setToastType('error');
      setShowToast(true);
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = setTimeout(() => setShowToast(false), 4000);
    }
    prevSyncStatusRef.current = syncStatus;
  }, [syncStatus]);
  const [isRefreshingData, setIsRefreshingData] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(isAudioMuted());

  const handleToggleAudio = () => {
    const nextMuted = toggleAudioMute();
    setIsMuted(nextMuted);
  };

  const unreadCommentsCount = useMemo(() => {
    const featureRequestIds = dailyIssues
      .filter(item => item.type === 'Feature Gap' || item.type === 'Enhancement')
      .map(item => item.id);

    return comments.filter((c: any) => {
      if (!featureRequestIds.includes(c.itemId)) return false;
      const lastOpened = lastOpenedMap[c.itemId];
      if (!lastOpened) return true;
      return new Date(c.createdAt).getTime() > lastOpened;
    }).length;
  }, [comments, dailyIssues, lastOpenedMap]);

  // Public Login & Feature Request Modal state
  const [isPublicLoginModalOpen, setIsPublicLoginModalOpen] = useState(false);
  const [isRaiseRequestModalOpen, setIsRaiseRequestModalOpen] = useState(false);
  const [requestProduct, setRequestProduct] = useState('');
  const [requestProgram, setRequestProgram] = useState('');
  const [requestTaskName, setRequestTaskName] = useState('');
  const [requestDescription, setRequestDescription] = useState('');
  const [requestType, setRequestType] = useState('FEATURE');
  const [requestFeatureSubtype, setRequestFeatureSubtype] = useState('New Feature');
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [requestSuccess, setRequestSuccess] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [loginSuccessUser, setLoginSuccessUser] = useState<{ name: string; email: string } | null>(null);
  // Ref keeps the latest loginUserByEmail without being a reactive dependency
  const loginUserByEmailRef = useRef(loginUserByEmail);
  useEffect(() => { loginUserByEmailRef.current = loginUserByEmail; }, [loginUserByEmail]);
  // Ref for the success→form transition timer so effect cleanup can't cancel it
  const loginTransitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // NOTE: transition from login modal → raise-request modal is handled inside the Google callback
  // with a 2-second success-screen delay, so no competing useEffect needed here.

  // Public Calendar Google Login Effect
  useEffect(() => {
    if (!isPublicLoginModalOpen || !googleClientId) return;

    let isMounted = true;
    const initializeGoogleBtn = () => {
      const g = (window as any).google;
      if (g?.accounts?.id) {
        g.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (response: any) => {
            if (!isMounted) return;
            setIsGoogleSigningIn(true);
            setLoginError(null);
            try {
              if (response.credential) {
                const res = await loginUserByEmailRef.current(response.credential);
                if (res.success) {
                  // Decode the JWT to grab name/email for the success screen
                  try {
                    const payload = JSON.parse(atob(response.credential.split('.')[1]));
                    setLoginSuccessUser({ name: payload.name || payload.email || 'User', email: payload.email || '' });
                  } catch {
                    setLoginSuccessUser({ name: 'User', email: '' });
                  }
                  setIsGoogleSigningIn(false);
                  // Use a ref-tracked timer so effect re-runs can't cancel it
                  if (loginTransitionTimerRef.current) clearTimeout(loginTransitionTimerRef.current);
                  loginTransitionTimerRef.current = setTimeout(() => {
                    loginTransitionTimerRef.current = null;
                    setLoginSuccessUser(null);
                    setIsPublicLoginModalOpen(false);
                  }, 1200);
                  return;
                } else {
                  setLoginError(res.error || 'Access Denied');
                }
              } else {
                setLoginError('Failed to retrieve credential.');
              }
            } catch (err) {
              setLoginError('Google login failed.');
            } finally {
              if (isMounted) setIsGoogleSigningIn(false);
            }
          }
        });

        const btnContainer = document.getElementById('google-signin-public-btn-container');
        if (btnContainer) {
          g.accounts.id.renderButton(btnContainer, {
            theme: 'outline',
            size: 'large',
            width: 280,
            text: 'signin_with',
            shape: 'rectangular'
          });
        }
      } else {
        setTimeout(initializeGoogleBtn, 300);
      }
    };

    initializeGoogleBtn();
    return () => {
      isMounted = false;
    };
  }, [isPublicLoginModalOpen, googleClientId]);

  const handleOpenRaiseRequestModal = () => {
    if (!currentUser) {
      setLoginError(null);
      setIsPublicLoginModalOpen(true);
    } else {
      setRequestError(null);
      setRequestSuccess(false);
      setRequestTaskName('');
      setRequestDescription('');
      setRequestProduct('');
      setRequestProgram('');
      setRequestType('FEATURE');
      setRequestFeatureSubtype('New Feature');
      setIsRaiseRequestModalOpen(true);
    }
  };

  const handleSubmitFeatureRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestProduct || !requestTaskName.trim() || !requestDescription.trim()) {
      setRequestError('Please fill in all required fields.');
      return;
    }

    const selectedProduct = requestProduct;

    setIsSubmittingRequest(true);
    setRequestError(null);

    try {
      const newId = String(Math.max(...dailyIssues.map(i => parseInt(i.id) || 0), 0) + 1);
      const newRequest: DailyIssue = {
        id: newId,
        cohort: requestProgram,
        product: selectedProduct,
        module: requestTaskName.trim(),
        type: requestType === 'BUG' ? 'BUG' : requestFeatureSubtype,
        issues: requestDescription.trim(),
        contact: currentUser ? `${currentUser.name} (${currentUser.email})` : '',
        priority: '',
        poc: 'Akash Sharma',
        status: '',
        clickupStatus: '',
        taskLink: '',
        blocker: '',
        deadline: '',
        notes: `Raised by guest request from public calendar.`,
        uiux: '',
        review: '',
        finalRelease: '',
        productDeadline: '',
        raisedByTarunSir: false,
        tarunSirApproval: false,
        createdAt: new Date().toISOString()
      };

      await addDailyIssue(newRequest);
      setRequestSuccess(true);
    } catch (err: any) {
      console.error('Submit feature request error:', err);
      setRequestError(err.message || 'Failed to submit request. Please try again.');
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  // Manage body class for global read-only selectors
  useEffect(() => {
    if (currentUser) {
      if (!canUserEdit) {
        document.body.classList.add('read-only-mode');
      } else {
        document.body.classList.remove('read-only-mode');
      }
    } else {
      document.body.classList.remove('read-only-mode');
    }
  }, [currentUser, canUserEdit]);

  // Global keybind handler (Ctrl+K / Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        playPopSound();
        setIsCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleRefreshAllClickup = async () => {
    setIsRefreshingClickup(true);
    try {
      const res = await refreshAllClickupStatuses();
      if (res.success) {
        await alert(
          `ClickUp sync complete!\nScanned ${res.totalScanned} task links, updated ${res.updatedCount} items.`,
          'Sync Success',
          'Dismiss',
          'success'
        );
      } else {
        await alert(
          `ClickUp sync failed: ${res.error || 'Unknown error'}`,
          'Sync Failed',
          'Dismiss',
          'danger'
        );
      }
    } catch (err: any) {
      await alert(
        `Sync failed: ${err.message || 'Unknown error'}`,
        'Sync Error',
        'Dismiss',
        'danger'
      );
    } finally {
      setIsRefreshingClickup(false);
    }
  };

  const handleRefreshAllData = async () => {
    setIsRefreshingData(true);
    try {
      const [res] = await Promise.all([
        refreshAllData(),
        fetchUnreleasedMeetingCounts()
      ]);
      if (res.success) {
        await alert(
          `Data refreshed!\nPulled latest data from ${res.updatedSheets} sheets. All views are now up to date.`,
          'Refresh Success',
          'Dismiss',
          'success'
        );
      } else {
        await alert(
          `Data refresh failed: ${res.error || 'Unknown error'}`,
          'Refresh Failed',
          'Dismiss',
          'danger'
        );
      }
    } catch (err: any) {
      await alert(
        `Refresh failed: ${err.message || 'Unknown error'}`,
        'Refresh Error',
        'Dismiss',
        'danger'
      );
    } finally {
      setIsRefreshingData(false);
    }
  };
  const searchParams = new URLSearchParams(window.location.search);
  const feedbackId = searchParams.get('feedback');
  const feedbackCategory = searchParams.get('category');
  const isPublicCalendar = searchParams.get('public-calendar') === 'true';

  if (publicDocId) {
    if (publicDocLoading) {
      return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--background)', color: 'var(--text-primary)', fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Outfit', sans-serif" }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
            <RefreshCw size={28} className="animate-spin" style={{ color: 'var(--primary)' }} />
            <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Loading shared document...</span>
          </div>
        </div>
      );
    }

    if (publicDocError) {
      return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--background)', color: 'var(--text-primary)', fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Outfit', sans-serif", padding: '2rem' }}>
          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--border)', borderRadius: '16px', padding: '2.5rem', maxWidth: '480px', width: '100%', textAlign: 'center', boxShadow: 'var(--shadow-lg)' }}>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: '0 0 1rem 0', color: 'var(--danger)' }}>
              {publicDocError?.toLowerCase().includes('not found') ? 'Document Not Found' : 'Access Denied'}
            </h2>
            <p style={{ margin: '0 0 1.5rem 0', fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{publicDocError}</p>
            <button className="btn btn-primary" style={{ width: '100%', padding: '10px', borderRadius: '8px', fontWeight: 600 }} onClick={() => window.location.href = '/'}>
              Go to Dashboard
            </button>
          </div>
        </div>
      );
    }

    if (publicDoc) {
      return (
        <div className="google-doc-public-layout animate-fade-in" style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: 'var(--background)', fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Outfit', sans-serif" }}>
          {/* Header Bar */}
          <header className="google-doc-public-header" style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '0.75rem 1.5rem', background: 'var(--panel-bg)', borderBottom: '1px solid var(--border)',
            height: '56px', boxSizing: 'border-box', flexShrink: 0
          }}>
            <div className="header-logo" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: 800, color: 'var(--text-primary)' }} onClick={() => window.location.href = '/'}>
              {workspaceLogoUrl ? (
                <img src={workspaceLogoUrl} alt={workspaceName} style={{ width: 20, height: 20, borderRadius: 4, objectFit: 'contain' }} />
              ) : (
                <ProductShipLogo size={20} />
              )}
              <span>{workspaceName} Shared Doc</span>
            </div>
            
            {/* Status Info */}
            <div className="header-status-badge" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span
                title="Unique browsers/devices that successfully opened this shared document"
                style={{ fontSize: '0.75rem', fontWeight: 650, color: 'var(--primary)', background: 'var(--primary-glow)', padding: '4px 8px', borderRadius: '6px' }}
              >
                👁 {publicDoc.uniqueViewCount || 0} unique {publicDoc.uniqueViewCount === 1 ? 'view' : 'views'}
              </span>
              {currentUser ? (
                isAuthorizedPoc ? (
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#10b981', background: 'rgba(16, 185, 129, 0.12)', padding: '4px 8px', borderRadius: '6px' }}>✍️ Editing Mode</span>
                ) : (
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', background: 'var(--border)', padding: '4px 8px', borderRadius: '6px' }}>👁️ Read-Only</span>
                )
              ) : (
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', background: 'var(--border)', padding: '4px 8px', borderRadius: '6px' }}>👁️ Read-Only</span>
              )}
            </div>

            {/* Auth / Sign In Section */}
            <div className="header-auth-section">
              {currentUser ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                    {currentUser.name}
                  </span>
                  <button 
                    type="button" 
                    className="btn btn-outline" 
                    style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem', height: '24px', borderRadius: '6px', cursor: 'pointer' }}
                    onClick={() => logoutUser()}
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {sharedLoginError && (
                    <span style={{ fontSize: '0.7rem', color: 'var(--danger)', marginRight: '0.5rem' }}>
                      {sharedLoginError}
                    </span>
                  )}
                  {isSharedGoogleSigningIn ? (
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Signing in...</span>
                  ) : (
                    <div id="google-signin-shared-btn-container" style={{ minHeight: '32px' }} />
                  )}
                </div>
              )}
            </div>
          </header>

          {/* Banner Alert for permission status */}
          {currentUser && !isAuthorizedPoc && (
            <div className="google-doc-public-alert-banner alert-warning" style={{ backgroundColor: 'rgba(245, 158, 11, 0.08)', borderBottom: '1px solid rgba(245, 158, 11, 0.15)', color: '#f59e0b', padding: '0.5rem 1.5rem', fontSize: '0.78rem', textAlign: 'center', fontWeight: 500, flexShrink: 0 }}>
              Logged in as <strong>{currentUser.name}</strong>, but you are not a Point of Contact (POC) for this document. It will remain read-only.
            </div>
          )}
          {!currentUser && (
            <div className="google-doc-public-alert-banner alert-info" style={{ backgroundColor: 'var(--primary-glow)', borderBottom: '1px solid rgba(59, 130, 246, 0.15)', color: 'var(--primary)', padding: '0.5rem 1.5rem', fontSize: '0.78rem', textAlign: 'center', fontWeight: 500, flexShrink: 0 }}>
              You are viewing this document in <strong>Read-Only mode</strong>. Sign in with Google to edit if you are the Point of Contact.
            </div>
          )}
          {currentUser && isAuthorizedPoc && (
            <div className="google-doc-public-alert-banner alert-success" style={{ backgroundColor: 'rgba(16, 185, 129, 0.08)', borderBottom: '1px solid rgba(16, 185, 129, 0.15)', color: '#10b981', padding: '0.5rem 1.5rem', fontSize: '0.78rem', textAlign: 'center', fontWeight: 500, flexShrink: 0 }}>
              Welcome back, <strong>{currentUser.name}</strong>! You are a Point of Contact for this document. Editing is unlocked.
            </div>
          )}

          {/* Main Document Workspace */}
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <RichTextEditor
              value={publicDoc.description || ''}
              itemId={publicDoc.id}
              featureName={publicDoc.feature || ''}
              onChange={handleUpdatePublicDoc}
              placeholder="Feature document is empty..."
              canEdit={Boolean(currentUser && isAuthorizedPoc)}
              fullPage={true}
              uniqueViewCount={publicDoc.uniqueViewCount || 0}
            />
          </div>
        </div>
      );
    }
  }

  if (feedbackId) {
    return <PublicFeedbackForm itemId={feedbackId} category={feedbackCategory} />;
  }

  if (isPublicCalendar) {
    if (isLoading) {
      return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--background)', fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Outfit', sans-serif", color: 'var(--text-primary)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
            <RefreshCw size={28} className="animate-spin" style={{ color: 'var(--primary)' }} />
            <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Loading Calendar...</span>
          </div>
        </div>
      );
    }
    return (
      <div className="app-container" style={{ display: 'block', height: '100vh', overflow: 'hidden', padding: '0', background: 'var(--background)' }}>
        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
          <header className="public-calendar-header" style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '0.75rem 1.5rem', background: 'var(--panel-bg)', borderBottom: '1px solid var(--border)',
            fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Outfit', sans-serif", height: '56px', boxSizing: 'border-box'
          }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
              <span style={{ display: 'inline-flex', padding: '4px', borderRadius: '6px', background: 'var(--primary-glow)', color: 'var(--primary)' }}>
                <CalendarDays size={18} />
              </span>
              {workspaceName} Roadmap
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <button
                onClick={handleOpenRaiseRequestModal}
                className="btn btn-primary"
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                  padding: '6px 12px', fontSize: '0.82rem', fontWeight: 600, borderRadius: '8px', cursor: 'pointer'
                }}
              >
                <PlusCircle size={15} />
                Raise Feature Request
              </button>

              {currentUser ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <div
                    title={currentUser.email}
                    style={{
                      width: '32px', height: '32px', borderRadius: '50%',
                      background: ({ 'Akash': '#7c3aed', 'Akash Sharma': '#7c3aed', 'Anushka': '#db2777', 'Nikhil': '#0284c7', 'Nikhil Jain': '#059669' } as Record<string, string>)[currentUser.name] || '#6b7280',
                      color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.85rem', fontWeight: 700, border: '2px solid var(--border)'
                    }}
                  >
                    {(() => { const p = currentUser.name?.trim().split(/\s+/) || []; return p.length >= 2 ? (p[0][0] + p[1][0]).toUpperCase() : (currentUser.name || 'U').slice(0, 2).toUpperCase(); })()}
                  </div>
                  <button
                    onClick={logoutUser}
                    style={{
                      background: 'none', border: 'none', color: 'var(--text-secondary)',
                      fontSize: '0.78rem', fontWeight: 500, cursor: 'pointer', padding: '4px 8px'
                    }}
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsPublicLoginModalOpen(true)}
                  className="btn btn-secondary"
                  style={{
                    padding: '6px 12px', fontSize: '0.82rem', fontWeight: 600, borderRadius: '8px', cursor: 'pointer'
                  }}
                >
                  Sign In
                </button>
              )}
            </div>
          </header>
          <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
            <CalendarView isPublic={true} />
          </div>
        </div>

        {isPublicLoginModalOpen && (
          <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)', backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999,
            fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Outfit', sans-serif",
            animation: 'fadeIn 0.25s ease'
          }}>
            <div style={{
              background: 'var(--panel-bg)', border: '1px solid var(--border)',
              borderRadius: '20px', padding: '2.25rem', width: '380px', maxWidth: '92vw',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
              position: 'relative',
              animation: 'slideUp 0.3s cubic-bezier(0.16,1,0.3,1)'
            }}>
              {/* Close button — hidden during loading/success states */}
              {!isGoogleSigningIn && !loginSuccessUser && (
                <button
                  onClick={() => { setIsPublicLoginModalOpen(false); setLoginError(null); }}
                  style={{
                    position: 'absolute', top: '14px', right: '14px', background: 'none',
                    border: 'none', color: 'var(--text-secondary)', cursor: 'pointer',
                    fontSize: '1.2rem', lineHeight: 1, padding: '4px', borderRadius: '6px'
                  }}
                >&times;</button>
              )}

              {/* ── SUCCESS STATE ── */}
              {loginSuccessUser ? (
                <div style={{ textAlign: 'center', padding: '0.5rem 0 0.25rem' }}>
                  {/* Animated success ring */}
                  <div style={{ position: 'relative', width: '80px', height: '80px', margin: '0 auto 1.25rem' }}>
                    <div style={{
                      position: 'absolute', inset: 0,
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #10b981, #059669)',
                      boxShadow: '0 0 0 0 rgba(16,185,129,0.4)',
                      animation: 'successPulse 1.4s ease-out infinite'
                    }} />
                    <div style={{
                      position: 'absolute', inset: '6px',
                      borderRadius: '50%',
                      background: 'var(--panel-bg)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                      <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
                        <path d="M5 13l4 4L19 7" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                          style={{ strokeDasharray: 30, strokeDashoffset: 0, animation: 'drawCheck 0.4s ease forwards' }} />
                      </svg>
                    </div>
                  </div>

                  <p style={{ margin: '0 0 0.25rem', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#10b981' }}>Signed In Successfully</p>
                  <h3 style={{ margin: '0 0 0.35rem', fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)' }}>Welcome, {loginSuccessUser.name.split(' ')[0]}! 👋</h3>
                  <p style={{ margin: '0 0 1.5rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{loginSuccessUser.email}</p>

                  {/* Progress bar */}
                  <div style={{
                    height: '4px', borderRadius: '4px',
                    background: 'var(--border)',
                    overflow: 'hidden',
                    margin: '0 0 0.75rem'
                  }}>
                    <div style={{
                      height: '100%',
                      background: 'linear-gradient(90deg, #10b981, #059669)',
                      borderRadius: '4px',
                      animation: 'progressFill 1.1s linear forwards'
                    }} />
                  </div>
                  <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 500 }}>You're all set! ✓</p>
                </div>
              ) : isGoogleSigningIn ? (
                /* ── LOADING STATE ── */
                <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
                  {/* Google-branded spinner */}
                  <div style={{ position: 'relative', width: '56px', height: '56px', margin: '0 auto 1.25rem' }}>
                    <div style={{
                      width: '56px', height: '56px',
                      border: '3px solid var(--border)',
                      borderTopColor: '#4285F4',
                      borderRightColor: '#EA4335',
                      borderBottomColor: '#FBBC05',
                      borderLeftColor: '#34A853',
                      borderRadius: '50%',
                      animation: 'spin 0.9s linear infinite'
                    }} />
                  </div>
                  <p style={{ margin: '0 0 4px', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>Signing you in…</p>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Verifying your Google account</p>
                </div>
              ) : (
                /* ── DEFAULT STATE ── */
                <>
                  <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                    {/* Google G logo */}
                    <div style={{
                      width: '52px', height: '52px', borderRadius: '50%',
                      background: 'var(--bg-secondary)', border: '1px solid var(--border)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      margin: '0 auto 1rem'
                    }}>
                      <svg width="26" height="26" viewBox="0 0 24 24">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                      </svg>
                    </div>
                    <h3 style={{ margin: '0 0 0.4rem 0', fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)' }}>Sign In Required</h3>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>Sign in with your Google account to raise a feature request or post comments.</p>
                  </div>

                  {loginError && (
                    <div style={{
                      padding: '10px 12px', backgroundColor: 'rgba(239,68,68,0.08)',
                      border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444',
                      borderRadius: '8px', fontSize: '0.8rem', fontWeight: 550, marginBottom: '1.25rem',
                      lineHeight: 1.35, display: 'flex', gap: '6px', alignItems: 'flex-start'
                    }}>
                      <span>⚠️</span><span>{loginError}</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <div id="google-signin-public-btn-container"></div>
                  </div>
                  <p style={{ marginTop: '1rem', fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center' }}>By signing in you agree to let us use your name and email for identification only.</p>
                </>
              )}
            </div>
          </div>
        )}

        {isRaiseRequestModalOpen && (
          <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.6)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999,
            fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Outfit', sans-serif"
          }}>
            <div style={{
              background: 'var(--panel-bg)', border: '1px solid var(--border)',
              borderRadius: '16px', padding: '2rem', width: '480px', maxWidth: '90%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 10px 10px -5px rgba(0, 0, 0, 0.2)',
              position: 'relative'
            }}>
              <button
                onClick={() => setIsRaiseRequestModalOpen(false)}
                style={{
                  position: 'absolute', top: '12px', right: '12px', background: 'none',
                  border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '1.25rem', lineHeight: 1
                }}
              >
                &times;
              </button>

              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Raise Feature Request
                </h3>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Suggest a new task or enhancement for the roadmap.
                </p>
              </div>

              {requestSuccess ? (
                <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                  <div style={{ color: '#10b981', marginBottom: '1rem' }}>
                    <CheckCircle size={48} style={{ margin: '0 auto' }} />
                  </div>
                  <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-primary)' }}>Request Submitted Successfully!</h4>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                    Your request has been logged under "Requested Features".
                  </p>
                  <button
                    onClick={() => setIsRaiseRequestModalOpen(false)}
                    className="btn btn-primary"
                    style={{ padding: '8px 16px', borderRadius: '8px' }}
                  >
                    Close
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitFeatureRequest} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {requestError && (
                    <div style={{
                      padding: '10px 12px', backgroundColor: 'rgba(239, 68, 68, 0.08)',
                      border: '1px solid rgba(239, 68, 68, 0.2)', color: '#ef4444',
                      borderRadius: '8px', fontSize: '0.8rem', fontWeight: 550, lineHeight: 1.35
                    }}>
                      {requestError}
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Request Type *
                    </label>
                    <select
                      className="config-select"
                      value={requestType}
                      onChange={(e) => setRequestType(e.target.value)}
                      required
                      style={{ width: '100%', height: '36px' }}
                    >
                      <option value="FEATURE">FEATURE REQUEST</option>
                      <option value="BUG">BUG</option>
                    </select>
                  </div>

                  {requestType === 'FEATURE' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        Category *
                      </label>
                      <select
                        className="config-select"
                        value={requestFeatureSubtype}
                        onChange={(e) => setRequestFeatureSubtype(e.target.value)}
                        required
                        style={{ width: '100%', height: '36px' }}
                      >
                        <option value="New Feature">New Feature</option>
                        <option value="Data Needed">Data Needed</option>
                        <option value="Term Report/ Transcript">Term Report/ Transcript</option>
                      </select>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Program *
                    </label>
                    <select
                      className="config-select"
                      value={requestProgram}
                      onChange={(e) => setRequestProgram(e.target.value)}
                      required
                      style={{ width: '100%', height: '36px' }}
                    >
                      <option value="">Select a Program...</option>
                      {programs.map(pg => (
                        <option key={pg.id} value={pg.name}>{pg.name}</option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Product Group *
                    </label>
                    <select
                      className="config-select"
                      value={requestProduct}
                      onChange={(e) => setRequestProduct(e.target.value)}
                      required
                      style={{ width: '100%', height: '36px' }}
                    >
                      <option value="">Select a Product Group...</option>
                      {productGroups.map(pg => (
                        <option key={pg.id} value={pg.name}>{pg.name}</option>
                      ))}
                    </select>
                  </div>


                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Task Name *
                    </label>
                    <input
                      type="text"
                      className="config-input"
                      placeholder="e.g. Implement Google Calendar Sync"
                      value={requestTaskName}
                      onChange={(e) => setRequestTaskName(e.target.value)}
                      required
                      style={{ height: '36px' }}
                    />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Description *
                    </label>
                    <textarea
                      className="config-input"
                      placeholder="Please provide details about this request..."
                      value={requestDescription}
                      onChange={(e) => setRequestDescription(e.target.value)}
                      required
                      style={{ minHeight: '100px', resize: 'vertical', padding: '8px 12px' }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => setIsRaiseRequestModalOpen(false)}
                      className="btn btn-secondary"
                      style={{ padding: '8px 16px', borderRadius: '8px', height: '36px' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingRequest}
                      className="btn btn-primary"
                      style={{ padding: '8px 16px', borderRadius: '8px', height: '36px', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                    >
                      {isSubmittingRequest ? (
                        <>
                          <RefreshCw size={14} className="animate-spin" />
                          Submitting...
                        </>
                      ) : 'Submit Request'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!currentUser) {
    if (!showLoginScreen) {
      return (
        <React.Suspense fallback={<div style={{ minHeight: '100vh', background: 'var(--background)' }} />}>
          <LandingPage onGetStarted={() => setShowLoginScreen(true)} />
        </React.Suspense>
      );
    }
    return <LoginView onBack={() => setShowLoginScreen(false)} />;
  }

  // Onboarding / Invite Lobby when user has 0 workspaces
  if (!isLoading && workspaces.length === 0) {
    const handleCreateFirstWs = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newWsName.trim() || creatingWs) return;
      setCreatingWs(true);
      setNewWsError(null);
      const res = await createWorkspace(newWsName.trim(), newWsLogo.trim());
      setCreatingWs(false);
      if (!res.success) {
        setNewWsError(res.error || 'Failed to create workspace');
      } else {
        setNewWsName('');
        setNewWsLogo('');
      }
    };

    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', background: 'var(--background)' }}>
        <div style={{ width: '100%', maxWidth: '520px', background: 'var(--panel-bg)', border: '1px solid var(--border)', borderRadius: '16px', padding: '2rem', boxShadow: '0 20px 40px rgba(0,0,0,0.12)', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>Welcome, {currentUser.name}</h2>
              <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>Create a new workspace or accept an invitation to get started.</p>
            </div>
            <button onClick={logoutUser} className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '6px 10px' }}>Sign out</button>
          </div>

          {pendingInvites.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', padding: '1rem', borderRadius: '12px', background: 'var(--background-alt)', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Pending Workspace Invites</div>
              {pendingInvites.map(inv => (
                <div key={inv.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', padding: '0.6rem 0.75rem', borderRadius: '8px', background: 'var(--panel-bg)', border: '1px solid var(--border)' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)' }}>{inv.workspaceName || 'Workspace'}</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Invited by {inv.invitedByName || 'Admin'} • Role: {inv.role}</div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button onClick={() => void acceptWorkspaceInvite(inv.id)} className="btn btn-primary" style={{ padding: '5px 12px', fontSize: '0.78rem' }}>Accept</button>
                    <button onClick={() => void declineWorkspaceInvite(inv.id)} className="btn btn-secondary" style={{ padding: '5px 10px', fontSize: '0.78rem' }}>Decline</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleCreateFirstWs} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>Create Your Workspace</span>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{ownedWorkspaceCount} / {maxOwnedWorkspaces} owned</span>
            </div>
            <input
              type="text"
              required
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              placeholder="Workspace Name (e.g. Acme Product Ops)"
              className="config-input"
              style={{ width: '100%' }}
            />
            <input
              type="url"
              value={newWsLogo}
              onChange={(e) => setNewWsLogo(e.target.value)}
              placeholder="Logo Image URL (optional)"
              className="config-input"
              style={{ width: '100%' }}
            />
            {newWsError && <div style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>{newWsError}</div>}
            <button type="submit" disabled={creatingWs || ownedWorkspaceCount >= maxOwnedWorkspaces} className="btn btn-primary" style={{ padding: '10px 16px', fontWeight: 700 }}>
              {creatingWs ? 'Creating Workspace...' : 'Create Workspace'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Helper styles matching user initials
  const getAssigneeColor = (name: string) => {
    const colors: Record<string, string> = {
      'Akash': '#7c3aed',
      'Akash Sharma': '#7c3aed',
      'Anushka': '#db2777',
      'Nikhil': '#0284c7',
      'Nikhil Jain': '#059669',
    };
    return colors[name] || '#6b7280';
  };

  const getInitials = (name: string) => {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  // Sidebar navigation groups (filtered by user's allowedTabs)
  const menuGroups = [
    {
      title: "Overview & Planning",
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
        { id: 'my-tasks', label: 'My Tasks', icon: <CheckSquare size={18} /> },
        { id: 'plan', label: 'Sprint Planning', icon: <Calendar size={18} /> },
        { id: 'calendar', label: 'Calendar View', icon: <CalendarDays size={18} /> },
        { id: 'analytics', label: 'Analytics', icon: <BarChart3 size={18} /> },
      ]
    },
    {
      title: "Product & Intake",
      items: [
        { id: 'product-wise', label: 'Product Breakdown', icon: <PieChart size={18} /> },
        { id: 'feature-requests', label: 'Requested Features', icon: <Lightbulb size={18} /> },
        { id: 'issues', label: 'Daily Needs', icon: <AlertTriangle size={18} /> },
        { id: 'challenges', label: 'Challenges Tracker', icon: <Flame size={18} /> },
        { id: 'campaigns', label: 'Campaign Builder', icon: <Megaphone size={18} /> },
        { id: 'repository', label: 'Repository', icon: <FolderOpen size={18} /> },
      ]
    },
    {
      title: "Meetings & People",
      items: [
        ...stakeholderTabs.map(t => ({
          id: t.id,
          label: t.label,
          icon: t.legacyKey === 'tarun'
            ? <Crown size={18} />
            : t.legacyKey === 'admin'
              ? <Briefcase size={18} />
              : t.legacyKey === 'student'
                ? <GraduationCap size={18} />
                : <Users size={18} />
        })),
        { id: 'projects', label: 'Student Projects', icon: <FolderGit size={18} /> },
        { id: 'team', label: 'Team', icon: <UserCheck size={18} /> },
        { id: 'contacts', label: 'Contacts Directory', icon: <Users size={18} /> },
      ]
    },
    {
      title: "System Settings",
      items: [
        { id: 'deleted', label: 'Deleted', icon: <Trash2 size={18} /> },
        { id: 'config', label: 'Configuration', icon: <Settings size={18} /> },
      ]
    }
  ]
    .map(group => ({
      ...group,
      items: group.items.filter(item => canUserAccessTab(currentUser, item.id))
    }))
    .filter(group => group.items.length > 0);

  // Render active component
  const renderActiveView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardOverview />;
      case 'my-tasks':
        return <MyTasksView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'calendar':
        return <CalendarView />;
      case 'product':
        return <ProductTable />;
      case 'plan':
        return <PlanTable />;
      case 'projects':
        return <StudentProjectsTable />;
      case 'tarun-meetings':
        return <TarunSirMeetingsTable />;
      case 'meetings':
        return <StudentMeetingsTable />;
      case 'admin':
        return <AdminCallsTable />;
      case 'contacts':
        return <ContactsDirectoryTable />;
      case 'product-wise':
        return <ProductWiseSheet />;
      case 'team':
        return <TeamView />;
      case 'repository':
        return <RepositoryView />;
      case 'issues':
        return <IssuesTable />;
      case 'feature-requests':
        return <FeatureRequestsTable />;
      case 'challenges':
        return <ChallengesTable />;
      case 'campaigns':
        return <CampaignBuilder />;
      case 'deleted':
        return <DeletedTasksView />;
      case 'config':
        return <ConfigSection />;
      default: {
        const customStakeholderTab = stakeholderTabs.find(t => t.id === activeTab && !t.legacyKey);
        if (customStakeholderTab) {
          return <StakeholderMeetingsTable tabId={customStakeholderTab.id} title={customStakeholderTab.label} />;
        }
        return <DashboardOverview />;
      }
    }
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''}`} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {/* Logo Section */}
        <div className="logo-section" style={{ display: 'flex', width: '100%', justifyContent: isCollapsed ? 'center' : 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem', padding: '0.25rem 0.25rem' }}>
          {isCollapsed ? (
            <div 
              onClick={() => setIsCollapsed(false)}
              className="collapsed-logo-container"
              title="Expand Sidebar"
            >
              {workspaceLogoUrl ? (
                <img src={workspaceLogoUrl} alt={workspaceName} className="collapsed-logo-icon" style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'contain' }} />
              ) : (
                <SailboatIcon size={28} className="collapsed-logo-icon" />
              )}
              <ChevronRight size={18} className="collapsed-logo-hover-icon" />
            </div>
          ) : (
            <>
              <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                <button
                  ref={wsMenuBtnRef}
                  type="button"
                  onClick={() => {
                    if (!isWsMenuOpen && wsMenuBtnRef.current) {
                      const rect = wsMenuBtnRef.current.getBoundingClientRect();
                      setWsMenuPos({ top: rect.bottom + 6, left: rect.left });
                    }
                    setIsWsMenuOpen(prev => !prev);
                  }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.55rem', width: '100%',
                    background: 'transparent', border: 'none', padding: '4px 6px', borderRadius: '8px',
                    cursor: 'pointer', textAlign: 'left'
                  }}
                  title="Switch or create workspace"
                >
                  {(activeWorkspace?.logoUrl || workspaceLogoUrl) ? (
                    <img src={activeWorkspace?.logoUrl || workspaceLogoUrl} alt={activeWorkspace?.name || workspaceName} style={{ width: 26, height: 26, borderRadius: 6, objectFit: 'contain', flexShrink: 0 }} />
                  ) : (
                    <ProductShipLogo size={26} />
                  )}
                  <span style={{
                    fontSize: '0.86rem',
                    fontWeight: 800,
                    color: 'var(--text-primary)',
                    fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Outfit', sans-serif",
                    letterSpacing: '-0.01em',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    flex: 1
                  }}>
                    {activeWorkspace?.name || workspaceName}
                  </span>
                  <ChevronRight size={14} style={{ color: 'var(--text-muted)', transform: isWsMenuOpen ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s', flexShrink: 0 }} />
                </button>

                {isWsMenuOpen && createPortal(
                  <div
                    ref={wsMenuRef}
                    style={{
                      position: 'fixed', top: `${wsMenuPos.top}px`, left: `${wsMenuPos.left}px`, width: '270px',
                      background: 'var(--panel-bg)', border: '1px solid var(--border)', borderRadius: '12px',
                      boxShadow: '0 16px 36px rgba(0,0,0,0.22)', zIndex: 9998, padding: '8px',
                      display: 'flex', flexDirection: 'column', gap: '4px'
                    }}
                  >
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', padding: '4px 8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Your Workspaces ({workspaces.length})
                    </div>
                    {workspaces.map(ws => {
                      const isActiveWs = ws.id === activeWorkspace?.id;
                      return (
                        <button
                          key={ws.id}
                          type="button"
                          onClick={() => {
                            setIsWsMenuOpen(false);
                            if (!isActiveWs) void switchWorkspace(ws.id);
                          }}
                          style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
                            padding: '7px 8px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                            background: isActiveWs ? 'var(--primary-glow)' : 'transparent',
                            color: 'var(--text-primary)', textAlign: 'left'
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '0.82rem', fontWeight: isActiveWs ? 700 : 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ws.name}</div>
                            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>{ws.role}</div>
                          </div>
                          {isActiveWs && <span style={{ fontSize: '0.72rem', color: 'var(--primary)', fontWeight: 700 }}>Active</span>}
                        </button>
                      );
                    })}

                    {pendingInvites.length > 0 && (
                      <div style={{ borderTop: '1px solid var(--border)', marginTop: '4px', paddingTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--primary)', padding: '2px 8px' }}>Pending Invites</div>
                        {pendingInvites.map(inv => (
                          <div key={inv.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '5px 8px', borderRadius: '6px', background: 'var(--background-alt)' }}>
                            <span style={{ fontSize: '0.76rem', fontWeight: 600 }}>{inv.workspaceName || 'Workspace'}</span>
                            <button
                              type="button"
                              onClick={() => { setIsWsMenuOpen(false); void acceptWorkspaceInvite(inv.id); }}
                              className="btn btn-primary"
                              style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                            >
                              Join
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ borderTop: '1px solid var(--border)', marginTop: '4px', paddingTop: '6px' }}>
                      <button
                        type="button"
                        disabled={ownedWorkspaceCount >= maxOwnedWorkspaces}
                        onClick={() => { setIsWsMenuOpen(false); setNewWsError(null); setIsCreateWsOpen(true); }}
                        style={{
                          width: '100%', padding: '7px 8px', borderRadius: '8px', border: '1px dashed var(--border)',
                          background: 'transparent', color: ownedWorkspaceCount >= maxOwnedWorkspaces ? 'var(--text-muted)' : 'var(--primary)',
                          fontWeight: 700, fontSize: '0.78rem', cursor: ownedWorkspaceCount >= maxOwnedWorkspaces ? 'not-allowed' : 'pointer',
                          textAlign: 'center'
                        }}
                      >
                        {ownedWorkspaceCount >= maxOwnedWorkspaces
                          ? `Workspace Limit Reached (${ownedWorkspaceCount}/${maxOwnedWorkspaces})`
                          : `+ Create Workspace (${ownedWorkspaceCount}/${maxOwnedWorkspaces})`}
                      </button>
                    </div>
                  </div>,
                  document.body
                )}

                {isCreateWsOpen && createPortal(
                  <div
                    onClick={() => setIsCreateWsOpen(false)}
                    style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}
                  >
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{ width: '420px', maxWidth: '92vw', background: 'var(--panel-bg)', border: '1px solid var(--border)', borderRadius: '14px', padding: '1.5rem', boxShadow: '0 20px 50px rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column', gap: '1rem' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Create New Workspace</h3>
                        <button type="button" onClick={() => setIsCreateWsOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}><X size={18} /></button>
                      </div>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!newWsName.trim() || creatingWs) return;
                          setCreatingWs(true);
                          setNewWsError(null);
                          const res = await createWorkspace(newWsName.trim(), newWsLogo.trim());
                          setCreatingWs(false);
                          if (!res.success) {
                            setNewWsError(res.error || 'Failed to create workspace');
                          } else {
                            setNewWsName('');
                            setNewWsLogo('');
                            setIsCreateWsOpen(false);
                          }
                        }}
                        style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}
                      >
                        <input
                          type="text"
                          required
                          autoFocus
                          value={newWsName}
                          onChange={(e) => setNewWsName(e.target.value)}
                          placeholder="Workspace Name (e.g. Growth Team)"
                          className="config-input"
                          style={{ width: '100%' }}
                        />
                        <input
                          type="url"
                          value={newWsLogo}
                          onChange={(e) => setNewWsLogo(e.target.value)}
                          placeholder="Logo Image URL (optional)"
                          className="config-input"
                          style={{ width: '100%' }}
                        />
                        {newWsError && <div style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>{newWsError}</div>}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                          <button type="button" onClick={() => setIsCreateWsOpen(false)} className="btn btn-secondary">Cancel</button>
                          <button type="submit" disabled={creatingWs} className="btn btn-primary">{creatingWs ? 'Creating...' : 'Create Workspace'}</button>
                        </div>
                      </form>
                    </div>
                  </div>,
                  document.body
                )}
              </div>
              <button
                onClick={() => setIsCollapsed(true)}
                className="sidebar-collapse-btn"
                title="Collapse Sidebar"
              >
                <ChevronLeft size={16} />
              </button>
            </>
          )}
        </div>

        {/* Grouped Sidebar Navigation */}
        <nav className="menu-section" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', flex: 1, overflowY: 'auto', overflowX: 'hidden', scrollbarWidth: 'none' }}>
          {menuGroups.map((group, groupIdx) => (
            <div key={group.title} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <div
                style={{
                  height: '22px',
                  display: 'flex',
                  alignItems: 'center',
                  flexShrink: 0
                }}
              >
                {isCollapsed ? (
                  groupIdx > 0 ? (
                    <div style={{ width: '100%', borderTop: '1px solid var(--border-light)', margin: '0 0.35rem' }} />
                  ) : null
                ) : (
                  <div className="sidebar-group-label">{group.title}</div>
                )}
              </div>
              {group.items.map(item => {
                const unreleasedCount = (unreleasedMeetingCounts as any)?.[item.id] || 0;
                const showsUnreleasedCount = ['tarun-meetings', 'meetings', 'admin', 'issues', 'feature-requests', 'calendar', 'challenges', 'campaigns'].includes(item.id);
                const countSubText = item.id === 'calendar'
                  ? `${unreleasedCount} overdue task${unreleasedCount === 1 ? '' : 's'}`
                  : item.id === 'challenges'
                    ? `${unreleasedCount} open challenge${unreleasedCount === 1 ? '' : 's'}`
                    : item.id === 'campaigns'
                      ? `${unreleasedCount} active campaign${unreleasedCount === 1 ? '' : 's'}`
                      : `${unreleasedCount} unreleased task${unreleasedCount === 1 ? '' : 's'}`;
                const unreleasedBadgeColor = item.id === 'tarun-meetings' || item.id === 'calendar'
                  ? '#ef4444'
                  : item.id === 'meetings' || item.id === 'campaigns'
                    ? '#8b5cf6'
                    : item.id === 'admin'
                      ? '#3b82f6'
                      : item.id === 'issues' || item.id === 'challenges'
                        ? '#f59e0b'
                        : '#ec4899';
                const unreleasedBadgeBackground = item.id === 'tarun-meetings' || item.id === 'calendar'
                  ? 'rgba(239, 68, 68, 0.12)'
                  : item.id === 'meetings' || item.id === 'campaigns'
                    ? 'rgba(139, 92, 246, 0.12)'
                    : item.id === 'admin'
                      ? 'rgba(59, 130, 246, 0.12)'
                      : item.id === 'issues' || item.id === 'challenges'
                        ? 'rgba(245, 158, 11, 0.12)'
                        : 'rgba(236, 72, 153, 0.12)';
                const unreleasedBadgeBorder = item.id === 'tarun-meetings' || item.id === 'calendar'
                  ? '1px solid rgba(239, 68, 68, 0.25)'
                  : item.id === 'meetings' || item.id === 'campaigns'
                    ? '1px solid rgba(139, 92, 246, 0.25)'
                    : item.id === 'admin'
                      ? '1px solid rgba(59, 130, 246, 0.25)'
                      : item.id === 'issues' || item.id === 'challenges'
                        ? '1px solid rgba(245, 158, 11, 0.25)'
                        : '1px solid rgba(236, 72, 153, 0.25)';

                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setHoveredNavTip(null);
                      setActiveTab(item.id);
                    }}
                    onMouseEnter={(e) => {
                      if (!isCollapsed) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHoveredNavTip({
                        label: item.label,
                        sub: showsUnreleasedCount && unreleasedCount > 0
                          ? countSubText
                          : item.id === 'feature-requests' && unreadCommentsCount > 0
                            ? `${unreadCommentsCount} unread`
                            : undefined,
                        top: rect.top + rect.height / 2,
                        left: rect.right + 10
                      });
                    }}
                    onMouseLeave={() => setHoveredNavTip(null)}
                    className={`menu-item ${activeTab === item.id ? 'active' : ''}`}
                    style={{
                      position: 'relative',
                      width: '100%',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: isCollapsed ? 'center' : 'flex-start',
                      gap: isCollapsed ? '0' : '0.6rem',
                      height: '34px',
                      padding: isCollapsed ? '0' : '0 0.65rem',
                      borderRadius: '8px',
                      fontSize: '0.79rem',
                      flexShrink: 0
                    }}
                    title={
                      showsUnreleasedCount && unreleasedCount > 0
                        ? `${item.label} (${countSubText})`
                        : item.label
                    }
                  >
                    {item.icon}
                    {!isCollapsed && <span className="menu-item-text">{item.label}</span>}
                    {item.id === 'feature-requests' && unreadCommentsCount > 0 && (
                      <span style={isCollapsed ? {
                        position: 'absolute',
                        top: '2px',
                        left: unreleasedCount > 0 ? '2px' : undefined,
                        right: unreleasedCount > 0 ? undefined : '2px',
                        backgroundColor: 'var(--danger, #ef4444)',
                        color: 'white',
                        fontSize: '0.55rem',
                        fontWeight: 900,
                        borderRadius: '50%',
                        width: '12px',
                        height: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      } : {
                        marginLeft: 'auto',
                        backgroundColor: 'var(--danger, #ef4444)',
                        color: 'white',
                        fontSize: '0.65rem',
                        fontWeight: 800,
                        borderRadius: '10px',
                        padding: '1px 6px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        minWidth: '14px',
                        height: '14px'
                      }}>
                        {unreadCommentsCount}
                      </span>
                    )}
                    {showsUnreleasedCount && unreleasedCount > 0 && (
                      <span
                        title={countSubText}
                        style={isCollapsed ? {
                          position: 'absolute',
                          top: '2px',
                          right: '2px',
                          backgroundColor: activeTab === item.id ? '#ffffff' : unreleasedBadgeColor,
                          color: activeTab === item.id ? unreleasedBadgeColor : '#ffffff',
                          fontSize: '0.55rem',
                          fontWeight: 900,
                          borderRadius: '50%',
                          width: '13px',
                          height: '13px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                        } : {
                          marginLeft: item.id === 'feature-requests' && unreadCommentsCount > 0 ? '0.3rem' : 'auto',
                          backgroundColor: activeTab === item.id ? 'rgba(255, 255, 255, 0.22)' : unreleasedBadgeBackground,
                          color: activeTab === item.id ? '#ffffff' : unreleasedBadgeColor,
                          border: activeTab === item.id ? '1px solid rgba(255, 255, 255, 0.35)' : unreleasedBadgeBorder,
                          fontSize: '0.65rem',
                          fontWeight: 800,
                          borderRadius: '10px',
                          padding: '1px 6px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          minWidth: '16px',
                          height: '15px'
                        }}>
                        {unreleasedCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {isCollapsed && hoveredNavTip && (
          <div
            style={{
              position: 'fixed',
              top: hoveredNavTip.top,
              left: hoveredNavTip.left,
              transform: 'translateY(-50%)',
              zIndex: 9999,
              pointerEvents: 'none',
              backgroundColor: 'var(--text-primary, #0f172a)',
              color: 'var(--panel-bg, #ffffff)',
              padding: '5px 10px',
              borderRadius: '7px',
              fontSize: '0.75rem',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              boxShadow: '0 6px 18px rgba(15, 23, 42, 0.22)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span>{hoveredNavTip.label}</span>
            {hoveredNavTip.sub && (
              <span style={{ opacity: 0.78, fontSize: '0.68rem', fontWeight: 500 }}>
                · {hoveredNavTip.sub}
              </span>
            )}
          </div>
        )}

        {/* Sidebar Footer */}
        <div style={{
          marginTop: 'auto',
          padding: '0.75rem 0.25rem 0.25rem 0.25rem',
          borderTop: '1px solid var(--border-light)',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem'
        }}>
          {/* Sync buttons — two actions: ClickUp status + full data refresh (hidden from UI) */}
          <div style={{
            display: 'none',
            flexDirection: isCollapsed ? 'column' : 'column',
            gap: '0.4rem'
          }}>
            <button
              onClick={handleRefreshAllData}
              disabled={isRefreshingData || isRefreshingClickup}
              style={{
                width: '100%',
                border: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: isCollapsed ? 'center' : 'flex-start',
                gap: isCollapsed ? '0' : '0.65rem',
                height: '34px',
                padding: '0.4rem 0.65rem',
                borderRadius: '8px',
                fontSize: '0.75rem',
                backgroundColor: isRefreshingData ? 'rgba(16,185,129,0.12)' : 'rgba(16,185,129,0.07)',
                color: '#059669',
                cursor: isRefreshingData ? 'not-allowed' : 'pointer',
                fontWeight: 700,
                transition: 'all 0.2s',
                opacity: isRefreshingData ? 0.8 : 1
              }}
              onMouseEnter={e => {
                if (!isRefreshingData) e.currentTarget.style.backgroundColor = 'rgba(16,185,129,0.15)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.backgroundColor = isRefreshingData ? 'rgba(16,185,129,0.12)' : 'rgba(16,185,129,0.07)';
              }}
              title="Pull latest data from database for all users"
            >
              <RefreshCw size={15} className={isRefreshingData ? 'animate-spin' : ''} />
              {!isCollapsed && (
                <span>{isRefreshingData ? 'Refreshing...' : 'Refresh Data'}</span>
              )}
            </button>

            {clickupApiKey && (
              <button
                onClick={handleRefreshAllClickup}
                disabled={isRefreshingClickup || isRefreshingData}
                style={{
                  width: '100%',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: isCollapsed ? 'center' : 'flex-start',
                  gap: isCollapsed ? '0' : '0.65rem',
                  height: '34px',
                  padding: '0.4rem 0.65rem',
                  borderRadius: '8px',
                  fontSize: '0.75rem',
                  backgroundColor: isRefreshingClickup ? 'rgba(59,130,246,0.12)' : 'rgba(59,130,246,0.07)',
                  color: 'var(--primary)',
                  cursor: isRefreshingClickup ? 'not-allowed' : 'pointer',
                  fontWeight: 700,
                  transition: 'all 0.2s',
                  opacity: isRefreshingClickup ? 0.8 : 1
                }}
                onMouseEnter={e => {
                  if (!isRefreshingClickup) e.currentTarget.style.backgroundColor = 'rgba(59,130,246,0.15)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.backgroundColor = isRefreshingClickup ? 'rgba(59,130,246,0.12)' : 'rgba(59,130,246,0.07)';
                }}
                title="Sync ClickUp task statuses"
              >
                <RefreshCw size={15} className={isRefreshingClickup ? 'animate-spin' : ''} />
                {!isCollapsed && (
                  <span>{isRefreshingClickup ? 'Syncing ClickUp...' : 'Sync ClickUp'}</span>
                )}
              </button>
            )}
          </div>

          {!isCollapsed ? (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              padding: '0.25rem'
            }}>
              {/* User info left */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', overflow: 'hidden' }}>
                <div style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '50%',
                  background: getAssigneeColor(currentUser.name),
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  border: '1.5px solid var(--border-light)',
                  boxShadow: 'var(--shadow-sm)',
                  flexShrink: 0
                }}>
                  {getInitials(currentUser.name)}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  <span style={{
                    fontSize: '0.775rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    textTransform: 'capitalize',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}>
                    {currentUser.name}
                  </span>

                  {/* Database Sync Status Badge */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '1px', fontSize: '0.625rem', fontWeight: 600 }}>
                    <span
                      className={syncStatus === 'syncing' ? 'animate-sync-pulse' : ''}
                      style={{
                        width: '5px',
                        height: '5px',
                        borderRadius: '50%',
                        background: syncStatus === 'synced' ? '#10b981' : syncStatus === 'syncing' ? '#fbbf24' : '#ef4444',
                        display: 'inline-block',
                        color: syncStatus === 'syncing' ? '#fbbf24' : 'inherit'
                      }}
                    />
                    <span style={{ color: syncStatus === 'synced' ? 'var(--text-muted)' : syncStatus === 'syncing' ? '#fbbf24' : '#ef4444' }}>
                      {syncStatus === 'synced' ? 'Online' : syncStatus === 'syncing' ? 'Syncing...' : 'Offline'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Notifications, Sound FX & Logout buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setIsNotifDrawerOpen(prev => !prev);
                    void refreshNotifications();
                  }}
                  style={{
                    position: 'relative',
                    background: isNotifDrawerOpen ? 'rgba(123, 97, 255, 0.12)' : 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: isNotifDrawerOpen || unreadNotificationCount > 0 ? 'var(--primary)' : 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '6px',
                    borderRadius: '6px',
                    transition: 'all 0.2s'
                  }}
                  title={unreadNotificationCount > 0 ? `Notifications (${unreadNotificationCount} unread)` : 'Notifications'}
                >
                  <Bell size={16} />
                  {unreadNotificationCount > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: '2px',
                        right: '2px',
                        minWidth: '14px',
                        height: '14px',
                        padding: '0 3px',
                        borderRadius: '999px',
                        backgroundColor: '#ef4444',
                        color: '#ffffff',
                        fontSize: '0.58rem',
                        fontWeight: 800,
                        lineHeight: '14px',
                        textAlign: 'center',
                        border: '1.5px solid var(--panel-bg)'
                      }}
                    >
                      {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={handleToggleAudio}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: isMuted ? 'var(--text-muted)' : 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '6px',
                    borderRadius: '6px',
                    transition: 'all 0.2s'
                  }}
                  title={isMuted ? "Unmute Sound FX" : "Mute Sound FX"}
                >
                  {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
                <button
                  onClick={logoutUser}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '6px',
                    borderRadius: '6px',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
                    e.currentTarget.style.color = 'var(--danger)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                    e.currentTarget.style.color = 'var(--text-muted)';
                  }}
                  title="Log Out"
                >
                  <LogOut size={16} />
                </button>
              </div>
            </div>
          ) : (
            /* Collapsed view footer */
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', width: '100%' }}>
              <button
                type="button"
                onClick={() => {
                  setIsNotifDrawerOpen(prev => !prev);
                  void refreshNotifications();
                }}
                style={{
                  position: 'relative',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: isNotifDrawerOpen || unreadNotificationCount > 0 ? 'var(--primary)' : 'var(--text-secondary)',
                  padding: '6px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  background: isNotifDrawerOpen ? 'rgba(123, 97, 255, 0.12)' : 'transparent',
                  transition: 'all 0.2s',
                  width: '32px',
                  height: '32px'
                }}
                title={unreadNotificationCount > 0 ? `Notifications (${unreadNotificationCount} unread)` : 'Notifications'}
              >
                <Bell size={17} />
                {unreadNotificationCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '1px',
                      right: '1px',
                      minWidth: '15px',
                      height: '15px',
                      padding: '0 3px',
                      borderRadius: '999px',
                      backgroundColor: '#ef4444',
                      color: '#ffffff',
                      fontSize: '0.58rem',
                      fontWeight: 800,
                      lineHeight: '15px',
                      textAlign: 'center',
                      border: '1.5px solid var(--panel-bg)'
                    }}
                  >
                    {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                  </span>
                )}
              </button>
              <div style={{ position: 'relative' }}>
                <div style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '50%',
                  background: getAssigneeColor(currentUser.name),
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  border: '1.5px solid var(--border-light)',
                  boxShadow: 'var(--shadow-sm)'
                }} title={`Logged in as ${currentUser.name} (${syncStatus === 'synced' ? 'Online' : syncStatus === 'syncing' ? 'Syncing...' : 'Offline'})`}>
                  {getInitials(currentUser.name)}
                </div>
                <span
                  className={syncStatus === 'syncing' ? 'animate-sync-pulse' : ''}
                  style={{
                    position: 'absolute',
                    bottom: '0',
                    right: '0',
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    backgroundColor: syncStatus === 'synced' ? '#10b981' : syncStatus === 'syncing' ? '#fbbf24' : '#ef4444',
                    border: '1.5px solid var(--panel-bg)',
                    boxShadow: 'var(--shadow-sm)',
                    color: syncStatus === 'syncing' ? '#fbbf24' : 'inherit'
                  }}
                />
              </div>
              <button
                onClick={logoutUser}
                style={{
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--danger)',
                  padding: '6px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  background: 'transparent',
                  transition: 'all 0.2s',
                  width: '30px',
                  height: '30px'
                }}
                title="Log Out"
                onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)'; }}
                onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
              >
                <LogOut size={16} />
              </button>
            </div>
          )}
        </div>
      </aside>

      {isNotifDrawerOpen && createPortal(
        <div
          onClick={() => setIsNotifDrawerOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.4)',
            zIndex: 1200,
            display: 'flex',
            justifyContent: 'flex-end'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(420px, 94vw)',
              height: '100vh',
              backgroundColor: 'var(--panel-bg)',
              borderLeft: '1px solid var(--border)',
              boxShadow: '-12px 0 36px rgba(0, 0, 0, 0.18)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            <div style={{
              padding: '0.9rem 1.15rem',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Bell size={17} style={{ color: 'var(--primary)' }} />
                <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Notifications
                </span>
                {unreadNotificationCount > 0 && (
                  <span style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    padding: '1px 7px',
                    borderRadius: '999px',
                    backgroundColor: 'rgba(123, 97, 255, 0.12)',
                    color: 'var(--primary)'
                  }}>
                    {unreadNotificationCount} unread
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {unreadNotificationCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void markNotificationsRead({ all: true })}
                    style={{
                      background: 'none',
                      border: '1px solid var(--border)',
                      borderRadius: '6px',
                      padding: '4px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      color: 'var(--text-secondary)',
                      cursor: 'pointer'
                    }}
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void refreshNotifications()}
                  title="Refresh notifications"
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '4px',
                    cursor: 'pointer',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <RefreshCw size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsNotifDrawerOpen(false)}
                  title="Close"
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '4px',
                    cursor: 'pointer',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div style={{
              padding: '0.55rem 1.15rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              {(['all', 'unread'] as const).map(tab => {
                const active = notifFilter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setNotifFilter(tab)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '999px',
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: active ? '1px solid var(--primary)' : '1px solid var(--border)',
                      backgroundColor: active ? 'rgba(123, 97, 255, 0.1)' : 'transparent',
                      color: active ? 'var(--primary)' : 'var(--text-secondary)'
                    }}
                  >
                    {tab === 'all' ? `All (${notifications.length})` : `Unread (${unreadNotificationCount})`}
                  </button>
                );
              })}
            </div>

            <div style={{ flex: 1, overflowY: 'auto' }}>
              {(() => {
                const list = notifFilter === 'unread' ? notifications.filter(n => !n.isRead) : notifications;
                if (list.length === 0) {
                  return (
                    <div style={{ padding: '3rem 1.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                      {notifFilter === 'unread' ? 'You are all caught up!' : 'No notifications yet.'}
                    </div>
                  );
                }
                const formatRelative = (iso: string) => {
                  const diffMs = Date.now() - new Date(iso).getTime();
                  if (Number.isNaN(diffMs) || diffMs < 60000) return 'Just now';
                  const mins = Math.floor(diffMs / 60000);
                  if (mins < 60) return `${mins}m ago`;
                  const hrs = Math.floor(mins / 60);
                  if (hrs < 24) return `${hrs}h ago`;
                  const days = Math.floor(hrs / 24);
                  return `${days}d ago`;
                };
                return list.map(n => {
                  const icon = n.type === 'comment_added'
                    ? <MessageSquare size={15} style={{ color: '#6366f1' }} />
                    : n.type === 'clickup_status_changed'
                      ? <RefreshCw size={15} style={{ color: '#10b981' }} />
                      : <UserPlus size={15} style={{ color: '#0ea5e9' }} />;
                  return (
                    <div
                      key={n.id}
                      onClick={() => {
                        if (!n.isRead) void markNotificationsRead({ id: n.id });
                        setIsNotifDrawerOpen(false);
                        if (n.itemType === 'projects') {
                          setPreviewProductId(null);
                          setActiveTab('projects');
                        } else if (n.itemType === 'studentMeetings') {
                          setPreviewProductId(null);
                          setActiveTab('meetings');
                        } else if (n.itemType === 'plans') {
                          setPreviewProductId(null);
                          setActiveTab('plan');
                        } else if (n.itemId) {
                          setPreviewProductId(n.itemId);
                        }
                      }}
                      style={{
                        padding: '0.85rem 1.15rem',
                        borderBottom: '1px solid var(--border-light)',
                        backgroundColor: n.isRead ? 'transparent' : 'rgba(123, 97, 255, 0.04)',
                        cursor: 'pointer',
                        display: 'flex',
                        gap: '0.75rem',
                        alignItems: 'flex-start',
                        transition: 'background-color 0.15s'
                      }}
                      onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--background-alt)'; }}
                      onMouseLeave={e => { e.currentTarget.style.backgroundColor = n.isRead ? 'transparent' : 'rgba(123, 97, 255, 0.04)'; }}
                    >
                      <div style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '8px',
                        backgroundColor: 'var(--background-alt)',
                        border: '1px solid var(--border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '2px'
                      }}>
                        {icon}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                          <span style={{
                            fontSize: '0.8rem',
                            fontWeight: n.isRead ? 600 : 700,
                            color: 'var(--text-primary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}>
                            {n.title}
                          </span>
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                            {formatRelative(n.createdAt)}
                          </span>
                        </div>
                        {n.preview && (
                          <div style={{
                            fontSize: '0.75rem',
                            color: 'var(--text-secondary)',
                            marginTop: '3px',
                            lineHeight: 1.4,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical'
                          }}>
                            {n.preview}
                          </div>
                        )}
                      </div>
                      {!n.isRead && (
                        <span style={{
                          width: '7px',
                          height: '7px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--primary)',
                          flexShrink: 0,
                          marginTop: '7px'
                        }} />
                      )}
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Main Viewport */}
      <main className="viewport">
        {/* Content Area */}
        <div key={activeTab} className="content-area animate-fade-in">
          {(() => {
            const isTabDatasetLoading = () => {
              if (isLoading || isRefreshingData) return true;
              if (syncStatus === 'syncing') {
                switch (activeTab) {
                  case 'product': return !loadedTabs.includes('products');
                  case 'plan': return !loadedTabs.includes('plans');
                  case 'projects': return !loadedTabs.includes('projects');
                  case 'meetings': return !loadedTabs.includes('studentMeetings');
                  case 'admin': return !loadedTabs.includes('adminCalls');
                  case 'tarun-meetings': return !loadedTabs.includes('tarunSirMeetings');
                  case 'content': return !loadedTabs.includes('contentItems');
                  case 'product-wise': return false;
                  case 'issues': return !loadedTabs.includes('dailyIssues');
                  case 'feature-requests': return !loadedTabs.includes('dailyIssues');
                  case 'challenges': return !loadedTabs.includes('challenges');
                  case 'adoption': return !loadedTabs.includes('featureAdoptions');
                  case 'campaigns': return !loadedTabs.includes('campaigns');
                  case 'repository': return !loadedTabs.includes('repoDocs');
                  default: return false;
                }
              }
              return false;
            };
            const isDatasetLoading = isTabDatasetLoading();
            return (
              <>
                {isDatasetLoading && !previewProductId ? (
                  <TableSkeleton />
                ) : (
                  <div style={{ display: previewProductId ? 'none' : 'flex', flexDirection: 'column', height: '100%', width: '100%', minWidth: 0, maxWidth: '100%', flex: 1 }}>
                    <React.Suspense fallback={<TableSkeleton />}>
                      {renderActiveView()}
                    </React.Suspense>
                  </div>
                )}
              </>
            );
          })()}
          {previewProductId && (() => {
            const foundContent = contentItems.find(i => i.id === previewProductId);
            if (foundContent) {
              const mappedItem: ProductItem = {
                id: foundContent.id,
                feature: foundContent.module || '',
                description: foundContent.subject || '',
                tarunSirApproval: false,
                raisedByTarunSir: !!foundContent.raisedByTarunSir,
                priority: (foundContent.priority as any) || '',
                poc: foundContent.poc || '',
                status: (foundContent.status as any) || '',
                clickupStatus: foundContent.clickupStatus || '',
                taskLink: foundContent.draftLink || '',
                blocker: foundContent.blocker || '',
                blockers: foundContent.blockers || [],
                deadline: foundContent.deadline || '',
                notes: `Type: ${foundContent.type || ''}`,
                product: foundContent.product || '',
                module: foundContent.module || '',
                type: foundContent.type || '',
                uiux: foundContent.uiux || '',
                review: foundContent.review || '',
                finalRelease: foundContent.finalRelease || '',
                productDeadline: foundContent.productDeadline || '',
                productDeadlineCompleted: !!foundContent.productDeadlineCompleted,
                uiuxCompleted: !!foundContent.uiuxCompleted,
                reviewCompleted: !!foundContent.reviewCompleted,
                deadlineCompleted: !!foundContent.deadlineCompleted,
                finalReleaseCompleted: !!foundContent.finalReleaseCompleted,
                finalReleaseCancelled: !!foundContent.finalReleaseCancelled,
                productDeadlinePoc: foundContent.productDeadlinePoc || '',
                uiuxPoc: foundContent.uiuxPoc || '',
                reviewPoc: foundContent.reviewPoc || '',
                deadlinePoc: foundContent.deadlinePoc || '',
                finalReleasePoc: foundContent.finalReleasePoc || '',
                committedDate: foundContent.committedDate || '',
                createdAt: foundContent.createdAt || '',
                clickupSubtasksCount: foundContent.clickupSubtasksCount,
                clickupAssignee: foundContent.clickupAssignee || '',
                conductDemo: !!foundContent.conductDemo,
                demoCohorts: foundContent.demoCohorts || '',
              };

              const handleUpdateContent = (id: string, updated: Partial<ProductItem>) => {
                const updatedContent: Partial<ContentItem> = {};
                if (updated.feature !== undefined) updatedContent.module = updated.feature;
                if (updated.description !== undefined) updatedContent.subject = updated.description;
                if (updated.raisedByTarunSir !== undefined) updatedContent.raisedByTarunSir = updated.raisedByTarunSir;
                if (updated.priority !== undefined) updatedContent.priority = updated.priority as ContentItem['priority'];
                if (updated.poc !== undefined) updatedContent.poc = updated.poc;
                if (updated.status !== undefined) updatedContent.status = updated.status;
                if (updated.clickupStatus !== undefined) updatedContent.clickupStatus = updated.clickupStatus;
                if (updated.taskLink !== undefined) updatedContent.draftLink = updated.taskLink;
                if (updated.blocker !== undefined) updatedContent.blocker = updated.blocker;
                if (updated.blockers !== undefined) updatedContent.blockers = updated.blockers;
                if (updated.deadline !== undefined) updatedContent.deadline = updated.deadline;
                if (updated.product !== undefined) updatedContent.product = updated.product;
                if (updated.module !== undefined) updatedContent.module = updated.module;
                if (updated.type !== undefined) updatedContent.type = updated.type as ContentItem['type'];
                if (updated.uiux !== undefined) updatedContent.uiux = updated.uiux;
                if (updated.review !== undefined) updatedContent.review = updated.review;
                if (updated.finalRelease !== undefined) updatedContent.finalRelease = updated.finalRelease;
                if (updated.productDeadline !== undefined) updatedContent.productDeadline = updated.productDeadline;
                if (updated.productDeadlineCompleted !== undefined) updatedContent.productDeadlineCompleted = updated.productDeadlineCompleted;
                if (updated.uiuxCompleted !== undefined) updatedContent.uiuxCompleted = updated.uiuxCompleted;
                if (updated.reviewCompleted !== undefined) updatedContent.reviewCompleted = updated.reviewCompleted;
                if (updated.deadlineCompleted !== undefined) updatedContent.deadlineCompleted = updated.deadlineCompleted;
                if (updated.finalReleaseCompleted !== undefined) updatedContent.finalReleaseCompleted = updated.finalReleaseCompleted;
                if (updated.finalReleaseCancelled !== undefined) updatedContent.finalReleaseCancelled = updated.finalReleaseCancelled;
                if (updated.productDeadlinePoc !== undefined) updatedContent.productDeadlinePoc = updated.productDeadlinePoc;
                if (updated.uiuxPoc !== undefined) updatedContent.uiuxPoc = updated.uiuxPoc;
                if (updated.reviewPoc !== undefined) updatedContent.reviewPoc = updated.reviewPoc;
                if (updated.deadlinePoc !== undefined) updatedContent.deadlinePoc = updated.deadlinePoc;
                if (updated.finalReleasePoc !== undefined) updatedContent.finalReleasePoc = updated.finalReleasePoc;
                if (updated.committedDate !== undefined) updatedContent.committedDate = updated.committedDate;
                if (updated.createdAt !== undefined) updatedContent.createdAt = updated.createdAt;
                if (updated.clickupSubtasksCount !== undefined) updatedContent.clickupSubtasksCount = updated.clickupSubtasksCount;
                if (updated.clickupAssignee !== undefined) updatedContent.clickupAssignee = updated.clickupAssignee;
                if (updated.conductDemo !== undefined) updatedContent.conductDemo = updated.conductDemo;
                if (updated.demoCohorts !== undefined) updatedContent.demoCohorts = updated.demoCohorts;

                updateContentItem(id, updatedContent);
              };

              const handleBack = () => {
                setPreviewProductId(null);
                if (previousTab) {
                  setActiveTab(previousTab);
                }
              };

              return (
                <ProductDetailView
                  item={mappedItem}
                  onBack={handleBack}
                  onUpdate={handleUpdateContent}
                />
              );
            }

            const foundIssue = dailyIssues.find(i => i.id === previewProductId);
            if (foundIssue) {

              const mappedItem: ProductItem = {
                id: foundIssue.id,
                feature: foundIssue.module || `Issue #${foundIssue.id}`,
                description: foundIssue.issues || foundIssue.notes || '',
                tarunSirApproval: foundIssue.tarunSirApproval || false,
                raisedByTarunSir: foundIssue.raisedByTarunSir || false,
                priority: foundIssue.priority as any || '',
                poc: foundIssue.poc || '',
                status: foundIssue.status as any || '',
                clickupStatus: foundIssue.clickupStatus || foundIssue.type || '',
                taskLink: foundIssue.taskLink || '',
                blocker: foundIssue.blocker || '',
                blockers: foundIssue.blockers || [],
                deadline: foundIssue.deadline || '',
                notes: foundIssue.notes || foundIssue.issues || '',
                product: foundIssue.product || '',
                category: foundIssue.category || '',
                module: foundIssue.module || '',
                type: foundIssue.type || '',
                uiux: foundIssue.uiux || '',
                review: foundIssue.review || '',
                finalRelease: foundIssue.finalRelease || '',
                productDeadline: foundIssue.productDeadline || '',
                productDeadlineCompleted: !!foundIssue.productDeadlineCompleted,
                uiuxCompleted: !!foundIssue.uiuxCompleted,
                reviewCompleted: !!foundIssue.reviewCompleted,
                deadlineCompleted: !!foundIssue.deadlineCompleted,
                finalReleaseCompleted: !!foundIssue.finalReleaseCompleted,
                finalReleaseCancelled: !!foundIssue.finalReleaseCancelled,
                productDeadlinePoc: foundIssue.productDeadlinePoc || '',
                uiuxPoc: foundIssue.uiuxPoc || '',
                reviewPoc: foundIssue.reviewPoc || '',
                deadlinePoc: foundIssue.deadlinePoc || '',
                finalReleasePoc: foundIssue.finalReleasePoc || '',
                committedDate: foundIssue.committedDate || '',
                createdAt: foundIssue.createdAt || '',
                clickupSubtasksCount: foundIssue.clickupSubtasksCount,
                clickupAssignee: foundIssue.clickupAssignee || '',
                conductDemo: !!foundIssue.conductDemo,
                demoCohorts: foundIssue.demoCohorts || '',
                externalSource: foundIssue.externalSource || (foundIssue.id.startsWith('productship:') ? 'coachlms' : ''),
                coachlmsStatus: foundIssue.coachlmsStatus || '',
                coachlmsStatusUpdatedAt: foundIssue.coachlmsStatusUpdatedAt ? String(foundIssue.coachlmsStatusUpdatedAt) : '',
                coachlmsStatusUpdatedBySource: foundIssue.coachlmsStatusUpdatedBySource || '',
              };

              const handleUpdateIssue = (id: string, updated: Partial<ProductItem>) => {
                const updatedIssue: Partial<DailyIssue> = {};
                if (updated.feature !== undefined) updatedIssue.module = updated.feature;
                if (updated.description !== undefined) updatedIssue.issues = updated.description;
                if (updated.raisedByTarunSir !== undefined) updatedIssue.raisedByTarunSir = updated.raisedByTarunSir;
                if (updated.tarunSirApproval !== undefined) updatedIssue.tarunSirApproval = updated.tarunSirApproval;
                if (updated.priority !== undefined) updatedIssue.priority = updated.priority;
                if (updated.poc !== undefined) updatedIssue.poc = updated.poc;
                if (updated.status !== undefined) updatedIssue.status = updated.status;
                if (updated.clickupStatus !== undefined) updatedIssue.clickupStatus = updated.clickupStatus;
                if (updated.taskLink !== undefined) updatedIssue.taskLink = updated.taskLink;
                if (updated.blocker !== undefined) updatedIssue.blocker = updated.blocker;
                if (updated.blockers !== undefined) updatedIssue.blockers = updated.blockers;
                if (updated.deadline !== undefined) updatedIssue.deadline = updated.deadline;
                if (updated.notes !== undefined) updatedIssue.notes = updated.notes;
                if (updated.product !== undefined) updatedIssue.product = updated.product;
                if (updated.category !== undefined) updatedIssue.category = updated.category;
                if (updated.module !== undefined) updatedIssue.module = updated.module;
                if (updated.type !== undefined) updatedIssue.type = updated.type as DailyIssue['type'];
                if (updated.uiux !== undefined) updatedIssue.uiux = updated.uiux;
                if (updated.review !== undefined) updatedIssue.review = updated.review;
                if (updated.finalRelease !== undefined) updatedIssue.finalRelease = updated.finalRelease;
                if (updated.productDeadline !== undefined) updatedIssue.productDeadline = updated.productDeadline;
                if (updated.productDeadlineCompleted !== undefined) updatedIssue.productDeadlineCompleted = updated.productDeadlineCompleted;
                if (updated.uiuxCompleted !== undefined) updatedIssue.uiuxCompleted = updated.uiuxCompleted;
                if (updated.reviewCompleted !== undefined) updatedIssue.reviewCompleted = updated.reviewCompleted;
                if (updated.deadlineCompleted !== undefined) updatedIssue.deadlineCompleted = updated.deadlineCompleted;
                if (updated.finalReleaseCompleted !== undefined) updatedIssue.finalReleaseCompleted = updated.finalReleaseCompleted;
                if (updated.finalReleaseCancelled !== undefined) updatedIssue.finalReleaseCancelled = updated.finalReleaseCancelled;
                if (updated.productDeadlinePoc !== undefined) updatedIssue.productDeadlinePoc = updated.productDeadlinePoc;
                if (updated.uiuxPoc !== undefined) updatedIssue.uiuxPoc = updated.uiuxPoc;
                if (updated.reviewPoc !== undefined) updatedIssue.reviewPoc = updated.reviewPoc;
                if (updated.deadlinePoc !== undefined) updatedIssue.deadlinePoc = updated.deadlinePoc;
                if (updated.finalReleasePoc !== undefined) updatedIssue.finalReleasePoc = updated.finalReleasePoc;
                if (updated.committedDate !== undefined) updatedIssue.committedDate = updated.committedDate;
                if (updated.createdAt !== undefined) updatedIssue.createdAt = updated.createdAt;
                if (updated.clickupSubtasksCount !== undefined) updatedIssue.clickupSubtasksCount = updated.clickupSubtasksCount;
                if (updated.clickupAssignee !== undefined) updatedIssue.clickupAssignee = updated.clickupAssignee;
                if (updated.conductDemo !== undefined) updatedIssue.conductDemo = updated.conductDemo;
                if (updated.demoCohorts !== undefined) updatedIssue.demoCohorts = updated.demoCohorts;
                if (updated.coachlmsStatus !== undefined) updatedIssue.coachlmsStatus = updated.coachlmsStatus;
                if (updated.coachlmsStatusUpdatedAt !== undefined) updatedIssue.coachlmsStatusUpdatedAt = updated.coachlmsStatusUpdatedAt;
                if (updated.coachlmsStatusUpdatedBySource !== undefined) updatedIssue.coachlmsStatusUpdatedBySource = updated.coachlmsStatusUpdatedBySource;
                if (updated.externalSource !== undefined) updatedIssue.externalSource = updated.externalSource;

                updateDailyIssue(id, updatedIssue);
              };

              const handleBack = () => {
                setPreviewProductId(null);
                if (previousTab) {
                  setActiveTab(previousTab);
                }
              };

              return (
                <ProductDetailView
                  item={mappedItem}
                  onBack={handleBack}
                  onUpdate={handleUpdateIssue}
                />
              );
            }

            const foundItem = productItems.find(i =>
              i.id === previewProductId ||
              (previewProductId.startsWith('prod-temp-') && previewProductId.replace('prod-temp-', '') === i.id) ||
              (i.id.startsWith('prod-temp-') && i.id.replace('prod-temp-', '') === previewProductId)
            );

            const handleBack = () => {
              setPreviewProductId(null);
              if (previousTab) {
                setActiveTab(previousTab);
              }
            };

            if (!foundItem) {
              return (
                <div className="premium-workspace animate-fade-in" style={{ padding: '1.5rem', height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                  {/* Top Navigation Bar Skeleton */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.5rem', marginBottom: '1.5rem', flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <button className="btn-back" style={{ width: '24px', height: '24px', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={handleBack}>
                        <ChevronLeft size={12} />
                      </button>
                      <div className="skeleton-line" style={{ height: '16px', width: '200px', borderRadius: '4px', background: 'var(--border)', opacity: 0.3, animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                    </div>
                    <div className="skeleton-line" style={{ height: '20px', width: '80px', borderRadius: '4px', background: 'var(--border)', opacity: 0.3, animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                  </div>

                  {/* Main Split Layout Skeleton */}
                  <div style={{ display: 'flex', gap: '2rem', flex: 1, minHeight: 0 }}>
                    {/* Left Column Skeleton */}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '1.5rem', overflowY: 'auto', paddingRight: '1rem' }}>
                      {/* Feature Title Line */}
                      <div className="skeleton-line" style={{ height: '28px', width: '60%', borderRadius: '6px', background: 'var(--border)', opacity: 0.3, animation: 'pulse 1.5s infinite ease-in-out' }}></div>

                      {/* Description Panel */}
                      <div style={{ border: '1px solid var(--border)', borderRadius: '12px', padding: '1.5rem', background: 'var(--panel-bg-alt)' }}>
                        <div className="skeleton-line" style={{ height: '14px', width: '30%', marginBottom: '1rem', borderRadius: '4px', background: 'var(--border)', opacity: 0.3, animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                        <div className="skeleton-line" style={{ height: '14px', width: '90%', marginBottom: '0.5rem', borderRadius: '4px', background: 'var(--border)', opacity: 0.3, animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                        <div className="skeleton-line" style={{ height: '14px', width: '85%', marginBottom: '0.5rem', borderRadius: '4px', background: 'var(--border)', opacity: 0.3, animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                        <div className="skeleton-line" style={{ height: '14px', width: '40%', borderRadius: '4px', background: 'var(--border)', opacity: 0.3, animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                      </div>

                      {/* Notes Panel */}
                      <div style={{ border: '1px solid var(--border)', borderRadius: '12px', padding: '1.5rem' }}>
                        <div className="skeleton-line" style={{ height: '14px', width: '20%', marginBottom: '1rem', borderRadius: '4px', background: 'var(--border)', opacity: 0.3, animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                        <div className="skeleton-line" style={{ height: '14px', width: '95%', marginBottom: '0.5rem', borderRadius: '4px', background: 'var(--border)', opacity: 0.3, animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                        <div className="skeleton-line" style={{ height: '14px', width: '70%', borderRadius: '4px', background: 'var(--border)', opacity: 0.3, animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                      </div>

                      {/* Comments Area Skeleton */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div className="skeleton-line" style={{ height: '16px', width: '150px', borderRadius: '4px', background: 'var(--border)', opacity: 0.3, animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                        <div style={{ height: '40px', border: '1px solid var(--border)', borderRadius: '8px', background: 'var(--panel-bg-alt)' }}></div>
                      </div>
                    </div>

                    {/* Right Column (Sidebar) Skeleton */}
                    <div style={{ width: '320px', display: 'flex', flexDirection: 'column', gap: '1rem', borderLeft: '1px solid var(--border-light)', paddingLeft: '2rem', flexShrink: 0 }}>
                      {/* Sidebar Items */}
                      {Array.from({ length: 6 }).map((_, idx) => (
                        <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.5rem' }}>
                          <div className="skeleton-line" style={{ height: '12px', width: '40%', borderRadius: '4px', background: 'var(--border)', opacity: 0.3, animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                          <div className="skeleton-line" style={{ height: '28px', width: '80%', borderRadius: '6px', background: 'var(--border)', opacity: 0.3, animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <ProductDetailView
                item={foundItem}
                onBack={handleBack}
                onUpdate={updateProductItem}
              />
            );
          })()}
        </div>
      </main>
      {isCommandPaletteOpen && (
        <CommandPalette onClose={() => setIsCommandPaletteOpen(false)} />
      )}
      {activeSubtasksTaskLink && (
        <ClickupSubtasksModal
          taskLink={activeSubtasksTaskLink}
          onClose={() => setActiveSubtasksTaskLink(null)}
        />
      )}
      <div className={`micro-toast ${showToast ? 'show' : ''}`}>
        <div className={`micro-toast-icon ${toastType}`}>
          {toastType === 'success' ? <CheckCircle size={14} /> : <AlertTriangle size={14} />}
        </div>
        <span>{toastMessage}</span>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <DashboardProvider>
      <DashboardContent />
    </DashboardProvider>
  );
};

export default App;
