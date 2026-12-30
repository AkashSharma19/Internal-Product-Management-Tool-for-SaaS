import React from 'react';
import { Search, Plus, Download, Upload, X } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';

interface TabContainerProps {
  title: string;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  searchPlaceholder?: string;
  onAddClick?: () => void;
  addLabel?: string;
  onExportCSV?: () => void;
  onExportFeedbackCSV?: () => void;
  onImportCSVClick?: () => void;
  filterComponent?: React.ReactNode;
  rightExtra?: React.ReactNode;
  children: React.ReactNode;
}

export const TabContainer: React.FC<TabContainerProps> = ({
  title,
  searchQuery,
  setSearchQuery,
  searchPlaceholder = 'Search...',
  onAddClick,
  addLabel = 'Add New',
  onExportCSV,
  onExportFeedbackCSV,
  onImportCSVClick,
  filterComponent,
  rightExtra,
  children
}) => {
  const { canUserEdit } = useDashboard();

  return (
    <div className="full-canvas-workspace">
      <div className="sheet-toolbar">
        <div className="toolbar-left">
          <h2 style={{ fontSize: '1.1rem', marginRight: '0.25rem', whiteSpace: 'nowrap', flexShrink: 0 }}>{title}</h2>
          
          <div className="search-input-wrapper" style={{ position: 'relative' }}>
            <Search size={16} />
            <input 
              type="text" 
              className="search-input" 
              placeholder={searchPlaceholder} 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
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
                <X size={14} />
              </button>
            )}
          </div>

          {filterComponent}
        </div>

        <div className="toolbar-right">
          {rightExtra}
          {onImportCSVClick && canUserEdit && (
            <button className="btn btn-secondary btn-sm" onClick={onImportCSVClick} title="Import CSV data">
              <Upload size={14} /> Import
            </button>
          )}

          {onExportFeedbackCSV && (
            <button className="btn btn-secondary btn-sm" onClick={onExportFeedbackCSV} title="Download Overall Feedback Excel">
              <Download size={14} /> Download Excel
            </button>
          )}

          {onExportCSV && !onExportFeedbackCSV && (
            <button className="btn btn-secondary btn-sm" onClick={onExportCSV} title="Download CSV backup">
              <Download size={14} /> Export
            </button>
          )}

          {onAddClick && canUserEdit && (
            <button className="btn btn-primary btn-sm" onClick={onAddClick}>
              <Plus size={14} /> {addLabel}
            </button>
          )}
        </div>
      </div>

      <div 
        style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, width: '100%', overflow: 'hidden' }}
        onDoubleClickCapture={(e) => {
          if (!canUserEdit) {
            e.stopPropagation();
          }
        }}
      >
        {children}
      </div>
    </div>
  );
};
