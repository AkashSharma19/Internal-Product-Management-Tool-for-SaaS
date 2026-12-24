import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Layers,
  Mail,
  MessageSquare,
  Play,
  Sparkles,
  Tv
} from 'lucide-react';

export const WorkspaceDashboardScreen: React.FC = () => {
  const [wsIdx, setWsIdx] = useState(0);
  const workspaces = [
    {
      name: 'Acme Product Ops',
      role: 'Owner',
      color: '#7c3aed',
      tabs: ['Exec Syncs', 'Client Calls', 'User Research'],
      kpis: [
        { label: 'IN DESIGN', val: 4, color: '#ec4899' },
        { label: 'DEVELOPMENT', val: 11, color: '#3b82f6' },
        { label: 'TESTING', val: 6, color: '#8b5cf6' },
        { label: 'RELEASED (30D)', val: 38, color: '#10b981' }
      ],
      rows: [
        { poc: 'Sarah Chen', init: 'SC', bg: '#7c3aed', dev: 4, test: 2, rel: 14, linked: '18 / 20' },
        { poc: 'Alex Rivera', init: 'AR', bg: '#2563eb', dev: 5, test: 3, rel: 12, linked: '16 / 18' },
        { poc: 'Priya Nair', init: 'PN', bg: '#059669', dev: 2, test: 1, rel: 12, linked: '14 / 15' }
      ]
    },
    {
      name: 'Growth Studio',
      role: 'Admin',
      color: '#059669',
      tabs: ['Founder Reviews', 'Partner Syncs', 'Beta Cohort'],
      kpis: [
        { label: 'IN DESIGN', val: 2, color: '#ec4899' },
        { label: 'DEVELOPMENT', val: 7, color: '#3b82f6' },
        { label: 'TESTING', val: 3, color: '#8b5cf6' },
        { label: 'RELEASED (30D)', val: 24, color: '#10b981' }
      ],
      rows: [
        { poc: 'Maya Patel', init: 'MP', bg: '#db2777', dev: 3, test: 2, rel: 11, linked: '15 / 16' },
        { poc: 'Liam Brooks', init: 'LB', bg: '#d97706', dev: 4, test: 1, rel: 13, linked: '17 / 18' }
      ]
    }
  ];
  const ws = workspaces[wsIdx];

  return (
    <div style={{
      borderRadius: '14px',
      border: '1px solid var(--border)',
      background: 'var(--panel-bg)',
      overflow: 'hidden',
      boxShadow: '0 20px 50px rgba(15, 23, 42, 0.12)',
      fontSize: '0.78rem',
      textAlign: 'left'
    }}>
      {/* Window Chrome */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--background-alt)', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#ef4444' }} />
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#f59e0b' }} />
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#10b981' }} />
          <span style={{ marginLeft: 8, fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>Click workspace pills below to switch live</span>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          {workspaces.map((w, i) => (
            <button
              key={w.name}
              type="button"
              onClick={() => setWsIdx(i)}
              style={{
                padding: '3px 9px', borderRadius: '999px', fontSize: '0.68rem', fontWeight: 700, cursor: 'pointer',
                border: i === wsIdx ? '1px solid var(--primary)' : '1px solid var(--border)',
                background: i === wsIdx ? 'var(--primary-glow)' : 'var(--panel-bg)',
                color: i === wsIdx ? 'var(--primary)' : 'var(--text-secondary)'
              }}
            >
              {w.name}
            </button>
          ))}
        </div>
      </div>

      {/* App Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '165px 1fr', minHeight: '280px' }}>
        {/* Mini Sidebar */}
        <div style={{ borderRight: '1px solid var(--border)', padding: '12px 10px', background: 'var(--background-alt)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 8px', borderRadius: '8px', background: 'var(--panel-bg)', border: '1px solid var(--border)', marginBottom: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
              <span style={{ width: 18, height: 18, borderRadius: 5, background: ws.color, color: '#fff', fontSize: '0.65rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {ws.name[0]}
              </span>
              <span style={{ fontWeight: 700, fontSize: '0.72rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ws.name}</span>
            </div>
            <ChevronDown size={12} color="var(--text-muted)" />
          </div>

          {['Dashboard', 'Sprint Planning', 'Calendar View', 'Analytics'].map((item, idx) => (
            <div key={item} style={{
              padding: '5px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: idx === 0 ? 700 : 500,
              background: idx === 0 ? '#0f172a' : 'transparent',
              color: idx === 0 ? '#fff' : 'var(--text-secondary)'
            }}>
              {item}
            </div>
          ))}

          <div style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-muted)', marginTop: '8px', paddingLeft: '8px', letterSpacing: '0.05em' }}>STAKEHOLDER TABS</div>
          {ws.tabs.map(t => (
            <div key={t} style={{ padding: '4px 8px', borderRadius: '6px', fontSize: '0.71rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Layers size={11} color={ws.color} /> {t}
            </div>
          ))}
        </div>

        {/* Mini Dashboard Body */}
        <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
            {ws.kpis.map(k => (
              <div key={k.label} style={{ padding: '9px 10px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--background)' }}>
                <div style={{ fontSize: '0.6rem', fontWeight: 700, color: k.color }}>{k.label}</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, marginTop: '2px' }}>{k.val}</div>
              </div>
            ))}
          </div>

          <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
            <div style={{ padding: '8px 12px', background: 'var(--background-alt)', borderBottom: '1px solid var(--border)', fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              POC STATUS &amp; CLICKUP BREAKDOWN
            </div>
            {ws.rows.map(r => (
              <div key={r.poc} style={{ display: 'grid', gridTemplateColumns: '1.6fr 0.7fr 0.7fr 0.7fr 1fr', alignItems: 'center', padding: '8px 12px', borderBottom: '1px solid var(--border)', fontSize: '0.74rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                  <span style={{ width: 22, height: 22, borderRadius: '50%', background: r.bg, color: '#fff', fontSize: '0.62rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{r.init}</span>
                  {r.poc}
                </div>
                <span style={{ color: '#3b82f6', fontWeight: 700 }}>{r.dev} Dev</span>
                <span style={{ color: '#8b5cf6', fontWeight: 700 }}>{r.test} QA</span>
                <span style={{ color: '#10b981', fontWeight: 700 }}>{r.rel} Rel</span>
                <span style={{ color: 'var(--primary)', fontWeight: 700, textAlign: 'right' }}>{r.linked} CU</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const MilestoneTrackerScreen: React.FC = () => {
  const [selectedStage, setSelectedStage] = useState(4);
  const stages = [
    { name: 'Created', date: '02 Dec', poc: 'Sarah Chen', delta: null, done: true },
    { name: 'Specs', date: '04 Dec', poc: 'Sarah Chen', delta: '+2d', done: true },
    { name: 'UI/UX', date: '08 Dec', poc: 'Maya Patel', delta: '+3d', done: true },
    { name: 'Review', date: '10 Dec', poc: 'Alex Rivera', delta: '+2d', done: true },
    { name: 'Dev', date: '16 Dec', poc: 'Priya Nair', delta: '+4d', done: true },
    { name: 'Release', date: '19 Dec', poc: 'Priya Nair', delta: '+3d', done: false }
  ];
  const active = stages[selectedStage];

  return (
    <div style={{
      borderRadius: '14px',
      border: '1px solid var(--border)',
      background: 'var(--panel-bg)',
      padding: '18px',
      boxShadow: '0 20px 50px rgba(15, 23, 42, 0.12)',
      textAlign: 'left',
      display: 'flex',
      flexDirection: 'column',
      gap: '14px'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Exec Syncs / Core Platform</div>
          <div style={{ fontSize: '1.05rem', fontWeight: 800, marginTop: '2px' }}>SSO &amp; Multi-Workspace Permissions</div>
        </div>
        <span style={{ padding: '4px 10px', borderRadius: '999px', background: '#dcfce7', color: '#15803d', fontSize: '0.7rem', fontWeight: 700 }}>
          ClickUp: IN REVIEW · 6 subtasks
        </span>
      </div>

      {/* 6-Stage Horizontal Pipeline */}
      <div style={{ padding: '14px 10px', borderRadius: '12px', background: 'var(--background-alt)', border: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <span style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.05em' }}>MILESTONE CHECKPOINTS (CLICK A STAGE)</span>
          <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--primary)', background: 'var(--primary-glow)', padding: '2px 8px', borderRadius: '999px' }}>14d · 112h</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '6px' }}>
          {stages.map((st, idx) => {
            const isSel = idx === selectedStage;
            return (
              <button
                key={st.name}
                type="button"
                onClick={() => setSelectedStage(idx)}
                style={{
                  padding: '8px 4px',
                  borderRadius: '10px',
                  border: isSel ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                  background: isSel ? 'var(--panel-bg)' : 'transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <CheckCircle2 size={18} color={st.done ? '#10b981' : '#7c3aed'} />
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-primary)' }}>{st.name}</span>
                <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>{st.date}</span>
                {st.delta && (
                  <span style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--primary)', background: 'var(--primary-glow)', padding: '1px 5px', borderRadius: '4px' }}>{st.delta}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Stage Inspector + Metadata */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
        <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--background)' }}>
          <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Selected Stage: {active.name}</div>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, marginTop: '6px' }}>POC: {active.poc}</div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
            Target: {active.date} • Status: {active.done ? 'Completed ✓' : 'In Progress'}
          </div>
        </div>
        <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--background)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.74rem' }}>
            <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>ClickUp Link</span>
            <span style={{ color: 'var(--primary)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>app.clickup.com/t/86a4 <ExternalLink size={11} /></span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.74rem', marginTop: '6px' }}>
            <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Discussion</span>
            <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}><MessageSquare size={12} color="var(--primary)" /> 5 comments synced</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AnalyticsScreen: React.FC = () => {
  const [selectedPoc, setSelectedPoc] = useState(0);
  const pocs = [
    { name: 'Sarah Chen', milestones: 48, completed: 45, overdue: 0, avg: '4.2d · 33.6h' },
    { name: 'Alex Rivera', milestones: 36, completed: 33, overdue: 1, avg: '5.1d · 40.8h' },
    { name: 'Priya Nair', milestones: 29, completed: 28, overdue: 0, avg: '3.8d · 30.4h' }
  ];

  return (
    <div style={{
      borderRadius: '14px',
      border: '1px solid var(--border)',
      background: 'var(--panel-bg)',
      padding: '18px',
      boxShadow: '0 20px 50px rgba(15, 23, 42, 0.12)',
      textAlign: 'left',
      display: 'flex',
      flexDirection: 'column',
      gap: '14px'
    }}>
      {/* Top KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
        {[
          { label: 'RELEASE RATE', val: '89%', sub: '142 shipped', color: '#10b981' },
          { label: 'ON-TIME', val: '91%', sub: 'vs committed', color: '#7c3aed' },
          { label: 'AVG CYCLE', val: '6.4d', sub: '51.2 working hrs', color: '#2563eb' },
          { label: 'BLOCKERS', val: '2', sub: 'flagged active', color: '#ef4444' }
        ].map(k => (
          <div key={k.label} style={{ padding: '10px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--background)' }}>
            <div style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-muted)' }}>{k.label}</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: k.color, marginTop: '2px' }}>{k.val}</div>
            <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Stage Lead Time Bars */}
      <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--background)' }}>
        <div style={{ fontSize: '0.7rem', fontWeight: 700, marginBottom: '10px', display: 'flex', justifyContent: 'space-between' }}>
          <span>Milestone Stage Lead Time</span>
          <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>5d/wk · 8h/day</span>
        </div>
        {[
          { label: 'Created → Specs', time: '1.8d · 14.4h', pct: 28 },
          { label: 'Specs → UI/UX', time: '3.2d · 25.6h', pct: 52 },
          { label: 'Review → Dev', time: '4.9d · 39.2h', pct: 78 },
          { label: 'Dev → Release', time: '2.4d · 19.2h', pct: 40 }
        ].map(bar => (
          <div key={bar.label} style={{ marginBottom: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', fontWeight: 600, marginBottom: '3px' }}>
              <span>{bar.label}</span>
              <span style={{ color: 'var(--primary)' }}>{bar.time}</span>
            </div>
            <div style={{ height: '6px', borderRadius: '999px', background: 'var(--border)', overflow: 'hidden' }}>
              <div style={{ width: `${bar.pct}%`, height: '100%', background: 'linear-gradient(90deg, #7c3aed, #6366f1)', borderRadius: '999px' }} />
            </div>
          </div>
        ))}
      </div>

      {/* POC Performance */}
      <div style={{ borderRadius: '10px', border: '1px solid var(--border)', overflow: 'hidden' }}>
        <div style={{ padding: '8px 12px', background: 'var(--background-alt)', borderBottom: '1px solid var(--border)', fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)' }}>
          MILESTONE POC PERFORMANCE (CLICK ROW TO INSPECT)
        </div>
        {pocs.map((p, idx) => {
          const active = idx === selectedPoc;
          return (
            <div
              key={p.name}
              onClick={() => setSelectedPoc(idx)}
              style={{
                display: 'grid', gridTemplateColumns: '1.5fr 0.8fr 0.8fr 1fr',
                padding: '8px 12px', fontSize: '0.74rem', cursor: 'pointer',
                background: active ? 'var(--primary-glow)' : 'transparent',
                borderBottom: '1px solid var(--border)'
              }}
            >
              <span style={{ fontWeight: 700 }}>{p.name}</span>
              <span style={{ color: '#10b981', fontWeight: 700 }}>{p.completed}/{p.milestones} done</span>
              <span style={{ color: p.overdue > 0 ? '#ef4444' : 'var(--text-muted)', fontWeight: 700 }}>{p.overdue} overdue</span>
              <span style={{ textAlign: 'right', fontWeight: 700, color: 'var(--primary)' }}>{p.avg}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const CampaignsScreen: React.FC = () => {
  const [channel, setChannel] = useState<'All' | 'Email' | 'LMS' | 'Video'>('All');
  const items = [
    { date: '18 Dec', title: 'Workspace Switcher Launch Email', ch: 'Email', icon: <Mail size={12} />, color: '#2563eb', views: '3,420 views', recs: ['Enterprise', 'Pro Tier'] },
    { date: '15 Dec', title: 'In-App Banner: 6-Stage Milestones', ch: 'LMS', icon: <Tv size={12} />, color: '#7c3aed', views: '1,890 views', recs: ['Enterprise', 'Starter'] },
    { date: '11 Dec', title: '60s Walkthrough: ClickUp Sync', ch: 'Video', icon: <Play size={12} />, color: '#db2777', views: '940 views', recs: ['All Users'] }
  ].filter(i => channel === 'All' || i.ch === channel);

  return (
    <div style={{
      borderRadius: '14px',
      border: '1px solid var(--border)',
      background: 'var(--panel-bg)',
      padding: '18px',
      boxShadow: '0 20px 50px rgba(15, 23, 42, 0.12)',
      textAlign: 'left',
      display: 'flex',
      flexDirection: 'column',
      gap: '12px'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ fontWeight: 800, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Sparkles size={15} color="var(--primary)" /> Campaign Timeline
        </div>
        <div style={{ display: 'flex', gap: '4px' }}>
          {(['All', 'Email', 'LMS', 'Video'] as const).map(c => (
            <button
              key={c}
              type="button"
              onClick={() => setChannel(c)}
              style={{
                padding: '4px 10px', borderRadius: '999px', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer',
                border: channel === c ? '1px solid var(--primary)' : '1px solid var(--border)',
                background: channel === c ? 'var(--primary-glow)' : 'var(--background)',
                color: channel === c ? 'var(--primary)' : 'var(--text-secondary)'
              }}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderLeft: '2px solid var(--primary)', paddingLeft: '14px', marginLeft: '6px' }}>
        {items.map(it => (
          <div key={it.title} style={{ padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--background)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)' }}>{it.date}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 7px', borderRadius: '999px', background: `${it.color}18`, color: it.color, fontSize: '0.66rem', fontWeight: 700 }}>
                  {it.icon} {it.ch}
                </span>
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{it.title}</div>
              <div style={{ display: 'flex', gap: '4px', marginTop: '6px' }}>
                {it.recs.map(r => (
                  <span key={r} style={{ fontSize: '0.64rem', fontWeight: 700, padding: '2px 6px', borderRadius: '999px', background: '#dcfce7', color: '#15803d' }}>✓ {r}</span>
                ))}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--primary)' }}>{it.views}</div>
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                <Clock size={10} /> 7d tracked
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
