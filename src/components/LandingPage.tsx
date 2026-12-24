import React, { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  WorkspaceDashboardScreen,
  MilestoneTrackerScreen,
  AnalyticsScreen,
  CampaignsScreen
} from './LandingScreens';

interface LandingPageProps {
  onGetStarted: () => void;
}

const ProductShipMark: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <rect width="36" height="36" rx="9" fill="#0f172a" />
    <path d="M18 7L27 22H18V7Z" fill="#7c3aed" />
    <path d="M16.5 10L10 22H16.5V10Z" fill="#a78bfa" />
    <path d="M7.5 24.5H28.5L25.5 29H10.5L7.5 24.5Z" fill="#ffffff" />
  </svg>
);

const SOLUTIONS = [
  {
    id: 'when',
    tab: 'Answer "When is it shipping?"',
    problem: 'Leaders ask for dates. ClickUp has 40 subtasks.',
    solution: 'See one clear timeline from Specs to Release, who owns the current step, and what is blocking it.',
    render: () => <MilestoneTrackerScreen />
  },
  {
    id: 'meetings',
    tab: 'Stop losing meeting action items',
    problem: 'Decisions made in calls vanish into docs nobody checks again.',
    solution: 'Turn every stakeholder call into tracked deliverables, neatly separated by team or client workspace.',
    render: () => <WorkspaceDashboardScreen />
  },
  {
    id: 'delays',
    tab: 'Find out why releases slip',
    problem: 'Everything feels "almost done," yet releases keep missing dates.',
    solution: 'Measure real working days spent in Design, Review, and Dev so bottlenecks are obvious in seconds.',
    render: () => <AnalyticsScreen />
  },
  {
    id: 'announce',
    tab: 'Make sure launches get seen',
    problem: 'Features ship quietly and users never find out.',
    solution: 'Track your launch emails, in-app posts, and videos alongside releases—and see view counts after 7 days.',
    render: () => <CampaignsScreen />
  }
];

export const LandingPage: React.FC<LandingPageProps> = ({ onGetStarted }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = SOLUTIONS[activeIdx];

  return (
    <div style={{
      height: '100vh',
      overflowY: 'auto',
      overflowX: 'hidden',
      background: 'var(--background)',
      color: 'var(--text-primary)',
      fontFamily: "'WF Visual Sans Variable', 'WF Visual Sans', 'Outfit', sans-serif",
      position: 'relative'
    }}>
      {/* Subtle Animated Ambient Glow */}
      <motion.div
        animate={{ opacity: [0.45, 0.7, 0.45], scale: [1, 1.05, 1] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          position: 'fixed',
          top: '-120px',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '860px',
          height: '420px',
          background: 'radial-gradient(ellipse at center, rgba(124, 58, 237, 0.14) 0%, rgba(99, 102, 241, 0.05) 45%, transparent 72%)',
          pointerEvents: 'none',
          zIndex: 0
        }}
      />

      {/* Minimal Glass Navbar */}
      <header style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        backdropFilter: 'blur(14px)',
        background: 'rgba(var(--panel-bg-rgb, 255, 255, 255), 0.85)',
        borderBottom: '1px solid var(--border)'
      }}>
        <div style={{
          maxWidth: '1080px',
          margin: '0 auto',
          padding: '0.85rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 800, fontSize: '1rem', letterSpacing: '-0.02em' }}>
            <ProductShipMark size={28} />
            <span>Product Ship</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <button
              type="button"
              onClick={onGetStarted}
              className="btn btn-secondary"
              style={{ padding: '0.45rem 0.95rem', fontSize: '0.82rem', fontWeight: 600, borderRadius: '8px' }}
            >
              Sign in
            </button>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={onGetStarted}
              className="btn btn-primary"
              style={{
                padding: '0.45rem 1.05rem', fontSize: '0.82rem', fontWeight: 700, borderRadius: '8px',
                display: 'inline-flex', alignItems: 'center', gap: '5px',
                boxShadow: '0 4px 14px rgba(124, 58, 237, 0.25)'
              }}
            >
              Start free <ArrowRight size={14} />
            </motion.button>
          </div>
        </div>
      </header>

      <main style={{ position: 'relative', zIndex: 1, maxWidth: '1080px', margin: '0 auto', padding: '4rem 1.5rem 4.5rem' }}>
        {/* Problem-First Animated Hero */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          style={{ textAlign: 'center', maxWidth: '700px', margin: '0 auto 3.25rem' }}
        >
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '6px',
            padding: '5px 12px', borderRadius: '999px',
            background: 'var(--panel-bg)', border: '1px solid var(--border)',
            boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
            fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)',
            marginBottom: '1.2rem'
          }}>
            <Sparkles size={13} /> Product Ops without the status meetings
          </div>

          <h1 style={{
            fontSize: 'clamp(2.2rem, 4.5vw, 3.35rem)',
            fontWeight: 850,
            lineHeight: 1.08,
            letterSpacing: '-0.03em',
            margin: '0 0 1.1rem'
          }}>
            Stop chasing engineers for{' '}
            <span style={{
              background: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>
              status updates.
            </span>
          </h1>

          <p style={{
            fontSize: '1.05rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.6,
            margin: '0 0 1.85rem'
          }}>
            Your developers stay in ClickUp. Product Ship turns their tasks and your meeting notes into clear release dates anyone can understand.
          </p>

          <motion.button
            whileHover={{ scale: 1.03, y: -1 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={onGetStarted}
            className="btn btn-primary"
            style={{
              padding: '0.85rem 1.7rem',
              fontSize: '0.95rem',
              fontWeight: 700,
              borderRadius: '11px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 10px 26px rgba(124, 58, 237, 0.28)'
            }}
          >
            Continue with Google <ArrowRight size={16} />
          </motion.button>

          {/* Animated Client Logos Marquee */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.5 }}
            style={{ marginTop: '2.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.7rem' }}
          >
            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
              Used daily by product teams at
            </span>
            <div style={{
              width: '100%',
              maxWidth: '520px',
              overflow: 'hidden',
              padding: '0.65rem 0',
              borderRadius: '14px',
              background: 'var(--panel-bg)',
              border: '1px solid var(--border)',
              boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)',
              maskImage: 'linear-gradient(to right, transparent, black 12%, black 88%, transparent)',
              WebkitMaskImage: 'linear-gradient(to right, transparent, black 12%, black 88%, transparent)'
            }}>
              <motion.div
                animate={{ x: ['0%', '-50%'] }}
                transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
                style={{ display: 'flex', alignItems: 'center', width: 'max-content', gap: '2.5rem', paddingLeft: '1.25rem' }}
              >
                {[0, 1].map(loopIdx => (
                  <div key={loopIdx} style={{ display: 'flex', alignItems: 'center', gap: '2.5rem' }}>
                    <motion.img
                      whileHover={{ scale: 1.08 }}
                      src="/logos/masters-union.png"
                      alt="Masters' Union"
                      style={{ height: '24px', width: 'auto', objectFit: 'contain' }}
                    />
                    <span style={{ width: '1px', height: '16px', background: 'var(--border)' }} />
                    <motion.img
                      whileHover={{ scale: 1.08 }}
                      src="/logos/tetr.svg"
                      alt="TETR"
                      style={{ height: '22px', width: 'auto', objectFit: 'contain' }}
                    />
                    <span style={{ width: '1px', height: '16px', background: 'var(--border)' }} />
                    <motion.img
                      whileHover={{ scale: 1.08 }}
                      src="/logos/coach-lms.svg"
                      alt="Coach LMS"
                      style={{ height: '26px', width: 'auto', objectFit: 'contain' }}
                    />
                    <span style={{ width: '1px', height: '16px', background: 'var(--border)' }} />
                  </div>
                ))}
              </motion.div>
            </div>
          </motion.div>
        </motion.div>

        {/* Interactive Solution Switcher with Glide Pill + Smooth Screen Crossfade */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          style={{ marginBottom: '4.5rem' }}
        >
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '1.35rem' }}>
            {SOLUTIONS.map((s, idx) => {
              const active = idx === activeIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  style={{
                    position: 'relative',
                    padding: '0.52rem 1rem',
                    borderRadius: '999px',
                    fontSize: '0.8rem',
                    fontWeight: 650,
                    cursor: 'pointer',
                    border: '1px solid var(--border)',
                    background: 'var(--panel-bg)',
                    color: active ? '#fff' : 'var(--text-secondary)',
                    transition: 'color 0.2s'
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="solution-active-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      style={{
                        position: 'absolute',
                        inset: -1,
                        borderRadius: '999px',
                        background: 'linear-gradient(135deg, #0f172a 0%, #312e81 100%)',
                        zIndex: 0
                      }}
                    />
                  )}
                  <span style={{ position: 'relative', zIndex: 1 }}>{s.tab}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
            >
              <div style={{ textAlign: 'center', maxWidth: '620px', margin: '0 auto 1.25rem' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                  {current.problem}
                </div>
                <div style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {current.solution}
                </div>
              </div>

              <div style={{
                maxWidth: '940px',
                margin: '0 auto',
                padding: '10px',
                borderRadius: '18px',
                background: 'linear-gradient(180deg, rgba(124,58,237,0.08) 0%, rgba(15,23,42,0.02) 100%)',
                border: '1px solid var(--border)'
              }}>
                {current.render()}
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {/* Scroll-Revealed Pain -> Outcome Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1.25rem',
          paddingTop: '1rem'
        }}>
          {[
            {
              pain: '“Who is actually holding this up?”',
              outcome: 'Every stage—Specs, Design, Review, Dev, Release—has one clear owner and due date.'
            },
            {
              pain: '“I don’t want to dig through ClickUp.”',
              outcome: 'Live ClickUp sync shows leaders only the dates, status, and blockers that matter.'
            },
            {
              pain: '“We have multiple teams and clients.”',
              outcome: 'Keep each team in its own workspace with custom meeting tabs and permissions.'
            }
          ].map((item, idx) => (
            <motion.div
              key={item.pain}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.4, delay: idx * 0.08 }}
              whileHover={{ y: -3, borderColor: 'rgba(124, 58, 237, 0.4)' }}
              style={{
                padding: '1.35rem',
                borderRadius: '14px',
                background: 'var(--panel-bg)',
                border: '1px solid var(--border)',
                boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)',
                transition: 'border-color 0.2s'
              }}
            >
              <div style={{ fontSize: '0.92rem', fontWeight: 750, color: 'var(--text-primary)', marginBottom: '0.45rem' }}>
                {item.pain}
              </div>
              <p style={{ margin: 0, fontSize: '0.84rem', lineHeight: 1.55, color: 'var(--text-secondary)' }}>
                {item.outcome}
              </p>
            </motion.div>
          ))}
        </div>
      </main>

      {/* Minimal Footer */}
      <footer style={{
        position: 'relative',
        zIndex: 1,
        maxWidth: '1080px',
        margin: '0 auto',
        padding: '1.5rem',
        borderTop: '1px solid var(--border)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontSize: '0.78rem',
        color: 'var(--text-muted)',
        flexWrap: 'wrap',
        gap: '0.5rem'
      }}>
        <span>&copy; {new Date().getFullYear()} Product Ship</span>
        <button
          type="button"
          onClick={onGetStarted}
          style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 650, fontSize: '0.78rem', cursor: 'pointer', padding: 0 }}
        >
          Create your free workspace →
        </button>
      </footer>
    </div>
  );
};
