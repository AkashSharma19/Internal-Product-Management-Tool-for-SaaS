import React from 'react';

interface SkeletonBlockProps {
  width?: string | number;
  height?: string | number;
  borderRadius?: string | number;
  style?: React.CSSProperties;
}

/**
 * Reusable shimmer skeleton placeholder block.
 */
export const SkeletonBlock: React.FC<SkeletonBlockProps> = ({
  width = '100%',
  height = 14,
  borderRadius = 6,
  style
}) => (
  <div
    className="skeleton-shimmer"
    style={{
      width,
      height,
      borderRadius,
      ...style
    }}
  />
);

/**
 * Skeleton table rows for loading states inside tables and drilldown drawers.
 */
export const SkeletonTableRows: React.FC<{ rows?: number; cols?: number }> = ({
  rows = 6,
  cols = 4
}) => (
  <>
    {Array.from({ length: rows }).map((_, rIdx) => (
      <tr key={`skel-row-${rIdx}`}>
        {Array.from({ length: cols }).map((__, cIdx) => (
          <td key={`skel-cell-${rIdx}-${cIdx}`} style={{ padding: '0.7rem 0.75rem' }}>
            <SkeletonBlock
              width={cIdx === 0 ? '82%' : cIdx === cols - 1 ? '48px' : '64%'}
              height={cIdx === 0 ? 14 : 12}
            />
          </td>
        ))}
      </tr>
    ))}
  </>
);

/**
 * Full-page skeleton matching AnalyticsView's KPI strip, charts, and breakdown tables.
 */
export const AnalyticsSkeleton: React.FC = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '1rem 1.25rem 2rem 1.25rem' }}>
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
      border: '1px solid var(--border)',
      backgroundColor: 'var(--panel-bg)'
    }}>
      {Array.from({ length: 6 }).map((_, idx) => (
        <div
          key={`kpi-skel-${idx}`}
          style={{
            padding: '0.9rem 1rem',
            borderRight: idx < 5 ? '1px solid var(--border)' : 'none',
            borderBottom: '1px solid var(--border-light)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem'
          }}
        >
          <SkeletonBlock width="55%" height={10} />
          <SkeletonBlock width="42%" height={22} />
          <SkeletonBlock width="72%" height={10} />
        </div>
      ))}
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '1rem' }}>
      {[0, 1].map(cardIdx => (
        <div key={`chart-skel-${cardIdx}`} style={{ border: '1px solid var(--border)', backgroundColor: 'var(--panel-bg)', padding: '0.9rem 1rem' }}>
          <SkeletonBlock width="46%" height={14} style={{ marginBottom: '0.9rem' }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            {Array.from({ length: 5 }).map((_, rowIdx) => (
              <SkeletonBlock key={rowIdx} width={`${88 - rowIdx * 10}%`} height={14} />
            ))}
          </div>
        </div>
      ))}
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '1rem' }}>
      {[0, 1].map(tblIdx => (
        <div key={`tbl-skel-${tblIdx}`} style={{ border: '1px solid var(--border)', backgroundColor: 'var(--panel-bg)' }}>
          <div style={{ padding: '0.7rem 0.9rem', borderBottom: '1px solid var(--border)' }}>
            <SkeletonBlock width="38%" height={14} />
          </div>
          <table className="grid-table">
            <tbody>
              <SkeletonTableRows rows={5} cols={4} />
            </tbody>
          </table>
        </div>
      ))}
    </div>
  </div>
);
