# Visit expiry and verification-document fixes

Date: 10 December 2026. Scope: local code, synthetic fixtures and automated verification. No deployment, live calls, real patient changes or storage migration.

## Checklist

- [x] Trace scheduling and document request paths.
- [x] Establish the expired-visit root cause from source and regression coverage.
- [x] Identify document-preview lifecycle defects and reproduce missing-file behavior with synthetic storage.
- [x] Implement focused fixes without changing authorization or booking rules.
- [x] Add regression tests and run relevant checks.
- [x] Review the diff for unrelated changes.
- [x] Provide manual retest instructions and deployment limitations.
- [ ] Confirm the original document failure against the affected deployed account and file. Its actual HTTP response and storage state were not available in this run.
- [ ] Deploy both services and perform the live retests below. Deployment was explicitly excluded.

## Root causes and changes

### Expired visits

The availability API previously returned today's started slots with a `started` flag. Some frontend consumers filtered only by calendar date or `isBooked`, and the loaded flag did not advance with time. Thus a row could remain under Upcoming Visits even though booking validation correctly rejected it.

The backend now excludes started/booked slots for patient availability queries. Doctor/admin queries retain history. Responses include `startsAt`, an absolute timestamp calculated in the configured clinic timezone, plus `clinicTimeZone`. Creation responses include the same metadata.

The frontend uses a shared eligibility check and a timer scheduled at the next slot boundary. It refreshes on tab focus/visibility changes. Booking and rescheduling also check the selected slot at submission. Calendar inputs use clinic dates rather than the browser's local date where these flows are affected.

**Existing model:** each published availability row is a single appointment starting at `startTime`, not a range automatically divided into smaller appointments. Therefore an ongoing row has no remaining bookable start. Separate future rows remain bookable. No slot subdivision or booking rule was introduced.

### Verification documents

The existing helper already used the authenticated Axios client, so missing JWT attachment was not established as the cause. However, it opened a preview only after awaiting the network response, risking popup blocking, and did not detect a blocked preview. Downloads used a detached anchor. Admin errors discarded the actual response; missing filesystem files became generic server failures.

Changes:

- Reserve the preview window during the click, before fetching; detach its opener.
- Fetch through the existing authenticated client; support PDF, JPEG and PNG previews.
- Attach and remove the download anchor and retain the original filename and blob bytes.
- Release preview object URLs on close/page exit; release download URLs after a download grace period.
- Close blank previews on failure, report blocked popups and unsupported previews, and decode blob-shaped error responses.
- Show admin loading/disabled controls and useful error messages.
- Return a clear 404 when the stored file is missing, without deleting its metadata or changing access rules.

These fixes address demonstrated code paths. They do **not** prove which failure occurred on the user's deployed site. Local endpoint tests succeed when files exist and give the expected 404 when files are deliberately removed.

## Files changed

Java paths below are under `backend-springboot/src/main/java/com/arogya/rural/`.

| Files | Purpose |
|---|---|
| `dto/response/AvailabilityResponse.java`, `service/AvailabilityService.java` | Patient eligibility filtering and absolute clinic-time metadata |
| `service/VerificationDocumentService.java` | Missing upload becomes an actionable 404 |
| `frontend/src/utils/availability.js`, `frontend/src/state/useSlotClock.js` | Shared eligibility, clinic date and live expiry timer |
| `frontend/src/utils/formatters.js` | Next-slot selection uses eligibility |
| `frontend/src/pages/PatientDashboard.jsx`, `DoctorsPage.jsx`, `DoctorDetailsPage.jsx`, `VillageVisitsPage.jsx`, `DoctorDashboard.jsx` | Remove expired upcoming/bookable rows while preserving schedule history |
| `frontend/src/components/AppointmentForm.jsx`, `frontend/src/pages/AppointmentPage.jsx` | Expire booking/rescheduling choices and reject stale selections locally |
| `frontend/src/components/VillageScheduleCard.jsx` | Update displayed slot status and booking controls at expiry |
| `frontend/src/api/admin.js` | Authenticated preview/download lifecycle and error decoding |
| `frontend/src/pages/admin/AdminDetailPage.jsx`, `frontend/src/components/DoctorVerificationPanel.jsx` | Loading and useful document errors |
| Backend `AvailabilityStartedTest.java`, `AdminPortalTest.java` | Fixed-time listing/history and document bytes/access/missing-file regression coverage |
| `frontend/tests/availability-expiry.test.jsx`, `document-download.test.jsx` | Time boundary, timezone, timer cleanup, popup, filename, bytes and error coverage |

## Automated validation

- Backend: `AvailabilityStartedTest`, `AppointmentClinicTimeTest`, `AdminPortalTest` — 26 tests passed. Scheduling tests rerun after the final timezone metadata adjustment.
- Frontend component suite: `npm.cmd run test:ui` — 72 tests passed across 17 files.
- Frontend utility suite: `npm.cmd test` — 17 tests passed.
- Frontend production bundle: `npm.cmd run build` — passed.
- `git diff --check`: passed.

The component suite covers mocked browser APIs, not a real browser PDF renderer. Backend fixtures check transport bytes and headers using synthetic file signatures; they are not intended to be visually rendered certificates. No deployed browser session was tested.

## Exact manual retest

Use test accounts and valid synthetic PDF/JPEG/PNG files, never patient documents.

### Visits

1. Start the updated backend and frontend. Sign in as a verified test doctor.
2. Publish two distinct slots: one beginning a few minutes ahead and another later today. Use the clinic timezone shown by the API's `clinicTimeZone`.
3. Sign in as a test patient in another browser session. Check the dashboard, village visits, doctor details and appointment form. Both unbooked future slots should appear.
4. Leave the page open until the first slot's start time. It should disappear from bookable/upcoming lists; the second should remain. A preselected expired slot must not submit successfully.
5. Switch away before expiry and return afterward. The expired slot should disappear immediately on focus/visibility refresh.
6. Check yesterday's and fully elapsed today's visits: neither should appear in patient upcoming lists. Tomorrow's slot should appear.
7. Under the doctor's schedule history, confirm elapsed rows still exist. Existing appointment and medical history must remain unchanged.
8. Repeat with a browser timezone override such as America/Los_Angeles or Asia/Tokyo. Eligibility must change at the same absolute instant.
9. In an isolated test environment, attempt a direct booking request using the expired slot's date/start time. The backend must still reject it.

### Documents

1. As a test doctor allowed to edit verification, upload a valid synthetic PDF, JPEG and PNG through the existing verification panel.
2. As admin, open the doctor's review page. Click View for each document. A loading tab should open immediately and then display the file. Close it afterward.
3. Click Download for each file. Open the downloaded copy and compare its filename, size and bytes with the original. On Windows, `Get-FileHash -Algorithm SHA256` can compare local copies.
4. Block popups and click View. Expect an explicit instruction to allow popups or use Download. Download must remain usable.
5. Confirm the owning doctor can still view the file. An unrelated doctor, patient or logged-out request must not receive its contents.
6. In an isolated fixture environment, remove a synthetic stored file while retaining its metadata. View and Download should report that the stored document is unavailable and needs restoration/re-upload, with HTTP 404.
7. Expire a test session and repeat: expect sign-in/session-expired handling, not an empty downloaded document.

## Deployment and storage actions

Deploy the backend and frontend together so the frontend receives the new timestamps. No database schema migration is required by this patch.

The repository stores verification uploads in `VERIFICATION_UPLOAD_DIRECTORY` (default `uploads/doctor-verification`). The Render blueprint does not provision a persistent upload volume. Inspect the affected deployment's storage before concluding that a permissions or preview bug explains both failed actions.

If the original file is missing, restore it from a backup to its stored filename/path or use the authorized re-upload workflow. A verified doctor may need an administrator-managed process because the existing workflow restricts edits; this patch intentionally does not bypass that rule. Do not delete verification records merely to suppress an error.

For durable hosted uploads, plan persistent storage or private object storage with authenticated retrieval and backups. That infrastructure migration was not performed here, and these code changes cannot reconstruct already-lost files.
