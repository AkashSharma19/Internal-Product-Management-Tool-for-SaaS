# Milestone POC Auto-Assignment Design & Edge Cases

## Goal
Automatically populate per-milestone POCs (`productDeadlinePoc`, `uiuxPoc`, `reviewPoc`, `deadlinePoc`, `finalReleasePoc`) from ClickUp task data whenever a ClickUp link is synced or updated via webhook—using the **ClickUp Member Roles** (`specs`, `uiux`, `review`, `dev`, `release`) configured in **Configuration → ClickUp Integration**.

---

## 1. Planned Changes

### A. Shared Helper (`api/lib/milestonePocAutoAssign.ts`)
Create a single shared helper used by both `api/webhook.ts` and `api/data.ts` so webhook updates and manual syncs behave identically:

1. **Load `clickupMemberRoles`** from `GlobalSettingsModel` (`key: 'clickupMemberRoles'`), parsed as `Record<string, string[]>` (keyed by lowercase ClickUp username).
2. **Map ClickUp Status → Milestone Stage**:
   - `IN DESIGN` / `DESIGN` / `UI/UX` → `uiux` (`uiuxPoc`)
   - `UNDER REVIEW` / `REVIEW` / `INTERNAL REVIEW` → `review` (`reviewPoc`)
   - `DEVELOPMENT` / `IN PROGRESS` / `DEV` → `dev` (`deadlinePoc`)
   - `TESTING` / `TESTED` / `QA` / `READY FOR RELEASE` / `CLOSED` / `COMPLETED` / `DONE` → `release` (`finalReleasePoc`)
   - `OPEN` / `TO DO` / `BACKLOG` / `SPECS` → `specs` (`productDeadlinePoc`)
3. **Filter Assignees by Role**:
   - Given the ClickUp task's `assignees` (array of usernames) and the target stage (`roleKey`), filter `assignees` to those whose configured roles in `clickupMemberRoles` include `roleKey`.
   - Also check `task.creator.username` for `specs` (`productDeadlinePoc`) if `productDeadlinePoc` is empty and the creator has the `specs` role (or as fallback if no `specs` assignee is present).
4. **Compute Non-Destructive Updates**:
   - Only populate a `*Poc` field if it is currently empty (unless `overwrite` is explicitly requested), or merge new role-matched assignees without wiping manually-chosen POCs.

### B. ClickUp Webhook (`api/webhook.ts`)
- When `taskStatusUpdated` or `taskAssigneeUpdated` arrives (with `clickupStatus` and `clickupAssignee` fetched/present):
  - Run the auto-assign helper against each matched document (`ProductItemModel`, `StudentProjectModel`, `StudentMeetingModel`, `DailyIssueModel`).
  - Apply any newly inferred `*Poc` fields in `updatePayload` and log them in `ChangeHistoryModel` (`changedBy: 'ClickUp Auto-Assign'`).

### C. Manual Sync & Bulk Refresh (`api/data.ts`)
- **`clickup-sync`** (single task sync when adding/refreshing a ClickUp link):
  - Fetch the ClickUp task (`GET /api/v2/task/{taskId}`), extract `status`, `assignees`, and `creator`.
  - Run the auto-assign helper and include any newly populated `*Poc` fields in the response/DB update.
- **`clickup-refresh-all`** (bulk status refresh in Configuration):
  - Optionally run the same non-destructive backfill for linked tasks that have empty `*Poc` fields.

---

## 2. Edge Cases & How Each Will Be Handled

| # | Case | Handling |
|---|---|---|
| 1 | **Multiple developers or designers on the team** | Uses the **specific ClickUp task's current `assignees`**, filtered by `clickupMemberRoles` for that stage—so only the developer(s)/designer(s) actually assigned to *that* ticket are added. |
| 2 | **Multiple assignees on one ClickUp task at the same time** (e.g., PM + Designer + Dev all assigned) | Stage role filtering ensures `IN DESIGN` only picks assignees tagged `uiux`, `DEVELOPMENT` only picks `dev`, and `TESTING`/`CLOSED` only picks `release`. |
| 3 | **Multiple assignees share the same role on one task** (e.g., 2 devs assigned) | Both matching names are joined as `"Dev A, Dev B"`, which `ProductDetailView` and `AnalyticsView` already support as comma-separated multi-POCs. |
| 4 | **Task moves quickly or skips a stage** (e.g., goes straight from `OPEN` → `DEVELOPMENT` → `TESTING`) | Each stage transitions independently; if `Specs` POC is empty when any ClickUp sync runs, `task.creator` (or `specs`-tagged assignee) fills `productDeadlinePoc`. |
| 5 | **User manually set a custom POC in the app** | **Non-destructive by default**: if `uiuxPoc` / `deadlinePoc` / etc. is already non-empty, auto-assign will **not** overwrite the manual selection. |
| 6 | **Assignee has no roles configured yet** | If `clickupMemberRoles` is empty or the assignee has no matching role for that stage, we do **not** guess or assign the wrong role (prevents polluting `Dev` with a `Tester` or `PM`). |
| 7 | **Task has no ClickUp assignees when status changes** | No `*Poc` field is modified; existing values stay intact. |
| 8 | **Case / whitespace differences in ClickUp usernames** | All username comparisons normalize `.trim().toLowerCase()`, while storing the clean display name from ClickUp. |
| 9 | **Reopening / moving back** (e.g., `TESTING` → `DEVELOPMENT` for bug fixes) | If `deadlinePoc` already has the developer, it stays untouched; if a *new* `dev`-tagged assignee was added and `deadlinePoc` is empty, it fills cleanly. |
| 10 | **Same ClickUp link attached to multiple items** (e.g., Meeting item + Product Breakdown) | Webhook iterates all matched documents across `ProductItemModel`, `StudentProjectModel`, `StudentMeetingModel`, and `DailyIssueModel` and updates each one's empty stage POCs. |
| 11 | **ClickUp Subtasks (Optional Phase 2)** | If a task has subtasks named with stage keywords (`UI/UX`, `Review`, `Dev`, `QA`/`Testing`), subtask assignees can be matched even if the parent task has no assignee. |
