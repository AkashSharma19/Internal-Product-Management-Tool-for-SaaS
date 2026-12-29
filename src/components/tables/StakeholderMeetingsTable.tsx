import React, { useState, useEffect, useCallback } from 'react';
import { useDashboard } from '../../context/DashboardContext';
import { TabContainer } from '../TabContainer';
import { Trash2, Pin, ChevronUp, ChevronDown, Link } from 'lucide-react';
import type { ProductItem, StakeholderMeeting } from '../../types';
import {
  isTaskLinked,
  getPOCBadgeStyle,
  getClickupBadgeStyle,
  formatClickupAssignee,
  formatDateToShortPattern,
  formatDateToUserPattern,
  getDateSpanStyle,
  isCompletedStatus,
  hasActiveBlocker,
  getConfiguredStatusBadgeStyle
} from '../common/tableUtils';
import {
  CustomDatePicker,
  DateDiffBadge,
  DiscussionTextArea,
  MultiSelectDropdown,
  CategoryPillSelect,
  ProgramMultiSelectPill,
  MilestonePocTag
} from '../common/TableShared';

interface StakeholderMeetingsTableProps {
  tabId: string;
  title: string;
}

export const StakeholderMeetingsTable: React.FC<StakeholderMeetingsTableProps> = ({ tabId, title }) => {
  const {
    stakeholderMeetings,
    addStakeholderMeeting,
    updateStakeholderMeeting,
    deleteStakeholderMeeting,
    productItems,
    addProductItem,
    deleteProductItem,
    setPreviewProductId,
    speakers: configSpeakers,
    statuses,
    currentUser,
    canUserDelete,
    confirm,
    categories,
    programs,
    fetchPaginatedMeetingsData
  } = useDashboard();

  const [subTab, setSubTab] = useState<'schedule' | 'feedback'>('schedule');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>([]);
  const [selectedPocs, setSelectedPocs] = useState<string[]>([]);
  const [superPriorityOnly, setSuperPriorityOnly] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [paginatedMeetings, setPaginatedMeetings] = useState<StakeholderMeeting[]>([]);
  const [paginatedFeedback, setPaginatedFeedback] = useState<ProductItem[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [completedFeedbackCount, setCompletedFeedbackCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [editingDateId, setEditingDateId] = useState<string | null>(null);
  const [editingPocId, setEditingPocId] = useState<string | null>(null);

  const [meetingSortField, setMeetingSortField] = useState<keyof StakeholderMeeting | null>('date');
  const [meetingSortAsc, setMeetingSortAsc] = useState(false);
  const [feedbackSortField, setFeedbackSortField] = useState<string | null>(null);
  const [feedbackSortAsc, setFeedbackSortAsc] = useState(true);

  const statusOptions = statuses.map(s => s.label).length > 0
    ? statuses.map(s => s.label)
    : ['Scheduled', 'Pending Actions', 'Completed', 'On Hold', 'In Progress', 'Ongoing'];
  const speakersList = configSpeakers.map(s => s.name);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchPaginatedMeetingsData({
        type: subTab === 'schedule' ? 'stakeholderMeetings' : 'stakeholderFeedback',
        tabId,
        page: currentPage,
        limit: pageSize,
        search: searchQuery,
        superPriority: superPriorityOnly,
        statuses: selectedStatuses,
        categories: selectedCategories,
        programs: selectedPrograms,
        pocs: selectedPocs,
        sortField: subTab === 'schedule' ? (meetingSortField || undefined) : (feedbackSortField || undefined),
        sortAsc: subTab === 'schedule' ? meetingSortAsc : feedbackSortAsc
      });
      if (res.success) {
        if (subTab === 'schedule') {
          setPaginatedMeetings(res.data || []);
        } else {
          setPaginatedFeedback(res.data || []);
          setCompletedFeedbackCount(res.completedItems || 0);
        }
        setTotalItems(res.totalItems || 0);
        setTotalPages(res.totalPages || 1);
      }
    } finally {
      setIsLoading(false);
    }
  }, [
    fetchPaginatedMeetingsData,
    subTab,
    tabId,
    currentPage,
    pageSize,
    searchQuery,
    superPriorityOnly,
    selectedStatuses,
    selectedCategories,
    selectedPrograms,
    selectedPocs,
    meetingSortField,
    meetingSortAsc,
    feedbackSortField,
    feedbackSortAsc
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [tabId, subTab, searchQuery, superPriorityOnly, selectedStatuses, selectedCategories, selectedPrograms, selectedPocs]);

  useEffect(() => {
    const t = setTimeout(() => { loadData(); }, searchQuery ? 250 : 0);
    return () => clearTimeout(t);
  }, [loadData, searchQuery, stakeholderMeetings.length, productItems.length]);

  const handleAddMeeting = () => {
    const newId = `sh-${Date.now()}`;
    const today = new Date().toISOString().slice(0, 10);
    const newMeeting: StakeholderMeeting = {
      id: newId,
      tabId,
      date: today,
      adminPoc: currentUser?.name || speakersList[0] || '',
      cohortTopic: 'New Meeting',
      discussion: '',
      actions: '',
      status: 'Scheduled',
      categoryId: '',
      programId: '',
      program: '',
      pinned: false
    };
    addStakeholderMeeting(newMeeting);
    setTimeout(() => { loadData(); }, 150);
  };

  const handleAddFeedbackForMeeting = (meeting: StakeholderMeeting) => {
    const newFeat: ProductItem = {
      id: `prod-sh-${Date.now()}`,
      feature: 'New Action Item',
      description: '',
      tarunSirApproval: false,
      raisedByTarunSir: false,
      priority: '',
      poc: meeting.adminPoc || currentUser?.name || '',
      status: '',
      clickupStatus: '',
      taskLink: '',
      blocker: '',
      deadline: '',
      notes: `Stakeholder Meeting ID: ${meeting.id} | Tab: ${tabId}`,
      product: '',
      uiux: '',
      finalRelease: '',
      productDeadline: '',
      createdAt: new Date().toISOString()
    };
    addProductItem(newFeat);
    setPreviewProductId(newFeat.id);
  };

  const categoryFilterOptions = [
    ...categories.map(c => ({ id: c.id, label: c.name })),
    { id: '__uncategorized__', label: 'Uncategorized / Existing' }
  ];

  const getRelatedFeatures = (meetingId: string) =>
    productItems.filter(p => p.id.startsWith('prod-sh-') && p.notes?.includes(`Stakeholder Meeting ID: ${meetingId}`));

  return (
    <TabContainer
      title={title}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      searchPlaceholder={subTab === 'schedule' ? `Search ${title.toLowerCase()}...` : 'Search action items...'}
      onAddClick={subTab === 'schedule' ? handleAddMeeting : undefined}
      addLabel={subTab === 'schedule' ? 'Add Meeting' : undefined}
      filterComponent={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <MultiSelectDropdown
            placeholder="Status"
            options={statusOptions}
            selectedValues={selectedStatuses}
            onChange={setSelectedStatuses}
          />
          <MultiSelectDropdown
            placeholder="Category"
            options={categoryFilterOptions.map(c => c.label)}
            selectedValues={selectedCategories.map(id => categoryFilterOptions.find(c => c.id === id)?.label || id)}
            onChange={(labels) => setSelectedCategories(labels.map(l => categoryFilterOptions.find(c => c.label === l)?.id || l))}
          />
          <MultiSelectDropdown
            placeholder="Program"
            options={programs.map(p => p.name)}
            selectedValues={selectedPrograms}
            onChange={setSelectedPrograms}
          />
          <MultiSelectDropdown
            placeholder="Feature POC"
            options={speakersList}
            selectedValues={selectedPocs}
            onChange={setSelectedPocs}
          />
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={superPriorityOnly}
              onChange={(e) => setSuperPriorityOnly(e.target.checked)}
            />
            Super Priority Only
          </label>
        </div>
      }
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '0 1.25rem', borderBottom: '1px solid var(--border)', background: 'var(--panel-bg)' }}>
        <button
          type="button"
          onClick={() => setSubTab('schedule')}
          style={{
            padding: '0.65rem 0.25rem',
            border: 'none',
            borderBottom: subTab === 'schedule' ? '2px solid var(--primary)' : '2px solid transparent',
            background: 'transparent',
            color: subTab === 'schedule' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 700,
            fontSize: '0.84rem',
            cursor: 'pointer'
          }}
        >
          Schedule
        </button>
        <button
          type="button"
          onClick={() => setSubTab('feedback')}
          style={{
            padding: '0.65rem 0.25rem',
            border: 'none',
            borderBottom: subTab === 'feedback' ? '2px solid var(--primary)' : '2px solid transparent',
            background: 'transparent',
            color: subTab === 'feedback' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 700,
            fontSize: '0.84rem',
            cursor: 'pointer'
          }}
        >
          Feedback ({completedFeedbackCount}/{subTab === 'feedback' ? totalItems : getRelatedFeatures('').length})
        </button>
      </div>

      <div className="table-responsive" style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        {subTab === 'schedule' ? (
          <table className="grid-table">
            <thead>
              <tr>
                <th style={{ width: 34 }}></th>
                <th
                  style={{ minWidth: 120, cursor: 'pointer' }}
                  onClick={() => {
                    if (meetingSortField === 'date') setMeetingSortAsc(!meetingSortAsc);
                    else { setMeetingSortField('date'); setMeetingSortAsc(true); }
                  }}
                >
                  Date {meetingSortField === 'date' ? (meetingSortAsc ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : null}
                </th>
                <th style={{ minWidth: 150 }}>Category</th>
                <th style={{ minWidth: 170 }}>Program</th>
                <th style={{ minWidth: 210 }}>Topic / Agenda</th>
                <th style={{ minWidth: 260 }}>Discussion Notes</th>
                <th style={{ minWidth: 130 }}>POC</th>
                <th style={{ minWidth: 130 }}>Status</th>
                <th style={{ minWidth: 140 }}>Feedback Items</th>
                <th style={{ width: 50 }}></th>
              </tr>
            </thead>
            <tbody>
              {isLoading && paginatedMeetings.length === 0 ? (
                <tr><td colSpan={10} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>Loading...</td></tr>
              ) : paginatedMeetings.length === 0 ? (
                <tr><td colSpan={10} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>No meetings yet. Click &quot;Add Meeting&quot; to create one.</td></tr>
              ) : (
                paginatedMeetings.map(meeting => {
                  const related = getRelatedFeatures(meeting.id);
                  return (
                    <tr key={meeting.id}>
                      <td>
                        <button
                          type="button"
                          onClick={() => updateStakeholderMeeting(meeting.id, { pinned: !meeting.pinned })}
                          title={meeting.pinned ? 'Unpin' : 'Pin'}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: meeting.pinned ? 'var(--primary)' : 'var(--text-muted)' }}
                        >
                          <Pin size={13} />
                        </button>
                      </td>
                      <td style={{ position: 'relative', zIndex: editingDateId === meeting.id ? 60 : undefined }}>
                        {editingDateId === meeting.id ? (
                          <CustomDatePicker
                            value={meeting.date}
                            onChange={(val) => {
                              updateStakeholderMeeting(meeting.id, { date: val });
                              setEditingDateId(null);
                            }}
                            onClose={() => setEditingDateId(null)}
                          />
                        ) : (
                          <span
                            onClick={() => setEditingDateId(meeting.id)}
                            style={{ cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
                          >
                            {meeting.date ? formatDateToShortPattern(meeting.date) : 'Set Date'}
                          </span>
                        )}
                      </td>
                      <td>
                        <CategoryPillSelect
                          value={meeting.categoryId || ''}
                          categories={categories}
                          onChange={(val) => updateStakeholderMeeting(meeting.id, {
                            categoryId: val === '__uncategorized__' ? '' : val,
                            programId: '',
                            program: ''
                          })}
                        />
                      </td>
                      <td>
                        <ProgramMultiSelectPill
                          programIds={meeting.programId || ''}
                          programNames={meeting.program || ''}
                          programs={programs}
                          categoryId={meeting.categoryId || ''}
                          onChange={(ids, names) => updateStakeholderMeeting(meeting.id, {
                            programId: ids,
                            program: names
                          })}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          className="inline-edit-input"
                          defaultValue={meeting.cohortTopic}
                          key={`topic-${meeting.id}-${meeting.cohortTopic}`}
                          onBlur={(e) => {
                            if (e.target.value !== meeting.cohortTopic) {
                              updateStakeholderMeeting(meeting.id, { cohortTopic: e.target.value });
                            }
                          }}
                          style={{ width: '100%', fontWeight: 600 }}
                        />
                      </td>
                      <td>
                        <DiscussionTextArea
                          initialValue={meeting.discussion || ''}
                          onSave={(val) => updateStakeholderMeeting(meeting.id, { discussion: val })}
                          placeholder="Add discussion notes..."
                        />
                      </td>
                      <td style={{ position: 'relative' }}>
                        {editingPocId === meeting.id ? (
                          <select
                            autoFocus
                            className="inline-edit-select"
                            value={meeting.adminPoc}
                            onChange={(e) => {
                              updateStakeholderMeeting(meeting.id, { adminPoc: e.target.value });
                              setEditingPocId(null);
                            }}
                            onBlur={() => setEditingPocId(null)}
                          >
                            <option value="">Select POC</option>
                            {speakersList.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        ) : (
                          <span
                            onClick={() => setEditingPocId(meeting.id)}
                            style={{ ...getPOCBadgeStyle(meeting.adminPoc), cursor: 'pointer' }}
                          >
                            {meeting.adminPoc || '—'}
                          </span>
                        )}
                      </td>
                      <td>
                        <select
                          className="inline-edit-select"
                          value={meeting.status}
                          onChange={(e) => updateStakeholderMeeting(meeting.id, { status: e.target.value as any })}
                          style={getConfiguredStatusBadgeStyle(meeting.status, statuses)}
                        >
                          {statusOptions.map(st => <option key={st} value={st}>{st}</option>)}
                        </select>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleAddFeedbackForMeeting(meeting)}
                            style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                          >
                            + Add ({related.length})
                          </button>
                        </div>
                      </td>
                      <td>
                        {canUserDelete && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (await confirm('Delete Meeting', `Delete "${meeting.cohortTopic}"?`)) {
                                deleteStakeholderMeeting(meeting.id);
                                setTimeout(() => { loadData(); }, 150);
                              }
                            }}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger)' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : (
          <table className="grid-table">
            <thead>
              <tr>
                <th
                  style={{ minWidth: 220, cursor: 'pointer' }}
                  onClick={() => {
                    if (feedbackSortField === 'feature') setFeedbackSortAsc(!feedbackSortAsc);
                    else { setFeedbackSortField('feature'); setFeedbackSortAsc(true); }
                  }}
                >
                  Feature / Action Item
                </th>
                <th style={{ minWidth: 130 }}>Product</th>
                <th style={{ minWidth: 120 }}>Status</th>
                <th style={{ minWidth: 120 }}>POC</th>
                <th style={{ minWidth: 120 }}>ClickUp</th>
                <th style={{ minWidth: 110 }}>Specs</th>
                <th style={{ minWidth: 110 }}>UI/UX</th>
                <th style={{ minWidth: 110 }}>Dev</th>
                <th style={{ minWidth: 110 }}>Release</th>
                <th style={{ width: 50 }}></th>
              </tr>
            </thead>
            <tbody>
              {isLoading && paginatedFeedback.length === 0 ? (
                <tr><td colSpan={10} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>Loading...</td></tr>
              ) : paginatedFeedback.length === 0 ? (
                <tr><td colSpan={10} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>No feedback items yet.</td></tr>
              ) : (
                paginatedFeedback.map(item => {
                  const linked = isTaskLinked(item.notes, item.id);
                  const isBlocked = hasActiveBlocker(item);
                  const isDone = isCompletedStatus(item.status) || item.finalReleaseCompleted || item.finalReleaseCancelled;
                  return (
                    <tr
                      key={item.id}
                      className={isBlocked ? 'row-blocked' : ''}
                      onClick={() => setPreviewProductId(item.id)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td style={{ fontWeight: 600 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>{item.feature}</span>
                          {linked && <Link size={12} style={{ color: 'var(--primary)' }} />}
                        </div>
                      </td>
                      <td>{item.product || '—'}</td>
                      <td>
                        <span style={getConfiguredStatusBadgeStyle(item.status, statuses)}>
                          {item.status || '—'}
                        </span>
                      </td>
                      <td>
                        <span style={getPOCBadgeStyle(item.poc)}>{item.poc || '—'}</span>
                        {item.clickupAssignee && (
                          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                            CU: {formatClickupAssignee(item.clickupAssignee)}
                          </div>
                        )}
                      </td>
                      <td>
                        {item.clickupStatus ? (
                          <span style={getClickupBadgeStyle(item.clickupStatus)}>{item.clickupStatus}</span>
                        ) : '—'}
                      </td>
                      <td>
                        <DateDiffBadge prevDate={item.createdAt} currentDate={item.productDeadline} />
                        <span style={getDateSpanStyle(item.productDeadline, item.productDeadlineCompleted)}>
                          {item.productDeadline ? formatDateToUserPattern(item.productDeadline) : '—'}
                        </span>
                        <MilestonePocTag poc={item.productDeadlinePoc} />
                      </td>
                      <td>
                        <DateDiffBadge prevDate={item.productDeadline || item.createdAt} currentDate={item.uiux} />
                        <span style={getDateSpanStyle(item.uiux, item.uiuxCompleted)}>
                          {item.uiux ? formatDateToUserPattern(item.uiux) : '—'}
                        </span>
                        <MilestonePocTag poc={item.uiuxPoc} />
                      </td>
                      <td>
                        <DateDiffBadge prevDate={item.review || item.uiux || item.productDeadline || item.createdAt} currentDate={item.deadline} />
                        <span style={getDateSpanStyle(item.deadline, item.deadlineCompleted)}>
                          {item.deadline ? formatDateToUserPattern(item.deadline) : '—'}
                        </span>
                        <MilestonePocTag poc={item.deadlinePoc} />
                      </td>
                      <td>
                        <DateDiffBadge prevDate={item.deadline || item.review || item.uiux || item.productDeadline || item.createdAt} currentDate={item.finalRelease} />
                        {item.finalRelease ? (
                          <span style={getDateSpanStyle(item.finalRelease, isDone)}>
                            {formatDateToUserPattern(item.finalRelease)}
                          </span>
                        ) : item.finalReleaseCompleted ? (
                          <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '4px', fontWeight: 700, backgroundColor: 'rgba(16, 185, 129, 0.12)', color: '#10b981' }}>
                            Delivered
                          </span>
                        ) : item.finalReleaseCancelled ? (
                          <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '4px', fontWeight: 700, backgroundColor: 'rgba(239, 68, 68, 0.12)', color: '#dc2626' }}>
                            Cancelled
                          </span>
                        ) : '—'}
                        <MilestonePocTag poc={item.finalReleasePoc} />
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        {canUserDelete && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (await confirm('Delete Feature', `Delete "${item.feature}"?`)) {
                                deleteProductItem(item.id);
                                setTimeout(() => { loadData(); }, 150);
                              }
                            }}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger)' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination Bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0.65rem 1.25rem',
        borderTop: '1px solid var(--border)',
        background: 'var(--panel-bg)',
        fontSize: '0.78rem',
        color: 'var(--text-secondary)',
        flexShrink: 0
      }}>
        <span>
          Showing {totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, totalItems)} of {totalItems} entries
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <select
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
            style={{ padding: '3px 6px', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--text-primary)' }}
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
          >
            Previous
          </button>
          <span>Page {currentPage} of {totalPages}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
          >
            Next
          </button>
        </div>
      </div>
    </TabContainer>
  );
};
