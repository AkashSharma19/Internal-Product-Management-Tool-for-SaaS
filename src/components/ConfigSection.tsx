import React, { useState, useEffect } from 'react';
import { useDashboard } from '../context/DashboardContext';
import type { ConfigSpeaker, ConfigProductGroup, ConfigStatus, ConfigOrganization, ConfigCategory, ConfigProgram, ConfigCohort, FeedbackFormField, FeedbackFormConfig } from '../types';
import { APP_TAB_GROUPS, ALL_APP_TAB_IDS } from '../constants/tabs';
import { Plus, Trash2, Check, X, Pencil, Users, Layers, Tag, Key, Eye, EyeOff, RefreshCw, AlertCircle, ClipboardList, ChevronUp, ChevronDown, Shield, Calendar, Copy, Link, Zap, Mail, Sparkles, Lock, GripVertical, CheckCircle, Info, Search } from 'lucide-react';

// ─── Colour palette ────────────────────────────────────────────────────────────
const PALETTE = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f59e0b', '#10b981', '#0ea5e9', '#6b7280',
  '#f97316', '#14b8a6', '#a855f7', '#e11d48',
];

const ColorSwatch: React.FC<{
  value: string;
  onChange: (c: string) => void;
}> = ({ value, onChange }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', width: '160px' }}>
    {PALETTE.map(c => (
      <button
        key={c}
        onClick={() => onChange(c)}
        style={{
          width: 20, height: 20, borderRadius: '50%',
          background: c,
          border: value === c ? '2.5px solid var(--text-primary)' : '2px solid transparent',
          cursor: 'pointer',
          outline: 'none',
          flexShrink: 0,
          transition: 'transform 0.15s',
        }}
        onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.25)')}
        onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
        title={c}
      />
    ))}
  </div>
);

// ─── Shared section card shell ─────────────────────────────────────────────────
const SectionCard: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  actionButton?: React.ReactNode;
  children: React.ReactNode;
}> = ({
  icon, title, subtitle, actionButton, children
}) => (
  <div style={{
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    width: '100%',
    backgroundColor: 'var(--panel-bg)',
  }}>
    {/* Toolbar */}
    <div className="sheet-toolbar" style={{ borderBottom: '1px solid var(--border)', background: 'var(--panel-bg)', padding: '1rem 2rem' }}>
      <div className="toolbar-left" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{
          width: 34, height: 34,
          borderRadius: '8px',
          background: 'var(--background-alt)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--primary)', flexShrink: 0,
          border: '1px solid var(--border)',
        }}>
          {icon}
        </div>
        <div>
          <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Outfit', sans-serif" }}>{title}</h3>
          <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{subtitle}</p>
        </div>
      </div>
      {actionButton && (
        <div className="toolbar-right" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {actionButton}
        </div>
      )}
    </div>
    <div className="table-responsive" style={{ flex: 1, padding: '0 2rem 1.5rem 2rem', overflowY: 'auto' }}>
      <div style={{ paddingTop: '1.5rem' }}>
        {children}
      </div>
    </div>
  </div>
);



// ─── Icon button ───────────────────────────────────────────────────────────────
const IconBtn: React.FC<{
  onClick: () => void;
  title?: string;
  danger?: boolean;
  success?: boolean;
  children: React.ReactNode;
}> = ({ onClick, title, danger, success, children }) => (
  <button
    onClick={onClick}
    title={title}
    style={{
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      padding: '5px',
      borderRadius: '6px',
      color: danger ? 'var(--danger)' : success ? '#10b981' : 'var(--text-secondary)',
      display: 'flex', alignItems: 'center',
      transition: 'background-color 0.15s, color 0.15s',
    }}
    onMouseEnter={e => {
      e.currentTarget.style.backgroundColor = danger
        ? 'rgba(239,68,68,0.1)'
        : success
          ? 'rgba(16,185,129,0.1)'
          : 'var(--surface-elevated)';
    }}
    onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
  >
    {children}
  </button>
);

// ─── Badge ────────────────────────────────────────────────────────────────────
const Badge: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <span style={{
    display: 'inline-flex', alignItems: 'center', gap: '5px',
    padding: '2px 10px',
    borderRadius: '12px',
    fontSize: '0.72rem',
    fontWeight: 600,
    background: `${color}22`,
    color: color,
    border: `1px solid ${color}44`,
    letterSpacing: '0.02em',
    textTransform: 'capitalize',
  }}>
    <span style={{ width: 7, height: 7, borderRadius: '50%', background: color, display: 'inline-block' }} />
    {label}
  </span>
);



// ═══════════════════════════════════════════════════════════════════════════════
// SPEAKERS SECTION
// ═══════════════════════════════════════════════════════════════════════════════
const SpeakersSection: React.FC = () => {
  const { speakers, addSpeaker, updateSpeaker, deleteSpeaker, canUserEdit, currentUser, stakeholderTabs } = useDashboard();
  const dynamicTabGroups = APP_TAB_GROUPS.map(group => {
    if (group.title !== 'Meetings & People') return group;
    const stakeholderItems = stakeholderTabs.map(t => ({ id: t.id, label: t.label }));
    const nonStakeholderItems = group.items.filter(i => !['tarun-meetings', 'admin', 'meetings'].includes(i.id));
    return { ...group, items: [...stakeholderItems, ...nonStakeholderItems] };
  });
  const dynamicAllTabIds = dynamicTabGroups.flatMap(g => g.items.map(i => i.id));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editCanEdit, setEditCanEdit] = useState(true);
  const [editIsAdmin, setEditIsAdmin] = useState(true);
  const [tabAccessSpeaker, setTabAccessSpeaker] = useState<ConfigSpeaker | null>(null);
  const [draftAllowedTabs, setDraftAllowedTabs] = useState<string[]>(ALL_APP_TAB_IDS);

  const openTabAccessModal = (s: ConfigSpeaker) => {
    setTabAccessSpeaker(s);
    setDraftAllowedTabs(
      Array.isArray(s.allowedTabs) ? [...s.allowedTabs] : [...dynamicAllTabIds]
    );
  };

  const toggleDraftTab = (tabId: string) => {
    setDraftAllowedTabs(prev =>
      prev.includes(tabId) ? prev.filter(id => id !== tabId) : [...prev, tabId]
    );
  };

  const saveTabAccess = () => {
    if (!tabAccessSpeaker) return;
    const allSelected = ALL_APP_TAB_IDS.every(id => draftAllowedTabs.includes(id));
    updateSpeaker(tabAccessSpeaker.id, {
      allowedTabs: allSelected ? null : draftAllowedTabs
    });
    setTabAccessSpeaker(null);
  };

  const [addName, setAddName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addRole, setAddRole] = useState('');
  const [addCanEdit, setAddCanEdit] = useState(true);
  const [addIsAdmin, setAddIsAdmin] = useState(true);
  const [showAdd, setShowAdd] = useState(false);

  const isCurrentUserAdmin = currentUser ? (currentUser.isAdmin !== false) : false;

  const startEdit = (s: ConfigSpeaker) => {
    setEditingId(s.id);
    setEditName(s.name);
    setEditEmail(s.email ?? '');
    setEditRole(s.role ?? '');
    setEditCanEdit(s.canEdit !== false);
    setEditIsAdmin(s.isAdmin !== false);
  };

  const saveEdit = () => {
    if (!editName.trim() || !editingId) return;
    updateSpeaker(editingId, { 
      name: editName.trim(), 
      email: editEmail.trim(), 
      role: editRole.trim(), 
      canEdit: editCanEdit,
      isAdmin: editIsAdmin
    });
    setEditingId(null);
  };

  const handleAdd = () => {
    if (!addName.trim()) return;
    addSpeaker({ 
      id: `spk-${Date.now()}`, 
      name: addName.trim(), 
      email: addEmail.trim(), 
      role: addRole.trim(),
      canEdit: addCanEdit,
      isAdmin: addIsAdmin
    });
    setAddName('');
    setAddEmail('');
    setAddRole('');
    setAddCanEdit(true);
    setAddIsAdmin(true);
    setShowAdd(false);
  };

  const actionButton = !showAdd && canUserEdit && isCurrentUserAdmin ? (
    <button
      onClick={() => setShowAdd(true)}
      className="btn btn-primary btn-sm"
    >
      <Plus size={14} /> Add Speaker
    </button>
  ) : null;

  return (
    <SectionCard
      icon={<Users size={16} />}
      title="POC Owners / Speakers"
      subtitle="Manage the speaker & owner list used across all dropdowns"
      actionButton={actionButton}
    >
      <table className="grid-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role / Title</th>
            <th style={{ width: 135, textAlign: 'center' }}>Tab Access</th>
            <th style={{ width: 110, textAlign: 'center' }}>
              <div className="perm-header-wrapper">
                <span>Can Edit</span>
                <span className="perm-info-badge">
                  <Info size={11} strokeWidth={2.5} />
                </span>
                <div className="perm-popover-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <div style={{
                      width: 24, height: 24, borderRadius: 6,
                      background: 'rgba(99, 102, 241, 0.15)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: 'var(--primary)',
                      flexShrink: 0
                    }}>
                      <Pencil size={12} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--text-primary)' }}>Can Edit Permission</div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Workspace Write & Mutation Access</div>
                    </div>
                  </div>

                  <div style={{ height: 1, background: 'var(--border)', margin: '8px 0' }} />

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: '0.73rem', lineHeight: 1.4 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                      <span style={{ 
                        background: 'rgba(16, 185, 129, 0.15)', 
                        color: '#10b981', 
                        padding: '1px 5px', 
                        borderRadius: 4, 
                        fontWeight: 700,
                        fontSize: '0.65rem',
                        marginTop: 1,
                        flexShrink: 0
                      }}>
                        ON
                      </span>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Grants write access to add and edit items across workspace modules (delete is restricted to Admins).
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                      <span style={{ 
                        background: 'rgba(148, 163, 184, 0.15)', 
                        color: 'var(--text-muted)', 
                        padding: '1px 5px', 
                        borderRadius: 4, 
                        fontWeight: 700,
                        fontSize: '0.65rem',
                        marginTop: 1,
                        flexShrink: 0
                      }}>
                        OFF
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        Read-Only / Viewer mode (view dashboards without making changes).
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </th>
            <th style={{ width: 100, textAlign: 'center' }}>
              <div className="perm-header-wrapper">
                <span>Admin</span>
                <span className="perm-info-badge">
                  <Info size={11} strokeWidth={2.5} />
                </span>
                <div className="perm-popover-card align-right">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <div style={{
                      width: 24, height: 24, borderRadius: 6,
                      background: 'rgba(236, 72, 153, 0.15)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: '#ec4899',
                      flexShrink: 0
                    }}>
                      <Shield size={12} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--text-primary)' }}>Admin Permission</div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>User Governance & Permissions</div>
                    </div>
                  </div>

                  <div style={{ height: 1, background: 'var(--border)', margin: '8px 0' }} />

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: '0.73rem', lineHeight: 1.4 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                      <span style={{ 
                        background: 'rgba(16, 185, 129, 0.15)', 
                        color: '#10b981', 
                        padding: '1px 5px', 
                        borderRadius: 4, 
                        fontWeight: 700,
                        fontSize: '0.65rem',
                        marginTop: 1,
                        flexShrink: 0
                      }}>
                        ON
                      </span>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Full admin access: add/delete team members, delete workspace items, toggle permissions, and manage configs.
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                      <span style={{ 
                        background: 'rgba(148, 163, 184, 0.15)', 
                        color: 'var(--text-muted)', 
                        padding: '1px 5px', 
                        borderRadius: 4, 
                        fontWeight: 700,
                        fontSize: '0.65rem',
                        marginTop: 1,
                        flexShrink: 0
                      }}>
                        OFF
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        Standard member without user management or permission toggle rights.
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </th>
            <th style={{ width: 72 }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {speakers.map(s => {
            const isSelf = currentUser && currentUser.id === s.id;

            return (
              <tr key={s.id}>
                <td>
                  {editingId === s.id ? (
                    <input
                      autoFocus
                      className="config-input"
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') saveEdit();
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                    />
                  ) : (
                    <span style={{ fontWeight: 500 }}>{s.name}</span>
                  )}
                </td>
                <td>
                  {editingId === s.id ? (
                    <input
                      className="config-input"
                      value={editEmail}
                      onChange={e => setEditEmail(e.target.value)}
                      placeholder="Email(s) separated by comma…"
                      onKeyDown={e => {
                        if (e.key === 'Enter') saveEdit();
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                    />
                  ) : (
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>{s.email || '—'}</span>
                  )}
                </td>
                <td>
                  {editingId === s.id ? (
                    <input
                      className="config-input"
                      value={editRole}
                      disabled={!isCurrentUserAdmin}
                      onChange={e => setEditRole(e.target.value)}
                      placeholder="e.g. Professor, Finance"
                      onKeyDown={e => {
                        if (e.key === 'Enter') saveEdit();
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                    />
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>{s.role || '—'}</span>
                  )}
                </td>
                <td style={{ textAlign: 'center' }}>
                  {(() => {
                    const isRestricted = Array.isArray(s.allowedTabs);
                    const count = isRestricted ? s.allowedTabs!.length : ALL_APP_TAB_IDS.length;
                    return (
                      <button
                        type="button"
                        onClick={() => isCurrentUserAdmin && openTabAccessModal(s)}
                        disabled={!isCurrentUserAdmin}
                        title={isCurrentUserAdmin ? 'Configure visible tabs for this user' : 'Only admins can edit tab access'}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '3px 9px',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          border: isRestricted ? '1px solid var(--primary)' : '1px solid var(--border)',
                          backgroundColor: isRestricted ? 'var(--primary-glow)' : 'var(--background-alt)',
                          color: isRestricted ? 'var(--primary)' : 'var(--text-secondary)',
                          cursor: isCurrentUserAdmin ? 'pointer' : 'not-allowed',
                          opacity: isCurrentUserAdmin ? 1 : 0.65,
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <Shield size={11} />
                        <span>{isRestricted ? `${count}/${ALL_APP_TAB_IDS.length} Tabs` : 'All Tabs'}</span>
                      </button>
                    );
                  })()}
                </td>
                <td style={{ textAlign: 'center' }}>
                  {editingId === s.id ? (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <div 
                        title={editCanEdit ? "Can Edit: Enabled (User can add/edit records)" : "Can Edit: Disabled (Read-only viewer)"}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: isCurrentUserAdmin ? 'pointer' : 'not-allowed',
                          opacity: isCurrentUserAdmin ? 1 : 0.6
                        }}
                        onClick={() => isCurrentUserAdmin && setEditCanEdit(!editCanEdit)}
                      >
                        <div style={{
                          width: '28px',
                          height: '16px',
                          backgroundColor: editCanEdit ? 'var(--primary)' : 'var(--text-muted)',
                          borderRadius: '9px',
                          position: 'relative',
                          transition: 'background-color 0.2s'
                        }}>
                          <div style={{
                            width: '12px',
                            height: '12px',
                            backgroundColor: '#fff',
                            borderRadius: '50%',
                            position: 'absolute',
                            top: '2px',
                            left: editCanEdit ? '14px' : '2px',
                            transition: 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                          }} />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <div 
                        title={(s.canEdit !== false) ? "Can Edit: Enabled (User can add/edit records)" : "Can Edit: Disabled (Read-only viewer)"}
                        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', opacity: 0.85, cursor: 'help' }}
                      >
                        <div style={{
                          width: '28px',
                          height: '16px',
                          backgroundColor: (s.canEdit !== false) ? 'var(--primary)' : 'var(--text-muted)',
                          borderRadius: '9px',
                          position: 'relative',
                          transition: 'background-color 0.2s'
                        }}>
                          <div style={{
                            width: '12px',
                            height: '12px',
                            backgroundColor: '#fff',
                            borderRadius: '50%',
                            position: 'absolute',
                            top: '2px',
                            left: (s.canEdit !== false) ? '14px' : '2px',
                            transition: 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                          }} />
                        </div>
                      </div>
                    </div>
                  )}
                </td>
                <td style={{ textAlign: 'center' }}>
                  {editingId === s.id ? (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <div 
                        title={editIsAdmin ? "Admin: Enabled (Full administrator privileges)" : "Admin: Disabled (Standard member)"}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: isCurrentUserAdmin ? 'pointer' : 'not-allowed',
                          opacity: isCurrentUserAdmin ? 1 : 0.6
                        }}
                        onClick={() => isCurrentUserAdmin && setEditIsAdmin(!editIsAdmin)}
                      >
                        <div style={{
                          width: '28px',
                          height: '16px',
                          backgroundColor: editIsAdmin ? 'var(--primary)' : 'var(--text-muted)',
                          borderRadius: '9px',
                          position: 'relative',
                          transition: 'background-color 0.2s'
                        }}>
                          <div style={{
                            width: '12px',
                            height: '12px',
                            backgroundColor: '#fff',
                            borderRadius: '50%',
                            position: 'absolute',
                            top: '2px',
                            left: editIsAdmin ? '14px' : '2px',
                            transition: 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                          }} />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <div 
                        title={(s.isAdmin !== false) ? "Admin: Enabled (Full administrator privileges)" : "Admin: Disabled (Standard member)"}
                        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', opacity: 0.85, cursor: 'help' }}
                      >
                        <div style={{
                          width: '28px',
                          height: '16px',
                          backgroundColor: (s.isAdmin !== false) ? 'var(--primary)' : 'var(--text-muted)',
                          borderRadius: '9px',
                          position: 'relative',
                          transition: 'background-color 0.2s'
                        }}>
                          <div style={{
                            width: '12px',
                            height: '12px',
                            backgroundColor: '#fff',
                            borderRadius: '50%',
                            position: 'absolute',
                            top: '2px',
                            left: (s.isAdmin !== false) ? '14px' : '2px',
                            transition: 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                          }} />
                        </div>
                      </div>
                    </div>
                  )}
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 2 }}>
                    {editingId === s.id ? (
                      <>
                        <IconBtn onClick={saveEdit} success title="Save"><Check size={14} /></IconBtn>
                        <IconBtn onClick={() => { setEditingId(null); }} title="Cancel"><X size={14} /></IconBtn>
                      </>
                    ) : (
                      <>
                        {canUserEdit && (isCurrentUserAdmin || isSelf) && <IconBtn onClick={() => startEdit(s)} title="Edit"><Pencil size={14} /></IconBtn>}
                        {canUserEdit && isCurrentUserAdmin && <IconBtn onClick={() => deleteSpeaker(s.id)} danger title="Delete"><Trash2 size={14} /></IconBtn>}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}

          {/* Add row */}
          {showAdd && isCurrentUserAdmin && (
            <tr>
              <td>
                <input
                  autoFocus
                  className="config-input"
                  value={addName}
                  onChange={e => setAddName(e.target.value)}
                  placeholder="Speaker name…"
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleAdd();
                    if (e.key === 'Escape') setShowAdd(false);
                  }}
                />
              </td>
              <td>
                <input
                  className="config-input"
                  value={addEmail}
                  onChange={e => setAddEmail(e.target.value)}
                  placeholder="Email(s) separated by comma…"
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleAdd();
                    if (e.key === 'Escape') setShowAdd(false);
                  }}
                />
              </td>
              <td>
                <input
                  className="config-input"
                  value={addRole}
                  onChange={e => setAddRole(e.target.value)}
                  placeholder="Role / Title (optional)"
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleAdd();
                    if (e.key === 'Escape') setShowAdd(false);
                  }}
                />
              </td>
              <td style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>All Tabs</span>
              </td>
              <td>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div 
                    title={addCanEdit ? "Can Edit: Enabled (User can add/edit records)" : "Can Edit: Disabled (Read-only viewer)"}
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                    onClick={() => setAddCanEdit(!addCanEdit)}
                  >
                    <div style={{
                      width: '28px',
                      height: '16px',
                      backgroundColor: addCanEdit ? 'var(--primary)' : 'var(--text-muted)',
                      borderRadius: '9px',
                      position: 'relative',
                      transition: 'background-color 0.2s'
                    }}>
                      <div style={{
                        width: '12px',
                        height: '12px',
                        backgroundColor: '#fff',
                        borderRadius: '50%',
                        position: 'absolute',
                        top: '2px',
                        left: addCanEdit ? '14px' : '2px',
                        transition: 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                      }} />
                    </div>
                  </div>
                </div>
              </td>
              <td>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div 
                    title={addIsAdmin ? "Admin: Enabled (Full administrator privileges)" : "Admin: Disabled (Standard member)"}
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                    onClick={() => setAddIsAdmin(!addIsAdmin)}
                  >
                    <div style={{
                      width: '28px',
                      height: '16px',
                      backgroundColor: addIsAdmin ? 'var(--primary)' : 'var(--text-muted)',
                      borderRadius: '9px',
                      position: 'relative',
                      transition: 'background-color 0.2s'
                    }}>
                      <div style={{
                        width: '12px',
                        height: '12px',
                        backgroundColor: '#fff',
                        borderRadius: '50%',
                        position: 'absolute',
                        top: '2px',
                        left: addIsAdmin ? '14px' : '2px',
                        transition: 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                      }} />
                    </div>
                  </div>
                </div>
              </td>
              <td>
                <div style={{ display: 'flex', gap: 2 }}>
                  <IconBtn onClick={handleAdd} success title="Add"><Check size={14} /></IconBtn>
                  <IconBtn onClick={() => setShowAdd(false)} title="Cancel"><X size={14} /></IconBtn>
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {tabAccessSpeaker && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem'
          }}
          onClick={() => setTabAccessSpeaker(null)}
        >
          <div
            style={{
              backgroundColor: 'var(--panel-bg)',
              border: '1px solid var(--border)',
              borderRadius: '12px',
              width: '100%',
              maxWidth: '680px',
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.25)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{
              padding: '0.9rem 1.25rem',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--background-alt)'
            }}>
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Tab Access — {tabAccessSpeaker.name}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  Choose which sidebar tabs {tabAccessSpeaker.name} can view.
                </div>
              </div>
              <IconBtn onClick={() => setTabAccessSpeaker(null)} title="Close">
                <X size={16} />
              </IconBtn>
            </div>

            <div style={{
              padding: '0.65rem 1.25rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              flexWrap: 'wrap'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setDraftAllowedTabs([...ALL_APP_TAB_IDS])}
                  style={{ fontSize: '0.72rem', padding: '3px 9px' }}
                >
                  Select All
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setDraftAllowedTabs([])}
                  style={{ fontSize: '0.72rem', padding: '3px 9px' }}
                >
                  Clear All
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setDraftAllowedTabs(['dashboard', 'calendar', 'plan', 'feature-requests', 'issues'])}
                  style={{ fontSize: '0.72rem', padding: '3px 9px' }}
                >
                  Core Only
                </button>
              </div>
              <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                {draftAllowedTabs.length} / {ALL_APP_TAB_IDS.length} tabs enabled
              </span>
            </div>

            <div style={{
              padding: '1rem 1.25rem',
              overflowY: 'auto',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '0.85rem'
            }}>
              {dynamicTabGroups.map(group => {
                const groupIds = group.items.map(i => i.id);
                const allGroupSelected = groupIds.every(id => draftAllowedTabs.includes(id));
                return (
                  <div
                    key={group.title}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      padding: '0.75rem',
                      backgroundColor: 'var(--background)'
                    }}
                  >
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '0.55rem',
                      paddingBottom: '0.4rem',
                      borderBottom: '1px solid var(--border-light)'
                    }}>
                      <span style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', letterSpacing: '0.03em' }}>
                        {group.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (allGroupSelected) {
                            setDraftAllowedTabs(prev => prev.filter(id => !groupIds.includes(id)));
                          } else {
                            setDraftAllowedTabs(prev => Array.from(new Set([...prev, ...groupIds])));
                          }
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--primary)',
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          padding: 0
                        }}
                      >
                        {allGroupSelected ? 'Unselect all' : 'Select all'}
                      </button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      {group.items.map(tab => {
                        const checked = draftAllowedTabs.includes(tab.id);
                        const lockedForAdmin = tab.id === 'config' && tabAccessSpeaker.isAdmin !== false;
                        return (
                          <label
                            key={tab.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.5rem',
                              fontSize: '0.8rem',
                              color: checked ? 'var(--text-primary)' : 'var(--text-muted)',
                              cursor: lockedForAdmin ? 'not-allowed' : 'pointer',
                              opacity: lockedForAdmin ? 0.75 : 1
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked || lockedForAdmin}
                              disabled={lockedForAdmin}
                              onChange={() => !lockedForAdmin && toggleDraftTab(tab.id)}
                              style={{ cursor: lockedForAdmin ? 'not-allowed' : 'pointer' }}
                            />
                            <span>{tab.label}</span>
                            {lockedForAdmin && (
                              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>(Admin)</span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{
              padding: '0.8rem 1.25rem',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '0.5rem',
              backgroundColor: 'var(--background-alt)'
            }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setTabAccessSpeaker(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={saveTabAccess}
              >
                Save Permissions
              </button>
            </div>
          </div>
        </div>
      )}
    </SectionCard>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// PRODUCT GROUPS SECTION
// ═══════════════════════════════════════════════════════════════════════════════
const ProductGroupsSection: React.FC = () => {
  const { productGroups, addProductGroup, updateProductGroup, deleteProductGroup, canUserEdit } = useDashboard();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#6366f1');
  const [addName, setAddName] = useState('');
  const [addColor, setAddColor] = useState('#6366f1');
  const [showAdd, setShowAdd] = useState(false);
  const [showSwatchFor, setShowSwatchFor] = useState<string | null>(null); // 'edit' | 'add'

  const startEdit = (g: ConfigProductGroup) => {
    setEditingId(g.id);
    setEditName(g.name);
    setEditColor(g.color);
    setShowSwatchFor(null);
  };
  const saveEdit = () => {
    if (!editName.trim() || !editingId) return;
    updateProductGroup(editingId, { name: editName.trim(), color: editColor });
    setEditingId(null);
    setShowSwatchFor(null);
  };
  const handleAdd = () => {
    if (!addName.trim()) return;
    addProductGroup({ 
      id: `pg-${Date.now()}`, 
      name: addName.trim(), 
      color: addColor
    });
    setAddName('');
    setAddColor('#6366f1');
    setShowAdd(false);
    setShowSwatchFor(null);
  };

  const actionButton = !showAdd && canUserEdit ? (
    <button
      onClick={() => setShowAdd(true)}
      className="btn btn-primary btn-sm"
    >
      <Plus size={14} /> Add Product Group
    </button>
  ) : null;

  return (
    <SectionCard
      icon={<Layers size={16} />}
      title="Product Groups"
      subtitle="Define product areas used across the Priority Requests tracker"
      actionButton={actionButton}
    >
      <table className="grid-table">
        <thead>
          <tr>
            <th>Product Group</th>
            <th style={{ width: 90 }}>Colour</th>
            <th style={{ width: 72 }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {productGroups.map(g => (
            <tr key={g.id}>
              <td>
                {editingId === g.id ? (
                  <input
                    autoFocus
                    className="config-input"
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    placeholder="Product group name..."
                    onKeyDown={e => {
                      if (e.key === 'Enter') saveEdit();
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                  />
                ) : (
                  <div>
                    <Badge color={g.color} label={g.name} />
                  </div>
                )}
              </td>
              <td>
                {editingId === g.id ? (
                  <div style={{ position: 'relative' }}>
                    <button
                      onClick={() => setShowSwatchFor(showSwatchFor === g.id ? null : g.id)}
                      style={{
                        width: 24, height: 24, borderRadius: '6px',
                        background: editColor,
                        border: '2px solid var(--border)',
                        cursor: 'pointer',
                      }}
                      title="Pick colour"
                    />
                    {showSwatchFor === g.id && (
                      <div style={{
                        position: 'absolute', top: 30, left: 0, zIndex: 999,
                        background: 'var(--panel-bg)',
                        border: '1px solid var(--border)',
                        borderRadius: '10px',
                        padding: '8px',
                        boxShadow: 'var(--shadow)',
                      }}>
                        <ColorSwatch value={editColor} onChange={c => { setEditColor(c); setShowSwatchFor(null); }} />
                      </div>
                    )}
                  </div>
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 14, height: 14, borderRadius: '50%', background: g.color, flexShrink: 0 }} />
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{g.color}</span>
                  </span>
                )}
              </td>
              <td>
                <div style={{ display: 'flex', gap: 2 }}>
                  {editingId === g.id ? (
                    <>
                      <IconBtn onClick={saveEdit} success title="Save"><Check size={14} /></IconBtn>
                      <IconBtn onClick={() => { setEditingId(null); setShowSwatchFor(null); }} title="Cancel"><X size={14} /></IconBtn>
                    </>
                  ) : (
                    <>
                      {canUserEdit && <IconBtn onClick={() => startEdit(g)} title="Edit"><Pencil size={14} /></IconBtn>}
                      {canUserEdit && <IconBtn onClick={() => deleteProductGroup(g.id)} danger title="Delete"><Trash2 size={14} /></IconBtn>}
                    </>
                  )}
                </div>
              </td>
            </tr>
          ))}

          {showAdd && (
            <tr>
              <td>
                <input
                  autoFocus
                  className="config-input"
                  value={addName}
                  onChange={e => setAddName(e.target.value)}
                  placeholder="Group name…"
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleAdd();
                    if (e.key === 'Escape') setShowAdd(false);
                  }}
                />
              </td>
              <td>
                <div style={{ position: 'relative' }}>
                  <button
                    onClick={() => setShowSwatchFor(showSwatchFor === 'add' ? null : 'add')}
                    style={{
                      width: 24, height: 24, borderRadius: '6px',
                      background: addColor,
                      border: '2px solid var(--border)',
                      cursor: 'pointer',
                    }}
                    title="Pick colour"
                  />
                  {showSwatchFor === 'add' && (
                    <div style={{
                      position: 'absolute', top: 30, left: 0, zIndex: 999,
                      background: 'var(--panel-bg)',
                      border: '1px solid var(--border)',
                      borderRadius: '10px',
                      padding: '8px',
                      boxShadow: 'var(--shadow)',
                    }}>
                      <ColorSwatch value={addColor} onChange={c => { setAddColor(c); setShowSwatchFor(null); }} />
                    </div>
                  )}
                </div>
              </td>
              <td>
                <div style={{ display: 'flex', gap: 2 }}>
                  <IconBtn onClick={handleAdd} success title="Add"><Check size={14} /></IconBtn>
                  <IconBtn onClick={() => setShowAdd(false)} title="Cancel"><X size={14} /></IconBtn>
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </SectionCard>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// STATUSES SECTION
// ═══════════════════════════════════════════════════════════════════════════════
const StatusesSection: React.FC = () => {
  const { statuses, addStatus, updateStatus, deleteStatus, canUserEdit } = useDashboard();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editColor, setEditColor] = useState('#6366f1');
  const [addLabel, setAddLabel] = useState('');
  const [addColor, setAddColor] = useState('#6366f1');
  const [showAdd, setShowAdd] = useState(false);
  const [showSwatchFor, setShowSwatchFor] = useState<string | null>(null);

  const startEdit = (s: ConfigStatus) => {
    setEditingId(s.id);
    setEditLabel(s.label);
    setEditColor(s.color);
    setShowSwatchFor(null);
  };
  const saveEdit = () => {
    if (!editLabel.trim() || !editingId) return;
    updateStatus(editingId, { label: editLabel.trim(), color: editColor, scope: 'all' });
    setEditingId(null);
  };
  const handleAdd = () => {
    if (!addLabel.trim()) return;
    addStatus({ id: `st-${Date.now()}`, label: addLabel.trim(), color: addColor, scope: 'all' });
    setAddLabel('');
    setAddColor('#6366f1');
    setShowAdd(false);
    setShowSwatchFor(null);
  };

  const actionButton = !showAdd && canUserEdit ? (
    <button
      onClick={() => setShowAdd(true)}
      className="btn btn-primary btn-sm"
    >
      <Plus size={14} /> Add Status
    </button>
  ) : null;

  return (
    <SectionCard
      icon={<Tag size={16} />}
      title="Statuses"
      subtitle="Manage status labels and where they appear across the dashboard"
      actionButton={actionButton}
    >
      <table className="grid-table">
        <thead>
          <tr>
            <th>Label</th>
            <th style={{ width: 90 }}>Colour</th>
            <th style={{ width: 72 }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {statuses.map(s => (
            <tr key={s.id}>
              <td>
                {editingId === s.id ? (
                  <input
                    autoFocus
                    className="config-input"
                    value={editLabel}
                    onChange={e => setEditLabel(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') saveEdit();
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                  />
                ) : (
                  <Badge color={s.color} label={s.label} />
                )}
              </td>
              <td>
                {editingId === s.id ? (
                  <div style={{ position: 'relative' }}>
                    <button
                      onClick={() => setShowSwatchFor(showSwatchFor === s.id ? null : s.id)}
                      style={{ width: 24, height: 24, borderRadius: '6px', background: editColor, border: '2px solid var(--border)', cursor: 'pointer' }}
                      title="Pick colour"
                    />
                    {showSwatchFor === s.id && (
                      <div style={{
                        position: 'absolute', top: 30, left: 0, zIndex: 999,
                        background: 'var(--panel-bg)',
                        border: '1px solid var(--border)',
                        borderRadius: '10px', padding: '8px',
                        boxShadow: 'var(--shadow)',
                      }}>
                        <ColorSwatch value={editColor} onChange={c => { setEditColor(c); setShowSwatchFor(null); }} />
                      </div>
                    )}
                  </div>
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 14, height: 14, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{s.color}</span>
                  </span>
                )}
              </td>
              <td>
                <div style={{ display: 'flex', gap: 2 }}>
                  {editingId === s.id ? (
                    <>
                      <IconBtn onClick={saveEdit} success title="Save"><Check size={14} /></IconBtn>
                      <IconBtn onClick={() => setEditingId(null)} title="Cancel"><X size={14} /></IconBtn>
                    </>
                  ) : (
                    <>
                      {canUserEdit && <IconBtn onClick={() => startEdit(s)} title="Edit"><Pencil size={14} /></IconBtn>}
                      {canUserEdit && <IconBtn onClick={() => deleteStatus(s.id)} danger title="Delete"><Trash2 size={14} /></IconBtn>}
                    </>
                  )}
                </div>
              </td>
            </tr>
          ))}

          {showAdd && (
            <tr>
              <td>
                <input
                  autoFocus
                  className="config-input"
                  value={addLabel}
                  onChange={e => setAddLabel(e.target.value)}
                  placeholder="Status label…"
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleAdd();
                    if (e.key === 'Escape') setShowAdd(false);
                  }}
                />
              </td>
              <td>
                <div style={{ position: 'relative' }}>
                  <button
                    onClick={() => setShowSwatchFor(showSwatchFor === 'add' ? null : 'add')}
                    style={{ width: 24, height: 24, borderRadius: '6px', background: addColor, border: '2px solid var(--border)', cursor: 'pointer' }}
                    title="Pick colour"
                  />
                  {showSwatchFor === 'add' && (
                    <div style={{
                      position: 'absolute', top: 30, left: 0, zIndex: 999,
                      background: 'var(--panel-bg)',
                      border: '1px solid var(--border)',
                      borderRadius: '10px', padding: '8px',
                      boxShadow: 'var(--shadow)',
                    }}>
                      <ColorSwatch value={addColor} onChange={c => { setAddColor(c); setShowSwatchFor(null); }} />
                    </div>
                  )}
                </div>
              </td>
              <td>
                <div style={{ display: 'flex', gap: 2 }}>
                  <IconBtn onClick={handleAdd} success title="Add"><Check size={14} /></IconBtn>
                  <IconBtn onClick={() => setShowAdd(false)} title="Cancel"><X size={14} /></IconBtn>
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </SectionCard>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// CLICKUP STATUSES SECTION
// ═══════════════════════════════════════════════════════════════════════════════
const getClickupStatusBadgeColor = (status: string): string => {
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

const ClickUpStatusesSection: React.FC = () => {
  const {
    productItems,
    dailyIssues,
    studentProjects,
    studentMeetings,
    contentItems,
    planItems,
    speakers,
    updateSpeaker,
    clickupStatusOrder,
    updateClickupStatusOrder,
    clickupApiKey,
    refreshAllClickupStatuses,
    canUserEdit
  } = useDashboard();
  const [isSyncing, setIsSyncing] = useState(false);
  const [openDropdownStatus, setOpenDropdownStatus] = useState<string | null>(null);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const clickupStatusList = React.useMemo(() => {
    const map = new Map<string, { label: string; count: number; color: string }>();
    const allItems = [
      ...productItems,
      ...dailyIssues,
      ...studentProjects,
      ...studentMeetings,
      ...contentItems,
      ...planItems
    ];

    allItems.forEach((item: any) => {
      const raw = String(item?.clickupStatus || '').trim();
      if (!raw) return;
      const key = raw.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          label: raw,
          count: 1,
          color: getClickupStatusBadgeColor(raw)
        });
      }
    });

    const orderMap = new Map<string, number>();
    clickupStatusOrder.forEach((st, idx) => orderMap.set(st.toLowerCase(), idx));

    return Array.from(map.values()).sort((a, b) => {
      const idxA = orderMap.get(a.label.toLowerCase());
      const idxB = orderMap.get(b.label.toLowerCase());
      if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
      if (idxA !== undefined) return -1;
      if (idxB !== undefined) return 1;
      return b.count - a.count || a.label.localeCompare(b.label);
    });
  }, [productItems, dailyIssues, studentProjects, studentMeetings, contentItems, planItems, clickupStatusOrder]);

  const handleDropRow = (targetIndex: number) => {
    if (!canUserEdit || draggedIdx === null || draggedIdx === targetIndex) {
      setDraggedIdx(null);
      setDragOverIdx(null);
      return;
    }
    const keys = clickupStatusList.map(item => item.label.toLowerCase());
    const [moved] = keys.splice(draggedIdx, 1);
    keys.splice(targetIndex, 0, moved);
    updateClickupStatusOrder(keys);
    setDraggedIdx(null);
    setDragOverIdx(null);
  };

  const isUserTagged = (speaker: ConfigSpeaker, statusLabel: string) => {
    const key = statusLabel.toLowerCase();
    return Array.isArray(speaker.allowedClickupStatuses) && speaker.allowedClickupStatuses.some(st => st.toLowerCase() === key);
  };

  const toggleUserForStatus = (speaker: ConfigSpeaker, statusLabel: string) => {
    if (!canUserEdit) return;
    const key = statusLabel.toLowerCase();
    const current = Array.isArray(speaker.allowedClickupStatuses) ? speaker.allowedClickupStatuses : [];
    const exists = current.some(st => st.toLowerCase() === key);
    const next = exists
      ? current.filter(st => st.toLowerCase() !== key)
      : [...current, statusLabel];
    updateSpeaker(speaker.id, { ...speaker, allowedClickupStatuses: next });
  };

  const handleSyncAll = async () => {
    if (isSyncing || !clickupApiKey) return;
    setIsSyncing(true);
    try {
      await refreshAllClickupStatuses();
    } finally {
      setIsSyncing(false);
    }
  };

  const actionButton = clickupApiKey && canUserEdit ? (
    <button
      onClick={handleSyncAll}
      disabled={isSyncing}
      className="btn btn-primary btn-sm"
    >
      <RefreshCw size={14} style={{ animation: isSyncing ? 'spin 1s linear infinite' : 'none' }} />
      {isSyncing ? 'Syncing...' : 'Sync from ClickUp'}
    </button>
  ) : null;

  return (
    <SectionCard
      icon={<Tag size={16} />}
      title="ClickUp Statuses"
      subtitle="Tag team members to ClickUp statuses — tagged users see matching tasks on their My Tasks page"
      actionButton={actionButton}
    >
      <table className="grid-table">
        <thead>
          <tr>
            {canUserEdit && <th style={{ width: 36 }}></th>}
            <th style={{ width: 200 }}>Label</th>
            <th>Tagged Users (My Tasks Access)</th>
            <th style={{ width: 100 }}>Tasks</th>
            <th style={{ width: 110 }}>Colour</th>
          </tr>
        </thead>
        <tbody>
          {clickupStatusList.length === 0 ? (
            <tr>
              <td colSpan={canUserEdit ? 5 : 4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}>
                No ClickUp statuses synced yet. Link a ClickUp task or run Sync from ClickUp.
              </td>
            </tr>
          ) : (
            clickupStatusList.map((s, rowIdx) => {
              const statusKey = s.label.toLowerCase();
              const taggedSpeakers = speakers.filter(sp => isUserTagged(sp, s.label));
              const isOpen = openDropdownStatus === statusKey;
              const isDragging = draggedIdx === rowIdx;
              const isDragOver = dragOverIdx === rowIdx && draggedIdx !== rowIdx;
              return (
                <tr
                  key={statusKey}
                  draggable={canUserEdit && !openDropdownStatus}
                  onDragStart={(e) => {
                    if (!canUserEdit) return;
                    setDraggedIdx(rowIdx);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', statusKey);
                  }}
                  onDragOver={(e) => {
                    if (!canUserEdit || draggedIdx === null) return;
                    e.preventDefault();
                    if (dragOverIdx !== rowIdx) setDragOverIdx(rowIdx);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropRow(rowIdx);
                  }}
                  onDragEnd={() => {
                    setDraggedIdx(null);
                    setDragOverIdx(null);
                  }}
                  style={{
                    position: 'relative',
                    zIndex: isOpen ? 30 : 1,
                    opacity: isDragging ? 0.45 : 1,
                    borderTop: isDragOver ? '2px solid var(--primary)' : undefined,
                    background: isDragOver ? 'rgba(123, 97, 255, 0.04)' : undefined,
                    transition: 'opacity 0.15s ease'
                  }}
                >
                  {canUserEdit && (
                    <td style={{ textAlign: 'center', cursor: 'grab', color: 'var(--text-muted)' }} title="Drag to reorder">
                      <GripVertical size={15} />
                    </td>
                  )}
                  <td>
                    <Badge color={s.color} label={s.label} />
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', position: 'relative' }}>
                      {taggedSpeakers.map(sp => (
                        <span
                          key={sp.id}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '2px 8px',
                            borderRadius: '999px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            background: 'rgba(123, 97, 255, 0.1)',
                            color: 'var(--primary)',
                            border: '1px solid rgba(123, 97, 255, 0.22)'
                          }}
                        >
                          {sp.name}
                          {canUserEdit && (
                            <button
                              type="button"
                              onClick={() => toggleUserForStatus(sp, s.label)}
                              title={`Remove ${sp.name}`}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: 'inherit',
                                cursor: 'pointer',
                                padding: 0,
                                display: 'inline-flex',
                                alignItems: 'center',
                                opacity: 0.75
                              }}
                            >
                              <X size={11} />
                            </button>
                          )}
                        </span>
                      ))}
                      {canUserEdit && (
                        <div style={{ position: 'relative' }}>
                          <button
                            type="button"
                            onClick={() => setOpenDropdownStatus(isOpen ? null : statusKey)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              background: 'var(--bg-secondary)',
                              color: 'var(--text-secondary)',
                              border: '1px dashed var(--border)',
                              cursor: 'pointer'
                            }}
                          >
                            <Plus size={11} /> {taggedSpeakers.length === 0 ? 'Tag Users' : 'Edit'}
                          </button>
                          {isOpen && (
                            <div
                              style={{
                                position: 'absolute',
                                top: 'calc(100% + 4px)',
                                left: 0,
                                zIndex: 100,
                                minWidth: '220px',
                                maxHeight: '240px',
                                overflowY: 'auto',
                                background: 'var(--panel-bg)',
                                border: '1px solid var(--border)',
                                borderRadius: '8px',
                                boxShadow: 'var(--shadow)',
                                padding: '6px'
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 6px 6px', borderBottom: '1px solid var(--border)', marginBottom: '4px' }}>
                                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                                  Tag Users ({s.label})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setOpenDropdownStatus(null)}
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0 }}
                                >
                                  <X size={12} />
                                </button>
                              </div>
                              {speakers.map(sp => {
                                const checked = isUserTagged(sp, s.label);
                                return (
                                  <label
                                    key={sp.id}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px',
                                      padding: '5px 6px',
                                      borderRadius: '6px',
                                      cursor: 'pointer',
                                      fontSize: '0.78rem',
                                      color: 'var(--text-primary)',
                                      background: checked ? 'rgba(123, 97, 255, 0.08)' : 'transparent'
                                    }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleUserForStatus(sp, s.label)}
                                      style={{ cursor: 'pointer' }}
                                    />
                                    <span style={{ flex: 1, fontWeight: checked ? 600 : 400 }}>{sp.name}</span>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                      {!canUserEdit && taggedSpeakers.length === 0 && (
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>No users tagged</span>
                      )}
                    </div>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                    {s.count} {s.count === 1 ? 'task' : 'tasks'}
                  </td>
                  <td>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 14, height: 14, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{s.color}</span>
                    </span>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </SectionCard>
  );
};

const ProgramsSection: React.FC = () => {
  const { 
    organizations, addOrganization, updateOrganization, deleteOrganization,
    categories, addCategory, updateCategory, deleteCategory,
    programs, addProgram, updateProgram, deleteProgram,
    cohorts, addCohort, updateCohort, deleteCohort, canUserEdit, confirm, alert
  } = useDashboard();

  const [activeOrganizationId, setActiveOrganizationId] = useState<string>('__all__');
  const [editingOrganizationId, setEditingOrganizationId] = useState<string | null>(null);
  const [organizationName, setOrganizationName] = useState('');
  const [showAddOrganization, setShowAddOrganization] = useState(false);
  const [newOrganizationName, setNewOrganizationName] = useState('');

  const [activeCategoryId, setActiveCategoryId] = useState<string>('__all__');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  // Program edit states
  const [editingProgramId, setEditingProgramId] = useState<string | null>(null);
  const [editProgramName, setEditProgramName] = useState('');
  const [newProgramName, setNewProgramName] = useState('');
  const [newProgramCategoryId, setNewProgramCategoryId] = useState('');
  const [showAddProgram, setShowAddProgram] = useState(false);

  // Cohort edit states
  const [editingCohortId, setEditingCohortId] = useState<string | null>(null);
  const [editCohortName, setEditCohortName] = useState('');
  
  // Adding cohort state
  const [addingCohortForProgramId, setAddingCohortForProgramId] = useState<string | null>(null);
  const [newCohortName, setNewCohortName] = useState('');

  // Local states for smooth drag and drop preview
  const [localPrograms, setLocalPrograms] = useState<ConfigProgram[]>([]);
  const [localCohorts, setLocalCohorts] = useState<ConfigCohort[]>([]);

  const [activeProgramId, setActiveProgramId] = useState<string | null>(null);
  const [programSearch, setProgramSearch] = useState('');
  const [cohortSearch, setCohortSearch] = useState('');

  // Dragging states
  const [draggedProgramId, setDraggedProgramId] = useState<string | null>(null);
  const [dragOverProgramId, setDragOverProgramId] = useState<string | null>(null);
  const [draggedCohortId, setDraggedCohortId] = useState<string | null>(null);
  const [dragOverCohortId, setDragOverCohortId] = useState<string | null>(null);

  // Sync with context
  useEffect(() => {
    if (!draggedProgramId) {
      const sortedProgs = [...programs].sort((a, b) => (a.order || 0) - (b.order || 0));
      setLocalPrograms(sortedProgs);
      if (sortedProgs.length > 0 && !activeProgramId) {
        setActiveProgramId(sortedProgs[0].id);
      }
    }
  }, [programs, draggedProgramId]);

  useEffect(() => {
    if (activeProgramId && localPrograms.length > 0 && !localPrograms.some(p => p.id === activeProgramId)) {
      setActiveProgramId(localPrograms[0].id);
    }
  }, [localPrograms, activeProgramId]);

  useEffect(() => {
    if (!draggedCohortId) {
      setLocalCohorts([...cohorts].sort((a, b) => (a.order || 0) - (b.order || 0)));
    }
  }, [cohorts, draggedCohortId]);

  // Program Drag Handlers
  const handleProgramDragStart = (e: React.DragEvent, id: string) => {
    setDraggedProgramId(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleProgramDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (dragOverProgramId !== targetId) {
      setDragOverProgramId(targetId);
    }
    if (!draggedProgramId || draggedProgramId === targetId) return;

    const dragIndex = localPrograms.findIndex(p => p.id === draggedProgramId);
    const targetIndex = localPrograms.findIndex(p => p.id === targetId);
    if (dragIndex === -1 || targetIndex === -1) return;

    const newList = [...localPrograms];
    const [draggedItem] = newList.splice(dragIndex, 1);
    newList.splice(targetIndex, 0, draggedItem);
    
    setLocalPrograms(newList);
  };

  const handleProgramDragEnd = () => {
    if (draggedProgramId) {
      localPrograms.forEach((p, index) => {
        if (p.order !== index) {
          updateProgram(p.id, { order: index });
        }
      });
      setDraggedProgramId(null);
    }
    setDragOverProgramId(null);
  };

  // Cohort Drag Handlers
  const handleCohortDragStart = (e: React.DragEvent, id: string) => {
    e.stopPropagation(); // prevent row drag
    setDraggedCohortId(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleCohortDragOver = (e: React.DragEvent, targetId: string, targetProgramId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragOverCohortId !== targetId) {
      setDragOverCohortId(targetId);
    }
    if (!draggedCohortId || draggedCohortId === targetId) return;

    const dragIndex = localCohorts.findIndex(c => c.id === draggedCohortId);
    const targetIndex = localCohorts.findIndex(c => c.id === targetId);
    if (dragIndex === -1 || targetIndex === -1) return;

    const newList = [...localCohorts];
    newList[dragIndex] = { ...newList[dragIndex], programId: targetProgramId };

    const [draggedItem] = newList.splice(dragIndex, 1);
    newList.splice(targetIndex, 0, draggedItem);
    
    setLocalCohorts(newList);
  };

  const handleCohortDragEnd = () => {
    if (draggedCohortId) {
      localCohorts.forEach((c, index) => {
        const original = cohorts.find(x => x.id === c.id);
        if (original && (original.order !== index || original.programId !== c.programId)) {
          updateCohort(c.id, { order: index, programId: c.programId });
        }
      });
      setDraggedCohortId(null);
    }
    setDragOverCohortId(null);
  };

  const handleCohortCellDragOver = (e: React.DragEvent, programId: string) => {
    e.preventDefault();
    if (!draggedCohortId) return;
    
    const dragIndex = localCohorts.findIndex(c => c.id === draggedCohortId);
    if (dragIndex === -1) return;
    
    const draggedCohort = localCohorts[dragIndex];
    if (draggedCohort.programId === programId) return;

    const newList = [...localCohorts];
    newList[dragIndex] = { ...draggedCohort, programId };
    setLocalCohorts(newList);
  };

  const startProgramEdit = (p: ConfigProgram) => {
    setEditingProgramId(p.id);
    setEditProgramName(p.name);
  };

  const saveProgramEdit = () => {
    if (!editProgramName.trim() || !editingProgramId) return;
    updateProgram(editingProgramId, { name: editProgramName.trim() });
    setEditingProgramId(null);
  };

  const handleAddProgram = () => {
    if (!newProgramName.trim()) return;
    const categoryPrograms = programs.filter(p => (p.categoryId || '') === newProgramCategoryId);
    addProgram({ id: `prog-${Date.now()}`, name: newProgramName.trim(), categoryId: newProgramCategoryId, order: categoryPrograms.length });
    setNewProgramName('');
    setNewProgramCategoryId('');
    setShowAddProgram(false);
  };

  const startCohortEdit = (c: ConfigCohort) => {
    setEditingCohortId(c.id);
    setEditCohortName(c.name);
  };

  const saveCohortEdit = () => {
    if (!editCohortName.trim() || !editingCohortId) return;
    updateCohort(editingCohortId, { name: editCohortName.trim() });
    setEditingCohortId(null);
  };

  const handleAddCohort = (programId: string) => {
    if (!newCohortName.trim()) return;
    const programCohorts = cohorts.filter(c => c.programId === programId);
    addCohort({ id: `coh-${Date.now()}`, name: newCohortName.trim(), programId, order: programCohorts.length });
    setNewCohortName('');
    setAddingCohortForProgramId(null);
  };

  const sortedOrganizations: ConfigOrganization[] = [...organizations].sort((a, b) => (a.order || 0) - (b.order || 0));
  const activeOrgKey = activeOrganizationId === '__all__'
    ? null
    : activeOrganizationId === '__uncategorized__'
      ? ''
      : activeOrganizationId;

  const sortedCategories: ConfigCategory[] = [...categories]
    .filter(c => activeOrgKey === null || (c.organizationId || '') === activeOrgKey)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  const allSortedCategories: ConfigCategory[] = [...categories].sort((a, b) => (a.order || 0) - (b.order || 0));
  const activeCategoryKey = activeCategoryId === '__all__'
    ? null
    : activeCategoryId === '__uncategorized__'
      ? ''
      : activeCategoryId;
  const orgCategoryIds = new Set(sortedCategories.map(c => c.id));
  const filteredPrograms = localPrograms.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(programSearch.toLowerCase());
    if (!matchesSearch) return false;
    if (activeCategoryKey === null) {
      if (activeOrgKey === null) return true;
      return orgCategoryIds.has(p.categoryId || '');
    }
    return (p.categoryId || '') === activeCategoryKey;
  });

  const activeProgram = filteredPrograms.find(p => p.id === activeProgramId);
  const activeProgramCohorts = activeProgram 
    ? localCohorts.filter(c => c.programId === activeProgram.id && c.name.toLowerCase().includes(cohortSearch.toLowerCase()))
    : [];

  const orgNameExists = (name: string, excludeId?: string) => organizations.some(org =>
    org.id !== excludeId && org.name.trim().toLowerCase() === name.trim().toLowerCase()
  );

  const handleAddOrganization = async () => {
    const name = newOrganizationName.trim();
    if (!name) return;
    if (orgNameExists(name)) {
      await alert(`An organization named "${name}" already exists.`, 'Duplicate Organization', 'OK', 'warning');
      return;
    }
    const id = `org-${Date.now()}`;
    const saved = await addOrganization({ id, name, order: organizations.length, active: true });
    if (!saved) {
      await alert('The organization could not be saved. Verify that the name is unique.', 'Organization Not Saved', 'OK', 'danger');
      return;
    }
    setActiveOrganizationId(id);
    setActiveCategoryId('__all__');
    setActiveProgramId(null);
    setNewOrganizationName('');
    setShowAddOrganization(false);
  };

  const handleSaveOrganization = async (orgId: string) => {
    const name = organizationName.trim();
    if (!name) return;
    if (orgNameExists(name, orgId)) {
      await alert(`An organization named "${name}" already exists.`, 'Duplicate Organization', 'OK', 'warning');
      return;
    }
    const saved = await updateOrganization(orgId, { name });
    if (!saved) {
      await alert('The organization could not be renamed. Verify that the name is unique.', 'Organization Not Saved', 'OK', 'danger');
      return;
    }
    setEditingOrganizationId(null);
  };

  const categoryNameExists = (name: string, excludeId?: string) => categories.some(category =>
    category.id !== excludeId && category.name.trim().toLowerCase() === name.trim().toLowerCase()
  );

  const handleAddCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    if (categoryNameExists(name)) {
      await alert(`A category named "${name}" already exists.`, 'Duplicate Category', 'OK', 'warning');
      return;
    }
    const id = `cat-${Date.now()}`;
    const orgId = activeOrgKey && activeOrgKey !== '' ? activeOrgKey : '';
    const saved = await addCategory({ id, name, organizationId: orgId, order: categories.length, active: true });
    if (!saved) {
      await alert('The category could not be saved. Refresh the page and verify that the name is unique.', 'Category Not Saved', 'OK', 'danger');
      return;
    }
    setActiveCategoryId(id);
    setNewCategoryName('');
    setShowAddCategory(false);
  };

  const handleSaveCategory = async (categoryId: string) => {
    const name = categoryName.trim();
    if (!name) return;
    if (categoryNameExists(name, categoryId)) {
      await alert(`A category named "${name}" already exists.`, 'Duplicate Category', 'OK', 'warning');
      return;
    }
    const saved = await updateCategory(categoryId, { name });
    if (!saved) {
      await alert('The category could not be renamed. Refresh the page and verify that the name is unique.', 'Category Not Saved', 'OK', 'danger');
      return;
    }
    setEditingCategoryId(null);
  };

  const selectedCategoryObj = categories.find(c => c.id === activeCategoryId);

  return (
    <SectionCard
      icon={<Layers size={16} />}
      title="Organizations, Categories, Programs & Cohorts"
      subtitle="Manage the four-level academic hierarchy used to classify programs and student cohorts"
    >
      <div style={{ display: 'flex', gap: '1.15rem', minHeight: '450px', overflowX: 'auto' }}>
        {/* LEVEL 1: Organizations */}
        <div style={{ width: '190px', flexShrink: 0, borderRight: '1.5px solid var(--border)', paddingRight: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Organizations</span>
            {canUserEdit && <button onClick={() => setShowAddOrganization(true)} style={{ background: 'none', border: 0, color: 'var(--primary)', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600 }}><Plus size={12} /> Add</button>}
          </div>
          {showAddOrganization && (
            <div style={{ display: 'flex', gap: 4 }}>
              <input autoFocus className="config-input" placeholder="Org name" value={newOrganizationName} onChange={e => setNewOrganizationName(e.target.value)} onKeyDown={e => {
                if (e.key === 'Enter') void handleAddOrganization();
                if (e.key === 'Escape') setShowAddOrganization(false);
              }} style={{ minWidth: 0, width: '100%', padding: '5px 7px' }} />
              <IconBtn onClick={() => { void handleAddOrganization(); }} success title="Add"><Check size={11} /></IconBtn>
            </div>
          )}
          {[
            { id: '__all__', name: 'All Categories', active: true } as ConfigOrganization,
            ...sortedOrganizations,
            { id: '__uncategorized__', name: 'Unassigned', active: true } as ConfigOrganization
          ].map(org => {
            const isAll = org.id === '__all__';
            const isUncat = org.id === '__uncategorized__';
            const isVirtual = isAll || isUncat;
            const selected = activeOrganizationId === org.id;
            const count = isAll
              ? categories.length
              : categories.filter(c => (c.organizationId || '') === (isUncat ? '' : org.id)).length;
            return <div key={org.id} onClick={() => {
              setActiveOrganizationId(org.id);
              setActiveCategoryId('__all__');
              const matchingCats = new Set(
                categories.filter(c => isAll || (c.organizationId || '') === (isUncat ? '' : org.id)).map(c => c.id)
              );
              const firstProg = localPrograms.find(p => isAll || matchingCats.has(p.categoryId || ''));
              setActiveProgramId(firstProg?.id || null);
            }} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 9px', borderRadius: 8, cursor: 'pointer', background: selected ? 'var(--primary-glow)' : 'transparent', border: `1px solid ${selected ? 'var(--primary)' : 'transparent'}` }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                {editingOrganizationId === org.id ? <input autoFocus className="config-input" value={organizationName} onClick={e => e.stopPropagation()} onChange={e => setOrganizationName(e.target.value)} onKeyDown={e => {
                  if (e.key === 'Enter') void handleSaveOrganization(org.id);
                  if (e.key === 'Escape') setEditingOrganizationId(null);
                }} style={{ width: '100%', padding: '2px 5px' }} /> : <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{org.name}</span>}
              </div>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{count}</span>
              {canUserEdit && selected && !isVirtual && editingOrganizationId !== org.id && <>
                <IconBtn onClick={() => { setEditingOrganizationId(org.id); setOrganizationName(org.name); }} title="Rename"><Pencil size={10} /></IconBtn>
                <IconBtn onClick={async () => {
                  if (await confirm(`Delete organization "${org.name}"? Its categories will become Unassigned.`, 'Delete Organization')) {
                    deleteOrganization(org.id); setActiveOrganizationId('__uncategorized__'); setActiveCategoryId('__all__'); setActiveProgramId(null);
                  }
                }} danger title="Delete"><Trash2 size={10} /></IconBtn>
              </>}
            </div>;
          })}
        </div>

        {/* LEVEL 2: Categories */}
        <div style={{ width: '220px', flexShrink: 0, borderRight: '1.5px solid var(--border)', paddingRight: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Categories</span>
            {canUserEdit && <button onClick={() => setShowAddCategory(true)} style={{ background: 'none', border: 0, color: 'var(--primary)', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600 }}><Plus size={12} /> Add</button>}
          </div>
          {canUserEdit && selectedCategoryObj && sortedOrganizations.length > 0 && (
            <select
              className="config-input"
              value={selectedCategoryObj.organizationId || ''}
              onChange={(e) => {
                const orgId = e.target.value;
                void updateCategory(selectedCategoryObj.id, { organizationId: orgId });
                if (activeOrgKey !== null && orgId !== activeOrgKey) {
                  setActiveOrganizationId(orgId || '__uncategorized__');
                }
              }}
              title={`Move "${selectedCategoryObj.name}" to another organization`}
              style={{ padding: '4px 7px', fontSize: '0.74rem', width: '100%' }}
            >
              <option value="">Org: Unassigned</option>
              {sortedOrganizations.map(org => (
                <option key={org.id} value={org.id}>Org: {org.name}</option>
              ))}
            </select>
          )}
          {showAddCategory && (
            <div style={{ display: 'flex', gap: 4 }}>
              <input autoFocus className="config-input" placeholder="Category name" value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} onKeyDown={e => {
                if (e.key === 'Enter') void handleAddCategory();
                if (e.key === 'Escape') setShowAddCategory(false);
              }} style={{ minWidth: 0, width: '100%', padding: '5px 7px' }} />
              <IconBtn onClick={() => { void handleAddCategory(); }} success title="Add"><Check size={11} /></IconBtn>
            </div>
          )}
          {[
            { id: '__all__', name: 'All Programs', active: true } as ConfigCategory,
            ...sortedCategories,
            { id: '__uncategorized__', name: 'Uncategorized / Existing', active: true } as ConfigCategory
          ].map(category => {
            const isAll = category.id === '__all__';
            const isUncategorized = category.id === '__uncategorized__';
            const isVirtual = isAll || isUncategorized;
            const selected = activeCategoryId === category.id;
            const count = isAll
              ? (activeOrgKey === null ? programs.length : programs.filter(p => orgCategoryIds.has(p.categoryId || '')).length)
              : programs.filter(p => (p.categoryId || '') === (isUncategorized ? '' : category.id)).length;
            return <div key={category.id} onClick={() => {
              setActiveCategoryId(category.id);
              const first = localPrograms.find(p =>
                isAll
                  ? (activeOrgKey === null || orgCategoryIds.has(p.categoryId || ''))
                  : (p.categoryId || '') === (isUncategorized ? '' : category.id)
              );
              setActiveProgramId(first?.id || null);
            }} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 9px', borderRadius: 8, cursor: 'pointer', background: selected ? 'var(--primary-glow)' : 'transparent', border: `1px solid ${selected ? 'var(--primary)' : 'transparent'}` }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                {editingCategoryId === category.id ? <input autoFocus className="config-input" value={categoryName} onClick={e => e.stopPropagation()} onChange={e => setCategoryName(e.target.value)} onKeyDown={e => {
                  if (e.key === 'Enter') void handleSaveCategory(category.id);
                  if (e.key === 'Escape') setEditingCategoryId(null);
                }} style={{ width: '100%', padding: '2px 5px' }} /> : <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{category.name}</span>}
              </div>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{count}</span>
              {canUserEdit && selected && !isVirtual && editingCategoryId !== category.id && <>
                <IconBtn onClick={() => { setEditingCategoryId(category.id); setCategoryName(category.name); }} title="Rename"><Pencil size={10} /></IconBtn>
                <IconBtn onClick={async () => {
                  if (await confirm(`Delete category "${category.name}"? Its programs and cohorts will be moved to Uncategorized.`, 'Delete Category')) {
                    deleteCategory(category.id); setActiveCategoryId('__uncategorized__'); setActiveProgramId(null);
                  }
                }} danger title="Delete"><Trash2 size={10} /></IconBtn>
              </>}
            </div>;
          })}
        </div>
        
        {/* LEVEL 2: Programs Sidebar */}
        <div style={{
          width: '250px',
          flexShrink: 0,
          borderRight: '1.5px solid var(--border)',
          paddingRight: '1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
              Programs ({filteredPrograms.length})
            </span>
            {canUserEdit && !showAddProgram && (
              <button
                onClick={() => {
                  setShowAddProgram(true);
                  setNewProgramName('');
                  setNewProgramCategoryId(
                    activeCategoryId === '__all__' || activeCategoryId === '__uncategorized__' ? '' : activeCategoryId
                  );
                }}
                style={{
                  background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: '2px', fontSize: '0.75rem', fontWeight: 600, padding: 0
                }}
              >
                <Plus size={12} /> Add Program
              </button>
            )}
          </div>

          {/* Program Search input */}
          <input
            type="text"
            placeholder="Search programs..."
            className="config-input"
            style={{ padding: '6px 10px', fontSize: '0.8rem', width: '100%', marginBottom: '0.25rem' }}
            value={programSearch}
            onChange={e => setProgramSearch(e.target.value)}
          />

          {/* Add Program Inline Form */}
          {showAddProgram && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', background: 'var(--background)', padding: '6px', borderRadius: '8px', border: '1px solid var(--border)' }}>
              <select
                className="config-input"
                value={newProgramCategoryId}
                onChange={e => setNewProgramCategoryId(e.target.value)}
                style={{ padding: '4px 8px', fontSize: '0.75rem', width: '100%' }}
                title="Choose the category for this program"
              >
                <option value="">Uncategorized / Existing</option>
                {sortedCategories.map(category => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
              <div style={{ display: 'flex', gap: '4px' }}>
                <input
                  autoFocus
                  placeholder="Program name..."
                  className="config-input"
                  style={{ padding: '4px 8px', fontSize: '0.8rem', flex: 1 }}
                  value={newProgramName}
                  onChange={e => setNewProgramName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleAddProgram();
                    if (e.key === 'Escape') setShowAddProgram(false);
                  }}
                />
                <IconBtn onClick={handleAddProgram} success title="Add"><Check size={12} /></IconBtn>
                <IconBtn onClick={() => setShowAddProgram(false)} title="Cancel"><X size={12} /></IconBtn>
              </div>
            </div>
          )}

          {/* Programs Scrollable List */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem',
            maxHeight: '400px',
            overflowY: 'auto',
            paddingRight: '2px'
          }}>
            {filteredPrograms.map(p => {
              const count = localCohorts.filter(c => c.programId === p.id).length;
              const isSelected = p.id === activeProgramId;
              return (
                <div
                  key={p.id}
                  draggable={canUserEdit && !editingProgramId && !editingCohortId}
                  onDragStart={(e) => handleProgramDragStart(e, p.id)}
                  onDragOver={(e) => {
                    if (draggedCohortId) {
                      handleCohortCellDragOver(e, p.id);
                    } else {
                      handleProgramDragOver(e, p.id);
                    }
                  }}
                  onDragEnd={handleProgramDragEnd}
                  onClick={() => setActiveProgramId(p.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    background: isSelected ? 'var(--primary-glow)' : 'transparent',
                    border: `1.5px solid ${isSelected ? 'var(--primary)' : 'transparent'}`,
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    opacity: p.id === draggedProgramId ? 0.4 : 1,
                  }}
                  onMouseEnter={e => {
                    if (!isSelected) e.currentTarget.style.background = 'var(--background)';
                  }}
                  onMouseLeave={e => {
                    if (!isSelected) e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0, flex: 1 }}>
                    {canUserEdit && <GripVertical size={13} style={{ cursor: 'grab', opacity: 0.4, flexShrink: 0 }} />}
                    {editingProgramId === p.id ? (
                      <input
                        autoFocus
                        className="config-input"
                        style={{ padding: '2px 6px', fontSize: '0.8rem', width: '100%' }}
                        value={editProgramName}
                        onChange={e => setEditProgramName(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') saveProgramEdit();
                          if (e.key === 'Escape') setEditingProgramId(null);
                        }}
                        onClick={e => e.stopPropagation()}
                      />
                    ) : (
                      <span style={{
                        fontWeight: 600,
                        fontSize: '0.82rem',
                        color: isSelected ? 'var(--primary)' : 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        {p.name}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }} onClick={e => e.stopPropagation()}>
                    <span style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      background: isSelected ? 'var(--primary)' : 'var(--border)',
                      color: isSelected ? '#fff' : 'var(--text-muted)',
                      padding: '2px 6px',
                      borderRadius: '10px'
                    }}>
                      {count}
                    </span>

                    {/* Program quick edit/delete buttons */}
                    {!editingProgramId && isSelected && canUserEdit && (
                      <div style={{ display: 'flex', gap: '2px' }}>
                        <IconBtn onClick={() => startProgramEdit(p)} title="Rename"><Pencil size={11} /></IconBtn>
                        <IconBtn
                          onClick={async () => {
                            const programCohorts = localCohorts.filter(c => c.programId === p.id);
                            if (programCohorts.length > 0) {
                              await confirm(`"${p.name}" still has ${programCohorts.length} cohort(s). Reassign or delete those cohorts before deleting the program.`, 'Program Has Cohorts', 'OK', 'Cancel', 'warning');
                              return;
                            }
                            if (await confirm(`Delete program "${p.name}"? Existing meetings keep their legacy program value and are not deleted.`, 'Delete Program')) {
                              deleteProgram(p.id);
                            }
                          }}
                          danger title="Delete"
                        >
                          <Trash2 size={11} />
                        </IconBtn>
                      </div>
                    )}

                    {editingProgramId === p.id && (
                      <div style={{ display: 'flex', gap: '2px' }}>
                        <IconBtn onClick={saveProgramEdit} success title="Save"><Check size={11} /></IconBtn>
                        <IconBtn onClick={() => setEditingProgramId(null)} title="Cancel"><X size={11} /></IconBtn>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: Cohorts Canvas */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem', minWidth: 0 }}>
          {activeProgram ? (
            <>
              {/* Active Program Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1.5px solid var(--border)', paddingBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    {activeProgram.name} Cohorts
                  </h3>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Drag cohorts to sort, or hover a program in the sidebar to move them.
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {canUserEdit && (
                    <select
                      className="config-input"
                      value={activeProgram.categoryId || ''}
                      onChange={(e) => {
                        const categoryId = e.target.value;
                        updateProgram(activeProgram.id, { categoryId });
                        setActiveCategoryId(categoryId || '__uncategorized__');
                        setActiveProgramId(activeProgram.id);
                      }}
                      title="Move this program to another category"
                      style={{ padding: '5px 8px', fontSize: '0.75rem', width: '170px' }}
                    >
                      <option value="">Uncategorized</option>
                      {allSortedCategories.map(category => (
                        <option key={category.id} value={category.id}>{category.name}</option>
                      ))}
                    </select>
                  )}

                  {/* Cohort Search */}
                  <input
                    type="text"
                    placeholder="Search cohorts..."
                    className="config-input"
                    style={{ padding: '5px 10px', fontSize: '0.75rem', width: '150px' }}
                    value={cohortSearch}
                    onChange={e => setCohortSearch(e.target.value)}
                  />

                  {canUserEdit && (
                    <button
                      onClick={() => { setAddingCohortForProgramId(activeProgram.id); setNewCohortName(''); }}
                      className="btn btn-primary btn-sm"
                      style={{ padding: '5px 10px', fontSize: '0.75rem' }}
                    >
                      <Plus size={12} /> Add Cohort
                    </button>
                  )}
                </div>
              </div>

              {/* Add Cohort Inline Input */}
              {addingCohortForProgramId === activeProgram.id && (
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', background: 'var(--background)', padding: '8px', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <input
                    autoFocus
                    placeholder="Enter cohort name..."
                    className="config-input"
                    style={{ padding: '5px 10px', fontSize: '0.8rem', flex: 1 }}
                    value={newCohortName}
                    onChange={e => setNewCohortName(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') handleAddCohort(activeProgram.id);
                      if (e.key === 'Escape') setAddingCohortForProgramId(null);
                    }}
                  />
                  <IconBtn onClick={() => handleAddCohort(activeProgram.id)} success title="Add"><Check size={12} /></IconBtn>
                  <IconBtn onClick={() => setAddingCohortForProgramId(null)} title="Cancel"><X size={12} /></IconBtn>
                </div>
              )}

              {/* Cohorts Grid List */}
              {activeProgramCohorts.length === 0 ? (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1.5px dashed var(--border)', borderRadius: '12px', padding: '2rem' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    No cohorts found. Click "Add Cohort" to create one.
                  </span>
                </div>
              ) : (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                  gap: '0.75rem',
                  maxHeight: '380px',
                  overflowY: 'auto',
                  alignContent: 'start',
                  padding: '2px'
                }}>
                  {activeProgramCohorts.map(c => (
                    <div
                      key={c.id}
                      draggable={canUserEdit && !editingCohortId && !editingProgramId}
                      onDragStart={(e) => handleCohortDragStart(e, c.id)}
                      onDragOver={(e) => handleCohortDragOver(e, c.id, activeProgram.id)}
                      onDragEnd={handleCohortDragEnd}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        background: 'var(--background)',
                        border: c.id === dragOverCohortId 
                          ? '1.5px solid var(--primary)' 
                          : `1px solid ${c.active !== false ? 'var(--border)' : 'rgba(239,68,68,0.25)'}`,
                        borderRadius: '8px',
                        padding: '10px 12px',
                        transition: 'all 0.15s',
                        opacity: c.id === draggedCohortId ? 0.4 : (c.active !== false ? 1 : 0.7),
                        cursor: 'grab',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                      }}
                    >
                      {/* Active Toggle */}
                      <label
                        title={c.active !== false ? 'Active — click to deactivate' : 'Inactive — click to activate'}
                        style={{ display: 'flex', alignItems: 'center', cursor: canUserEdit ? 'pointer' : 'default', userSelect: 'none', flexShrink: 0 }}
                        onClick={e => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={c.active !== false}
                          onChange={() => canUserEdit && updateCohort(c.id, { active: c.active === false })}
                          disabled={!canUserEdit}
                          style={{ display: 'none' }}
                        />
                        <span style={{
                          display: 'inline-flex', alignItems: 'center',
                          width: 32, height: 16, borderRadius: 8,
                          background: c.active !== false ? 'var(--primary)' : 'var(--text-muted)',
                          position: 'relative',
                          transition: 'background 0.2s',
                        }}>
                          <span style={{
                            position: 'absolute',
                            left: c.active !== false ? 18 : 2,
                            width: 12, height: 12,
                            borderRadius: '50%',
                            background: '#fff',
                            transition: 'left 0.2s',
                          }} />
                        </span>
                      </label>

                      {canUserEdit && <GripVertical size={11} style={{ opacity: 0.4, cursor: 'grab', flexShrink: 0 }} />}

                      {/* Cohort Name */}
                      <div style={{ flex: 1, minWidth: 0 }} onClick={e => e.stopPropagation()}>
                        {editingCohortId === c.id ? (
                          <input
                            autoFocus
                            className="config-input"
                            style={{ padding: '2px 6px', fontSize: '0.8rem', width: '100%' }}
                            value={editCohortName}
                            onChange={e => setEditCohortName(e.target.value)}
                            onKeyDown={e => {
                              if (e.key === 'Enter') saveCohortEdit();
                              if (e.key === 'Escape') setEditingCohortId(null);
                            }}
                          />
                        ) : (
                          <span style={{
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            color: c.active !== false ? 'var(--text-primary)' : 'var(--text-muted)',
                            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                          }}>
                            {c.name}
                          </span>
                        )}
                      </div>

                      {/* Cohort actions */}
                      <div style={{ display: 'flex', gap: '2px', flexShrink: 0 }} onClick={e => e.stopPropagation()}>
                        {editingCohortId === c.id ? (
                          <>
                            <IconBtn onClick={saveCohortEdit} success title="Save"><Check size={11} /></IconBtn>
                            <IconBtn onClick={() => setEditingCohortId(null)} title="Cancel"><X size={11} /></IconBtn>
                          </>
                        ) : (
                          <>
                            {canUserEdit && <IconBtn onClick={() => startCohortEdit(c)} title="Rename"><Pencil size={11} /></IconBtn>}
                            {canUserEdit && <IconBtn onClick={() => deleteCohort(c.id)} danger title="Delete"><Trash2 size={11} /></IconBtn>}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1.5px dashed var(--border)', borderRadius: '12px', padding: '2rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                Select a program from the sidebar to view and manage its cohorts.
              </span>
            </div>
          )}
        </div>
      </div>
    </SectionCard>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// CLICKUP INTEGRATION SECTION
// ═══════════════════════════════════════════════════════════════════════════════
const ClickupSettingsSection: React.FC = () => {
  const { clickupApiKey, setClickupApiKey, syncClickupTask, registerClickupWebhook, checkClickupWebhookStatus, refreshAllClickupStatuses, canUserEdit } = useDashboard();
  const [apiKeyInput, setApiKeyInput] = useState(clickupApiKey);
  const [showKey, setShowKey] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  // Bulk status fetch states
  const [isBulkSyncing, setIsBulkSyncing] = useState(false);
  const [bulkSyncResult, setBulkSyncResult] = useState<{
    success: boolean;
    totalScanned: number;
    updatedCount: number;
    error?: string;
  } | null>(null);

  const handleBulkFetchStatus = async () => {
    if (!canUserEdit || isBulkSyncing || !apiKeyInput.trim()) return;
    setIsBulkSyncing(true);
    setBulkSyncResult(null);
    try {
      if (apiKeyInput.trim() !== clickupApiKey) {
        setClickupApiKey(apiKeyInput.trim());
      }
      const res = await refreshAllClickupStatuses();
      setBulkSyncResult(res);
    } catch (err: any) {
      setBulkSyncResult({
        success: false,
        totalScanned: 0,
        updatedCount: 0,
        error: err.message || 'Failed to fetch ClickUp statuses.'
      });
    } finally {
      setIsBulkSyncing(false);
    }
  };

  // Webhook states
  const [webhookStatus, setWebhookStatus] = useState<'loading' | 'registered' | 'unregistered'>('loading');
  const [isRegisteringWebhook, setIsRegisteringWebhook] = useState(false);
  const [webhookResult, setWebhookResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const handleRegisterWebhook = async () => {
    if (!canUserEdit || isRegisteringWebhook) return;
    setIsRegisteringWebhook(true);
    setWebhookResult(null);
    try {
      setClickupApiKey(apiKeyInput.trim());

      const res = await registerClickupWebhook();
      if (res.success) {
        setWebhookStatus('registered');
        setWebhookResult({
          success: true,
          message: 'Webhook registered successfully! ClickUp status changes will now sync instantly.'
        });
      } else {
        setWebhookResult({
          success: false,
          message: res.error || 'Failed to register webhook. Note: webhooks require a public URL (e.g. deployed site or ngrok proxy).'
        });
      }
    } catch (err: any) {
      setWebhookResult({
        success: false,
        message: err.message || 'An error occurred during webhook setup.'
      });
    } finally {
      setIsRegisteringWebhook(false);
    }
  };

  React.useEffect(() => {
    const fetchWebhookStatus = async () => {
      if (!clickupApiKey.trim()) {
        setWebhookStatus('unregistered');
        return;
      }
      setWebhookStatus('loading');
      try {
        const res = await checkClickupWebhookStatus();
        if (res.success && res.registered) {
          setWebhookStatus('registered');
        } else {
          setWebhookStatus('unregistered');
        }
      } catch (e) {
        setWebhookStatus('unregistered');
      }
    };
    fetchWebhookStatus();
  }, [clickupApiKey]);

  // Sync local input with database value when loaded
  React.useEffect(() => {
    setApiKeyInput(clickupApiKey);
  }, [clickupApiKey]);

  // Test states
  const [testLink, setTestLink] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
    status?: string;
  } | null>(null);

  const handleSave = () => {
    if (!canUserEdit) return;
    setClickupApiKey(apiKeyInput.trim());
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const handleTest = async () => {
    if (!testLink.trim() || !canUserEdit) return;
    setIsTesting(true);
    setTestResult(null);
    try {
      // Temporarily save first to context so it can be tested
      setClickupApiKey(apiKeyInput.trim());
      
      const res = await syncClickupTask(testLink.trim());
      if (res) {
        setTestResult({
          success: true,
          message: `Successfully connected! Task status is:`,
          status: res.status
        });
      } else {
        setTestResult({
          success: false,
          message: 'Failed to fetch status. Check your API key or task ID (note that CORS restrictions may block browser requests).'
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'An error occurred during verification.'
      });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <SectionCard
      icon={<Key size={16} />}
      title="ClickUp Settings"
      subtitle="Configure your ClickUp API credentials to pull task status automatically"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '680px' }}>
        
        {/* Credentials Form */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Personal API Key
          </label>
          <div style={{ display: 'flex', gap: '0.5rem', position: 'relative', alignItems: 'center' }}>
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKeyInput}
              onChange={e => setApiKeyInput(e.target.value)}
              placeholder="pk_..."
              disabled={!canUserEdit}
              className="config-input"
              style={{
                paddingRight: '40px',
                opacity: canUserEdit ? 1 : 0.6,
              }}
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              disabled={!canUserEdit}
              style={{
                position: 'absolute',
                right: '10px',
                background: 'none',
                border: 'none',
                cursor: canUserEdit ? 'pointer' : 'default',
                color: 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                padding: '4px',
              }}
              title={showKey ? "Hide API Key" : "Show API Key"}
            >
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Get your token from ClickUp: <strong>Settings &gt; Apps &gt; API Token</strong> (generate a personal token).
          </p>
        </div>

        <div>
          <button
            onClick={handleSave}
            disabled={!canUserEdit}
            className="btn btn-primary btn-sm"
            style={{
              opacity: canUserEdit ? 1 : 0.5,
              background: isSaved ? '#10b981' : undefined
            }}
          >
            {isSaved ? <Check size={14} /> : null}
            {isSaved ? 'Saved Settings!' : 'Save Credentials'}
          </button>
        </div>

        {/* Test Connection */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1.5rem', marginTop: '0.5rem' }}>
          <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Test Connection
          </h4>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '0 0 1rem 0' }}>
            Enter a ClickUp Task URL or ID to verify the key.
          </p>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              value={testLink}
              onChange={e => setTestLink(e.target.value)}
              placeholder="e.g., https://app.clickup.com/t/86ay8h4v9 or 86ay8h4v9"
              disabled={!canUserEdit}
              className="config-input"
              style={{
                opacity: canUserEdit ? 1 : 0.6,
              }}
              onKeyDown={e => { if (e.key === 'Enter') handleTest(); }}
            />
            <button
              onClick={handleTest}
              disabled={!canUserEdit || isTesting || !testLink.trim() || !apiKeyInput.trim()}
              className="btn btn-secondary btn-sm"
              style={{
                whiteSpace: 'nowrap',
                opacity: (!canUserEdit || isTesting || !testLink.trim() || !apiKeyInput.trim()) ? 0.5 : 1,
              }}
            >
              {isTesting ? <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> : 'Verify'}
            </button>
          </div>

          {testResult && (
            <div
              style={{
                marginTop: '1rem',
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                border: `1px solid ${testResult.success ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
                background: testResult.success ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.8rem',
              }}
            >
              {testResult.success ? (
                <Check size={16} style={{ color: '#10b981', flexShrink: 0 }} />
              ) : (
                <AlertCircle size={16} style={{ color: 'var(--danger)', flexShrink: 0 }} />
              )}
              <div style={{ color: testResult.success ? 'var(--text-primary)' : 'var(--danger)' }}>
                {testResult.message}
                {testResult.status && (
                  <span
                    style={{
                      marginLeft: '0.5rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      background: 'rgba(59,130,246,0.15)',
                      color: '#3b82f6',
                      border: '1px solid rgba(59,130,246,0.3)',
                      textTransform: 'uppercase',
                    }}
                  >
                    {testResult.status}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bulk Fetch Task Statuses */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1.5rem', marginTop: '0.5rem' }}>
          <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Fetch All Task Statuses
          </h4>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '0 0 1rem 0' }}>
            Scan all linked tasks across Products, Sprints, Student Projects, Meetings, and Daily Issues to fetch and update live ClickUp statuses.
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              onClick={handleBulkFetchStatus}
              disabled={!canUserEdit || isBulkSyncing || !apiKeyInput.trim()}
              className="btn btn-primary btn-sm"
              style={{
                opacity: (!canUserEdit || isBulkSyncing || !apiKeyInput.trim()) ? 0.6 : 1,
              }}
            >
              <RefreshCw size={14} style={{ animation: isBulkSyncing ? 'spin 1s linear infinite' : 'none' }} />
              {isBulkSyncing ? 'Fetching All Statuses...' : 'Fetch All Current Statuses'}
            </button>
          </div>

          {bulkSyncResult && (
            <div
              style={{
                marginTop: '1rem',
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                border: `1px solid ${bulkSyncResult.success ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
                background: bulkSyncResult.success ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.8rem',
              }}
            >
              {bulkSyncResult.success ? (
                <Check size={16} style={{ color: '#10b981', flexShrink: 0 }} />
              ) : (
                <AlertCircle size={16} style={{ color: 'var(--danger)', flexShrink: 0 }} />
              )}
              <div style={{ color: bulkSyncResult.success ? 'var(--text-primary)' : 'var(--danger)' }}>
                {bulkSyncResult.success ? (
                  <span>
                    Successfully synchronized! Scanned <strong>{bulkSyncResult.totalScanned}</strong> linked task(s) and updated <strong>{bulkSyncResult.updatedCount}</strong> item(s).
                  </span>
                ) : (
                  <span>{bulkSyncResult.error || 'Failed to fetch ClickUp statuses.'}</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Real-time Webhooks */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1.5rem', marginTop: '0.5rem' }}>
          <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Real-Time Sync (Webhooks)
          </h4>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '0 0 1rem 0' }}>
            Register webhooks to receive real-time updates directly from ClickUp.
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              onClick={handleRegisterWebhook}
              disabled={!canUserEdit || isRegisteringWebhook || webhookStatus === 'loading' || !apiKeyInput.trim() || webhookStatus === 'registered'}
              className="btn btn-secondary btn-sm"
              style={{
                opacity: (!canUserEdit || isRegisteringWebhook || webhookStatus === 'loading' || !apiKeyInput.trim() || webhookStatus === 'registered') ? 0.8 : 1,
              }}
            >
              {isRegisteringWebhook || webhookStatus === 'loading' ? (
                <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} />
              ) : webhookStatus === 'registered' ? (
                <Check size={14} />
              ) : (
                <Zap size={14} />
              )}
              {isRegisteringWebhook ? 'Registering...' : webhookStatus === 'loading' ? 'Checking Status...' : webhookStatus === 'registered' ? 'Connected Successfully!' : 'Setup Webhook'}
            </button>

            {webhookStatus === 'registered' && (
              <span style={{ fontSize: '0.75rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                <Check size={14} /> Active
              </span>
            )}
          </div>

          {webhookResult && (
            <div
              style={{
                marginTop: '1rem',
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                border: `1px solid ${webhookResult.success ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
                background: webhookResult.success ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.8rem',
              }}
            >
              {webhookResult.success ? (
                <Check size={16} style={{ color: '#10b981', flexShrink: 0 }} />
              ) : (
                <AlertCircle size={16} style={{ color: 'var(--danger)', flexShrink: 0 }} />
              )}
              <div style={{ color: webhookResult.success ? 'var(--text-primary)' : 'var(--danger)' }}>
                {webhookResult.message}
              </div>
            </div>
          )}
        </div>

      </div>
    </SectionCard>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// FORM BUILDER SECTION
// ═══════════════════════════════════════════════════════════════════════════════
const OptionsInput: React.FC<{
  options: string[];
  onChange: (options: string[]) => void;
  disabled?: boolean;
}> = ({ options, onChange, disabled }) => {
  const [inputValue, setInputValue] = React.useState((options || []).join(', '));

  React.useEffect(() => {
    const currentParsed = inputValue.split(',').map(s => s.trim()).filter(Boolean);
    if (JSON.stringify(currentParsed) !== JSON.stringify(options || [])) {
      setInputValue((options || []).join(', '));
    }
  }, [options]);

  return (
    <input
      type="text"
      placeholder="e.g. Good, Neutral, Poor (comma separated)"
      value={inputValue}
      disabled={disabled}
      onChange={e => {
        const val = e.target.value;
        setInputValue(val);
        const parsed = val.split(',').map(s => s.trim()).filter(Boolean);
        onChange(parsed);
      }}
      style={{
        flex: 1,
        padding: '4px 8px',
        background: 'var(--panel-bg)',
        border: '1.5px solid var(--border-light)',
        borderRadius: '6px',
        color: 'var(--text-primary)',
        fontSize: '0.75rem',
        outline: 'none'
      }}
    />
  );
};

// ─── Local Rule-Based Fallback Parser ──────────────────────────────────────────
const fallbackParseQuestionnaire = (rawText: string, _category: string): { title?: string; description?: string; fields: FeedbackFormField[] } => {
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) return { fields: [] };

  let title = '';
  let description = '';
  const parsedFields: FeedbackFormField[] = [];

  let currentField: Partial<FeedbackFormField> | null = null;
  const currentOptions: string[] = [];

  const finalizeField = () => {
    if (currentField && currentField.label) {
      let finalType: FeedbackFormField['type'] = currentField.type || 'text';
      if (currentOptions.length > 0 && (finalType === 'text' || finalType === 'textarea')) {
        finalType = 'select';
      }
      parsedFields.push({
        id: currentField.id || `field-${Date.now()}-${parsedFields.length}`,
        label: currentField.label,
        type: finalType,
        required: currentField.required !== false,
        placeholder: currentField.placeholder || '',
        options: currentOptions.length > 0 ? [...currentOptions] : (currentField.options || []),
        order: parsedFields.length
      });
    }
    currentField = null;
    currentOptions.length = 0;
  };

  const questionRegex = /^(\d+[\.\)]|Q\d+[:\.]?|\*|\-|\•)\s*(.+)/i;
  const optionRegex = /^([a-zA-Z][\.\)]|\-|\•|\[\s*\]|\(\s*\))\s*(.+)/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (i === 0 && !line.match(questionRegex) && !line.match(optionRegex) && lines.length > 1 && !line.includes('?')) {
      title = line.replace(/^[#\s]+/, '').replace(/^title:\s*/i, '');
      continue;
    }

    if (i === 1 && !line.match(questionRegex) && !line.match(optionRegex) && lines.length > 2 && title && !line.includes('?')) {
      description = line.replace(/^description:\s*/i, '').replace(/^instructions:\s*/i, '');
      continue;
    }

    const qMatch = line.match(questionRegex);
    if (qMatch) {
      finalizeField();
      let label = qMatch[2].trim();
      const lower = label.toLowerCase();
      let type: FeedbackFormField['type'] = 'text';

      if (lower.includes('rate') || lower.includes('rating') || lower.includes('scale 1-5') || lower.includes('1 to 5') || lower.includes('1-10') || lower.includes('stars') || lower.includes('satisfaction')) {
        type = 'rating';
      } else if (lower.includes('explain') || lower.includes('feedback') || lower.includes('suggestions') || lower.includes('comments') || lower.includes('why') || lower.includes('describe') || lower.includes('what went well') || lower.includes('improvements') || lower.includes('detailed')) {
        type = 'textarea';
      } else if (lower.includes('select all') || lower.includes('check all') || lower.includes('checkbox')) {
        type = 'checkbox';
      } else if (lower.includes('choose one') || lower.includes('select one') || lower.includes('option')) {
        type = 'select';
      }

      const isRequired = !lower.includes('(optional)') && !lower.includes('optional');
      label = label.replace(/\s*\(optional\)\s*/i, '').trim();

      currentField = {
        id: `field-${Date.now()}-${parsedFields.length + 1}`,
        label,
        type,
        required: isRequired,
        options: []
      };
      continue;
    }

    const optMatch = line.match(optionRegex);
    if (optMatch && currentField) {
      const optText = optMatch[2].trim();
      if (optText) {
        currentOptions.push(optText);
      }
      continue;
    }

    if (currentField) {
      if (line.includes(',') || line.includes('/') || line.includes('|')) {
        const parts = line.split(/[,/|]/).map(p => p.trim()).filter(Boolean);
        if (parts.length > 1) {
          currentOptions.push(...parts);
          continue;
        }
      }
    } else {
      finalizeField();
      currentField = {
        id: `field-${Date.now()}-${parsedFields.length + 1}`,
        label: line,
        type: line.toLowerCase().includes('rate') ? 'rating' : (line.length > 60 ? 'textarea' : 'text'),
        required: true,
        options: []
      };
    }
  }

  finalizeField();
  return { title, description, fields: parsedFields };
};

// ─── AI Questionnaire Generator Modal ──────────────────────────────────────────
export const AIQuestionnaireModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  category: 'admin-calls' | 'ama-meetings' | 'student-projects';
  categoryLabel: string;
  hasExistingFields: boolean;
  onApply: (data: { title?: string; description?: string; fields: FeedbackFormField[]; mode: 'replace' | 'append' }) => void;
}> = ({ isOpen, onClose, category, categoryLabel, hasExistingFields, onApply }) => {
  const { geminiModel, currentUser } = useDashboard();
  const [inputText, setInputText] = useState('');
  const [selectedModel, setSelectedModel] = useState(geminiModel || 'gemini-1.5-flash-latest');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<string | null>(null);

  // Parsed Output State
  const [parsedTitle, setParsedTitle] = useState('');
  const [parsedDesc, setParsedDesc] = useState('');
  const [applyTitleDesc, setApplyTitleDesc] = useState(true);
  const [parsedFields, setParsedFields] = useState<FeedbackFormField[]>([]);
  const [applyMode, setApplyMode] = useState<'replace' | 'append'>(hasExistingFields ? 'replace' : 'replace');

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setSuccessInfo(null);
      setSelectedModel(geminiModel || 'gemini-1.5-flash-latest');
      if (hasExistingFields) {
        setApplyMode('replace');
      }
    }
  }, [isOpen, geminiModel, hasExistingFields]);

  if (!isOpen) return null;

  const handleGenerateAI = async () => {
    if (!inputText.trim()) {
      setError('Please paste your questionnaire content first.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setSuccessInfo(null);

    try {
      const headers: Record<string, string> = {};
      if (currentUser?.id) {
        headers['x-user-id'] = currentUser.id;
      }

      const response = await fetch('/api/data?action=ai-generate-questionnaire', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers
        },
        body: JSON.stringify({
          data: {
            text: inputText,
            category,
            model: selectedModel
          }
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({ error: 'Network error' }));
        if (errData.error && (errData.error.includes('API Key') || errData.error.includes('Unauthorized') || response.status === 400 || response.status === 401)) {
          console.warn('Falling back to local rule-based questionnaire parser:', errData.error);
          const localResult = fallbackParseQuestionnaire(inputText, category);
          if (localResult.fields.length > 0) {
            setParsedFields(localResult.fields);
            if (localResult.title) setParsedTitle(localResult.title);
            if (localResult.description) setParsedDesc(localResult.description);
            setSuccessInfo(`Parsed ${localResult.fields.length} questions using intelligent local parser (${errData.error}).`);
            return;
          }
        }
        throw new Error(errData.error || 'Failed to generate questionnaire with AI');
      }

      const resData = await response.json();
      if (resData.success && resData.result) {
        const { title, description, fields } = resData.result;
        if (Array.isArray(fields) && fields.length > 0) {
          setParsedFields(fields);
          if (title) setParsedTitle(title);
          if (description) setParsedDesc(description);
          setSuccessInfo(`Successfully extracted ${fields.length} questions! All original questions were strictly preserved.`);
        } else {
          throw new Error('AI could not identify questions from the provided text. Please check the text format.');
        }
      } else {
        throw new Error(resData.error || 'Invalid AI response structure');
      }
    } catch (err: any) {
      console.error('AI Questionnaire generation error:', err);
      const localResult = fallbackParseQuestionnaire(inputText, category);
      if (localResult.fields.length > 0) {
        setParsedFields(localResult.fields);
        if (localResult.title) setParsedTitle(localResult.title);
        if (localResult.description) setParsedDesc(localResult.description);
        setSuccessInfo(`Parsed ${localResult.fields.length} questions locally (${err.message}).`);
      } else {
        setError(err.message || 'Failed to generate questionnaire');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleLocalParse = () => {
    if (!inputText.trim()) {
      setError('Please paste your questionnaire content first.');
      return;
    }
    setError(null);
    const localResult = fallbackParseQuestionnaire(inputText, category);
    if (localResult.fields.length > 0) {
      setParsedFields(localResult.fields);
      if (localResult.title) setParsedTitle(localResult.title);
      if (localResult.description) setParsedDesc(localResult.description);
      setSuccessInfo(`Parsed ${localResult.fields.length} questions using rule-based parser.`);
    } else {
      setError('Could not extract any questions from the text.');
    }
  };

  const handleUpdateParsedField = (index: number, updated: Partial<FeedbackFormField>) => {
    const updatedFields = [...parsedFields];
    updatedFields[index] = { ...updatedFields[index], ...updated };
    setParsedFields(updatedFields);
  };

  const handleDeleteParsedField = (index: number) => {
    setParsedFields(parsedFields.filter((_, i) => i !== index).map((f, i) => ({ ...f, order: i })));
  };

  const handleConfirmApply = () => {
    if (parsedFields.length === 0) return;
    onApply({
      title: applyTitleDesc && parsedTitle ? parsedTitle : undefined,
      description: applyTitleDesc && parsedDesc ? parsedDesc : undefined,
      fields: parsedFields,
      mode: applyMode
    });
    onClose();
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 10005 }} onClick={onClose}>
      <div 
        className="modal-content" 
        onClick={e => e.stopPropagation()} 
        style={{ 
          maxWidth: '780px', 
          width: '95%', 
          maxHeight: '90vh',
          overflowY: 'auto',
          background: 'var(--panel-bg)',
          border: '1px solid var(--border)',
          borderRadius: '16px',
          boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
          padding: '1.75rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem'
        }}
      >
        {/* Modal Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '36px', height: '36px', borderRadius: '10px',
              background: 'linear-gradient(135deg, var(--primary), #8b5cf6)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', boxShadow: '0 4px 12px var(--primary-glow)'
            }}>
              <Sparkles size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                AI Questionnaire Creator & Parser
              </h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Create full feedback forms by pasting existing questions, surveys, or notes for {categoryLabel}.
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            style={{ 
              background: 'none', border: 'none', color: 'var(--text-muted)', 
              cursor: 'pointer', padding: '4px' 
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Strict Question Preservation Notice */}
        <div style={{
          background: 'rgba(99, 102, 241, 0.08)',
          border: '1px solid rgba(99, 102, 241, 0.25)',
          borderRadius: '10px',
          padding: '0.8rem 1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '10px'
        }}>
          <Shield size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <div style={{ fontSize: '0.78rem', color: 'var(--text-primary)', lineHeight: '1.4' }}>
            <strong>Exact Question Preservation Active:</strong> AI is strictly instructed to keep 100% of original questions without removing, condensing, or altering wording.
          </div>
        </div>

        {/* Input Text Area */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
              Paste Questionnaire Content / Document Text *
            </label>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Supports Google Docs, Notion, Word, or plain text
            </span>
          </div>
          <textarea
            rows={7}
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            placeholder={`Example content to paste:
Title: Weekly AMA Feedback Form
Description: Please share your honest rating and suggestions.

1. How would you rate the overall session content and delivery? (Rating 1-5)
2. What was the most valuable takeaway from today?
3. Which of the following topics would you like to see next?
   - System Design & Architecture
   - Microservices & Docker
   - Frontend Performance
4. Did the speaker answer all audience questions thoroughly? (Yes/No)
5. Any additional suggestions or topics for future meetings? (optional)`}
            style={{
              width: '100%',
              padding: '10px 12px',
              background: 'var(--background)',
              border: '1.5px solid var(--border-light)',
              borderRadius: '10px',
              color: 'var(--text-primary)',
              fontSize: '0.82rem',
              lineHeight: '1.5',
              outline: 'none',
              fontFamily: 'inherit',
              boxSizing: 'border-box',
              resize: 'vertical'
            }}
          />
        </div>

        {/* Controls Row: Model Selector + Generate Action */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              AI Model:
            </span>
            <select
              value={selectedModel}
              onChange={e => setSelectedModel(e.target.value)}
              style={{
                padding: '6px 10px',
                background: 'var(--background)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                color: 'var(--text-primary)',
                fontSize: '0.75rem',
                outline: 'none'
              }}
            >
              <option value="gemini-1.5-flash-latest">Gemini 1.5 Flash (Fast)</option>
              <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite</option>
              <option value="gemini-3.5-flash">Gemini 3.5 Flash</option>
              <option value="gemini-1.5-pro-latest">Gemini 1.5 Pro (Deep Reasoning)</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleLocalParse}
              type="button"
              style={{
                background: 'var(--background-alt)',
                border: '1px solid var(--border)',
                color: 'var(--text-secondary)',
                padding: '7px 12px',
                borderRadius: '8px',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px'
              }}
              title="Parse questions instantly using local rule-based parser without API"
            >
              <Zap size={13} /> Parse Locally
            </button>
            <button
              onClick={handleGenerateAI}
              disabled={isLoading || !inputText.trim()}
              type="button"
              style={{
                background: isLoading ? 'var(--text-muted)' : 'linear-gradient(135deg, var(--primary), #8b5cf6)',
                border: 'none',
                color: '#fff',
                padding: '7px 16px',
                borderRadius: '8px',
                fontSize: '0.78rem',
                fontWeight: 650,
                cursor: isLoading ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 12px var(--primary-glow)'
              }}
            >
              {isLoading ? (
                <>
                  <RefreshCw size={13} className="spin" /> Generating Questions...
                </>
              ) : (
                <>
                  <Sparkles size={13} /> Generate with AI
                </>
              )}
            </button>
          </div>
        </div>

        {/* Error / Success Notifications */}
        {error && (
          <div style={{
            padding: '8px 12px',
            borderRadius: '8px',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: 'var(--danger)',
            fontSize: '0.78rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <AlertCircle size={15} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {successInfo && (
          <div style={{
            padding: '8px 12px',
            borderRadius: '8px',
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            color: '#10b981',
            fontSize: '0.78rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <CheckCircle size={15} style={{ flexShrink: 0 }} />
            <span>{successInfo}</span>
          </div>
        )}

        {/* Preview of Extracted Questions */}
        {parsedFields.length > 0 && (
          <div style={{
            marginTop: '0.5rem',
            padding: '1.25rem',
            background: 'var(--background-alt)',
            border: '1.5px solid var(--primary)',
            borderRadius: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{
                  fontSize: '0.75rem', fontWeight: 750, padding: '3px 10px', borderRadius: '12px',
                  background: 'var(--primary)', color: '#fff'
                }}>
                  ✨ {parsedFields.length} {parsedFields.length === 1 ? 'Question' : 'Questions'} Ready
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Review & fine-tune questions before applying
                </span>
              </div>

              {hasExistingFields && (
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <label style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="applyMode"
                      checked={applyMode === 'replace'}
                      onChange={() => setApplyMode('replace')}
                    />
                    Replace Current Form
                  </label>
                  <label style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="applyMode"
                      checked={applyMode === 'append'}
                      onChange={() => setApplyMode('append')}
                    />
                    Append to Current Form
                  </label>
                </div>
              )}
            </div>

            {/* Title & Desc Fields */}
            {(parsedTitle || parsedDesc) && (
              <div style={{
                background: 'var(--background)',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid var(--border-light)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Extracted Form Details
                  </span>
                  <label style={{ fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: 'var(--text-muted)' }}>
                    <input
                      type="checkbox"
                      checked={applyTitleDesc}
                      onChange={e => setApplyTitleDesc(e.target.checked)}
                    />
                    Apply Title & Description to Form
                  </label>
                </div>
                {parsedTitle && (
                  <input
                    type="text"
                    value={parsedTitle}
                    onChange={e => setParsedTitle(e.target.value)}
                    placeholder="Form Title"
                    disabled={!applyTitleDesc}
                    style={{
                      width: '100%',
                      padding: '6px 10px',
                      background: 'var(--panel-bg)',
                      border: '1px solid var(--border)',
                      borderRadius: '6px',
                      color: 'var(--text-primary)',
                      fontSize: '0.8rem',
                      fontWeight: 650,
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                )}
                {parsedDesc && (
                  <input
                    type="text"
                    value={parsedDesc}
                    onChange={e => setParsedDesc(e.target.value)}
                    placeholder="Form Description"
                    disabled={!applyTitleDesc}
                    style={{
                      width: '100%',
                      padding: '6px 10px',
                      background: 'var(--panel-bg)',
                      border: '1px solid var(--border)',
                      borderRadius: '6px',
                      color: 'var(--text-primary)',
                      fontSize: '0.75rem',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                )}
              </div>
            )}

            {/* Questions list preview */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '280px', overflowY: 'auto' }}>
              {parsedFields.map((f, idx) => (
                <div
                  key={f.id || idx}
                  style={{
                    background: 'var(--background)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', width: '22px' }}>
                      #{idx + 1}
                    </span>
                    <input
                      type="text"
                      value={f.label}
                      onChange={e => handleUpdateParsedField(idx, { label: e.target.value })}
                      placeholder="Question text"
                      style={{
                        flex: 1,
                        padding: '6px 8px',
                        background: 'var(--panel-bg)',
                        border: '1px solid var(--border-light)',
                        borderRadius: '6px',
                        color: 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        outline: 'none'
                      }}
                    />
                    <select
                      value={f.type}
                      onChange={e => handleUpdateParsedField(idx, { type: e.target.value as any })}
                      style={{
                        padding: '6px 8px',
                        background: 'var(--panel-bg)',
                        border: '1px solid var(--border-light)',
                        borderRadius: '6px',
                        color: 'var(--text-primary)',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        outline: 'none'
                      }}
                    >
                      <option value="rating">Rating (1-5)</option>
                      <option value="text">Short Text</option>
                      <option value="textarea">Paragraph</option>
                      <option value="select">Dropdown</option>
                      <option value="checkbox">Multi-Select</option>
                    </select>

                    <label style={{ fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: 'var(--text-muted)' }}>
                      <input
                        type="checkbox"
                        checked={f.required}
                        onChange={e => handleUpdateParsedField(idx, { required: e.target.checked })}
                      />
                      Required
                    </label>

                    <button
                      onClick={() => handleDeleteParsedField(idx)}
                      type="button"
                      style={{
                        background: 'none', border: 'none', color: 'var(--danger)',
                        cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center'
                      }}
                      title="Remove Question"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  {(f.type === 'select' || f.type === 'checkbox') && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '30px' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Options:</span>
                      <OptionsInput
                        options={f.options || []}
                        onChange={opts => handleUpdateParsedField(idx, { options: opts })}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '0.5rem', borderTop: '1px solid var(--border-light)', paddingTop: '1rem' }}>
          <button
            onClick={onClose}
            type="button"
            style={{
              background: 'var(--background-alt)',
              border: '1px solid var(--border)',
              color: 'var(--text-secondary)',
              padding: '8px 16px',
              borderRadius: '8px',
              fontSize: '0.8rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Cancel
          </button>
          
          <button
            onClick={handleConfirmApply}
            disabled={parsedFields.length === 0}
            type="button"
            style={{
              background: parsedFields.length === 0 ? 'var(--border)' : 'var(--primary)',
              border: 'none',
              color: parsedFields.length === 0 ? 'var(--text-muted)' : '#fff',
              padding: '8px 20px',
              borderRadius: '8px',
              fontSize: '0.8rem',
              fontWeight: 650,
              cursor: parsedFields.length === 0 ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: parsedFields.length > 0 ? '0 4px 12px var(--primary-glow)' : 'none'
            }}
          >
            <Sparkles size={14} /> Apply {parsedFields.length > 0 ? `${parsedFields.length} Questions` : ''} to Form
          </button>
        </div>
      </div>
    </div>
  );
};

const FormBuilderSection: React.FC = () => {
  const { formConfigs, feedbackSubmissions, saveFormConfig, deleteFormConfig, canUserEdit, alert, confirm } = useDashboard();
  const [selectedCategory, setSelectedCategory] = useState<'admin-calls' | 'ama-meetings' | 'student-projects'>('admin-calls');
  
  // View mode: 'list' or 'edit'
  const [viewMode, setViewMode] = useState<'list' | 'edit'>('list');
  const [editingFormId, setEditingFormId] = useState<string | null>(null);

  // Form Editor fields
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [fields, setFields] = useState<FeedbackFormField[]>([]);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);

  const categoryLabels: Record<string, string> = {
    'admin-calls': 'Admin Meetings',
    'ama-meetings': 'Student Meetings',
    'student-projects': 'Student Projects'
  };

  const categoryForms = formConfigs.filter(c => c.category === selectedCategory);

  const handleApplyFromAI = (data: { title?: string; description?: string; fields: FeedbackFormField[]; mode: 'replace' | 'append' }) => {
    if (viewMode === 'list') {
      const isFirstForm = categoryForms.length === 0;
      setEditingFormId(`form-${selectedCategory}-${Date.now()}`);
      setFormTitle(data.title || `${categoryLabels[selectedCategory]} Form ${categoryForms.length + 1}`);
      setFormDesc(data.description || '');
      setIsDefault(isFirstForm);
      setEnabled(true);
      setFields(data.fields.map((f, i) => ({ ...f, order: i })));
      setViewMode('edit');
    } else {
      if (data.title) setFormTitle(data.title);
      if (data.description) setFormDesc(data.description);
      if (data.mode === 'append') {
        const combined = [...fields, ...data.fields].map((f, i) => ({ ...f, order: i }));
        setFields(combined);
      } else {
        setFields(data.fields.map((f, i) => ({ ...f, order: i })));
      }
    }
  };

  // Open Form for Editing
  const handleOpenEdit = (form: FeedbackFormConfig) => {
    setEditingFormId(form.id);
    setFormTitle(form.title || `${categoryLabels[selectedCategory]} Feedback Form`);
    setFormDesc(form.description || '');
    setIsDefault(!!form.isDefault || (categoryForms.length === 1));
    setEnabled(form.enabled !== false);
    setFields(form.fields ? JSON.parse(JSON.stringify(form.fields)) : []);
    setViewMode('edit');
  };

  // Open Form for Creation
  const handleOpenCreate = () => {
    const isFirstForm = categoryForms.length === 0;
    setEditingFormId(`form-${selectedCategory}-${Date.now()}`);
    setFormTitle(`${categoryLabels[selectedCategory]} Form ${categoryForms.length + 1}`);
    setFormDesc('');
    setIsDefault(isFirstForm);
    setEnabled(true);
    setFields([
      {
        id: `field-${Date.now()}-1`,
        label: 'Overall Rating & Experience',
        type: 'rating',
        required: true,
        options: [],
        order: 0
      },
      {
        id: `field-${Date.now()}-2`,
        label: 'What went well / key takeaways?',
        type: 'textarea',
        required: false,
        options: [],
        order: 1
      }
    ]);
    setViewMode('edit');
  };

  const handleDuplicate = async (form: FeedbackFormConfig, e: React.MouseEvent) => {
    e.stopPropagation();
    const newId = `form-${selectedCategory}-${Date.now()}`;
    const duplicated: FeedbackFormConfig = {
      ...form,
      id: newId,
      title: `${form.title || categoryLabels[selectedCategory]} (Copy)`,
      isDefault: false,
      fields: (form.fields || []).map((field, index) => ({
        ...field,
        id: `field-${Date.now()}-${index + 1}-${Math.floor(Math.random() * 1000)}`,
        order: index
      })),
      createdAt: new Date().toISOString()
    };
    try {
      await saveFormConfig(duplicated);
      await alert('Form duplicated successfully!', 'Success', 'OK', 'success');
    } catch (err: any) {
      await alert(`Failed to duplicate: ${err.message}`, 'Error', 'OK', 'danger');
    }
  };

  const handleSetDefault = async (form: FeedbackFormConfig, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await saveFormConfig({
        ...form,
        isDefault: true
      });
      await alert(`"${form.title || 'Form'}" is now the default form for ${categoryLabels[selectedCategory]}.`, 'Default Form Updated', 'OK', 'success');
    } catch (err: any) {
      await alert(`Failed to set default: ${err.message}`, 'Error', 'OK', 'danger');
    }
  };

  const handleDelete = async (form: FeedbackFormConfig, e: React.MouseEvent) => {
    e.stopPropagation();
    const responseCount = feedbackSubmissions.filter(sub => sub.formId === form.id).length;
    if (responseCount > 0) {
      await alert(
        `This form has ${responseCount} saved response${responseCount === 1 ? '' : 's'} and cannot be deleted. Disable it instead so historical answers remain readable.`,
        'Form Has Responses',
        'OK',
        'warning'
      );
      return;
    }
    const ok = await confirm(
      `Are you sure you want to delete "${form.title || 'this form'}"? Historical submissions will be preserved.`,
      'Delete Feedback Form',
      'Delete Form',
      'danger'
    );
    if (!ok) return;

    try {
      await deleteFormConfig(form.id);
      await alert('Form deleted successfully.', 'Deleted', 'OK', 'success');
    } catch (err: any) {
      await alert(`Failed to delete: ${err.message}`, 'Error', 'OK', 'danger');
    }
  };

  const handleAddField = () => {
    const newField: FeedbackFormField = {
      id: `field-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      label: '',
      type: 'rating',
      required: true,
      options: [],
      order: fields.length
    };
    setFields([...fields, newField]);
  };

  const handleDeleteField = (fieldId: string) => {
    setFields(fields.filter(f => f.id !== fieldId).map((f, idx) => ({ ...f, order: idx })));
  };

  const handleUpdateField = (fieldId: string, updated: Partial<FeedbackFormField>) => {
    setFields(fields.map(f => f.id === fieldId ? { ...f, ...updated } : f));
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const newFields = [...fields];
    const temp = newFields[index];
    newFields[index] = newFields[index - 1];
    newFields[index - 1] = temp;
    setFields(newFields.map((f, i) => ({ ...f, order: i })));
  };

  const handleMoveDown = (index: number) => {
    if (index === fields.length - 1) return;
    const newFields = [...fields];
    const temp = newFields[index];
    newFields[index] = newFields[index + 1];
    newFields[index + 1] = temp;
    setFields(newFields.map((f, i) => ({ ...f, order: i })));
  };

  const handleSaveCurrentForm = async () => {
    if (!formTitle.trim()) {
      await alert('Please enter a Form Title.', 'Validation Error', 'OK', 'danger');
      return;
    }

    if (fields.length === 0) {
      await alert('Please add at least one question to the form.', 'Validation Error', 'OK', 'danger');
      return;
    }

    if (fields.some(f => !f.label.trim())) {
      await alert('All questions must have a question label.', 'Validation Error', 'OK', 'danger');
      return;
    }

    const configId = editingFormId || `form-${selectedCategory}-${Date.now()}`;
    const existingForm = formConfigs.find(form => form.id === configId);
    const hasSavedResponses = feedbackSubmissions.some(sub => sub.formId === configId);
    if (existingForm && hasSavedResponses) {
      const oldStructure = (existingForm.fields || []).map(field => `${field.id}:${field.type}`).join('|');
      const newStructure = fields.map(field => `${field.id}:${field.type}`).join('|');
      if (oldStructure !== newStructure) {
        await alert(
          'Questions cannot be added, removed, reordered, or have their type changed after responses are received. Duplicate this form to create a new version.',
          'Form Structure Locked',
          'OK',
          'warning'
        );
        return;
      }
    }
    try {
      await saveFormConfig({
        id: configId,
        title: formTitle.trim(),
        description: formDesc.trim(),
        category: selectedCategory,
        enabled,
        isDefault: isDefault || (categoryForms.length === 0),
        fields
      });
      await alert('Feedback form saved successfully!', 'Saved', 'OK', 'success');
      setViewMode('list');
      setEditingFormId(null);
    } catch (err: any) {
      await alert(`Failed to save: ${err.message}`, 'Save Failed', 'OK', 'danger');
    }
  };

  return (
    <SectionCard
      icon={<ClipboardList size={16} />}
      title="Feedback Form Builder"
      subtitle="Create and customize multiple feedback questionnaires for each meeting or project category"
      actionButton={
        canUserEdit && viewMode === 'list' ? (
          <button
            onClick={handleOpenCreate}
            style={{
              background: 'var(--primary)',
              color: '#fff',
              border: 'none',
              padding: '8px 16px',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '0.8rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'opacity 0.15s'
            }}
            onMouseEnter={e => (e.currentTarget.style.opacity = '0.9')}
            onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
          >
            <Plus size={14} /> Create New Form
          </button>
        ) : canUserEdit && viewMode === 'edit' ? (
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => setViewMode('list')}
              style={{
                background: 'var(--background-alt)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border)',
                padding: '8px 14px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: 600
              }}
            >
              Cancel
            </button>
            <button
              onClick={handleSaveCurrentForm}
              style={{
                background: 'var(--primary)',
                color: '#fff',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Check size={14} /> Save Form
            </button>
          </div>
        ) : null
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '850px' }}>
        
        {/* Category selector */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Choose Target Category
          </label>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {(['admin-calls', 'ama-meetings', 'student-projects'] as const).map(cat => {
              const isSelected = selectedCategory === cat;
              const count = formConfigs.filter(c => c.category === cat).length;
              return (
                <button
                  key={cat}
                  onClick={() => {
                    setSelectedCategory(cat);
                    setViewMode('list');
                  }}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: '1.5px solid var(--border-light)',
                    background: isSelected ? 'var(--primary-glow)' : 'var(--background)',
                    color: isSelected ? 'var(--primary)' : 'var(--text-secondary)',
                    borderColor: isSelected ? 'var(--primary)' : 'var(--border-light)',
                    fontWeight: 600,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <span>{categoryLabels[cat]}</span>
                  <span style={{
                    fontSize: '0.7rem',
                    padding: '2px 6px',
                    borderRadius: '10px',
                    background: isSelected ? 'var(--primary)' : 'var(--border-light)',
                    color: isSelected ? '#fff' : 'var(--text-muted)'
                  }}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ─── VIEW MODE: LIST ─────────────────────────────────────────── */}
        {viewMode === 'list' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {categoryLabels[selectedCategory]} Forms ({categoryForms.length})
                </h4>
                <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Manage multiple questionnaires. When sharing feedback from meetings, you can pick any of these forms.
                </p>
              </div>

              {canUserEdit && (
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button
                    onClick={() => setIsAIModalOpen(true)}
                    style={{
                      background: 'linear-gradient(135deg, var(--primary), #8b5cf6)',
                      color: '#fff',
                      border: 'none',
                      padding: '7px 14px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                      fontWeight: 650,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: '0 4px 12px var(--primary-glow)'
                    }}
                  >
                    <Sparkles size={13} /> Generate with AI
                  </button>
                  <button
                    onClick={handleOpenCreate}
                    style={{
                      background: 'var(--primary)',
                      color: '#fff',
                      border: 'none',
                      padding: '7px 12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    <Plus size={13} /> New Form
                  </button>
                </div>
              )}
            </div>

            {categoryForms.length === 0 ? (
              <div style={{
                textAlign: 'center', padding: '3rem 1.5rem', borderRadius: '12px',
                border: '1.5px dashed var(--border-light)', color: 'var(--text-muted)',
                background: 'var(--background)',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem'
              }}>
                <ClipboardList size={32} style={{ opacity: 0.5 }} />
                <div>
                  <div style={{ fontWeight: 650, color: 'var(--text-primary)', fontSize: '0.9rem' }}>No forms configured yet</div>
                  <div style={{ fontSize: '0.8rem', marginTop: '2px' }}>Create your first feedback form for {categoryLabels[selectedCategory]}.</div>
                </div>
                {canUserEdit && (
                  <div style={{ display: 'flex', gap: '10px', marginTop: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <button
                      onClick={() => setIsAIModalOpen(true)}
                      style={{
                        background: 'linear-gradient(135deg, var(--primary), #8b5cf6)',
                        color: '#fff',
                        border: 'none',
                        padding: '8px 16px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '0.8rem',
                        fontWeight: 650,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 4px 12px var(--primary-glow)'
                      }}
                    >
                      <Sparkles size={14} /> Generate with AI
                    </button>
                    <button
                      onClick={handleOpenCreate}
                      style={{
                        background: 'var(--background-alt)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border)',
                        padding: '8px 16px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <Plus size={14} /> Create Blank Form
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1rem' }}>
                {categoryForms.map((form, idx) => {
                  const isDef = !!form.isDefault || (categoryForms.length === 1 && !categoryForms.some(f => f.isDefault && f.id !== form.id));
                  const fieldCount = form.fields?.length || 0;
                  const ratingCount = form.fields?.filter(f => f.type === 'rating').length || 0;

                  return (
                    <div
                      key={form.id}
                      onClick={() => handleOpenEdit(form)}
                      style={{
                        background: 'var(--background)',
                        border: isDef ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                        borderRadius: '12px',
                        padding: '1.25rem',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '1rem',
                        cursor: 'pointer',
                        position: 'relative',
                        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                        boxShadow: isDef ? '0 4px 12px var(--primary-glow)' : 'none'
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.borderColor = 'var(--primary)';
                        e.currentTarget.style.transform = 'translateY(-2px)';
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.borderColor = isDef ? 'var(--primary)' : 'var(--border-light)';
                        e.currentTarget.style.transform = 'translateY(0)';
                      }}
                    >
                      <div>
                        {/* Top badges */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                            {isDef && (
                              <span style={{
                                display: 'inline-flex', alignItems: 'center', gap: '4px',
                                fontSize: '0.68rem', fontWeight: 750, padding: '2px 8px', borderRadius: '12px',
                                background: 'var(--primary-glow)', color: 'var(--primary)', border: '1px solid var(--primary)'
                              }}>
                                ★ Default Form
                              </span>
                            )}
                            <span style={{
                              fontSize: '0.68rem', fontWeight: 650, padding: '2px 8px', borderRadius: '12px',
                              background: form.enabled ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                              color: form.enabled ? '#10b981' : '#ef4444'
                            }}>
                              {form.enabled ? 'Active' : 'Disabled'}
                            </span>
                          </div>
                          
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {fieldCount} {fieldCount === 1 ? 'Question' : 'Questions'}{ratingCount > 0 ? ` • ${ratingCount} Rating` : ''}
                          </span>
                        </div>

                        {/* Title & Desc */}
                        <h4 style={{ margin: '0 0 4px 0', fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {form.title || `${categoryLabels[selectedCategory]} Form #${idx + 1}`}
                        </h4>
                        {form.description ? (
                          <p style={{ margin: '0 0 8px 0', fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                            {form.description}
                          </p>
                        ) : (
                          <p style={{ margin: '0 0 8px 0', fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                            No description provided
                          </p>
                        )}

                        {/* Questions preview */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '6px' }}>
                          {form.fields && form.fields.slice(0, 3).map((f, fIdx) => (
                            <div key={f.id || fIdx} style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>#{fIdx + 1}</span>
                              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '280px' }}>
                                {f.label || 'Untitled Question'}
                              </span>
                            </div>
                          ))}
                          {fieldCount > 3 && (
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                              + {fieldCount - 3} more questions
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        paddingTop: '0.75rem', borderTop: '1px solid var(--border-light)', marginTop: '4px'
                      }}>
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          {!isDef && canUserEdit && (
                            <button
                              onClick={(e) => handleSetDefault(form, e)}
                              style={{
                                background: 'var(--background-alt)',
                                border: '1px solid var(--border)',
                                color: 'var(--text-secondary)',
                                padding: '4px 8px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                transition: 'all 0.15s'
                              }}
                              title="Make this the default form for new meetings"
                            >
                              Set as Default
                            </button>
                          )}
                        </div>

                        {canUserEdit && (
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                            <button
                              onClick={(e) => handleDuplicate(form, e)}
                              style={{
                                background: 'var(--background-alt)',
                                border: '1px solid var(--border)',
                                color: 'var(--text-secondary)',
                                padding: '4px 8px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '0.72rem',
                                fontWeight: 600
                              }}
                              title="Duplicate Form"
                            >
                              Duplicate
                            </button>
                            <button
                              onClick={() => handleOpenEdit(form)}
                              style={{
                                background: 'var(--primary-glow)',
                                border: '1px solid var(--primary)',
                                color: 'var(--primary)',
                                padding: '4px 10px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '0.72rem',
                                fontWeight: 650
                              }}
                            >
                              Edit
                            </button>
                            {categoryForms.length > 1 && (
                              <button
                                onClick={(e) => handleDelete(form, e)}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: 'var(--danger)',
                                  padding: '4px 6px',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center'
                                }}
                                title="Delete Form"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ─── VIEW MODE: EDIT ─────────────────────────────────────────── */}
        {viewMode === 'edit' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            
            {/* Top Back bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                onClick={() => setViewMode('list')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary)',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  fontWeight: 650,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: 0
                }}
              >
                ← Back to {categoryLabels[selectedCategory]} Forms
              </button>

              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Editing Form Details & Questions
              </span>
            </div>

            {/* Form Meta Box */}
            <div style={{
              background: 'var(--background-alt)',
              border: '1px solid var(--border)',
              borderRadius: '12px',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Form Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Weekly AMA Speaker Feedback"
                  value={formTitle}
                  disabled={!canUserEdit}
                  onChange={e => setFormTitle(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    background: 'var(--panel-bg)',
                    border: '1.5px solid var(--border-light)',
                    borderRadius: '8px',
                    color: 'var(--text-primary)',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Description / Instructions for Attendees (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Please take 2 minutes to provide feedback on today's session."
                  value={formDesc}
                  disabled={!canUserEdit}
                  onChange={e => setFormDesc(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    background: 'var(--panel-bg)',
                    border: '1.5px solid var(--border-light)',
                    borderRadius: '8px',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', paddingTop: '4px' }}>
                {/* Default Toggle */}
                <div 
                  onClick={() => canUserEdit && setIsDefault(!isDefault)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '8px',
                    cursor: canUserEdit ? 'pointer' : 'default',
                    userSelect: 'none'
                  }}
                >
                  <div style={{
                    width: '28px',
                    height: '16px',
                    backgroundColor: isDefault ? 'var(--primary)' : 'var(--text-muted)',
                    borderRadius: '9px',
                    position: 'relative',
                    transition: 'background-color 0.2s',
                    flexShrink: 0
                  }}>
                    <div style={{
                      width: '12px',
                      height: '12px',
                      backgroundColor: '#fff',
                      borderRadius: '50%',
                      position: 'absolute',
                      top: '2px',
                      left: isDefault ? '14px' : '2px',
                      transition: 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                    }} />
                  </div>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Make this the Default Form for {categoryLabels[selectedCategory]}
                  </span>
                </div>

                {/* Enabled Toggle */}
                <div 
                  onClick={() => canUserEdit && setEnabled(!enabled)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '8px',
                    cursor: canUserEdit ? 'pointer' : 'default',
                    userSelect: 'none'
                  }}
                >
                  <div style={{
                    width: '28px',
                    height: '16px',
                    backgroundColor: enabled ? 'var(--primary)' : 'var(--text-muted)',
                    borderRadius: '9px',
                    position: 'relative',
                    transition: 'background-color 0.2s',
                    flexShrink: 0
                  }}>
                    <div style={{
                      width: '12px',
                      height: '12px',
                      backgroundColor: '#fff',
                      borderRadius: '50%',
                      position: 'absolute',
                      top: '2px',
                      left: enabled ? '14px' : '2px',
                      transition: 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                    }} />
                  </div>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Active & Accepting Submissions
                  </span>
                </div>
              </div>
            </div>

            {/* Questions list */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Questions ({fields.length})
                </h4>
                {canUserEdit && (
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <button
                      onClick={() => setIsAIModalOpen(true)}
                      style={{
                        background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.12), rgba(139, 92, 246, 0.12))',
                        color: 'var(--primary)',
                        border: '1px solid var(--primary)',
                        padding: '5px 12px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '0.75rem',
                        fontWeight: 650,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px'
                      }}
                      title="Paste questionnaire content to parse and add questions with AI"
                    >
                      <Sparkles size={12} /> AI Questionnaire Import
                    </button>
                    <button
                      onClick={handleAddField}
                      style={{
                        background: 'var(--background-alt)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border)',
                        padding: '5px 12px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Plus size={12} /> Add Question
                    </button>
                  </div>
                )}
              </div>

              {fields.length === 0 ? (
                <div style={{
                  textAlign: 'center', padding: '2.5rem 1.5rem', borderRadius: '12px',
                  border: '1.5px dashed var(--border-light)', color: 'var(--text-muted)',
                  fontSize: '0.85rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem'
                }}>
                  <div>No questions configured yet. Add questions manually or import with AI.</div>
                  {canUserEdit && (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        onClick={() => setIsAIModalOpen(true)}
                        style={{
                          background: 'linear-gradient(135deg, var(--primary), #8b5cf6)',
                          color: '#fff',
                          border: 'none',
                          padding: '6px 14px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '0.78rem',
                          fontWeight: 650,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px'
                        }}
                      >
                        <Sparkles size={12} /> AI Questionnaire Import
                      </button>
                      <button
                        onClick={handleAddField}
                        style={{
                          background: 'var(--background-alt)',
                          color: 'var(--text-primary)',
                          border: '1px solid var(--border)',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        <Plus size={12} /> Add Question
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {fields.map((field, index) => (
                    <div
                      key={field.id}
                      style={{
                        background: 'var(--background)',
                        border: '1px solid var(--border-light)',
                        borderRadius: '12px',
                        padding: '1.25rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.75rem',
                        position: 'relative'
                      }}
                    >
                      {/* Top Row: Input and Controls */}
                      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', width: '20px' }}>
                          #{index + 1}
                        </span>
                        <input
                          type="text"
                          placeholder="Enter question text..."
                          value={field.label}
                          disabled={!canUserEdit}
                          onChange={e => handleUpdateField(field.id, { label: e.target.value })}
                          style={{
                            flex: 1,
                            padding: '8px 12px',
                            background: 'var(--panel-bg)',
                            border: '1.5px solid var(--border-light)',
                            borderRadius: '8px',
                            color: 'var(--text-primary)',
                            fontSize: '0.85rem',
                            outline: 'none'
                          }}
                        />
                        
                        <div 
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            cursor: canUserEdit ? 'pointer' : 'default',
                            userSelect: 'none',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            color: field.required ? 'var(--text-primary)' : 'var(--text-secondary)'
                          }}
                          onClick={() => canUserEdit && handleUpdateField(field.id, { required: !field.required })}
                        >
                          <div style={{
                            width: '28px',
                            height: '16px',
                            backgroundColor: field.required ? 'var(--primary)' : 'var(--text-muted)',
                            borderRadius: '9px',
                            position: 'relative',
                            transition: 'background-color 0.2s'
                          }}>
                            <div style={{
                              width: '12px',
                              height: '12px',
                              backgroundColor: '#fff',
                              borderRadius: '50%',
                              position: 'absolute',
                              top: '2px',
                              left: field.required ? '14px' : '2px',
                              transition: 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                              boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                            }} />
                          </div>
                          <span>Required</span>
                        </div>

                        {/* Sorting & Delete buttons */}
                        {canUserEdit && (
                          <div style={{ display: 'flex', gap: '2px', alignItems: 'center' }}>
                            <button
                              disabled={index === 0}
                              onClick={() => handleMoveUp(index)}
                              style={{
                                background: 'none', border: 'none', color: index === 0 ? 'var(--text-muted)' : 'var(--text-secondary)',
                                cursor: index === 0 ? 'default' : 'pointer', padding: '4px', borderRadius: '4px', opacity: index === 0 ? 0.3 : 1
                              }}
                            >
                              <ChevronUp size={14} />
                            </button>
                            <button
                              disabled={index === fields.length - 1}
                              onClick={() => handleMoveDown(index)}
                              style={{
                                background: 'none', border: 'none', color: index === fields.length - 1 ? 'var(--text-muted)' : 'var(--text-secondary)',
                                cursor: index === fields.length - 1 ? 'default' : 'pointer', padding: '4px', borderRadius: '4px', opacity: index === fields.length - 1 ? 0.3 : 1
                              }}
                            >
                              <ChevronDown size={14} />
                            </button>
                            <button
                              onClick={() => handleDeleteField(field.id)}
                              style={{
                                background: 'none', border: 'none', color: 'var(--danger)',
                                cursor: 'pointer', padding: '4px', borderRadius: '4px', marginLeft: '4px'
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Middle Row: Question Type & Extra options */}
                      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', paddingLeft: '28px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Type:</span>
                          <select
                            value={field.type}
                            disabled={!canUserEdit}
                            onChange={e => handleUpdateField(field.id, { type: e.target.value as any, options: [] })}
                            style={{
                              padding: '4px 8px',
                              background: 'var(--panel-bg)',
                              border: '1.5px solid var(--border-light)',
                              borderRadius: '6px',
                              color: 'var(--text-primary)',
                              fontSize: '0.75rem',
                              cursor: canUserEdit ? 'pointer' : 'default',
                              outline: 'none'
                            }}
                          >
                            <option value="rating">Rating (1-5 Stars)</option>
                            <option value="text">Short Answer</option>
                            <option value="textarea">Paragraph Comment</option>
                            <option value="select">Dropdown Select</option>
                            <option value="checkbox">Multiple Checkboxes</option>
                          </select>
                        </div>

                        {/* Options list for select/checkbox */}
                        {(field.type === 'select' || field.type === 'checkbox') && (
                          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>Choices:</span>
                            <OptionsInput
                              options={field.options || []}
                              disabled={!canUserEdit}
                              onChange={opts => handleUpdateField(field.id, { options: opts })}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom Save Action */}
            {canUserEdit && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
                <button
                  onClick={() => setViewMode('list')}
                  style={{
                    background: 'var(--background-alt)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border)',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: 600
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveCurrentForm}
                  style={{
                    background: 'var(--primary)',
                    color: '#fff',
                    border: 'none',
                    padding: '8px 20px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Check size={14} /> Save Form
                </button>
              </div>
            )}
          </div>
        )}

        {/* AI Questionnaire Creator Modal */}
        <AIQuestionnaireModal
          isOpen={isAIModalOpen}
          onClose={() => setIsAIModalOpen(false)}
          category={selectedCategory}
          categoryLabel={categoryLabels[selectedCategory]}
          hasExistingFields={viewMode === 'edit' && fields.length > 0}
          onApply={handleApplyFromAI}
        />

      </div>
    </SectionCard>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// GEMINI AI INTEGRATION SECTION
// ═══════════════════════════════════════════════════════════════════════════════
const GeminiSettingsSection: React.FC = () => {
  const { geminiApiKey, setGeminiApiKey, geminiModel, setGeminiModel, canUserEdit } = useDashboard();
  const [apiKeyInput, setApiKeyInput] = useState(geminiApiKey);
  const [modelSelect, setModelSelect] = useState(geminiModel);
  const [showKey, setShowKey] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  // Sync local input with database value when loaded
  useEffect(() => {
    setApiKeyInput(geminiApiKey);
  }, [geminiApiKey]);

  useEffect(() => {
    setModelSelect(geminiModel);
  }, [geminiModel]);

  const handleSave = () => {
    if (!canUserEdit) return;
    setGeminiApiKey(apiKeyInput.trim());
    setGeminiModel(modelSelect);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  return (
    <SectionCard
      icon={<Sparkles size={16} />}
      title="Gemini AI Settings"
      subtitle="Configure your Google Gemini API Key to enable meeting summarization & action item extraction"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '600px' }}>
        
        {/* Credentials Form */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Gemini API Key
          </label>
          <div style={{ display: 'flex', gap: '0.5rem', position: 'relative', alignItems: 'center' }}>
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKeyInput}
              onChange={e => setApiKeyInput(e.target.value)}
              placeholder="AIzaSy..."
              disabled={!canUserEdit}
              className="config-input"
              style={{
                paddingRight: '40px',
                opacity: canUserEdit ? 1 : 0.6,
              }}
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              disabled={!canUserEdit}
              style={{
                position: 'absolute',
                right: '10px',
                background: 'none',
                border: 'none',
                cursor: canUserEdit ? 'pointer' : 'default',
                color: 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                padding: '4px',
              }}
              title={showKey ? "Hide API Key" : "Show API Key"}
            >
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Get your Gemini API Key from the official Google AI Studio: <a href="https://aistudio.google.com/" target="_blank" rel="noreferrer" style={{ color: 'var(--primary)', textDecoration: 'underline' }}>Google AI Studio</a>.
          </p>
        </div>

        {/* Model Selection */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Preferred Gemini Model
          </label>
          <select
            value={modelSelect}
            onChange={e => setModelSelect(e.target.value)}
            disabled={!canUserEdit}
            style={{
              opacity: canUserEdit ? 1 : 0.6,
              cursor: canUserEdit ? 'pointer' : 'default',
              padding: '8px 10px',
              backgroundColor: 'var(--background)',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              color: 'var(--text-primary)',
              fontFamily: 'inherit',
              fontSize: '0.85rem',
              outline: 'none',
              width: '100%'
            }}
          >
            <option value="gemini-1.5-flash-latest">Gemini 1.5 Flash (Recommended for Free Tier - 15 RPM / 1500 RPD)</option>
            <option value="gemini-1.5-flash-8b">Gemini 1.5 Flash 8B (Highest Limits / Fastest - 15 RPM)</option>
            <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite (High-Speed Lightweight Free Tier Model)</option>
            <option value="gemini-3.5-flash">Gemini 3.5 Flash (Default High-Performance Agent Model)</option>
            <option value="gemini-1.5-pro-latest">Gemini 1.5 Pro (High Quality Reasoning - Lower Rate Limits)</option>
          </select>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Choose a model that matches your rate-limit and quota preferences. Flash models provide the highest rate limits on the free tier.
          </p>
        </div>

        <div>
          <button
            onClick={handleSave}
            disabled={!canUserEdit}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              background: isSaved ? '#10b981' : 'var(--primary)',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              cursor: canUserEdit ? 'pointer' : 'default',
              fontSize: '0.8rem',
              fontWeight: 600,
              transition: 'background-color 0.15s, opacity 0.15s',
              opacity: canUserEdit ? 1 : 0.5,
            }}
            onMouseEnter={e => { if (!isSaved && canUserEdit) e.currentTarget.style.opacity = '0.85'; }}
            onMouseLeave={e => { if (!isSaved && canUserEdit) e.currentTarget.style.opacity = '1'; }}
          >
            {isSaved ? <Check size={14} /> : null}
            {isSaved ? 'Saved Settings!' : 'Save Credentials'}
          </button>
        </div>
      </div>
    </SectionCard>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// FORM SECURITY SECTION
// ═══════════════════════════════════════════════════════════════════════════════
const FormSecuritySection: React.FC = () => {
  const {
    googleClientId, setGoogleClientId,
    requireGoogleLogin, setRequireGoogleLogin,
    googleAllowedDomains, setGoogleAllowedDomains,
    canUserEdit
  } = useDashboard();

  const [clientIdInput, setClientIdInput] = useState(googleClientId);
  const [allowedDomainsInput, setAllowedDomainsInput] = useState(googleAllowedDomains);
  const [requireLoginVal, setRequireLoginVal] = useState(requireGoogleLogin);
  const [isSaved, setIsSaved] = useState(false);

  // Sync inputs with DB values when loaded
  React.useEffect(() => {
    setClientIdInput(googleClientId);
    setRequireLoginVal(requireGoogleLogin);
    setAllowedDomainsInput(googleAllowedDomains);
  }, [googleClientId, requireGoogleLogin, googleAllowedDomains]);

  const handleSave = () => {
    if (!canUserEdit) return;
    setGoogleClientId(clientIdInput.trim());
    setRequireGoogleLogin(requireLoginVal);
    setGoogleAllowedDomains(allowedDomainsInput.trim());
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '1.5rem', overflowY: 'auto', flex: 1, minHeight: 0 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', alignItems: 'start' }}>
        
        {/* Settings Card */}
        <SectionCard
          icon={<Shield size={16} />}
          title="Form Security Settings"
          subtitle="Configure Google Sign-In requirements and response policies"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Require Google Login Checkbox */}
            <div 
              onClick={() => canUserEdit && setRequireLoginVal(!requireLoginVal)}
              style={{
                display: 'flex', alignItems: 'center', gap: '12px',
                background: 'var(--background-alt)', padding: '12px 16px', borderRadius: '12px',
                border: '1px solid var(--border-light)',
                cursor: canUserEdit ? 'pointer' : 'default',
                userSelect: 'none'
              }}
            >
              <div style={{
                width: '28px',
                height: '16px',
                backgroundColor: requireLoginVal ? 'var(--primary)' : 'var(--text-muted)',
                borderRadius: '9px',
                position: 'relative',
                transition: 'background-color 0.2s',
                flexShrink: 0
              }}>
                <div style={{
                  width: '12px',
                  height: '12px',
                  backgroundColor: '#fff',
                  borderRadius: '50%',
                  position: 'absolute',
                  top: '2px',
                  left: requireLoginVal ? '14px' : '2px',
                  transition: 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                }} />
              </div>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                Require Google Login for Feedback Forms
              </span>
            </div>

            {/* Client ID Input */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Google OAuth Client ID
              </label>
              <input
                type="text"
                value={clientIdInput}
                onChange={e => setClientIdInput(e.target.value)}
                placeholder="e.g. 123456789-abc123xyz.apps.googleusercontent.com"
                disabled={!canUserEdit}
                className="config-input"
                style={{ opacity: canUserEdit ? 1 : 0.6 }}
              />
              <span style={{ fontSize: '0.725rem', color: 'var(--text-muted)' }}>
                Create a web client credential in your Google Cloud Console.
              </span>
            </div>

            {/* Allowed Domains Input */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Restricted Email Domains (Optional)
              </label>
              <input
                type="text"
                value={allowedDomainsInput}
                onChange={e => setAllowedDomainsInput(e.target.value)}
                placeholder="e.g. gmail.com, yourcompany.com (comma separated)"
                disabled={!canUserEdit}
                className="config-input"
                style={{ opacity: canUserEdit ? 1 : 0.6 }}
              />
              <span style={{ fontSize: '0.725rem', color: 'var(--text-muted)' }}>
                Leave empty to allow any Google account. Separated by commas.
              </span>
            </div>

            {/* Action Buttons */}
            {canUserEdit && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={handleSave}
                  className="btn btn-primary"
                  style={{ padding: '8px 24px', borderRadius: '10px' }}
                >
                  Save Config
                </button>
                {isSaved && (
                  <span style={{ color: 'var(--success)', fontSize: '0.8rem', fontWeight: 600, animation: 'fadeIn 0.2s' }}>
                    ✓ Settings saved to MongoDB
                  </span>
                )}
              </div>
            )}
          </div>
        </SectionCard>

        {/* Setup Guide Card */}
        <SectionCard
          icon={<Key size={16} />}
          title="Google Console Setup Guide"
          subtitle="Follow these steps to generate and configure your OAuth Credentials"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
            
            <div style={{ background: 'var(--background-alt)', padding: '12px 16px', borderRadius: '12px', borderLeft: '4px solid var(--primary)' }}>
              <h4 style={{ margin: '0 0 4px 0', fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: 700 }}>Important Origin Settings</h4>
              <p style={{ margin: 0, fontSize: '0.775rem' }}>
                Google OAuth requires matching domains. Ensure your site origins are added correctly in the console credentials.
              </p>
            </div>

            <ol style={{ paddingLeft: '20px', margin: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <li>
                <strong>Go to Google Cloud Console:</strong>
                <div>Navigate to <a href="https://console.cloud.google.com" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)', fontWeight: 500 }}>console.cloud.google.com</a>.</div>
              </li>
              <li>
                <strong>Create/Select Project:</strong>
                <div>Create a new project or select your existing portal operations project.</div>
              </li>
              <li>
                <strong>Configure OAuth Consent Screen:</strong>
                <div>Go to <strong>APIs & Services &gt; OAuth consent screen</strong>, select <strong>External</strong>, and fill in application metadata (App name, support email).</div>
              </li>
              <li>
                <strong>Create Web Client ID:</strong>
                <div>Go to <strong>Credentials</strong>, click <strong>Create Credentials</strong> &gt; <strong>OAuth client ID</strong>. Set Application type to <strong>Web application</strong>.</div>
              </li>
              <li>
                <strong>Configure Authorized Origins:</strong>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                  <span>Under <strong>Authorized JavaScript origins</strong>, add:</span>
                  <code style={{ background: 'var(--background-alt)', padding: '2px 6px', borderRadius: '4px', color: 'var(--primary)', fontSize: '0.75rem', width: 'fit-content' }}>
                    {window.location.origin}
                  </code>
                </div>
              </li>
              <li>
                <strong>Copy Client ID:</strong>
                <div>Save changes and copy the generated <strong>Client ID</strong> into the form on the left.</div>
              </li>
            </ol>
          </div>
        </SectionCard>

      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN EXPORT — tabbed layout
// ═══════════════════════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════════════════════
// SHARABLE CALENDAR SECTION
// ═══════════════════════════════════════════════════════════════════════════════
const CalendarConfigSection: React.FC = () => {
  const { 
    sharableCalendarSources, 
    updateSharableCalendarSources, 
    sharableCalendarStages,
    updateSharableCalendarStages,
    canUserEdit 
  } = useDashboard();

  const [sources, setSources] = useState<string[]>(() => {
    return sharableCalendarSources ? sharableCalendarSources.split(',') : [];
  });

  const [stages, setStages] = useState<string[]>(() => {
    return sharableCalendarStages ? sharableCalendarStages.split(',') : ['Specs', 'UI/UX', 'Review', 'Dev', 'Release', 'Commited'];
  });

  const [isSaved, setIsSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  React.useEffect(() => {
    setSources(sharableCalendarSources ? sharableCalendarSources.split(',') : []);
  }, [sharableCalendarSources]);

  React.useEffect(() => {
    setStages(sharableCalendarStages ? sharableCalendarStages.split(',') : ['Specs', 'UI/UX', 'Review', 'Dev', 'Release', 'Commited']);
  }, [sharableCalendarStages]);

  const toggleSource = (sourceId: string) => {
    if (!canUserEdit) return;
    setSources(prev => {
      if (prev.includes(sourceId)) {
        return prev.filter(s => s !== sourceId);
      } else {
        return [...prev, sourceId];
      }
    });
  };

  const toggleStage = (stageId: string) => {
    if (!canUserEdit) return;
    setStages(prev => {
      if (prev.includes(stageId)) {
        return prev.filter(s => s !== stageId);
      } else {
        return [...prev, stageId];
      }
    });
  };

  const handleSave = () => {
    if (!canUserEdit) return;
    updateSharableCalendarSources(sources.join(','));
    updateSharableCalendarStages(stages.join(','));
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const publicUrl = `${window.location.origin}/?public-calendar=true`;

  const handleCopy = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const { stakeholderTabs, getStakeholderTabLabel } = useDashboard();
  const CALENDAR_SOURCES = [
    { id: 'product',        label: 'Priority Requests',      description: 'Milestones like Specs, UI/UX, Dev, and Final Release deadlines' },
    { id: 'projects',       label: 'Student Projects',       description: 'Milestones and specs deadlines for student projects' },
    { id: 'meetings',       label: getStakeholderTabLabel('meetings'), description: 'Scheduled AMA Sessions and Student Meetings deadlines' },
    { id: 'admin',          label: getStakeholderTabLabel('admin'),    description: 'Scheduled call dates and follow-up deadlines' },
    { id: 'tarun-meetings', label: getStakeholderTabLabel('tarun-meetings'), description: 'Scheduled meeting dates' },
    ...stakeholderTabs
      .filter(t => !t.legacyKey)
      .map(t => ({ id: t.id, label: t.label, description: 'Scheduled stakeholder meeting dates' })),
    { id: 'issues',         label: 'Daily Needs',            description: 'Reported bugs and UX needs resolution deadlines' },
  ];

  return (
    <SectionCard
      icon={<Calendar size={16} />}
      title="Sharable Calendar"
      subtitle="Choose which tabs' tasks are publicly visible and copy the access link"
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '2rem', alignItems: 'start' }}>
        
        {/* Left Side: Sources Config */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Worksheet Visibility Sources
          </h4>
          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
            Select the worksheets you want to include in the public calendar. Anyone with the public link will be able to view details for tasks from the selected tabs only. All other tabs will remain completely hidden.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.25rem' }}>
            {CALENDAR_SOURCES.map(source => {
              const isChecked = sources.includes(source.id);
              return (
                <div
                  key={source.id}
                  onClick={() => toggleSource(source.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '12px',
                    padding: '12px 16px',
                    borderRadius: '12px',
                    backgroundColor: isChecked ? 'var(--primary-glow)' : 'var(--background-alt)',
                    border: isChecked ? '1px solid var(--primary-border)' : '1px solid var(--border-light)',
                    cursor: canUserEdit ? 'pointer' : 'default',
                    transition: 'all 0.15s'
                  }}
                >
                  <div 
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      cursor: canUserEdit ? 'pointer' : 'default',
                      userSelect: 'none',
                      flexShrink: 0,
                      marginTop: '3px'
                    }}
                  >
                    <div style={{
                      width: '28px',
                      height: '16px',
                      backgroundColor: isChecked ? 'var(--primary)' : 'var(--text-muted)',
                      borderRadius: '9px',
                      position: 'relative',
                      transition: 'background-color 0.2s'
                    }}>
                      <div style={{
                        width: '12px',
                        height: '12px',
                        backgroundColor: '#fff',
                        borderRadius: '50%',
                        position: 'absolute',
                        top: '2px',
                        left: isChecked ? '14px' : '2px',
                        transition: 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                      }} />
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {source.label}
                    </span>
                    <span style={{ fontSize: '0.725rem', color: 'var(--text-muted)' }}>
                      {source.description}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Worksheet Date Milestones Section */}
          <h4 style={{ margin: '1rem 0 0 0', fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Worksheet Date Milestones
          </h4>
          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
            Choose which milestones are visible on the sharable calendar. Only selected date fields will appear.
          </p>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
            {[
              { id: 'Specs', label: 'Specs Date', description: 'Specs/Product deadline' },
              { id: 'UI/UX', label: 'UI/UX Date', description: 'Design/Prototype milestone' },
              { id: 'Review', label: 'Review Date', description: 'Post UI/UX review milestone' },
              { id: 'Dev',   label: 'Dev Date',   description: 'Development deadline' },
              { id: 'Release', label: 'Release Date', description: 'Final release/Launch' },
              { id: 'Commited', label: 'Commited Date', description: 'Date promised to the staff for users' },
            ].map(stage => {
              const isChecked = stages.includes(stage.id);
              return (
                <div
                  key={stage.id}
                  onClick={() => toggleStage(stage.id)}
                  style={{
                    flex: '1 1 200px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    backgroundColor: isChecked ? 'var(--primary-glow)' : 'var(--background-alt)',
                    border: isChecked ? '1px solid var(--primary-border)' : '1px solid var(--border-light)',
                    cursor: canUserEdit ? 'pointer' : 'default',
                    transition: 'all 0.15s'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    readOnly
                    style={{
                      accentColor: 'var(--primary)',
                      cursor: canUserEdit ? 'pointer' : 'default',
                    }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                    <span style={{ fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {stage.label}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      {stage.description}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Action Buttons */}
          {canUserEdit && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.5rem' }}>
              <button
                type="button"
                onClick={handleSave}
                className="btn btn-primary"
                style={{ padding: '8px 24px', borderRadius: '10px' }}
              >
                Save Calendar Config
              </button>
              {isSaved && (
                <span style={{ color: 'var(--success)', fontSize: '0.8rem', fontWeight: 600, animation: 'fadeIn 0.2s' }}>
                  ✓ Calendar config saved to MongoDB
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right Side: Public Link */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Sharable Public URL
          </h4>
          <div style={{ background: 'var(--background-alt)', padding: '12px 16px', borderRadius: '12px', borderLeft: '4px solid var(--primary)', border: '1px solid var(--border)' }}>
            <h5 style={{ margin: '0 0 4px 0', fontSize: '0.825rem', color: 'var(--text-primary)', fontWeight: 700 }}>Zero Login Access</h5>
            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
              People visiting this link do not need a Google Account or registered email. They will receive a read-only calendar view.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.25rem' }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Public Calendar URL
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                readOnly
                value={publicUrl}
                style={{
                  flex: 1,
                  backgroundColor: 'var(--background-alt)',
                  border: '1px solid var(--border-light)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  fontSize: '0.775rem',
                  color: 'var(--text-secondary)',
                  outline: 'none'
                }}
              />
              <button
                type="button"
                onClick={handleCopy}
                className="btn btn-secondary"
                style={{ padding: '0 16px', display: 'flex', alignItems: 'center', gap: '6px', borderRadius: '8px', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
              >
                <Copy size={13} /> {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>

          <div style={{ background: 'rgba(245, 158, 11, 0.08)', padding: '12px 16px', borderRadius: '12px', border: '1px solid rgba(245, 158, 11, 0.2)', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
            <AlertCircle size={16} color="#f59e0b" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '0.75rem', color: '#b45309' }}>
              <span style={{ fontWeight: 700 }}>Security Note</span>
              <span>ClickUp tasks and draft content links are accessible if task URLs exist. Ensure only appropriate tasks are published.</span>
            </div>
          </div>
        </div>

      </div>
    </SectionCard>
  );
};


const EmailDigestSettingsSection: React.FC = () => {
  const {
    digestRecipient, updateDigestRecipient,
    digestAppUrl, updateDigestAppUrl,
    digestSMTPHost, updateDigestSMTPHost,
    digestSMTPPort, updateDigestSMTPPort,
    digestSMTPUser, updateDigestSMTPUser,
    digestSMTPPass, updateDigestSMTPPass,
    digestFrequency, updateDigestFrequency,
    digestTime, updateDigestTime,
    digestDayOfWeek, updateDigestDayOfWeek,
    canUserEdit,
    sendEmailDigest,
    workspaceName,
    getStakeholderTabLabel
  } = useDashboard();

  const [recipient, setRecipient] = useState(digestRecipient);
  const [appUrl, setAppUrl] = useState(digestAppUrl);
  const [smtpHost, setSmtpHost] = useState(digestSMTPHost);
  const [smtpPort, setSmtpPort] = useState(digestSMTPPort);
  const [smtpUser, setSmtpUser] = useState(digestSMTPUser);
  const [smtpPass, setSmtpPass] = useState(digestSMTPPass);
  const [frequency, setFrequency] = useState(digestFrequency);
  const [deliveryTime, setDeliveryTime] = useState(digestTime);
  const [dayOfWeek, setDayOfWeek] = useState(digestDayOfWeek);
  const [isSaved, setIsSaved] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{ success: boolean; message: string; testLink?: string } | null>(null);

  useEffect(() => {
    setRecipient(digestRecipient);
    setAppUrl(digestAppUrl);
    setSmtpHost(digestSMTPHost);
    setSmtpPort(digestSMTPPort);
    setSmtpUser(digestSMTPUser);
    setSmtpPass(digestSMTPPass);
    setFrequency(digestFrequency);
    setDeliveryTime(digestTime);
    setDayOfWeek(digestDayOfWeek);
  }, [digestRecipient, digestAppUrl, digestSMTPHost, digestSMTPPort, digestSMTPUser, digestSMTPPass, digestFrequency, digestTime, digestDayOfWeek]);

  const handleSave = () => {
    if (!canUserEdit) return;
    updateDigestRecipient(recipient.trim());
    updateDigestAppUrl(appUrl.trim());
    updateDigestSMTPHost(smtpHost.trim());
    updateDigestSMTPPort(smtpPort.trim());
    updateDigestSMTPUser(smtpUser.trim());
    updateDigestSMTPPass(smtpPass.trim());
    updateDigestFrequency(frequency);
    updateDigestTime(deliveryTime);
    updateDigestDayOfWeek(dayOfWeek);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const handleSend = async () => {
    setIsSending(true);
    setSendFeedback(null);
    try {
      const res = await sendEmailDigest();
      setSendFeedback(res);
    } catch (e: any) {
      setSendFeedback({ success: false, message: e.message || 'Error occurred.' });
    } finally {
      setIsSending(false);
    }
  };

  const handleSendTest = async () => {
    const targetEmail = prompt('Enter the email address you want to send the test digest to:', recipient || '');
    if (!targetEmail || !targetEmail.trim()) return;

    setIsSending(true);
    setSendFeedback(null);
    try {
      const res = await sendEmailDigest(targetEmail.trim());
      setSendFeedback(res);
    } catch (e: any) {
      setSendFeedback({ success: false, message: e.message || 'Error occurred.' });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      <div style={{ display: 'flex', width: '100%', gap: '2rem', padding: '2rem', overflowY: 'auto', alignItems: 'flex-start' }}>
        {/* Left Side: Form Controls */}
        <div style={{ flex: 1, minWidth: '320px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <SectionCard
            icon={<Mail size={16} />}
            title="Email Digest Configurations"
            subtitle="Configure recipient and SMTP settings for the product shipments digest"
          >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              SMTP Sender & Recipient Configurations
            </h4>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Digest Recipient Email
              </label>
              <input
                type="email"
                className="config-input"
                placeholder="e.g. founder@company.com"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
              />
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                Multiple emails can be separated by commas
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Application Base URL
              </label>
              <input
                type="text"
                className="config-input"
                placeholder="e.g. https://productship-console.vercel.app"
                value={appUrl}
                onChange={(e) => setAppUrl(e.target.value)}
              />
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                Live URL of the console used for links in email digests (falls back to request host if empty)
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 80px', gap: '1rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  SMTP Host Server
                </label>
                <input
                  type="text"
                  className="config-input"
                  placeholder="e.g. smtp.gmail.com"
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Port
                </label>
                <input
                  type="text"
                  className="config-input"
                  placeholder="465"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  SMTP User (Email)
                </label>
                <input
                  type="text"
                  className="config-input"
                  placeholder="e.g. operations@gmail.com"
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  SMTP Password / App Token
                </label>
                <input
                  type="password"
                  className="config-input"
                  placeholder="••••••••••••••••"
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                />
              </div>
            </div>

            {/* Scheduler Configuration Section */}
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1.2rem', marginTop: '0.4rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h5 style={{ margin: 0, fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                📅 Automated Schedule Settings
              </h5>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Frequency
                  </label>
                  <select
                    className="config-input"
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value)}
                    style={{ backgroundColor: 'var(--panel-bg)', color: 'var(--text-primary)', border: '1px solid var(--border)', borderRadius: '6px', padding: '6px 12px', fontSize: '0.8rem', outline: 'none' }}
                  >
                    <option value="everyday">Everyday</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Preferred Time
                  </label>
                  <input
                    type="time"
                    className="config-input"
                    value={deliveryTime}
                    onChange={(e) => setDeliveryTime(e.target.value)}
                  />
                </div>
              </div>

              {frequency === 'weekly' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Preferred Day of Week
                  </label>
                  <select
                    className="config-input"
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(e.target.value)}
                    style={{ backgroundColor: 'var(--panel-bg)', color: 'var(--text-primary)', border: '1px solid var(--border)', borderRadius: '6px', padding: '6px 12px', fontSize: '0.8rem', outline: 'none' }}
                  >
                    <option value="Monday">Monday</option>
                    <option value="Tuesday">Tuesday</option>
                    <option value="Wednesday">Wednesday</option>
                    <option value="Thursday">Thursday</option>
                    <option value="Friday">Friday</option>
                    <option value="Saturday">Saturday</option>
                    <option value="Sunday">Sunday</option>
                  </select>
                </div>
              )}
            </div>

            {canUserEdit && (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={handleSave}
                  className="btn btn-primary"
                  style={{ fontSize: '0.8rem', padding: '8px 18px', borderRadius: '8px' }}
                >
                  Save Configurations
                </button>

                <button
                  type="button"
                  onClick={handleSend}
                  disabled={isSending || !recipient}
                  className="btn btn-outline"
                  style={{ fontSize: '0.8rem', padding: '8px 18px', borderRadius: '8px', border: '1px solid var(--primary)', color: 'var(--primary)' }}
                >
                  {isSending ? 'Sending...' : 'Send Live Digest Now'}
                </button>

                <button
                  type="button"
                  onClick={handleSendTest}
                  disabled={isSending}
                  className="btn btn-outline"
                  style={{ fontSize: '0.8rem', padding: '8px 18px', borderRadius: '8px', border: '1px solid var(--text-secondary)', color: 'var(--text-secondary)' }}
                >
                  Send Test Email
                </button>

                {isSaved && (
                  <span style={{ color: 'var(--success)', fontSize: '0.8rem', fontWeight: 600 }}>
                    ✓ Saved
                  </span>
                )}
              </div>
            )}

            {sendFeedback && (
              <div style={{
                marginTop: '0.5rem',
                padding: '10px 14px',
                borderRadius: '8px',
                backgroundColor: sendFeedback.success ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                border: `1px solid ${sendFeedback.success ? 'var(--success)' : 'var(--danger)'}`,
                fontSize: '0.8rem',
                color: sendFeedback.success ? 'var(--success)' : 'var(--danger)'
              }}>
                <span style={{ fontWeight: 600 }}>{sendFeedback.success ? 'Success: ' : 'Error: '}</span>
                {sendFeedback.message}
                {sendFeedback.testLink && (
                  <div style={{ marginTop: '6px' }}>
                    <a
                      href={sendFeedback.testLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'underline' }}
                    >
                      Open Ethereal Test Inbox (Preview Mail) ↗
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </SectionCard>
      </div>

        {/* Right Side: Live Email Preview */}
        <div style={{ flex: 1.2, display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: '400px' }}>
          <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Sparkles size={16} color="var(--primary)" /> Active Email Digest Template
          </h3>
          
          {/* Mock Email Client Container */}
          <div style={{
            border: '1.5px solid var(--border)',
            borderRadius: '12px',
            background: 'var(--panel-bg)',
            overflow: 'hidden',
            boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            maxWidth: '600px'
          }}>
            {/* Window header */}
            <div style={{
              background: 'var(--background-alt)',
              padding: '10px 16px',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ef4444' }} />
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#eab308' }} />
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#22c55e' }} />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '12px', fontWeight: 500 }}>
                Operations Status Digest Preview
              </span>
            </div>

            {/* Email Metadata */}
            <div style={{
              padding: '12px 18px',
              borderBottom: '1px solid var(--border)',
              fontSize: '0.8rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              background: 'var(--panel-bg)'
            }}>
              <div>
                <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>From:</span>{' '}
                <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                  {smtpUser ? `${workspaceName} Console <${smtpUser}>` : `${workspaceName} Console <digest@company.com>`}
                </span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>To:</span>{' '}
                <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                  {recipient || 'Stakeholder & Team <recipient@company.com>'}
                </span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Subject:</span>{' '}
                <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
                  {workspaceName} Digest — Feature Delivery & Status
                </span>
              </div>
            </div>

            {/* Email Content Frame */}
            <div style={{
              padding: '1.5rem',
              backgroundColor: '#f8fafc',
              overflowY: 'auto'
            }}>
              {/* Actual HTML Email Design */}
              <div style={{
                backgroundColor: '#ffffff',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
                padding: '20px',
                color: '#334155',
                fontSize: '13px',
                lineHeight: '1.5'
              }}>
                {/* Logo / Header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '2px solid #7c3aed', paddingBottom: '12px', marginBottom: '16px' }}>
                  <span style={{ fontSize: '20px' }}>🚢</span>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      {workspaceName}
                    </h2>
                    <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 500 }}>
                      Feature Delivery & Status Sync
                    </span>
                  </div>
                </div>

                <p style={{ margin: '0 0 12px 0', color: '#475569', fontWeight: 500 }}>
                  Hello team,
                </p>
                <p style={{ margin: '0 0 16px 0', color: '#475569', fontSize: '12px' }}>
                  Here is the summary of feature shipments and operational metrics. Please review the digest below:
                </p>

                {/* Analytics Status Banner UIUX Preview */}
                <div style={{ padding: '0 0 20px 0' }}>
                  <div style={{
                    border: '1px solid #fee2e2',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, #fff5f5 0%, #fee2e2 100%)',
                    backgroundColor: '#fff5f5',
                    padding: '18px',
                    textAlign: 'center',
                    boxSizing: 'border-box'
                  }}>
                    {/* Badge */}
                    <div style={{ display: 'inline-block', backgroundColor: '#dc2626', color: '#ffffff', fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', padding: '3px 10px', borderRadius: '20px', fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif", marginBottom: '10px' }}>
                      ⚠️ Attention Required
                    </div>
                    
                    {/* Main Metric Percentage */}
                    <div style={{ fontSize: '42px', fontWeight: 800, color: '#0f172a', lineHeight: 1, margin: '2px 0', fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" }}>
                      50%
                    </div>
                    
                    {/* Label */}
                    <div style={{ fontSize: '11px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px', fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" }}>
                      Overall Task Release Rate
                    </div>

                    {/* Progress Bar Track */}
                    <div style={{ backgroundColor: '#fecaca', borderRadius: '10px', height: '8px', overflow: 'hidden', marginBottom: '8px', display: 'flex' }}>
                      {/* Progress Bar Fill */}
                      <div style={{ width: '50%', backgroundColor: '#dc2626', borderRadius: '10px', height: '8px' }} />
                    </div>

                    {/* Released (Total Tasks) stat */}
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', marginBottom: '10px', fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" }}>
                      🚀 Released (Total Tasks): <span style={{ color: '#dc2626' }}>10 / 20</span>
                    </div>

                    {/* Status Description Message */}
                    <div style={{ fontSize: '11.5px', lineHeight: 1.4, color: '#334155', maxWidth: '380px', margin: '0 auto', fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Google Sans', 'Product Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" }}>
                      System status is warm. Release rate is below target. Action needed to resolve blockers and accelerate pending tasks.
                    </div>
                  </div>
                </div>



                {/* DIGEST TABLE */}
                <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '24px' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #e2e8f0' }}>
                      <th style={{ textAlign: 'left', padding: '6px 8px', fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                        Operation / Call Log
                      </th>
                      <th style={{ textAlign: 'right', padding: '6px 8px', fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', width: '90px' }}>
                        Status
                      </th>
                      <th style={{ textAlign: 'left', padding: '6px 12px', fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', width: '90px' }}>
                        Progress
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 8px', fontWeight: 600, color: '#1e293b' }}>
                        {getStakeholderTabLabel('tarun-meetings')} <span style={{ fontWeight: 400, color: '#64748b', fontSize: '11px' }}>(3 calls)</span>
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 700, color: '#f97316' }}>
                        10 / 20 pending
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <div style={{ flex: 1, backgroundColor: '#f1f5f9', borderRadius: '3px', height: '5px', overflow: 'hidden' }}>
                            <div style={{ width: '50%', backgroundColor: '#f97316', height: '100%', borderRadius: '3px' }} />
                          </div>
                          <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>50%</span>
                        </div>
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 8px', fontWeight: 600, color: '#1e293b' }}>
                        📞 Weekly Calls <span style={{ fontWeight: 400, color: '#64748b', fontSize: '11px' }}>(5 calls)</span>
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 700, color: '#f97316' }}>
                        8 / 15 pending
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <div style={{ flex: 1, backgroundColor: '#f1f5f9', borderRadius: '3px', height: '5px', overflow: 'hidden' }}>
                            <div style={{ width: '47%', backgroundColor: '#f97316', height: '100%', borderRadius: '3px' }} />
                          </div>
                          <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>47%</span>
                        </div>
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 8px', fontWeight: 600, color: '#1e293b' }}>
                        🎥 AMA Sessions <span style={{ fontWeight: 400, color: '#64748b', fontSize: '11px' }}>(0 sessions)</span>
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 700, color: '#2563eb' }}>
                        0 / 0 pending
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <div style={{ flex: 1, backgroundColor: '#f1f5f9', borderRadius: '3px', height: '5px', overflow: 'hidden' }}>
                            <div style={{ width: '100%', backgroundColor: '#2563eb', height: '100%', borderRadius: '3px' }} />
                          </div>
                          <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>100%</span>
                        </div>
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 8px', fontWeight: 600, color: '#1e293b' }}>
                        ⚠️ Daily Needs
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 700, color: '#ef4444' }}>
                        8 / 12 unresolved
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <div style={{ flex: 1, backgroundColor: '#f1f5f9', borderRadius: '3px', height: '5px', overflow: 'hidden' }}>
                            <div style={{ width: '33%', backgroundColor: '#ef4444', height: '100%', borderRadius: '3px' }} />
                          </div>
                          <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>33%</span>
                        </div>
                      </td>
                    </tr>
                    <tr style={{ backgroundColor: '#faf5ff' }}>
                      <td style={{ padding: '10px 8px', fontWeight: 700, color: '#7c3aed' }}>
                        🚀 Released (Last 30 Days)
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 800, color: '#7c3aed', fontSize: '13px' }}>
                        5 tasks
                      </td>
                      <td style={{ padding: '10px 12px' }} />
                    </tr>
                  </tbody>
                </table>

                {/* Visual Chart Section */}
                <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '14px', marginBottom: '20px' }}>
                  <h3 style={{ margin: '0 0 12px 0', fontSize: '11px', fontWeight: 700, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span>💬</span> User & Student Feedback Radar
                  </h3>
                  
                  <div style={{ display: 'flex', gap: '12px' }}>
                    {/* AMA Sessions Card */}
                    <div style={{ flex: 1, backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>AMA Sessions Rating</span>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                        <span style={{ fontSize: '18px', fontWeight: 800, color: '#7c3aed' }}>—</span>
                      </div>
                      <div style={{ color: '#cbd5e1', fontSize: '12px', letterSpacing: '1px' }}>☆☆☆☆☆</div>
                      <div style={{ fontSize: '9px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>0 feedback submissions</div>
                    </div>

                    {/* Weekly Calls Card */}
                    <div style={{ flex: 1, backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Weekly Calls Rating</span>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                        <span style={{ fontSize: '18px', fontWeight: 800, color: '#7c3aed' }}>4.5</span>
                        <span style={{ fontSize: '10px', color: '#94a3b8' }}>/ 5.0</span>
                      </div>
                      <div style={{ color: '#fbbf24', fontSize: '12px', letterSpacing: '1px' }}>★★★★★</div>
                      <div style={{ fontSize: '9px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>15 feedback submissions</div>
                    </div>
                  </div>
                </div>

                {/* Call to action button */}
                <div style={{ textAlign: 'center', margin: '20px 0 12px 0' }}>
                  <span
                    style={{
                      backgroundColor: '#7c3aed',
                      color: '#ffffff',
                      textDecoration: 'none',
                      padding: '8px 20px',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '12px',
                      display: 'inline-block',
                      cursor: 'default'
                    }}
                  >
                    Open Product Ship
                  </span>
                </div>

                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '12px', marginTop: '18px', fontSize: '10px', color: '#94a3b8', textAlign: 'center' }}>
                  This digest was auto-generated by the internal Product Tool. To manage email subscriptions, go to the Configuration portal.
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};


const IntegrationsSection: React.FC = () => {
  const [subTab, setSubTab] = useState<'clickup' | 'security' | 'email' | 'gemini'>('clickup');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Sub-tab Navigation */}
      <div style={{ 
        display: 'flex', 
        borderBottom: '1px solid var(--border)', 
        padding: '0.25rem 2rem 0 2rem', 
        background: 'var(--panel-bg)', 
        gap: '1.5rem' 
      }}>
        <button
          onClick={() => setSubTab('clickup')}
          style={{
            padding: '0.75rem 0.5rem',
            border: 'none',
            background: 'none',
            borderBottom: subTab === 'clickup' ? '2px solid var(--primary)' : '2px solid transparent',
            color: subTab === 'clickup' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 600,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'all 0.2s',
            outline: 'none'
          }}
        >
          ClickUp Integration
        </button>
        <button
          onClick={() => setSubTab('gemini')}
          style={{
            padding: '0.75rem 0.5rem',
            border: 'none',
            background: 'none',
            borderBottom: subTab === 'gemini' ? '2px solid var(--primary)' : '2px solid transparent',
            color: subTab === 'gemini' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 600,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'all 0.2s',
            outline: 'none'
          }}
        >
          Gemini Settings
        </button>
        <button
          onClick={() => setSubTab('security')}
          style={{
            padding: '0.75rem 0.5rem',
            border: 'none',
            background: 'none',
            borderBottom: subTab === 'security' ? '2px solid var(--primary)' : '2px solid transparent',
            color: subTab === 'security' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 600,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'all 0.2s',
            outline: 'none'
          }}
        >
          Form Security
        </button>
        <button
          onClick={() => setSubTab('email')}
          style={{
            padding: '0.75rem 0.5rem',
            border: 'none',
            background: 'none',
            borderBottom: subTab === 'email' ? '2px solid var(--primary)' : '2px solid transparent',
            color: subTab === 'email' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 600,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'all 0.2s',
            outline: 'none'
          }}
        >
          Email Digest
        </button>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {subTab === 'clickup' ? (
          <ClickupSettingsSection />
        ) : subTab === 'security' ? (
          <FormSecuritySection />
        ) : subTab === 'gemini' ? (
          <GeminiSettingsSection />
        ) : (
          <EmailDigestSettingsSection />
        )}
      </div>
    </div>
  );
};


const GroupsAndStatusesSection: React.FC = () => {
  const [subTab, setSubTab] = useState<'groups' | 'statuses' | 'clickup-statuses'>('groups');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Sub-tab Navigation */}
      <div style={{ 
        display: 'flex', 
        borderBottom: '1px solid var(--border)', 
        padding: '0.25rem 2rem 0 2rem', 
        background: 'var(--panel-bg)', 
        gap: '1.5rem' 
      }}>
        <button
          onClick={() => setSubTab('groups')}
          style={{
            padding: '0.75rem 0.5rem',
            border: 'none',
            background: 'none',
            borderBottom: subTab === 'groups' ? '2px solid var(--primary)' : '2px solid transparent',
            color: subTab === 'groups' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 600,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'all 0.2s',
            outline: 'none'
          }}
        >
          Product Groups
        </button>
        <button
          onClick={() => setSubTab('statuses')}
          style={{
            padding: '0.75rem 0.5rem',
            border: 'none',
            background: 'none',
            borderBottom: subTab === 'statuses' ? '2px solid var(--primary)' : '2px solid transparent',
            color: subTab === 'statuses' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 600,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'all 0.2s',
            outline: 'none'
          }}
        >
          Statuses
        </button>
        <button
          onClick={() => setSubTab('clickup-statuses')}
          style={{
            padding: '0.75rem 0.5rem',
            border: 'none',
            background: 'none',
            borderBottom: subTab === 'clickup-statuses' ? '2px solid var(--primary)' : '2px solid transparent',
            color: subTab === 'clickup-statuses' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 600,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'all 0.2s',
            outline: 'none'
          }}
        >
          ClickUp Statuses
        </button>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {subTab === 'groups' ? (
          <ProductGroupsSection />
        ) : subTab === 'statuses' ? (
          <StatusesSection />
        ) : (
          <ClickUpStatusesSection />
        )}
      </div>
    </div>
  );
};


const WEEKDAY_OPTIONS = [
  { day: 0, short: 'Sun', full: 'Sunday' },
  { day: 1, short: 'Mon', full: 'Monday' },
  { day: 2, short: 'Tue', full: 'Tuesday' },
  { day: 3, short: 'Wed', full: 'Wednesday' },
  { day: 4, short: 'Thu', full: 'Thursday' },
  { day: 5, short: 'Fri', full: 'Friday' },
  { day: 6, short: 'Sat', full: 'Saturday' },
];

const WorkingScheduleSection: React.FC = () => {
  const { workingDays, updateWorkingDays, holidays, updateHolidays, workingHoursPerDay, updateWorkingHoursPerDay, currentUser } = useDashboard();
  const isAdmin = currentUser ? (currentUser.isAdmin !== false) : true;
  const [newDate, setNewDate] = useState('');
  const [newName, setNewName] = useState('');

  const toggleDay = (day: number) => {
    if (!isAdmin) return;
    if (workingDays.includes(day)) {
      updateWorkingDays(workingDays.filter(d => d !== day));
    } else {
      updateWorkingDays([...workingDays, day]);
    }
  };

  const handleAddHoliday = () => {
    if (!isAdmin || !newDate) return;
    const filtered = holidays.filter(h => h.date !== newDate);
    updateHolidays([...filtered, { date: newDate, name: newName.trim() || 'Holiday' }]);
    setNewDate('');
    setNewName('');
  };

  const handleRemoveHoliday = (dateStr: string) => {
    if (!isAdmin) return;
    updateHolidays(holidays.filter(h => h.date !== dateStr));
  };

  const formatHolidayDate = (iso: string) => {
    const d = new Date(`${iso}T12:00:00`);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <SectionCard
      icon={<Calendar size={16} />}
      title="Working Days & Holidays"
      subtitle="Non-working weekdays and holidays are excluded from +days duration badges across all pages"
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', alignItems: 'start' }}>
        {/* Working Days Card */}
        <div style={{
          border: '1px solid var(--border)',
          borderRadius: '10px',
          padding: '1.15rem',
          backgroundColor: 'var(--background)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>Weekly Working Days</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 2 }}>
                Select which days of the week count toward milestone durations.
              </div>
            </div>
            {isAdmin && (
              <div style={{ display: 'flex', gap: '0.35rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.7rem', padding: '2px 8px' }}
                  onClick={() => updateWorkingDays([1, 2, 3, 4, 5])}
                >
                  Mon–Fri
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.7rem', padding: '2px 8px' }}
                  onClick={() => updateWorkingDays([1, 2, 3, 4, 5, 6])}
                >
                  Mon–Sat
                </button>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
            {WEEKDAY_OPTIONS.map(w => {
              const active = workingDays.includes(w.day);
              return (
                <button
                  key={w.day}
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => toggleDay(w.day)}
                  title={w.full}
                  style={{
                    minWidth: '52px',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: isAdmin ? 'pointer' : 'not-allowed',
                    border: active ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                    backgroundColor: active ? 'var(--primary)' : 'var(--panel-bg)',
                    color: active ? '#ffffff' : 'var(--text-muted)',
                    opacity: isAdmin ? 1 : 0.75,
                    transition: 'all 0.15s ease'
                  }}
                >
                  {w.short}
                </button>
              );
            })}
          </div>

          <div style={{
            marginTop: '1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            padding: '0.65rem 0.8rem',
            borderRadius: '8px',
            backgroundColor: 'var(--panel-bg)',
            border: '1px solid var(--border)'
          }}>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>Working Hours / Day</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Used to calculate total working hours on feature previews.</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <input
                type="number"
                min={0.5}
                max={24}
                step={0.5}
                disabled={!isAdmin}
                className="config-input"
                value={workingHoursPerDay}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (Number.isFinite(val) && val > 0) updateWorkingHoursPerDay(val);
                }}
                style={{ width: '76px', textAlign: 'center', fontWeight: 700 }}
              />
              <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 600 }}>hrs</span>
            </div>
          </div>

          <div style={{
            marginTop: '0.75rem',
            padding: '0.65rem 0.8rem',
            borderRadius: '8px',
            backgroundColor: 'var(--background-alt)',
            border: '1px solid var(--border-light)',
            fontSize: '0.74rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.45
          }}>
            <strong>{workingDays.length} working days/week · {workingHoursPerDay}h/day</strong> active ({WEEKDAY_OPTIONS.filter(w => workingDays.includes(w.day)).map(w => w.short).join(', ') || 'None'}). All <code>+Nd</code> badges skip non-working days and holidays.
          </div>
        </div>

        {/* Holidays Card */}
        <div style={{
          border: '1px solid var(--border)',
          borderRadius: '10px',
          padding: '1.15rem',
          backgroundColor: 'var(--background)'
        }}>
          <div style={{ marginBottom: '0.75rem' }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Holidays ({holidays.length})
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 2 }}>
              Add company holidays or non-working dates to exclude from day counts.
            </div>
          </div>

          {isAdmin && (
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.9rem', flexWrap: 'wrap' }}>
              <input
                type="date"
                className="config-input"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                style={{ width: '150px' }}
              />
              <input
                type="text"
                className="config-input"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Holiday name (e.g. Diwali)…"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddHoliday();
                }}
                style={{ flex: 1, minWidth: '150px' }}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!newDate}
                onClick={handleAddHoliday}
                style={{ height: '34px' }}
              >
                <Plus size={14} /> Add
              </button>
            </div>
          )}

          {holidays.length === 0 ? (
            <div style={{
              padding: '1.5rem 1rem',
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: '0.78rem',
              border: '1px dashed var(--border)',
              borderRadius: '8px'
            }}>
              No holidays configured yet.
            </div>
          ) : (
            <div style={{ maxHeight: '300px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '8px' }}>
              <table className="grid-table" style={{ width: '100%' }}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Holiday Name</th>
                    {isAdmin && <th style={{ width: 52, textAlign: 'right' }}></th>}
                  </tr>
                </thead>
                <tbody>
                  {holidays.map(h => (
                    <tr key={h.date}>
                      <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{formatHolidayDate(h.date)}</td>
                      <td style={{ color: 'var(--text-secondary)' }}>{h.name || 'Holiday'}</td>
                      {isAdmin && (
                        <td style={{ textAlign: 'right' }}>
                          <IconBtn onClick={() => handleRemoveHoliday(h.date)} danger title="Remove holiday">
                            <Trash2 size={13} />
                          </IconBtn>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </SectionCard>
  );
};

const StakeholderTabsSection: React.FC = () => {
  const { stakeholderTabs, updateStakeholderTabs, workspaceName, workspaceLogoUrl, updateWorkspaceBranding, activeWorkspace, canUserEdit, confirm, alert } = useDashboard();
  const [newTabName, setNewTabName] = useState('');
  const [newTabColor, setNewTabColor] = useState('#7b61ff');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [brandName, setBrandName] = useState(workspaceName);
  const [brandLogo, setBrandLogo] = useState(workspaceLogoUrl);
  const [brandSaved, setBrandSaved] = useState(false);

  const [wsMembers, setWsMembers] = useState<any[]>([]);
  const [wsInvites, setWsInvites] = useState<any[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'member' | 'viewer'>('member');
  const [inviteStatusMsg, setInviteStatusMsg] = useState<string | null>(null);

  const loadWorkspaceMembers = async () => {
    try {
      const headers: Record<string, string> = {
        'x-workspace-id': activeWorkspace?.id || localStorage.getItem('active-workspace-id') || 'ws-default'
      };
      const authToken = localStorage.getItem('auth-token');
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      if (savedUserId) headers['x-user-id'] = savedUserId;
      const res = await fetch('/api/data?action=workspace-members', { headers });
      if (res.ok) {
        const d = await res.json();
        if (d.success) {
          setWsMembers(d.members || []);
          setWsInvites(d.invites || []);
        }
      }
    } catch {}
  };

  useEffect(() => {
    void loadWorkspaceMembers();
  }, [activeWorkspace?.id]);

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !canUserEdit) return;
    setInviteStatusMsg(null);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-workspace-id': activeWorkspace?.id || localStorage.getItem('active-workspace-id') || 'ws-default'
    };
    const authToken = localStorage.getItem('auth-token');
    const savedUserId = localStorage.getItem('logged-in-user-id');
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    if (savedUserId) headers['x-user-id'] = savedUserId;

    const res = await fetch('/api/data', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: 'invite-member',
        type: 'workspaces',
        id: null,
        data: { email: inviteEmail.trim(), role: inviteRole }
      })
    });
    const d = await res.json();
    if (!res.ok || !d.success) {
      setInviteStatusMsg(d.error || 'Failed to invite member.');
      return;
    }
    setInviteEmail('');
    setInviteStatusMsg(`Invited ${d.invite?.email}. Invite link: ${window.location.origin}/?invite=${d.invite?.token}`);
    void loadWorkspaceMembers();
  };

  useEffect(() => {
    setBrandName(workspaceName);
    setBrandLogo(workspaceLogoUrl);
  }, [workspaceName, workspaceLogoUrl]);

  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUserEdit) return;
    updateWorkspaceBranding(brandName, brandLogo);
    setBrandSaved(true);
    setTimeout(() => setBrandSaved(false), 2000);
  };

  const sortedTabs = [...stakeholderTabs].sort((a, b) => (a.order || 0) - (b.order || 0));

  const handleAddTab = async () => {
    const label = newTabName.trim();
    if (!label) return;
    if (sortedTabs.some(t => t.label.trim().toLowerCase() === label.toLowerCase())) {
      await alert(`A tab named "${label}" already exists.`, 'Duplicate Tab', 'OK', 'warning');
      return;
    }
    const next = [
      ...sortedTabs,
      {
        id: `stakeholder-${Date.now()}`,
        label,
        color: newTabColor,
        order: sortedTabs.length
      }
    ];
    updateStakeholderTabs(next);
    setNewTabName('');
  };

  const handleSaveRename = async (id: string) => {
    const label = editingName.trim();
    if (!label) return;
    if (sortedTabs.some(t => t.id !== id && t.label.trim().toLowerCase() === label.toLowerCase())) {
      await alert(`A tab named "${label}" already exists.`, 'Duplicate Tab', 'OK', 'warning');
      return;
    }
    updateStakeholderTabs(sortedTabs.map(t => t.id === id ? { ...t, label } : t));
    setEditingId(null);
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= sortedTabs.length) return;
    const copy = [...sortedTabs];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    updateStakeholderTabs(copy.map((t, i) => ({ ...t, order: i })));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <SectionCard
        icon={<Sparkles size={16} />}
        title="Workspace Branding"
        subtitle="Customize the application name and logo shown in the sidebar, login screen, shared docs, and email digests"
      >
        <form onSubmit={handleSaveBranding} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.75rem', alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}>Workspace Name</label>
            <input
              type="text"
              className="config-input"
              disabled={!canUserEdit}
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="e.g. Acme Product Ops"
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}>Logo Image URL (optional)</label>
            <input
              type="url"
              className="config-input"
              disabled={!canUserEdit}
              value={brandLogo}
              onChange={(e) => setBrandLogo(e.target.value)}
              placeholder="https://example.com/logo.png"
              style={{ width: '100%' }}
            />
          </div>
          {canUserEdit && (
            <button type="submit" className="btn btn-primary" style={{ height: '38px', padding: '0 16px' }}>
              {brandSaved ? 'Saved ✓' : 'Save Branding'}
            </button>
          )}
        </form>
      </SectionCard>

      <SectionCard
        icon={<Users size={16} />}
        title="Stakeholder Meeting Tabs"
        subtitle="Customize the stakeholder meeting tabs in the left sidebar or add new stakeholder streams without affecting existing data"
      >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: '720px' }}>
        {canUserEdit && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="config-input"
              placeholder="New stakeholder tab name (e.g. Stakeholder 4, Faculty, Partners)..."
              value={newTabName}
              onChange={(e) => setNewTabName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void handleAddTab(); }}
              style={{ flex: 1, minWidth: '240px', padding: '7px 10px' }}
            />
            <input
              type="color"
              value={newTabColor}
              onChange={(e) => setNewTabColor(e.target.value)}
              title="Badge color"
              style={{ width: '36px', height: '34px', padding: '2px', border: '1px solid var(--border)', borderRadius: '6px', background: 'var(--background)', cursor: 'pointer' }}
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleAddTab()}>
              <Plus size={14} /> Add Stakeholder Tab
            </button>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {sortedTabs.map((tab, idx) => {
            const isLegacy = Boolean(tab.legacyKey);
            return (
              <div
                key={tab.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '0.65rem 0.9rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  background: 'var(--panel-bg)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
                  <input
                    type="color"
                    disabled={!canUserEdit}
                    value={tab.color || '#7b61ff'}
                    onChange={(e) => updateStakeholderTabs(sortedTabs.map(t => t.id === tab.id ? { ...t, color: e.target.value } : t))}
                    title="Tab badge color"
                    style={{ width: '26px', height: '26px', padding: '1px', border: '1px solid var(--border)', borderRadius: '6px', background: 'transparent', cursor: canUserEdit ? 'pointer' : 'default' }}
                  />
                  {editingId === tab.id ? (
                    <input
                      autoFocus
                      type="text"
                      className="config-input"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleSaveRename(tab.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      style={{ flex: 1, padding: '4px 8px' }}
                    />
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>{tab.label}</strong>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', padding: '1px 6px', borderRadius: '999px', border: '1px solid var(--border)' }}>
                        {isLegacy ? `Built-in (${tab.id})` : 'Custom'}
                      </span>
                    </div>
                  )}
                </div>

                {canUserEdit && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    {editingId === tab.id ? (
                      <>
                        <IconBtn onClick={() => void handleSaveRename(tab.id)} success title="Save"><Check size={13} /></IconBtn>
                        <IconBtn onClick={() => setEditingId(null)} title="Cancel"><X size={13} /></IconBtn>
                      </>
                    ) : (
                      <>
                        <IconBtn onClick={() => handleMove(idx, -1)} title="Move up"><ChevronUp size={13} /></IconBtn>
                        <IconBtn onClick={() => handleMove(idx, 1)} title="Move down"><ChevronDown size={13} /></IconBtn>
                        <IconBtn onClick={() => { setEditingId(tab.id); setEditingName(tab.label); }} title="Rename"><Pencil size={13} /></IconBtn>
                        {!isLegacy && (
                          <IconBtn
                            danger
                            title="Delete custom tab"
                            onClick={async () => {
                              if (await confirm(`Remove "${tab.label}" from sidebar? Existing meetings in the database are not deleted.`, 'Remove Tab')) {
                                updateStakeholderTabs(sortedTabs.filter(t => t.id !== tab.id));
                              }
                            }}
                          >
                            <Trash2 size={13} />
                          </IconBtn>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      </SectionCard>

      <SectionCard
        icon={<Users size={16} />}
        title="Workspace Members & Invites"
        subtitle="Invite teammates by Google email to collaborate in this workspace"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: '720px' }}>
          {canUserEdit && (
            <form onSubmit={handleInviteMember} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="email"
                required
                className="config-input"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@company.com"
                style={{ flex: 1, minWidth: '220px' }}
              />
              <select
                className="config-input"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as any)}
                style={{ width: '130px' }}
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
                <option value="viewer">Viewer</option>
              </select>
              <button type="submit" className="btn btn-primary" style={{ height: '38px', padding: '0 16px' }}>
                <Plus size={14} /> Send Invite
              </button>
            </form>
          )}
          {inviteStatusMsg && (
            <div style={{ fontSize: '0.78rem', padding: '8px 10px', borderRadius: '8px', background: 'var(--background-alt)', border: '1px solid var(--border)', wordBreak: 'break-all' }}>
              {inviteStatusMsg}
            </div>
          )}

          {wsInvites.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Pending Invites ({wsInvites.length})</div>
              {wsInvites.map(inv => (
                <div key={inv.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--panel-bg)' }}>
                  <div>
                    <strong style={{ fontSize: '0.84rem' }}>{inv.email}</strong>
                    <span style={{ marginLeft: '8px', fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>({inv.role})</span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '4px 10px', fontSize: '0.74rem' }}
                      onClick={() => navigator.clipboard.writeText(`${window.location.origin}/?invite=${inv.token}`)}
                    >
                      Copy Link
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Members ({wsMembers.length})</div>
            {wsMembers.map(m => (
              <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--panel-bg)' }}>
                <div>
                  <strong style={{ fontSize: '0.84rem' }}>{m.name || m.email}</strong>
                  <span style={{ marginLeft: '8px', fontSize: '0.74rem', color: 'var(--text-muted)' }}>{m.email}</span>
                </div>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', border: '1px solid var(--border)', textTransform: 'capitalize' }}>
                  {m.role}
                </span>
              </div>
            ))}
          </div>
        </div>
      </SectionCard>
    </div>
  );
};

type ConfigTab = 'speakers' | 'groups' | 'statuses' | 'programs' | 'stakeholders' | 'integrations' | 'forms' | 'calendar' | 'schedule' | 'platform';

const CONFIG_TABS: { id: ConfigTab; label: string; icon: React.ReactNode }[] = [
  { id: 'speakers', label: 'POC Owners / Speakers', icon: <Users size={15} /> },
  { id: 'groups',   label: 'Groups & Statuses',      icon: <Layers size={15} /> },
  { id: 'programs', label: 'Categories & Programs',  icon: <Layers size={15} /> },
  { id: 'stakeholders', label: 'Stakeholder Tabs',   icon: <Users size={15} /> },
  { id: 'integrations', label: 'Integrations',       icon: <Link size={15} /> },
  { id: 'forms',    label: 'Form Builder',           icon: <ClipboardList size={15} /> },
  { id: 'calendar', label: 'Sharable Calendar',      icon: <Calendar size={15} /> },
  { id: 'schedule', label: 'Working Days & Holidays', icon: <Calendar size={15} /> },
  { id: 'platform', label: 'Platform Stats',         icon: <Sparkles size={15} /> }
];

const PlatformStatsSection: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedWsMembers, setSelectedWsMembers] = useState<{ workspaceName: string; members: any[] } | null>(null);
  const [selectedUserJourney, setSelectedUserJourney] = useState<{
    loading: boolean;
    user?: {
      id: string;
      name: string;
      email: string;
      createdAt: string | null;
      lastLoginAt: string | null;
      lastActiveAt: string | null;
      loginCount: number;
      lastWorkspaceName: string;
      lastTabLabel: string;
    };
    tabsUsed: Array<{ workspaceId: string; workspaceName: string; tabId: string; tabLabel: string; visitCount: number; editCount: number; lastActivityAt: string | null }>;
    recentEvents: Array<{ eventType: string; workspaceName: string; tabLabel: string; detail: string; createdAt: string | null }>;
  } | null>(null);

  const openUserJourneyModal = async (userId: string) => {
    setSelectedUserJourney({ loading: true, tabsUsed: [], recentEvents: [] });
    try {
      const headers: Record<string, string> = {};
      const authToken = localStorage.getItem('auth-token');
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      if (savedUserId) headers['x-user-id'] = savedUserId;
      const res = await fetch(`/api/data?action=platform-user-journey&userId=${encodeURIComponent(userId)}`, { headers });
      const data = await res.json();
      if (res.ok && data.success) {
        setSelectedUserJourney({
          loading: false,
          user: data.user,
          tabsUsed: Array.isArray(data.tabsUsed) ? data.tabsUsed : [],
          recentEvents: Array.isArray(data.recentEvents) ? data.recentEvents : []
        });
      } else {
        setSelectedUserJourney(null);
      }
    } catch {
      setSelectedUserJourney(null);
    }
  };
  const [selectedWsTabs, setSelectedWsTabs] = useState<{
    loading: boolean;
    workspaceName: string;
    mostVisitedTab: { id: string; label: string; visitCount: number; lastVisitedAt: string | null } | null;
    tabs: Array<{ id: string; label: string; group: string; taskCount: number | null; visitCount: number; lastVisitedAt: string | null }>;
  } | null>(null);

  const openWorkspaceTabsModal = async (ws: { id: string; name: string }) => {
    setSelectedWsTabs({ loading: true, workspaceName: ws.name, mostVisitedTab: null, tabs: [] });
    try {
      const headers: Record<string, string> = {};
      const authToken = localStorage.getItem('auth-token');
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      if (savedUserId) headers['x-user-id'] = savedUserId;
      const res = await fetch(`/api/data?action=platform-workspace-tabs&wsId=${encodeURIComponent(ws.id)}`, { headers });
      const data = await res.json();
      if (res.ok && data.success) {
        setSelectedWsTabs({
          loading: false,
          workspaceName: ws.name,
          mostVisitedTab: data.mostVisitedTab || null,
          tabs: Array.isArray(data.tabs) ? data.tabs : []
        });
      } else {
        setSelectedWsTabs(null);
      }
    } catch {
      setSelectedWsTabs(null);
    }
  };
  const [stats, setStats] = useState<{
    summary: {
      totalUsers: number;
      newUsers7d: number;
      newUsers30d: number;
      totalWorkspaces: number;
      activeWorkspaces7d: number;
      pendingInvites: number;
      totalTasks: number;
      totalMeetings: number;
      totalClickupLinked: number;
      totalCampaigns: number;
      totalPublicDocViews: number;
    };
    featureAdoption: Array<{ feature: string; workspacesUsing: number; totalItems: number }>;
    weeklyGrowth: Array<{ label: string; users: number; workspaces: number }>;
    users: any[];
    workspaces: any[];
  } | null>(null);

  const loadStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const headers: Record<string, string> = {};
      const authToken = localStorage.getItem('auth-token');
      const savedUserId = localStorage.getItem('logged-in-user-id');
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      if (savedUserId) headers['x-user-id'] = savedUserId;
      const res = await fetch('/api/data?action=platform-stats', { headers });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Unable to load tool analytics');
      } else {
        setStats(data);
      }
    } catch (e: any) {
      setError(e.message || 'Network error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStats();
  }, []);

  const q = search.trim().toLowerCase();
  const filteredWorkspaces = (stats?.workspaces || []).filter(w =>
    !q || String(w.name || '').toLowerCase().includes(q) || String(w.ownerEmail || '').toLowerCase().includes(q)
  );
  const maxGrowth = Math.max(1, ...(stats?.weeklyGrowth || []).map(g => Math.max(g.users, g.workspaces)));

  return (
    <SectionCard
      icon={<Sparkles size={16} />}
      title="Product Ship — Tool & Platform Analytics"
      subtitle="Platform-wide sign-ups, workspace activity, and feature adoption across all tenants (Platform Owner only)"
    >
        {loading ? (
          <div style={{ padding: '1.5rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading tool analytics...</div>
        ) : error ? (
          <div style={{ padding: '1rem', color: 'var(--danger)', fontSize: '0.85rem' }}>{error}</div>
        ) : stats && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {/* Top SaaS & Usage KPIs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '0.75rem' }}>
              {[
                { label: 'TOTAL ACCOUNTS', val: stats.summary.totalUsers, sub: `+${stats.summary.newUsers7d} in 7d`, color: 'var(--primary)' },
                { label: 'WORKSPACES', val: stats.summary.totalWorkspaces, sub: `${stats.summary.activeWorkspaces7d} active (7d)`, color: '#10b981' },
                { label: 'TASKS TRACKED', val: stats.summary.totalTasks, sub: `${stats.summary.totalClickupLinked} ClickUp linked`, color: '#2563eb' },
                { label: 'MEETINGS LOGGED', val: stats.summary.totalMeetings, sub: `${stats.summary.totalCampaigns} campaigns`, color: '#d97706' },
                { label: 'PUBLIC DOC VIEWS', val: stats.summary.totalPublicDocViews, sub: `${stats.summary.pendingInvites} pending invites`, color: '#db2777' }
              ].map(k => (
                <div key={k.label} style={{ padding: '0.9rem 1rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--background)' }}>
                  <div style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-muted)' }}>{k.label}</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 850, color: k.color, marginTop: '2px' }}>{k.val}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>{k.sub}</div>
                </div>
              ))}
            </div>

            {/* Growth Line Graph + Feature Adoption */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
              <div style={{ padding: '1rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--background)' }}>
                <div style={{ fontSize: '0.76rem', fontWeight: 700, marginBottom: '0.6rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                  <span>Weekly Sign-Ups vs. Workspaces (Last 6 Weeks)</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#7c3aed' }} /> Users
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981' }} /> Workspaces
                    </span>
                  </div>
                </div>
                {(() => {
                  const pts = stats.weeklyGrowth || [];
                  const W = 640;
                  const H = 195;
                  const padL = 28;
                  const padR = 18;
                  const padT = 16;
                  const padB = 26;
                  const plotW = W - padL - padR;
                  const plotH = H - padT - padB;
                  const stepX = pts.length > 1 ? plotW / (pts.length - 1) : 0;
                  const getX = (i: number) => (pts.length === 1 ? padL + plotW / 2 : padL + i * stepX);
                  const getY = (v: number) => padT + plotH - (v / maxGrowth) * plotH;
                  const userPts = pts.map((p, i) => `${getX(i)},${getY(p.users)}`).join(' ');
                  const wsPts = pts.map((p, i) => `${getX(i)},${getY(p.workspaces)}`).join(' ');
                  const userArea = pts.length > 0
                    ? `${getX(0)},${padT + plotH} ${userPts} ${getX(pts.length - 1)},${padT + plotH}`
                    : '';

                  return (
                    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
                      <defs>
                        <linearGradient id="platformUserAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.22" />
                          <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.01" />
                        </linearGradient>
                      </defs>
                      {[0, 0.5, 1].map(frac => {
                        const y = padT + plotH * (1 - frac);
                        const tickVal = Math.round(maxGrowth * frac);
                        return (
                          <g key={frac}>
                            <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--border)" strokeDasharray="3 3" strokeWidth="1" />
                            <text x={padL - 6} y={y + 3.5} textAnchor="end" fontSize="11" fill="var(--text-muted)">{tickVal}</text>
                          </g>
                        );
                      })}
                      {userArea && <polygon points={userArea} fill="url(#platformUserAreaGrad)" />}
                      {pts.length > 1 && (
                        <>
                          <polyline fill="none" stroke="#7c3aed" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" points={userPts} />
                          <polyline fill="none" stroke="#10b981" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" points={wsPts} />
                        </>
                      )}
                      {pts.map((p, i) => {
                        const cx = getX(i);
                        const uy = getY(p.users);
                        const wy = getY(p.workspaces);
                        return (
                          <g key={p.label}>
                            <circle cx={cx} cy={uy} r="4.5" fill="#7c3aed" stroke="var(--panel-bg)" strokeWidth="1.5">
                              <title>{`${p.label}: ${p.users} new users`}</title>
                            </circle>
                            <circle cx={cx} cy={wy} r="4.5" fill="#10b981" stroke="var(--panel-bg)" strokeWidth="1.5">
                              <title>{`${p.label}: ${p.workspaces} new workspaces`}</title>
                            </circle>
                            <text x={cx} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--text-muted)">{p.label}</text>
                          </g>
                        );
                      })}
                    </svg>
                  );
                })()}
              </div>

              <div style={{ padding: '1rem 1.15rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--background)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Feature Adoption Across Workspaces</span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>{stats.summary.totalWorkspaces} total workspace{stats.summary.totalWorkspaces === 1 ? '' : 's'}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {stats.featureAdoption.map(f => {
                    const pct = stats.summary.totalWorkspaces > 0 ? Math.round((f.workspacesUsing / stats.summary.totalWorkspaces) * 100) : 0;
                    return (
                      <div key={f.feature}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', marginBottom: '5px', gap: '8px' }}>
                          <span style={{ fontWeight: 650, color: 'var(--text-primary)' }}>{f.feature}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                              {f.totalItems.toLocaleString()} items
                            </span>
                            <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--primary)', background: 'var(--primary-glow)', padding: '1px 7px', borderRadius: '999px' }}>
                              {pct}% ({f.workspacesUsing}/{stats.summary.totalWorkspaces})
                            </span>
                          </div>
                        </div>
                        <div style={{ height: '7px', borderRadius: '999px', background: 'var(--border)', overflow: 'hidden' }}>
                          <div style={{ width: `${pct}%`, height: '100%', background: 'linear-gradient(90deg, #7c3aed, #6366f1)', borderRadius: '999px' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <input
                type="text"
                className="config-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search accounts or workspaces by name/email..."
                style={{ maxWidth: '340px', width: '100%' }}
              />
              <button type="button" onClick={() => void loadStats()} className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '6px 12px' }}>
                Refresh
              </button>
            </div>

            {/* Per-Workspace Activity */}
            <div>
              <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                Workspace Activity ({filteredWorkspaces.length})
              </div>
              <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
                <table className="grid-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>Workspace</th>
                      <th>Owner</th>
                      <th>Members</th>
                      <th>Tasks</th>
                      <th>ClickUp</th>
                      <th>Comms</th>
                      <th>Doc Views</th>
                      <th>Last Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredWorkspaces.map(w => (
                      <tr
                        key={w.id}
                        onClick={() => void openWorkspaceTabsModal(w)}
                        style={{ cursor: 'pointer' }}
                        title="Click to inspect all tabs, task counts & visit history"
                      >
                        <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{w.name}</td>
                        <td style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>{w.ownerEmail}</td>
                        <td>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedWsMembers({ workspaceName: w.name, members: w.members || [] });
                            }}
                            style={{
                              background: 'var(--primary-glow)',
                              color: 'var(--primary)',
                              border: 'none',
                              borderRadius: '999px',
                              padding: '2px 10px',
                              fontWeight: 700,
                              fontSize: '0.76rem',
                              cursor: 'pointer'
                            }}
                            title="Click to view workspace members"
                          >
                            {w.memberCount}
                          </button>
                        </td>
                        <td>{w.taskCount}</td>
                        <td>{w.clickupCount}</td>
                        <td>{w.campaignCount}</td>
                        <td>{w.docViews}</td>
                        <td style={{ color: 'var(--text-muted)', fontSize: '0.76rem' }}>
                          {w.lastActiveAt ? new Date(w.lastActiveAt).toLocaleDateString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      {selectedWsTabs && (
        <div
          onClick={() => setSelectedWsTabs(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1.5rem' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: '820px', maxWidth: '95vw', maxHeight: '84vh', display: 'flex', flexDirection: 'column', background: 'var(--panel-bg)', border: '1px solid var(--border)', borderRadius: '14px', boxShadow: '0 20px 50px rgba(0,0,0,0.3)', overflow: 'hidden' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>{selectedWsTabs.workspaceName} — Tabs &amp; Activity</h3>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                  {selectedWsTabs.mostVisitedTab ? (
                    <>
                      Most Visited Tab:{' '}
                      <strong style={{ color: 'var(--primary)' }}>
                        {selectedWsTabs.mostVisitedTab.label} ({selectedWsTabs.mostVisitedTab.visitCount} visits)
                      </strong>
                    </>
                  ) : (
                    'Tab visit tracking starts as you navigate tabs'
                  )}
                </div>
              </div>
              <button type="button" onClick={() => setSelectedWsTabs(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ overflowY: 'auto', flex: 1 }}>
              {selectedWsTabs.loading ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading workspace tabs...</div>
              ) : (
                <table className="grid-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>Tab</th>
                      <th>Section</th>
                      <th>Tasks / Items</th>
                      <th>Visits</th>
                      <th>Last Visited</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedWsTabs.tabs.map(t => {
                      const isMostVisited = selectedWsTabs.mostVisitedTab?.id === t.id;
                      return (
                        <tr key={t.id} style={isMostVisited ? { background: 'var(--primary-glow)' } : undefined}>
                          <td style={{ fontWeight: 700 }}>
                            {t.label}
                            {isMostVisited && (
                              <span style={{ marginLeft: '8px', fontSize: '0.66rem', fontWeight: 700, color: 'var(--primary)', padding: '1px 6px', borderRadius: '999px', border: '1px solid var(--primary)' }}>
                                Most Visited
                              </span>
                            )}
                          </td>
                          <td style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>{t.group}</td>
                          <td style={{ fontWeight: 600 }}>{t.taskCount === null ? '—' : t.taskCount}</td>
                          <td style={{ fontWeight: 600 }}>{t.visitCount}</td>
                          <td style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                            {t.lastVisitedAt ? new Date(t.lastVisitedAt).toLocaleString() : 'Not visited yet'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {selectedWsMembers && (
        <div
          onClick={() => setSelectedWsMembers(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1.5rem' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: '940px', maxWidth: '95vw', maxHeight: '82vh', display: 'flex', flexDirection: 'column', background: 'var(--panel-bg)', border: '1px solid var(--border)', borderRadius: '14px', boxShadow: '0 20px 50px rgba(0,0,0,0.3)', overflow: 'hidden' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>{selectedWsMembers.workspaceName} — Members ({selectedWsMembers.members.length})</h3>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>Click any member to see if they logged in, where they left off, and what tabs they use</div>
              </div>
              <button type="button" onClick={() => setSelectedWsMembers(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ overflowY: 'auto', overflowX: 'auto', flex: 1 }}>
              <table className="grid-table" style={{ width: '100%', tableLayout: 'auto' }}>
                <thead>
                  <tr>
                    <th style={{ padding: '0.65rem 0.9rem' }}>Member</th>
                    <th style={{ padding: '0.65rem 0.75rem' }}>Role</th>
                    <th style={{ padding: '0.65rem 0.75rem' }}>Last Login</th>
                    <th style={{ padding: '0.65rem 0.75rem' }}>Last Active</th>
                    <th style={{ padding: '0.65rem 0.9rem' }}>Left Off At</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedWsMembers.members.map((m: any) => (
                    <tr
                      key={`${m.id}-${m.email}`}
                      onClick={() => void openUserJourneyModal(m.id)}
                      style={{ cursor: 'pointer' }}
                      title="Click to inspect this user's full journey"
                    >
                      <td style={{ padding: '0.65rem 0.9rem' }}>
                        <div style={{ fontWeight: 700, color: 'var(--primary)', lineHeight: 1.25 }}>{m.name}</div>
                        <div style={{ color: 'var(--text-secondary)', fontSize: '0.74rem', marginTop: '1px', wordBreak: 'break-word' }}>{m.email}</div>
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', textTransform: 'capitalize', fontWeight: 600, whiteSpace: 'nowrap' }}>{m.role}</td>
                      <td style={{ padding: '0.65rem 0.75rem', color: 'var(--text-muted)', fontSize: '0.76rem', whiteSpace: 'nowrap' }}>
                        {m.lastLoginAt ? new Date(m.lastLoginAt).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Never'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', color: 'var(--text-muted)', fontSize: '0.76rem', whiteSpace: 'nowrap' }}>
                        {m.lastActiveAt ? new Date(m.lastActiveAt).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.9rem', fontWeight: 600, fontSize: '0.78rem' }}>
                        {m.lastTabLabel || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {selectedUserJourney && (
        <div
          onClick={() => setSelectedUserJourney(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '1.5rem' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: '900px', maxWidth: '96vw', maxHeight: '86vh', display: 'flex', flexDirection: 'column', background: 'var(--panel-bg)', border: '1px solid var(--border)', borderRadius: '14px', boxShadow: '0 24px 60px rgba(0,0,0,0.35)', overflow: 'hidden' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800 }}>
                  {selectedUserJourney.user ? `${selectedUserJourney.user.name} (${selectedUserJourney.user.email})` : 'User Journey'}
                </h3>
                {selectedUserJourney.user && (
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {selectedUserJourney.user.loginCount} logins • Last login: {selectedUserJourney.user.lastLoginAt ? new Date(selectedUserJourney.user.lastLoginAt).toLocaleString() : 'Never logged in yet'}
                  </div>
                )}
              </div>
              <button type="button" onClick={() => setSelectedUserJourney(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ overflowY: 'auto', flex: 1, padding: '1.15rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {selectedUserJourney.loading ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading user journey...</div>
              ) : selectedUserJourney.user && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.75rem' }}>
                    {[
                      { label: 'LOGGED IN?', val: selectedUserJourney.user.lastLoginAt ? 'Yes' : 'Not yet', sub: selectedUserJourney.user.lastLoginAt ? new Date(selectedUserJourney.user.lastLoginAt).toLocaleDateString() : 'Pending first login', color: selectedUserJourney.user.lastLoginAt ? '#10b981' : '#64748b' },
                      { label: 'LEFT OFF AT (TAB)', val: selectedUserJourney.user.lastTabLabel || '—', sub: selectedUserJourney.user.lastWorkspaceName, color: 'var(--primary)' },
                      { label: 'LAST ACTIVE', val: selectedUserJourney.user.lastActiveAt ? new Date(selectedUserJourney.user.lastActiveAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—', sub: selectedUserJourney.user.lastActiveAt ? new Date(selectedUserJourney.user.lastActiveAt).toLocaleDateString() : 'No activity', color: '#2563eb' },
                      { label: 'TABS USED', val: selectedUserJourney.tabsUsed.length, sub: `${selectedUserJourney.recentEvents.length} recent events`, color: '#d97706' }
                    ].map(c => (
                      <div key={c.label} style={{ padding: '0.8rem 0.9rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--background)' }}>
                        <div style={{ fontSize: '0.64rem', fontWeight: 700, color: 'var(--text-muted)' }}>{c.label}</div>
                        <div style={{ fontSize: '1.05rem', fontWeight: 800, color: c.color, marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.val}</div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '2px' }}>{c.sub}</div>
                      </div>
                    ))}
                  </div>

                  <div>
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.45rem' }}>
                      What They Use ({selectedUserJourney.tabsUsed.length} tabs)
                    </div>
                    <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
                      <table className="grid-table" style={{ width: '100%' }}>
                        <thead>
                          <tr>
                            <th>Tab</th>
                            <th>Workspace</th>
                            <th>Visits</th>
                            <th>Edits / Creates</th>
                            <th>Last Used</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedUserJourney.tabsUsed.length === 0 ? (
                            <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1rem' }}>No tab activity recorded yet.</td></tr>
                          ) : selectedUserJourney.tabsUsed.map(t => (
                            <tr key={`${t.workspaceId}-${t.tabId}`}>
                              <td style={{ fontWeight: 700 }}>{t.tabLabel}</td>
                              <td style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>{t.workspaceName}</td>
                              <td>{t.visitCount}</td>
                              <td>{t.editCount}</td>
                              <td style={{ color: 'var(--text-muted)', fontSize: '0.76rem' }}>{t.lastActivityAt ? new Date(t.lastActivityAt).toLocaleString() : '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.45rem' }}>
                      Recent Activity Timeline
                    </div>
                    <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
                      <table className="grid-table" style={{ width: '100%' }}>
                        <thead>
                          <tr>
                            <th>Action</th>
                            <th>Tab</th>
                            <th>Workspace</th>
                            <th>When</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedUserJourney.recentEvents.length === 0 ? (
                            <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1rem' }}>No recent events recorded yet.</td></tr>
                          ) : selectedUserJourney.recentEvents.map((ev, i) => (
                            <tr key={i}>
                              <td style={{ fontWeight: 600 }}>{ev.detail || ev.eventType}</td>
                              <td>{ev.tabLabel || '—'}</td>
                              <td style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>{ev.workspaceName || '—'}</td>
                              <td style={{ color: 'var(--text-muted)', fontSize: '0.76rem' }}>{ev.createdAt ? new Date(ev.createdAt).toLocaleString() : '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </SectionCard>
  );
};

const LockedIntegrationsView: React.FC = () => {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      flex: 1,
      padding: '4rem 2rem',
      textAlign: 'center',
      background: 'var(--background-alt)',
      borderRadius: '12px',
      margin: '1.5rem 2rem',
      border: '1px solid var(--border-light)',
      boxShadow: 'inset 0 0 20px rgba(0,0,0,0.05)'
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '72px',
        height: '72px',
        borderRadius: '50%',
        backgroundColor: 'rgba(239, 68, 68, 0.08)',
        border: '1px solid rgba(239, 68, 68, 0.15)',
        color: 'var(--danger)',
        marginBottom: '1.5rem',
        boxShadow: '0 8px 16px rgba(0,0,0,0.03)'
      }}>
        <Lock size={32} />
      </div>
      <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
        Integrations Locked
      </h3>
      <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-muted)', maxWidth: '400px', lineHeight: '1.5' }}>
        You do not have the required administrative permissions to view or configure ClickUp integrations. Please contact a system administrator if you require access.
      </p>
    </div>
  );
};


const ClickupTeamSection: React.FC = () => {
  const { clickupApiKey, canUserEdit, teamClickupMembers, updateTeamClickupMembers, clickupMemberRoles, updateClickupMemberRoles } = useDashboard();
  const [allClickupUsers, setAllClickupUsers] = useState<Array<{ name: string; email: string }>>([]);
  const [loadingCuUsers, setLoadingCuUsers] = useState(false);
  const [cuUserSearch, setCuUserSearch] = useState('');
  const [myTeamSearch, setMyTeamSearch] = useState('');
  const [isAllUsersDrawerOpen, setIsAllUsersDrawerOpen] = useState(false);

  useEffect(() => {
    if (!clickupApiKey) {
      setAllClickupUsers([]);
      return;
    }
    let cancelled = false;
    const loadMembers = async () => {
      setLoadingCuUsers(true);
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
          setAllClickupUsers(Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name)));
        }
      } catch {
        // ignore fetch errors
      } finally {
        if (!cancelled) setLoadingCuUsers(false);
      }
    };
    loadMembers();
    return () => { cancelled = true; };
  }, [clickupApiKey]);

  const roleOptions = [
    { key: 'specs', label: 'Specs', color: '#6366f1' },
    { key: 'uiux', label: 'UI/UX', color: '#ec4899' },
    { key: 'review', label: 'Review', color: '#8b5cf6' },
    { key: 'dev', label: 'Dev', color: '#0ea5e9' },
    { key: 'release', label: 'Release', color: '#10b981' }
  ];

  const filteredMyTeam = teamClickupMembers
    .slice()
    .sort((a, b) => a.localeCompare(b))
    .filter(memberName => {
      const q = myTeamSearch.trim().toLowerCase();
      if (!q) return true;
      const matchedUser = allClickupUsers.find(u => u.name.toLowerCase() === memberName.toLowerCase());
      const userRoles = (clickupMemberRoles[memberName.toLowerCase()] || []).join(' ');
      return (
        memberName.toLowerCase().includes(q) ||
        (matchedUser?.email || '').toLowerCase().includes(q) ||
        userRoles.toLowerCase().includes(q)
      );
    });

  return (
    <>
      <SectionCard
        icon={<Users size={16} />}
        title={`My ClickUp Team (${teamClickupMembers.length})`}
        subtitle="Only these members appear in Milestone POC dropdowns. Tag each member's stage role(s)."
        actionButton={
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setIsAllUsersDrawerOpen(true)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Users size={14} />
            View All Members{allClickupUsers.length > 0 ? ` (${allClickupUsers.length})` : ''}
          </button>
        }
      >
        {teamClickupMembers.length > 0 && (
          <div style={{ position: 'relative', marginBottom: '1rem', maxWidth: '340px' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
            <input
              type="text"
              className="config-input"
              value={myTeamSearch}
              onChange={(e) => setMyTeamSearch(e.target.value)}
              placeholder="Search My Team by name, email, or role..."
              style={{ paddingLeft: '32px', width: '100%' }}
            />
          </div>
        )}

        {teamClickupMembers.length === 0 ? (
          <div style={{
            padding: '3rem 1.5rem',
            textAlign: 'center',
            fontSize: '0.85rem',
            color: 'var(--text-muted)',
            border: '1px dashed var(--border)',
            borderRadius: '10px',
            backgroundColor: 'var(--background-alt)'
          }}>
            <div style={{ marginBottom: '0.75rem' }}>
              No team members selected yet. Click <strong>View All Members</strong> to pick your team from ClickUp.
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setIsAllUsersDrawerOpen(true)}
            >
              View All Members
            </button>
          </div>
        ) : filteredMyTeam.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            No team members match &ldquo;{myTeamSearch}&rdquo;.
          </div>
        ) : (
          <table className="grid-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Milestone Roles</th>
                <th style={{ width: 60, textAlign: 'right' }}></th>
              </tr>
            </thead>
            <tbody>
              {filteredMyTeam.map(memberName => {
                const matchedUser = allClickupUsers.find(u => u.name.toLowerCase() === memberName.toLowerCase());
                const userKey = memberName.toLowerCase();
                const userRoles = clickupMemberRoles[userKey] || [];
                const toggleRole = (roleKey: string) => {
                  if (!canUserEdit) return;
                  const hasRole = userRoles.includes(roleKey);
                  const nextRoles = hasRole
                    ? userRoles.filter(r => r !== roleKey)
                    : [...userRoles, roleKey];
                  updateClickupMemberRoles({
                    ...clickupMemberRoles,
                    [userKey]: nextRoles
                  });
                };
                return (
                  <tr key={memberName}>
                    <td>
                      <span style={{ fontWeight: 500 }}>{matchedUser?.name || memberName}</span>
                    </td>
                    <td>
                      <span style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                        {matchedUser?.email || '—'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                        {roleOptions.map(role => {
                          const active = userRoles.includes(role.key);
                          return (
                            <button
                              key={role.key}
                              type="button"
                              disabled={!canUserEdit}
                              onClick={() => toggleRole(role.key)}
                              style={{
                                padding: '2px 8px',
                                borderRadius: '999px',
                                fontSize: '0.68rem',
                                fontWeight: active ? 700 : 500,
                                cursor: canUserEdit ? 'pointer' : 'default',
                                border: `1px solid ${active ? role.color : 'var(--border)'}`,
                                backgroundColor: active ? `${role.color}1a` : 'transparent',
                                color: active ? role.color : 'var(--text-muted)',
                                transition: 'all 0.12s ease'
                              }}
                            >
                              {role.label}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {canUserEdit && (
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                          <IconBtn
                            onClick={() => updateTeamClickupMembers(teamClickupMembers.filter(m => m.toLowerCase() !== userKey))}
                            danger
                            title="Remove from My Team"
                          >
                            <Trash2 size={14} />
                          </IconBtn>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </SectionCard>

      {/* Side Drawer: All ClickUp Workspace Users */}
      {isAllUsersDrawerOpen && (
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
          onClick={() => setIsAllUsersDrawerOpen(false)}
        >
          <div
            style={{
              backgroundColor: 'var(--panel-bg)',
              borderLeft: '1px solid var(--border)',
              width: 'min(480px, 94vw)',
              height: '100vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '-12px 0 40px rgba(0, 0, 0, 0.2)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{
              padding: '0.9rem 1.15rem',
              borderBottom: '1px solid var(--border)',
              backgroundColor: 'var(--background-alt)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem'
            }}>
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  All ClickUp Members ({allClickupUsers.length})
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {teamClickupMembers.length} selected in My Team
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                {canUserEdit && allClickupUsers.length > 0 && (
                  <>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => updateTeamClickupMembers(allClickupUsers.map(u => u.name))}
                    >
                      Select All
                    </button>
                    {teamClickupMembers.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => updateTeamClickupMembers([])}
                      >
                        Clear
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setIsAllUsersDrawerOpen(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    padding: '4px'
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div style={{ padding: '0.85rem 1.15rem', borderBottom: '1px solid var(--border)' }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                <input
                  type="text"
                  className="config-input"
                  autoFocus
                  value={cuUserSearch}
                  onChange={(e) => setCuUserSearch(e.target.value)}
                  placeholder="Search all users by name or email..."
                  style={{ paddingLeft: '32px', width: '100%' }}
                />
              </div>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '0.85rem 1.15rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {!clickupApiKey ? (
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', padding: '1rem 0' }}>
                  Save your ClickUp API Key in Integrations → ClickUp Integration to load workspace members.
                </div>
              ) : loadingCuUsers ? (
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', padding: '1rem 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} />
                  Loading ClickUp workspace members...
                </div>
              ) : (
                allClickupUsers
                  .filter(u => {
                    const q = cuUserSearch.trim().toLowerCase();
                    if (!q) return true;
                    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
                  })
                  .map(u => {
                    const isSelected = teamClickupMembers.some(m => m.toLowerCase() === u.name.toLowerCase());
                    return (
                      <label
                        key={u.name}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.6rem',
                          padding: '0.5rem 0.7rem',
                          borderRadius: '8px',
                          border: `1px solid ${isSelected ? 'var(--primary)' : 'var(--border)'}`,
                          backgroundColor: isSelected ? 'rgba(123, 97, 255, 0.08)' : 'var(--background)',
                          cursor: canUserEdit ? 'pointer' : 'default',
                          fontSize: '0.8rem'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={!canUserEdit}
                          onChange={() => {
                            if (!canUserEdit) return;
                            const next = isSelected
                              ? teamClickupMembers.filter(m => m.toLowerCase() !== u.name.toLowerCase())
                              : [...teamClickupMembers, u.name];
                            updateTeamClickupMembers(next);
                          }}
                          style={{ accentColor: 'var(--primary)', cursor: canUserEdit ? 'pointer' : 'default' }}
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {u.name}
                          </div>
                          {u.email && (
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {u.email}
                            </div>
                          )}
                        </div>
                      </label>
                    );
                  })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

const SpeakersAndTeamSection: React.FC = () => {
  const [subTab, setSubTab] = useState<'speakers' | 'clickup-team'>('speakers');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, height: '100%' }}>
      <div style={{
        display: 'flex',
        borderBottom: '1px solid var(--border)',
        padding: '0 2rem',
        background: 'var(--panel-bg)',
        gap: '1.5rem'
      }}>
        <button
          onClick={() => setSubTab('speakers')}
          style={{
            padding: '0.75rem 0.5rem',
            border: 'none',
            background: 'none',
            borderBottom: subTab === 'speakers' ? '2px solid var(--primary)' : '2px solid transparent',
            color: subTab === 'speakers' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 600,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'all 0.2s',
            outline: 'none'
          }}
        >
          POC Owners / Speakers
        </button>
        <button
          onClick={() => setSubTab('clickup-team')}
          style={{
            padding: '0.75rem 0.5rem',
            border: 'none',
            background: 'none',
            borderBottom: subTab === 'clickup-team' ? '2px solid var(--primary)' : '2px solid transparent',
            color: subTab === 'clickup-team' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 600,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'all 0.2s',
            outline: 'none'
          }}
        >
          ClickUp Team
        </button>
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {subTab === 'speakers' ? <SpeakersSection /> : <ClickupTeamSection />}
      </div>
    </div>
  );
};

export const ConfigSection: React.FC = () => {
  const { currentUser, workspaces } = useDashboard();
  const isCurrentUserAdmin = currentUser ? (currentUser.isAdmin !== false) : false;
  const isPlatformOwner = workspaces.some(w => w.id === 'ws-default' && w.role === 'owner');
  const [activeTab, setActiveTab] = useState<ConfigTab>('speakers');
  const visibleTabs = CONFIG_TABS.filter(t => t.id !== 'platform' || isPlatformOwner);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>

      {/* ── Sticky header ─────────────────────────────────────────────── */}
      <div style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        background: 'var(--panel-bg)',
        borderBottom: '1px solid var(--border)',
        padding: '1rem 2rem',
      }}>
        {/* Tab bar */}
        <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
          {visibleTabs.map(tab => {
            const isActive = activeTab === tab.id;
            const isLocked = tab.id === 'integrations' && !isCurrentUserAdmin;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '8px 18px',
                  border: 'none',
                  borderRadius: '10px 10px 0 0',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  fontWeight: isActive ? 700 : 500,
                  background: isActive ? 'var(--background)' : 'transparent',
                  color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                  borderBottom: isActive ? '2px solid var(--primary)' : '2px solid transparent',
                  transition: 'all 0.18s',
                  position: 'relative',
                  bottom: -1,
                }}
                onMouseEnter={e => {
                  if (!isActive) e.currentTarget.style.color = 'var(--text-secondary)';
                }}
                onMouseLeave={e => {
                  if (!isActive) e.currentTarget.style.color = 'var(--text-muted)';
                }}
              >
                {isLocked ? <Lock size={15} style={{ color: 'var(--text-muted)' }} /> : tab.icon}
                {tab.label} {isLocked && ' 🔒'}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Tab content ───────────────────────────────────────────────── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Active section */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          {activeTab === 'speakers' && <SpeakersAndTeamSection />}
          {activeTab === 'groups' && <GroupsAndStatusesSection />}
          {activeTab === 'programs' && <ProgramsSection />}
          {activeTab === 'stakeholders' && <StakeholderTabsSection />}
          {activeTab === 'integrations' && (
            isCurrentUserAdmin ? <IntegrationsSection /> : <LockedIntegrationsView />
          )}
          {activeTab === 'forms' && <FormBuilderSection />}
          {activeTab === 'calendar' && <CalendarConfigSection />}
          {activeTab === 'schedule' && <WorkingScheduleSection />}
          {activeTab === 'platform' && isPlatformOwner && <PlatformStatsSection />}
        </div>
      </div>
    </div>
  );
};
