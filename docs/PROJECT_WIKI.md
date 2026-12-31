# Internal Product Management Tool - Comprehensive System Wiki

Welcome to the **Internal Product Management Tool Wiki**. This document provides an exhaustive reference of the application architecture, data models, state flow, API endpoints, ClickUp integration, design system, and development guidelines.

---

## Table of Contents
1. [Overview & Tech Stack](#1-overview--tech-stack)
2. [Directory Structure](#2-directory-structure)
3. [Database Models & Schemas](#3-database-models--schemas)
4. [State Management & Multi-Workspace Flow](#4-state-management--multi-workspace-flow)
5. [Frontend Components & View Modes](#5-frontend-components--view-modes)
6. [Feature Preview Drawer (ProductDetailView)](#6-feature-preview-drawer-productdetailview)
7. [API Routes & Serverless Actions](#7-api-routes--serverless-actions)
8. [ClickUp Integration, Webhooks & Notifications](#8-clickup-integration-webhooks--notifications)
9. [Design System & Theme Tokens](#9-design-system--theme-tokens)
10. [Boat Bot Scratchpad & Sharable Calendar Configuration](#10-boat-bot-scratchpad--sharable-calendar-configuration)
11. [Developer Setup & High-Performance Local Architecture](#11-developer-setup--high-performance-local-architecture)
12. [Dockerization, Amazon ECR & Automated Schedulers](#12-dockerization-amazon-ecr--automated-schedulers)
13. [Type Checking, Testing & Troubleshooting Guide](#13-type-checking-testing--troubleshooting-guide)
14. [Discussion Area & Multi-Blocker Resolution System](#14-discussion-area--multi-blocker-resolution-system)

---

## 1. Overview & Tech Stack

The **Internal Product Management Tool** is a web application designed for tracking SaaS product operations, sprint planning, student projects, speaker meetings, admin calls, content pipeline, daily issue logs, programmatic challenges, and feature adoption metrics.

### Core Stack:
- **Frontend**: React 19, TypeScript, Vite
- **Styling**: Vanilla CSS Design System ([src/index.css](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/src/index.css)) featuring CSS variables, dark/light modes, glassmorphism, responsive grid layouts, and custom badges.
- **Visuals & Effects**: `lucide-react` icons, `PixelBlast` (Three.js / OGL particle canvas background), `jspdf` & `jspdf-autotable` (PDF export), `canvas-confetti` (celebratory sound and confetti on task delivery).
- **Audio Feedback**: Custom Web Audio API synthesizer ([src/utils/audio.ts](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/src/utils/audio.ts)) for UI interaction sounds.
- **Backend / API**: Vercel Serverless Function ([api/data.ts](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/api/data.ts)) + standalone Node.js HTTP Server ([server/server.ts](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/server/server.ts)).
- **Database**: MongoDB with Mongoose ORM ([api/lib/models.ts](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/api/lib/models.ts)).

---

## 2. Directory Structure

```
Internal-Product-Management-Tool-for-SaaS/
├── .agents/                        # AI Customization & Knowledge Root
│   ├── AGENTS.md                   # Workspace-scoped rules & architectural overview
│   └── skills/
│       └── repository_knowledge/
│           └── SKILL.md            # Auto-discovered repository knowledge skill
├── api/                            # Backend API Endpoints (Vercel Serverless & Node server)
│   ├── data.ts                     # Unified API handler (CRUD, Analytics, AI, Auth, Notifications)
│   ├── webhook.ts                  # ClickUp & Coach LMS Webhook receiver + audit/notification dispatch
│   └── lib/
│       ├── db.ts                   # High-performance Mongoose connection pooling helper
│       ├── models.ts               # Mongoose schemas & TypeScript collection models
│       ├── notifications.ts        # Notification Bell dispatcher (owner + task stakeholders)
│       ├── productShipSync.ts      # Bidirectional Coach LMS / ProductShip sync helpers
│       ├── stakeholderHelpers.ts   # Stakeholder meeting routing & normalization
│       ├── tenantScope.ts          # Multi-workspace tenant scoping & default migration
│       └── workspaceContext.ts     # Session token, Google OAuth & workspace membership resolver
├── docs/
│   ├── CI_CD_ECR.md                # Amazon ECR container build & push pipeline instructions
│   ├── MILESTONE_POC_AUTO_ASSIGNMENT.md # Milestone POC role-matching & suggestion design
│   ├── PORTAL_BIDIRECTIONAL_SYNC_CONTRACT.md # Coach LMS <-> ProductShip sync contract
│   └── PROJECT_WIKI.md             # Primary comprehensive system wiki
├── Dockerfile                      # Multi-stage production container build (Node 22 Alpine)
├── public/                         # Static public assets, favicons & workspace logos
├── scripts/
│   └── build-and-push-ecr.sh       # Local ECR build, tag and push automation script
├── server/
│   └── server.ts                   # Node.js HTTP server, SPA static file server & digest/outbox daemons
├── src/
│   ├── App.tsx                     # Main App shell, sidebar, Notification Bell drawer, Auth & Workspace guard
│   ├── index.css                   # Master CSS Design System, theme variables & animations
│   ├── mockData.ts                 # Initial fallback mock dataset
│   ├── types.ts                    # TypeScript interfaces for all data structures
│   ├── constants/
│   │   └── tabs.ts                 # Canonical tab registry, URL slug mapping & visibility defaults
│   ├── components/
│   │   ├── AnalyticsView.tsx       # Executive Analytics (MoM KPIs, Heatmap, POC perf, AI Ask)
│   │   ├── CalendarView.tsx        # Interactive Master Calendar (Month/Week view, source filters)
│   │   ├── CampaignBuilder.tsx     # Comms & Campaign occurrence builder and tracking
│   │   ├── ConfigSection.tsx       # Admin configuration, ClickUp Team roles, integrations & form builder
│   │   ├── DashboardOverview.tsx   # Executive dashboard, POC breakdown & Weekly Doc report
│   │   ├── DeletedTasksView.tsx    # Soft-deleted items trash & restore manager
│   │   ├── LandingPage.tsx         # Public marketing/landing page
│   │   ├── LandingScreens.tsx      # Interactive landing screen previews
│   │   ├── MyTasksView.tsx         # Personal & role-scoped task queue with triage pills
│   │   ├── PublicFeedbackForm.tsx  # Dynamic public feedback form renderer & Google OAuth guard
│   │   ├── ReleaseNotes.tsx        # SaaS product release notes and version changelog viewer
│   │   ├── RichTextEditor.tsx      # Rich text and specifications editor with HTML rendering
│   │   ├── StickyNotesBot.tsx      # Boat Bot Scratchpad & sticky notes sidebar
│   │   ├── TabContainer.tsx        # Standard full-canvas sheet toolbar & search container
│   │   ├── TeamView.tsx            # Team workload breakdown & POC capacity viewer
│   │   ├── WeeklyReportModal.tsx   # Weekly update document generator
│   │   ├── common/
│   │   │   ├── PixelBlast.tsx      # Interactive Three.js/OGL particle canvas background
│   │   │   ├── ProductDetailView.tsx # Unified task detail workspace, timeline & discussion
│   │   │   ├── Skeleton.tsx        # Skeleton loaders for dashboard, analytics & tables
│   │   │   ├── TableShared.tsx     # Shared table cells, date pickers & milestone POC tags
│   │   │   └── tableUtils.ts       # Working-day math, ClickUp badges & date formatting
│   │   └── tables/
│   │       ├── AdminCallsTable.tsx
│   │       ├── AdoptionTable.tsx
│   │       ├── ChallengesTable.tsx
│   │       ├── ContentTable.tsx
│   │       ├── FeatureRequestsTable.tsx
│   │       ├── IssuesTable.tsx
│   │       ├── PlanTable.tsx
│   │       ├── ProductTable.tsx
│   │       ├── ProductWiseSheet.tsx
│   │       ├── StakeholderMeetingsTable.tsx
│   │       ├── StudentMeetingsTable.tsx
│   │       ├── StudentProjectsTable.tsx
│   │       ├── SupportDocsTable.tsx
│   │       └── TarunSirMeetingsTable.tsx
│   ├── context/
│   │   └── DashboardContext.tsx    # Global React Context Provider (State, Auth, Workspaces, Notifications)
│   └── utils/
│       ├── audio.ts                # Web Audio API sound synthesizer
│       ├── campaigns.ts            # Campaign recurrence & occurrence status helpers
│       ├── confetti.ts             # Confetti particle trigger for celebratory actions
│       └── text.ts                 # HTML sanitization and string formatting utilities
├── tests/
│   ├── multiWorkspace.test.ts      # Multi-workspace tenant scoping tests
│   └── stakeholderRouting.test.ts  # Stakeholder meeting routing tests
├── eslint.config.js                # Flat ESLint configuration with tsconfigRootDir support
├── package.json                    # Scripts and project dependencies
├── tsconfig.app.json               # Frontend TypeScript configuration
├── tsconfig.json                   # Solution root TypeScript configuration
├── tsconfig.server.json            # Node backend TypeScript configuration
├── tsconfig.test.json              # Node test runner TypeScript configuration
└── vite.config.ts                  # Vite config with IPv4 loopback proxy (127.0.0.1:3000)
```

---

## 3. Database Models & Schemas

All models are defined in [api/lib/models.ts](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/api/lib/models.ts). Every entity uses a custom `id` string (e.g. `prod-001`, `plan-002`, `proj-003`).

### 1. ProductItem (`ProductItemModel`) - Priority Requests
- `id` (String, unique): Primary key
- `feature` (String): Task title / feature description
- `description` (String): Long form markdown description
- `priority` (String): P0, P1, P2, P3, P4
- `poc` (String): Point of Contact / Assignee name
- `status` (String): Task lifecycle status
- `product` (String): Product Group name
- `module` (String): Module within product group
- `taskLink` (String): ClickUp Task URL
- `clickupStatus` (String): Real-time ClickUp status string
- `clickupSubtasksCount` (Number): Number of subtasks in ClickUp
- `clickupAssignee` (String): ClickUp assignee names
- `blocker` (String): Blocker text if stuck
- `notes` (String): Extra notes and linked tags
- `productDeadline` (String): Specs Date
- `uiux` (String): UI/UX Date
- `deadline` (String): Dev Date
- `finalRelease` (String): Release Date
- `productDeadlineCompleted`, `uiuxCompleted`, `deadlineCompleted`, `finalReleaseCompleted` (Boolean): Milestone completion flags
- `tarunSirApproval` (Boolean): Tarun Sir verified flag
- `raisedByTarunSir` (Boolean): Special priority tag

### 2. PlanItem (`PlanItemModel`) - Sprint Planning
- `id`, `month`, `category` (Development, UI/UX, Product, Release), `task`, `link`, `status`, `completed`, `clickupStatus`, `clickupSubtasksCount`, `clickupAssignee`.

### 3. StudentProject (`StudentProjectModel`)
- `id`, `title`, `description`, `thingsWeBuild`, `status`, `assigned`, `blocker`, `completeInfoDate`, `priority`, `poc`, `taskLink`, `clickupStatus`, `clickupSubtasksCount`, `clickupAssignee`, milestone dates & completion flags.

### 4. AMASession (`AMASessionModel`) & StudentMeeting (`StudentMeetingModel`)
- Track guest speaker AMA sessions and student feedback calls.

### 5. AdminCall (`AdminCallModel`) & TarunSirMeeting (`TarunSirMeetingModel`)
- Operational admin call logs and strategic Tarun Sir meeting notes.

### 6. ContentItem (`ContentItemModel`)
- Content pipeline items: module, subject, type (Video, Article, etc.), draft link, publish date, milestone checkpoints.

### 7. DailyIssue (`DailyIssueModel`)
- Daily issues log: cohort, product, module, type (Bug/Defect, Enhancement), issues description, contact info, priority, POC, status, ClickUp sync.

### 8. FeatureAdoption (`FeatureAdoptionModel`)
- Feature adoption metrics: feature name, product group, launch date, adoption rate %, active users count, sentiment rating (1-5), target audience.

### 9. Challenge (`ChallengeModel`)
- Track operational, programmatic, and cohort-level challenges. Fields:
  - `id` (String, unique): Primary key
  - `title` (String, required): Challenge title
  - `description` (String): Detailed explanation of the challenge
  - `organizations` (Array of Strings): Multi-select Organization tags
  - `categories` (Array of Strings): Multi-select Category tags
  - `programs` (Array of Strings): Multi-select Program tags
  - `cohorts` (Array of Strings): Multi-select Cohort associations
  - `departments` (Array of Strings): Multi-select legacy department tags
  - `poc` (String): Point of Contact assigned to resolve
  - `solution` (String): Resolution text when status is Solved
  - `status` (String): Pending, In Progress, Solved, Unsolved
  - `priority` (String): High, Medium, Low
  - `relatedTaskId` (String): References a Product Feature ID (`ProductItem.id`)
  - `isBlocker` (Boolean): Flag indicating if it blocks progress
  - `loggedDate` (String): Date logged

### 10. Multi-Workspace, Notifications & System Models
- **Workspaces & Auth**: `UserModel`, `WorkspaceModel`, `WorkspaceMemberModel` (`owner`, `admin`, `member`, `viewer`, `allowedTabs`, `allowedClickupStatuses`), and `WorkspaceInviteModel`. All tenant collections are scoped by `workspaceId` via `api/lib/tenantScope.ts`.
- **Notifications (`NotificationModel`)**: Stores `comment_added`, `clickup_status_changed`, and `clickup_assignee_changed` alerts per `workspaceId` + `recipientUserId`, with a MongoDB TTL index (`createdAt`, `expireAfterSeconds: 15 * 24 * 60 * 60`) for automatic 15-day retention.
- **Audit & Sync**: `ChangeHistoryModel`, `CommentModel`, `WebhookInboxModel`, `WebhookOutboxModel`, `UserActivityLogModel`.
- **System Configurations**: `ConfigSpeakerModel`, `ConfigProductGroupModel`, `ConfigStatusModel`, `ConfigOrganizationModel`, `ConfigCategoryModel`, `ConfigProgramModel`, `ConfigCohortModel`, and `GlobalSettingsModel` (including `teamClickupMembers` and `clickupMemberRoles`).

---

## 4. State Management & Multi-Workspace Flow

State is centrally managed by `DashboardProvider` in [src/context/DashboardContext.tsx](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/src/context/DashboardContext.tsx).

```mermaid
graph TD
    User([User Interface]) -->|Actions / Edits| Context[DashboardContext]
    Context -->|Optimistic Update| UIState[React State]
    Context -->|Async API Request| API[api/data.ts Handler]
    API -->|Mongoose Query| DB[(MongoDB)]
    DB -->|Persisted Record| API
    API -->|JSON Response| Context
```

### Key Context Methods:
- `loginUserByEmail(credential)`: Authenticates user with Google OAuth or email.
- `updateProductItem(id, updates)`: Performs optimistic update on product item state and syncs with backend.
- `syncClickupTask(taskLink)`: Calls ClickUp API to fetch live status, assignee, and subtask count.
- `openPreviewForFeature(featureName, fallbackData)`: Searches or creates a feature record and opens the detail drawer (`setPreviewProductId`).
- `updateChallenge(id, updates)`, `addChallenge(item)`, `deleteChallenge(id)`: CRUD state helper methods for managing challenges.
- `fetchPaginatedMeetingsData(options)`: Supports server-side pagination fetching for meetings, daily issues, feature requests, and challenges, with query parameters filtering by search text, statuses, programs, POCs, departments, cohorts, and blockersOnly flags.

### Pagination Strategy

The system uses a hybrid pagination model optimized for different data-access profiles:

1. **Client-side Pagination & State Syncing**:
   - Applied to core entities like **Product Features (Priority Requests)** and **Sprint Planning**.
   - These datasets are lightweight, allowing full bootstrap loading upon application initialization (`GET /api/data?action=init`).
   - Mutations are immediately processed on the client side using optimistic state updates, providing an instantaneous user experience.

2. **Server-side Pagination (`fetchPaginatedMeetingsData`)**:
   - Applied to historically large logs and issue-tracking entities: **AMA Meetings**, **Admin Calls**, **Meetings with Tarun Sir**, **Daily Issues & Feature Requests**, and **Challenges Tracker**.
   - The frontend maintains local tracking of `currentPage` and `itemsPerPage` parameters, calling `fetchPaginatedMeetingsData` reactively whenever searches or filters (such as status, priority, department, or blocker flags) change.
   - The server handler in [api/data.ts](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/api/data.ts) handles these requests by running database-level filters, checking counts for total matching documents, and returning only the paginated slice corresponding to the selected page size (e.g. `limit: 20`).

---

## 5. Frontend Components & View Modes

### 1. Dashboard Overview ([DashboardOverview.tsx](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/src/components/DashboardOverview.tsx))
- **KPI Metrics Cards**: Total Features, In Progress, Released, Overdue, Critical P0s.
- **Interactive Filters**: Date Range (All Time, Today, This Week, This Month, Custom Date Range), Status Scope, Hide Released toggle.
- **Status Distribution**: Visual progress bars per status.
- **Active Workload by POC**: Workload breakdown badges showing active tasks assigned to each team member.
- **Export Actions**: Export PDF Report (jsPDF with styled tables) and Export CSV.

### 2. Master Calendar View ([CalendarView.tsx](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/src/components/CalendarView.tsx))
- Monthly grid calendar aggregating events across Product Features, Projects, Meetings, Admin Calls, Tarun Sir Meetings, Content Pipeline, and Daily Issues.
- Category source toggle checkboxes.
- Clicking any event badge triggers `openPreviewForFeature` to inspect details.

### 3. Analytics & My Tasks ([AnalyticsView.tsx](file:///Users/akashsharma/Documents/Internal-Product-Management-Tool-for-SaaS/src/components/AnalyticsView.tsx), [MyTasksView.tsx](file:///Users/akashsharma/Documents/Internal-Product-Management-Tool-for-SaaS/src/components/MyTasksView.tsx))
- **AnalyticsView**: Matches the flat, hairline-divided full-canvas layout of `DashboardOverview`. Includes Date Range presets & Custom Range, MoM KPI delta arrows, Milestone Stage Lead Time, Weekly Created vs. Released chart, By Product Group, Active Task Aging, By Source, Active Tasks by ClickUp Status Heatmap, Campaign/Comms Analytics, Milestone POC Performance, AI Executive Summary / Ask Analytics, and lazy-loaded drilldown modal.
- **MyTasksView**: Ownership scope pills (`Assigned to Me`, `All <Role>`, `All Tasks`), triage pills (`Overdue`, `Due Soon`, `Blocked`), ClickUp status pills, and Hide Released toggle.

### 4. Modular Data Tables (`src/components/tables/*`)
- Interactive tables for each domain tab with inline editing, sorting, filtering, ClickUp sync buttons, and batch CSV importing.
- **Challenges Tracker (`ChallengesTable.tsx`)**:
  - Server-side paginated table with a compact **Scope** column (`Org`, `Cat`, `Prog`, `Cohort` pills with `+N` hover tooltips) and inline `View Description` button beneath the title.
  - Multi-select cascading dropdowns in Create/Edit modals (`Org` → `Category` → `Program` → `Cohort`).
  - Inline Solution Resolution input and linking to a Product Feature (`relatedTaskId`).
- **Feature Adoption Table (`AdoptionTable.tsx`)**:
  - Sticky merged "Feature & Product Group" column styled with borders and group colours, program boundary dividers, and dynamic adoption rates.
- **Stakeholder Meetings (`StakeholderMeetingsTable.tsx`)**:
  - Dynamic custom stakeholder tabs configured via `StakeholderTabConfig` and routed via `api/lib/stakeholderHelpers.ts`.

### 5. Admin Configuration & ClickUp Team ([ConfigSection.tsx](file:///Users/akashsharma/Documents/Internal-Product-Management-Tool-for-SaaS/src/components/ConfigSection.tsx))
- **POC Owners / Speakers & ClickUp Team Tab**:
  - `ClickUp Team` subtab displays only `My ClickUp Team` in a `grid-table` matching `POC Owners / Speakers`, with stage role toggle pills (`Specs`, `UI/UX`, `Review`, `Dev`, `Release`) saved to `clickupMemberRoles`.
  - **View All Members** button opens a right-side slide-over drawer to search, select, or clear members from all ClickUp workspace users.
- **Admin Integrations Access Lock**: Non-admin users (`currentUser.isAdmin === false`) see a lock 🔒 symbol on sensitive integration settings.

---

## 6. Feature Preview Drawer (ProductDetailView)

The feature preview workspace (`ProductDetailView` in [src/components/common/ProductDetailView.tsx](file:///Users/akashsharma/Documents/Internal-Product-Management-Tool-for-SaaS/src/components/common/ProductDetailView.tsx)) is the primary workspace view for inspecting and managing an individual task:

1. **Title & Inline Linking**: Title input with real-time DB duplicate/similar task suggestions and "Link Task" widget.
2. **Milestone Checkpoints Timeline & POC Suggestions**:
   - Steps: `Created` → `Specs` (`productDeadline` / `productDeadlinePoc`) → `UI/UX` (`uiux` / `uiuxPoc`) → `Review` (`review` / `reviewPoc`) → `Dev` (`deadline` / `deadlinePoc`) → `Release` (`finalRelease` / `finalReleasePoc`) → `Commited` (`committedDate`).
   - **ClickUp-Based POC Suggestions**: Each stage (`Specs`, `UI/UX`, `Review`, `Dev`, `Release`) suggests POCs based on current `clickupAssignee`s, past `clickupAssignee`s from `ChangeHistoryModel`, and Feature Owner (`poc` for Specs) matched against `clickupMemberRoles`—via a 1-click `✨ + Name` chip on empty stages and a `Suggested` group at the top of the `POC ▾` dropdown.
   - Quick date nudge pills (`+1d`, `+3d`, `+1w`) and working-hours calculation.
3. **Popup Calendar (`CustomDatePicker`)**:
   - `position: absolute; top: 110%; zIndex: 10005` with explicit parent stacking context management (`z-index: 50` / `100` when editing).
4. **Properties Grid Dashboard**:
   - Lifecycle & Integration (Product Group, Category, Status, ClickUp Link/Status/Assignee), Governance & Ownership (Assignees, Blockers, Tarun Sir Verified/Raised, Priority), and Release & Enablement (Demo, Support Docs, Notifications).
5. **Change History & Discussion**: Full field audit trail (including `clickupStatus` & `clickupAssignee` transitions) plus unified Local Discussion + ClickUp Comments tabs and debounced description auto-save.

---

## 7. API Routes & Serverless Actions

All backend operations route through [api/data.ts](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/api/data.ts).

### Endpoints:
- `GET /api/data?action=init`: Bootstrap payload includes `challenges` along with speakers, status, settings, etc.
- `GET /api/data?action=dashboard-counts`: Aggregates KPI statistics, status metrics, and POC workloads filtered by date range.
- `GET /api/data?action=dashboard-list`: Paginated fetch for dashboard modal drilldowns.
- `GET /api/data?action=calendar-events`: Aggregates events across 7 collections for master calendar view.
- `GET /api/data?action=single-task&id=<taskId>`: Retrieves a single item by ID.
- `GET /api/data?action=suggest-similar&query=<q>`: Performs regex search for similar task titles in DB.
- `GET /api/data?action=global-search&query=<q>`: Global command palette search across all entities.
- `GET /api/data?action=paginated-meetings-data`: Performs server-side pagination for meeting lists, issues, feature requests, and challenges (`type=challenges`). Supports query parameters: `search`, `limit`, `page`, `priority`, `statuses`, `departments`, `cohorts`, and `blockersOnly`.
- `GET /api/data?action=me-workspaces`: Lists the authenticated user's workspaces, pending invites, and owned count.
- `GET /api/data?action=notifications`: Returns the last 15 days of notifications (`limit 50`) and `unreadCount` for the active workspace + user.
- `POST /api/data?action=mark-notifications-read`: Marks a single notification (`id`) or all unread notifications (`all: true`) as read.
- `GET /api/data?action=analytics-data` / `POST /api/data?action=analytics-ai-summary`: Powers AnalyticsView metrics, MoM deltas, heatmaps, and AI summaries.
- `GET /api/data?action=my-tasks`: Powers `MyTasksView` with ownership scope (`mine` / `role` / `all`) and triage counts.
- `POST /api/data?action=clickup-sync`: Syncs ClickUp status, subtasks count, and assignee for a given ClickUp URL.
- `POST /api/data?action=clickup-bulk-sync`: Syncs all ClickUp-linked items across `products`, `projects`, `studentMeetings`, `dailyIssues`, and `plans`, recording `ChangeHistoryModel` logs and notifications.
- `POST /api/data?action=create&type=<entity>`: Creates a new document (including `comments`, which dispatches `comment_added` notifications).
- `PUT /api/data?action=update&type=<entity>`: Updates document fields, logs `ChangeHistory` for tracked fields (including `clickupStatus` & `clickupAssignee`), and dispatches notifications.
- `DELETE /api/data?action=delete&type=<entity>&id=<id>`: Soft-deletes a document by ID.
- `POST /api/data?action=login`: Validates user credentials or Google OAuth token and returns a signed `auth-token` + workspace list.

---

## 8. ClickUp Integration, Webhooks & Notifications

1. **API Key & Team Roles**: Admin configures ClickUp API key (`GlobalSettingsModel` key `clickupApiKey`) and selects `My ClickUp Team` + milestone roles (`clickupMemberRoles`) in **Configuration → POC Owners / Speakers → ClickUp Team**.
2. **Audit Logging Across All Update Paths**: `clickupStatus` and `clickupAssignee` transitions are logged to `ChangeHistoryModel` across all 3 paths—ClickUp Webhook ([api/webhook.ts](file:///Users/akashsharma/Documents/Internal-Product-Management-Tool-for-SaaS/api/webhook.ts)), ClickUp Bulk Sync (`clickup-bulk-sync`), and manual single-task updates (`api/data.ts`)—for `products`, `plans`, `projects`, `studentMeetings`, and `dailyIssues` (plus `contentItems` on manual updates).
3. **Sidebar Notification Bell (15-Day Retention)**:
   - Located in the left sidebar ([src/App.tsx](file:///Users/akashsharma/Documents/Internal-Product-Management-Tool-for-SaaS/src/App.tsx)) for both collapsed and expanded states, polling every 30s and on window focus via [DashboardContext.tsx](file:///Users/akashsharma/Documents/Internal-Product-Management-Tool-for-SaaS/src/context/DashboardContext.tsx).
   - Tracks `comment_added` (local Discussion & Coach LMS), `clickup_status_changed`, and `clickup_assignee_changed` across all ClickUp/comment-enabled tabs (including **Requested Features**).
   - **Workspace Owner Visibility**: Workspace owners (`WorkspaceModel.ownerUserId` and `role: 'owner'`) receive every workspace notification; non-owners receive notifications for tasks where they are Feature Owner, Milestone POC, ClickUp Assignee, or comment participant (excluding self-actions).
   - **15-Day Retention**: Enforced via MongoDB TTL index on `NotificationSchema` and a 15-day `createdAt` query filter.
4. **Bidirectional Coach LMS Sync**: See [docs/PORTAL_BIDIRECTIONAL_SYNC_CONTRACT.md](file:///Users/akashsharma/Documents/Internal-Product-Management-Tool-for-SaaS/docs/PORTAL_BIDIRECTIONAL_SYNC_CONTRACT.md).

---

## 9. Design System & Theme Tokens

All styling rules are defined in [src/index.css](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/src/index.css).

### Key CSS Variables:
- `--primary`: Main accent purple `#7c5cbf`
- `--primary-glow`: Subtle transparent accent glow `rgba(124, 92, 191, 0.15)`
- `--background`: Primary canvas background
- `--background-alt`: Card & panel background
- `--text-primary`, `--text-secondary`, `--text-muted`: Typography hierarchy tokens
- `--border`, `--border-light`: Border rules

### UI Component CSS Classes:
- `.premium-workspace`: Full screen workspace wrapper.
- `.premium-timeline-container`, `.premium-timeline-node`: Milestone timeline.
- `.properties-panel`, `.property-row-flat`: Metadata dashboard panels.
- `.badge`: Status and priority pill badges.
- `.status-dropdown-container`: Custom status selector button and popover menu.
- `.sticky-col`: Sticky table cell helper positioning elements to the left (`left: 0`, elevated `z-index: 2`, matching surface backgrounds).
- `.sticky-header-col`: Sticky table header cell positioning header column headers to the left (`left: 0`, `top: 0`, high `z-index: 12`).

### Premium UI/UX Design Principles

The application relies on a tailored custom design system to create a modern, high-end, and responsive workspace:

1. **Aesthetic Visual Design (Glassmorphism & Contrast)**:
   - Built on a dark, sophisticated backdrop utilizing CSS color variables.
   - Employs **glassmorphic panels** with translucent backgrounds (`var(--panel-bg)`), thin border separations (`var(--border-light)`), and subtle drop-shadows to establish depth.
   - Highlights actionable objects and milestones with glowing hover styles and gradients.

2. **PixelBlast Interactive Particle Background**:
   - Incorporates a dynamic, interactive canvas background (`PixelBlast.tsx`) powered by Three.js/OGL that renders particles reacting fluidly to mouse movement.

3. **High-Fidelity Audio Synthesis**:
   - Powered by a custom **Web Audio API Synthesizer** ([audio.ts](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/src/utils/audio.ts)) which generates real-time, non-blocking click and pop sound feedback for navigation interactions and panel toggles.

4. **Dynamic Timelines & Celebrations**:
   - The milestone progress bar uses SVG connectors to draw linear progress from Created to Specs -> UI/UX -> Dev -> Release.
   - Completing a critical delivery milestone triggers a celebration pop-up using `canvas-confetti` alongside audio success feedback.

---

## 10. Boat Bot Scratchpad & Sharable Calendar Configuration

### Boat Bot Scratchpad Assistant
- **Overview**: A fully free, self-contained sidebar scratchpad panel designed for quick notes, checklists, and context clipboards. Stored directly in MongoDB, eliminating AI API usage costs.
- **Features**:
  - **Dynamic Input**: An auto-expanding `<textarea>` input field that grows based on typed content, supporting standard Chat keyboard shortcuts (Enter to add note, Shift+Enter for new lines).
  - **Minimal Completed Notes Drawer**: A dedicated collapsible Completed Notes panel at the bottom of the active note cards. Designed with a clean top divider line and uppercase minimal action triggers (Delete all, Restore all).
  - **Paginated Lazy Loading**: Rather than retrieving all notes on startup, completed notes are lazily fetched in pages of 5 on demand when the Completed Notes section is expanded, optimizing query performance.

### Sharable Calendar Config & Filtering
- **Visibility Settings**: Located in the Admin Configuration tab under **Sharable Calendar**.
- **Worksheet Visibility Sources**: Allows selecting specific databases (e.g. Priority Requests, Student Projects, Daily Issues Log) to share.
- **Worksheet Date Milestones**: Configurable stage filters (Specs Date, UI/UX Date, Dev Date, Release Date).
- **Backend Event Filtering**: When accessed via a public read-only link (`public-calendar=true`), the `/api/data?action=calendar-events` endpoint automatically filters out both unselected worksheet sources and unselected milestone stages, providing robust context-level privacy control.

---

## 11. Developer Setup & High-Performance Local Architecture

### Running Locally

To run the application locally with full database connectivity and sub-second response times, start the backend server and frontend development server in two separate terminals:

```bash
# Terminal 1: Backend Server (Node.js HTTP Server on http://localhost:3000)
npm start
# (Alternatively: npm run dev:server to automatically rebuild server files)

# Terminal 2: Frontend Dev Server (Vite on http://localhost:5173)
npm run dev
```

> [!IMPORTANT]
> **Do not run `npx vercel dev` simultaneously!**
> The local Node server (`node server.js`) and `vercel dev` both bind to port 3000. Running both simultaneously causes an `EADDRINUSE: address already in use 0.0.0.0:3000` collision between IPv4 and IPv6 sockets, causing requests to stall or fail. Always use `npm start` for local development.

### High-Performance Local Architecture

The local server environment is tuned to match and exceed live cloud speeds (~630ms for full data initialization):
1. **IPv4 Loopback Proxy**: [vite.config.ts](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/vite.config.ts) routes `/api` directly to `http://127.0.0.1:3000` rather than `localhost`, bypassing dual-stack IPv6 DNS resolution latency.
2. **Mongoose Connection Pooling**: [api/lib/db.ts](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/api/lib/db.ts) configures `maxPoolSize: 50` and `minPoolSize: 10`, allowing the 25 independent collection queries in `action=init` to execute concurrently without queuing.
3. **Immediate GET Stream Bypassing**: [server/server.ts](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/server/server.ts) exits early for `GET` and `HEAD` requests before stream chunk consumption, eliminating socket keep-alive pauses.
4. **Environment Auto-Loading**: `npm start` automatically includes `--env-file-if-exists=.env --env-file-if-exists=.env.local` to inject `MONGODB_URI` without requiring manual shell export commands.

---

## 12. Dockerization, Amazon ECR & Automated Schedulers

### Container Build & Deployment
The repository includes a multi-stage [Dockerfile](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/Dockerfile) optimized for production deployments:
- **Base image**: `node:22-alpine` for minimal image footprint.
- **Stage 1 (`deps`)**: Installs clean production and development dependencies (`npm ci`).
- **Stage 2 (`build`)**: Compiles both Vite frontend (`npm run build`) and Node server TypeScript (`npm run build:server`).
- **Stage 3 (`runtime`)**: Minimal runtime container packaging only `/dist` and `/server-dist` with non-root user (`USER node`).

To build and push to Amazon ECR:
```bash
# Using the local helper script:
./scripts/build-and-push-ecr.sh

# Or via AWS CLI:
aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin 770014814665.dkr.ecr.ap-south-1.amazonaws.com
docker build -t 770014814665.dkr.ecr.ap-south-1.amazonaws.com/akash_ipmt:latest .
docker push 770014814665.dkr.ecr.ap-south-1.amazonaws.com/akash_ipmt:latest
```

The container listens on port `3000` and provides a healthcheck endpoint at `GET /healthz`.

### Background Automated Email Digest Scheduler
[server/server.ts](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/server/server.ts) runs a persistent background daemon (`runEmailDigestScheduler`) that executes every 60 seconds:
- Evaluates the current time and day in the `Asia/Kolkata` (IST) timezone.
- Inspects database settings for `digestFrequency` (everyday / weekly), `digestTime` (e.g. `09:00`), and `digestDayOfWeek` (e.g. `Monday`).
- When a schedule match occurs, it automatically dispatches the HTML Product Ship summary digest via SMTP to configured stakeholders.

---

## 13. Type Checking, Testing & Troubleshooting Guide

### Verification Commands:
```bash
# Client TypeScript + Vite production build
npm run build

# Build server & API TypeScript files (required after pulling backend changes)
npm run build:server

# Run automated unit tests
npm test

# ESLint code verification
npm run lint
```

### Common Issues & Troubleshooting:

| Issue | Cause | Solution |
| :--- | :--- | :--- |
| Local UI stuck on `Create Your Workspace (0 / 2 owned)` after `git pull` | Local `server-dist/` is stale and running an older `server.js` without `me-workspaces`. | Run `npm run build:server` and restart `npm run dev:server`. |
| `Error: listen EADDRINUSE: address already in use 0.0.0.0:3000` | A background server instance (or `vercel dev`) is already holding port 3000. | Stop the existing process on port `3000` (`lsof -ti :3000 \| xargs kill`) or close the other terminal. |
| `Database connection failed` on API calls | `MONGODB_URI` environment variable is missing or empty. | Ensure `.env` exists in the project root with a valid `MONGODB_URI`, and start the server using `npm start` or `npm run dev:server`. |
| ESLint multi-root parsing error | ESLint could not locate the root `tsconfig.json` across candidate worktrees. | Configured via `tsconfigRootDir: import.meta.dirname` in [eslint.config.js](file:///c:/Users/AKASH/Documents/Internal%20Product%20Tool/eslint.config.js). |
| Slow initial page load locally | Vite proxy attempting IPv6 lookup or Mongoose connection pool queuing. | Ensure `vite.config.ts` proxies to `127.0.0.1:3000` and `api/lib/db.ts` uses `maxPoolSize: 50`. |

---

## 14. Discussion Area & Multi-Blocker Resolution System
Tasks across Priority Requests, Daily Needs, Student Projects, and Content Pipeline support multiple structured blockers merged directly inside the **Discussion Area**:
- **Unified Discussion Panel**: No separate tabs for blockers. The top of the Discussion sidebar features an interactive Blockers container displaying active counts, resolve status checkboxes (`[ ] Resolved`), resolution timestamps, author tags, and quick-add inputs.
- **Status Badges & Row Highlighting**: Items with unresolved blockers display a warning badge in the property grid and apply `.row-blocked` (red indicator) to table rows.
- **Sync & Compatibility**: Active blockers automatically sync to the legacy `blocker` string (`b1; b2`) ensuring backward compatibility with tables, filters, exports, and calendar indicators.

