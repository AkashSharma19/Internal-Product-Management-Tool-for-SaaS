import mongoose, { Schema } from 'mongoose';

// Privacy-safe ledger for lifetime unique public-document views.
const PublicDocViewSchema = new Schema({
  docId: { type: String, required: true, index: true },
  viewerHash: { type: String, required: true },
  firstViewedAt: { type: Date, default: Date.now }
}, { versionKey: false });
PublicDocViewSchema.index({ docId: 1, viewerHash: 1 }, { unique: true });

export const PublicDocViewModel = mongoose.models.PublicDocView || mongoose.model('PublicDocView', PublicDocViewSchema);

// 1. ProductItem (Priority Requests)
const ProductItemSchema = new Schema({
  id: { type: String, required: true, unique: true },
  feature: { type: String, required: true },
  description: { type: String, default: "" },
  tarunSirApproval: { type: Boolean, default: false },
  raisedByTarunSir: { type: Boolean, default: false },
  priority: { type: String, default: "" },
  poc: { type: String, default: "" },
  status: { type: String, default: "" },
  clickupStatus: { type: String, default: "" },
  clickupSubtasksCount: { type: Number, default: 0 },
  clickupAssignee: { type: String, default: "" },
  clickupCreatedBy: { type: String, default: "" },
  taskLink: { type: String, default: "" },
  blocker: { type: String, default: "" },
  blockers: { type: Array, default: [] },
  deadline: { type: String, default: "" },
  notes: { type: String, default: "" },
  product: { type: String, default: "" },
  category: { type: String, default: "" },
  module: { type: String, default: "" },
  type: { type: String, default: "" },
  uiux: { type: String, default: "" },
  review: { type: String, default: "" },
  finalRelease: { type: String, default: "" },
  productDeadline: { type: String, default: "" },
  productDeadlineCompleted: { type: Boolean, default: false },
  uiuxCompleted: { type: Boolean, default: false },
  reviewCompleted: { type: Boolean, default: false },
  deadlineCompleted: { type: Boolean, default: false },
  finalReleaseCompleted: { type: Boolean, default: false },
  finalReleaseCancelled: { type: Boolean, default: false },
  productDeadlinePoc: { type: String, default: "" },
  uiuxPoc: { type: String, default: "" },
  reviewPoc: { type: String, default: "" },
  deadlinePoc: { type: String, default: "" },
  finalReleasePoc: { type: String, default: "" },
  committedDate: { type: String, default: "" },
  supportDocsRequired: { type: Boolean, default: false },
  supportDocLink: { type: String, default: "" },
  supportDocs: { type: Array, default: [] },
  conductDemo: { type: Boolean, default: false },
  demoCohorts: { type: String, default: "" },
  notificationSent: { type: Boolean, default: false },
  createdBy: { type: String, default: "" }
}, { timestamps: true });

// 2. PlanItem (Sprint Planning)
const PlanItemSchema = new Schema({
  id: { type: String, required: true, unique: true },
  month: { type: String, required: true },
  category: { type: String, required: true },
  task: { type: String, required: true },
  link: { type: String, default: "" },
  status: { type: String, default: "" },
  completed: { type: Boolean, default: false },
  clickupStatus: { type: String, default: "" },
  clickupSubtasksCount: { type: Number, default: 0 },
  clickupAssignee: { type: String, default: "" },
  clickupCreatedBy: { type: String, default: "" }
}, { timestamps: true });

// 3. StudentProject
const StudentProjectSchema = new Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  description: { type: String, default: "" },
  thingsWeBuild: { type: String, default: "" },
  status: { type: String, default: "" },
  assigned: { type: String, default: "" },
  blocker: { type: String, default: "" },
  blockers: { type: Array, default: [] },
  completeInfoDate: { type: String, default: "" },
  priority: { type: String, default: "" },
  poc: { type: String, default: "" },
  clickupStatus: { type: String, default: "" },
  clickupSubtasksCount: { type: Number, default: 0 },
  clickupAssignee: { type: String, default: "" },
  clickupCreatedBy: { type: String, default: "" },
  taskLink: { type: String, default: "" },
  productDeadline: { type: String, default: "" },
  uiux: { type: String, default: "" },
  review: { type: String, default: "" },
  deadline: { type: String, default: "" },
  finalRelease: { type: String, default: "" },
  raisedByTarunSir: { type: Boolean, default: false },
  tarunSirApproval: { type: Boolean, default: false },
  product: { type: String, default: "" },
  category: { type: String, default: "" },
  module: { type: String, default: "" },
  type: { type: String, default: "" },
  productDeadlineCompleted: { type: Boolean, default: false },
  uiuxCompleted: { type: Boolean, default: false },
  reviewCompleted: { type: Boolean, default: false },
  deadlineCompleted: { type: Boolean, default: false },
  finalReleaseCompleted: { type: Boolean, default: false },
  finalReleaseCancelled: { type: Boolean, default: false },
  productDeadlinePoc: { type: String, default: "" },
  uiuxPoc: { type: String, default: "" },
  reviewPoc: { type: String, default: "" },
  deadlinePoc: { type: String, default: "" },
  finalReleasePoc: { type: String, default: "" },
  committedDate: { type: String, default: "" },
  feedbackFormId: { type: String, default: "" }
}, { timestamps: true });

// 4. AMASession
const AMASessionSchema = new Schema({
  id: { type: String, required: true, unique: true },
  date: { type: String, default: "" },
  topic: { type: String, default: "" },
  speaker: { type: String, default: "" },
  cohort: { type: String, default: "" },
  cohortId: { type: String, default: "" },
  link: { type: String, default: "" },
  status: { type: String, default: "Scheduled" },
  program: { type: String, default: "" },
  programId: { type: String, default: "" },
  category: { type: String, default: "" },
  categoryId: { type: String, default: "" },
  pinned: { type: Boolean, default: false },
  feedbackFormId: { type: String, default: "" },
  discussion: { type: String, default: "" }
}, { timestamps: true });

// 5. StudentMeeting
const StudentMeetingSchema = new Schema({
  id: { type: String, required: true, unique: true },
  date: { type: String, default: "" },
  cohort: { type: String, default: "" },
  summary: { type: String, default: "" },
  priority: { type: String, default: "" },
  poc: { type: String, default: "" },
  status: { type: String, default: "" },
  clickupStatus: { type: String, default: "" },
  clickupSubtasksCount: { type: Number, default: 0 },
  clickupAssignee: { type: String, default: "" },
  clickupCreatedBy: { type: String, default: "" },
  taskLink: { type: String, default: "" },
  blocker: { type: String, default: "" },
  blockers: { type: Array, default: [] },
  deadline: { type: String, default: "" },
  notes: { type: String, default: "" },
  product: { type: String, default: "" },
  category: { type: String, default: "" },
  module: { type: String, default: "" },
  type: { type: String, default: "" },
  uiux: { type: String, default: "" },
  review: { type: String, default: "" },
  finalRelease: { type: String, default: "" },
  productDeadline: { type: String, default: "" },
  raisedByTarunSir: { type: Boolean, default: false },
  tarunSirApproval: { type: Boolean, default: false },
  productDeadlineCompleted: { type: Boolean, default: false },
  uiuxCompleted: { type: Boolean, default: false },
  reviewCompleted: { type: Boolean, default: false },
  deadlineCompleted: { type: Boolean, default: false },
  finalReleaseCompleted: { type: Boolean, default: false },
  finalReleaseCancelled: { type: Boolean, default: false },
  productDeadlinePoc: { type: String, default: "" },
  uiuxPoc: { type: String, default: "" },
  reviewPoc: { type: String, default: "" },
  deadlinePoc: { type: String, default: "" },
  finalReleasePoc: { type: String, default: "" },
  committedDate: { type: String, default: "" },
  feedbackFormId: { type: String, default: "" },
  supportDocsRequired: { type: Boolean, default: false },
  supportDocLink: { type: String, default: "" },
  supportDocs: { type: Array, default: [] },
  conductDemo: { type: Boolean, default: false },
  demoCohorts: { type: String, default: "" },
  notificationSent: { type: Boolean, default: false }
}, { timestamps: true });

// 6. AdminCall
const AdminCallSchema = new Schema({
  id: { type: String, required: true, unique: true },
  date: { type: String, default: "" },
  adminPoc: { type: String, default: "" },
  cohortTopic: { type: String, default: "" },
  discussion: { type: String, default: "" },
  actions: { type: String, default: "" },
  status: { type: String, default: "Scheduled" },
  categoryId: { type: String, default: "" },
  programId: { type: String, default: "" },
  program: { type: String, default: "" },
  pinned: { type: Boolean, default: false },
  feedbackFormId: { type: String, default: "" }
}, { timestamps: true });

// 6b. TarunSirMeeting
const TarunSirMeetingSchema = new Schema({
  id: { type: String, required: true, unique: true },
  date: { type: String, default: "" },
  adminPoc: { type: String, default: "" },
  cohortTopic: { type: String, default: "" },
  discussion: { type: String, default: "" },
  actions: { type: String, default: "" },
  status: { type: String, default: "Scheduled" },
  categoryId: { type: String, default: "" },
  programId: { type: String, default: "" },
  program: { type: String, default: "" },
  pinned: { type: Boolean, default: false },
  feedbackFormId: { type: String, default: "" }
}, { timestamps: true });

// 6c. StakeholderMeeting (dynamic custom stakeholder tabs)
const StakeholderMeetingSchema = new Schema({
  id: { type: String, required: true, unique: true },
  tabId: { type: String, required: true, index: true },
  date: { type: String, default: "" },
  adminPoc: { type: String, default: "" },
  cohortTopic: { type: String, default: "" },
  discussion: { type: String, default: "" },
  actions: { type: String, default: "" },
  status: { type: String, default: "Scheduled" },
  categoryId: { type: String, default: "" },
  programId: { type: String, default: "" },
  program: { type: String, default: "" },
  pinned: { type: Boolean, default: false },
  feedbackFormId: { type: String, default: "" }
}, { timestamps: true });

// 7. ContentItem
const ContentItemSchema = new Schema({
  id: { type: String, required: true, unique: true },
  module: { type: String, required: true },
  subject: { type: String, default: "" },
  type: { type: String, default: "Video" },
  poc: { type: String, default: "" },
  draftLink: { type: String, default: "" },
  status: { type: String, default: "" },
  publishDate: { type: String, default: "" },
  blocker: { type: String, default: "" },
  blockers: { type: Array, default: [] },
  product: { type: String, default: "" },
  priority: { type: String, default: "" },
  clickupStatus: { type: String, default: "" },
  clickupSubtasksCount: { type: Number, default: 0 },
  clickupAssignee: { type: String, default: "" },
  clickupCreatedBy: { type: String, default: "" },
  productDeadline: { type: String, default: "" },
  uiux: { type: String, default: "" },
  review: { type: String, default: "" },
  deadline: { type: String, default: "" },
  finalRelease: { type: String, default: "" },
  productDeadlineCompleted: { type: Boolean, default: false },
  uiuxCompleted: { type: Boolean, default: false },
  reviewCompleted: { type: Boolean, default: false },
  deadlineCompleted: { type: Boolean, default: false },
  finalReleaseCompleted: { type: Boolean, default: false },
  finalReleaseCancelled: { type: Boolean, default: false },
  productDeadlinePoc: { type: String, default: "" },
  uiuxPoc: { type: String, default: "" },
  reviewPoc: { type: String, default: "" },
  deadlinePoc: { type: String, default: "" },
  finalReleasePoc: { type: String, default: "" },
  raisedByTarunSir: { type: Boolean, default: false },
  committedDate: { type: String, default: "" },
  supportDocsRequired: { type: Boolean, default: false },
  supportDocLink: { type: String, default: "" },
  supportDocs: { type: Array, default: [] },
  conductDemo: { type: Boolean, default: false },
  demoCohorts: { type: String, default: "" },
  notificationSent: { type: Boolean, default: false }
}, { timestamps: true });

// 8. DailyIssue
const DailyIssueSchema = new Schema({
  id: { type: String, required: true, unique: true },
  externalSource: { type: String, default: '', index: true },
  organizationId: { type: String, default: '', index: true },
  environment: { type: String, default: '' },
  externalTicketId: { type: String, default: '', index: true },
  clickupTaskId: { type: String, default: '' },
  clickupLinkUpdatedAt: { type: Date },
  clickupLinkUpdatedBySource: { type: String, default: '' },
  statusUpdatedAt: { type: Date },
  statusUpdatedBySource: { type: String, default: '' },
  committedDateUpdatedAt: { type: Date },
  committedDateUpdatedBySource: { type: String, default: '' },
  cohort: { type: String, default: "" },
  product: { type: String, default: "" },
  category: { type: String, default: "" },
  module: { type: String, default: "" },
  type: { type: String, default: "Bug/Defect" },
  issues: { type: String, default: "" },
  contact: { type: String, default: "" },
  priority: { type: String, default: "" },
  poc: { type: String, default: "" },
  status: { type: String, default: "" },
  coachlmsStatus: { type: String, default: "" },
  coachlmsStatusUpdatedAt: { type: Date },
  coachlmsStatusUpdatedBySource: { type: String, default: "" },
  clickupStatus: { type: String, default: "" },
  clickupSubtasksCount: { type: Number, default: 0 },
  clickupAssignee: { type: String, default: "" },
  clickupCreatedBy: { type: String, default: "" },
  taskLink: { type: String, default: "" },
  blocker: { type: String, default: "" },
  blockers: { type: Array, default: [] },
  deadline: { type: String, default: "" },
  notes: { type: String, default: "" },
  uiux: { type: String, default: "" },
  review: { type: String, default: "" },
  finalRelease: { type: String, default: "" },
  productDeadline: { type: String, default: "" },
  productDeadlineCompleted: { type: Boolean, default: false },
  uiuxCompleted: { type: Boolean, default: false },
  reviewCompleted: { type: Boolean, default: false },
  deadlineCompleted: { type: Boolean, default: false },
  finalReleaseCompleted: { type: Boolean, default: false },
  finalReleaseCancelled: { type: Boolean, default: false },
  productDeadlinePoc: { type: String, default: "" },
  uiuxPoc: { type: String, default: "" },
  reviewPoc: { type: String, default: "" },
  deadlinePoc: { type: String, default: "" },
  finalReleasePoc: { type: String, default: "" },
  raisedByTarunSir: { type: Boolean, default: false },
  tarunSirApproval: { type: Boolean, default: false },
  committedDate: { type: String, default: "" },
  supportDocsRequired: { type: Boolean, default: false },
  supportDocLink: { type: String, default: "" },
  supportDocs: { type: Array, default: [] },
  conductDemo: { type: Boolean, default: false },
  demoCohorts: { type: String, default: "" },
  notificationSent: { type: Boolean, default: false }
}, { timestamps: true });
DailyIssueSchema.index(
  { externalSource: 1, organizationId: 1, environment: 1, externalTicketId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      externalSource: 'coachlms',
      organizationId: { $type: 'string', $gt: '' },
      externalTicketId: { $type: 'string', $gt: '' }
    }
  }
);

// 9. FeatureAdoption
const FeatureAdoptionSchema = new Schema({
  id: { type: String, required: true, unique: true },
  feature: { type: String, required: true },
  product: { type: String, required: true },
  launchDate: { type: String, default: "" },
  targetAudience: { type: String, default: "" },
  adoptionRate: { type: Number, default: 0 },
  activeUsers: { type: Number, default: 0 },
  sentiment: { type: Number, default: 3 },
  program: { type: String, default: "" },
  cohort: { type: String, default: "" },
  status: { type: String, default: "Not Used" }
}, { timestamps: true });

// ─── Configuration Schemas ───────────────────────────────────────────────────

// Speaker
const ConfigSpeakerSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, default: "" },
  role: { type: String, default: "" },
  password: { type: String, default: "1234" },
  canEdit: { type: Boolean, default: true },
  isAdmin: { type: Boolean, default: true },
  allowedTabs: { type: [String], default: undefined },
  allowedClickupStatuses: { type: [String], default: [] }
});

// Product Group
const ConfigProductGroupSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  color: { type: String, default: "#6366f1" },
  modules: { type: [String], default: [] }
});

// Status
const ConfigStatusSchema = new Schema({
  id: { type: String, required: true, unique: true },
  label: { type: String, required: true },
  color: { type: String, default: "#6b7280" },
  scope: { type: String, default: "all" }
});

// Organization
const ConfigOrganizationSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true, trim: true },
  order: { type: Number, default: 0 },
  active: { type: Boolean, default: true }
});
ConfigOrganizationSchema.index(
  { name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

// Category
const ConfigCategorySchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true, trim: true },
  organizationId: { type: String, default: "" },
  order: { type: Number, default: 0 },
  active: { type: Boolean, default: true }
});
ConfigCategorySchema.index(
  { name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

// Program
const ConfigProgramSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  categoryId: { type: String, default: "" },
  order: { type: Number, default: 0 }
});

// Cohort
const ConfigCohortSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  programId: { type: String, required: true },
  active: { type: Boolean, default: true },
  departments: { type: [String], default: [] },
  departmentEmails: { type: Map, of: String, default: {} },
  order: { type: Number, default: 0 }
});

// Global Settings (ClickUp Key, etc.) — scoped per workspace
const GlobalSettingsSchema = new Schema({
  workspaceId: { type: String, required: true, default: 'ws-default', index: true },
  key: { type: String, required: true, index: true },
  value: { type: String, default: "" }
});
GlobalSettingsSchema.index({ workspaceId: 1, key: 1 }, { unique: true });

const DirectoryContactSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, default: "" },
  mobile: { type: String, default: "" },
  department: { type: String, default: "" },
  categoryId: { type: String, default: "", index: true },
  parentId: { type: String, default: "", index: true },
  order: { type: Number, default: 0 },
  // Legacy fields retained for backwards compatibility with existing records.
  whatsapp: { type: String, default: "" },
  tier: { type: String, default: "L0" },
  programId: { type: String, default: "" },
  cohortId: { type: String, default: "" }
}, { timestamps: true });

// StickyNote Schema
const StickyNoteSchema = new Schema({
  id: { type: String, required: true, unique: true },
  text: { type: String, required: true },
  completed: { type: Boolean, default: false },
  color: { type: String, default: "yellow" },
  userId: { type: String, default: "", index: true },
  createdAt: { type: String, default: "" }
}, { timestamps: true });

const workspaceField = {
  workspaceId: { type: String, required: true, default: 'ws-default', index: true }
};
[
  ProductItemSchema,
  PlanItemSchema,
  StudentProjectSchema,
  AMASessionSchema,
  StudentMeetingSchema,
  AdminCallSchema,
  TarunSirMeetingSchema,
  StakeholderMeetingSchema,
  ContentItemSchema,
  DailyIssueSchema,
  FeatureAdoptionSchema,
  ConfigSpeakerSchema,
  ConfigProductGroupSchema,
  ConfigStatusSchema,
  ConfigOrganizationSchema,
  ConfigCategorySchema,
  ConfigProgramSchema,
  ConfigCohortSchema,
  DirectoryContactSchema,
  StickyNoteSchema
].forEach(s => s.add(workspaceField));

// Exports
export const ProductItemModel = mongoose.models.ProductItem || mongoose.model('ProductItem', ProductItemSchema);
export const PlanItemModel = mongoose.models.PlanItem || mongoose.model('PlanItem', PlanItemSchema);
const softDeleteFields = {
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: String, default: '' },
  deletedBy: { type: String, default: '' }
};
[
  ProductItemSchema,
  PlanItemSchema,
  StudentProjectSchema,
  AMASessionSchema,
  StudentMeetingSchema,
  AdminCallSchema,
  TarunSirMeetingSchema,
  StakeholderMeetingSchema,
  ContentItemSchema,
  DailyIssueSchema
].forEach(s => s.add(softDeleteFields));

export const StudentProjectModel = mongoose.models.StudentProject || mongoose.model('StudentProject', StudentProjectSchema);
export const AMASessionModel = mongoose.models.AMASession || mongoose.model('AMASession', AMASessionSchema);
export const StudentMeetingModel = mongoose.models.StudentMeeting || mongoose.model('StudentMeeting', StudentMeetingSchema);
export const AdminCallModel = mongoose.models.AdminCall || mongoose.model('AdminCall', AdminCallSchema);
export const TarunSirMeetingModel = mongoose.models.TarunSirMeeting || mongoose.model('TarunSirMeeting', TarunSirMeetingSchema);
export const StakeholderMeetingModel = mongoose.models.StakeholderMeeting || mongoose.model('StakeholderMeeting', StakeholderMeetingSchema);
export const ContentItemModel = mongoose.models.ContentItem || mongoose.model('ContentItem', ContentItemSchema);
export const DailyIssueModel = mongoose.models.DailyIssue || mongoose.model('DailyIssue', DailyIssueSchema);
export const FeatureAdoptionModel = mongoose.models.FeatureAdoption || mongoose.model('FeatureAdoption', FeatureAdoptionSchema);

export const ConfigSpeakerModel = mongoose.models.ConfigSpeaker || mongoose.model('ConfigSpeaker', ConfigSpeakerSchema);
export const ConfigProductGroupModel = mongoose.models.ConfigProductGroup || mongoose.model('ConfigProductGroup', ConfigProductGroupSchema);
export const ConfigStatusModel = mongoose.models.ConfigStatus || mongoose.model('ConfigStatus', ConfigStatusSchema);
export const ConfigOrganizationModel = mongoose.models.ConfigOrganization || mongoose.model('ConfigOrganization', ConfigOrganizationSchema);
export const ConfigCategoryModel = mongoose.models.ConfigCategory || mongoose.model('ConfigCategory', ConfigCategorySchema);
export const ConfigProgramModel = mongoose.models.ConfigProgram || mongoose.model('ConfigProgram', ConfigProgramSchema);
export const ConfigCohortModel = mongoose.models.ConfigCohort || mongoose.model('ConfigCohort', ConfigCohortSchema);

export const GlobalSettingsModel = mongoose.models.GlobalSettings || mongoose.model('GlobalSettings', GlobalSettingsSchema);
export const DirectoryContactModel = mongoose.models.DirectoryContact || mongoose.model('DirectoryContact', DirectoryContactSchema);
export const StickyNoteModel = mongoose.models.StickyNote || mongoose.model('StickyNote', StickyNoteSchema);

// ── Feedback & Form Builder Schemas ──────────────────────────────────────────

const FeedbackFormFieldSchema = new Schema({
  id: { type: String, required: true },
  label: { type: String, required: true },
  type: { type: String, required: true }, // 'rating', 'text', 'textarea', 'select', 'checkbox'
  required: { type: Boolean, default: false },
  options: { type: [String], default: [] },
  order: { type: Number, default: 0 }
});

const FeedbackFormConfigSchema = new Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, default: "" },
  description: { type: String, default: "" },
  category: { type: String, required: true }, // 'admin-calls', 'ama-meetings', 'student-projects'
  enabled: { type: Boolean, default: true },
  isDefault: { type: Boolean, default: false },
  fields: [FeedbackFormFieldSchema]
}, { timestamps: true });

const FeedbackSubmissionSchema = new Schema({
  id: { type: String, required: true, unique: true },
  category: { type: String, required: true },
  itemId: { type: String, required: true },
  formId: { type: String, default: "" },
  answers: { type: Schema.Types.Mixed, default: {} }, // map of fieldId -> answer
  submittedBy: { type: String, default: "Anonymous" },
  submittedByEmail: { type: String, default: "" }
}, { timestamps: true });

export const FeedbackFormConfigModel = mongoose.models.FeedbackFormConfig || mongoose.model('FeedbackFormConfig', FeedbackFormConfigSchema);
export const FeedbackSubmissionModel = mongoose.models.FeedbackSubmission || mongoose.model('FeedbackSubmission', FeedbackSubmissionSchema);

const CommentSchema = new Schema({
  id: { type: String, required: true, unique: true },
  itemId: { type: String, required: true }, // refers to productItem ID or dailyIssue ID
  authorName: { type: String, required: true },
  authorEmail: { type: String, default: '' },
  content: { type: String, required: true },
  source: { type: String, default: 'productship' },
  organizationId: { type: String, default: '' },
  externalCommentId: { type: String, default: '' },
  originEventId: { type: String, default: '' },
  sourceCreatedAt: { type: Date },
  syncStatus: { type: String, default: 'local' }
}, { timestamps: true });
CommentSchema.index(
  { source: 1, organizationId: 1, externalCommentId: 1 },
  { unique: true, partialFilterExpression: { source: 'coachlms', externalCommentId: { $type: 'string', $gt: '' } } }
);

export const CommentModel = mongoose.models.Comment || mongoose.model('Comment', CommentSchema);

const WebhookInboxSchema = new Schema({
  organizationId: { type: String, required: true },
  eventId: { type: String, required: true },
  source: { type: String, required: true },
  event: { type: String, required: true },
  status: { type: String, default: 'processed' },
  result: { type: Schema.Types.Mixed },
  processedAt: { type: Date, default: Date.now }
}, { timestamps: true });
WebhookInboxSchema.index({ organizationId: 1, eventId: 1 }, { unique: true });

const WebhookOutboxSchema = new Schema({
  organizationId: { type: String, required: true },
  environment: { type: String, required: true },
  eventId: { type: String, required: true },
  event: { type: String, required: true },
  relatedCommentId: { type: String, default: '' },
  payload: { type: Schema.Types.Mixed, required: true },
  status: { type: String, default: 'pending' },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, default: Date.now },
  deliveredAt: { type: Date },
  lastError: { type: String, default: '' },
  lockedUntil: { type: Date }
}, { timestamps: true });
WebhookOutboxSchema.index({ organizationId: 1, eventId: 1 }, { unique: true });
WebhookOutboxSchema.index({ status: 1, nextAttemptAt: 1, lockedUntil: 1 });

export const WebhookInboxModel = mongoose.models.WebhookInbox || mongoose.model('WebhookInbox', WebhookInboxSchema);
export const WebhookOutboxModel = mongoose.models.WebhookOutbox || mongoose.model('WebhookOutbox', WebhookOutboxSchema);

const ChangeHistorySchema = new Schema({
  id: { type: String, required: true, unique: true },
  itemId: { type: String, required: true, index: true }, // Refers to the product item ID / issue ID (indexed)
  fieldName: { type: String, required: true }, // 'productDeadline' | 'uiux' | 'review' | 'deadline' | 'finalRelease' | 'poc'
  oldValue: { type: String, default: "" },
  newValue: { type: String, default: "" },
  changedBy: { type: String, required: true }, // User's name or email
  changedById: { type: String, default: "" } // User's ID
}, { timestamps: true });

export const ChangeHistoryModel = mongoose.models.ChangeHistory || mongoose.model('ChangeHistory', ChangeHistorySchema);

// Repository sub-tab schema
const RepoTabSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  order: { type: Number, default: 0 }
}, { timestamps: true });

// Repository document schema
const RepoDocSchema = new Schema({
  id: { type: String, required: true, unique: true },
  tabId: { type: String, required: true, index: true },
  title: { type: String, required: true, default: "Untitled Link" },
  url: { type: String, default: "" },
  order: { type: Number, default: 0 },
  blocks: { type: [Schema.Types.Mixed], default: [] }
}, { timestamps: true });



export const RepoTabModel = mongoose.models.RepoTab || mongoose.model('RepoTab', RepoTabSchema);
export const RepoDocModel = mongoose.models.RepoDoc || mongoose.model('RepoDoc', RepoDocSchema);

// Challenges schema
const ChallengeSchema = new Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  description: { type: String, default: "" },
  organizations: { type: [String], default: [] }, // Multi-select
  categories: { type: [String], default: [] }, // Multi-select
  departments: { type: [String], default: [] }, // Multi-select
  programs: { type: [String], default: [] }, // Multi-select
  cohorts: { type: [String], default: [] }, // Multi-select
  poc: { type: String, default: "" },
  solution: { type: String, default: "" },
  status: { type: String, default: "Pending" }, // Pending, In Progress, Solved, Unsolved
  priority: { type: String, default: "Medium" }, // High, Medium, Low
  relatedTaskId: { type: String, default: "" }, // Refers to a productItem ID
  isBlocker: { type: Boolean, default: false }, // Is this challenge a blocker?
  loggedDate: { type: String, default: "" }
}, { timestamps: true });

ChallengeSchema.add(softDeleteFields);

export const ChallengeModel = mongoose.models.Challenge || mongoose.model('Challenge', ChallengeSchema);

// Campaign Builder
const CampaignOccurrenceSchema = new Schema({
  id: { type: String, required: true },
  scheduledAt: { type: String, required: true },
  status: { type: String, enum: ['Upcoming', 'Completed', 'Skipped', 'Cancelled'], default: 'Upcoming' },
  completedAt: { type: String, default: '' },
  completedById: { type: String, default: '' },
  completedByName: { type: String, default: '' }
}, { _id: false });

const CampaignActivitySchema = new Schema({
  id: { type: String, required: true },
  title: { type: String, required: true },
  channel: { type: String, required: true },
  customChannel: { type: String, default: '' },
  ownerId: { type: String, required: true },
  ownerName: { type: String, default: '' },
  scheduledAt: { type: String, required: true },
  content: { type: String, default: '' },
  callToAction: { type: String, default: '' },
  supportingLink: { type: String, default: '' },
  sentTo: { type: [String], default: [] },
  channel: { type: String, default: '' },
  recipientProgress: { type: [Schema.Types.Mixed], default: [] },
  sentDate: { type: String, default: '' },
  trackingDays: { type: Number, default: 7 },
  viewsCount: { type: Number, default: 0 },
  viewsUpdatedAt: { type: String, default: '' },
  viewsNotTrackable: { type: Boolean, default: false },
  recurrence: {
    enabled: { type: Boolean, default: false },
    frequency: { type: String, default: 'weekly' },
    interval: { type: Number, default: 1 },
    unit: { type: String, default: 'weeks' },
    endType: { type: String, default: 'count' },
    endDate: { type: String, default: '' },
    occurrenceCount: { type: Number, default: 1 }
  },
  occurrences: {
    type: [CampaignOccurrenceSchema],
    default: [],
    validate: {
      validator: (values: Array<{ id?: string }>) => {
        const ids = values.map(value => value.id).filter(Boolean);
        return ids.length === values.length && new Set(ids).size === ids.length;
      },
      message: 'Communication occurrence IDs must be present and unique.'
    }
  }
}, { _id: false });

const CampaignSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: {
    type: String,
    required: true,
    trim: true,
    validate: { validator: (value: string) => value.trim().length > 0, message: 'Campaign name is required.' }
  },
  objective: { type: String, required: true },
  description: { type: String, default: '' },
  audience: { type: String, enum: ['Staff', 'Students'], required: true },
  ownerId: { type: String, required: true },
  ownerName: { type: String, default: '' },
  priority: { type: String, enum: ['High', 'Medium', 'Low'], default: 'Medium' },
  startDate: { type: String, default: '' },
  endDate: { type: String, default: '' },
  sentTo: { type: [String], default: [] },
  channel: { type: String, default: '' },
  recipientProgress: { type: [Schema.Types.Mixed], default: [] },
  sentDate: { type: String, default: '' },
  trackingDays: { type: Number, default: 7 },
  viewsCount: { type: Number, default: 0 },
  viewsUpdatedAt: { type: String, default: '' },
  viewsNotTrackable: { type: Boolean, default: false },
  status: { type: String, enum: ['Draft', 'Scheduled', 'Active', 'Paused', 'Completed', 'Cancelled'], default: 'Draft' },
  features: {
    type: [Schema.Types.Mixed],
    default: [],
    validate: {
      validator: (values: Array<{ id?: string }>) => {
        const ids = values.map(value => String(value?.id || '').trim()).filter(Boolean);
        return ids.length === values.length && new Set(ids).size === ids.length;
      },
      message: 'Campaign features must have valid, unique IDs.'
    }
  },
  activities: {
    type: [CampaignActivitySchema],
    default: [],
    validate: {
      validator: (values: Array<{ id?: string }>) => {
        const ids = values.map(value => value.id).filter(Boolean);
        return ids.length === values.length && new Set(ids).size === ids.length;
      },
      message: 'Communication IDs must be present and unique within a campaign.'
    }
  },
  createdById: { type: String, default: '' },
  createdByName: { type: String, default: '' }
}, { timestamps: true });

export const CampaignModel = mongoose.models.Campaign || mongoose.model('Campaign', CampaignSchema);

// Feedback Analysis Schema
const FeedbackAnalysisSchema = new Schema({
  id: { type: String, required: true, unique: true },
  itemId: { type: String, required: true, index: true },
  category: { type: String, required: true },
  summary: { type: String, required: true },
  sentiment: { type: String, default: "" },
  sentimentJustification: { type: String, default: "" },
  positives: { type: [String], default: [] },
  painPoints: { type: [String], default: [] },
  recommendations: { type: Schema.Types.Mixed, default: [] }, // Array of { recommendation: string, details: string, priority: string }
  generatedBy: { type: String, required: true },
  generatedById: { type: String, required: true }
}, { timestamps: true });

export const FeedbackAnalysisModel = mongoose.models.FeedbackAnalysis || mongoose.model('FeedbackAnalysis', FeedbackAnalysisSchema);

// Release Notes Schema
const ReleaseNoteSchema = new Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  color: { type: String, default: '#7c3aed' }, // default purple color
  content: { type: String, required: true },
  features: [{
    id: String,
    feature: String,
    description: String,
    product: String,
    finalRelease: String
  }]
}, { timestamps: true });

export const ReleaseNoteModel = mongoose.models.ReleaseNote || mongoose.model('ReleaseNote', ReleaseNoteSchema);

// Add workspaceId to post-export tenant schemas so every collection is tenant-isolated
[
  PublicDocViewSchema,
  FeedbackFormConfigSchema,
  FeedbackSubmissionSchema,
  CommentSchema,
  WebhookInboxSchema,
  WebhookOutboxSchema,
  ChangeHistorySchema,
  RepoTabSchema,
  RepoDocSchema,
  ChallengeSchema,
  CampaignSchema,
  FeedbackAnalysisSchema,
  ReleaseNoteSchema
].forEach(s => s.add({ workspaceId: { type: String, required: true, default: 'ws-default', index: true } }));

// ── Multi-Workspace SaaS Models ───────────────────────────────────────────────

const UserSchema = new Schema({
  id: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, required: true },
  avatarUrl: { type: String, default: '' },
  lastActiveWorkspaceId: { type: String, default: '' },
  lastWorkspaceId: { type: String, default: '' },
  lastTabId: { type: String, default: '' },
  lastLoginAt: { type: Date, default: null },
  lastActiveAt: { type: Date, default: null },
  loginCount: { type: Number, default: 0 }
}, { timestamps: true });

const WorkspaceSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  logoUrl: { type: String, default: '' },
  ownerUserId: { type: String, required: true, index: true }
}, { timestamps: true });

const WorkspaceMemberSchema = new Schema({
  id: { type: String, required: true, unique: true },
  workspaceId: { type: String, required: true, index: true },
  userId: { type: String, required: true, index: true },
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  name: { type: String, default: '' },
  role: { type: String, enum: ['owner', 'admin', 'member', 'viewer'], default: 'member' },
  isAdmin: { type: Boolean, default: false },
  allowedTabs: { type: [String], default: null },
  allowedClickupStatuses: { type: [String], default: [] },
  joinedAt: { type: Date, default: Date.now }
}, { timestamps: true });
WorkspaceMemberSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });

const WorkspaceInviteSchema = new Schema({
  id: { type: String, required: true, unique: true },
  workspaceId: { type: String, required: true, index: true },
  workspaceName: { type: String, default: '' },
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  role: { type: String, enum: ['admin', 'member', 'viewer'], default: 'member' },
  isAdmin: { type: Boolean, default: false },
  allowedTabs: { type: [String], default: null },
  allowedClickupStatuses: { type: [String], default: [] },
  invitedByUserId: { type: String, default: '' },
  invitedByName: { type: String, default: '' },
  token: { type: String, required: true, unique: true },
  status: { type: String, enum: ['pending', 'accepted', 'revoked', 'expired'], default: 'pending', index: true },
  expiresAt: { type: Date, default: () => new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) }
}, { timestamps: true });

const TabVisitStatSchema = new Schema({
  workspaceId: { type: String, required: true, index: true },
  tabId: { type: String, required: true },
  visitCount: { type: Number, default: 0 },
  lastVisitedAt: { type: Date, default: Date.now }
}, { versionKey: false });
TabVisitStatSchema.index({ workspaceId: 1, tabId: 1 }, { unique: true });

const UserTabStatSchema = new Schema({
  userId: { type: String, required: true, index: true },
  workspaceId: { type: String, required: true, index: true },
  tabId: { type: String, required: true },
  visitCount: { type: Number, default: 0 },
  actionCount: { type: Number, default: 0 },
  lastVisitedAt: { type: Date, default: Date.now },
  lastAction: { type: String, default: '' }
}, { versionKey: false });
UserTabStatSchema.index({ userId: 1, workspaceId: 1, tabId: 1 }, { unique: true });

const UserActivityLogSchema = new Schema({
  userId: { type: String, required: true, index: true },
  workspaceId: { type: String, default: '', index: true },
  tabId: { type: String, default: '' },
  actionType: { type: String, required: true },
  detail: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now, index: true }
}, { versionKey: false });

const NotificationSchema = new Schema({
  id: { type: String, required: true, unique: true },
  workspaceId: { type: String, required: true, index: true },
  recipientUserId: { type: String, required: true, index: true },
  recipientEmail: { type: String, default: '', lowercase: true, trim: true },
  type: {
    type: String,
    enum: ['comment_added', 'clickup_status_changed', 'clickup_assignee_changed'],
    required: true
  },
  itemId: { type: String, required: true, index: true },
  itemTitle: { type: String, default: '' },
  itemType: { type: String, default: 'products' },
  actorName: { type: String, default: '' },
  title: { type: String, required: true },
  preview: { type: String, default: '' },
  meta: {
    oldValue: { type: String, default: '' },
    newValue: { type: String, default: '' },
    source: { type: String, default: '' }
  },
  isRead: { type: Boolean, default: false, index: true },
  readAt: { type: Date, default: null }
}, { timestamps: true });
NotificationSchema.index({ workspaceId: 1, recipientUserId: 1, isRead: 1, createdAt: -1 });
NotificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 15 * 24 * 60 * 60 });

export const NotificationModel = mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);
export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const WorkspaceModel = mongoose.models.Workspace || mongoose.model('Workspace', WorkspaceSchema);
export const WorkspaceMemberModel = mongoose.models.WorkspaceMember || mongoose.model('WorkspaceMember', WorkspaceMemberSchema);
export const WorkspaceInviteModel = mongoose.models.WorkspaceInvite || mongoose.model('WorkspaceInvite', WorkspaceInviteSchema);
export const TabVisitStatModel = mongoose.models.TabVisitStat || mongoose.model('TabVisitStat', TabVisitStatSchema);
export const UserTabStatModel = mongoose.models.UserTabStat || mongoose.model('UserTabStat', UserTabStatSchema);
export const UserActivityLogModel = mongoose.models.UserActivityLog || mongoose.model('UserActivityLog', UserActivityLogSchema);
