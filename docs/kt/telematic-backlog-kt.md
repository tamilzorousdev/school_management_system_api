# Telematic Backlog KT

Knowledge transfer for work packages 9249–9306 (30 Nov 2026): what was built for the 11 backlog tasks, where it lives, how to check each one, and what is still open.

## Status

| # | Task | Built in | Checked |
|---|---|---|---|
| 1 | Driver · Profile and duty clearance | Flutter | ✅ Phone |
| 2 | Driver · Edit profile | Flutter | ✅ Phone |
| 3 | Driver · My bus card | Flutter | ✅ Phone |
| 4 | Driver · Renewed licence or badge upload | API · Web · Flutter | ✅ Phone + API |
| 5 | Office · Principal approvals tab | API · Flutter | ✅ Phone (all 7 kinds via API) |
| 6 | Office · Emergency raise and approve | API · Flutter | ⚠️ Phone works, **Preview bug** |
| 7 | Teacher · Missed-punch request | API · Web · Flutter | ✅ Phone + API |
| 8 | Driver · Check-in and leave | Flutter (API existed) | ⏸ API ✅, phone not run |
| 9 | Driver · Payslips and announcements | Flutter | ⏸ Payslip list ✅, detail and announcements not opened |
| 10 | Parent · Live bus map | API · Flutter | ✅ Phone |
| 11 | Parent · Live boarding and delay card | Flutter | ⏸ API + socket ✅, phone view not seen |

Automated checks:
- API: 1322/1323 unit tests pass. The one failure, `inbox-scope.spec.ts`, also fails on the code from before this work.
- API: 104/104 live API scenarios pass.
- Flutter: `flutter analyze` is clean, and 24 model and contract tests pass.
- Web: lint, typecheck and build are clean.

## Setup for checking

1. **API:** run `npm run start:dev`. With `DB_MIGRATE_ON_START=true` and `SEED_ON_START=true` it applies the two migrations (`CrewDocumentExpiry`, `StaffMissedPunches`) and the four new notification templates.
2. **Web:** run `npm run dev`, then open http://localhost:5173.
3. **Apps against the local API.** `dev.env` points at the shared dev server, which doesn't have these changes, so build with an override. Run this in `apps/sms_driver_app`, `apps/sms_office_app` and `apps/sms_teacher_app`:
   ```
   flutter run --flavor dev --dart-define=FLAVOR=dev --dart-define=BASE_URL=http://localhost:3000
   ```
4. **Phone over USB:** turn on USB debugging, then run `adb reverse tcp:3000 tcp:3000`. Run it again after every reconnect, or every API call from the app fails.
5. **OTP:** the code is `123456`. Repeated sign-ins for the same number hit `OTP_RATE_LIMITED` for 15 minutes; that's by design.

### Accounts (local SMS data)

| Mobile | Who | App |
|---|---|---|
| 9876543210 | School Admin | Web |
| 9000000001 | Meenakshi Sundaram · Principal | Office |
| 9000000002 | Karthik Raman · AO | Office |
| 9000000004 | Priya Venkatesh · Teacher, HOD | Teacher |
| 9000000006 | Arun Prakash · Teacher (use him to create a leave) | Teacher |
| 9000000007 | Ganesan Pillai · Driver, bus TN 09 AB 1234, staff id 21 | Driver |
| 9000000008 | Revathi Kannan · Attendant on the same bus | Driver |
| 9000000211 | Kumar · Parent of Bharath Kumar, who rides Ganesan's bus both ways | Any app, parent side |

Ganesan and Revathi are not cleared for duty in the local data. To start a trip, the office uses **Allow for today** on both of them (Drivers and attendants), or calls `POST /admin/crew/{id}/allow-today`.

---

## 1 · Driver · Profile and duty clearance — ✅

The driver sees why they can't go on duty: one banner with a reason per paper, plus an expiry chip and the document status on each paper.

**Where**
- API (existing): `GET /mobile/driver/profile` returns `me.checks[]`, `me.duty_status`, `me.allowed_today` and `duty_message`.
- Flutter: `sms_driver/lib/me/duty_clearance_banner.dart`, `me/paper_card.dart`, `model/driver_models.dart`.

**How to check**
1. Open the Driver app as Ganesan → **Me**.
   - **Expect:** an amber "Waiting for the office to clear you for duty" banner with one line per paper.
2. Me → **My documents**.
   - **Expect:** four cards (licence, badge, medical, police), each with an expiry chip and a status.
3. Sign in as Revathi.
   - **Expect:** only medical and police.

**Known:**
- The Home tab says "The office has stopped your duty" while the API says `pending` (findings 1–2).
- The licence chip can say "OK" next to "Upload the document" (finding 4).

## 2 · Driver · Edit profile — ✅

**Where**
- API (existing): `PATCH /mobile/driver/profile` (email, address, emergency contact, language, photo).
- Flutter: `sms_driver/lib/me/driver_edit_profile.dart` and its controller. In the app: Me → Preferences → Edit profile.

**How to check**
1. Me → **Edit profile**.
   - **Expect:** the fields show the current values.
2. Enter a 9-digit emergency mobile → Save.
   - **Refused:** "Enter a valid 10-digit mobile number".
3. Make a valid change → Save.
   - **Expect:** the screen closes, and reopening it shows the new value.

**Known:** the language in Edit profile (the notification language) and the Language tile on the Me tab (the app's display language) are two settings with one name (finding 7).

## 3 · Driver · My bus card — ✅

**Where**
- API (existing): `vehicle` and `vehicle_documents` in `GET /mobile/driver/profile`.
- Flutter: the bus tile on the Me tab (seats added) and `sms_driver/lib/vehicle/driver_bus_screen.dart`.

**How to check**
1. Open the Me tab.
   - **Expect:** a bus tile reading "TN 09 AB 1234 · 40 seats", and a route tile.
2. Me → **My bus & papers**.
   - **Expect:** registration, seats, routes, co-crew and paper expiries.

## 4 · Driver · Renewed licence or badge upload — ✅

A driver or attendant uploads a renewed copy with its new expiry date, and it waits as pending. **The newest verified copy keeps counting for duty** until the office verifies the new one, which then sets the new expiry on the profile.

**Where**
- API routes: `GET`/`POST /mobile/driver/profile/documents` and `DELETE /mobile/driver/profile/documents/{id}`.
  - Code: `transport/mobile-driver-profile.controller.ts`, and `uploadRenewal` in `crew/crew.service.ts`.
- The rule: `crew/crew.logic.ts` (`latestDocuments`, `renewalOf`, `renewalRefusal`, `renewedExpiryField`).
  - New column `staff_documents.expiry_date` (migration `CrewDocumentExpiry`).
- Errors:
  - 400 `VALIDATION_FAILED`: the paper isn't needed for the role, the expiry isn't after today, or the file wasn't uploaded by this user.
  - 409 `RENEWAL_PENDING`: a copy of this paper is already waiting.
  - 409 `DOCUMENT_ALREADY_CHECKED`: deleting a copy the office has already checked.
- Web, under Drivers and attendants:
  - the "Uploads to verify" card and the `documents_pending` filter;
  - renewal badges and the **Verify renewal** button.
- Flutter: My documents → **Upload renewed copy** (`driver_documents_controller.dart`).
- Push: `CREW_DOCUMENT_UPLOADED` goes to the transport in-charge and the admin.

**How to check**
1. Licence → Upload renewed copy → Choose a file → pick the expiry (the picker starts at tomorrow) → OK.
   - **Expect:** the card shows "Waiting for the office to check".
2. Upload the same paper again.
   - **Refused:** "A copy of this document is already waiting…".
3. On the web, open Drivers and attendants.
   - **Expect:** "Uploads to verify" shows at least 1, and the filter shows Ganesan.
4. Verify the copy.
   - **Expect:** the profile's expiry changes to the uploaded date. The phone shows it after a pull-to-refresh.
5. Upload a badge, then reject it on the web with remarks.
   - **Expect:** the phone shows "Sent back by the office · Document rejected".

**Known:**
- The rejection reason isn't shown when there was no verified copy before (finding 8).
- The upload button stays visible while a copy is pending (finding 6).
- My documents needs a pull-to-refresh after a change (finding 9).
- Some texts still say "Give a copy to the transport office" (finding 5).

## 5 · Office · Principal approvals tab — ✅

The Principal can now sign in to the Office app and sees the whole school. The Approvals tab shows a count per kind of request, and each approve or reject runs through that module's own rules.

**Where**
- API:
  - `GET /mobile/principal/approvals` and `GET /mobile/principal/approvals/{kind}`;
  - `POST /mobile/principal/approvals/{kind}/{id}/approve` with `{note?}`;
  - `POST /mobile/principal/approvals/{kind}/{id}/reject` with `{reason}`.
  - Code: the `approvals/` module.
- Each kind needs its own permission:
  - `staff_leave`: leave.approve
  - `fee_request`: fees.approve
  - `expense`: accounts.approve
  - `gate_pass`: gate.approve
  - `inventory`: inventory.approve
  - `diary`: diary.moderate
  - `quiz`: exams.manage
- Access: `OFFICE_APP_ROLES = ['AO','PRINCIPAL']`, and the `mobile/office/*` routes are now open to PRINCIPAL.
- Flutter: `sms_office/lib/view/office/approvals/`, and the Approvals tab in `office_shell.dart`.

**How to check**
1. In the Teacher app, as Arun, apply for 1 day of leave.
2. Open the Office app as the Principal.
   - **Expect:** Home loads "Whole school", and the Approvals tab shows a badge of 1.
3. Approvals → Staff leave → Reject with the reason "no".
   - **Refused:** "The reason must be 3 to 255 characters".
4. Approve it.
   - **Expect:** "Nothing waiting", the badge clears, and Arun's leave is approved.
5. Open the Office app as the AO.
   - **Expect:** no Staff leave tile and no Quizzes tile.

**Known:**
- Dates show as `2026-12-08` instead of "8 Dec 2026" (finding 10).
- The reject dialog closes on a validation error, so the user has to type the reason again.

## 6 · Office · Emergency broadcast raise and approve — ⚠️ Preview bug

**Where**
- API, under `/mobile/principal/emergency-broadcasts` (code: `emergency/mobile-emergency.controller.ts`):
  - with the emergency.send permission: `GET templates`, `POST preview`, `POST` (raise);
  - list and read: `GET ?status=`, `GET {id}`;
  - with the emergency.approve permission: `POST {id}/approve` and `POST {id}/reject {note}`.
- Rule (existing): without emergency.approve, a whole-school or SMS broadcast waits as `pending_approval`.
- Flutter: `sms_office/lib/view/office/emergency/`. The entry is "Emergency broadcasts" at the top of the Approvals tab.

**How to check (safely)**
1. The AO raises a broadcast to **one student's parents**, with **SMS only** (SMS is logged, not sent).
   - **Expect:** the status is "Waiting approval".
2. The AO tries to approve it.
   - **Refused:** 403.
3. As the Principal: Emergency broadcasts → Waiting approval → open it → Approve.
   - **Expect:** the status becomes "Sending", with "Reviewed by" and delivery counts.
4. That student's parent signs in.
   - **Expect:** a full-screen alert. "I Have Seen This" increases Read and Acknowledged.
5. Open the Raise form → choose a ready message → Preview.
   - **Bug:** the reach is never shown.

**Known:**
- **Bug B3:** the Preview card in `office_emergency_raise_screen.dart` reads `c.preview` and `c.isPreviewing` outside an `Obx`, so it never redraws, even though the API returns the counts. Fix: wrap `_PreviewCard.build` in `Obx`.
- The form defaults to Whole school + Push + SMS (finding 12).
- The ready-message dropdown shows a double arrow (finding 11).
- Push goes through Kafka to real devices, so **don't send whole-school tests**.

## 7 · Teacher · Missed-punch request — ✅

**Where**
- API, staff side: `GET`/`POST /me/staff/missed-punches` and `POST /me/staff/missed-punches/{id}/cancel`.
- API, office side (attendance.manage): `GET /admin/staff-attendance/missed-punches`, plus `/insights`, `/{id}/approve` and `/{id}/reject`.
- Data: the new table `staff_missed_punches` allows one open request per person per day. Code: `staff-attendance/missed-punch.*`.
- Approving writes the times through `manualMark`, as Late or Present depending on the reporting time.
- Web: Attendance → **Missed punches** tab (`features/attendance/components/missed-punch-tab.tsx`).
- Flutter: Attendance → Me → "Missed a punch?" (`sms_staff_shared/…/me/missed_punch*.dart`).

**How to check**
1. Teacher app as Priya → Attendance → Me → Missed a punch? → **+** → Send request with everything empty.
   - **Refused:** three field errors.
2. Pick a past day, check-in 9:20 AM, a reason → Send.
   - **Expect:** the list shows it as Pending.
3. Ask again for the same day.
   - **Refused:** 409 `MISSED_PUNCH_PENDING`.
4. On the web: Attendance → Missed punches → Approve.
   - **Expect:** that day becomes Late 09:20 (manual), and the phone shows "Approved · By School Admin".

**Known:** the heading "My attendance" wraps mid-word on narrow phones (finding 13).

## 8 · Driver · Check-in and leave — ⏸ phone not run

No new API was needed: every crew member created in Drivers and attendants already has a staff record. The app uses `/mobile/driver/attendance/*` and `/me/staff/leaves*`, and now shows friendly English and Tamil messages for `NOT_STAFF` and `CREW_NOT_FOUND` (`sms_driver/lib/http/driver_errors.dart`).

**How to check**
1. Home → Check in. A driver who isn't cleared is refused with a message.
   - **Expect:** Duty attendance shows today.
2. Me → My leave → apply for one day, then cancel it.
   - **Expect:** "Leave request sent", then Cancelled.

## 9 · Driver · Payslips and announcements — ⏸ partly checked

These are new tiles on the Me tab. Payslips use slim driver screens over `/me/payslips`, because the staff payslip screens live in `sms_staff_shared`, which the driver app isn't allowed to import. Announcements reuse the shared `sms_core` screen.

**How to check**
1. Me → **Payslips**.
   - **Expect:** "September 2026 · ₹20,384 net pay". ✅ Checked.
2. Open the month.
   - **Expect:** earnings, deductions and the PDF. Not opened yet.
3. Me → **Announcements**.
   - **Expect:** the school's announcements list. Not opened yet.

## 10–11 · Parent · Live bus map, boarding and delay — ✅ map and live, ⏸ delay and boarding view

**Where**
- Socket `/live`:
  - the app sends `auth.token` in the handshake, then `trip.subscribe {trip_id}`;
  - the server sends `trip.position`, `trip.event` (including `trip.delayed` and `trip.handover`) and `passenger.boarded|alighted|undone`.
- New on the socket: the server emits `auth.expired` and disconnects when the token runs out, and the app can send `auth.refresh {token}`.
- REST fallback: `GET /api/v2/mobile/parent/children/{id}/bus`, polled every 15 s (30 s while the socket is connected).
- Flutter: `sms_core/lib/realtime/live_trip_socket.dart`, `sms_core/lib/utils/map_links.dart`, and `bus_controller.dart` and `bus_screen.dart` under `sms_parent/…/transport/`.
- Map: the buttons open Google Maps outside the app; there's no map package.

**How to check (one phone)**
1. Allow Ganesan and Revathi for today, then start the drop trip from the Driver app (or through the driver's API).
2. On the phone, as Kumar (9000000211) → Bharath → Bus.
   - **Expect:** "Bus is on the way", ● Live, 0/4 stops, and the stop list with "your stop". ✅ Checked.
3. Tap Open map, then Directions to stop.
   - **Expect:** Google Maps opens.
4. The driver reports a 15-minute delay.
   - **Expect:** a delay banner appears without a refresh. The server sent it; the screen wasn't seen.
5. The driver marks Bharath boarded, then another student.
   - **Expect:** only Bharath's boarding shows. Checked on the socket; the screen wasn't seen.
6. End the trip.
   - **Expect:** the Live badge goes away.

---

## Open issues to fix

| # | Issue | Where | Severity |
|---|---|---|---|
| B3 | Emergency Preview never shows the reach | `office_emergency_raise_screen.dart` | **Bug** |
| 1 | The driver's Home shows the office-worded `CREW_NOT_APPROVED` message | API crew `assertOnDuty` message / driver home | Medium |
| 2 | Home says "stopped your duty" while the status is pending | `driver_home` | Medium |
| 8 | The rejection reason isn't shown when there's no verified copy | `paper_card.dart` | Medium |
| 3 | "3 papers not given" counts papers that were given but have no date | driver papers summary | Low |
| 4 | An "OK" chip next to "Upload the document" | `paper_card.dart` | Low |
| 5 | "Give a copy to the transport office" is out of date | `dutyMessage` (API) and strings | Low |
| 6 | The upload button stays visible while a copy is pending | `driver_documents_screen.dart` | Low |
| 9 | My documents is stale until pull-to-refresh | driver documents controller | Low |
| 7, 10–13 | Two "Language" settings, ISO dates in approvals, a double arrow, risky emergency defaults, "My atten/dance" wrapping | Flutter | Low |
| — | Self-service upload routes (e.g. `/me/staff/documents`) accept files uploaded by other users; this is fixed only on the new driver route | callers of `files.assertAttachable` | Pre-existing |

## Test data left on the local SMS database

- Ganesan: a verified licence (expiry 1 Dec 2029) and a rejected badge.
- Arun: one approved staff leave.
- One sent QA emergency broadcast, to Surya's parents.
- Priya: one approved missed punch for 26 Nov.
- Ganesan and Revathi: today's duty allowance.
- Trip 8, ended.

Nothing is committed yet.
