# School Management API guide

For the Flutter team and anyone calling the API. Swagger has every endpoint with examples. Flutter team: `http://<server>:3000/api/docs/mobile` (JSON at `/api/docs/mobile-json` for code generators). Web team: `http://<server>:3000/api/docs/admin`.

## One API, one database

The Admin web and the Flutter apps call the same API and read the same tables. There is no separate mobile database. A mobile endpoint is a role-specific view over the same records the admin web edits.

The Flutter repo builds three Android apps. Each one carries the Parent section plus its own, and a section the build does not carry is never shown in it:

| App (Android id)                 | Sections it opens (`mobile_apps`)               | Roles                                                         | Routes                                                       |
| -------------------------------- | ----------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------ |
| SMS (`com.sms.app`)              | `parent`, `staff`                               | Parent, Teacher, HOD, Gate in-charge, Warden, Assistant warden | `/mobile/parent/*`, `/mobile/teacher/*`                      |
| SMS Transport (`com.sms.driver`) | `parent`, `driver`, `transport`                 | Parent, Driver, Attendant, Transport in-charge                 | `/mobile/parent/*`, `/mobile/driver/*`, `/mobile/transport/*` |
| SMS Office (`com.sms.office`)    | `parent`, `office`                              | Parent, AO                                                    | `/mobile/parent/*`, `/mobile/office/*`                       |

All three also use the shared `/auth/*`, `/me/*` and `/files/*` routes. Each app has its own OneSignal app for pushes (see _Push notifications_).

## Base URL and versions

- Base: `http://<server>:3000/api/v1`
- `v1` is the current version. A `v2` route is added only for a breaking change, and `v1` keeps working next to it. Call `v1` unless a document tells you otherwise.
- Health without a version: `GET /api/health`

## Route families

| Prefix                                                      | Used by                                                        |
| ----------------------------------------------------------- | -------------------------------------------------------------- |
| `/auth`                                                     | Every app: OTP sign-in, refresh, sign-out                      |
| `/me`                                                       | Every app: profile, language, push device, notification centre |
| `/mobile/parent/*`, `/mobile/teacher/*`, `/mobile/driver/*` | Flutter role screens (added module by module)                  |
| `/admin/*`                                                  | Admin web                                                      |
| `/admin/fleet/*`                                            | Admin web: live bus status (read from the Telematics service)  |
| `/files`                                                    | Uploads and signed downloads                                   |

## Sign-in flow

Sign-in uses the central **Tamilzorous Auth Service** for the OTP (`AUTH_PROVIDER=central`). The app still calls only this API; nothing changes in the app:

- `POST /auth/otp/request`: we check the number is an active user here, then the Auth Service sends the SMS (valid **15 minutes**, resend after 30 seconds). A user the Auth Service does not know yet is registered there automatically on this first request (name, mobile, email; staff and parents without an email get `firstname.lastname.1234@school.tamilzorous.com`).
- `POST /auth/otp/resend`: the **Resend OTP** button. Same body and checks as `otp/request`, calls the Auth Service `resend-otp`. Use it once `resend_in` has passed; too early gives `429 OTP_RESEND_TOO_SOON`.
- **Auto-read OTP on Android:** send `"app_hash": "Xy12AbCd3Ef"` (the 11-character SMS Retriever hash of the app build) in `otp/request` and `otp/resend`. The Auth Service adds it to the SMS so the app fills the code itself. Leave it out on iOS and the web. A wrong format gives `400` on `app_hash`. The old name `app_signature` still works.
- `POST /auth/otp/verify`: the Auth Service checks the code; this API then issues the school session (`access_token`, `refresh_token`) with school and roles.
- `POST /auth/refresh` also renews the Auth Service sign-in (its refresh token is kept encrypted on our session). If the Auth Service says the sign-in has ended, the answer is `401 SESSION_REVOKED` and the user signs in again; if it cannot be reached, `503 AUTH_SERVICE_UNAVAILABLE` and the app can retry. `POST /auth/logout` signs out here and at the Auth Service. Apps keep using only this API's tokens.
- Deactivating a user here blocks OTP and ends every session at once.

### Which app can sign in

Send the app on both calls: `"app": "mobile"` in `/auth/otp/request` and `"client": { "app": "mobile", ... }` in `/auth/otp/verify` (the admin web sends `"admin"`). `client.app` is required.

| `app`              | Who can sign in                                                                           |
| ------------------ | ----------------------------------------------------------------------------------------- |
| `mobile` (Flutter) | Users with a Parent, Teacher, HOD, Gate in-charge, Warden, Assistant warden, Driver, Attendant, Transport in-charge or AO role |
| `admin` (web)      | Users with Super admin, Admin, Principal, AO or Transport in-charge                       |

An AO gets `mobile_apps: ["office"]` and opens the **Office** home in the app (see _AO office: wings_ below).

Anyone else gets `403 APP_NOT_ALLOWED` at the OTP request, so no SMS is sent.

### One app, switch roles inside it

A person cannot be both teaching staff (Teacher, HOD) and bus crew (Driver, Attendant): assigning both returns `400 VALIDATION_FAILED` on `role_codes`. Parent can be combined with either.

One person, one sign-in. A number that is both a parent and a teacher signs in once; the profile (`data.user` in the sign-in response, or `GET /me`) says which sections they can open:

```json
"mobile_apps": ["staff", "parent"],
"sections": [
  { "app": "staff",  "label": "Staff",  "mobile": true, "roles": [{ "code": "TEACHER", "name": "Teacher", "app": "staff" }] },
  { "app": "parent", "label": "Parent", "mobile": true, "roles": [{ "code": "PARENT",  "name": "Parent",  "app": "parent" }] }
]
```

`mobile_apps` holds any of `parent`, `staff`, `driver`, `office` and `transport`. An app build looks only at the sections it carries (see the table under _One API, one database_): a parent who is also a teacher sees both in SMS, and only Parent in SMS Office.

- One entry the build carries: open that home directly.
- Two or more: show a chooser once, remember it on the phone, and offer "Switch to Parent / Staff" in the profile menu.
- Switching needs no new OTP and no new token: the same `access_token` works for `/mobile/parent/*` and `/mobile/teacher/*`.

1. `POST /auth/otp/request` with `{ "mobile": "9876543210", "app": "mobile", "app_hash": "Xy12AbCd3Ef" }` (`app_hash` on Android only). Returns `expires_in` and `resend_in` (seconds) for the countdown; the Resend button calls `POST /auth/otp/resend` with the same body.
2. `POST /auth/otp/verify` with `{ "mobile": "...", "otp": "123456", "client": { "app": "parent", "platform": "android", "device_name": "Pixel 7", "app_version": "1.0.0", "fcm_token": "..." } }`.
3. Store `access_token` and `refresh_token` securely. Send `Authorization: Bearer <access_token>` on every call.
4. Read `user.apps`. If it has more than one value (for example `["staff", "parent"]`), show a role picker. Otherwise open that app directly.
5. When any call returns `401` with `error: "TOKEN_EXPIRED"`, call `POST /auth/refresh` with the refresh token, store **both** new tokens, and retry once. Any other 401 (`SESSION_REVOKED`, `SESSION_INVALID`, `ACCOUNT_INACTIVE`, `TOKEN_INVALID`) means: go to the login screen.
6. On sign-out call `POST /auth/logout`. It ends the session and stops push to the device.

In development the OTP is always `123456` and no SMS is sent. Demo users (all school 1):

| Mobile                   | Roles                                                                               |
| ------------------------ | ----------------------------------------------------------------------------------- |
| 9999999999               | Super admin (platform, every school)                                                |
| 9876543210               | School admin                                                                        |
| 9000000001               | Principal                                                                           |
| 9000000002               | Administrative officer                                                              |
| 9000000003               | Transport in-charge                                                                 |
| 9000000004               | Teacher, HOD                                                                        |
| 9000000005               | Parent (Tamil)                                                                      |
| 9000000006               | Teacher and Parent (role picker)                                                    |
| 9000000007               | Driver (Tamil)                                                                      |
| 9000000008               | Bus attendant (Tamil)                                                               |
| 9000000009               | Librarian                                                                           |
| 9000000010               | Accountant                                                                          |
| 9000000011               | Gate in-charge (Tamil)                                                              |
| 9000000013               | AO for Pre-primary and Primary (wing AO)                                            |
| 9000000014               | AO for Secondary and Higher Secondary (wing AO)                                     |
| 9000000019               | Hostel warden (Boys Hostel; Staff app Module 14)                                    |
| 9000000020               | Assistant warden (Girls Hostel; Staff app Module 14)                                |
| 9000000021 to 9000000024 | AOs: Primary + Secondary + Higher; Primary + Secondary; Higher only; Secondary only |
| 9000000401 to 9000000406 | Teachers: Tamil, English, Social Science, PE, Computer Science, Hindi               |

## Response format

Success:

```json
{ "status": 200, "message": "OK", "data": {} }
```

List (`data`):

```json
{ "items": [], "total": 42, "page": 1, "limit": 20, "total_pages": 3, "has_next": true }
```

List query parameters: `page` (from 1), `limit` (1 to 100, default 20), `search`, `sort`, `order` (`asc` or `desc`) plus the filters each list documents. Unknown parameters are rejected, so send only documented ones.

Error:

```json
{
  "status": 400,
  "error": "VALIDATION_FAILED",
  "message": "mobile must be a valid 10-digit Indian mobile number",
  "errors": [{ "field": "mobile", "message": "mobile must be a valid 10-digit Indian mobile number" }]
}
```

Show `message` to the user. Use `error` to decide what to do. Use `errors[].field` to highlight form fields.

## Error codes

| Code                                                                                                                                      | HTTP    | Meaning / what the app does                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VALIDATION_FAILED`                                                                                                                       | 400     | Highlight `errors[].field`                                                                                                                                                                                                |
| `MOBILE_NOT_REGISTERED`                                                                                                                   | 404     | Number is not in the school records                                                                                                                                                                                       |
| `ACCOUNT_INACTIVE`                                                                                                                        | 401/403 | Account switched off by the school; go to login                                                                                                                                                                           |
| `OTP_INVALID`                                                                                                                             | 401     | Wrong code; message says attempts left                                                                                                                                                                                    |
| `OTP_EXPIRED`                                                                                                                             | 401     | Ask for a new OTP                                                                                                                                                                                                         |
| `OTP_ATTEMPTS_EXCEEDED`                                                                                                                   | 429     | Ask for a new OTP                                                                                                                                                                                                         |
| `OTP_RESEND_TOO_SOON`, `OTP_RATE_LIMITED`                                                                                                 | 429     | Show message; keep the countdown                                                                                                                                                                                          |
| `SMS_FAILED`                                                                                                                              | 503     | Ask the user to try again                                                                                                                                                                                                 |
| `TOKEN_MISSING`, `TOKEN_INVALID`                                                                                                          | 401     | Go to login                                                                                                                                                                                                               |
| `TOKEN_EXPIRED`                                                                                                                           | 401     | Refresh and retry once                                                                                                                                                                                                    |
| `SESSION_REVOKED`, `SESSION_INVALID`                                                                                                      | 401     | Go to login                                                                                                                                                                                                               |
| `FORBIDDEN`                                                                                                                               | 403     | The role cannot do this                                                                                                                                                                                                   |
| `NOT_FOUND`                                                                                                                               | 404     | Record does not exist or is in another school                                                                                                                                                                             |
| `DUPLICATE`, `MOBILE_TAKEN`                                                                                                               | 409     | Value already used                                                                                                                                                                                                        |
| `INVALID_SORT`                                                                                                                            | 400     | `sort` value is not allowed for this list                                                                                                                                                                                 |
| `FILE_MISSING`, `FILE_TYPE_NOT_ALLOWED`, `IMAGE_INVALID`                                                                                  | 400     | Upload problem                                                                                                                                                                                                            |
| `PAYLOAD_TOO_LARGE`                                                                                                                       | 413     | File over the size limit                                                                                                                                                                                                  |
| `LINK_EXPIRED`                                                                                                                            | 403     | Fetch the file again to get a fresh link                                                                                                                                                                                  |
| `SCHOOL_REQUIRED`                                                                                                                         | 400     | Super admin only: send `X-School-Id`                                                                                                                                                                                      |
| `YEAR_READ_ONLY`                                                                                                                          | 403     | Admin web is viewing an earlier academic year; switch back to change anything                                                                                                                                             |
| `ACADEMIC_YEAR_NOT_FOUND`                                                                                                                 | 404     | `X-Academic-Year-Id` is not a year of this school                                                                                                                                                                         |
| `INVALID_ACADEMIC_YEAR`                                                                                                                   | 400     | `X-Academic-Year-Id` is not a number                                                                                                                                                                                      |
| `CHILD_NOT_FOUND`                                                                                                                         | 404     | Parent app: this child is not linked to the signed-in mobile                                                                                                                                                              |
| `NOT_YOUR_SECTION`                                                                                                                        | 403     | Staff app: the teacher does not teach this section                                                                                                                                                                        |
| `QR_INVALID`, `QR_REPLACED`                                                                                                               | 400/409 | Scanned card is not a school card, or it was replaced                                                                                                                                                                     |
| `FUTURE_DATE`, `OUTSIDE_YEAR`, `NOT_A_SCHOOL_DAY`, `HOLIDAY`                                                                              | 400     | Attendance date is not allowed; show the message                                                                                                                                                                          |
| `ATTENDANCE_INCOMPLETE`, `DUPLICATE_STUDENT`, `STUDENT_NOT_IN_SECTION`                                                                    | 400     | Send every student of the section exactly once                                                                                                                                                                            |
| `OUTSIDE_SCHOOL`                                                                                                                          | 400     | Check-in: the phone is outside the school radius; the message says how far                                                                                                                                                |
| `GEOFENCE_NOT_SET`                                                                                                                        | 400     | Check-in: the school has no location yet; ask the office                                                                                                                                                                  |
| `ALREADY_CHECKED_IN`                                                                                                                      | 409     | Already checked in today                                                                                                                                                                                                  |
| `NOT_CHECKED_IN`                                                                                                                          | 400     | Check-out before check-in                                                                                                                                                                                                 |
| `LEAVE_OVERLAP`                                                                                                                           | 409     | Another request already covers these days                                                                                                                                                                                 |
| `LEAVE_BALANCE_LOW`, `NO_WORKING_DAYS`                                                                                                    | 400     | Not enough balance, or the dates are all holidays and Sundays                                                                                                                                                             |
| `LEAVE_NOT_PENDING`                                                                                                                       | 409     | The request was already decided or cancelled                                                                                                                                                                              |
| `NOT_CLASS_TEACHER`, `NOT_APPROVER`, `OWN_LEAVE`                                                                                          | 403     | This person cannot decide this leave                                                                                                                                                                                      |
| `TEACHER_CLASH`, `ROOM_CLASH`                                                                                                             | 409     | Timetable: the teacher or room is busy in that period                                                                                                                                                                     |
| `TEACHER_OVER_LIMIT`                                                                                                                      | 409     | Teacher assignments or the timetable would give a teacher more periods a week than their `max_periods_per_week`. Changes that bring an old overload down are still allowed                                                |
| `CLASS_OVER_LIMIT`                                                                                                                        | 409     | Teacher assignments would give a class (section) more periods a week than `class_periods_per_week` in School setup (default 30). Changes that bring an old overload down are still allowed                                |
| `LIMIT_BELOW_LOAD`                                                                                                                        | 409     | Staff edit: the weekly limit cannot go below the periods a week the teacher already has                                                                                                                                   |
| `SIGNATURE_NOT_FOUND`                                                                                                                     | 400     | Signature upload: no ink found in the photo, or the signature pad is empty                                                                                                                                                |
| `NO_RECIPIENTS`                                                                                                                           | 400     | Nobody in the chosen audience (for surveys: nobody with the app)                                                                                                                                                          |
| `AUDIENCE_INVALID`                                                                                                                        | 400     | Emergency broadcast: a chosen class, section or student is not in this school                                                                                                                                             |
| `STILL_SENDING`                                                                                                                           | 409     | Emergency resend while the broadcast is still going out                                                                                                                                                                   |
| `NOT_GROUP_CREATOR`                                                                                                                       | 403     | Group chat delete: only the person who created the group can delete it in the apps                                                                                                                                        |
| `RATING_CLOSED`                                                                                                                           | 403     | Parent rating: the school has teacher ratings off, or today is outside the academic year                                                                                                                                  |
| `NOT_CHILD_TEACHER`                                                                                                                       | 400     | Parent rating: the teacher does not teach this child                                                                                                                                                                      |
| `ALREADY_RATED`                                                                                                                           | 409     | Parent rating: already rated this teacher in this window; the message says when the next window opens                                                                                                                     |
| `FEEDBACK_CLOSED`                                                                                                                         | 403     | Student feedback: the school has it off                                                                                                                                                                                   |
| `NO_TERM_NOW`                                                                                                                             | 400     | Student feedback: today is not inside any term                                                                                                                                                                            |
| `FEEDBACK_ALREADY_GIVEN`                                                                                                                  | 409     | Student feedback: this teacher already gave this student feedback this term                                                                                                                                               |
| `FEEDBACK_NOT_FOUND`                                                                                                                      | 404     | Student feedback: the teacher has not given this student feedback this term, so there is nothing to change                                                                                                                |
| `BELL_INVALID`, `PERIOD_IN_USE`                                                                                                           | 400/409 | Bell schedule overlaps, or removes a period the timetable uses                                                                                                                                                            |
| `TEACHER_NOT_ABSENT`, `SUBSTITUTE_BUSY`                                                                                                   | 409     | Substitutes: the period's teacher is in, or the chosen teacher is not free                                                                                                                                                |
| `RUN_FINALIZED`, `RUN_EMPTY`                                                                                                              | 409/400 | Payroll month is already final, or has no payslips                                                                                                                                                                        |
| `PAYSLIP_NOT_FOUND`                                                                                                                       | 404     | Not your payslip, or the month is not final yet                                                                                                                                                                           |
| `VEHICLE_EXISTS`, `DEVICE_IN_USE`                                                                                                         | 409     | Bus registration already added, or the tracker is on another bus                                                                                                                                                          |
| `ROUTE_EXISTS`, `ROUTE_IN_USE`, `STOP_IN_USE`                                                                                             | 409     | Route code taken, or students still use the route or stop                                                                                                                                                                 |
| `BUS_FULL`                                                                                                                                | 409     | More students than the bus has seats                                                                                                                                                                                      |
| `TELEMATICS_UNAVAILABLE`                                                                                                                  | 503     | Bus tracking service is down; try again in a minute                                                                                                                                                                       |
| `NOT_ON_THIS_ROUTE`, `NOT_ON_THIS_TRIP`                                                                                                   | 409     | Boarding: the student is not on this bus route, or does not ride this pickup/drop                                                                                                                                         |
| `NOT_BOARDED`, `TRIP_ENDED`, `STUDENT_NOT_ACTIVE`                                                                                         | 409     | Boarding: got off before boarding, the trip is over, or the student has left the school                                                                                                                                   |
| `UNDO_ALIGHTED_FIRST`                                                                                                                     | 409     | Boarding undo: remove the "got off" mark before the "boarded" mark                                                                                                                                                        |
| `BOARDING_NOT_FOUND`                                                                                                                      | 404     | Boarding undo: no such mark on this trip                                                                                                                                                                                  |
| `NOT_CLASS_TEACHER`                                                                                                                       | 403     | Class bus boarding: only the class teacher of that section                                                                                                                                                                |
| `ALERT_RESOLVED`, `ALERT_ALREADY_RESOLVED`                                                                                                | 409     | Alerts centre: the alert is already resolved                                                                                                                                                                              |
| `TICKET_CLOSED`                                                                                                                           | 409     | Fleet maintenance: the ticket is already done                                                                                                                                                                             |
| `TICKET_NOT_FOUND`, `FUEL_LOG_NOT_FOUND`, `TRACK_NOT_FOUND`                                                                               | 404     | Fleet maintenance and trip replay: no such ticket or fuel entry, or the trip never reached the tracker                                                                                                                    |
| `MEETING_NOT_FOUND`                                                                                                                       | 404     | Not your meeting, or it does not exist                                                                                                                                                                                    |
| `MEETING_CLASH`                                                                                                                           | 409     | The teacher or the parent already has a meeting at that time                                                                                                                                                              |
| `NO_PARENT_ACCOUNT`                                                                                                                       | 409     | Staff app: no parent of this student has the app yet                                                                                                                                                                      |
| `MEETING_NOT_OPEN`, `MEETING_ENDED`, `MEETING_CANCELLED`                                                                                  | 409     | Join: opens 10 minutes before the start; a meeting nobody joined closes 30 minutes after its end; completed or cancelled                                                                                                  |
| `MEETING_NOT_LIVE`, `MEETING_NOT_CANCELLABLE`                                                                                             | 409     | Extend or end needs a meeting in progress; cancel only before it starts                                                                                                                                                   |
| `VIDEO_NOT_CONFIGURED`                                                                                                                    | 503     | The server has no Agora keys yet                                                                                                                                                                                          |
| `NO_CURRENT_YEAR`                                                                                                                         | 400     | The school has no current academic year yet                                                                                                                                                                               |
| `SIGNATURE_INVALID`, `AGORA_WEBHOOK_OFF`                                                                                                  | 401/503 | Agora webhook: wrong signature, or AGORA_WEBHOOK_SECRET is not set                                                                                                                                                        |
| `DIARY_NOT_FOUND`, `DIARY_NOT_EDITABLE`, `DIARY_WRONG_STATUS`                                                                             | 404/409 | Diary post not found, already published, or not in the right state for this action                                                                                                                                        |
| `NO_STUDENTS`                                                                                                                             | 409     | Diary: the class or section has no students yet                                                                                                                                                                           |
| `ANNOUNCEMENT_NOT_FOUND`, `ANNOUNCEMENT_NOT_EDITABLE`, `ANNOUNCEMENT_NOT_PUBLISHED`, `ANNOUNCEMENT_AUDIENCE_LOCKED`                       | 404/409 | Announcement not found, archived, not published, or its audience cannot change after sending                                                                                                                              |
| `EVENT_NOT_FOUND`, `EVENT_RSVP_CLOSED`, `EVENT_CANCELLED`, `EVENT_NO_RSVP`, `EVENT_NOT_INVITED`, `EVENT_NOT_DRAFT`, `EVENT_NOT_PUBLISHED` | 404/409 | Event not found, replies closed, cancelled, no reply needed, child not invited, already published, or not open yet                                                                                                        |
| `THREAD_NOT_FOUND`, `MESSAGE_NOT_FOUND`                                                                                                   | 404     | Not your conversation or message                                                                                                                                                                                          |
| `NOTE_NOT_FOUND`                                                                                                                          | 404     | Meeting note is not yours (or was deleted)                                                                                                                                                                                |
| `MEETING_CHAT_CLOSED`, `MEETING_NOT_OVER`                                                                                                 | 409     | Meeting chat is read-only after the meeting; the recap is ready only after it ends                                                                                                                                        |
| `NOT_A_TEACHER`, `STAFF_NOT_FOUND`                                                                                                        | 400/404 | Teacher app preview: the staff member is not teaching staff, or not in this school                                                                                                                                        |
| `OWN_MESSAGE`, `ALREADY_FLAGGED`, `ALREADY_HIDDEN`, `NOT_HIDDEN`, `NOT_FLAGGED`                                                           | 400/409 | Chat reporting and hiding rules                                                                                                                                                                                           |
| `PAYMENT_EXCEEDS_BALANCE`, `DISCOUNT_TOO_HIGH`, `NO_PLAN_FOR_INSTALLMENT`                                                                 | 400     | Fees: the amount is more than the invoice balance, the discount goes below what is paid, or no plan has that installment                                                                                                  |
| `INVOICE_PAID`, `INVOICE_CANCELLED`, `INVOICE_HAS_PAYMENTS`                                                                               | 409     | Fees: nothing left to pay, the invoice is cancelled, or it has payments and cannot be cancelled                                                                                                                           |
| `FEE_HEAD_EXISTS`, `TRANSPORT_HEAD_EXISTS`, `FEE_HEAD_IN_USE`                                                                             | 409     | Fees: head code taken, a transport head already exists, or the head is on plans or invoices                                                                                                                               |
| `INVOICE_NOT_FOUND`, `RECEIPT_NOT_FOUND`, `FEE_HEAD_NOT_FOUND`, `PAYMENT_NOT_FOUND`                                                       | 404     | Fees: not found or in another school (or another child for parents)                                                                                                                                                       |
| `YEAR_OVERLAPS`, `YEAR_CLOSED`, `YEAR_ARCHIVED`, `INVALID_STATUS_TRANSITION`                                                              | 409     | Academic years: the dates overlap another year; a closed or archived year's dates or fee plans cannot change; an archived year takes no fee changes (restore it first); the year is not in a status that allows this step |
| `PAYMENT_ALREADY_REVERSED`, `IDEMPOTENCY_CONFLICT`, `BALANCE_MISMATCH`                                                                    | 409     | Fees: the payment was reversed before; the `Idempotency-Key` was used for another invoice or amount; the invoice shows less paid than the payment being reversed (run the balance check)                                  |
| `EXAM_NOT_FOUND`, `SECTION_NOT_IN_EXAM`, `SUBJECT_NOT_IN_EXAM`, `CLASS_NOT_IN_EXAM`                                                       | 404     | Exams: the exam, or this section or subject in it, does not exist                                                                                                                                                         |
| `NOT_YOUR_SUBJECT`                                                                                                                        | 403     | Staff app: the teacher neither teaches this subject in the section nor is its class teacher                                                                                                                               |
| `EXAM_PUBLISHED`                                                                                                                          | 409     | Results are out: teachers can no longer change marks and the exam cannot be deleted                                                                                                                                       |
| `EXAM_EXISTS`, `CLASS_HAS_MARKS`, `SUBJECT_HAS_MARKS`, `MARKS_ABOVE_MAX`                                                                  | 409     | Exam name taken this year, or the change would lose or invalidate marks already entered                                                                                                                                   |
| `CLASS_HAS_NO_SUBJECTS`, `NO_MARKS`                                                                                                       | 400     | Pick class subjects in School setup first, or enter marks before publishing                                                                                                                                               |
| `SURVEY_NOT_FOUND`                                                                                                                        | 404     | Survey or feedback form not found, or in another school                                                                                                                                                                   |
| `SURVEY_NOT_FOR_YOU`                                                                                                                      | 403     | The form was not sent to me (or not for this child)                                                                                                                                                                       |
| `SURVEY_NOT_OPEN`, `SURVEY_CLOSED`                                                                                                        | 409     | The form is not open yet, or is closed: answers are refused                                                                                                                                                               |
| `SURVEY_ALREADY_ANSWERED`                                                                                                                 | 409     | I answered already: show my answers read only                                                                                                                                                                             |
| `SURVEY_ANSWER_REQUIRED`, `SURVEY_ANSWER_INVALID`                                                                                         | 400     | Highlight `errors[].field` = `answers.<question_id>`                                                                                                                                                                      |
| `SURVEY_LOCKED`, `SURVEY_NOT_DRAFT`, `SURVEY_ANONYMOUS`                                                                                   | 409/403 | Admin web: questions cannot change after the first answer; only a draft can be sent or deleted; an anonymous form has no not-answered list                                                                                |

## Field conventions

- Field names are `snake_case`.
- IDs are integers.
- Dates are ISO 8601 with the India offset, for example `2026-11-02T09:15:00.000+05:30`.
- Mobile numbers are 10 digits. The API accepts `+91 98765 43210` and stores `9876543210`.
- `language` is `en` or `ta`. Notifications arrive in the user's language.
- Every response carries an `X-Request-Id` header. Include it when you report a bug.

## Push notifications

- Register the device after sign-in (or pass `client.fcm_token` in verify): `POST /me/devices` with `fcm_token`, `platform`, `app`, `onesignal_app_id`. Call it again whenever Firebase gives a new token.
- `onesignal_app_id` (optional, up to 64 characters) is the OneSignal app of the build that registered the device. SMS, SMS Transport and SMS Office each have their own OneSignal app, and a push sent through the wrong one is dropped, so the server sends every push through the app its device gave. A device without it uses the default `ONESIGNAL_APP_ID`. The server needs a REST key for every app id in `ONESIGNAL_APPS` (`app-id:rest-key` pairs, comma separated); a push to an app id with no key fails with `No REST API key configured for this OneSignal app`.
- Remove on sign-out: handled by `POST /auth/logout`. To remove a token alone: `DELETE /me/devices?fcm_token=...`.
- Push `data` always has `notification_id`, `category` and `template`, plus the values used in the message (for example `bus`, `stop`, `minutes`). Use `category` to open the right screen.
- The notification centre is `GET /me/notifications` (in-app copy of every message), `GET /me/notifications/unread-count`, `PATCH /me/notifications/{id}/read` and `POST /me/notifications/read-all`.

## Which school

Every school user belongs to one school, and the API reads it from the token. The super admin belongs to none: on `/admin/*` school pages they send `X-School-Id: <id>`, or the API answers `400 SCHOOL_REQUIRED`. The Flutter apps never send this header.

### School logo

`GET /me` returns `school: { id, name, code, logo_url }`. Show `logo_url` on the app header and splash; it is `null` when the school has no logo. The link is signed and expires after `FILE_URL_TTL_SECONDS` (1 hour), so take it from a fresh `/me` instead of caching it.

The admin web sets it in School setup → School profile: `POST /files` (purpose `school_logo`, PNG/JPG/WEBP), then `PATCH /admin/school { "logo_file_id": <id> }`, or `null` to remove it. A file that is not an image returns `400 VALIDATION_FAILED` on `logo_file_id`. ID cards, fee receipts, payslips and TCs print the same logo.

### Student ID card design

`GET /admin/school` returns `id_card_design` (`design1`, `design2`, `design3` or `custom`), plus `id_card_front_file_id`, `id_card_front_url`, `id_card_back_file_id`, `id_card_back_url` and `id_card_layout` for the school's uploaded design.

`custom` is the full ID card design made by the school's design team. The admin web uploads it in School setup → Student ID card: a PDF is turned into one PNG per page in the browser (page 1 front, page 2 back), and PNG or JPG files go as they are. Each image goes to `POST /files` with purpose `id_card_design`, then `PATCH /admin/school { "id_card_front_file_id": 51, "id_card_back_file_id": 52, "id_card_design": "custom" }`. Send `null` to remove a side. A file that is not an image of this school returns `400 VALIDATION_FAILED`, and choosing `custom` without a front side returns `400` on `id_card_front_file_id`.

`id_card_layout` says where each student's details go on the design: `{ "front": [...], "back": [...] }`, each item `{ key, x, y, w, h, font_size, color, bold, align }`. `key` is one of `photo`, `qr`, `student_name`, `admission_no`, `class_section`, `roll_no`, `dob`, `blood_group`, `guardian_name`, `guardian_mobile`, `address`, `academic_year`, at most once per side. `x`, `y`, `w`, `h` are fractions (0 to 1) of the card width and height, `font_size` is in points (long values shrink to fit the box), `color` is `#RRGGBB`. The admin web sets a starting layout on the first upload and the admin drags the boxes into place. An unknown key or a bad colour returns `400 VALIDATION_FAILED` on `id_card_layout`.

When `id_card_design` is `custom`, `GET /admin/students/{id}/id-card` and `GET /admin/id-cards` print the uploaded front and back at ID card size (54 × 85.6 mm, portrait or landscape from the image) with each student's photo, details and boarding QR in the layout positions. Transparent areas of the design print white. Pass `?design=custom` to print it before it is in use.

### Admin web roles

| Role                        | Sees in the admin web                                                                                                                                                                                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| School admin                | Everything in the school, except assigning substitutes                                                                                                                                                                                                         |
| Principal                   | Every module read-only, staff leave approval, announcements, school events                                                                                                                                                                                     |
| AO (Administrative officer) | Admissions, students, staff records, attendance, fee collection, exams (view), timetable (view), announcements, school events, bus status; **the only role that assigns substitutes**. No payroll, users and roles, staff bank details or school setup changes |
| Transport in-charge         | Buses, routes and stops, students (view)                                                                                                                                                                                                                       |

Substitutes: `POST /admin/substitutes`, `POST /admin/substitutes/auto` and `DELETE /admin/substitutes/{id}` need `substitutes.manage` (AO only; others get `403 FORBIDDEN` and can still view the board). A substitute is set for one date and one period, only for a teacher who is on approved leave or absent that day, and only from the teachers who are free in that period (`GET /admin/substitutes/free`); anyone else returns `409 SUBSTITUTE_BUSY`.

### Dashboard (admin web)

`GET /admin/dashboard` returns the home screen in one call for every admin-web role. Each section is present only when the caller has its permission and is `null` otherwise:

| Section      | Permission        | Fields                                                                                                                                                            |
| ------------ | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `students`   | `students.view`   | `total` (active), `joined_this_month`, `applications_waiting`, `approved_not_enrolled`                                                                            |
| `staff`      | `staff.view`      | `total`, `teachers`, `need_attention`                                                                                                                             |
| `attendance` | `attendance.view` | `students: { working_day, marked_sections, total_sections, present, absent, on_leave, percent }`, `staff: { total, checked_in, late, on_leave, absent, percent }` |
| `buses`      | `fleet.view`      | `telematics_available`, `total`, `with_tracker`, `live`, `moving`, `offline` (the last three are `null` when bus tracking is down; the call still returns 200)    |
| `alerts`     | `fleet.view`      | `open`, `sos_open`, `high_open`                                                                                                                                   |
| `fees`       | `fees.view`       | `academic_year`, `due_amount`, `overdue_amount`, `overdue_students`, `todays_collection` (`null` with no current academic year)                                   |
| `exams`      | `exams.view`      | `total`, `upcoming`, `in_progress`, `published` for the current year                                                                                              |

`date` is today in the school time zone. Percentages have one decimal and are `null` when there is nothing to count. Student `percent` is the attendance board's figure (half day counts half); staff `percent` is `checked_in / (total - on_leave)`.

### Combine class (instead of a proxy)

When no teacher should take the period, the AO can send the students to other sections of the same class that have a period running at that time with a teacher in:

1. `GET /admin/substitutes/combine-options?date=&slot_id=` returns `students: { total, boys, girls }` and `targets`: each running section with its subject, teacher (its own, or its proxy), `students` and `joining` (students already sent there). Empty `targets` means no other section is running, so assign a proxy.
2. `POST /admin/substitutes/combine` with `mode: "whole"` and `section_id`, or `mode: "split"` with `boys_section_id` and `girls_section_id` (students marked other go with the girls). The teachers of those sections get `CLASS_COMBINED` (English and Tamil).

The board then shows the period with `kind: "combine"` and `combined_into: [{ section, group, students, teacher }]`; a proxy has `kind: "proxy"` and `substitute`. Either one counts as covered. Setting a proxy replaces a combine and the other way round; `DELETE /admin/substitutes/{id}` removes either. Errors: `409 SECTION_NOT_AVAILABLE` (that section has no class with a teacher then), `400` on `girls_section_id` when boys and girls are sent to the same section. AO and super admin only.

## Parent app: my children

`GET /mobile/parent/children` (Parent role) lists every active child linked to the signed-in parent, across schools, with this year's class:

```json
[
  {
    "id": 12,
    "full_name": "Kavin Narayanan",
    "admission_no": "TZMS-2026-0012",
    "gender": "male",
    "dob": "2015-04-12",
    "photo_file_id": null,
    "class_name": "6",
    "section_name": "A",
    "roll_no": 12,
    "class_teacher": "Priya Venkatesh",
    "relation": "father",
    "school": { "id": 1, "name": "Tamilzorous Model School" }
  }
]
```

Brothers and sisters show up together because the school links them to the same parent mobile. An empty list means the school has not linked a child yet. Sign in as 9000000005 (Tamil) to try it.

Child screens (all read-only, `{id}` comes from the list above; a child that is not linked to the parent returns `404 CHILD_NOT_FOUND`):

| Call                                         | Screen                                                                                                |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `GET /mobile/parent/children/{id}`           | Child card: class, section, class teacher, photo, blood group, house and `counts` for the tile badges |
| `GET /mobile/parent/children/{id}/id-card`   | Digital ID card. Draw `qr_token` as a QR code; the bus attendant scans it                             |
| `GET /mobile/parent/children/{id}/documents` | Documents the school shares, with `status` pending, verified or rejected                              |
| `GET /mobile/parent/children/{id}/health`    | Health summary, BMI and the vaccination log (`overdue` flag)                                          |
| `GET /mobile/parent/children/{id}/behaviour` | Behaviour notes shared with parents (appreciation, concern, incident, disciplinary)                   |

If the school replaces a lost card, the old `qr_token` stops working. Fetch the ID card again instead of caching it for long.

### Attendance and leave (parent)

| Call                                                        | Screen                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/parent/children/{id}/attendance/today`         | Home badge: `{ "date": "2026-11-02", "status": "absent" }`; `status` is `null` until the class teacher marks                                                                                                                                                                                                                                                                                                                                                                                         |
| `GET /mobile/parent/children/{id}/attendance?month=2026-11` | Calendar: `days[]` with `date` and `status` (present, absent, late, half_day, leave, holiday), plus `summary.percent`                                                                                                                                                                                                                                                                                                                                                                                |
| `GET /mobile/parent/children/{id}/leaves`                   | Leave requests, newest first, with `status` pending, approved, rejected or cancelled                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `POST /mobile/parent/children/{id}/leaves`                  | `{ "from_date": "2026-11-10", "to_date": "2026-11-11", "reason": "Fever", "file_id": null }`. Up to 7 days back, 30 days long. **Half day:** add `"half_day": "morning"` or `"afternoon"` with the same from and to date; it counts 0.5 day, the child defaults to leave only in that session, and a morning and an afternoon half day on the same date are both allowed (`400` on `to_date` for two dates, `409 LEAVE_OVERLAP` against a full day). Every leave has `half_day` (null for full days) |
| `POST /mobile/parent/children/{id}/leaves/{leaveId}/cancel` | Cancel while it is still pending                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

| `GET /mobile/parent/children/{id}/achievements` | Achievements the school shares, newest first |
| `GET /mobile/parent/children/{id}/transport` | Bus card: route, `stop` (pickup, or the only stop) with `pickup_time` and `drop_time`, `drop_stop` (evening stop when it differs, else `null`), bus registration, driver and attendant with mobile, `monthly_fee` (the higher of the two stops) and `fee` (`monthly_fee`, `billed`, `paid`, `pending` this year, `next_due_date`, `status`: `paid`, `pending`, `overdue` or `not_billed`). `null` when the child does not use the bus |

When the class teacher marks the child absent for today's morning attendance, the parent gets a `STUDENT_ABSENT` push (once per day) and an in-app notification. The parent is told again when a leave request is approved or rejected (`LEAVE_STATUS`).

### Parent app preview (admin web)

The admin web shows the parent app for any student in a phone frame. It never signs in as the parent: these read-only calls (`students.view`) use the same services as the parent endpoints. Attendance, results and fees come from the existing admin calls (`/admin/attendance/students/{id}?month=`, `/admin/students/{id}/results`, `/admin/students/{id}/fees`).

| Call                                                                              | Same data as                                                                                                                                                                 |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/students/{id}/parent-view`                                            | `{ parent, child, today }`: `child` is the parent's child card, `today` the attendance badge. `parent` and `child` are `null` when no parent of the student has an app login |
| `GET /admin/students/{id}/parent-view/bus`                                        | `GET /mobile/parent/children/{id}/bus`                                                                                                                                       |
| `GET /admin/students/{id}/parent-view/achievements`                               | `GET /mobile/parent/children/{id}/achievements`                                                                                                                              |
| `GET /admin/students/{id}/parent-view/notifications?page=1&limit=10`              | The primary parent's `GET /me/notifications`                                                                                                                                 |
| `GET /admin/students/{id}/parent-view/diary?type=`                                | `GET /mobile/parent/children/{id}/diary` (also needs `diary.view`)                                                                                                           |
| `GET /admin/students/{id}/parent-view/meetings?scope=upcoming\|past\|all`         | The primary parent's `GET /mobile/parent/meetings?student_id={id}` (also needs `meetings.view`)                                                                              |
| `GET /admin/students/{id}/parent-view/chat`                                       | The primary parent's threads about this child (also needs `chat.audit`)                                                                                                      |
| `GET /admin/students/{id}/parent-view/chat/{threadId}/messages?before_id=&limit=` | Messages as the parent sees them. Each call writes a `viewed_thread` row to the chat access log under the admin                                                              |
| `GET /admin/students/{id}/parent-view/announcements?unread=`                      | The primary parent's `GET /me/announcements` (also needs `announcements.view`)                                                                                               |

Without a parent login, meetings, chat and announcements return an empty page and a thread returns `404 THREAD_NOT_FOUND`. Everything is the current academic year only.

### Teacher app preview (admin web)

The same idea for a teacher, by **staff id** (`staff.view`). Non-teaching staff return `400 NOT_A_TEACHER`, an unknown id `404 STAFF_NOT_FOUND`.

| Call                                                                 | Same data as                                                                                                                                                                                                                                                                                   |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/staff/{id}/teacher-view`                                 | `{ teacher, today, classes, counts }`: `today` is `GET /mobile/teacher/timetable/today`, `classes` is `GET /mobile/teacher/classes`, `counts` has `diary_pending`, `meetings_upcoming`, `chat_unread`, `announcements_unread`. `teacher.can_sign_in` is `false` when the login is switched off |
| `GET /admin/staff/{id}/teacher-view/diary?status=&type=&section_id=` | `GET /mobile/teacher/diary` (also needs `diary.view`)                                                                                                                                                                                                                                          |
| `GET /admin/staff/{id}/teacher-view/meetings?scope=`                 | `GET /mobile/teacher/meetings` (also needs `meetings.view`)                                                                                                                                                                                                                                    |
| `GET /admin/staff/{id}/teacher-view/chat?student_id=`                | `GET /mobile/teacher/chat/threads` (also needs `chat.audit`)                                                                                                                                                                                                                                   |
| `GET /admin/staff/{id}/teacher-view/chat/{threadId}/messages`        | Messages as the teacher sees them; logged as `viewed_thread`                                                                                                                                                                                                                                   |
| `GET /admin/staff/{id}/teacher-view/announcements?unread=`           | The teacher's `GET /me/announcements` (also needs `announcements.view`)                                                                                                                                                                                                                        |

## Staff app: teachers

Teacher, HOD and Principal roles. Everything is limited to the teacher's own sections this year; other sections return `403 NOT_YOUR_SECTION`.

| Call                                           | Screen                                                                                                     |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `GET /mobile/teacher/classes`                  | My classes: class-teacher sections first, then sections I teach, with my subjects and student count        |
| `GET /mobile/teacher/sections/{id}/students`   | Class roster in roll-number order                                                                          |
| `GET /mobile/teacher/students/{id}`            | Student detail (read-only)                                                                                 |
| `GET /mobile/teacher/students/{id}/behaviour`  | Behaviour notes                                                                                            |
| `POST /mobile/teacher/students/{id}/behaviour` | Add a note: `{ "category": "appreciation", "title": "Neat notebook all week", "visible_to_parent": true }` |

Sign in as 9000000004 (Priya, class teacher of 6-A) to try it.

### Attendance, check-in, leave and timetable (staff)

| Call                                                                           | Screen                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /mobile/teacher/check-in`                                                 | Today's card: `check_in_at`, `check_out_at`, `status` (present, late, not_checked_in), distance from school                                                                                                                                                                                                                                                                                                                                                                                      |
| `POST /mobile/teacher/check-in`                                                | `{ "lat": 13.0879, "lng": 80.2102, "accuracy_m": 12 }`. Refused with `OUTSIDE_SCHOOL` outside the school radius. Late is after the school reporting time plus 10 minutes                                                                                                                                                                                                                                                                                                                         |
| `POST /mobile/teacher/check-out`                                               | Same body                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `GET /mobile/teacher/my-attendance?month=2026-11`                              | My month                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `GET /mobile/teacher/sections/{id}/attendance?date=2026-11-02&session=morning` | Roster for the **morning (1st period)** or **afternoon (5th period)** session. `open` is true only today between `opens_at` and `closes_at`; students on approved leave default to `leave`; the afternoon starts from the morning marks                                                                                                                                                                                                                                                          |
| `PUT /mobile/teacher/sections/{id}/attendance`                                 | `{ "date": "2026-11-02", "session": "afternoon", "items": [{ "student_id": 12, "status": "absent", "remarks": null }] }`. Send every student once. `400 SESSION_NOT_OPEN` before the period, `400 SESSION_CLOSED` after it, `400 PERIOD_NOT_ALLOWED` for other periods. Absent alerts go once a day per student                                                                                                                                                                                  |
| `PATCH /mobile/teacher/sections/{id}/attendance`                               | **Mark only some students in one call**, each with its own status: `{ "date": "2026-11-10", "session": "morning", "items": [{ "student_id": 12, "status": "A" }, { "student_id": 14, "status": "L", "remarks": "Came 9:20" }] }`. Everyone else keeps the saved status (or the default). Status can be the word or the button letter: **P = present, A = absent, L = late** (L is never leave). Same period window and absent alerts as PUT. Admin twin: `PATCH /admin/attendance/sections/{id}` |
| `GET /mobile/teacher/timetable`                                                | My week: `periods` (bell schedule) and `slots` with `day_of_week` 1 Monday … 6 Saturday                                                                                                                                                                                                                                                                                                                                                                                                          |
| `GET /mobile/teacher/leave-balances`                                           | Per leave type: allowed, used, pending, balance                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `GET /mobile/teacher/leaves`                                                   | My requests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `POST /mobile/teacher/leaves`                                                  | `{ "leave_type_id": 1, "from_date": "2026-11-20", "to_date": "2026-11-21", "half_day": false, "reason": "Family function" }`. Goes to the HOD of my department, then the principal                                                                                                                                                                                                                                                                                                               |
| `POST /mobile/teacher/leaves/{id}/cancel`                                      | Cancel while waiting                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `GET /mobile/teacher/leave-approvals`                                          | HOD / principal: staff requests waiting for me                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `POST /mobile/teacher/leave-approvals/{id}/decision`                           | `{ "status": "approved", "note": null }`                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `GET /mobile/teacher/student-leaves?status=pending`                            | Class teacher: parent leave requests for my sections (paginated)                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `POST /mobile/teacher/student-leaves/{id}/decision`                            | `{ "status": "rejected", "note": "Please bring the medical note" }`                                                                                                                                                                                                                                                                                                                                                                                                                              |

| `GET /mobile/teacher/timetable/today` | Home: today's periods in bell order with `kind` (class, substitute, free, break), section, subject, room, `students`, `present` (after the morning attendance) and `is_now`. Tap a section to open its student list |
| `GET /mobile/teacher/students/{id}/history` | Student full history: profile and parents (with mobile numbers), attendance this year and this month, leave, remarks and discipline (`behaviour`), `achievements`, health, documents and ID card |
| `GET` / `POST /mobile/teacher/students/{id}/achievements` | List or add an achievement: `{ "title": "Inter-school football", "category": "sports", "level": "district", "result": "winner", "event_scope": "inter_school", "venue_type": "outdoor", "participation": "team", "team_name": "U-14 team", "prize_received": "Trophy", "school_reward": "Medal", "achieved_on": "2026-10-24" }`. Sports needs `venue_type`. Parents are told |
| `GET /mobile/teacher/sections/{id}/activity-ranking` | My section ranked by sports and activity points (default all non-academic; `?category=sports` for sports only) |
| `GET /mobile/teacher/banner` | Home alert banner & pending-work counts: `{ date, banners: [{ code, severity, title, message, count?, action: { screen, params? } }], pending: { attendance_unmarked, homework_to_grade, approvals, marks_pending } }`, most important first. Codes: `HOLIDAY_TODAY`, `UPCOMING_HOLIDAY`, `ON_LEAVE_TODAY`, `CHECK_IN_PENDING`, `ATTENDANCE_NOT_MARKED` (`params.section_id`), `PROXY_TODAY`, `COMBINED_CLASS_TODAY`, `LEAVE_REQUESTS_PENDING`, `STAFF_LEAVE_APPROVALS`, `HOMEWORK_TO_GRADE`, `MARKS_PENDING`, `UNREAD_ALERTS`. Empty list = nothing to show |
| `GET /mobile/teacher/sections/{id}/students?sort=&order=` | Roster sorted by `roll_no` (default), `name` or `rank` (latest published exam, or `exam_id`), `asc` or `desc`; each student has `rank`. Students without a roll number or rank come last |
| `GET /mobile/teacher/sections/{id}/benches?sort=&order=&groups=3` | Bench-wise view: the sorted roster split into `groups` (2–9, default 3) labelled First, Second … Last. 30 students give 10, 10, 10; 31 give 11, 10, 10 |
| `GET /mobile/teacher/payslips?year=&month=` | My final payslips, newest first, filtered by year and/or month (1–12) |
| `GET /mobile/teacher/payslips/periods` | Years and months that have a payslip (net per month, total per year) to fill the year and month filters |
| `GET /mobile/teacher/payslips/{id}` | Payslip preview: `earnings[]` and `deductions[]` lines, working, paid and LOP days, gross, net and `pdf_path`; another person’s payslip returns `404 PAYSLIP_NOT_FOUND` |
| `GET /mobile/teacher/payslips/{id}/pdf` | Payslip PDF download. The same four calls also exist under `/me/payslips` for every staff role |
| `GET /mobile/teacher/profile` | Me screen header: designation, department, subjects, `is_hod`, `class_teacher_of`, weekly load and a ready `headline` ("Mathematics · HOD · Class teacher 6 - A") |
| `GET /mobile/teacher/leaves/preview?leave_type_id=&from_date=&to_date=&half_day=` | Before applying: working days (Sundays and holidays left out), balance before and after, my periods on those days, morning-attendance sections, who decides first (`goes_to`) and a ready `message` |
| `GET /mobile/teacher/classes` | Now also `periods_per_week`, `academic_year`, and for class-teacher sections `class_teacher_summary` (present and absent today, attendance marked, fees overdue and due, parent leave requests) |
| `GET /mobile/teacher/sections/{id}/students` | Each student also has `today_status` (present, absent, late, half_day, leave, not_marked) |
| `GET /mobile/teacher/timetable/today` | Substitute periods have `covering_for` (the teacher who is away) |
| `GET /mobile/teacher/leave-approvals` | Each request also has `balance_remaining`, `affected_periods` and `affected_sections` |
| `GET /mobile/teacher/check-in` | Also `school_latitude` and `school_longitude`, so the app can show the distance before checking in |
| `GET /mobile/teacher/substitutions` | Classes I cover for absent teachers, today and the next 7 days: date, period and time, section, subject, room, who is away, note |

Staff leave status moves `pending_hod` → `pending_principal` → `approved` (or `rejected` at any step). With no HOD in the department it starts at `pending_principal`.

### Emergency broadcast

An urgent message from the school office to all parents, all staff, everyone, or the parents of chosen classes, sections or students (optionally with their teachers). School admin, Principal and AO can send it (`emergency.send`) and see the history (`emergency.view`). School admin and Principal also have `emergency.approve`.

**Approval.** A broadcast to the whole school (`everyone`, `parents`, `staff`) or with SMS, sent by someone without `emergency.approve` (for example the AO), waits with `status: pending_approval`; admins and the principal get `EMERGENCY_APPROVAL_NEEDED` (push). Approving sends it (or schedules it for its `send_at`); rejecting needs a note. The sender gets `EMERGENCY_REVIEWED`.

**Schedule and expiry.** `send_at` sends later (1 minute to 60 days ahead, `status: scheduled`). `expires_in { value, unit }` with `unit` = `seconds`, `minutes`, `hours`, `days`, `months` or `years` (5 seconds up to 5 years) takes it off every screen when the time is up, counted from when it goes out: pushes and SMS not sent yet are dropped, the push carries a time-to-live so phones that were offline do not get it late, the in-app notification leaves the bell list (`status: expired`), and apps get the socket event `emergency.ended { broadcast_id, reason, ended_at }`. Messages already in a phone's notification tray stay there. `POST /{id}/end` does the same at once (End now). A follow-up with `category: all_clear` ends the broadcast it follows up.

Every broadcast has `state`: `pending_approval`, `scheduled`, `active` (on screen), `expired`, `ended`, `rejected` or `cancelled`, plus `send_at`, `expiry { value, unit, label }`, `expires_at`, `ended_at`, `end_reason` (`expired`, `ended`, `all_clear`), `ended_by`, `reviewed_by`, `reviewed_at`, `review_note`.

**How it is delivered.** On send, the API saves one row per person first (a parent with several children gets one message that lists them), then delivers in the background: an in-app notification at once (category `alert`), a live socket event `emergency.alert { broadcast_id, title, message, category, severity, sent_at }` to everyone with the app open, push to app users and SMS to every mobile number, including parents without the app. Push and SMS each get up to 3 tries (10 s, 30 s, 90 s apart); after a restart the API carries on with whatever was not sent. Tamil readers get the Tamil title and message when given. Push follows `PUSH_AUTO`: while it is `false` the push is marked not sent and the in-app, socket and SMS still go out. SMS goes through Kafka with template `school_emergency_broadcast` (`_ta` for Tamil), variables `school`, `title`, `message`, `name`.

**Admin web (`/admin/emergency-broadcasts`).**

| Call                                                                                                                                                                                | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /templates?all=`                                                                                                                                                               | The school's ready messages in English and Tamil (`id`, `is_active`, `sort_order`, …). A school starts with rain holiday, early closure, security, transport delay, health and all clear; `all=true` also lists switched-off ones                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `POST /templates`, `PATCH /templates/{id}`, `DELETE /templates/{id}`                                                                                                                | Add, change (`is_active: false` hides it), remove a ready message. 404 `TEMPLATE_NOT_FOUND`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `POST /preview` `{ audience, class_ids?, section_ids?, student_ids?, include_teachers?, staff_groups? }`                                                                            | People it will reach: `recipients`, `parents`, `staff`, `with_app`, `with_mobile`, `sms_only`, `unreachable`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `POST` `{ audience, …, title, message, title_ta?, message_ta?, category, severity?, channels?: ["push","sms"], client_id?, follow_up_of?, expires_in?: { value, unit }, send_at? }` | Sends now, later or for approval (201). `audience` = `everyone`, `parents`, `staff`, `classes`, `sections`, `students`. With `staff`, `staff_groups` picks some of `teachers` (teaching staff), `drivers` (drivers and attendants) and `office` (other non-teaching staff); leave it out for all staff. The broadcast returns `staff_groups` (empty = all) and an `audience_label` like `Staff: drivers & attendants`. `category` = `weather`, `school_closed`, `security`, `health`, `transport`, `all_clear`, `other`. `severity` = `info`, `warning`, `critical` (default). `client_id` stops a double click sending twice. `follow_up_of` links an all clear to the original |
| `GET`                                                                                                                                                                               | History, paged: `search`, `category`, `status`, `state` (`active`, `expired`, `ended`, `scheduled`, `pending_approval`, `rejected`, `cancelled`), `from`, `to`, `sort=sent_at                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | title`                                                                                                                                                                                                                      |
| `GET /{id}`                                                                                                                                                                         | One broadcast with `audience_label` and `counts`: `total`, `parents`, `staff`, `in_app`, `push` and `sms` (`pending`, `sending`, `sent`, `failed`, `skipped`), `reached`, `read`, `acknowledged` and the two percentages. Poll while `status` is `sending`                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `GET /{id}/recipients`                                                                                                                                                              | Paged people with `push_status`, `sms_status` and the reason when not sent, `read_at`, `acknowledged_at`, and their children. `filter` = `all`, `failed`, `not_read`, `not_acknowledged`, `sms_only`, `unreachable`; `search` = name, mobile or child                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `POST /{id}/resend` `{ target: "failed"                                                                                                                                             | "not_acknowledged", channels?: ["sms"] }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Sends again to those it failed for, or to everyone who has not acknowledged; `channels` limits it, for example SMS only to people who have not seen it. 409 `STILL_SENDING`, `NOT_SENT_YET`, `NOT_ACTIVE` once it has ended |
| `POST /{id}/approve` `{ note? }`, `POST /{id}/reject` `{ note }`                                                                                                                    | `emergency.approve` only. 409 `NOT_PENDING_APPROVAL`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `POST /{id}/cancel`                                                                                                                                                                 | Cancel a scheduled or waiting broadcast. 409 `NOT_CANCELLABLE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `POST /{id}/end`                                                                                                                                                                    | End now. 409 `NOT_ACTIVE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `DELETE /{id}`                                                                                                                                                                      | `emergency.approve`: remove an expired, ended, cancelled or rejected broadcast from the history and the counts (kept in the database). 409 `STILL_ACTIVE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `GET /insights`                                                                                                                                                                     | This month: broadcasts, people, reached % and acknowledged %, broadcasts still sending, and the last broadcast                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

**Parent and Staff apps (`/me/emergency-broadcasts`).**

| Call                                                       | What it does                                                                                                                                                                                                                                               |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /me/emergency-broadcasts?pending=true&include_ended=` | My emergency messages still on screen, newest first, in my language; `pending=true` only the ones I have not acknowledged; `include_ended=true` adds expired and ended ones (history). Call it on app open and show any pending one as a full-screen alert |
| `GET /me/emergency-broadcasts/{id}`                        | One message; opening it marks it read (and its in-app notification)                                                                                                                                                                                        |
| `POST /me/emergency-broadcasts/{id}/acknowledge`           | The "I have seen this" button; safe to press twice                                                                                                                                                                                                         |

Each item has `title`, `message`, `category`, `severity`, `school`, `students` (my children it is about, for parents), `sent_at`, `read_at`, `acknowledged_at`, `follow_up_of`, `is_active`, `expires_at`, `ended_at` and `end_reason`. Hide the red strip and close the full-screen alert when `is_active` is false, at `expires_at`, or on the `emergency.ended` socket event. The push has `category: "alert"` and `broadcast_id`; the in-app notification `data` also has `expires_at` when one is set.

### Digital signature (sign on screen or photo)

Teachers, parents and the school have two ways to sign. Both are saved as a clean transparent PNG (`mime_type: image/png`, up to 900 px wide, cropped tight to the ink), so report cards, receipts and payslips look the same either way.

1. **Sign here (signature pad in the app).** The app shows a white pad; the person signs with a finger or stylus. Export the pad as a PNG (transparent or white background, dark ink) and upload it with `POST /files` (multipart `file`, `purpose: "signature_pad"`). The API keeps the strokes, removes the background and crops it. An empty pad gives `400 SIGNATURE_NOT_FOUND` ("The signature pad is empty").
2. **Upload photo (signed on paper).** Sign with a dark pen on white paper and take a photo; upload with `purpose: "signature"` (`teacher_signature`, `parent_signature` and `school_signature` work too). The API fixes the rotation and removes shadows, the paper and ruled lines, keeping only the ink in the pen's colour. A photo without ink gives `400 SIGNATURE_NOT_FOUND`.

Then save the file id with `PUT /mobile/teacher/signature` or `PUT /mobile/parent/signature` `{ "signature_file_id": 42 }` (school: `PATCH /admin/school` `{ signature_file_id }`). Other upload purposes keep their format. `GET` on the same paths returns the current signature and its `history` (newest first).

**Teacher and parent signatures are separate.** One person who is both a teacher and a parent has two signatures. Saving one never changes the other, with one exception: the first time they save a teacher signature while the Parent app one is empty, it is copied there. The save answers `{ signature_file_id, signature_url, parent_signature_copied, message }`; show `message` when it is not null:

| Saved from | When                       | `message`                                                                        |
| ---------- | -------------------------- | -------------------------------------------------------------------------------- |
| Staff app  | first time, copied         | This signature is also set for your Parent app. You can change it there anytime. |
| Staff app  | Parent app already has one | Your Parent app signature stays the same. Change it in the Parent app.           |
| Parent app | the parent is also staff   | Your Staff app signature stays the same. Change it in the Staff app.             |

**On report cards.** A box shows a signature only after that person signs the card (`teacher_signed`, `parent_signed`). When someone changes their signature, cards they already signed **this academic year** switch to the new one and get `teacher_signature_updated_at` / `parent_signature_updated_at`; the PDF prints "Signed 12 Nov 2026 · updated 16 Nov 2026" under the box. Earlier years never change. Removing a signature leaves signed cards as they are, and signing again needs a signature (`400 NO_SIGNATURE_UPLOADED`).

**Admin web.** `GET`/`PUT /admin/staff/{id}/signature` (`staff.view` / `staff.manage`) and `GET`/`PUT /admin/guardians/{id}/signature` (`students.view` / `students.manage`) show and set or remove the signature for that person. Every add, change and removal is kept in `history` with `action` (`added`, `changed`, `removed`), the old and new image, `changed_by`, `by_admin` and `at`. When the office changes it, the owner gets an in-app note (`SIGNATURE_SET_BY_SCHOOL`). When a parent changes or removes their own signature, their children's class teachers and the school admin and principal get an in-app note (`PARENT_SIGNATURE_CHANGED`). Neither sends push or SMS.

**Use an earlier signature again.** Each `history` row has `can_use_again` (its image is not the current signature). `POST /mobile/teacher/signature/history/{changeId}/use` or `POST /mobile/parent/signature/history/{changeId}/use` (admin: `POST /admin/staff/{id}/signature/history/{changeId}/use` and `POST /admin/guardians/{id}/signature/history/{changeId}/use`) makes that image current again with no new drawing or photo. It answers like the save (`message` included), is recorded as `changed` with the note "Used an earlier signature again", and report cards signed this year switch to it. A row of another person gives `404 SIGNATURE_CHANGE_NOT_FOUND`; the current one gives `400 SIGNATURE_ALREADY_IN_USE`.

### Teacher feedback

**Settings (admin web).** `GET`/`PUT /admin/feedback/settings` `{ teacher_rating_enabled, teacher_rating_months: 1|2|3|6|12, teacher_rating_period: months|term|year, teacher_rating_min_responses: 1-50, student_feedback_enabled }` (permission `feedback.manage` to save, `feedback.view` to read). With `teacher_rating_period` `months` (default) windows start on the first day of the academic year and last `teacher_rating_months`; `term` makes the window the current term (rating closes outside a term); `year` makes it the whole year. A teacher's `GET /mobile/teacher/ratings` returns `min_responses` and hides `average_stars` and `good_percent` (null) until that many ratings; `cycle` is today's window and `term` is today's term (id 0 = the whole year when the school has no terms).

**Parent rates a teacher (Parent app).** `GET /mobile/parent/children/{id}/teacher-ratings` lists the child's class teacher and subject teachers with `rated` and `my_rating` for this window, plus `enabled`, `months` and `cycle` (hide the Rate button when `enabled` is false or `rated` is true). `POST` the same path `{ teacher_user_id, stars: 1-5, behaviour: "good"|"bad", remark? }` saves it and tells the school admin at once (`TEACHER_RATED`). One rating per parent, child and teacher per window.

**Teacher sees own ratings (Staff app).** `GET /mobile/teacher/ratings` returns `summary` (this year), `this_cycle`, `cycle` and `remarks` (stars, label, behaviour, remark and the window only). It never names the parent or child and never gives the exact time.

**Teacher gives student feedback (Staff app).** `GET /mobile/teacher/feedback/sections/{sectionId}` lists the section's students with the feedback I gave this term (`enabled`, `term`, `total`, `given`). `POST /mobile/teacher/feedback/students/{studentId}` `{ studies: 1-5, behaviour: 1-5, sports?: 1-5, remark? }`: once per student per term; the parents get `STUDENT_FEEDBACK`. `PUT /mobile/teacher/feedback/students/{studentId}` with the same body replaces what I gave this term (sports and remark left out are cleared), only while the term runs and the school has feedback open; it sets `edited_at`, and the parents get `STUDENT_FEEDBACK_UPDATED`. `404 FEEDBACK_NOT_FOUND` when nothing was given this term. Stars come back with labels: 5 Excellent, 4 Very good, 3 Good, 2 Average, 1 Needs improvement. Every feedback row has `created_at` and `edited_at` (null until changed).

**Parent sees feedback (Parent app).** `GET /mobile/parent/children/{id}/feedback`: every teacher's feedback on the child this year, newest first.

**Admin web.** `GET /admin/feedback/ratings` (paged; parent and child shown; `teacher_user_id`, `behaviour`, `max_stars`, `search`, `sort=created_at|stars`), `DELETE /admin/feedback/ratings/{id}` (the parent can rate again), `GET /admin/feedback/ranking` (average stars, then % good, then number of ratings; unrated teachers last with `rank: null`), `GET /admin/feedback/student-feedback` (paged; `section_id`, `teacher_user_id`, `term_id`), `DELETE /admin/feedback/student-feedback/{id}`, and `GET /admin/feedback/teacher-report?exam_id=&teacher_user_id=`: each teacher with every class and subject they take (from teacher assignments), `students`, `papers` (one student in one subject of one exam), `pass_percent`, `fail_percent`, `average_percent`, an `overall` line, their parent `rating` summary and the latest 5 remarks.

### Promotion (admin web)

`GET /admin/promotions/preview?class_id=&section_id=` lists the students of a class or section with each one's `result_percent` and `passed` from this year's published exams, and the selection's `pass_percent` and `average_percent`. `class_results` gives every class (grade) this year with `assessed`, `pass_percent` and `average_percent`, lowest grade first; `section_results` gives the same for each section of the chosen class. The web ticks every student by default; `POST /admin/promotions` takes the unticked ones in `detained_ids` (they repeat the class) and skips students already in next year.

### Two attendance sessions a day

Student attendance is taken in the **1st period (`session: "morning"`)** and the **5th period (`session: "afternoon"`)**; they are stored as periods 1 and 5. The old `period` field still works (0 or 1 = morning, 5 = afternoon); any other period gives `400 PERIOD_NOT_ALLOWED`.

**Session-wise or period-wise.** The school picks it in School profile (`attendance_mode` on `PATCH /admin/school`):

| `attendance_mode`   | How attendance is taken                                                                                            | What the app sends                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `session` (default) | Twice a day: 1st period (morning) and 5th period (afternoon)                                                       | `session`; other periods give `400 PERIOD_NOT_ALLOWED`                                   |
| `period`            | Every teaching period of the bell schedule; the teacher of that period in the timetable (or the proxy) can mark it | `period` = 1 to the last period; beyond the bell schedule gives `400 PERIOD_NOT_ALLOWED` |

Every roster and board answer has `mode`, `session` and `period`. The `/current` endpoints pick the period running now in either mode, so the Staff app needs no change if it uses them. In period mode a later period starts from the marks of the period before, the grace minutes apply after each period, reminders go to the teacher of that period, and the day status is the average of all periods (all present = present, all absent = absent, otherwise half day).

- **The day** comes from both sessions: both present = `present` (`late` if either was late), absent in one = `half_day`, absent in both = `absent`, leave in both = `leave`. Reports, percentages, the parent calendar, today's badge, the report card and bus no-shows all use the day.
- **Teachers** can save a session only **today during its period**: morning in the 1st period, afternoon in the 5th (bell times from the timetable). Before it: `400 SESSION_NOT_OPEN`; after it or on an earlier day: `400 SESSION_CLOSED`. The office (AO, admin) can save any session at any time, so a missed session is marked by the AO.
- **Absent alert**: once per student per day. Absent in the morning → alert; present in the morning and absent in the afternoon → alert "(afternoon)".
- Parent `GET /mobile/parent/children/{id}/attendance/today` and each day of the month calendar now also return `morning` and `afternoon`.

### Attendance reports (admin web)

| Call                                                     | What it gives                                                                                                           |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/attendance/board?date=&session=morning`      | Every section for the session, with `morning_marked` and `afternoon_marked`                                             |
| `GET /admin/attendance/sections/{id}?date=&session=`     | Section roster for the session                                                                                          |
| `GET /admin/attendance/sections/{id}/report?month=`      | Section, student-wise %, monthly                                                                                        |
| `GET /admin/attendance/sections/{id}/report/xlsx?month=` | Same as Excel                                                                                                           |
| `GET /admin/attendance/classes/{id}/report?month=`       | **Class-wise**: every section of the class with students, days marked, average % and below 75%                          |
| `GET /admin/attendance/classes/{id}/report/xlsx?month=`  | Same as Excel                                                                                                           |
| `GET /admin/attendance/students/{id}?month=`             | Student-wise month: each day with `morning`, `afternoon` and the day `status`                                           |
| `GET /admin/attendance/sections/{id}/day?date=`          | **Daily** report of a section: each student with `morning`, `afternoon`, day `status`, plus `summary` counts and %      |
| `GET /admin/attendance/students/{id}/summary`            | Student this academic year: `year` totals and `months[]`, each with `working_days`, `marked_days`, counts and `percent` |

### Child timetable and teachers (Parent app)

| Call                                                    | What it gives                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/parent/children/{id}/timetable?date=`      | The child's day (default today): `day`, `class_section`, `working_day`, `holiday` and `periods[]` in bell order with breaks: `period_no`, `name`, `start_time`, `end_time`, `is_break`, `state` (`done`/`now`/`next`/`later`, today only), `subject`, `teacher` (`id`, `name`, `photo_url`), `usual_teacher` (when a proxy takes it), `note` ("Combined with 6 - B"), `room` |
| `GET /mobile/parent/children/{id}/teachers`             | The child's teachers, class teacher first: `id`, `name`, `is_class_teacher`, `subjects` (taught to this child), `designation`, `department`, `experience_years`, `photo_url`. Same `id` for meetings and chat                                                                                                                                                                |
| `GET /mobile/parent/children/{id}/teachers-overview`    | For the teachers screen: `class_teacher` on its own (or `null`) and `subject_teachers` without the class teacher, by name. Same fields as the list                                                                                                                                                                                                                           |
| `GET /mobile/parent/children/{id}/teachers/{teacherId}` | Teacher profile: everything above plus `joined_year`, `qualifications[]` (`degree`, `specialization`, `institution`, `year_completed`), `classes[]` they handle this year (`class_section`, `subjects`, `is_class_teacher`) and `periods_per_week`                                                                                                                           |

- `experience_years` = experience before joining + full years at this school.
- Only teachers of this child: other ids give `404 TEACHER_NOT_FOUND`. Phone, email, address, salary, bank and staff documents are never returned to parents.
- Sundays and holidays return `working_day: false` and no periods.

### Parent profile (Parent app)

| Call                           | What it does                                                                                                                                                                                                                                                                                                                           |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/parent/profile`   | My profile: `name`, `mobile`, `alt_mobile`, `email`, `occupation`, `qualification`, `language`, `address_line`, `city`, `pincode`, `on_app`, `last_login_at`, `children[]` (`id`, `full_name`, `class_section`, `relation`, `admission_date`, `years_in_school`) and `co_guardians[]` (the other parent: `name`, `mobile`, `relation`) |
| `PATCH /mobile/parent/profile` | Change `alt_mobile`, `email`, `occupation`, `qualification`, `address_line`, `city`, `pincode`, `language` (`en`/`ta`). Send only what changes; `null` clears a field. Returns the profile                                                                                                                                             |

- Name, mobile (the login), children and relation are changed only by the school office (`PATCH /admin/guardians/{id}`); sending `name` or `mobile` gives `400 VALIDATION_FAILED`.
- `language` also changes the app and notification language (`GET /me` shows it).
- Same data and table as the admin parent page: no copy.
- `404 PARENT_PROFILE_NOT_FOUND` when the login is not linked to a parent record.

### Attendance time window, grace and missed

Teachers mark the **morning** session in the 1st period and the **afternoon** session in the 5th period, plus a grace time after each period (school setting `attendance_grace_minutes`, default 15, 0–30, `PATCH /admin/school`). Example: 1st period 09:00–09:45 with 15 min grace → teachers can mark 09:00–10:00.

**Teacher, without date or session** (the API uses its own clock in India time; the phone time is never used):

| Call                                                             | What it does                                                                    |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `GET /mobile/teacher/sections/{section_id}/attendance/current`   | Roster of the session open now. Outside the windows `open` is false (read-only) |
| `PUT /mobile/teacher/sections/{section_id}/attendance/current`   | `{ "items": [{ "student_id", "status", "remarks" }] }` with every student       |
| `PATCH /mobile/teacher/sections/{section_id}/attendance/current` | `{ "items": [...] }` with only the students to change                           |

- Roster fields: `date`, `session`, `open`, `opens_at`, `period_ends_at`, `closes_at` (period end + grace), `grace_minutes`.
- `400 SESSION_NOT_OPEN` before the period, `400 SESSION_CLOSED` after the grace. Sending `date` or `session` to `/current` gives `400 VALIDATION_FAILED`.
- The old calls with `date` and `session` still work and follow the same window with grace.
- A **proxy teacher** assigned to the 1st or 5th period of that section that day can also mark.

**Missed** = not marked when the period plus grace is over (Sundays and holidays never count).

| Call                                                       | What it gives                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /admin/attendance/board?date=&session=&status=missed` | Each section has `missed` and `class_teacher_id`; the board has `sections_missed`, `opens_at`, `closes_at`, `grace_minutes`. `status` = `marked`, `not_marked` or `missed` filters the list                                                                                                                              |
| `GET /admin/attendance/board?date=&session=` (On Duty)     | `on_duty`: students on Sports OD for that date and session, marked or not (`student_id`, `name`, `admission_no`, `section_id`, `section`, `title`, `sport_name`, `session`: null = full day). Each section's `od` is the saved OD count once marked, else the students on OD who will be marked OD. OD counts as present |
| `GET /admin/attendance/missed?month=2026-11`               | Per class teacher: `missed` count and `sessions[]` (`date`, `session`, `section`, `still_not_marked`), most missed first                                                                                                                                                                                                 |

Alerts (every minute, once per section and session):

- `ATTENDANCE_REMINDER` to the class teacher and the proxy when the period ends and it is still not marked ("You can still mark it until 10:00").
- `ATTENDANCE_MISSED` to AO and Admin once the grace is over, listing the sections.

### Attendance reports (class teacher and parent)

Class teacher (Staff app). Only the class teacher of the section or student; others get `403 NOT_CLASS_TEACHER`.

| Call                                                                | Report                                                                               |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `GET /mobile/teacher/sections/{id}/attendance/day?date=2026-11-10`  | Daily: every student with morning, afternoon, day status and the day counts          |
| `GET /mobile/teacher/sections/{id}/attendance/report?month=2026-11` | Monthly, class-wise: every student with present, late, half day, absent, leave and % |
| `GET /mobile/teacher/students/{id}/attendance?month=2026-11`        | Student-wise month: each day and the month %                                         |
| `GET /mobile/teacher/students/{id}/attendance/summary`              | Student-wise year: year % and each month's %                                         |

Parent (own child only, else `404 CHILD_NOT_FOUND`).

| Call                                                        | Report                                           |
| ----------------------------------------------------------- | ------------------------------------------------ |
| `GET /mobile/parent/children/{id}/attendance/today`         | Daily: today's morning, afternoon and day status |
| `GET /mobile/parent/children/{id}/attendance?month=2026-11` | Monthly: each day and the month %                |
| `GET /mobile/parent/children/{id}/attendance/summary`       | Year: year % and each month's %                  |

`percent` = (present + late + half of half_day) / marked days × 100, one decimal; `null` when nothing is marked yet. Sundays and holidays are not working days.

### Admin web: daily attendance and bulk marking (AO, admin)

| Call                                                                      | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/staff-attendance/board?date=&page=1&limit=20&search=&status=` | Staff for a date, **a page at a time** (default 20, max 100). `total`, `present`, `late`, `on_leave`, `not_checked_in` count the whole school; `staff` is the page after `search` (name, designation, department) and `status` (`present` includes half day, `not_checked_in` includes absent). Also `page`, `limit`, `filtered_total`, `total_pages`, `has_next`                                                                                                                             |
| `PUT /admin/staff-attendance/{userId}`                                    | Correct one person; reason required, saved as manual                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `PUT /admin/staff-attendance/bulk`                                        | Mark many staff: `{ "date", "user_ids": [9, 12], "status": "present", "check_in_at": null, "check_out_at": null, "remarks": null }`, or `"all_not_checked_in": true` instead of `user_ids`. **Reason optional**. Staff on approved leave are skipped unless the status is `absent`. Returns `{ marked, skipped: [{ id, name, reason }] }`; `400` on `user_ids` when nobody is chosen, `FUTURE_DATE`                                                                                           |
| `PUT /admin/attendance/bulk`                                              | Mark many sections for a session: `{ "date", "session": "morning", "section_ids": [3, 4], "status": "present", "remarks": null, "overwrite": false }`; leave out `section_ids` for every section not marked yet. Every student gets the status, students on approved leave stay `leave`, sections already marked are skipped unless `overwrite`. Absent alerts go to parents as usual (today only). Returns `{ marked, students, skipped }`; `HOLIDAY`, `NOT_A_SCHOOL_DAY`, `NOTHING_TO_MARK` |

Permission `attendance.manage` (AO, school admin, super admin).

Biometric machines push punches to `POST /integrations/biometric/punches` with header `X-Device-Key` (`BIOMETRIC_WEBHOOK_KEY`); the first punch of the day is the check-in and the last is the check-out.

## Drivers and attendants (admin web)

Crew are staff rows whose user has the `DRIVER` or `ATTENDANT` role. Permission `fleet.view` to read, `fleet.manage` to change. `{id}` is the staff id.

| Call                                                                                                    | Use                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/crew`                                                                                       | List. Filters: `role` (`driver`/`attendant`), `duty_status` (`pending`/`approved`/`blocked`), `expiry_state` (`expired`/`due_soon`/`missing`), `vehicle_id`, `unassigned`, `status`, `documents_pending` (`true`: a clearance document waits for verification, e.g. a driver's renewal upload). Search: name, mobile, employee no, licence no, badge no. Sort: `name`, `employee_no`, `licence_expiry`, `joining_date`, `created_at`  |
| `GET /admin/crew/insights`                                                                              | `{ drivers, attendants, approved, pending, blocked, due_soon, unassigned, documents_pending }`                                                                                                                                                                                                                                                |
| `GET /admin/crew/{id}`                                                                                  | Profile with `checks`, `clear`, `approved_at`/`approved_by`/`approved_until`, `last_reminded_at`/`last_reminded_by`, `documents`                                                                                                                                                                                           |
| `POST /admin/crew`                                                                                      | `{ role, name, mobile, …, licence_no, licence_type (LMV/HMV/TRANSPORT), licence_issued_on, licence_expiry, badge_no, badge_expiry, medical_fitness_expiry, police_verified_on, police_verification_expiry }`. Licence and badge fields are dropped for attendants. 409 `MOBILE_TAKEN`, `STAFF_EXISTS`, `EMPLOYEE_NO_TAKEN` |
| `PATCH /admin/crew/{id}`                                                                                | Same fields plus `status`, `left_on`. Changing any licence, badge, medical or police field clears the approval                                                                                                                                                                                                             |
| `DELETE /admin/crew/{id}`                                                                               | Removes from staff and takes them off their bus                                                                                                                                                                                                                                                                            |
| `POST /admin/crew/{id}/approve`                                                                         | Approve for duty. 400 `CREW_NOT_CLEAR` (message lists the failing checks), 400 `CREW_INACTIVE`                                                                                                                                                                                                                             |
| `POST /admin/crew/{id}/remind`                                                                          | Push "Renew your documents" to the crew member. 400 `NOTHING_DUE`, 429 `REMINDER_TOO_SOON` (6 hours)                                                                                                                                                                                                                       |
| `POST /admin/crew/remind`                                                                               | `{ staff_ids: [] }` → `{ sent, skipped }`                                                                                                                                                                                                                                                                                  |
| `POST /admin/crew/{id}/documents`, `…/documents/{documentId}/verify`, `DELETE …/documents/{documentId}` | Same body as staff documents. Types `driving_licence`, `psv_badge`, `medical_fitness`, `police_verification` count for clearance; a new one clears the approval                                                                                                                                                            |

**Checks.** Drivers: driving licence, PSV badge, medical fitness, police verification. Attendants: medical fitness, police verification. A check is clear when its newest document is verified and its date is today or later.

**Duty status.** `pending` until approved; `approved` while every check stays clear; `blocked` when an approved member's check fails (a date passes or a document is rejected). Only approved crew can be put on a bus (`driver_user_id` / `attendant_user_id` field error) or start a trip (403 `CREW_NOT_APPROVED`, unless allowed for today). `GET /admin/transport/drivers` now carries `duty_status`.

**Renewals uploaded by the driver.** A driver or attendant can upload a renewed licence, badge, medical or police copy from the app (`POST /mobile/driver/profile/documents`). It waits as `pending` with the new `expiry_date` and the office gets the push `CREW_DOCUMENT_UPLOADED`. Until it is verified, the newest **verified** copy keeps counting, so the upload does not take the person off duty; the check shows it as `renewal { document_id, status, expiry_date, remarks, uploaded_at }`. Verifying the copy (`…/documents/{documentId}/verify`, `status: verified`) also writes its `expiry_date` into the profile (licence, badge, medical or police expiry). Rejecting it leaves the old copy in force and shows `renewal.status: rejected` with the remarks to the driver. Documents the office adds itself still clear the duty approval, as before.

**Allow for today.** `POST /admin/crew/{id}/allow-today` `{ "reason": "Medical renewal appointment tomorrow" }` (5–255 characters) lets a crew member who is not cleared start trips until midnight. It returns `{ on_date, reason, by, at }` and shows as `allowed_today` on `GET /admin/crew/{id}`. Sending it again the same day replaces the reason. 404 `CREW_NOT_FOUND`.

## Buses: vehicle master (admin web)

Permission `fleet.view` to read, `fleet.manage` to change.

**Master details** on `POST`/`PATCH /admin/transport/vehicles`: `vehicle_type` (`bus`, `mini_bus`, `van`, `car`), `fuel_type` (`diesel`, `petrol`, `cng`, `electric`), `manufacture_year`, `chassis_no`, `engine_no`, `ownership` (`school` or `contractor`, with `contractor_name` and `contractor_mobile`). Lowering `capacity` below the students on the bus's routes gives 400 `CAPACITY_BELOW_ASSIGNED`.

**Documents and dates.** Nine dated documents: `insurance`, `fitness`, `permit`, `puc`, `rc`, `road_tax`, `speed_governor`, `fire_extinguisher`, `first_aid` (each has a `<kind>_expiry` field on the bus), plus `other`. `expiries` on every bus lists all nine with `days_left` and `state`.

| Call                                              | Use                                                                                                                                                                                                                                                                  |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/transport/vehicles/{id}/documents`    | Newest first; `current` is true for the newest copy of each type, older copies are the renewal history                                                                                                                                                               |
| `POST /admin/transport/vehicles/{id}/documents`   | `{ type, file_id, title?, number?, expiry_date }` (upload with `POST /files`, purpose `vehicle_document`). `expiry_date` is required except for `other` and becomes the bus's date, so a renewal updates the alerts and road-worthiness at once. Starts as `pending` |
| `POST …/documents/{documentId}/verify`            | `{ status: "verified" \| "rejected", remarks }` (remarks required to reject)                                                                                                                                                                                         |
| `DELETE …/documents/{documentId}`                 | Removes a wrong upload; the bus date stays                                                                                                                                                                                                                           |
| `GET /admin/transport/vehicles/insights`          | `{ total, not_road_worthy, expired, due_soon, nearly_full, contractor }` for active buses                                                                                                                                                                            |
| `GET /admin/transport/vehicles?flag=`             | `not_road_worthy`, `expired`, `due_soon`, `nearly_full`, `contractor`; also `vehicle_type`                                                                                                                                                                           |
| `POST /admin/transport/vehicles/{id}/allow-today` | `{ reason }`: lets a bus that is not road-worthy run trips until midnight; shows as `allowed_today` on the bus                                                                                                                                                       |

**Road-worthy.** A bus is `road_worthy: false` when insurance, fitness or permit has expired; `road_blockers` names them. Trips cannot start on it (403 `VEHICLE_NOT_ROADWORTHY`) unless it is allowed for today. Other documents (PUC, RC, road tax and the rest) raise alerts but do not stop trips. Missing dates do not stop trips.

**Seats.** Each bus has `students`, `occupancy_percent`, `nearly_full` (90% or more) and `over_capacity`.

**Expiry alerts (buses and crew, one rule).** 07:00 daily, or `POST /admin/transport/expiries/check` to run now. Admins and the transport in-charge get an alert at 30, 15, 7 and 1 days before, on the day, then every 3 days while it stays expired (in-app and push). At 7 days, 1 day and on the expiry day the alert is `FLEET_DOCUMENT_EXPIRY_URGENT` / `CREW_DOCUMENT_EXPIRY_URGENT`, which also goes by SMS; the others are `FLEET_DOCUMENT_EXPIRY` / `CREW_DOCUMENT_EXPIRY` with no SMS. AO is not alerted. `CREW_BLOCKED` goes when an approved member's date passes. Drivers and attendants get `CREW_DOCUMENT_EXPIRY_SELF` for their own documents, and the bus driver gets `BUS_DOCUMENT_EXPIRY_DRIVER` for their bus, at 7, 1 and 0 days and every 3 days after; set `CREW_EXPIRY_AUTO_NOTIFY=false` to stop these. `GET /admin/transport/expiries` rows have `staff_id` for crew documents.

## Student transport (admin web)

Permission `fleet.view` to read, `fleet.manage` to change. A student has one route, a pickup `stop` and optionally a different `drop_stop` on the same route (only with `mode: both`).

| Call                                                        | Use                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PUT /admin/students/{id}/transport`                        | `{ route_id, stop_id, drop_stop_id?, mode?, start_date? }`. Assigns or moves the student. `drop_stop_id` must be on the same route and only with `mode: both` (field error otherwise); the same stop as `stop_id` is stored as no separate drop stop                         |
| `DELETE /admin/students/{id}/transport`                     | Takes the student off the bus                                                                                                                                                                                                                                                |
| `GET /admin/students/{id}/transport`                        | Current assignment with `stop`, `drop_stop`, `monthly_fee`, or `null`                                                                                                                                                                                                        |
| `GET /admin/students/{id}/transport/history`                | Assignments, moves and removals, newest first: `{ action, from, to, mode, by, at }`                                                                                                                                                                                          |
| `POST /admin/transport/routes/{id}/stops/{stopId}/students` | Bulk: `{ student_ids, mode? }` put on this stop for both trips (clears any separate drop stop)                                                                                                                                                                               |
| `GET /admin/transport/students`                             | Paged riders. Filters `route_id`, `stop_id` (pickup or drop), `class_id`, `section_id`, `mode`. Sort `name`, `admission_no`, `class`, `stop`, `created_at`                                                                                                                   |
| `GET /admin/transport/routes/{id}/roster`                   | Route list: stops in order, each with `pickup_students` and `drop_students` (name, admission no, class, mode, guardian name and mobile, `pass_status`), plus `morning_riders`/`evening_riders` for the route and `bus_morning_riders`/`bus_evening_riders` for the whole bus |

**Seats.** Counted per trip across every active route of the bus: morning riders (`both` + `pickup`) and evening riders (`both` + `drop`) must each fit `capacity`. Only active students count. A pickup-only and a drop-only student share one seat. Over capacity returns 409 `BUS_FULL` naming the trip. Giving a route a different bus checks the new bus the same way.

**Notifications** on every assign, move and removal: parents with alerts on get `TRANSPORT_ASSIGNED` (route, pickup and drop with times) or `TRANSPORT_REMOVED`; the driver and attendant of the old and new bus get `BUS_RIDER_CHANGED`. Drop trips use the drop stop for `BUS_APPROACHING`/`BUS_ARRIVED`, the child bus card, boarding and the trip rider list.

## Routes, stops and timings (admin web, Parent and Driver apps)

**Route timings.** Every route (`GET /admin/transport/routes`, `GET …/routes/{id}`) has `timings`: `leaves_at` (first pickup), `reaches_school_at` (estimated from the last stop's distance to school, never after school starts), `leaves_school_at` and `last_drop_at`, plus `problems` (number of stop time errors). School start and end come from the bell schedule. `GET /admin/transport/routes?flag=` takes `no_bus`, `inactive` or `has_problems`; `GET /admin/transport/routes/insights` gives `{ routes, active, stops, students, no_bus, with_problems }`.

**Stop time checks** on `PUT /admin/transport/routes/{id}/stops` (they block saving):

- Once one stop has a pickup (or drop) time, every stop needs one.
- Pickup times go up stop by stop, at least 2 minutes apart, and the last pickup is before school starts.
- Drop times go up from the last stop outwards (the evening order), at least 2 minutes apart, and the first drop is after school ends.
- A stop cannot lose the time its students need (a morning rider needs a pickup time, an evening rider a drop time).

Errors are `400 VALIDATION_FAILED` with `field` `items.N.pickup_time` or `items.N.drop_time` and a message naming the stop ("Pickup at Kilpauk (07:35) must be at least 2 minutes after Anna Nagar (07:40)"). Stops far apart but only minutes apart come back as a warning in `schedule_problems` on the route (`STOP_TIMES_TOO_CLOSE`), which does not block saving.

**No double booking.** A bus cannot run two routes at overlapping times (`409 BUS_TIME_CLASH`), and its driver or attendant cannot work another bus's route at the same time (`409 CREW_TIME_CLASH`). Checked when stops are saved, when a route gets a bus and when a route is switched on. A bus can run two rounds when they do not overlap. `RouteDetailDto.warnings` lists a missing bus, a bus off the road or not road-worthy, and a nearly full bus.

**Putting students on a stop** (`POST …/routes/{id}/stops/{stopId}/students`, `PUT /admin/students/{id}/transport`): only stops of that route; `400 ROUTE_HAS_NO_BUS`, `ROUTE_INACTIVE`, `STOP_TIME_MISSING` (no pickup time for morning riders or no drop time for evening riders); `409 BUS_FULL`. Giving a route another bus checks that bus's seats too.

**Change history and parent notes.** `GET /admin/transport/routes/{id}/history` lists what changed and when (`stop_time`, `stop_moved`, `stop_added`, `stop_removed`, `bus_changed`, `student_moved`, `pass_changed`) with `changed_by` and `parents_told`. Parents get an in-app note (`TRANSPORT_CHANGED`, no push, no SMS) when their child's stop time moves by 5 minutes or more, the stop moves 100 m or more, the child is moved to another stop, the route's bus changes, or the bus pass changes.

**Bus pass.** `PUT /admin/students/{id}/transport/pass` `{ "status": "on_hold" | "active", "note"? }`. The admin list (`GET /admin/transport/students?pass_status=on_hold`) shows `pass_status`, `pass_note`, `pass_changed_at`. The driver sees only `pass_status`, never fees or the note; the app shows "Bus pass on hold – contact office" and the child is never left behind. Parents see `pass_status` and `pass_note`.

**Parent app.** `GET /mobile/parent/children/{id}/transport` also returns `route_stops` (every stop in order with times, `is_my_stop`), `timings`, `pass_status`, `pass_note` and `recent_changes` (last 30 days, newest first, at most 10): route changes such as stop times plus this child's own changes ("Bus given on R1: boards at Kilpauk", "Moved to R2: …", "Pickup stop changed from A to B", "Evening stop changed from A to B").

**Driver app (Module 1).** `GET /mobile/driver/duty` returns `students`, `morning`, `evening`, `passes_on_hold`; each route has `path` ("Anna Nagar → Kilpauk → School"), `from`, `to`, `timings` and `students`; each student has `photo_url`, class and section, `parents` (name, relation, mobile, primary first), `mode`, `journey` ("Boards at Kilpauk 07:25 · Drops at Kilpauk 16:30") and `pass_status`. `GET /mobile/driver/students?search=&ride=morning|evening` is the same list for the whole bus, searchable by name, admission number or parent mobile.

**Driver app (Module 3).** `GET /mobile/driver/roster` returns the admin route roster for every active route on my bus: stops in route order, each with `pickup_students` (get on in the morning) and `drop_students` (get off in the evening), so a child with a different evening stop is listed at both. Each student has `pass_status`, `away_morning` and `away_evening`: null when the child rides that bus today, otherwise the reason to show ("On leave", "Half-day leave: comes in the afternoon", "Half-day leave: goes home at noon", "Sports OD – District athletics", "Marked absent"). Do not wait for an away child, but still let the attendant mark them if they turn up. Empty list when I have no bus. Use the roster before a trip starts (the plan) and `GET /mobile/driver/trips/{id}/checklist` while it runs (the live tick list). `GET /mobile/driver/duty` also has `away_morning` and `away_evening` counts, and every student in duty and `GET /mobile/driver/students` has `away_morning` / `away_evening`.

**Away rule (per bus).** Morning bus: approved full-day leave or morning half-day leave, sports OD for the whole day or the morning session, or marked absent / leave / OD in the morning attendance. Evening bus: the same with the afternoon half (afternoon attendance, or the morning mark when the afternoon is not taken yet). Late does not count. The same rule sets `status: away` and `away_note` in the trip checklist, trip riders and bus-history, and away children are never flagged `not_boarded`.

**Driver rating.** Parents rate their child's bus driver once a month (sending again the same month changes it).

| Call                                                                                                | Use                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /mobile/parent/children/{id}/driver-rating`                                                    | Parent app (Module 2): `driver` (name, photo), `vehicle`, `month`, `can_rate` (false when the child does not use the bus or the bus has no driver), `my_rating` (`rating`, `tags`, `comment`, `updated_at`) and `tags` (the chips: code, label, positive)                                                                                                    |
| `PUT /mobile/parent/children/{id}/driver-rating`                                                    | `{ "rating": 1-5, "tags"?: ["safe_driving", "on_time"], "comment"? }`. For 1 or 2 stars pick a complaint chip (`rash_driving`, `late`, `rude`, `uses_phone`) or write a comment, else 400 `VALIDATION_FAILED` on `comment`. 400 `NOT_ON_BUS`, `NO_DRIVER`. A new 1 or 2 star rating sends `DRIVER_LOW_RATING` (in-app) to admins, the transport in-charge and the AO |
| `GET /admin/transport/driver-ratings/summary`                                                       | Each driver of an active bus (and anyone rated): `average`, `count`, `month_average`, `month_count`, `low_count`, `distribution` (1 to 5 star counts) and `top_tags` (every chip picked, with its count). Lowest average first. Permission `fleet.view`                                                                                                                                          |
| `GET /admin/transport/driver-ratings?driver_user_id&vehicle_id&rating&low=true&from&to&search&sort` | The ratings with driver, bus, student, parent, chips and comment. search: driver, parent or student name, or comment. sort: `updated_at` (default), `created_at`, `rating`                                                                                                                                                                                   |
| `GET` / `PUT /admin/transport/driver-ratings/settings` | `{ low_rating_max: 2 or 3 (default 2), min_responses: 1-50 (default 3) }`. Read needs `fleet.view`, save needs `fleet.ratings` (transport in-charge, AO, school admin). `low_rating_max` decides which ratings need a reason, the `low` filter, `low_count`, `month_low` and the alert. Summary rows also carry `needs_attention` (this month's average at or below the line) |
| `GET /mobile/office/rated-drivers?search&needs_attention=true` | Office app (Module 2): `{ total, needs_attention_count, items }`; each item is the admin driver summary row (`driver`, `vehicle`, `average`, `count`, `month_average`, `month_count`, `low_count`, `distribution`, `top_tags`, `needs_attention`). Lowest average first, drivers without ratings last. search matches driver, bus name or registration. Open a driver with `GET /mobile/office/drivers/{userId}` |
| `GET` / `PUT /mobile/office/driver-rating-settings` | Office app (Module 2): same `{ low_rating_max, min_responses }` as the admin settings, plus `can_edit` on read (true with permission `fleet.ratings`). Save needs `fleet.ratings` (403 otherwise) |
| `GET /mobile/driver/ratings` | Driver app (Module 5), role DRIVER: anonymous `count`, `enough`, `average`, `month_average`, `month_count`, `distribution`, `top_tags` (every chip picked, with its count); no parent, student or comment. Averages are null until `count` reaches `min_responses` |
| `GET /admin/transport/driver-ratings/insights`                                                      | `average`, `count`, `month_count`, `month_low`, `drivers_rated`                                                                                                                                                                                                                                                                                              |

**Bus pass (digital).** Every student with a bus stop gets one pass a year (`pass_no` like `TZMS-BP-2026-0042`, `valid_from` = year start, `valid_until` = the settings date or the year end). State:

- `awaiting_payment` until the first bus fee invoice of the year is fully paid (free stops are active at once);
- `active`;
- `on_hold` when the office restricts it. A hold made while a bus fee is pending (`hold_kind: fee`) lifts by itself once nothing is past the grace days; an office hold (`hold_kind: office`) stays until the office activates it;
- `expired` after `valid_until`. A new pass with a new number comes with the next academic year.

The bus fee is the transport line on the fee plan installment invoices (the cycle is the installments). A bus fee counts as paid when its invoice is fully paid. `fee.standing`: `clear`, `due` (unpaid, within the grace days) or `past_grace` (the fee pending list). A job every 10 minutes issues passes that became paid (`BUS_PASS_ISSUED`), sends one reminder the day the grace ends (`BUS_FEE_REMINDER`) and reactivates paid fee holds (`BUS_PASS_ACTIVE`).

| Call                                                                                                | Use                                                                                                                                                                                |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/transport/bus-passes?search&state&fee&route_id`                                         | Passes with `student`, `route`, `pickup`, `drop`, `bus` (of today), `fee { standing, oldest_due, grace_ends, pending_amount }`. `fee=past_grace` is the fee pending list           |
| `GET /admin/transport/bus-passes/insights`                                                          | `total`, `active`, `awaiting_payment`, `on_hold`, `fee_due`, `fee_past_grace`, `expired`                                                                                           |
| `GET` / `PUT /admin/transport/bus-passes/settings`                                                  | `{ grace_days (0-90), valid_until? }` (`null` = end of year)                                                                                                                       |
| `POST /admin/transport/bus-passes/restrict` `{ student_ids, note? }` / `activate` `{ student_ids }` | One or many. Parents get `BUS_PASS_HELD` ("The bus pass for Kavin is on hold as the bus fee is pending. Please pay in the app or contact the school office.") or `BUS_PASS_ACTIVE` |
| `GET` / `PATCH /admin/transport/bus-passes/{studentId}` `{ valid_until }`                           | One pass (print card); change its end date                                                                                                                                         |
| `POST /admin/transport/bus-passes/check-payments`                                                   | Run the 10-minute job now                                                                                                                                                          |
| `GET /mobile/parent/children/{id}/bus-pass`                                                         | Parent app (Module 2): the digital pass with `school`, `message` and `qr` (the signed ID card QR, only while active); `null` when the child does not use the bus                   |
| `GET /mobile/driver/passes-on-hold`                                                                 | Driver app (Module 3): children on my bus today whose pass is on hold, with `label` ("Pass on hold – fee pending, contact office"). No amounts. Still take the child               |

Crew lists (duty, students, roster, trip checklist) also have `pass_label` (null when active).

**Teacher assignments by week.** `GET /admin/teacher-assignments?week=` (any day of the week; default this week) returns the assignments as they were that week: every save is kept as a change from the week it was made (`teacher_assignment_changes`), so earlier weeks still show what they had. The answer has `week { start, end, is_current, read_only, changes }`, `class_periods_per_week` (School setup, default 30) and `periods_total` on each row; earlier weeks are read only and a future week gives 400 on `week`. `GET /admin/teacher-assignments/changes?week=&section_id=` lists the changes, newest first, with a ready `summary` ("Mathematics 1 - A: Gomathi Sekar → Anitha Ramasamy (6 → 7 periods)") and who made them. `PUT /admin/teacher-assignments` refuses a class going above the limit (409 `CLASS_OVER_LIMIT`) and a teacher going above theirs (409 `TEACHER_OVER_LIMIT`). The limit is `class_periods_per_week` on `PATCH /admin/school` (5-80).

**Reason for a change.** `PATCH /admin/transport/routes/{id}` and `PUT /admin/transport/routes/{id}/stops` take an optional `reason` (up to 200 letters, for example "Road work on 2nd Avenue"). Parents read it at the end of their note ("… Reason: Road work on 2nd Avenue") and the route history keeps it in `reason`.

**Bus for a day (breakdown).** `PUT /admin/transport/routes/{id}/swap { vehicle_id, date?, reason? }` runs the route with another bus on one day (today by default, up to 30 days ahead; sending again for the same day replaces it); the next day the usual bus is back without any step. The other bus must be free at the route times (409 `BUS_TIME_CLASH`, `CREW_TIME_CLASH`); in an emergency send `force: true` to change anyway: the answer has `warning`, and the parents of the route that bus also runs get a note that it may be late. 400 `SAME_BUS`, `ROUTE_INACTIVE`. Parents of the route and the driver and attendant of both buses get `BUS_SWAPPED` (push) with the reason, and the route history gets a `bus_swapped` entry. On that day the swap bus's driver sees the route on the home screen, roster and student lists and can start its trips; the parent's transport card and live bus show the swap bus. `DELETE /admin/transport/routes/{id}/swap?date=` undoes it (parents get a note; 404 `SWAP_NOT_FOUND`). `GET /admin/transport/bus-swaps?date=` lists swaps from today on (or for one date). Route list items have `swap_today { vehicle, reason }`.

**Breakdown on the road (hand-over).** `POST /admin/transport/trips/{id}/handover { vehicle_id, reason?, keep_for_today? }` on a running trip: a new trip starts on the other bus for the stops not passed yet (the bus needs a GPS tracker and must not be on another trip; its crew must be cleared), the children already on board are copied to it, and the old trip ends with `end_reason: breakdown` without the left-on-bus and missed-bus alerts. Parents of children on board get `BUS_HANDOVER_ONBOARD` ("Kavin is moving to Bus 2"), parents still waiting, both crews and the office get `BUS_HANDOVER`, and screens following the old trip get `trip.event` with `type: trip.handover` and `new_trip_id`. `keep_for_today` also runs the route with the new bus for the rest of the day (a bus for a day, changed anyway). Trips have `handover_of` (the trip it took over from) and `replaced_by`. Answer: `old_trip`, `new_trip`, `on_board`, `waiting`, `parents_told`, `warning`. 409 `TRIP_ENDED`, `TRIP_ALREADY_ACTIVE`; 400 `SAME_BUS`, `NO_TRACKER`.

**Bus delayed (driver app, Module 2).** `POST /mobile/driver/trips/{id}/delay { minutes: 5-180, reason? }` while the trip runs: parents of that trip and the transport office get `BUS_DELAYED` (push, "Bus 1 is running about 20 minutes late"), live screens get `trip.event` with `type: trip.delayed`, and the trip shows `delay { minutes, reason, at }`. Once every 3 minutes (429 `DELAY_TOO_SOON`); 409 `TRIP_ENDED`, 403 `NOT_YOUR_TRIP`.

**Route list.** `GET /admin/transport/routes` items also have `morning_riders` and `evening_riders` (active students on each trip) next to `students`, so cards can show "Morning 23/40 · Evening 19/40".

## Live bus

### Driver app (Driver and Attendant)

| Call                                                                                                | Screen                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/driver/trips/today`                                                                    | Home: my bus, `active_trip` (the trip running now) and each route with today's trips. Show "Start morning pickup" / "Start evening drop" when `active_trip` is null                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `POST /mobile/driver/trips`                                                                         | `{ "route_id": 1, "kind": "pickup" }` starts the trip. Parents of the route get "Bus has started". A bus without a tracker runs a phone trip (`tracking: "phone"`, see "Buses without a tracker" below). 409 `TRIP_ALREADY_ACTIVE`, 403 `CREW_NOT_APPROVED` when the bus driver or attendant is not cleared for duty (show the message: renew documents at the transport office)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `GET /mobile/driver/trips/{id}`                                                                     | Trip screen: `stop_list` in travel order with `status` and `eta_seconds`, `school` (end of a pickup), `riders` (with `boarded`, `alighted`), `not_boarded` and `boardings` (newest first)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `POST /mobile/driver/trips/{id}/positions`                                                          | Phone GPS fallback every 5–10 s: `{ "lat", "lng", "speed", "heading" }`. Used only when the bus tracker is silent for 60 s                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `POST /mobile/driver/trips/{id}/end`                                                                | End by hand. A pickup also ends by itself inside the school gate; a drop after the last stop. The response also has `not_alighted` (boarded but never marked off)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `POST /mobile/driver/trips/{id}/boardings`                                                          | Scan or tap: `{ "action": "boarded", "qr_token": "TZS1.12.1.…" }` after scanning the ID card, or `{ "action": "alighted", "student_id": 12 }` from the `riders` list. Returns the row with `method` (`qr`/`manual`), `stop` (null at the school gate), `occurred_at` and `already_recorded` (a double scan is safe and sends nothing). Parents get **{child} boarded the bus** / **got off the bus**. 409 `NOT_ON_THIS_ROUTE`, `NOT_ON_THIS_TRIP`, `NOT_BOARDED`, `QR_REPLACED` (old card), `TRIP_ENDED`; 400 `QR_INVALID`                                                                                                                                                                                                                                                                                            |
| `GET /mobile/driver/trips/{id}/checklist`                                                           | **Boarding checklist** (Module 3): `trip`, `summary` `{ total, away, waiting, on_bus, off_bus, not_boarded, not_alighted }` and `students` in stop order, each with `stop`, `status` (`waiting`, `on_bus`, `off_bus`, `away` = on leave or absent today), `flag` (after the trip ends: `not_boarded` or `not_alighted`, else null), and `boarded` / `alighted` marks `{ id, at, method, stop, recorded_by }`. Each student also has `photo_url`, `parents` (name, relation, mobile, primary first; call them when the child is still `waiting`) and `pass_status` (`on_hold`: show "Bus pass on hold – contact office", never leave the child behind). Lighter than the trip screen, so poll it freely. Works for past trips too. In this phase the attendant marks by tapping (`POST …/boardings` with `student_id`) |
| `DELETE /mobile/driver/trips/{id}/boardings/{boardingId}`                                           | Undo a wrong tap while the trip runs (`boardingId` = the mark's `id` from the checklist). Returns the updated checklist; parents are not told. Undo "got off" before "boarded" (409 `UNDO_ALIGHTED_FIRST`); 404 `BOARDING_NOT_FOUND`; 409 `TRIP_ENDED`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `GET /mobile/driver/trips/history?from=&to=&page=&limit=`                                           | Past trips of my bus, newest first, each with the checklist `summary`. `from`/`to` default to the last 30 days. Open one with `…/{id}/checklist`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `POST /mobile/driver/sos`                                                                           | SOS button: `{ "trip_id"?, "lat"?, "lng"?, "note"? }` (all optional, and no trip needs to be running; the running trip and the bus position are used). School admins, the transport in-charge and every teacher get a push and an SMS with the bus, route, place, time and number to call. A press by me or the other crew member of my bus within 2 minutes returns the same alert with `already_raised: true`                                                                                                                                                                                                                                                                                                                                                                                                       |
| `GET /mobile/driver/sos/active`                                                                     | My bus's SOS that is still `open` (waiting) or `acknowledged` (the office has seen it: `acknowledged_by`), else `null`. Poll every 10 s while one is open                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `POST /mobile/driver/sos/{id}/location`                                                             | `{ "lat", "lng" }` every 15 s while the SOS is open so the office map moves. 409 `SOS_CLOSED` once resolved, 403 `NOT_YOUR_SOS`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `POST /mobile/driver/sos/{id}/cancel`                                                               | False alarm: `{ "note"? }`. Closes it as resolved with `data.cancelled: true`; the office and teachers get `SOS_CANCELLED`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `GET /mobile/teacher/gate/today`                                                                    | **Gate** (Staff Module 11, role Gate in-charge): home board (same as the admin board)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `POST /mobile/teacher/gate/check`                                                                   | `{ qr }` or `{ code }` or `{ number }` → `ok` (green/red), `kind` pass or visit, `verdict`, `message`, `pass` or `visit`. Changes nothing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `GET /mobile/teacher/gate/students?search=`                                                         | Manual check: find the student; registered people with photos and today's passes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `POST /mobile/teacher/gate/passes/{id}/release`                                                     | `{ method: qr\|code\|manual, photo_file_id?, id_proof_kind?, id_proof_last4? }` (manual needs all three)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `POST /mobile/teacher/gate/emergency` · `GET .../passes/{id}` · `POST .../passes/{id}/consent-code` | Emergency without a pass; poll the pass until approved; enter the parent's code `{ code }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `POST /mobile/teacher/gate/visitors` · `GET .../visitors` · `POST .../visitors/{id}/in` · `/out`    | Walk-in `{ name, mobile, purpose, host_user_id?, student_id?, company?, people_count?, vehicle_no?, photo_file_id, id_proof_kind?, id_proof_last4? }`; today's visitors; in/out `{ method }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `GET /mobile/teacher/gate/approvals` · `POST .../passes/{id}/decision` · `POST .../passes`          | Class teacher: passes and emergencies of my class to decide; create one for a parent who phoned                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `GET/POST /mobile/parent/children/{id}/gate-passes` · `POST .../{passId}/cancel`                    | **Parent** (Module 2): my child's passes (approved ones carry `qr_token`, `code`, `pass_no`: show the QR big, the code and number under it); ask `{ pass_date, from_time, until_time?, reason, pass_type?: visit\|pickup (default pickup), pickup }` (`pickup` is required for `pickup` and optional for `visit`; a visit pass without a collector has `pickup: null` in every response and releasing it adds no leave)                                                                                                                                                                                                                                                                                                                                                                                               |
| `GET/POST /mobile/parent/children/{id}/pickups` · `PATCH/DELETE .../{pickupId}`                     | People I allow to pick up my child (photo, relation, mobile, `valid_until`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `GET /mobile/parent/gate-consents` · `POST .../{passId}/decision`                                   | Someone not registered is at the gate today: `{ approve }`; after agreeing show `code` to read out                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `GET /mobile/driver/vehicle/maintenance`                                                            | My bus upkeep (Module 5): `current_km`, `services` (most urgent first, same shape as the admin rules), `last_service`, `open_problems`, `today_check`, `check_required`, `off_road`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `GET` / `POST /mobile/driver/vehicle/fuel`                                                          | My fuel entries, or add one `{ "litres", "amount", "odometer_km", "bill_file_id" (required, from `POST /files`), "filled_on"? (today), "is_full"?, "payment_mode"? (`driver_paid` when I paid myself), "station_id"? or "station"? }`. Saved as `pending` until the office approves it; I get `FUEL_ENTRY_REVIEWED`. Same checks as the office (409 `FUEL_DUPLICATE`)                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `POST /mobile/driver/vehicle/problems`                                                              | Report a problem `{ "title", "description"?, "category"?, "photo_file_id"?, "odometer_km"? }`: opens a repair ticket and the office gets `BUS_PROBLEM_REPORTED`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `GET` / `POST /mobile/driver/pre-trip-check`                                                        | Daily check before the first trip (Module 4): GET gives the 10 `items` (`item`, `label`, `critical`), `required` and `today`. POST `{ "items": [{ "item": "brakes", "ok": true, "note"? }], "odometer_km"?, "photo_file_id"? }` (a missing item counts as not OK). Any not OK item opens a repair ticket; a critical one (tyres, brakes, doors) blocks trips (`BUS_CHECK_FAILED`) until the office clears it, and checking again before that gives 409 `CHECK_BLOCKED`                                                                                                                                                                                                                                                                                                                                                |
| `GET /mobile/driver/profile`                                                                        | My profile (Module 5): `me` (details, photo, licence and badge, `checks` for licence, badge, medical and police with expiry and document status, `duty_status`, `allowed_today`, `documents`), `duty_message` (one line to show when not cleared, else null) and `vehicle` (my bus: registration, type, fuel, year, chassis and engine number, owner, seats and students, the 9 document expiries, `road_worthy`, routes, driver and attendant) and `vehicle_documents` (the current copy of each bus paper: RC, insurance, fitness, permit, PUC and the rest, with `number`, `expiry_date`, `status` and the `file` to open; empty when not on a bus). 404 `CREW_NOT_FOUND` when the office has not added me                                                                                                                                                                                                                                                                                                                |
| `PATCH /mobile/driver/profile`                                                                      | Change my own `email`, `language`, `address`, `emergency_contact_name`, `emergency_contact_mobile` and `photo_file_id` (upload with `POST /files`, purpose `profile_photo`); null clears. Name, mobile, licence, badge, medical and police details stay with the transport office (any other field gives 400)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

The Driver app Swagger (`/api/docs`, "Mobile · Driver App") is split into modules: 1 Home, My Bus & Duty · 2 Trips & Live Tracking · 3 Student Boarding · 4 Safety & SOS · 5 My Profile & Vehicle.

### Parent app

`GET /mobile/parent/children/{id}/bus` returns `status` (`no_trip`, `on_the_way`, `approaching`, `at_stop`, `passed`, `trip_ended`), a ready `headline` ("Bus is 4 min away from Thirumangalam metro"), the child's `stop`, `eta_seconds`, `position` (live, or the bus's last known position with `position_stale`), `trip` and `boarding` (the child's latest scan on that trip: `action`, `method`, `stop`, `occurred_at`; null before the first scan). It is `null` when the child does not use the bus.

**v2 with the stop timeline.** `GET /api/v2/mobile/parent/children/{id}/bus` is the same call with the same access rules; **v1 stays unchanged** and keeps working. v2 returns every v1 field plus:

| Field              | Meaning                                                                                                                                       |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `boarding_status`  | `not_yet`, `boarded` or `alighted` on today's trip                                                                                            |
| `last_position_at` | Time of the bus's last position, or `null`                                                                                                    |
| `timeline`         | `{ source, trip_id, kind, trip_date, child_stop_id, stops }`, or `null` when the route has no stops or no trip is planned in the next 14 days |

`timeline.source` is `live` while a trip runs (`trip_id` is that trip) and `scheduled` when none is running: then it is the next planned trip for the child's route and mode (today's pickup or drop if it has not run and its time has not passed, otherwise the next working day), `trip_id` is `null` and every stop is `pending`. Each item of `stops`, in travel order: `stop_id`, `name`, `sequence`, `planned_time` ("07:25"), `planned_at`, `status` (`pending`, `approaching`, `arrived`, `departed`, `skipped`), `eta_seconds` and `eta_at` (upcoming stops only, counted from the last bus position), `arrived_at` and `departed_at` (past stops only), `is_child_stop`, and `minutes_late` (minutes behind `planned_time`, negative when early: from the arrival for past stops, from the ETA for upcoming ones; `null` when unknown or skipped).

Parents are told automatically: **Bus has started** (whole route), **Bus is N min away** (only parents of that stop, before the bus arrives; SMS if the push does not reach the phone) and **Bus reached {stop}**, plus **{child} boarded the bus** and **{child} got off the bus** when the attendant scans the ID card.

At the end of a pickup, class teachers get the list of expected children who were not scanned on (only when the trip had at least one scan, so a bus without scanning sends no false list).

When a trip ends (by hand, from the office, or by itself) with children still marked on the bus, school admins and the transport in-charge get **{count} still on {bus} after the trip ended** with the names (push, SMS if the push does not reach the phone). It is sent once per trip.

At the same moment the parents of each child who was expected on that trip (not away) and never marked get **{student} did not come on the morning bus / evening bus** (`CHILD_NOT_ON_BUS`, push and in-app, data `student`, `bus`, `trip`, `trip_id`, `student_id`). It is skipped when the attendant marked nobody on the trip, so a trip run without the app does not alarm every parent.

**Boarding history.**

| Call                                                                  | Use                                                                                                                                                                                                                                                                                                       |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/parent/children/{id}/bus-history?from=&to=&flag=&page=&limit=` | The child's trips, newest first: `trip_id`, `trip_date`, `kind`, `trip_status`, `route`, `status` (`waiting`, `on_bus`, `off_bus`, `away`), `flag` (`not_boarded` / `not_alighted` after the trip ends) and `boarded` / `alighted` marks `{ id, at, method, stop, recorded_by }`. Last 30 days by default. `flag=not_boarded` or `flag=not_alighted` keeps only the trips that ended with that flag (pages and `total` count the filtered list; the range may then be at most 366 days, else 400 `VALIDATION_FAILED` on `from`); `flag=any` or no flag lists everything |
| `GET /mobile/teacher/sections/{id}/bus-boarding?date=`                | Class teacher: each bus student of the class with that day's pickup and drop trips (same fields as above). `date` defaults to today. 403 `NOT_CLASS_TEACHER` for other sections                                                                                                                           |
| `GET /mobile/parent/children/{id}/transport`                          | The transport card also has `today`: the trips that have started today, morning first, with the same fields as bus-history ("Boarded at 07:02, Kilpauk"). Empty before the first trip starts                                                                                                              |
| `GET /admin/transport/trips/{id}/checklist`                           | Office: the same checklist the attendant sees (permission `fleet.view`). 404 `TRIP_NOT_FOUND`                                                                                                                                                                                                             |
| `GET /admin/students/{id}/bus-history?from=&to=&page=&limit=`         | Office: the student's trips, same fields as the parent bus-history. 404 `STUDENT_NOT_FOUND`                                                                                                                                                                                                               |

Bus-history covers trips on the child's current route plus any trip where the child was marked. After a move to another route, trips on the old route where the child was not marked do not show.

### Live updates (socket.io)

Connect to the namespace `/live` on the API host with `{ auth: { token: "<access_token>" } }`, then:

- `emit('trip.subscribe', { trip_id })` → ack `{ ok: true }`. A parent can follow only a trip their child rides; a driver only their own bus; admins any trip of their school. Otherwise `{ ok: false, error: "FORBIDDEN" }`.
- Receive `trip.position` `{ trip_id, position: { lat, lng, speed, heading, recorded_at, source } }` every few seconds and `trip.event` `{ trip_id, type, stop, eta_seconds, end_reason }` for `trip.started`, `stop.approaching`, `stop.arrived`, `stop.departed`, `stop.skipped`, `trip.ended`, plus `trip.delayed` (`delay_minutes`, `reason`) and `trip.handover` (`new_trip_id`, `new_vehicle`, `reason`: subscribe to `new_trip_id`).
- `passenger.boarded` / `passenger.alighted` `{ trip_id, boarding_id, student_id, action, method, stop, occurred_at }` on each scan. The fleet room (admin web) also gets `full_name` and `class_section`; trip followers (parents) get only `student_id`.
- `passenger.undone` `{ trip_id, route_id, vehicle_id, boarding_id, student_id, action }` when the attendant undoes a wrong tap: drop that mark.
- Admin web: `emit('fleet.subscribe', {})` to get every trip of the school plus `alert.raised` and `alert.updated` (same shape as an alerts centre row).
- When the access token expires the server emits `auth.expired` `{ error: "TOKEN_EXPIRED" }` and disconnects: refresh the token and connect again. To avoid the drop, `emit('auth.refresh', { token: "<new access token>" })` after a refresh → ack `{ ok: true }` (the token must be for the same session, else `{ ok: false, error: "TOKEN_INVALID" }`). A refused handshake carries `data.error` (`TOKEN_EXPIRED`, `TOKEN_INVALID`, `TOKEN_MISSING`, `ACCOUNT_INACTIVE`). The socket runs on the API host and port, so it uses the same TLS as the REST calls; CORS (`CORS_ORIGINS`) only matters for browsers.

**SOS screen in the driver app.** Show the SOS button on the trip screen while a trip runs, and also on the home screen. Trigger it with a 3-second long press or a confirm dialog, never a single tap. Send the phone's `lat`/`lng` with the press. If the request fails, retry until it gets through; a repeat within 2 minutes is safe. Then show a full-screen status: "Sent, waiting for the office" (`open`) or "{acknowledged_by.name} has seen it" (`acknowledged`). Keep sending the location every 15 s, offer **Cancel (false alarm)**, and close the screen when `sos/active` returns `null`. The crew also get the push `SOS_ACKNOWLEDGED` / `SOS_RESOLVED` (category `alert`, `alert_id` in data) and the `/comm` socket event `sos.updated` with the alert. Teachers receive `SOS_ALERT`, `SOS_RESOLVED` and `SOS_CANCELLED` as read-only alert cards in the staff app.

### Alerts centre (admin web)

`GET /admin/fleet/alerts` lists SOS and safety alerts, newest first: search (message, bus, driver), `kind` (`sos`, `overspeed`, `harsh_braking`, `idle`, `route_deviation`, `vehicle_fault`, `other`), `status` (`open`, `acknowledged`, `resolved`), `severity`, `active=true` (not resolved), `vehicle_id`, `trip_id`, `from`, `to`. Each row has `kind_label`, `message`, `vehicle`, `route`, `trip`, `raised_by` (with `mobile` to call), `position`, `data` and who acknowledged or resolved it. `GET /admin/fleet/alerts/insights` returns `open`, `sos_active`, `high_active`, `acknowledged`, `resolved_today`, `raised_today` and `active_by_kind`. `GET /admin/fleet/alerts/{id}` returns one alert. `POST .../{id}/acknowledge` (safe to repeat) and `POST .../{id}/resolve` `{ "resolution_note": "Called the driver, all safe" }` (at least 3 characters) need `fleet.manage`; reading needs `fleet.view`. Acknowledging or resolving an SOS tells the driver and attendant (push and `sos.updated`), and resolving also tells the teachers. Statuses read as Raised (`open`), Acknowledged and Resolved; a crew cancel has `data.cancelled: true`.

Safety alerts come from the Telematics service as `alert.raised` webhook events (overspeed, harsh braking, idling, off route). The bus is found from `device_id` (and the trip, when given). Retries of the same event are stored once. The office gets a push; `high` severity also an SMS when the push does not reach the phone.

### Maintenance, fuel, vehicle health and trip replay (admin web)

Read with `fleet.view`, change with `fleet.manage`. `{id}` of a bus is the school bus (`/admin/transport/vehicles`).

| Call                                                                                                                                             | Use                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /admin/fleet/buses/{id}/health`                                                                                                             | Health card: `bus`, `has_tracker`, `open_tickets` and `health` (null without a tracker): `status` `good`/`warning`/`critical`/`unknown`, `reasons`, `battery_v`, `coolant_c`, `rpm`, `fuel_pct`, `odometer_km`, `engine_load_pct`, `reading_at` and `faults` `[{ code, description, severity, first_seen_at }]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `GET /admin/fleet/buses/{id}/obd?from&to&page&limit`                                                                                             | OBD log, newest first. 400 `NO_TRACKER`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `GET /admin/fleet/maintenance`                                                                                                                   | **Service history** (planned services and repairs): search, `status` (`open`, `in_progress`, `done`), `source` (`obd`, `manual`, `driver`), `kind` (`service`, `repair`), `category`, `off_road=true`, `vehicle_id`; sort `opened_at`, `closed_at`, `cost`, `status`. Each ticket also has `kind`, `category`, `schedule_id`, `parts_cost`, `labour_cost`, `garage`, `bill_file`, `photo_file`, `off_road`, `warranty_months`, `warranty_km`, `reported_by` and `warranty_claim` `{ ticket_id, until, until_km }` (the same part was fitted earlier and is still under warranty: claim it). `GET .../insights?vehicle_id=` returns `total`, `open`, `in_progress`, `done`, `obd_open`, `off_road`, `cost_this_month`                                                                                                                             |
| `POST /admin/fleet/maintenance`                                                                                                                  | `{ "vehicle_id": 1, "title": "Front tyre worn", "kind"? (`repair`default,`service`), "category"? (`engine_oil`, `tyres`, `brakes`, `battery`, `ac`, `body`, `electrical`, `general_service`, `other`), "schedule_id"?, "description"?, "fault_code"? ("P0301"), "severity"?, "odometer_km"?, "vendor_id"? (saved garage) or "vendor"?, "parts_cost"?, "labour_cost"? (cost = parts + labour) or "cost"?, "bill_file_id"?, "photo_file_id"?, "off_road"? (the bus cannot start trips until the ticket is done), "warranty_months"?, "warranty_km"?, "notes"? }`                                                                                                                                                                                                                                                                                   |
| `PATCH /admin/fleet/maintenance/{id}`                                                                                                            | Any field above (not the bus) and `status`; `done` sets `closed_at`, takes the bus back on the road and resets the service rule of a `service`; leaving `done` clears `closed_at`. Cost and garage changes go to the change history. 409 `MONTH_LOCKED` for a ticket closed in a locked month                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `POST /admin/fleet/maintenance/{id}/close`                                                                                                       | `{ "cost"?, "parts_cost"?, "labour_cost"?, "vendor_id"?, "vendor"?, "bill_file_id"?, "odometer_km"?, "warranty_months"?, "warranty_km"?, "notes"? }`. Closing a `service` sets its rule's last done to today and this odometer (or the bus's current km). 409 `TICKET_CLOSED`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `GET /admin/fleet/fuel`                                                                                                                          | Fuel log: `vehicle_id`, `from`, `to`, `status` (`approved`, `pending` = added by a driver, `rejected`), `payment_mode`, `reimbursed`, search (station, bus); sort `filled_on`, `amount`, `litres`, `odometer_km`. Each entry has `price_per_litre`, `km_since_last`, `km_per_litre` (full fills only: km since the previous full fill ÷ litres put in since then, part fills included), `is_full`, `status`, `review_note`, `reviewed_by`, `payment_mode`, `reimbursed_at`, `fuel_station`, `price_warning` (price far from the bus's recent average, else null) and `gps_check` `{ odometer_km, gps_km, status: ok\|mismatch\|unknown }` (full fills: km on the odometer against km the GPS tracker recorded on trips since the last full fill). `GET .../insights?vehicle_id=` adds `pending_approvals` and `driver_paid_pending`              |
| `POST` / `PATCH` / `DELETE /admin/fleet/fuel[/{id}]`                                                                                             | `{ "vehicle_id": 1, "filled_on": "2026-11-03", "litres": 60.5, "amount": 5800, "odometer_km": 48213, "is_full"? (true), "payment_mode"? (`cash`, `upi`, `card`, `fuel_card`, `credit`, `driver_paid`), "station_id"? (saved station) or "station"?, "bill_file_id"? (from `POST /files`), "filled_by"? (user id) }`. PATCH takes `reason`, DELETE `?reason=` (kept in the change history). `filled_on` cannot be in the future, `odometer_km` must sit between the fills before and after it, `litres` cannot be more than the bus tank (field errors). 409 `FUEL_DUPLICATE` (same bus, date and odometer), 409 `MONTH_LOCKED`. A full fill whose km/l is more than the low-mileage percent below the bus's normal sends `BUS_LOW_MILEAGE`                                                                                                       |
| `POST /admin/fleet/fuel/{id}/approve` · `/reject` · `/reimburse`                                                                                 | Approve `{ note? }` or reject `{ note }` an entry a driver added (409 `FUEL_NOT_PENDING`); only approved entries count in km/l, reports and budgets; the driver gets `FUEL_ENTRY_REVIEWED`. Reimburse marks a `driver_paid` entry as paid back (409 `NOT_DRIVER_PAID`, `FUEL_NOT_APPROVED`, `ALREADY_REIMBURSED`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `GET/POST/PATCH/DELETE /admin/fleet/schedules[/{id}]`                                                                                            | **Service rules.** List (most urgent first; `vehicle_id`, `status` `ok`/`due_soon`/`overdue`, `category`, search): each rule has `every_km`, `every_months`, `last_done_on`, `last_done_km`, `current_km`, `next_due_on`, `next_due_km`, `days_left`, `km_left`, `status` (whichever of km or date comes first; due soon inside the settings window). POST `{ "vehicle_ids": [1, 2], "category": "engine_oil", "title"?, "every_km"?, "every_months"?, "last_done_on"? (today), "last_done_km"? (current km) }` returns one rule per bus; 409 `SCHEDULE_EXISTS`. `POST .../apply-standard` `{ vehicle_ids? }` adds engine oil 10,000 km or 6 months, tyres 15,000 km, brakes 3 months and general service 6 months where missing → `{ added, buses }`. Every day at 07:00 the office gets `SERVICE_DUE_SOON` / `SERVICE_OVERDUE` once per change |
| `GET/POST/PATCH/DELETE /admin/fleet/expenses[/{id}]`                                                                                             | **Other expenses**: `{ "vehicle_id", "spent_on", "category" (`tyres`, `insurance`, `fitness`, `permit`, `puc`, `road_tax`, `rc`, `speed_governor`, `fire_extinguisher`, `first_aid`, `fine`, `toll`, `parking`, `cleaning`, `other`), "amount", "vendor_id"? or "paid_to"?, "payment_mode"?, "bill_file_id"?, "note"?, "renewed_until"? }`. For a document category `renewed_until` is also saved as the bus's expiry in Vehicle Master. List filters `vehicle_id`, `category`, `payment_mode`, `reimbursed`, `from`, `to`; `/insights`; PATCH takes `reason`, DELETE `?reason=`; `POST .../{id}/reimburse` for driver-paid ones                                                                                                                                                                                                                 |
| `GET/POST/PATCH/DELETE /admin/fleet/vendors[/{id}]`                                                                                              | Saved garages and fuel stations `{ kind: garage\|fuel_station\|other, name, phone?, gst_no?, address?, is_active? }` with `total_spent`. 409 `VENDOR_EXISTS`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `GET /admin/fleet/pre-trip-checks` · `/today` · `/{id}` · `POST /{id}/clear`                                                                     | Drivers' daily checks (`vehicle_id`, `date`, `state` `ok`/`failed`/`blocked`). `/today` lists every active bus with today's check (or null) and `off_road`. Clear `{ note }` lets a bus with a critical failure run (409 `CHECK_NOT_BLOCKED`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `GET /admin/fleet/vehicles/{id}/summary` · `/log` · `/log/xlsx` · `PATCH /plan`                                                                  | **Bus log**: summary (`current_km` and `odometer_source` tracker/entries/none, next service, spend and km/l this month, budget, open tickets, off road); log of fuel, services, repairs, expenses and checks newest first (`type`, `from`, `to`, search, `order`), with an Excel download. Plan `{ tank_litres?, monthly_budget? }`; the first time a month's spend goes over the budget the office gets `BUS_BUDGET_EXCEEDED`                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `GET /admin/fleet/reports/insights` · `costs` · `mileage` · `due` · `spend?group=category\|vendor` · `idle` · `reimbursements` · `{report}/xlsx` | Cards; cost per bus by month (fuel, service, repair, other, km, cost per km and per seat, budget); km/l by month against the bus normal (`low`); services due and documents expiring in 30 days; spend by category or garage; idle fuel (idle minutes ÷ 60 × `idle_litres_per_hour` × the bus's price per litre); driver-paid amounts not yet paid back. `from`/`to` default to the academic year being viewed                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `GET/PATCH /admin/fleet/maintenance-settings`                                                                                                    | `due_soon_km` (500), `due_soon_days` (15), `low_mileage_drop_pct` (20), `price_warning_pct` (15), `idle_litres_per_hour` (2.5), `pre_trip_check_required` (false), `locked_until` (last day of an ended month; entries up to it cannot be added, changed or deleted: 409 `MONTH_LOCKED`; null unlocks)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `GET /admin/fleet/changes?entity&entity_id&vehicle_id`                                                                                           | Change history of fuel, expenses, ticket costs and settings: `action` (`update`, `delete`, `approve`, `reject`, `reimburse`, `lock`), `before`, `after`, `summary`, `note`, `changed_by`, `at`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `GET /admin/transport/trips?date&route_id&vehicle_id&status=ended&flag=`                                                                         | Trip history. Ended trips have `flags` `{ not_boarded, not_alighted }` (the same counts as the checklist; null while running). `flag`: `not_alighted` (a child left marked on the bus), `not_boarded` (a child who was not away and never got on) or `any`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `GET /admin/fleet/trips/{id}/playback?max_points=1500`                                                                                           | Replay: `trip`, `school`, `path` (planned route), `points` `[{ at, lat, lng, speed, heading }]` oldest first (thinned evenly to `max_points`, `sampled` says so), `distance_km`, `duration_seconds`, `max_speed`, `avg_speed`, `stop_arrivals` and `safety_events`. 404 `TRACK_NOT_FOUND`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

**Bus can't run.** Starting a trip is refused with 403 `VEHICLE_OFF_ROAD` while the bus has an open ticket marked off the road, 403 `BUS_CHECK_FAILED` while today's pre-trip check has a critical item (tyres, brakes, doors) not OK and not cleared, and 403 `PRE_TRIP_CHECK_MISSING` when the school requires the check and it is not done. The current km of a bus is the GPS tracker odometer (read every morning at 06:30) or, without one, the highest km typed in fuel, services and checks. The km each trip covered is read from the tracker after the trip, for the fuel cross-check.

When the Telematics service reports a new engine fault code it sends `vehicle.fault` `{ id, type, at, device_id, fault: { code, description, severity }, odometer_km? }`. The bus with that tracker gets a maintenance ticket (`source: obd`, one open ticket per code; retries are stored once) and admins and the transport in-charge get `VEHICLE_FAULT` (push and in-app; `bus`, `code`, `fault`, `severity`).

## Gate passes and visitors

New role **Gate in-charge** (`GATE_INCHARGE`, Staff app; demo 9000000009). Permissions: `gate.view` (see), `gate.operate` (work the gate), `gate.approve` (teachers for their own class, principal, AO, admin), `gate.manage` (office: invite, cancel, blocked list, pickups, settings).

**A gate pass can be checked three ways**, all against the server: scan the **QR** (`qr_token`, signed `TZG1.p.<id>.<version>.<sig>`), type the **4-digit code**, or type the **pass number** (`GP-2026-0042`). Without any of them the gate finds the student (**manual**) and must take a photo of the person and note the ID proof (last 4 only). Green needs: approved, for today, inside `from_time`–`until_time` with `grace_minutes`, not used, parent code entered when needed, student not marked absent. Red verdicts: `not_approved`, `rejected`, `cancelled`, `used`, `expired`, `not_today`, `too_early`, `consent_needed`, `student_absent`, `not_found`. 5 wrong codes in 10 minutes lock code entry for that user (429 `TOO_MANY_TRIES`). Only the parent and the office see `qr_token` and `code`; the gate never does. Releasing before the afternoon attendance adds an approved afternoon half-day leave (attendance and the evening bus show the child away). Both parents get `GATE_RELEASED`; a manual release also tells the office (`GATE_MANUAL_RELEASE`, setting `notify_office_on_manual`).

**Emergency without a pass** (`POST /mobile/teacher/gate/emergency`): for a registered parent (`can_pickup`) or a saved pickup person the class teacher and the office get `GATE_EMERGENCY` and the first answer wins (`PASS_ALREADY_DECIDED`). For anyone else (`pickup.kind = other`, photo required) the parents also get `GATE_CONSENT_NEEDED`; the office cannot approve until a parent agrees (409 `CONSENT_PENDING`); the parent's app then shows a code the parent reads out, and the gate enters it (`POST .../consent-code`) before release. Someone on the blocked list gets 403 `PERSON_BLOCKED` and the office `GATE_BLOCKED_PERSON`. Unanswered after `emergency_wait_minutes` → the gate gets `GATE_NO_ANSWER` (call the office).

**Visitors**: walk-in (photo required by default) waits for the staff member being met (or the office) → `allowed` → in → out; invited visitors get an SMS with a slip number (`VP-2026-0009`) and a 4-digit code and go straight in. Visitors past `expected_until` give the office `VISITOR_OVERSTAY`; anyone still inside at `visitor_checkout_time` is checked out (`check_out_method: auto`).

| Call                                                                                                                   | Use                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/gate/today`                                                                                                | Live board: `counts` (`waiting_release`, `released_today`, `pending_approvals`, `emergencies_waiting`, `manual_today`, `visitors_inside`, `visitors_expected`, `visitors_waiting`, `overstays`, `blocked_today`), `due`, `emergencies`, `inside`, `coming`, `recent` (20 events) |
| `GET /admin/gate/events`                                                                                               | Gate log (every request, decision, check including refused ones, release, visitor in/out): `kind`, `pass_id`, `visit_id`, `from`, `to`, search                                                                                                                                   |
| `GET /admin/gate/report?from&to`                                                                                       | `by_day`, `by_class`, `by_method`, `by_purpose`, `by_hour` (default last 30 days)                                                                                                                                                                                                |
| `GET/PATCH /admin/gate/settings`                                                                                       | `grace_minutes` (30), `emergency_wait_minutes` (10), `visitor_photo_required` (true), `visitor_id_required` (false), `visitor_checkout_time` ("18:00"), `notify_office_on_manual` (true)                                                                                         |
| `GET /admin/gate/passes` · `/xlsx` · `/{id}`                                                                           | List (`from`, `to`, `status`, `source`, `method`, `emergency`, `class_id`, `section_id`, search) and Excel                                                                                                                                                                       |
| `POST /admin/gate/passes`                                                                                              | For a parent who phoned: `{ student_id, pass_date, from_time, until_time?, reason, pass_type?, pickup (optional for visit): { kind, guardian_id? \| authorised_id? \| name, relation, mobile, photo_file_id? }, approve_now? }`                                                  |
| `POST /admin/gate/passes/{id}/decision` · `/cancel`                                                                    | `{ approve, note? }`; cancel a waiting or approved pass                                                                                                                                                                                                                          |
| `GET /admin/gate/students?search=`                                                                                     | Student cards: photo, class, `people` (registered parents and pickup persons with photos), `today_passes`, `absent_today`                                                                                                                                                        |
| `GET/POST /admin/gate/students/{id}/pickups` · `PATCH/DELETE /admin/gate/pickups/{id}`                                 | Authorised pickup persons (up to 6; `valid_until`)                                                                                                                                                                                                                               |
| `GET /admin/gate/visits` · `/xlsx` · `/{id}` · `POST /visits/invite` · `/{id}/decision` · `/{id}/out` · `/{id}/cancel` | Visitor log and office actions                                                                                                                                                                                                                                                   |
| `GET/POST /admin/gate/blocklist` · `PATCH/DELETE /{id}`                                                                | Blocked people (name, mobile, reason)                                                                                                                                                                                                                                            |
| `GET /admin/gate/staff?search=`                                                                                        | Host picker                                                                                                                                                                                                                                                                      |
| `GET /me/visitors` · `POST /me/visitors/{id}/decision`                                                                 | Visitors waiting to meet me: `{ allow, note? }` (any staff, admin web or Staff app)                                                                                                                                                                                              |

**Wings and gate passes**: a new pass goes to the class teacher, the admin, the principal and only the AOs of that student's wing (plus the head AO). A wing AO sees and decides passes of their wings only (`403 OUTSIDE_YOUR_WING`, opening one by id gives `404 GATE_PASS_NOT_FOUND`). A pass still waiting after `office_escalate_minutes` (gate settings, default 30) is sent to the head AO (`GATE_PASS_ESCALATED`) and shows `escalated_to_head_ao: true`; it stays pending and anyone allowed can still decide it.

**Return and overdue.** A pass now goes `approved` → `released` → `returned`. Create calls (admin, Staff app class teacher, parent) accept an optional `expected_return_at` (ISO date-time, after the pass start, else 400 on that field). `POST /admin/gate/passes/{id}/return` and `POST /mobile/teacher/gate/passes/{id}/return` (`gate.operate`, body `{ note? }` up to 255) mark the student back and return the pass; `404 GATE_PASS_NOT_FOUND`, `409 GATE_PASS_NOT_RELEASED` when the pass is not `released`. The parents and the office (ADMIN, PRINCIPAL, AO) get `GATE_PASS_RETURNED`. Every pass now carries `expected_return_at`, `returned_at`, `returned_by` `{ id, name }`, `return_note` and `is_overdue` (released, not back, past `expected_return_at`). The pass list takes `status=returned` and `overdue=true`. Once a released pass is past `expected_return_at` the office gets `GATE_PASS_OVERDUE` once (Staff app only). Board and report counts of released passes include returned ones.

## AO office: wings

A school is split into **wings** (for example Pre-primary LKG–UKG, Primary 1–5, Secondary 6–10, Higher Secondary 11–12). A wing is a grade range (`-1` LKG, `0` UKG, `1` to `12`) or an exact list of classes (`class_ids`, for a school with two boards). A class can be in one wing only (`409 WING_OVERLAP`).

- **Wing AO**: an AO with one or more wings. Everything tied to a class is limited to their wings: student list, every `/admin/students/{id}/…` route, gate passes, the office drill-down. A student outside their wings is `404 STUDENT_NOT_FOUND`.
- **Head AO**: an AO with no wing today. Sees the whole school and the **AO monitor**.
- Cover during leave: an AO's wing can have `valid_from` / `valid_to`; it counts only between those dates.
- Admin and principal are never limited. Permissions: `office.view` (drill-down, student history), `office.wings` (wing setup: admin, principal), `office.monitor` (AO monitor: head AO, principal, admin).

| Call (admin web, `/admin/office`)                                                 | Use                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET me`                                                                          | `is_limited`, `is_head_ao`, `can_monitor`, `wings` I see, `today`                                                                                                                                                                                                                                                                                                                                                                               |
| `GET dashboard`                                                                   | AO home: `attendance` today, `students`, `staff_on_leave` (school), `fees` (`collected_today`, `collected_month`, `due`, `defaulters`, `top_defaulters`), `pending` and the oldest 5 `pending_items`, `exams` (latest published exam per class with `average` and top 3), `alerts` (`low_attendance`, `passes_on_hold`, `health_alerts`), and `aos` (AO cards, only for the head AO, principal, admin; otherwise null). All limited to my wings |
| `GET wings`                                                                       | Wing cards: `range_label`, `aos`, `class_count`, `section_count`, `student_count`, `boys`, `girls`, `attendance` (`sections_marked`, `sections_total`, `present`, `absent`, `percent`), `fee_due`, `pending_gate_passes`; `unassigned_classes` for the head AO                                                                                                                                                                                  |
| `GET wings/{id}/classes`                                                          | Class cards with `class_teachers` and `last_exam_average` (404 `WING_NOT_FOUND`)                                                                                                                                                                                                                                                                                                                                                                |
| `GET classes/{id}/sections`                                                       | Section cards: `class_teacher`, attendance today, `fee_defaulters`, `fee_due`, `last_exam`, `last_exam_average`, top 3 `toppers` (404 `CLASS_NOT_FOUND`)                                                                                                                                                                                                                                                                                        |
| `GET sections/{id}/students`                                                      | Students with `today`, `attendance_percent`, `fee_due`, `fee_status`, `last_exam_percent`, `rank`, `transport`, `flags` (`fee_due`, `low_attendance` below 75%, `health_alert`, `pass_on_hold`). `filter` = `all`, `absent_today`, `fee_due`, `low_attendance`; `sort` = `roll_no`, `name`, `attendance`, `fee_due`, `last_exam`; `search`                                                                                                      |
| `GET students/{id}`                                                               | Full student history: `student`, `current` (class-section, roll, class teacher, wing), `guardians`, `transport`, `flags`, `attendance`, `fees`, `exams` (with `section_rank`, `class_rank`), `years`, `counts`, `health`, `report_card_pdf_path`. Every open is logged for the head AO                                                                                                                                                          |
| `GET students/{id}/documents`                                                     | Documents, view only: `type`, `title`, `status`, `remarks`, `created_at`, `verified_at`, `mime_type`, signed `url` and `thumbnail_url`. Each open is logged                                                                                                                                                                                                                                                                                     |
| `GET students/{id}/timeline`                                                      | Newest first, paged: `admission`, `enrolment`, `attendance`, `leave`, `fee_invoice`, `fee_payment`, `exam`, `gate`, `behaviour`, `achievement`, `transport`, `document`, `library`; `type` filters one kind                                                                                                                                                                                                                                     |
| `GET wing-setup` · `POST wing-setup/wings` · `PATCH/DELETE wing-setup/wings/{id}` | Wings with classes and AOs; add `{ name, from_grade, to_grade, class_ids?, board?, sort_order? }`                                                                                                                                                                                                                                                                                                                                               |
| `PUT wing-setup/aos/{userId}`                                                     | `{ wings: [{ wing_id, valid_from?, valid_to?, note? }] }`; an empty list makes the AO the head AO (404 `AO_NOT_FOUND`)                                                                                                                                                                                                                                                                                                                          |
| `GET monitor`                                                                     | `summary` (pending, fees today and this month, attendance marked, open grievances, `unassigned_wings`) and one card per AO: `last_active_at`, `inactive` (2 days), `pending` (`gate_passes`, `fee_requests`, `leave_requests`, `grievances`, `total`, `overdue`: 24 hours, or a gate pass past its escalation time), `fees_collected_today`/`_month`, `fee_due`, `attendance`, `flags`. A wing AO gets 403 `HEAD_AO_ONLY`                       |
| `GET monitor/aos/{userId}` · `POST …/remind`                                      | One AO: `pending` (oldest first, `age_hours`) and the latest 60 actions; Remind pushes `OFFICE_REMINDER` (409 `NOTHING_PENDING`)                                                                                                                                                                                                                                                                                                                |

**Office app (Flutter, role AO)**: `GET /mobile/office/home` (`me`, `wings`, `pending_gate_passes`), `GET /mobile/office/banner` (`date`, `banners[]`: holiday, check-in pending, unread notifications, school banners), `GET /mobile/office/dashboard` (same as above), `GET /mobile/office/students/{id}/documents`, `GET /mobile/office/students/{id}/report-card/pdf` (`term_id`/`exam_id` optional; the student response gives it as `report_card_pdf_path`), `GET /mobile/office/wings/{id}/classes`, `/classes/{id}/sections`, `/sections/{id}/students`, `/students/{id}`, `/students/{id}/timeline` (same shapes as above), `GET /mobile/office/gate-passes` (waiting in my wings), `GET /mobile/office/gate-passes/{id}`, `POST /mobile/office/gate-passes/{id}/decision` `{ approve, note? }` (first answer wins with the class teacher: 409 `PASS_ALREADY_DECIDED`). Pushes for the AO carry `role: "office"`. Swagger: `/api/docs/mobile/office`.


### Principal approvals and emergency broadcasts (Office app)

The Principal signs in to the Office app (`apps: ["office"]`) and sees the whole school on every `/mobile/office/*` route, like the head AO.

| Call | Use |
| --- | --- |
| `GET /mobile/principal/approvals` | `{ total, kinds: [{ kind, label, count }] }` for the kinds I may approve: `staff_leave` (`leave.approve`), `fee_request` (`fees.approve`), `expense` (`accounts.approve`), `gate_pass` (`gate.approve`), `inventory` (`inventory.approve`), `diary` (`diary.moderate`), `quiz` (`exams.manage`) |
| `GET /mobile/principal/approvals/{kind}?page=&limit=` | Waiting items, oldest first: `{ id, kind, title, subtitle, requested_by, requested_at, amount, status }`. 403 `APPROVAL_NOT_ALLOWED` |
| `POST /mobile/principal/approvals/{kind}/{id}/approve` | `{ note? }` → `{ kind, id, status }`. Same rules as the admin web; a leave approved by an HOD moves on as `pending_principal` |
| `POST /mobile/principal/approvals/{kind}/{id}/reject` | `{ reason }` 3–255 characters → `{ kind, id, status }` |
| `GET /mobile/principal/emergency-broadcasts/templates` · `POST …/preview` · `POST /mobile/principal/emergency-broadcasts` | Raise a broadcast (`emergency.send`); same body as the admin web. Without `emergency.approve` a whole-school or SMS broadcast waits as `pending_approval` |
| `GET /mobile/principal/emergency-broadcasts?status=pending_approval` · `GET …/{id}` | Broadcasts (`emergency.view`) |
| `POST /mobile/principal/emergency-broadcasts/{id}/approve` · `…/reject` | `emergency.approve`; reject needs `note`. 409 `NOT_PENDING_APPROVAL` |

Both families allow the roles Principal and AO; each action also needs its permission.

## Community and identity (students and staff)

Students and staff carry the same optional fields. Send them on `POST/PATCH /admin/students` and `POST/PATCH /admin/staff`; every field is optional, `null` or an empty string clears it, and leaving a field out keeps it.

| Field | Rule |
| --- | --- |
| `community` | `oc`, `bc`, `bcm`, `mbc`, `dnc`, `sc`, `sca`, `st` (case does not matter on input; labels OC, BC, BCM, MBC, DNC, SC, SCA, ST) |
| `caste` | text, up to 80 |
| `religion` | `hindu`, `muslim`, `christian`, `sikh`, `jain`, `buddhist`, `other` |
| `nationality`, `mother_tongue` | text, up to 40 (the forms suggest Indian and Tamil) |
| `community_certificate_no` | text, up to 40 |
| `aadhaar_no` | input only: 12 digits starting 2 to 9, spaces or dashes allowed. Stored encrypted; responses carry `aadhaar_masked` (`XXXX0123`) |

Responses: `GET /admin/students/{id}`, `GET /admin/staff/{id}`, `GET /admin|mobile/office/students/{id}` (`student`) `GET /me/staff/profile`, `GET /mobile/teacher/profile` and the parent's `GET /mobile/parent/children/{id}/identity` (read-only, own child only) return `community`, `caste`, `religion`, `nationality`, `mother_tongue`, `community_certificate_no`, `aadhaar_masked`. Lists do not.

- `GET /admin/students?community=bc&religion=hindu` filters the student list.
- `GET /admin/students/community-summary?class_id=` (`students.view`): active students this year, `{ total, not_recorded, items: [{ community, label, total, boys, girls }] }`, every community in the fixed order.
- `GET /admin/students/{id}/aadhaar` and `GET /admin/staff/{id}/aadhaar` return `{ aadhaar_no }` in full; they need the `identity.aadhaar` permission (school admin by default).

## My staff profile (any staff: teacher, AO, office)

Shared `/me/staff/*` routes (Swagger tag `Me · Staff profile`, in both docs). 404 `STAFF_NOT_FOUND` when the user has no staff record.

| Call                                                               | Use                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET profile` · `PATCH profile`                                    | Profile with `photo_url` and `editable`. The person can change only `photo_file_id` (upload with `POST /files`, image only), `email`, `language`, `address`, `emergency_contact_name`, `emergency_contact_mobile`; anything else is 400 |
| `GET/POST qualifications` · `PATCH/DELETE qualifications/{id}`     | Own education: `degree`, `specialization`, `institution`, `year_completed`; each call returns the full list                                                                                                                             |
| `GET/POST documents` · `DELETE documents/{id}`                     | Own documents `{ type, title?, file_id }` (the file must be uploaded from the same account, else 400 on `file_id`); new ones are `pending` until the office checks them; a checked one cannot be removed (409 `DOCUMENT_ALREADY_CHECKED`)                                                                        |
| `GET bank` · `POST bank/reveal`                                    | Accounts with `account_masked` / `pan_masked` and `account_no`/`pan` null; reveal (the View button) returns them in full and is logged. Only the office changes bank details                                                            |
| `GET/POST check-in`, `POST check-out`, `GET attendance?month=`     | Same as the teacher app                                                                                                                                                                                                                 |
| `GET/POST missed-punches`, `POST missed-punches/{id}/cancel` | Forgot to check in or out: `{ date, check_in_time?, check_out_time?, reason }` (`HH:mm` school time, at least one; date within the last 30 days, not in the future; check-out after check-in). One open request per day (409 `MISSED_PUNCH_PENDING`); 404 `NOT_STAFF`. See **Missed punches** below |
| `GET leave-balances`, `GET/POST leaves`, `POST leaves/{id}/cancel` | Same as the teacher app                                                                                                                                                                                                                 |

Payslips: `GET /me/payslips`.


### Incident kinds on the SOS button (Driver app)

`POST /mobile/driver/sos` also takes `kind`: `sos` (default), `child_unwell` or `accident`. All three are one family: they share the active-SOS poll, the 15 s location call, cancel, acknowledge and resolve, and show in the alerts centre (filter `kind=child_unwell` or `emergency=true`) and in `sos_active`. A press of the same kind within 2 minutes returns the same alert; a different kind raises a new one. Show `kind_label` ("SOS", "Child unwell", "Accident") on the red banner. 400 `VALIDATION_FAILED` for any other kind.

### Bus change request (Parent app and admin web)

A parent asks to start, change or stop the school bus for a child; the office decides in Transport.

| Call | Use |
| --- | --- |
| `GET /mobile/parent/children/{id}/bus/change-requests/options` | Active routes with `stops` (`id`, `name`, `pickup_time`, `drop_time`) for the form pickers |
| `GET /mobile/parent/children/{id}/bus/change-requests` | My requests for this child, newest first (last 20) |
| `POST /mobile/parent/children/{id}/bus/change-requests` | `{ request_type: join|change|stop, route_id?, stop_id?, drop_stop_id?, mode?, reason }`. join: child has no bus; change: new route or stop; stop: stop using the bus. One open request per child. 409 `ALREADY_ON_BUS`, `NO_BUS_ASSIGNED`, `CHANGE_REQUEST_PENDING`; 400 for a missing route or stop |
| `POST /mobile/parent/children/{id}/bus/change-requests/{requestId}/cancel` | Withdraw a waiting request. 409 `CHANGE_REQUEST_CLOSED` |
| `GET /admin/transport/change-requests` · `/insights` | List (`fleet.view`; filter `status`, search student name or admission number) and `{ pending, approved_recent, rejected_recent }` |
| `POST /admin/transport/change-requests/{id}/approve` | `{ note? }` (`fleet.manage`). Runs the normal assign or remove rules, so 409 `BUS_FULL` and the route errors can come back and the request stays pending. The parent is told |
| `POST /admin/transport/change-requests/{id}/reject` | `{ note }` 3–255 characters (`fleet.manage`). The parent is told |

Row: `{ id, student_id, student_name, class_section, request_type, from { route_id, route_name, stop_id, stop_name }, to, drop_stop_name, mode, reason, status (pending, approved, rejected, cancelled), requested_by, decided_by, decided_at, decision_note, created_at }`. Push: `TRANSPORT_CHANGE_REQUESTED` to the admin and transport in-charge, `TRANSPORT_CHANGE_DECIDED` to the parents.

### Syllabus, lesson plans and study materials (Staff and Parent apps)

Staff app (Module 3), roles Teacher, HOD, Principal; a teacher works only on the classes and subjects assigned to them (403 `NOT_YOUR_SUBJECT`, `NOT_YOUR_SECTION`):

| Call | Use |
| --- | --- |
| `GET /mobile/teacher/academics/syllabus?subject_id=` | Units of my classes and subjects this year with `completion_percentage` |
| `PATCH /mobile/teacher/academics/syllabus/{id}/progress` | `{ completion_percentage: 0-100 }`; 100 marks the unit completed |
| `GET/POST /mobile/teacher/academics/lesson-plans` | Mine, newest date first (filter `section_id`, `subject_id`, `unit_id`). POST `{ unit_id, section_id, planned_date, topic, learning_objectives?, teaching_aid?, homework_assigned?, status?: draft|submitted }` |
| `PATCH/DELETE /mobile/teacher/academics/lesson-plans/{id}` | Edit, submit, or (after the school approves) mark `completed`. Delete only draft or submitted plans. 409 `PLAN_LOCKED`, `PLAN_NOT_APPROVED` |
| `GET/POST /mobile/teacher/academics/study-materials` · `DELETE .../{id}` | Share `{ class_id, subject_id, section_id?, unit_id?, title, description?, material_type?, file_id? (own upload from POST /files) or external_url? }`; only the uploader deletes (403 `NOT_YOUR_MATERIAL`) |

Parent app (Module 3), read-only for my child's class: `GET /mobile/parent/children/{id}/academics/syllabus`, `/lesson-plans` (only plans the school has approved or the teacher completed) and `/study-materials` (class-wide ones and those for my child's section); filters `subject_id`, `unit_id`. The school still creates units and approves plans in the admin web (`/admin/academics/*`).

### Office app shells: Accountant, Librarian, Store keeper

These roles open the Office app (`GET /me` gives `mobile_apps: ['office']`) but have no access to `/mobile/office/*` or `/mobile/principal/*` (AO and Principal only). The Transport in-charge tab uses `/mobile/transport/*` (`GET live`, `GET sos`). Each call needs the role and the permission shown.

| Call | Use |
| --- | --- |
| `GET /mobile/accountant/home` (`fees.view`) | `{ academic_year, today, outstanding, overdue_amount, students_overdue, pending_requests }` |
| `GET /mobile/accountant/collection/today?mine=` | Collection today: `receipts`, `fees`, `advance`, `library_fines`, `refunds`, `net`, `cash_in_hand`, `by_mode[]`, `latest_receipts[]`; `mine=true` counts only what I received |
| `GET /mobile/accountant/receipts` · `/dues` | Payments list (from, to, search, mode, status) and the defaulters report |
| `GET /mobile/librarian/home` (`library.view`) | Counts: issued_today, returned_today, due_today, overdue, on_loan, due_soon, lost, running_fines, follow_ups_due |
| `GET /mobile/librarian/copies/lookup?code=` · `/members/lookup?code=` | Scan a book (barcode or accession number; 404 `COPY_NOT_FOUND`) or a member (card, ID card QR, admission or employee number, staff mobile) |
| `GET /mobile/librarian/loans?state=due_today|overdue|on_loan|due_soon` | Paginated loans |
| `POST /mobile/librarian/issues` · `/returns` | `{ member_id, codes[], due_date?, purpose?, section_id?, remarks? }` (all or nothing; admin error codes) and `{ items: [{ code, condition?, damage_fine?, remarks? }] }` |
| `GET /mobile/store/home` (`inventory.view`) · `/stores` · `/items?search=&low=&store_id=` · `/requisitions?status=` | Stock summary with low items, stores, items and requisitions |
| `GET /mobile/store/items/lookup?code=` | Scan an item: its `code` is the barcode; 404 `ITEM_NOT_FOUND` |
| `POST /mobile/store/receipts` · `/issues` (`inventory.stock`) | `{ store_id, vendor_id?, invoice_no?, received_on?, lines: [{ code, quantity, rate }] }` and `{ store_id, department_id|user_id|section_id, purpose, lines: [{ code, quantity }] }` |

### Missed punches

A staff member who forgot to check in or out asks from the app (`/me/staff/missed-punches`, above). The office decides on the web in Staff attendance:

| Call | Use |
| --- | --- |
| `GET /admin/staff-attendance/missed-punches` | List (`attendance.view`). Filter `status` (`pending`, `approved`, `rejected`, `cancelled`); search name or mobile; sort `created_at` (default) or `date` |
| `GET /admin/staff-attendance/missed-punches/insights` | `{ pending, approved_recent, rejected_recent }` (last 30 days) |
| `POST /admin/staff-attendance/missed-punches/{id}/approve` | `{ note? }` (`attendance.manage`). Writes the times into that day's staff attendance as a manual mark (`late` or `present` from the check-in time against the reporting time; a check-out alone keeps the day's status, or `present` if it was absent) |
| `POST /admin/staff-attendance/missed-punches/{id}/reject` | `{ note }` 3–255 characters (`attendance.manage`) |

Row: `{ id, staff { id, name }, department, date, check_in_time, check_out_time, reason, status, decided_by, decided_at, decision_note, created_at }`. Errors: 409 `MISSED_PUNCH_NOT_PENDING`, 403 `OWN_REQUEST`, 404 `MISSED_PUNCH_NOT_FOUND`. Push: `STAFF_MISSED_PUNCH_REQUESTED` to admin and principal; `STAFF_MISSED_PUNCH_APPROVED` / `STAFF_MISSED_PUNCH_REJECTED` to the staff member.

## Class performance, special classes and extra classes

| Call                                                                          | What it gives                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/performance/classes?exam_id=&class_id=`                           | Class-wise report: for each section `average_percent`, `pass_percent`, `fail_percent`, `attendance_percent` (this academic year) and `below_average`, plus school `totals`. Without `exam_id` every published exam of the year counts                                                                                      |
| `GET /admin/performance/sections/{id}/below-average?band=&below=&from=&to=`   | Students to pick, lowest first, with `gap` (points below the class average), `weak_subjects`, `attendance_percent` and the classes they already attend. `band=below` (default): under the class average or under `below` %. `band=average`: within 10 points of the class average. `band=range`: between `from` and `to` % |
| `GET/POST /admin/special-classes`, `PATCH/DELETE /admin/special-classes/{id}` | See below. Filter the list with `section_id` (who in a class has one) or `teacher_user_id` (a teacher's profile)                                                                                                                                                                                                           |
| `GET/PUT /admin/special-classes/settings`                                     | `class_ids`: classes that can have a whole-class special class; `null` = every class                                                                                                                                                                                                                                       |
| `GET/PUT /admin/special-classes/{id}/attendance?date=`                        | Attendance of the class for a date; students not sent stay present                                                                                                                                                                                                                                                         |
| `GET /mobile/teacher/special-classes`                                         | Staff app: classes I take                                                                                                                                                                                                                                                                                                  |
| `GET /mobile/teacher/special-classes/sections/{sectionId}`                    | Staff app: who in my section has a special or extra class                                                                                                                                                                                                                                                                  |
| `GET/PUT /mobile/teacher/special-classes/{id}/attendance`                     | Staff app: take attendance (only the teacher of that class, else 403 `NOT_YOUR_SPECIAL_CLASS`)                                                                                                                                                                                                                             |
| `GET /mobile/parent/children/{id}/special-classes`                            | Parent app: classes the child attends, with `attendance` (days, present, absent, late, percent)                                                                                                                                                                                                                            |

**Kinds.** `kind=extra`: only `student_ids` (for example below-average or average students). `kind=special`: the whole section, including students who join later; only for classes turned on in the settings (`400 CLASS_NOT_ALLOWED`).

**Timing.** `timing=period`: one bell-schedule period every week (`day_of_week`, `period_no`); the students miss that period and it counts toward the teacher's weekly limit. `timing=extra_time`: its own `start_time` and `end_time` on the chosen `days` (0 = Sunday … 6 = Saturday) between `start_date` and `end_date` (no days = that one date). It may be before or after school, in a break or lunch, or on a Sunday or holiday (`day_part` full / morning / afternoon / custom is a label for people); it does not count toward the weekly limit. `when` is a ready line such as "every Mon, Wed, 4:00 PM – 5:00 PM, 1 Dec to 28 Feb".

**Special class slots in the bell schedule.** `PUT /admin/timetable/periods` rows may set `is_special: true` (for example "Special class" 15:55–16:40 after the last period, with a "Special class break" before it as a normal break). A special slot is not a teaching period: it has no `period_no`, is not counted in attendance, workload or the teacher's limit, and is left out of the Staff and Parent app day timetables. The admin timetable builder shows it as its own column where extra-time special classes are added. `section_ids` on a special slot limits it to those sections (null = every section).

**Checks.** `409 DURING_CLASS_TIME` (extra time overlaps a teaching period on a school day), `TEACHER_CLASH` (the teacher has another class, regular or special, then), `STUDENT_CLASH`, `SPECIAL_CLASS_CLASH` (two period classes in one section), `TEACHER_OVER_LIMIT` (period classes only).

**Notifications.** Created: the teacher gets `SPECIAL_CLASS_ASSIGNED`, parents `SPECIAL_CLASS_ADDED`. Changed time or title: `SPECIAL_CLASS_CHANGED`; new students' parents get `ADDED`, removed students' parents and a replaced teacher get `SPECIAL_CLASS_CANCELLED`. Stopped: everyone gets `SPECIAL_CLASS_CANCELLED`. Absent in the class today: parents get `SPECIAL_CLASS_ABSENT`.

**Class-wise holidays.** `POST/PATCH /admin/holidays` take `class_ids` (null = whole school); each holiday returns `whole_school` and `classes`. On those days attendance is not expected from those classes (the board shows `holiday` on the section, it is not counted as missed or as a working day in reports), and their timetable is empty in the Staff app. Parents see them in `GET /mobile/parent/children/{id}/holidays`, teachers in their holiday list when the class is one they teach. Special and extra classes can still be held on those days.

## Exams, marks and ranking

Grades (CBSE-like, on the percentage): A1 91+, A2 81+, B1 71+, B2 61+, C1 51+, C2 41+, D 33+, E below. A student fails with any subject below its pass marks or absent. `percent` has one decimal. Ranks use competition ranking on the total (1, 2, 2, 4): equal totals share a rank. A student with any mark not entered is `incomplete`, has `percent`, `grade` and ranks `null`, and is not ranked. `result` is `pass`, `fail` or `incomplete`.

### Staff app (Teacher, HOD, Principal)

| Call                                                                     | Screen                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/teacher/exams`                                              | Exams this year with my sections and the subjects I can enter (class teacher: every subject), each with `entered` / `total`                                                                                                                                                                                         |
| `GET /mobile/teacher/exams/{id}/sections/{sectionId}/marks?subject_id=4` | Marks sheet in roll order: `marks`, `is_absent`, `entered`; `editable` is false once results are published                                                                                                                                                                                                          |
| `PUT /mobile/teacher/exams/{id}/sections/{sectionId}/marks?subject_id=4` | `{ "items": [{ "student_id": 12, "marks": 78.5, "is_absent": false }] }`. Marks 0 to max marks; `is_absent: true` saves an absence; `marks: null` with `is_absent: false` clears. Some or all students. `400 VALIDATION_FAILED` with `errors[].field` `items.N.marks`; `403 NOT_YOUR_SUBJECT`; `409 EXAM_PUBLISHED` |
| `GET /mobile/teacher/sections/{id}/ranking?exam_id=1`                    | Students by rank. Without `exam_id`: the latest published exam of the section's class; `exam` is `null` when there is none                                                                                                                                                                                          |

```json
{
  "exam": {
    "id": 1,
    "name": "Quarterly exam",
    "status": "published",
    "start_date": "2026-09-14",
    "end_date": "2026-09-24",
    "published_at": "2026-10-03T10:30:00.000+05:30"
  },
  "section": { "id": 8, "name": "6 - A", "class_id": 8, "class_name": "6", "section_name": "A" },
  "rows": [
    {
      "rank": 1,
      "student_id": 12,
      "full_name": "Janani Bala",
      "roll_no": 7,
      "total": 629,
      "max_total": 700,
      "percent": 89.9,
      "grade": "A2",
      "result": "pass",
      "class_rank": 2
    },
    {
      "rank": 6,
      "student_id": 8,
      "full_name": "Bharath Kumar",
      "roll_no": 2,
      "total": 465,
      "max_total": 700,
      "percent": 66.4,
      "grade": "B2",
      "result": "pass",
      "class_rank": 10
    },
    {
      "rank": 6,
      "student_id": 9,
      "full_name": "Dharshini Ravi",
      "roll_no": 4,
      "total": 465,
      "max_total": 700,
      "percent": 66.4,
      "grade": "B2",
      "result": "pass",
      "class_rank": 10
    }
  ]
}
```

### Parent app

`GET /mobile/parent/children/{id}/exams` is the parent's one list of exams, newest first: `id`, `name`, `start_date`, `end_date`, `phase` (`upcoming`, `ongoing`, `awaiting_results`, `results_published`), `hall_ticket_available` (true before and during the exam only), `schedule[]` (`subject`, `code`, `exam_date`, `max_marks`) and `result` (same shape as `/results`, null until published). The app shows this instead of two separate lists: hall ticket and timetable while the exam is ahead, the result once published. `GET .../exams/{examId}/hall-ticket` returns the hall ticket.

`GET /mobile/parent/children/{id}/results` lists the child's published results, newest first: `exam`, `class_name`, `section_name`, `total`, `max_total`, `percent`, `grade`, `result`, `section_rank` of `section_size`, `class_rank` of `class_size`, and `subjects[]` with `name`, `code`, `max_marks`, `pass_marks`, `marks`, `is_absent`, `passed`. When the school publishes results the parent gets `RESULT_PUBLISHED` (push and in-app; `exam`, `student`, `percent`, `grade`, `rank` like `2/15`).

### Admin web

`/admin/exams` (list, create with `class_ids`, `PATCH`, `DELETE` draft only), `/admin/exams/{id}/subjects` (`GET`, `PUT` the full list of papers), `/admin/exams/{id}/sections/{sectionId}/marks?subject_id=` (`GET`, `PUT`), `/admin/exams/{id}/sections/{sectionId}/results`, `/admin/exams/{id}/classes/{classId}/toppers?limit=3`, `/admin/exams/{id}/toppers` (top 3 of every class), `POST /admin/exams/{id}/publish` and `/admin/students/{id}/results`. Permissions `exams.view` (Principal, AO) and `exams.manage` (AO).

### Report card

One marksheet for a student built from the **published** exams of an academic year.

| Call                                               | Who          | Returns                                                                                               |
| -------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------- |
| `GET /admin/students/{id}/report-card`             | `exams.view` | Report card JSON                                                                                      |
| `GET /admin/students/{id}/report-card/pdf`         | `exams.view` | A4 PDF (inline, for print)                                                                            |
| `GET /admin/report-cards/sections/{sectionId}/pdf` | `exams.view` | One PDF with a page per student, roll-number order; students without results in the scope are skipped |
| `GET /mobile/parent/children/{id}/report-card`     | Parent       | Report card JSON                                                                                      |
| `GET /mobile/parent/children/{id}/report-card/pdf` | Parent       | A4 PDF (download)                                                                                     |

Query (all optional): `academic_year_id` (default: the current year, else the latest enrollment), then **one** scope: nothing = the whole year with every term side by side, `term_id` = only that term, `exam_id` = only that exam (wins over `term_id`). The section PDF takes `term_id` / `exam_id` only (the section fixes the year).

- `terms[]` groups the columns: `{ term_id, name, exam_ids }`. Exams without a term come last under "Other exams".
- `columns[]`: one per exam in order, with `total`, `max_total`, `percent`, `grade`, `result`, `section_rank`/`section_size`, `class_rank`/`class_size`, and `common_max` (the max marks when every paper has the same, for the header "Quarterly exam (100)").
- `subjects[]`: languages first, then theory, practical and activity, each by name. `cells[]` has one entry per column (`null` when the subject was not in that exam; `passed: null` when marks are not entered). The row's `total`, `max_total`, `percent`, `grade` add up every exam; `passed` is false when the total is below the sum of the pass marks.
- `overall`: totals of the complete exams. `result` is `fail` only when a subject's combined total is below its combined pass marks, so one weak unit test does not fail the year.
- `attendance`: daily attendance (period 0) in `scope.from`–`scope.to` (term or year dates, never after today). `late` counts as present, `half_day` as half.
- `remarks` (from the overall percentage), `grade_scale`, `options` (`academic_years`, `terms`, `exams` for the pickers) and `pdf_path`.

Errors: `404 STUDENT_NOT_FOUND`, `ENROLLMENT_NOT_FOUND`, `TERM_NOT_FOUND`, `EXAM_NOT_FOUND`, `SECTION_NOT_FOUND`, `CHILD_NOT_FOUND`; the PDFs give `404 NO_PUBLISHED_RESULTS` when there is nothing to print.

## Online tests and quizzes (3.7)

LMS computer-based MCQ quizzes created by subject teachers, approved by principal/admin, scheduled with live countdown timers, auto-submitted on timeout, and instantly graded.

| Call                                                        | Role                   | Use                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/quizzes`                                        | Admin (`exams.view`)   | List all quizzes (`pass_marks` and `pass_percentage` are null when the teacher set no pass mark; `attempts_count`). Each item has `class`, `section`, `subject`, `teacher` and `approved_by` as `{ id, name }`, `pass_percentage`, `questions_count` and `rejection_reason`                                    |
| `GET /admin/quizzes/{id}`                                   | Admin (`exams.view`)   | Same shape plus `questions[]`: `sequence`, `question_type` (`single_choice`, `multiple_choice`, `true_false`), `options`, `correct_option` (keys joined by comma for multiple choice), `explanation`, `marks`                                                                                                  |
| `PUT /admin/quizzes/{id}`                                   | Admin (`exams.manage`) | Edit quiz settings, duration, schedule, and question bank                                                                                                                                                                                                                                                      |
| `POST /admin/quizzes/{id}/approve`                          | Admin (`exams.manage`) | Approve quiz draft and dispatch `QUIZ_SCHEDULED` push & SMS alerts to parents                                                                                                                                                                                                                                  |
| `POST /admin/quizzes/{id}/reject`                           | Admin (`exams.manage`) | Reject quiz with feedback comments returned to the creator                                                                                                                                                                                                                                                     |
| `GET /admin/quizzes/{id}/analytics`                         | Admin (`exams.view`)   | Summary metrics (average score, pass rate, completion rate) and per-question accuracy                                                                                                                                                                                                                          |
| `GET /mobile/teacher/quizzes`                               | Teacher                | List quizzes authored by the authenticated teacher                                                                                                                                                                                                                                                             |
| `GET /mobile/teacher/quizzes/{id}`                          | Teacher                | Get quiz details and questions for the author                                                                                                                                                                                                                                                                  |
| `POST /mobile/teacher/quizzes`                              | Teacher                | Create MCQ quiz draft (`academic_year_id` optional, defaults to the current year; question fields `question_text`, `options[{key,text}]`, `correct_option`, `explanation`, `marks`, `sequence`; no `pass_percentage`, use `pass_marks`). Parents only see quizzes after submit-for-approval and admin approval |
| `PUT /mobile/teacher/quizzes/{id}`                          | Teacher                | Update draft or rejected quiz                                                                                                                                                                                                                                                                                  |
| `POST /mobile/teacher/quizzes/{id}/submit-for-approval`     | Teacher                | Submit draft quiz to principal/admin for review (`pending_approval`)                                                                                                                                                                                                                                           |
| `DELETE /mobile/teacher/quizzes/{id}`                       | Teacher                | Delete draft or rejected quiz                                                                                                                                                                                                                                                                                  |
| `GET /mobile/parent/children/{id}/quizzes`                  | Parent                 | List available, live, and completed quizzes for student's class and section                                                                                                                                                                                                                                    |
| `POST /mobile/parent/children/{id}/quizzes/{quizId}/start`  | Parent                 | Start quiz session; calculates remaining seconds and delivers questions without answer keys                                                                                                                                                                                                                    |
| `POST /mobile/parent/children/{id}/quizzes/{quizId}/submit` | Parent                 | Submit answers; automatically scores test, sets pass/fail, and notifies parents                                                                                                                                                                                                                                |
| `GET /mobile/parent/children/{id}/quizzes/{quizId}/result`  | Parent                 | Instant score report, pass/fail badge, and question-by-question review with solutions and teacher explanations                                                                                                                                                                                                 |

## App banners (image banners on the home screen)

The school office posts image banners (events, holidays, notices) in the admin web under Communication → App banners: image, title, short message, which app (`all`, `staff`, `parents`), first and last day, optional link and order. Only live banners (active and today between the dates) reach the apps, at most 5.

| Call                         | Use                                                                                                                                                                                                 |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/teacher/banner` | Alerts first, then the school banners with `code: "SCHOOL_BANNER"`, `image_url`, `thumbnail_url` and `action` (`link` with `params.url`, or `home`)                                                 |
| `GET /mobile/parent/banner`  | Holiday, unread notification alerts (`UNREAD_ALERTS`) and school banners for parents, same item shape                                                                                             |
| `/admin/app-banners`         | List (filters `state` live/scheduled/ended/paused, `audience`, search), `insights`, add, edit (`is_active: false` pauses), delete. Upload the image first with `POST /files` (purpose `app_banner`) |

Image links are signed and expire in about an hour, so take them from a fresh call instead of caching them.

## Sports and activities

Students are ranked by activities too, not only by marks. Every achievement has `result` (`winner`, `runner_up`, `third_place`, `participated` = took part, no win), `event_scope` (`sports_day`, `in_school`, `inter_school`, `out_of_school`), `venue_type` (`indoor`/`outdoor`, required for `category: "sports"`), `participation` (`individual`/`team` with `team_name`), `prize_received` (what the event gave), `school_reward` (what the school gave) and `points`.

Points = level (class 1, school 2, zone 3, district 5, state 8, national 12, international 15) × result (winner 4, runner-up 3, third 2, took part 1). A district winner scores 20.

| Call                                                  | Use                                                                                                                                                                                                       |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/achievements/leaderboard?category=sports` | Students ranked by points (`non_academic` = every activity except academic). Filters `class_id`, `section_id`, `from`, `to` (default: current academic year). Equal points share a rank                   |
| `GET /admin/achievements`                             | Every achievement in the school with filters: `category`, `level`, `result` (or `podium`), `event_scope`, `venue_type`, `participation`, `outside_school`, `district_or_above`, class and section, search |
| `GET /admin/achievements/insights`                    | Counts: total, sports, wins, outside school, district and above, students                                                                                                                                 |
| `GET /mobile/teacher/sections/{id}/activity-ranking`  | Same ranking for one of my sections                                                                                                                                                                       |

## Fees and payment status

A student's fee `status` is one of:

| `status`      | Meaning                                                                  |
| ------------- | ------------------------------------------------------------------------ |
| `paid`        | Nothing left to pay (also when nothing is billed yet; `total` is then 0) |
| `partly_paid` | Something is paid, a balance is left, nothing is past its due date       |
| `due`         | A balance is left, nothing is paid, nothing is past its due date         |
| `overdue`     | Some balance is past its due date (the due date itself is not overdue)   |

Every fee summary also has `total`, `paid`, `balance`, `overdue_amount`, `next_due_date` (the next unpaid due date, or the oldest overdue one) and `last_payment` `{ date, amount }` or `null`. Invoices have `status` `unpaid`, `partly_paid`, `paid` or `cancelled`, plus `is_overdue` and `days_overdue`. Amounts are rupees as numbers with up to 2 decimals.

### Staff app (class teacher, read-only)

| Call                                     | Screen                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/teacher/sections/{id}/fees` | Section roster with each student's fee `status`, `balance`, `next_due_date`, `overdue_amount`, `last_payment`, plus `counts` per status. Only the class teacher of the section; others get `403 NOT_CLASS_TEACHER`                                                                                               |
| `GET /mobile/teacher/students/{id}/fees` | One student's summary with invoices and payments (same shape as the parent call). Amounts, due dates and statuses only: `discount_reason`, `cancel_reason`, `benefits`, `refunds` and `pending_requests` are empty, and payments have no `reference`, `notes`, `received_by`, `reversed_by` or `reversal_reason` |

```json
{
  "section_id": 8,
  "class_section": "6 - A",
  "counts": { "paid": 2, "partly_paid": 3, "due": 2, "overdue": 2 },
  "overdue_amount": 25440,
  "students": [
    {
      "student_id": 10,
      "full_name": "Gowtham Raja",
      "admission_no": "TZMS-2026-0002",
      "roll_no": 5,
      "photo_file_id": null,
      "status": "overdue",
      "total": 32400,
      "paid": 0,
      "balance": 32400,
      "overdue_amount": 18400,
      "next_due_date": "2026-10-03",
      "last_payment": null
    }
  ]
}
```

### Parent app

| Call                                                               | Screen                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /mobile/parent/children/{id}/fees`                            | Fee card and history: status, totals, `invoices` (each with `lines` such as tuition, books and transport, and its `payments`), every `payment` newest first, and `upcoming[]` (`{ installment, due_date, amount, lines[{ head_name, amount }] }`: installments in this year's fee plan that are not billed yet (a cancelled invoice counts as billed) and not past their due date, soonest first; the amount is an estimate from the plan and the bus fee, before concessions) |
| `GET /mobile/parent/children/{id}/fees/receipts/{paymentId}`       | Receipt PDF (`Content-Disposition: attachment`)                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `GET /mobile/parent/children/{id}/fees/refunds/{refundId}/receipt` | Refund receipt PDF (`id` from `refunds[]` on the invoice); 404 `REFUND_NOT_FOUND` for another child's refund                                                                                                                                                                                                                                                                                                                                                                   |
| `GET /mobile/parent/children/{id}/fees/invoices/{invoiceId}/pdf`   | Invoice PDF of a fee or fine (`Content-Disposition: attachment`); 404 `INVOICE_NOT_FOUND` for another child's invoice                                                                                                                                                                                                                                                                                                                                                          |

Invoice lines have `kind`: `plan`, `transport` (the bus fee) or `transport_adjustment` (a credit or extra charge after a bus change on an already paid invoice). Parents get `TRANSPORT_FEE_UPDATED` when an unpaid invoice changes because the child's bus stop changed. Parents get `FEE_DUE` (category `fees`) when the school raises an invoice, `FEE_DUE_SOON` at 08:00 once per invoice when it falls due within `reminder_days` (fee settings, default 3, 0 = off; again after an approved due-date change; `when` = today / tomorrow / in N days), `FEE_OVERDUE` at 08:00 for each overdue invoice, at most once every 7 days, and `FEE_PAYMENT_RECEIVED` when a payment is recorded at the counter or paid online (`amount`, `date`, `mode`, `receipt_no`, `balance` = everything the child still owes; push only). SMS is sent only if the push does not reach the phone.

### Admin web

`/admin/fees/heads` (CRUD; one transport head; see **Fee head details** below), `/admin/fees/plans` and `/admin/fees/plans/{classId}` (`GET`, `PUT` saves a draft of the lines: head, installment, amount, due date; see **Fee plan approval** below), `/admin/fees/installments`, `POST /admin/fees/invoices/generate` `{ class_id?, installment, due_date? }` (safe to run again), `/admin/fees/invoices` (search, `status`, `kind`, `class_id`, `section_id`, `installment`, `overdue`), `/admin/fees/invoices/{id}`, `PATCH .../discount`, `POST .../cancel`, `POST .../payments`, `/admin/fees/payments` (+ `/summary`, `from`, `to`, `mode`), `/admin/fees/payments/{id}/receipt`, `/admin/fees/refunds/{id}/receipt` (refund receipt PDF: invoice total, paid, earlier refunds, this refund and its reason, approved by), `/admin/fees/invoices/{id}/pdf` (invoice PDF: lines, concessions, discount, payments made and the balance due, stamped PAID, PART PAID or CANCELLED; a fine is titled "Fine invoice"), `/admin/fees/insights` and `/admin/students/{id}/fees`. **Bus fee.** Each route has a `monthly_fee`; a stop can have its own (`fee_override`, `null` = route fee). A student pays the higher of their pickup and drop stop. Transport line on an invoice = that fee × months since the previous installment's due date in the class plan (the year start for the first one), at least 1; the line keeps `route_id`, `stop_id`, `drop_stop_id`, `monthly_rate` and `months`. When a student is assigned, moved or taken off the bus, unpaid invoices due today or later are re-priced at once (a line is added, changed or removed; an invoice left with nothing is cancelled). A paid or part-paid one gets a `transport_fee_adjustments` row for the difference, added to the next invoice raised. `GET /admin/fees/transport/summary?route_id=` returns billed, collected, pending and overdue per route and stop (collected = the bus line's share of each payment). `GET /admin/fees/transport` lists students on the bus with their bus fee: `route_id`, `stop_id` (pickup or drop), `student_id`, `status` (`paid`, `pending`, `overdue`, `not_billed`), search, sort `name`, `pending`, `billed`.

**Permissions.** Each fee action has its own permission, so a school can keep setup, collection and corrections apart:

| Permission       | Routes                                                                                                                                                                | Roles                            |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `fees.view`      | Every `GET` above                                                                                                                                                     | Admin, Principal, AO, Accountant |
| `fees.configure` | Heads (`POST`, `PATCH`, `DELETE`), `PUT /admin/fees/plans/{classId}`                                                                                                  | Admin, AO                        |
| `fees.assign`    | `POST /admin/fees/invoices/generate`                                                                                                                                  | Admin, AO                        |
| `fees.collect`   | `POST /admin/fees/invoices/{id}/payments`, `POST /admin/fees/overdue-reminders`                                                                                       | Admin, AO, Accountant            |
| `fees.adjust`    | Ask for: `PATCH .../discount`, `POST .../cancel`, `POST .../refunds`, `POST /admin/fees/payments/{id}/reverse`; `POST /admin/fees/requests/{id}/withdraw`             | Admin, AO, Accountant            |
| `fees.audit`     | `GET /admin/fees/audit-logs`, `GET /admin/fees/reconciliation`                                                                                                        | Admin, Principal                 |
| `fees.approve`   | `POST /admin/fees/plans/{classId}/approve` and `/reject`, `POST /admin/fees/requests/{id}/approve` and `/reject`, `POST /admin/fees/fines/{id}/approve` and `/reject` | Admin, Principal, AO             |
| `fees.fine`      | `POST /admin/fees/fines`, `POST /admin/fees/fines/{id}/withdraw`                                                                                                      | Admin, Principal, AO, Accountant |

The **Accountant** role (`ACCOUNTANT`, admin web) has `fees.view`, `fees.collect`, `fees.adjust` and `fees.fine`, plus `students.view`. An accountant can see fees, record payments, raise fines and ask for discounts, refunds, cancellations, reversals, write-offs and due date changes, but cannot approve them or change fee plans and settings. Demo user: `9000000010`.

Concessions and scholarships: creating, changing and deleting them needs `fees.configure`; giving and withdrawing them needs `fees.adjust`.

`fees.manage` is still given to Admin and AO for the admin web's buttons, but no route checks it any more. The web should switch to the permissions above.

**Recording a payment safely.** Send an `Idempotency-Key` header (8 to 80 letters, digits, `_ . : -`; a UUID made when the payment form opens) with `POST /admin/fees/invoices/{id}/payments`. If the same request is sent again (double click, retry after a timeout), the API returns the first payment instead of recording a second one. The same key with another invoice or amount is refused with `409 IDEMPOTENCY_CONFLICT`. The header is optional, but without it a repeated request records the payment twice.

**Approval of discounts, cancellations, reversals and refunds.** These four routes no longer change anything directly. Each one validates the change, then creates a pending request and answers **202** with the request:

- `PATCH .../discount` `{ discount, reason }`: `reason` is now required.
- `POST .../cancel` `{ reason }`: `reason` is now required.
- `POST /admin/fees/payments/{id}/reverse` `{ reason }`.
- `POST /admin/fees/invoices/{id}/refunds` `{ amount, mode, reference?, paid_on?, reason }`.
- `POST /admin/fees/invoices/{id}/reschedule` `{ due_date, reason }` moves the due date. The new date must be inside the invoice's year, and the invoice must still have a balance (409 `INVOICE_PAID`). On approval, `original_due_date` keeps the first date and overdue reminders start again from the new one.

The invoice changes only when someone with `fees.approve` approves:

- `POST /admin/fees/requests/{id}/approve` `{ comment? }` checks the change again and applies it in the same transaction.
- `POST /admin/fees/requests/{id}/reject` `{ comment }`.
- The person who asked cannot approve it (403 `SELF_APPROVAL`). With only an AO and the School Admin, one approves the other's requests.
- The person who asked can `POST .../withdraw` (403 `NOT_REQUESTER` for anyone else).
- Only one request of a kind can wait per invoice, or per payment for a reversal (409 `REQUEST_PENDING`). A decided request returns 409 `REQUEST_NOT_PENDING`.
- `GET /admin/fees/requests` filters by `status`, `kind`, `invoice_id` and `student_id`; `search` matches the student, invoice number and reason.
- Each request has `kind` (`discount`, `cancel`, `reversal`, `refund`, `reschedule`, `write_off`), `status` (`pending`, `approved`, `rejected`, `withdrawn`), `invoice`, `payment`, `student`, `amount`, `details`, `reason`, `requested_by`/`requested_at` and `decided_by`/`decided_at`/`decision_comment`.
- The invoice detail adds `pending_requests[]` (with `details`), so screens can show what is waiting.
- The parent fee summary (`GET /mobile/parent/children/{id}/fees`) leaves out `pending_requests` and payment `notes`; both are for school staff.

Notifications are sent in-app and by push only, never SMS:

| Template                                       | When                                 | To                                                                      |
| ---------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------- |
| `FEE_APPROVAL_NEEDED`                          | A request is made                    | Everyone in the school with `fees.approve`, except the person who asked |
| `FEE_REQUEST_APPROVED`, `FEE_REQUEST_REJECTED` | A request is decided                 | The person who asked                                                    |
| `FEE_PAYMENT_RECEIVED`                         | A payment is recorded or paid online | The student's guardians who receive alerts                              |
| `FEE_REFUND_PAID`                              | A refund is approved                 | Same                                                                    |
| `FEE_PAYMENT_REVERSED`                         | A reversal is approved               | Same                                                                    |
| `FEE_DUE_DATE_CHANGED`                         | A new due date is approved           | Same                                                                    |
| `FEE_LATE_FEE`                                 | A late fee is added                  | Same                                                                    |

`GET /admin/fees/insights` adds `concessions`, `discounts`, `late_fees`, `refunded` (this year) and `pending_requests` (waiting now).

**Refunds.** Only the paid amount of refundable fee heads (`is_refundable`) can be refunded, less earlier refunds (409 `NOTHING_TO_REFUND`, 400 `REFUND_TOO_HIGH`).

- An approved refund gets its own number (`<SCHOOL>-RFD-<year>-NNNN`) and adds to the invoice's `refunded`.
- `paid` still shows what was received, and `balance` does not change.
- The invoice detail adds `refunds[]`.
- The daily collection report has Refunds and Net columns.

**Late fee and grace days.**

- `GET /admin/fees/settings` returns the school's settings. `PUT /admin/fees/settings` `{ grace_days (0–90), late_fee_type (none, flat, percent), late_fee_value, reminder_days? (0–30, left out = unchanged) }` changes them and needs `fees.configure`. Defaults: no late fee, 0 grace days, `reminder_days` 3 (days before the due date that `FEE_DUE_SOON` goes out; 0 = off). `POST /admin/fees/overdue-reminders` runs both reminders now and returns `{ sent, due_soon }`.
- Every day at 06:30, an unpaid or partly paid invoice whose due date plus the grace days has passed gets the late fee **once**. It is added as a "Late fee" line (no fee head) that raises `gross`, `total` and `balance`. The invoice's `late_fee` holds the amount.
  - `flat` is `late_fee_value` rupees.
  - `percent` is `late_fee_value` % of the balance at that time, rounded to the paisa.
- `POST /admin/fees/late-fees/run` applies it now.
- Invoices of archived years are skipped.
- Overdue reminders to parents also wait for the grace days.
- To remove a late fee from an invoice, ask for a discount.

**Fines (misconduct or damage on campus).** A fine is raised, approved, then billed as its own invoice.

- **Fine types** (school list with a default amount): `GET /admin/fees/fine-types` (`active=true` for usable ones, `fees.view`); `POST`, `PATCH /{id}`, `DELETE /{id}` need `fees.configure`. Each type has `name`, `default_amount`, `description`, `is_active` and `fines` (how many were raised with it).
- **Raise:** `POST /admin/fees/fines` `{ student_id, fine_type_id?, title?, amount?, incident_on?, details? }` (`fees.fine`). The type fills `title` and `amount` when they are left out; the amount can be changed. The student must be studying this year. Answers 201 with the fine, `status: pending`, number `<SCHOOL>-FIN-<year>-NNNN`.
- Raising also writes a **disciplinary behaviour note** (`behaviour_note_id`), hidden from parents while the fine waits. Its `action_taken` follows the fine: asked, charged (with the invoice number), not approved (with the reason) or withdrawn.
- **Approve:** `POST /admin/fees/fines/{id}/approve` `{ due_date?, comment? }` (`fees.approve`). It creates an invoice with `kind: "fine"`, installment `Fine 4 · Broke the lab microscope`, one "Fine" line, due in 7 days unless `due_date` is sent (today to the end of the year). Advance credit is used first. The behaviour note becomes visible to parents. The person who raised it cannot approve it (403 `SELF_APPROVAL`).
- **Reject:** `POST .../reject` `{ comment }` (`fees.approve`). **Withdraw:** `POST .../withdraw`, only by the person who raised it (403 `NOT_REQUESTER`). A decided fine returns 409 `FINE_NOT_PENDING`.
- `GET /admin/fees/fines` filters by `status`, `student_id`, `fine_type_id`; `search` matches the student, fine number and title; `sort` is `created_at`, `decided_at` or `amount`. Each fine has `fine_no`, `status`, `student`, `fine_type`, `title`, `amount`, `incident_on`, `details`, `raised_by`/`raised_at`, `decided_by`/`decided_at`/`decision_comment` and `invoice` (`id`, `invoice_no`, `due_date`, `balance`, `status`) once approved.
- An approved fine is paid, receipted, reminded, late-fined, reversed or written off like any invoice. Every invoice now has `kind` (`fee` or `fine`); `GET /admin/fees/invoices?kind=fine` lists fine invoices, and the installments report puts all fines on one "Fines" row.
- **Staff app** (Teacher, HOD, Principal; module 3): `GET /mobile/teacher/fine-types` (active ones), `POST /mobile/teacher/students/{id}/fines` `{ fine_type_id?, title?, amount?, incident_on?, details? }` for students of my sections (403 `NOT_YOUR_SECTION`), `GET /mobile/teacher/fines` (fines I raised, `status` filter) and `POST /mobile/teacher/fines/{id}/withdraw`.
- **Parent app:** an approved fine shows in `GET /mobile/parent/children/{id}/fees` as an invoice with `kind: "fine"` and is paid online like any other.

| Template                                 | When               | To                                                                          |
| ---------------------------------------- | ------------------ | --------------------------------------------------------------------------- |
| `FEE_FINE_APPROVAL_NEEDED`               | A fine is raised   | Everyone in the school with `fees.approve`, except the person who raised it |
| `FEE_FINE_APPROVED`, `FEE_FINE_REJECTED` | A fine is decided  | The person who raised it                                                    |
| `FEE_FINE_CHARGED`                       | A fine is approved | The student's guardians who receive alerts                                  |

**One payment across invoices and advance credit.** `POST /admin/fees/students/{id}/payments` `{ amount, mode, reference?, paid_on?, notes? }` needs `fees.collect`. Send an `Idempotency-Key` header; a retry returns the first result with `replayed: true`.

- It pays the student's unpaid invoices oldest due date first. Earlier years are included; archived years are left out. Each invoice gets its own payment and receipt, linked by `collection_id`.
- Anything left over is kept as **advance credit**, with its own receipt number (`advance_receipt_no`).
- The answer is `{ collection_id, amount, applied_amount, advance_amount, advance_receipt_no, credit_balance, replayed, payments[] }`.
- Credit is used automatically when invoices are raised (`POST /admin/fees/invoices/generate`). `POST /admin/fees/students/{id}/apply-credit` uses it on unpaid invoices now. Credit used this way is a payment with `mode: "credit"`.
- Reversing a credit payment returns the amount to the credit.
- `mode` on every payment input is `cash`, `upi`, `card`, `bank_transfer` or `cheque`. Payments can also show `online` (Razorpay) and `credit`.
- Money-received figures (today's collection, `/payments/summary`, the collection report) leave out `credit` payments, because that money was already counted as advance when it came in. `GET /admin/fees/insights` adds `todays_advance`. The collection report has an Advance column.
- The student fee summary (admin and parent) adds `credit_balance` and `advances[]` (`{ collection_id, receipt_no, amount, collected, mode, paid_on }`, newest first): one entry per payment that had a part kept as advance.
- Advance receipt PDF: `GET /admin/fees/collections/{collection_id}/advance-receipt` (`fees.view`) and `GET /mobile/parent/children/{id}/fees/advance-receipts/{collection_id}`. It shows the amount paid, the part paid towards each invoice (those have their own receipts) and the part kept as advance. 404 `RECEIPT_NOT_FOUND` when the payment had no advance.

**Leaving the school: NOC before the TC.** A TC is issued only after a no-objection clearance (NOC) from every department.

- `POST /admin/students/{id}/noc` `{ exit_type: transferred|withdrawn, leaving_date, reason }` (`students.manage`) starts a leaving request with five lines: `fees`, `library`, `transport`, `inventory`, `class_teacher`. The student stays `active`. `409 NOC_EXISTS` when one is already open, `409 STUDENT_NOT_ACTIVE` when the student has left.
- `GET /admin/students/{id}/noc` returns `{ id, student_id, status: open|cleared, exit_type, leaving_date, reason, requested_by_name, requested_at, cleared_at, cleared_count, items[] }`. Each item has `department`, `status: pending|cleared`, `blocker` (what is outstanding right now, e.g. "2 library books not returned", "Rs. 4,500.00 of fees unpaid", "On route R1, stop Anna Nagar"), `blocking` (true when it cannot be cleared yet), `amount` (unpaid fees, fees line only), `can_clear` for the signed-in user, `cleared_by_name`, `cleared_at`, `remarks`, `blocker_snapshot`. `404 NOC_NOT_FOUND` when no request is open.
- `POST /admin/students/{id}/noc/items/{department}/clear` `{ remarks?, acknowledge_dues? }`. `students.manage` clears any line; otherwise fees needs `fees.manage` or `fees.approve`, library `library.manage`, transport `fleet.manage`, inventory `inventory.manage` (`403 NOC_FORBIDDEN`). Fees answers `409 FEE_DUES_PENDING` while fees are unpaid unless `acknowledge_dues: true`. Library answers `409 LIBRARY_CLEARANCE_PENDING` while books are out or fines unpaid. Clearing transport takes the student off their bus. When the last line clears, the NOC becomes `cleared`.
- `POST .../noc/items/{department}/reopen` undoes a clearance until the TC is issued. `POST .../noc/cancel` `{ note }` (`students.manage`) cancels the request; the student stays.
- `GET .../noc/pdf` prints the NOC with every line.
- `GET /admin/students/{id}` returns `noc_status: open|cleared|null`.
- `POST /admin/students/{id}/exit` now needs a cleared NOC (`409 NOC_NOT_CLEARED`). `exit_type`, `leaving_date` and `reason` are optional and default to the NOC. On success the NOC becomes `issued`. The TC PDF prints the EMIS number.

**Transfer certificate with dues.** `POST /admin/students/{id}/exit` answers 409 `FEE_DUES_PENDING` (the message gives the amount) when the student has unpaid fees and the fees line of the NOC was cleared without acknowledging them. Send `acknowledge_dues: true` to issue the TC anyway. The dues stay on record, and the TC stores `fee_balance`. To stop collecting them, ask for a write-off: `POST /admin/fees/invoices/{id}/write-off` `{ reason }` (needs approval, kind `write_off`). On approval the balance is added to the discount as "Written off: <reason>" and the invoice becomes paid.

**Online payment (Razorpay).** It is switched off until `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set (otherwise 503 `ONLINE_PAYMENTS_OFF`).

1. The parent app calls `POST /mobile/parent/children/{id}/fees/invoices/{invoiceId}/pay-online` `{ amount? }`. The amount defaults to the balance and cannot be more. It returns `{ gateway, key_id, order_id, amount_paise, amount, currency, name, description, prefill }` for the Razorpay checkout.
2. After the checkout succeeds, the app sends `razorpay_order_id`, `razorpay_payment_id` and `razorpay_signature` to `POST /mobile/parent/children/{id}/fees/online-payments/verify`.
3. The API checks the signature (400 `INVALID_PAYMENT_SIGNATURE`) and records the payment as a collection with `mode: "online"`. The paid invoice comes first; anything over becomes credit.

Also set up the webhook `POST /api/v1/integrations/razorpay/webhook`:

- Add it in Razorpay Dashboard → Webhooks with the events `payment.captured`, `order.paid` and `payment.failed`, and the secret `RAZORPAY_WEBHOOK_SECRET`.
- It records payments the app could not confirm.
- A payment is recorded only once, whichever arrives first.

`GET /admin/fees/online-payments` lists orders (`status`: `created`, `paid`, `failed`).

**Previous dues.** `GET /mobile/parent/children/{id}/fees` and `GET /admin/students/{id}/fees` add `previous_dues: { amount, invoices, academic_years }`. This is the unpaid balance of invoices from academic years before the current one. It is already part of `balance`; it is shown apart so parents can see what is left from earlier years.

**Reversing a payment.** A reversal (after approval) is for a bounced cheque or a payment entered by mistake. The payment is never deleted: it keeps its receipt number and gets `status: "reversed"`, `reversed_at`, `reversed_by` and `reversal_reason`, and the invoice's `paid`, `balance` and `status` go back. Reversing twice returns `409 PAYMENT_ALREADY_REVERSED`. Its receipt PDF is marked REVERSED.

Every payment in every response (admin and parent) now carries `status` (`success` or `reversed`) and the three reversal fields. Reversed payments are still listed in payment history, but they never count as paid: they are left out of invoice and student totals, `last_payment`, `/payments/summary`, today's collection and the dashboard. `GET /admin/fees/payments?status=success|reversed` filters the list.

**Fee head details.** Besides `name`, `code`, `is_transport` and `is_active`, a head has `description`, `fee_group` (free text such as Academic or Activities), `is_mandatory` (default `true`; `false` marks an optional fee such as sports or uniform), `frequency` (`one_time`, `monthly`, `quarterly`, `half_yearly`, `yearly`, `per_term`, `custom`; default `custom`; for display and reports, the plan still sets the installments), `is_refundable` (default `false`) and `applicable_class_ids` (empty = every class). `GET /admin/fees/heads` filters by `is_mandatory`, `frequency` and `fee_group`. A head limited to some classes cannot go on another class's plan (400 on `lines.N.fee_head_id`), and its classes cannot be narrowed while a plan of the current or a draft year for a left-out class uses it (400 on `applicable_class_ids`).

**Fee plan approval.** A class's fee plan changes only through an approved version, and only the version in use (`fee_plans`) is used for invoices.

- `PUT /admin/fees/plans/{classId}` now saves a **draft**. The first save creates version n+1; later saves replace the same draft. It no longer changes the plan in use. While a version is waiting for approval it returns 409 `PLAN_PENDING_APPROVAL`.
- `POST .../submit` `{ note? }` sends the draft for approval.
- `POST .../approve` `{ comment? }` makes it the plan in use. The previous version becomes `superseded`. The person who sent it cannot approve it (403 `SELF_APPROVAL`).
- `POST .../reject` `{ comment }` (at least 3 characters) sends it back as a draft, with the comment.
- `DELETE .../draft` throws the draft away.
- With nothing waiting, approve and reject return 409 `PLAN_NOT_PENDING`. With no draft, submit and discard return 404 `PLAN_DRAFT_NOT_FOUND`.
- `GET /admin/fees/plans/{classId}` adds `version` (the version in use, `null` if none) and `draft` (the open version, or `null`). Each version has `id`, `version`, `status` (`draft`, `pending_approval`, `published`, `superseded`), `lines` (with `head_name`), `installments`, `total`, `note`, `created_by`, `submitted_by`/`submitted_at`, `reviewed_by`/`reviewed_at`, `review_comment` and `published_at`. The `_by` fields are `{ id, name }`.
- `GET /admin/fees/plans` adds `version` and `draft_status` (`draft`, `pending_approval` or `null`) for each class.
- `GET /admin/fees/plans/{classId}/versions` lists every version, newest first.
- These routes accept `?academic_year_id=` and default to the current year.
- The upgrade marks each class's existing plan as version 1, in use.
- Invoices already raised never change.

**Copying plans.** Both routes make drafts only. Plans in use never change until a draft is approved. They need `fees.configure`.

- `POST /admin/fees/plans/{classId}/copy` `{ to_class_ids, academic_year_id? }` copies a class's plan in use to other classes of the same year.
- `POST /admin/fees/plans/copy-year` `{ from_academic_year_id, to_academic_year_id?, class_ids? }` copies every plan in use from an earlier year. The target defaults to the current year. Due dates move by the difference in years (29 February becomes 28 February) and are kept inside the target year.
- Both return `{ drafted, skipped, classes: [{ class_id, class_name, status: 'drafted' | 'skipped', version, lines, left_out, reason }] }`.
- Heads that are switched off, transport, or not for the target class are left out (`left_out`).
- A class that already has a draft or a change waiting is skipped with a `reason`.
- Nothing to copy returns 409 `PLAN_EMPTY`. Copying a year onto itself returns 400.

**Reports.** `GET /admin/fees/reports/{type}` (`fees.view`) returns `{ title, academic_year, note, from, to, columns: [{ key, label, kind }], rows, totals }`. `kind` is `text`, `money`, `number`, `percent` or `date`, and each row is an object keyed by the column keys. `GET /admin/fees/reports/{type}/xlsx` downloads the same report as Excel.

Every report takes `academic_year_id`, `class_id`, `section_id` and `installment`, and leaves out cancelled invoices. `collections` and `collectors` also take `received_by` (a staff user id): fees and library fines by who received them, advances and refunds by who recorded them.

| `type`         | Rows                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `classes`      | Per class: students, invoices, billed, concessions and scholarships, discounts, net due, collected, outstanding, overdue, collected %                                                                                                                                                                                                                                                                      |
| `heads`        | The same per fee head (`fee_head_id` filters). An invoice's discount and payments are shared across its heads by amount                                                                                                                                                                                                                                                                                    |
| `installments` | The same per installment, with the due date and how many invoices are fully paid                                                                                                                                                                                                                                                                                                                           |
| `benefits`     | Each concession and scholarship: students who have it, students billed with it, invoices, amount taken off (`kind` filters)                                                                                                                                                                                                                                                                                |
| `defaulters`   | Students with a balance: net due, paid, balance, overdue, oldest due date, days overdue, most overdue first (`overdue_only=true`)                                                                                                                                                                                                                                                                          |
| `collections`  | Money received per day between `from` and `to` (default: this month): receipts, one column per mode (`cash`, `upi`, `card`, `bank_transfer`, `cheque`, `online`), `fees`, `advance`, `library_fines`, `refunds` (paid out), `net` and `cash_in_hand` (cash received less cash refunded). Reversed payments are left out. Library fines are left out when `class_id`, `section_id` or `installment` is sent |
| `collectors`   | The same totals per staff member who received the money (`collector`); online payments are one row, `Online (parent app)`                                                                                                                                                                                                                                                                                  |

**Daily collection.**

- `GET /admin/fees/reports/collector-options` (`fees.view`) lists `{ id, name }` of everyone who has received fees, advances or library fines, or paid out a refund, for a "received by" filter.
- `GET /admin/fees/payments` and `GET /admin/fees/payments/summary` also take `received_by`.
- `GET /admin/fees/reports/day-sheet?date=&received_by=` (`fees.view`) is the day-end collection sheet PDF: every fee receipt, advance receipt, library fine receipt and refund paid out on `date` (default today), a table of received, refunded and net by payment mode, cash in hand to deposit, and signature lines. `received_by` limits it to one person's counter.

**Concessions and scholarships.** Both use the same routes. `kind` is `concession` or `scholarship`, and they belong to an academic year.

- `GET /admin/fees/benefits` filters by `kind`, `type`, `is_active` and `academic_year_id`; `search` matches the name and description; sort by `name`, `value` or `created_at`. `GET`/`PATCH`/`DELETE /admin/fees/benefits/{id}`, `POST /admin/fees/benefits`.
- Fields:
  - `name`: unique per year and kind, otherwise 409 `BENEFIT_EXISTS`.
  - `type` for a concession: `sibling`, `staff_child`, `merit`, `sports`, `financial`, `management` or `other`.
  - `type` for a scholarship (who funds it): `government`, `institution`, `trust`, `private` or `other`.
  - `calc_type` is `percent` (`value` up to 100) or `fixed` (`value` is rupees a year).
  - `fee_head_ids`: empty means every head except transport.
  - `class_ids`: empty means every class.
  - `description` and `is_active`.
- Responses add `active_awards` and `amount_given` (taken off invoices that are not cancelled).
- One that was ever given cannot be deleted (409 `BENEFIT_IN_USE`). Switch it off instead.
- `POST /admin/fees/benefit-awards` `{ benefit_id, student_ids, reason }` gives it to students.
  - Each student must be studying that year, in a class it is open to. Otherwise 400 on `student_ids.N`.
  - Students who already have it are skipped (`already_awarded`).
  - A switched-off one returns 409 `BENEFIT_INACTIVE`.
- `POST /admin/fees/benefit-awards/{id}/revoke` `{ reason }` withdraws it. Doing it twice returns 409 `AWARD_REVOKED`.
- `GET /admin/fees/benefit-awards` filters by `benefit_id`, `kind`, `student_id`, `status` (`active`, `revoked`) and `academic_year_id`; `search` matches the student name, admission number and the concession or scholarship name.
- Writes in a closed or archived year return 409 `YEAR_CLOSED`.
- Scholarships are managed only in the admin web. Parents do not apply in the app.

How they are applied when invoices are raised:

1. Concessions first, then scholarships, each in the order they were created.
2. A percentage is taken from the fee head's amount on the invoice, never compounded.
3. A fixed amount is a yearly figure, spread over the plan's installments in proportion to the eligible amount of each. The last installment takes the rounding remainder, so the year adds up exactly.
4. The total taken off a line never goes above the line, so no fee goes below 0.
5. Amounts are rounded to the paisa.

Giving, withdrawing or changing one affects only invoices raised afterwards.

- Invoices add `benefit` (the total taken off), so `total = gross − benefit − discount`. The invoice detail adds `benefits[]`: `benefit_id`, `kind`, `name`, `fee_head_id` and `amount`.
- A manual discount can be at most `gross − benefit − paid`.
- An invoice whose total comes to 0 is raised as `paid`, and no due notice is sent for it.
- `POST /admin/fees/invoices/generate` adds `with_benefits` and `benefit_amount`.
- Receipt PDFs show a "Concessions and scholarships" line.
- The parent and teacher fee screens are unchanged. They already show `total`, which is net of these.

**Audit log.** `GET /admin/fees/audit-logs` lists every change to fee heads, plans, invoices and payments, newest first. Each row has `entity` (`fee_head`, `fee_plan`, `fee_invoice`, `fee_payment`, `invoice_run`, `fee_benefit`, `benefit_award`), `entity_id` (the class id for `fee_plan`, `null` for an invoice run), `action` (`created`, `updated`, `deleted`, `replaced`, `generated`, `discounted`, `cancelled`, `paid`, `reversed`, `submitted`, `approved`, `rejected`, `discarded`, `awarded`, `revoked`), the values `before` and `after`, `reason`, `user` and `created_at`. Filters: `entity`, `entity_id`, `action`, `user_id`, `from`, `to`; `search` matches the reason and the user's name. Each row is written in the same transaction as the change it records.

**Balance check.** `GET /admin/fees/reconciliation` returns `invoices_checked` and `mismatches`: invoices whose `paid` differs from the sum of their non-reversed payments, or whose `total` or `balance` does not add up. It only reads; nothing is fixed automatically. The same check runs every night at 02:30 and logs a warning for each school with mismatches.

The database also refuses negative amounts, payments of 0, and invoices whose totals do not add up (`CHECK` constraints, enforced on new and changed rows).

## Accounts: expenses and other income (admin web)

School expenses (electricity, stationery, repairs, rent…) and money received other than fees (donations, uniform and book sales, hall rent…). Bus fuel and bus expenses stay in Maintenance and salaries in Payroll; the reports below bring them in.

Permissions:

- `accounts.view`: school admin, Principal, AO, Accountant.
- `accounts.manage` (add and edit entries): school admin, AO, Accountant.
- `accounts.approve` (approve, reject, void; manage categories): school admin, Principal, AO.

**Categories.** `GET /admin/accounts/categories?kind=expense|income&include_inactive=true` returns `{ id, kind, name, is_active, entries }`. A school gets a standard list the first time it is read. `POST /admin/accounts/categories` `{ kind, name }` (409 `CATEGORY_EXISTS`, names are compared without case), `PATCH /admin/accounts/categories/{id}` `{ name?, is_active? }`, `DELETE /admin/accounts/categories/{id}`: only an unused one, otherwise 409 `CATEGORY_IN_USE` (switch it off instead).

**Entries.** `/admin/accounts/entries`:

- `GET` lists them, newest first. Filters: `kind`, `status`, `category_id`, `payment_mode`, `from`, `to`. `search` matches the entry no., party, reference, note and category. Sort: `entry_date`, `amount`, `created_at`, `entry_no`.
- `GET /insights`: `income_this_month`, `expense_this_month` (approved only), `pending`, `pending_amount`, `pending_expense`, `pending_income`, `expense_by_category`, `income_by_category`.
- `POST` `{ kind, category_id, entry_date, amount, payment_mode?, party?, reference?, file_id?, note? }`:
  - `payment_mode` is `cash` (default), `upi`, `card`, `bank_transfer` or `cheque`.
  - `party` is who was paid (expense) or who paid (income); `reference` is the bill, cheque or UTR number; `file_id` is an uploaded bill (purpose `account_bill`).
  - `entry_date` cannot be in the future. The category must be of the same kind and switched on.
  - The server gives `entry_no` (`TZMS-EXP-2026-0001`, `TZMS-INC-2026-0001`).
  - With `accounts.approve` the entry is `approved` at once; otherwise it is `pending` and not counted anywhere until approved.
- Each entry has `status` (`pending`, `approved`, `rejected`, `void`), `created_by`, `decided_by`, `decided_at`, `decision_note` (the reject note or void reason) and `can_edit` (the caller may edit or delete it now).
- `PATCH /{id}`: only while `pending`, by who added it or an approver. 409 `ENTRY_LOCKED` once decided, 403 `NOT_ENTRY_OWNER`.
- `DELETE /{id}`: a `pending` or `rejected` entry, by who added it or an approver. An approved one returns 409 `ENTRY_LOCKED`.
- `POST /{id}/approve` and `POST /{id}/reject` `{ note? }`: a pending entry only, otherwise 409 `ENTRY_ALREADY_DECIDED`.
- `POST /{id}/void` `{ reason }`: an approved entry only (409 `ENTRY_NOT_APPROVED`). It stays on record as `void` and leaves the reports. To correct an amount, void it and add a new entry.
- `GET /{id}/voucher`: payment voucher (expense) or income receipt PDF, with the amount in words and the approval status.

**Reports.** `GET /admin/accounts/reports/{type}` (`accounts.view`) returns the same shape as the fee reports; `/xlsx` downloads it. `from` and `to` default to the academic year start and today.

| `type`       | Rows                                                                                                                                                                                                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `monthly`    | Per month: `fees` (received with advances, less refunds), `library_fines`, `other_income`, `total_income`, `school_expenses`, `bus_costs` (approved fuel and bus expenses), `salaries` (net pay of finalised payroll runs, by payroll month), `total_expense`, `net` |
| `categories` | `section` (Income or Expense), `category`, `amount`, `share` (% of income or of expense). `totals` is the surplus                                                                                                                                                    |
| `register`   | Every approved entry: date, entry no., type, category, party, mode, reference, added by, income, expense (`kind` filters)                                                                                                                                            |

Only approved entries are counted. The `salaries` column and row appear only for callers with `payroll.view`.

## Library

The librarian (role `LIBRARIAN`, admin web) runs the catalogue, the issue desk, overdue follow-ups, fines, library attendance and stock checks. Permissions: `library.view` (Librarian, Principal, AO, school admin), `library.manage` (catalogue, members, issue and return, stock checks, settings), `library.fines` (collect; Librarian, AO), `library.waive` and `library.attendance` (door scan, library periods). Every route below is under `/admin/library` unless shown otherwise.

**Barcodes.** A book (title) has an `isbn`; each physical copy has its own `accession_no` (`TZMS-000123`, from the school sequence or the school's own register) and `barcode` (a barcode already on the book, else the accession number). Scanners type the code and Enter, so every scan field is a plain text input. `GET books/isbn/{isbn}` takes the EAN-13 on the back cover (or ISBN-10) and returns `book` (already here: add copies) or `suggestion` (details from the online lookup when `BOOK_LOOKUP_URL` is set and the library setting `isbn_lookup` is on). `GET copies/lookup?code=` finds a copy by barcode or accession number; `GET copies/labels?copy_ids=|book_id=|added_from=` prints A4 sheets of Code 128 stickers (3 × 8).

**Catalogue.** `categories` (CRUD; `is_reference` books are never issued), `books` (search title, author, ISBN, publisher, keywords, accession, barcode; `category_id`, `language`, `availability`, `is_active`; sort `title`, `authors`, `created_at`, `available`), `books/insights`, `POST books` with optional `copies` `{ count, barcodes[], accession_nos[], condition, source, vendor, bill_no, acquired_on, price }`, `books/{id}/copies` (`GET`, `POST`), `copies` (inventory list), `PATCH copies/{id}` (barcode, condition, shelf status `available`, `damaged`, `in_repair`, `withdrawn`), `copies/{id}/history` (every event: added, issued, returned, renewed, marked lost, found, damaged, repaired, withdrawn, audited). Import: `GET books/import/template` (xlsx) then `POST books/import` multipart `file` + `mode=validate|import`; a known ISBN adds copies, barcodes and accession numbers are separated by `|`, unknown categories are created.

**Members.** Students and staff are mapped to a library card (`TZMS-LS-00007` student, `TZMS-LT-00003` staff). `GET members/lookup?code=` accepts the card number, the ID card QR (`TZS1…`, an old replaced card gets `409 QR_REPLACED`), admission number, employee number or staff mobile, and enrols a non-member on the spot (`enrolled_now`). It returns the member, books held, unpaid fines, `books_left`, `can_borrow` and `refusal`. Also `members` (list), `members/insights`, `members/people?search=` (desk search), `POST members`, `POST members/bulk` `{ section_id | class_id | all_students | all_staff }`, `PATCH members/{id}` (suspend, own `max_books`, `loan_days`). `phone` on a member is the first parent's mobile for a student, the staff member's own mobile for staff.

**Issue and return.** `POST issues` `{ member_id, codes[], due_date?, purpose: personal | class_set, section_id?, remarks? }` is all or nothing; refusals: `COPY_NOT_FOUND`, `COPY_NOT_AVAILABLE`, `REFERENCE_ONLY`, `SAME_TITLE_HELD`, `BOOK_LIMIT_REACHED`, `FINE_PENDING`, `MEMBER_NOT_ACTIVE`, `MEMBER_LEFT`. A class set goes to a teacher for a section and ignores the book limit. The due date is the loan days (14 students, 30 staff by default) moved off Sundays and holidays. `POST returns` `{ items: [{ code, condition?, damage_fine?, remarks? }] }` (`NOT_ON_LOAN`). `POST issues/{id}/renew` (`RENEW_LIMIT_REACHED`, `LOAN_OVERDUE`; adds the loan days to the later of today and the current due date), `POST issues/{id}/lost`, `POST issues/{id}/found`. `GET issues` is the transaction history: `status`, `state` (`on_loan`, `due_soon`, `due_today`, `overdue`), `member_id`, `book_id`, `copy_id`, `member_type`, `class_id`, `section_id`, `purpose`, `from`/`to` (issue date), `on` (issued or returned that day), sort `issued_at`, `due_date`, `returned_at`; `GET issues/export` is the same list as CSV. Each loan has `state`, `days_overdue` and `running_fine` (the late fine if returned today).

**Fines.** Late fine = late days after `grace_days` (Sundays and holidays skipped when `skip_holidays`) × `fine_per_day`, capped at `max_fine_per_book`; raised on return or when marked lost. Staff are fined only with `charge_staff_fines`. Lost = copy price + `lost_processing_fee`; found again waives what is unpaid. Damage = the amount entered at return. `fines` (`status`, `kind`, `member_type`, `class_id`, `outstanding`), `fines/insights`, `POST fines/{id}/payments` `{ amount, mode, reference?, paid_on?, notes? }` (receipt `TZMS-LIB-2026-0001`), `POST fines/{id}/waive` `{ amount?, reason }`, `fine-payments`, `fine-payments/{id}/receipt` (PDF). New loans are refused while unpaid fines exceed `block_issue_above_fine`. A student cannot get a TC while books or fines are pending (`409 LIBRARY_CLEARANCE_PENDING`).

**Follow-ups and alerts.** `GET follow-ups?show=due|all` lists overdue loans with no follow-up yet or whose next check date has come; `POST issues/{id}/follow-ups` `{ action, note?, promised_on?, next_follow_up_on? }` (actions `called_parent`, `reminded_student`, `reminded_staff`, `told_class_teacher`, `promised_date`, `other`). At 08:00 each loan walks the ladder once per step: `LIBRARY_DUE_SOON` (`due_soon_days` before), `LIBRARY_DUE_TODAY`, `LIBRARY_OVERDUE` (day 1), `LIBRARY_OVERDUE_ESCALATED` (after `escalate_after_days`, to the class teacher too, then weekly; SMS only if the push fails), `LIBRARY_OVERDUE_LONG` (after `long_overdue_days`, to the librarian and admin). Parents (with `receives_alerts`) get the student's notices; staff get their own. Also `LIBRARY_BOOK_ISSUED`, `LIBRARY_BOOK_RETURNED`, `LIBRARY_FINE_RAISED`, `LIBRARY_FINE_PAID` (category `library`). `POST reminders/run` sends the due steps now.

**Library attendance.** `POST visits/scan` `{ code, purpose? }` with the ID card QR or a card, admission or employee number: the first scan checks in, the next the same day checks out (`action`). Visits left open close at `closing_time`. `visits` (`date`, `from`, `to`, `kind`, `member_type`, `class_id`, `section_id`, `student_id`, `inside`, `present`), `visits/insights?date=`, `POST visits/{id}/check-out`. Library periods come from the timetable (subject named Library or code `LIB`): `GET periods?date=`, `GET periods/{slotId}?date=` (roster) and `PUT periods/{slotId}/attendance` `{ date?, absent_student_ids[] }`.

**Stock check.** `POST audits` `{ name, category_id?, rack? }` (one open at a time), `POST audits/{id}/scan` `{ code }` (finding `found`, `misplaced`, `was_issued`, `was_lost`, `unknown`; `repeated` when scanned before), `GET audits/{id}/items?finding=` (`missing` = expected but not scanned), `POST audits/{id}/close` `{ withdraw_missing? }`.

**Reports and home.** `dashboard` (counts, due today, follow-ups, latest transactions, today's periods), `reports/most-borrowed`, `reports/categories`, `reports/top-readers`, `reports/classes`, `reports/stock` (`from`, `to`, `limit`, `member_type`). Profile tabs: `GET /admin/students/{id}/library` and `GET /admin/staff/{id}/library`. Settings: `GET`/`PUT settings`.

### Parent app (Module 9: Library & Books)

| Call                                             | Screen                                                                                                                                                                                              |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/parent/children/{id}/library`       | Books the child holds (`state`, `due_date`, `days_overdue`, `running_fine`), unpaid fines, last 20 returned, `visits_this_month`, `books_left`. `member` is null when the child is not a member yet |
| `GET /mobile/parent/children/{id}/library/books` | Catalogue search with `available_copies` (`search`, `category_id`, `available_only`)                                                                                                                |

### Staff app (Module 11: Library)

| Call                                        | Screen                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /mobile/teacher/library`               | My books (including class sets), fines and history                                                                                                                                                                                                                                                                                                                                                                 |
| `GET /mobile/teacher/sections/{id}/library` | **My class**: every student of my section with `books_held`, `overdue_books`, `max_days_overdue`, `running_fine`, `unpaid_fines` (dues), `parent_phone`, `status` (`overdue`, `dues`, `holding`, `clear`) and their `loans`, sorted overdue first; plus `counts` `{ students, members, holding, overdue, with_dues }`, `unpaid_fines`, `running_fines`. Only the class teacher; others get `403 NOT_CLASS_TEACHER` |
| `GET /mobile/teacher/students/{id}/library` | One student of my class: books held, dues, history, visits (same shape as the parent call)                                                                                                                                                                                                                                                                                                                         |
| `GET /mobile/teacher/library/class-overdue` | Overdue books of the students in my sections (class teacher); the section roster above shows more                                                                                                                                                                                                                                                                                                                  |
| `GET /mobile/teacher/library/books`         | Catalogue search                                                                                                                                                                                                                                                                                                                                                                                                   |

## Hostel (admin web and Staff app)

Roles `WARDEN` and `ASSISTANT_WARDEN` sign in to the **Staff mobile app only** (Module 14: Hostel); the admin web hostel pages are for Admin, Principal and the office. Permissions are `hostel.*` (`hostel.view`, `hostel.manage`, `hostel.allocate`, `hostel.checkout`, `hostel.settings`, ...). Run `npm run seed` after deploy so they exist.

### Setup

Structure is hostel → block → floor → room → bed. A room belongs to a room type (sharing, AC, annual fee). Creating a room creates its beds `A`, `B`, `C`... from `capacity` (default: the room type's `default_beds`).

| Call                                                         | Purpose                                                                                                                                                  |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/hostel/dashboard?hostel_id=`                     | Bed counts (`occupied_beds`, `vacant_beds`, `reserved_beds`, `unavailable_beds`), `occupancy_percent`, rooms under maintenance                           |
| `GET /admin/hostel/settings`, `PUT /admin/hostel/settings`   | Timings (`in_time`, `lights_out_time`, outing and study windows, `HH:mm`), `rules`, `holiday_mode`, `enabled_modules`                                    |
| `GET /admin/hostel/modules`                                  | `enabled_modules` and `holiday_mode` only, to show or hide menu items                                                                                    |
| `/admin/hostel/hostels`, `/blocks`, `/floors`, `/room-types` | List, create (`POST`), edit (`PATCH /:id`), remove (`DELETE /:id`)                                                                                       |
| `GET /admin/hostel/rooms`                                    | Paginated; filters `hostel_id`, `block_id`, `floor_id`, `room_type_id`, `status`, `has_vacancy`; sort `room_no`, `created_at`, `capacity`, `vacant_beds` |
| `GET /admin/hostel/rooms/:id`                                | Room with its `beds`                                                                                                                                     |
| `POST /admin/hostel/rooms`, `POST /admin/hostel/rooms/bulk`  | One room, or a numbered run on one floor (`prefix`, `start_no`, `count`, `pad`)                                                                          |
| `PATCH /admin/hostel/rooms/:id`                              | Raising `capacity` adds beds; lowering it removes vacant beds only                                                                                       |
| `PATCH /admin/hostel/beds/:id`                               | `status`: `vacant`, `blocked`, `maintenance` (`occupied` and `reserved` come from allocation)                                                            |
| `GET /admin/hostel/beds/available`                           | Vacant beds in active rooms of active hostels, for allocation                                                                                            |

**Optional modules.** `enabled_modules` holds `staff_duty`, `lockers`, `study_hall`, `laundry`, `medical`, `mess` (defaults: staff duty, lockers and laundry off). When a module is off its routes answer `403 HOSTEL_MODULE_DISABLED`; data is kept if it is turned off later.

Error codes: `HOSTEL_NOT_FOUND`, `HOSTEL_BLOCK_NOT_FOUND`, `HOSTEL_FLOOR_NOT_FOUND`, `HOSTEL_ROOM_TYPE_NOT_FOUND`, `HOSTEL_ROOM_NOT_FOUND`, `HOSTEL_BED_NOT_FOUND`, `HOSTEL_CODE_TAKEN`, `HOSTEL_BLOCK_CODE_TAKEN`, `HOSTEL_FLOOR_LEVEL_TAKEN`, `HOSTEL_ROOM_TYPE_CODE_TAKEN`, `HOSTEL_ROOM_NO_TAKEN`, `HOSTEL_HAS_BLOCKS`, `HOSTEL_BLOCK_HAS_FLOORS`, `HOSTEL_FLOOR_HAS_ROOMS`, `HOSTEL_ROOM_TYPE_IN_USE`, `HOSTEL_ROOM_OCCUPIED`, `HOSTEL_ROOM_CAPACITY_BELOW_OCCUPIED`, `HOSTEL_BED_OCCUPIED`, `HOSTEL_BLOCK_MOVE`, `HOSTEL_FLOOR_MOVE`, `HOSTEL_MODULE_DISABLED`, `HOSTEL_HAS_STUDENTS`.

`GET /admin/hostel/rooms/:id` returns each bed with `occupant` (`admission_id`, `student_id`, `student_name`, `class_section`, `from_date`) or `null`.

**Warden gender.** A boys hostel takes a male warden, a girls hostel a female warden, a mixed hostel anyone (gender from the staff record). Checked when a hostel sets `warden_user_id`, a block sets `incharge_user_id`, or the hostel `gender` changes while a warden is set: `400 HOSTEL_WARDEN_GENDER_MISMATCH` with the field in `errors` ("A male warden cannot be assigned to a girls hostel"). The warden picker uses `GET /admin/users?role=WARDEN&gender=male|female`; each user row now has `gender` (from the staff record, `null` for non-staff).

### Applications, admission, beds and checkout

Flow: application (`pending` → `approved` / `waitlisted` / `rejected` / `cancelled`) → admission (`admission_no` `HST-2026-0001`, optional straight into a bed) → allocation, transfer, swap or vacate → checkout (clearance checklist) → `checked_out`. An application is optional; an approved one is filled by sending `application_id` when admitting.

| Call                                                                                                     | Purpose                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET/POST /admin/hostel/applications`, `GET .../applications/:id`                                        | List (filters `status`, `hostel_id`; sort `created_at`, `priority`, `wanted_from`) and record an application                                        |
| `POST /admin/hostel/applications/:id/{approve\|waitlist\|reject\|cancel}`                                | Decide, with an optional `note`                                                                                                                     |
| `GET /admin/hostel/admissions/insights`                                                                  | `active`, `on_leave`, `checking_out`, `without_bed`, `checked_out` (year being viewed), `pending_applications`, `waitlisted_applications`           |
| `GET /admin/hostel/admissions`                                                                           | Residents with `bed` and `primary_guardian`; default hides checked-out. Filters `hostel_id`, `block_id`, `room_id`, `class_id`, `status`, `has_bed` |
| `GET /admin/hostel/admissions/:id`                                                                       | Plus `allocations` (bed history), `transfers`, `open_checkout_id`                                                                                   |
| `POST /admin/hostel/admissions`                                                                          | Admit: `student_id`, `hostel_id`, optional `bed_id`, `application_id`, `admitted_on`, `diet`, local guardian, `medical_notes`                       |
| `PATCH /admin/hostel/admissions/:id`                                                                     | Diet, local guardian, medical notes, notes                                                                                                          |
| `POST /admin/hostel/admissions/:id/allocate` `{ bed_id, from_date? }`                                    | First bed                                                                                                                                           |
| `POST /admin/hostel/admissions/:id/transfer` `{ bed_id, transfer_date?, reason? }`                       | Move to another vacant bed, in this or another hostel                                                                                               |
| `POST /admin/hostel/admissions/:id/swap` `{ other_admission_id, ... }`                                   | Two residents swap beds                                                                                                                             |
| `POST /admin/hostel/admissions/:id/vacate` `{ date?, reason? }`                                          | Free the bed, student stays admitted                                                                                                                |
| `POST /admin/hostel/admissions/:id/checkout` `{ reason, checkout_date?, forwarding_address?, remarks? }` | Start checkout; status becomes `checking_out` and beds can no longer change                                                                         |
| `GET /admin/hostel/checkouts`, `GET .../checkouts/:id`                                                   | With `items` and `pending_items`                                                                                                                    |
| `PATCH /admin/hostel/checkouts/:id/items/:code` `{ status, amount?, note? }`                             | `cleared`, `waived` or back to `pending`                                                                                                            |
| `POST /admin/hostel/checkouts/:id/complete` / `cancel`                                                   | Complete only when nothing is pending: frees the bed, admission becomes `checked_out`                                                               |
| `GET /admin/hostel/students?search=` | Admit picker (`hostel.allocate`, up to 20): one row per student; `hostel_admission_id` is set when already in the hostel (show "Already in hostel"), plus `application_id`, `application_status` |
| `GET /admin/hostel/students/:studentId`                                                                  | Hostel tab of the student profile: `current` and `history`                                                                                          |
| `GET /admin/hostel/audit-log`                                                                            | Who did what (filters `entity`, `student_id`, `from`, `to`)                                                                                         |

Clearance items: `room_handover`, `key_return`, `locker_return` (only when lockers are on), `damage_check`, `fee_dues`, `deposit_refund`. Fee items are ticked by hand until hostel fees arrive.

Rules: only `active` students can be admitted; one open admission per student; boys hostels take `male`, girls hostels `female`, mixed takes anyone; a bed must be `vacant` in an `active` room of an `active` hostel. Dates default to today.

Error codes: `HOSTEL_APPLICATION_NOT_FOUND`, `HOSTEL_APPLICATION_EXISTS`, `HOSTEL_APPLICATION_STATE`, `HOSTEL_APPLICATION_NOT_APPROVED`, `HOSTEL_ADMISSION_NOT_FOUND`, `HOSTEL_ALREADY_ADMITTED`, `HOSTEL_STUDENT_NOT_ACTIVE`, `HOSTEL_INACTIVE`, `HOSTEL_GENDER_MISMATCH`, `HOSTEL_ADMISSION_CLOSED`, `HOSTEL_ALREADY_HAS_BED`, `HOSTEL_NO_BED`, `HOSTEL_SAME_BED`, `HOSTEL_SWAP_SELF`, `HOSTEL_BED_NOT_VACANT`, `HOSTEL_ROOM_NOT_ACTIVE`, `HOSTEL_CHECKOUT_NOT_FOUND`, `HOSTEL_CHECKOUT_OPEN`, `HOSTEL_CHECKOUT_CLOSED`, `HOSTEL_CLEARANCE_ITEM_NOT_FOUND`, `HOSTEL_CLEARANCE_PENDING`, `NO_CURRENT_YEAR`.

### Staff app (Module 14: Hostel)

For `WARDEN` and `ASSISTANT_WARDEN`. Same services and shapes as the admin calls above; actions need the matching permission (the assistant warden can view but not admit, move or check out).

| Call                                                                                                                                            | Screen                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `GET /mobile/teacher/hostel/config`                                                                                                             | Which optional screens to show (`enabled_modules`)                |
| `GET /mobile/teacher/hostel/home?hostel_id=`                                                                                                    | `beds` (occupancy) and `residents` (counts)                       |
| `GET /mobile/teacher/hostel/hostels`                                                                                                            | Hostel picker                                                     |
| `GET /mobile/teacher/hostel/rooms`, `.../rooms/:id`                                                                                             | Rooms; one room with who is in each bed                           |
| `GET /mobile/teacher/hostel/beds/available`                                                                                                     | Vacant beds                                                       |
| `GET /mobile/teacher/hostel/students?search=`                                                                                                   | Find a student to admit (`hostel_admission_id`, `application_id`) |
| `GET /mobile/teacher/hostel/applications`, `POST .../applications/:id/{action}`                                                                 | Application inbox                                                 |
| `GET/POST /mobile/teacher/hostel/residents`, `GET/PATCH .../residents/:id`                                                                      | Residents; admit; details                                         |
| `POST /mobile/teacher/hostel/residents/:id/{allocate\|transfer\|swap\|vacate\|checkout}`                                                        | Bed actions and start checkout                                    |
| `GET /mobile/teacher/hostel/checkouts`, `.../checkouts/:id`, `PATCH .../items/:code`, `POST .../complete\|cancel`                               | Clearance checklist                                               |
| `GET /mobile/teacher/hostel/roll-call`, `POST .../roll-call/{mark\|scan\|finish}`, `GET .../residents/:id/roll-calls`                           | Roll call                                                         |
| `GET/POST /mobile/teacher/hostel/leaves`, `GET .../leaves/:id`, `POST .../leaves/:id/{approve\|reject\|cancel}`                                 | Leave and outing                                                  |
| `POST /mobile/teacher/hostel/passes/check`, `POST .../passes/:id/{out\|in}`                                                                     | Hostel gate                                                       |
| `GET/POST /mobile/teacher/hostel/visits`, `POST .../visits/:id/out`, `GET .../visitors/lookup`, `GET .../students/:studentId/approved-visitors` | Visitors                                                          |
| `GET/POST /mobile/teacher/hostel/blocklist`, `DELETE .../blocklist/:id` | Blocked members (`hostel.visitor` to view, `hostel.manage` to add or remove; `409 HOSTEL_ALREADY_BLOCKED`) |

### Roll call, leave, hostel passes and visitors

**Roll call.** Slots `morning`, `evening`, `night`; one roll call per hostel, date and slot; any warden can mark any resident (block wardens mark their own). Statuses `present`, `absent`, `late`, `on_leave`, `outing`, `sick`. Marks can be sent again to correct them, for today or the last 2 days. A student out on a hostel pass gets `suggested_status` `on_leave` or `outing`. `finish` marks everyone left as `unmarked_as` (`present` or `absent`), keeping students out on a pass as away. The first time a resident is marked `absent` in a roll call the parents get `HOSTEL_ABSENT` (push, SMS if push did not reach). Paused while `holiday_mode` is on (`409 HOSTEL_HOLIDAY_MODE`). `scan` reads the student ID card QR (`TZS1`); a replaced card gives `409 HOSTEL_QR_OLD_CARD`.

| Call                                                                                                          | Purpose                             |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `GET /admin/hostel/roll-calls/sheet?hostel_id=&slot=&date=&block_id=&floor_id=&room_id=&unmarked=`            | Residents with marks and `counts`   |
| `POST /admin/hostel/roll-calls/mark` `{ hostel_id, slot, date?, entries: [{ admission_id, status, note? }] }` | Save marks (up to 500)              |
| `POST /admin/hostel/roll-calls/finish` `{ hostel_id, slot, date?, unmarked_as, block_id? }`                   | Close the roll call                 |
| `GET /admin/hostel/roll-calls`                                                                                | Past roll calls with counts         |
| `GET /admin/hostel/admissions/:id/roll-calls?from=&to=`                                                       | One resident (default last 30 days) |

**Leave and outings (the hostel gate pass).** Kinds `home`, `outing` (same day, inside the outing window from settings), `medical`, `festival`, `other`. Numbers `HLV-2026-0001`.

- Asked by the **parent** (Parent app): consent is given by asking; status `pending`; wardens get `HOSTEL_LEAVE_REQUESTED`.
- Recorded by a **warden or the office**: when `parent_consent_for_leave` is on (and the leave is not medical) status is `awaiting_parent` and parents get `HOSTEL_LEAVE_CONSENT_NEEDED`; otherwise `pending`, or `approved` at once with `approve_now`.
- `pending` → `approved` / `rejected` (`hostel.leave_approve`); parents get `HOSTEL_LEAVE_DECIDED`. Approving a non-outing leave also adds an approved **school leave** for those dates, so class attendance shows leave; cancelling cancels it; coming back early shortens it.
- An approved leave carries `qr_token` (`TZH1...`). At the hostel gate: `POST passes/check` (QR or `leave_no`, nothing changes) → `POST passes/:id/out` → `POST passes/:id/in`. Parents get `HOSTEL_STUDENT_LEFT` and `HOSTEL_STUDENT_RETURNED`; `late_minutes` is worked out against `expected_return_at` (to_date at `return_time`, default the hostel in-time).
- Every 10 minutes, students still out 15 minutes after `expected_return_at` raise `HOSTEL_LATE_RETURN` to parents and `HOSTEL_OVERDUE_RETURN` to the wardens, once per leave. `GET leaves?overdue=true` lists them.
- Statuses: `awaiting_parent`, `pending`, `approved`, `rejected`, `cancelled`, `out`, `returned`. Pass verdicts: `can_go_out`, `can_come_in`, `not_approved`, `not_started`, `expired`, `closed`.

| Call                                                                  | Purpose                                                                                                           |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `GET /admin/hostel/leaves`, `GET .../leaves/:id`                      | Filters `hostel_id`, `admission_id`, `status`, `kind`, `overdue`, `on_date`                                       |
| `POST /admin/hostel/leaves`                                           | `admission_id`, `kind`, `from_date`, `to_date?`, `depart_time?`, `return_time?`, `reason`, escort, `approve_now?` |
| `POST /admin/hostel/leaves/:id/{approve\|reject\|cancel}` `{ note? }` | Decide                                                                                                            |
| `POST /admin/hostel/passes/check`, `POST .../passes/:id/{out\|in}`    | Gate                                                                                                              |

**Visitors.** Look up the mobile first (`GET visitors/lookup?mobile=&admission_id=`: blocked? a registered parent or approved visitor?). `POST visits` lets the visitor in (`is_known` is worked out; only the last 4 characters of an ID proof are kept) and parents get `HOSTEL_VISITOR_ARRIVED`; `deny: true` records them as turned away. A blocked number gives `403 HOSTEL_VISITOR_BLOCKED`. `POST visits/:id/out` when they leave; `GET visits?status=inside` is who is in now. Approved visitors (up to 10 per student) are kept by parents in the app or by staff under `students/:studentId/approved-visitors`. The blocked list is `GET/POST /admin/hostel/blocklist`, `DELETE .../blocklist/:id` (`hostel.manage`).

### Parent app (Module 11: Hostel)

| Call                                                                           | Screen                                                                                                                |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/parent/children/:id/hostel`                                       | Hostel card: `in_hostel`, room and bed, warden name and phone, `today` roll calls, `current_leave`, `consent_waiting` |
| `GET /mobile/parent/children/:id/hostel/attendance?from=&to=`                  | Roll call history                                                                                                     |
| `GET/POST /mobile/parent/children/:id/hostel/leaves`                           | My child’s leave (with `qr_token` when approved); ask for leave or an outing                                          |
| `POST .../hostel/leaves/:leaveId/consent` `{ agree, note? }`                   | Answer `HOSTEL_LEAVE_CONSENT_NEEDED`                                                                                  |
| `POST .../hostel/leaves/:leaveId/cancel`                                       | Cancel before the child leaves                                                                                        |
| `GET .../hostel/visits`                                                        | Who visited                                                                                                           |
| `GET/POST .../hostel/visitors`, `DELETE .../hostel/visitors/:visitorId`        | My approved visitors                                                                                                  |
| `GET/POST .../hostel/complaints`, `GET .../complaints/:complaintId`            | My complaints with their timeline; raise one (room is taken from the bed)                                             |
| `POST .../hostel/complaints/:complaintId/rate` `{ rating, comment?, reopen? }` | Rate a resolved complaint (closes it) or reopen it                                                                    |
| `GET .../hostel/conduct`                                                       | Conduct notes the school shares with me                                                                               |

The hostel card (`GET /mobile/parent/children/:id/hostel`) also has `fees` `{ billed, paid, balance, deposit_paid }`. Hostel fee invoices are ordinary fee invoices: they appear and are paid in Module 7 (Student Fees).

Notifications (category `hostel`): to parents `HOSTEL_ADMITTED`, `HOSTEL_BED_CHANGED`, `HOSTEL_CHECKED_OUT`, `HOSTEL_ABSENT`, `HOSTEL_LEAVE_CONSENT_NEEDED`, `HOSTEL_LEAVE_DECIDED`, `HOSTEL_STUDENT_LEFT`, `HOSTEL_STUDENT_RETURNED`, `HOSTEL_LATE_RETURN`, `HOSTEL_VISITOR_ARRIVED`; to wardens `HOSTEL_LEAVE_REQUESTED`, `HOSTEL_OVERDUE_RETURN` (the hostel warden and the block in-charge, or every `WARDEN` when none is set). Push data carries `student_id` and, where it applies, `leave_id` or `visit_id`. Run `npm run seed` so the templates exist.

Error codes: `HOSTEL_HOLIDAY_MODE`, `HOSTEL_NOT_RESIDENT`, `HOSTEL_ROLL_DUPLICATE`, `HOSTEL_QR_INVALID`, `HOSTEL_QR_OLD_CARD`, `HOSTEL_LEAVE_NOT_FOUND`, `HOSTEL_LEAVE_STATE`, `HOSTEL_LEAVE_OVERLAP`, `HOSTEL_OUTING_OUTSIDE_WINDOW`, `HOSTEL_PASS_NOT_VALID`, `HOSTEL_VISIT_NOT_FOUND`, `HOSTEL_VISIT_NOT_INSIDE`, `HOSTEL_VISITOR_BLOCKED`, `HOSTEL_VISITOR_EXISTS`, `HOSTEL_VISITOR_LIMIT`, `HOSTEL_VISITOR_NOT_FOUND`, `HOSTEL_ALREADY_BLOCKED`, `HOSTEL_BLOCK_NOT_FOUND`, `CHILD_NOT_FOUND`.

### Hostel fees, discipline, complaints and maintenance

**Fees.** Each room type has an `annual_fee`. The current year's instalments (`PUT /admin/hostel/fees/schedule` `{ items: [{ label, due_date, share_percent }] }`, shares add up to 100) split it. `POST /admin/hostel/fees/bill` `{ admission_ids?, hostel_id? }` creates **normal fee invoices** (head "Hostel fee", installment `Hostel Term 1`) for every instalment a resident with a bed has not been billed for, plus the one-time caution deposit from settings (`caution_deposit`). It is safe to run again. With `bill_on_admission` on (default) this also happens when a student is admitted into a bed or gets a first bed. Invoices are paid in the Fees module, the Parent app and online payment like any other; advance credit is applied at once. Mid-year admissions are billed from the instalment they joined in; a bed transfer does not re-price invoices already raised. Once any instalment is billed, only labels can change (`409 HOSTEL_SCHEDULE_LOCKED`).

| Call                                                                                                                          | Purpose                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `GET/PUT /admin/hostel/fees/schedule`                                                                                         | Instalments with `invoiced` counts and `locked`                                                      |
| `POST /admin/hostel/fees/bill`                                                                                                | `{ invoices_created, deposits_created, amount, skipped: [{ admission_id, student_name, reason }] }`  |
| `GET /admin/hostel/fees/insights`                                                                                             | `billed`, `collected`, `outstanding`, `residents_with_dues`, `unbilled_residents`, `deposits_held`   |
| `GET /admin/hostel/fees/dues`                                                                                                 | Residents with billed, paid, balance, `unbilled`, `deposit_status`; sort `balance`, `name`, `billed` |
| `GET /admin/hostel/admissions/:id/fees`                                                                                       | One resident's charges (invoice no, due date, paid, balance, deposit settlement)                     |
| `POST /admin/hostel/admissions/:id/deposit/settle` `{ deduction_amount?, deduction_reason?, refund_mode, refund_reference? }` | Records the refund of a paid deposit and ticks the `deposit_refund` checkout item                    |

**Checkout and fees.** `CheckoutDto` now has `hostel_dues` and `deposit_held`. Completing a checkout first ticks `fee_dues` when nothing is due and `deposit_refund` when no deposit is held; it then refuses with `409 HOSTEL_FEE_DUES` while hostel fee is unpaid (unless `fee_dues` is waived) and `409 HOSTEL_DEPOSIT_NOT_SETTLED` while a paid deposit is not settled (unless `deposit_refund` is waived).

**Discipline.** Categories `late_return`, `curfew`, `misconduct`, `ragging`, `fighting`, `damage`, `contraband`, `absent_without_leave`, `other`; severity `minor`, `major`, `critical`; status `open` → `action_taken` → `closed` (or `withdrawn`). Actions `warning`, `counselling`, `parent_meeting`, `fine`, `hostel_suspension` (`suspended_from`, `suspended_to`), `expulsion`, `no_action`. A **fine is raised as a fee fine** (`fee_fine_id`, `fine_status`) and goes through the normal fine approval (`fees.approve`, someone other than the person who raised it), then becomes an invoice. `strikes` counts the resident's cases in the academic year. Parents get `HOSTEL_DISCIPLINE` when `visible_to_parent`.

**Complaints.** Raised by staff (for a hostel, room or resident) or by parents. Priority sets `due_at` (urgent 4 h, high 24 h, normal 3 days, low 7 days); `overdue` when still open after it. Flow `open` → `in_progress` → `resolved` → `closed` (parent rating or staff), or `rejected`; `reopen` from resolved. `resolve` and `reject` need a `note`. Assigning a staff member sends `HOSTEL_TICKET_ASSIGNED`; parents get `HOSTEL_COMPLAINT_UPDATE`; wardens get `HOSTEL_COMPLAINT_NEW` for parent complaints. `POST complaints/:id/maintenance` turns it into a maintenance ticket; finishing the ticket resolves the complaint.

**Maintenance.** Tickets for a hostel, room or bed; `blocks_room: true` sets the room to `maintenance` (no new allocations) until every blocking ticket is done or cancelled. Statuses `open`, `assigned`, `in_progress`, `on_hold`, `done`, `cancelled` (done and cancelled are final). `POST maintenance/:id/charge` `{ admission_id, amount, reason }` raises a damage fee fine for approval (once per ticket).

| Call                                                                                     | Purpose                                                        |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `GET /admin/hostel/conduct/insights`                                                     | Open and overdue cases, complaints and tickets, average rating |
| `GET/POST /admin/hostel/discipline`, `GET .../discipline/:id`                            | Cases; sort `created_at`, `incident_at`, `severity`            |
| `POST /admin/hostel/discipline/:id/{action\|close\|withdraw}`                            | Decide, close or withdraw                                      |
| `GET/POST /admin/hostel/complaints`, `GET/PATCH .../complaints/:id`                      | Complaints; PATCH priority, `assigned_to`, note                |
| `POST /admin/hostel/complaints/:id/{start\|resolve\|close\|reject\|reopen}`              | Move a complaint                                               |
| `POST /admin/hostel/complaints/:id/maintenance`                                          | Complaint to ticket                                            |
| `GET/POST /admin/hostel/maintenance`, `GET/PATCH .../maintenance/:id`, `POST .../charge` | Tickets                                                        |

The Staff app (Module 14) has the same calls under `/mobile/teacher/hostel/...`: `residents/:id/fees`, `conduct/insights`, `discipline` (list, record, action, close), `complaints` (all actions and to-ticket) and `maintenance` (list, raise, update). Fee schedule, billing and deposit settlement stay in the admin web (`hostel.fees`: Admin, AO, Accountant).

New notifications: `HOSTEL_FEE_BILLED`, `HOSTEL_DISCIPLINE`, `HOSTEL_COMPLAINT_UPDATE` (parents); `HOSTEL_COMPLAINT_NEW`, `HOSTEL_TICKET_ASSIGNED` (staff). Run `npm run seed`.

Error codes: `HOSTEL_SCHEDULE_LOCKED`, `HOSTEL_DEPOSIT_NOT_FOUND`, `HOSTEL_DEPOSIT_SETTLED`, `HOSTEL_DEPOSIT_UNPAID`, `HOSTEL_FEE_DUES`, `HOSTEL_DEPOSIT_NOT_SETTLED`, `HOSTEL_CASE_NOT_FOUND`, `HOSTEL_CASE_STATE`, `HOSTEL_COMPLAINT_NOT_FOUND`, `HOSTEL_COMPLAINT_STATE`, `HOSTEL_TICKET_NOT_FOUND`, `HOSTEL_TICKET_STATE`, `HOSTEL_TICKET_EXISTS`, `HOSTEL_ALREADY_CHARGED`, plus the fee fine codes (`STUDENT_NOT_ENROLLED`, `YEAR_CLOSED`) when a fine is raised.

### Hostel life: mess, health, laundry, staff duty, study, lockers, inspections

**Optional modules.** Mess (`mess`), health (`medical`), laundry (`laundry`), staff duty (`staff_duty`), study halls (`study_hall`) and lockers (`lockers`) are switched in `PUT /admin/hostel/settings` `{ enabled_modules }`. While one is off its admin and Staff app routes answer `403 HOSTEL_MODULE_DISABLED`, and its Parent app calls answer the same. Study hours, room assets, inspections and belongings are always on. Data is kept when a module is turned off. New permissions: `hostel.medical`, `hostel.laundry` (wardens; the assistant warden also gets mess, medical and laundry). Run `npm run seed`.

Every call below exists under `/admin/hostel/...` (admin web) and, unless marked, under `/mobile/teacher/hostel/...` (Staff app Module 14) with the same body. Reads need `hostel.view`.

**Mess** (`hostel.mess` to write)

| Call                                                                                                      | Purpose                                                                                                                    |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `GET/PUT mess/menu?hostel_id`                                                                             | Weekly menu, 7 days × `breakfast`, `lunch`, `snacks`, `dinner` (0 = Sunday); a hostel's own rows win over school-wide rows |
| `GET/POST mess/overrides`, `DELETE mess/overrides/:id`                                                    | Menu for one date (festival, special day)                                                                                  |
| `GET mess/day?date&hostel_id`                                                                             | Resolved menu per meal with its `source`                                                                                   |
| `GET mess/headcount?hostel_id&date&meal`                                                                  | Expected eaters by diet (minus students away on leave and meal skips), ate, skipped                                        |
| `GET mess/attendance`, `POST mess/attendance/mark`, `POST mess/attendance/scan` `{ hostel_id, meal, qr }` | Meal attendance (today or yesterday); scan the ID card QR                                                                  |
| `GET/POST mess/skips`, `POST mess/skips/:id/cancel`                                                       | Meal skips (from today, at most 30 days; no overlap: `HOSTEL_MEAL_SKIP_OVERLAP`)                                           |
| `GET/POST mess/feedback`, `GET mess/feedback/summary`                                                     | Ratings 1–5 and averages per meal                                                                                          |

**Health and sick bay** (`hostel.medical`)

| Call                                                                                                                                                  | Purpose                                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `GET health` (filters `status`, `kind`, `admission_id`, `in_sick_bay`), `GET health/:id`                                                              | Health log                                               |
| `POST health` `{ admission_id, kind, symptoms, temperature?, action_taken?, doctor_name?, hospital_visit?, sick_bay?, notify_parent (default true) }` | Record; parents get `HOSTEL_HEALTH` (push, SMS fallback) |
| `PATCH health/:id`, `POST health/:id/discharge`, `POST health/:id/close`                                                                              | Update, leave the sick bay, close                        |
| `GET/POST medications`, `POST medications/:id/stop`                                                                                                   | Medication plans (`times` as `HH:mm`); add and stop are office only, the Staff app gets `403 HOSTEL_MEDICATION_ADMIN_ONLY`                    |
| `GET medications/due?hostel_id&date`, `POST medications/:id/doses` `{ dose_date, dose_time, status given\|missed\|refused, note? }`                   | Medication round                                         |

Each recorded dose sends `HOSTEL_MEDICATION_DOSE` (`student_name`, `medicine`, `status`, `time`, `date`) to the parents and to ADMIN and PRINCIPAL. Students in the sick bay are suggested `sick` in today's roll call.

**Laundry** (`hostel.laundry`): `GET laundry`, `GET laundry/missing`, `GET laundry/:id`, `POST laundry` `{ hostel_id, collected_on?, vendor_name?, items: [{ admission_id, items_given }] }` (`HLB-2026-0001`), `PUT laundry/:id/items`, `POST laundry/:id/sent`, `POST laundry/:id/returned` `{ items: [{ admission_id, items_returned, missing_note? }] }` (residents left out got everything back), `POST laundry/:id/close`.

**Staff duty** (manage with `hostel.staff_duty`; self-service needs only `hostel.view`)

| Call                                                                                                                                  | Purpose                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `GET/POST duty/shifts`, `PATCH/DELETE duty/shifts/:id`                                                                                | Shifts (night shifts may end the next day)                                            |
| `GET duty/roster?hostel_id&from&to`, `POST duty/roster` `{ entries: [...] }`, `DELETE duty/roster/:id`, `POST duty/roster/:id/absent` | Roster; each staff member gets `HOSTEL_DUTY_ASSIGNED`                                 |
| `GET duty/today?hostel_id`                                                                                                            | Today's board with `running_late` and `swap_pending`                                  |
| `GET duty/mine`, `POST duty/roster/:id/check-in`, `POST duty/roster/:id/check-out`                                                    | My duties; check-in opens 30 minutes before the shift, `late_minutes` after the start |
| `POST duty/roster/:id/swap` `{ to_user_id, reason? }`, `GET duty/swaps`, `POST duty/swaps/:id/{approve\|reject\|cancel}`              | Swaps (`HOSTEL_SWAP_REQUEST`); approval moves the duty to the other person            |
| `POST/GET duty/rounds`                                                                                                                | Night rounds                                                                          |
| `GET duty/report?from&to&hostel_id`                                                                                                   | Scheduled, attended, late, absent per staff member (admin only)                       |

**Study hours** (`hostel.study`; always on) and **study halls** (`hostel.study_hall`, module `study_hall`)

| Call                                                                                                                                       | Purpose                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| `GET/POST study/schedules`, `PATCH/DELETE study/schedules/:id`                                                                             | Study sessions for a hostel, block or hall, by weekday (Staff app `POST`/`PATCH` need `hostel.study_hall`; no delete)                                           |
| `GET study/today`, `GET study/sheet?schedule_id&date`, `POST study/mark`                                                                   | Study attendance (`present`, `absent`, `late`, `excused`; students away are suggested `excused`) |
| `GET study/report` (admin), `GET admissions/:id/study` (Staff app: `study/residents/:id`)                                                  | Attendance percent per resident (default sort `class`: class, section, name ascending; also `name`, `percent`, `absent`, `sessions`; rows carry `class_name`, `section_name`), one resident's history                                          |
| `GET/POST study/halls`, `PATCH/DELETE study/halls/:id`, `GET study/halls/:id/seats`                                                        | Halls; capacity creates seats `S1..Sn`                                                           |
| `POST study/halls/:id/allocate` `{ seat_id, admission_id }`, `POST study/seat-allocations/:id/release`, `POST study/halls/:id/auto-assign` | Seats (auto-assign is admin only)                                                                |

**Lockers** (`hostel.locker`, module `lockers`): `GET lockers/summary`, `GET lockers`, `GET lockers/:id`, `POST lockers`, `POST lockers/bulk`, `PATCH/DELETE lockers/:id`, `POST lockers/:id/allocate` `{ admission_id, keys_given, lock_type, deposit? }` (one per student: `HOSTEL_LOCKER_HELD`), `POST locker-allocations/:id/return` `{ keys_returned, damaged?, note? }`. Checkout ticks `locker_return` when no locker is held and refuses with `409 HOSTEL_LOCKER_NOT_RETURNED` while one is (unless waived).

**Room assets, inspections and belongings** (always on)

| Call                                                                                                                                               | Purpose                                                                                                                              |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `GET/POST rooms/:roomId/assets`, `PATCH/DELETE assets/:id`, `GET assets?condition`, `POST assets/apply`                                            | Furniture and fittings per room (`hostel.inventory`)                                                                                 |
| `GET inspections/checklist`, `GET inspections/due?days=30`, `GET inspections`, `GET inspections/:id`                                               | Inspections and rooms due                                                                                                            |
| `POST inspections` `{ room_id, items: [{ item, result ok\|issue\|na, note? }], cleanliness?, notes?, update_assets?, raise_ticket?, raise_case? }` | Inspect a room (`hostel.maintenance`); score = ok ÷ (ok + issue); can raise a repair ticket and a conduct case (`hostel.discipline`) |
| `GET/POST admissions/:id/belongings` (Staff app: `residents/:id/belongings`), `PATCH/DELETE belongings/:id`                                        | Student belongings (`with_student`, `returned_home`, `lost`, `confiscated`)                                                          |

**Parent app (Module 11)** under `/mobile/parent/children/:id/hostel`: `GET mess/menu`, `GET mess/day`, `GET/POST mess/skips`, `POST mess/skips/:skipId/cancel`, `POST mess/feedback` (once per meal, up to 7 days back), `GET health`, `GET medications`, `GET laundry`, `GET study` (schedules, last 30 days of marks, seat), `GET locker`, `GET/POST belongings`.

New notifications: `HOSTEL_HEALTH` (parents), `HOSTEL_DUTY_ASSIGNED`, `HOSTEL_SWAP_REQUEST` (staff).

### Emergency alerts (SOS), hostel rules and parent applications

**SOS.** Any hostel staff member (`hostel.view`) can raise an alert: `POST sos` `{ hostel_id, kind: fire|medical|security|missing_student|natural_disaster|drill|other, message, admission_id?, is_drill?, notify_parents? }` (`SOS-2026-0001`). Wardens, assistant wardens, the principal and admins get `HOSTEL_SOS` by push **and SMS**. With `notify_parents` (never for drills) every resident's parents get `HOSTEL_SOS_PARENT`. The headcount (`GET sos/:id`) lists every resident with `status` `safe` / `missing` / `injured` / `away` (students out on a pass are suggested `away`) and `counts`; `POST sos/:id/mark` `{ entries: [{ admission_id, status }] }`, `POST sos/:id/resolve|cancel` `{ note? }` need `hostel.attendance`. `GET sos/active` drives a red banner on the hostel home. Same calls in the Staff app under `/mobile/teacher/hostel/sos...`.

**Rules.** The rules text and timings from settings have a `version` (it changes when either changes). Parents read `GET /mobile/parent/children/:id/hostel/rules` and agree with `POST .../rules/acknowledge`. Staff see who agreed: `GET /admin/hostel/rules/acknowledgements?acknowledged=false` (also in the Staff app) and `GET /admin/hostel/rules/acknowledgements/summary`.

**Parent applications.** `GET /mobile/parent/children/:id/hostel/options` (hostels that fit the child's gender with vacant beds, room types with annual fee, caution deposit, `in_hostel`), `GET/POST .../hostel/applications` `{ hostel_id?, room_type_id?, wanted_from?, reason? }` (source `parent`; wardens and admins get `HOSTEL_APPLICATION_NEW`). The office decides as usual.

Error codes: `HOSTEL_SOS_NOT_FOUND`, `HOSTEL_SOS_CLOSED`.

### Hostel reports

`GET /admin/hostel/reports/{summary|occupancy|attendance|leaves|visitors|fees|discipline|complaints|mess|health}` with `hostel_id?`, `from?`, `to?` (default the last 30 days, at most 366 days; `from` after `to` → `400`), `top?` (1–50, default 10). Permission `hostel.reports` (Admin, Principal, AO, Warden). `/export` returns an Excel file for `occupancy`, `attendance`, `leaves`, `fees` and `discipline`.

- `occupancy` is a snapshot (beds per hostel, block and room type). `fees` covers the academic year being viewed (`X-Academic-Year-Id`), rent only.
- `attendance`: present % = (present + late) ÷ (present + late + absent); away and sick are left out. Daily trend and top absentees.
- `leaves`: by kind and status, late returns with average late minutes, parent vs warden requests. `visitors`: by day, denied, unknown visitors, average stay.
- `discipline`: by category, severity, month and action, fines raised, residents with 3 or more cases. `complaints`: by category and status, average resolution hours, SLA met %, average rating, plus maintenance tickets, cost and days to fix.
- `mess` and `health` follow their modules (`403 HOSTEL_MODULE_DISABLED` when off).
- `summary` returns the headline numbers of all of them in one call.

### Demo data

`npm run seed:demo` (after the migrations and `npm run seed`) adds a Boys and a Girls hostel with blocks, floors, room types, 48 rooms and 160 beds, about 30 residents, applications, roll calls, leave, visitors, cases, complaints, tickets, a weekly menu, health and medication, laundry, duty roster, a study hall, lockers, room assets and an inspection. Sign in as the warden `9000000019` or the assistant warden `9000000020`. Hostel fees are not invoiced by the seed: click **Bill hostel fees** on the Hostel fees page (or `POST /admin/hostel/fees/bill`).

Error codes: mess `HOSTEL_MENU_OVERRIDE_NOT_FOUND`, `HOSTEL_MEAL_SKIP_NOT_FOUND`, `HOSTEL_MEAL_SKIP_STATE`, `HOSTEL_MEAL_SKIP_OVERLAP`, `HOSTEL_MEAL_DUPLICATE`, `HOSTEL_MESS_FEEDBACK_EXISTS`; health `HOSTEL_HEALTH_NOT_FOUND`, `HOSTEL_HEALTH_CLOSED`, `HOSTEL_SICK_BAY_STATE`, `HOSTEL_MEDICATION_NOT_FOUND`, `HOSTEL_MEDICATION_STOPPED`, `HOSTEL_MEDICATION_NOT_DUE`; laundry `HOSTEL_LAUNDRY_NOT_FOUND`, `HOSTEL_LAUNDRY_STATE`, `HOSTEL_LAUNDRY_DUPLICATE`, `HOSTEL_LAUNDRY_NOT_IN_BATCH`; duty `HOSTEL_SHIFT_NOT_FOUND`, `HOSTEL_SHIFT_INACTIVE`, `HOSTEL_SHIFT_IN_USE`, `HOSTEL_SHIFT_NAME_TAKEN`, `HOSTEL_DUTY_NOT_FOUND`, `HOSTEL_DUTY_STATE`, `HOSTEL_DUTY_CLASH`, `HOSTEL_DUTY_NOT_YOURS`, `HOSTEL_DUTY_TOO_EARLY`, `HOSTEL_DUTY_OVER`, `HOSTEL_DUTY_NOT_STARTED`, `HOSTEL_SWAP_NOT_FOUND`, `HOSTEL_SWAP_STATE`, `HOSTEL_SWAP_PENDING`, `HOSTEL_SWAP_NOT_YOURS`; study `HOSTEL_STUDY_SCHEDULE_NOT_FOUND`, `HOSTEL_STUDY_INACTIVE`, `HOSTEL_STUDY_NOT_SCHEDULED`, `HOSTEL_STUDY_DUPLICATE`, `HOSTEL_STUDY_HALL_NOT_FOUND`, `HOSTEL_STUDY_HALL_CLOSED`, `HOSTEL_STUDY_HALL_OCCUPIED`, `HOSTEL_STUDY_HALL_IN_USE`, `HOSTEL_STUDY_HALL_NAME_TAKEN`, `HOSTEL_STUDY_HALL_SEATS_TAKEN`, `HOSTEL_SEAT_NOT_FOUND`, `HOSTEL_SEAT_INACTIVE`, `HOSTEL_SEAT_TAKEN`, `HOSTEL_SEAT_ALREADY_GIVEN`, `HOSTEL_SEAT_ALLOCATION_NOT_FOUND`, `HOSTEL_SEAT_RELEASED`; lockers `HOSTEL_LOCKER_NOT_FOUND`, `HOSTEL_LOCKER_NO_TAKEN`, `HOSTEL_LOCKER_ALLOTTED`, `HOSTEL_LOCKER_NOT_AVAILABLE`, `HOSTEL_LOCKER_HELD`, `HOSTEL_LOCKER_ALLOCATION_NOT_FOUND`, `HOSTEL_LOCKER_RETURNED`, `HOSTEL_LOCKER_NOT_RETURNED`; rooms `HOSTEL_ASSET_NOT_FOUND`, `HOSTEL_BELONGING_NOT_FOUND`, `HOSTEL_INSPECTION_NOT_FOUND`, `ASSET_NOT_FOUND`.

## Academic year

Meetings, diary posts, announcements and chats belong to the academic year they were created in. Every list (apps and admin web) shows only the **current** academic year; when the school switches to a new year, last year's history is no longer shown (the records stay in the database). An old record opened by id returns 404.

**Viewing an earlier year (admin web only).** On `/admin/*` routes the web may send `X-Academic-Year-Id: <id>` to see an earlier year: attendance, students (only those enrolled that year, with their class that year), exams and results, fees, diary, leave, timetable and the dashboard then use that year instead of the current one. Leave the header out (or send the current year's id) for normal use.

| Case                                        | Answer                                             |
| ------------------------------------------- | -------------------------------------------------- |
| Earlier year, `GET`                         | 200, that year's data                              |
| Earlier year, `POST`/`PUT`/`PATCH`/`DELETE` | 403 `YEAR_READ_ONLY` (earlier years are read only) |
| Year of another school                      | 404 `ACADEMIC_YEAR_NOT_FOUND`                      |
| Not a number                                | 400 `INVALID_ACADEMIC_YEAR`                        |

**Year status.** Every academic year has a `status`, with who and when for each step (`activated_at`/`activated_by`, `closed_at`/`closed_by`, `archived_at`/`archived_by`; the `_by` fields are names) and an optional `description`:

| Status     | Meaning                                                                                                                  | How it gets there                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `draft`    | Planned, not started                                                                                                     | New year without `is_current`                                                   |
| `active`   | The current year (`is_current: true`); only one per school                                                               | `POST /admin/academic-years/{id}/activate` (or `PATCH` with `is_current: true`) |
| `closed`   | An earlier year: its dates and fee plans are locked, but dues can still be collected, discounted, cancelled and reversed | Automatically, when another year is activated; or restore from archived         |
| `archived` | Frozen: no fee changes at all, not even payments (409 `YEAR_ARCHIVED`)                                                   | `POST /admin/academic-years/{id}/archive`, only from `closed`                   |

`GET /admin/academic-years` needs no permission: every signed-in user of the school can read the years (the admin web year picker loads it on every page). `POST /admin/academic-years/{id}/restore` takes an archived year back to `closed`. An archived year must be restored before it can be activated. The active year cannot be archived; activate another year first. Dates of a new or edited year may not overlap another year (409 `YEAR_OVERLAPS`). Permission `schools.manage`. Existing years were set on upgrade: the current year `active`, years that ended before it `closed`, the rest `draft`.

`/mobile/*`, `auth/*` and `me/*` ignore the header: the Staff and Parent apps always show the current year.

**Year by year on the dashboard.** `GET /admin/dashboard/year-performance` returns `{ years: [...] }`, one row per academic year, newest first, up to the current year, so the office can compare years. Each row has `academic_year`, `studies` (published exams, average result %, pass rate, fail rate, % of papers absent), `attendance` (student %, students below 75%, staff %), `activities` (achievements, sports, podium finishes, students taking part, points, highest level), `students` (enrolled, promoted, left) and `fees` (billed, collected, collection %, and `heads`: the same for every fee head such as Tuition, Sports or Transport, biggest first; a payment is shared across its invoice lines by amount, and `is_transport` marks the bus fee). A section is `null` without its permission, the same as the dashboard. It lists every year whatever `X-Academic-Year-Id` says.

## Live updates (socket.io `/comm`)

Connect once after sign-in: `io('<server>/comm', { auth: { token: access_token } })`. The server puts you in your own room and sends:

| Event                 | When                                                                                                                                                |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chat.message`        | A new message in one of my conversations (also my own, for my other devices)                                                                        |
| `chat.read`           | `{ thread_id, reader_id, read_at, message_ids }`: the other person read my messages                                                                 |
| `chat.updated`        | The school hid or restored a message                                                                                                                |
| `chat.typing`         | `{ thread_id, user_id }`. Send `chat.typing { thread_id }` while typing                                                                             |
| `meeting.status`      | `{ meeting_id, status, ends_at, extended_minutes, ended_at, end_reason, by }` on booking, start, extension, over time, end and cancel               |
| `meeting.reminder`    | `{ meeting_id, kind: "start" }` 10 minutes before; `{ kind: "ending", minutes_left: 5, ends_at }` 5 minutes before the end: show it inside the call |
| `meeting.participant` | `{ meeting_id, user_id, party, action: "joined" or "left" }`                                                                                        |
| `meeting.message`     | A message in the meeting chat (same shape as `POST .../messages` returns; `mine` is `false` here, compare `sender.id`)                              |
| `meeting.note`        | Parent only: `{ meeting_id, note_id }` when the teacher shares a note                                                                               |

## Video meetings (Agora)

A teacher and a parent book a video call about one child. Either side can book it; both join from the app with `agora_rtc_engine`. The teacher is the **host**: only the host can extend or end the meeting. The admin web only lists meetings and their call log.

Lifecycle (example 10:00 to 10:30):

- Booking: `scheduled`, `MEETING_SCHEDULED` push to the other person, `MEETING_REMINDER` 10 minutes before the start.
- 09:50: join opens. The first join makes it `in_progress` and records the actual start.
- 10:25: `MEETING_ENDING` push and a `meeting.reminder` (`kind: ending`) event: show it inside the call.
- 10:30: the status becomes `time_exceeded`. **Nobody is disconnected**; people keep talking and can still join. The host can extend (`POST .../extend { "minutes": 10 }`, 120 minutes in total), which moves `ends_at` and sets it back to `in_progress`.
- The host ends it: `completed`, actual end and length saved, every attendance row closed, no new tokens, and the server asks Agora to remove everyone from the channel (kicking rule).
- A meeting nobody joins becomes `missed` 30 minutes after its end. A running meeting that everyone left more than 15 minutes ago, after its end time, closes itself as `completed` (`end_reason: empty`).

Tokens are short-lived (15 minutes). Renew with `POST .../token` on `onTokenPrivilegeWillExpire`; a completed meeting gets no new token (`409 MEETING_ENDED`). After a network drop, call `join` again: it records a new attendance row.

Every meeting has `from` (who booked), `to`, `teacher`, `parent`, `student`, `host_id`, `academic_year`, `ends_at` (with extensions), `extended_minutes`, `can_join`, `join_opens_at`, `join_closes_at` (only before it starts), `call_minutes` (actual length) and `end_reason`.

### Staff app (Teacher, HOD, Principal)

| Call                                          | Screen                                                                                                                                       |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/teacher/meetings?scope=upcoming` | My meetings; `scope` is `upcoming` (default), `past` or `all`                                                                                |
| `GET /mobile/teacher/students/{id}/parents`   | Parents of the student who have the app, primary first                                                                                       |
| `POST /mobile/teacher/meetings`               | `{ "student_id": 12, "parent_user_id": 31, "title": "Maths progress", "scheduled_at": "2026-11-11T10:00:00+05:30", "duration_minutes": 30 }` |
| `GET /mobile/teacher/meetings/{id}`           | One meeting with `call_log`                                                                                                                  |
| `POST /mobile/teacher/meetings/{id}/join`     | `{ "platform": "android" }` → `{ provider, app_id, channel_name, uid, token, expires_at, role: "host", meeting }`                            |
| `POST /mobile/teacher/meetings/{id}/token`    | Fresh token during the call                                                                                                                  |
| `POST /mobile/teacher/meetings/{id}/leave`    | I left; I can rejoin                                                                                                                         |
| `POST /mobile/teacher/meetings/{id}/extend`   | Host: `{ "minutes": 10 }`                                                                                                                    |
| `POST /mobile/teacher/meetings/{id}/end`      | Host: end for everyone                                                                                                                       |
| `POST /mobile/teacher/meetings/{id}/cancel`   | `{ "reason": "..." }` before it starts                                                                                                       |

### Parent app

`GET /mobile/parent/meetings`, `GET /mobile/parent/children/{id}/teachers`, `POST /mobile/parent/children/{id}/meetings` `{ "teacher_user_id": 9, "title": "...", "scheduled_at": "...", "duration_minutes": 15 }`, `GET /mobile/parent/meetings/{id}`, `join` (role `participant`), `token`, `leave` and `cancel`. Parents cannot extend or end.

### When a meeting ends

| Case                             | What happens                                                                                                                                                                          |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Teacher presses End              | `completed`, `end_reason: host_ended`, straight away                                                                                                                                  |
| Everyone has left (cut the call) | `completed`, `end_reason: empty`, **5 minutes** after the last person left, even before the end time (rejoining within those 5 minutes keeps it open)                                 |
| Time is up                       | **10 minutes after the end time** (extensions included) it closes as `completed`, `end_reason: time_up`, the Agora channel is ended for everyone and Join returns `409 MEETING_ENDED` |
| Nobody joined                    | `missed` 30 minutes after the end time                                                                                                                                                |

`join_closes_at` on every meeting is the last moment Join works: show it as the link expiry. Extending (host, up to 120 minutes in total) moves the end time and so the expiry.

### Agora uid

`POST …/meetings/{id}/join` returns `uid` = user id × 2 for the teacher side and user id × 2 + 1 for the parent side, so one person who is both teacher and parent can join from two phones without Agora kicking one off. Always use the `uid` from the join response; never build it from the user id.

### Accept or decline (like a Teams invite)

Whoever books a meeting, the **other side** gets it as an invite: `response` is `pending`, then `accepted` or `declined` (with an optional `response_note`).

| Call                                                     | Who                                          |
| -------------------------------------------------------- | -------------------------------------------- |
| `POST /mobile/teacher/meetings/{id}/accept` · `/decline` | Teacher, for a meeting the **parent** booked |
| `POST /mobile/parent/meetings/{id}/accept` · `/decline`  | Parent, for a meeting the **teacher** booked |

Body (optional): `{ "note": "Busy with exam duty" }`. The side that booked gets a push (`MEETING_ACCEPTED` / `MEETING_DECLINED`, category `meeting`, with `meeting_id`) and the `meeting.status` socket event now carries `response`.

- **Joining needs the reply `accepted`.** `can_join` is false while `response` is `pending` or `declined`; `POST .../join` returns `409 MEETING_NOT_ACCEPTED` or `409 MEETING_DECLINED`. Declining does not cancel; the booker can cancel or book another time.
- **No meeting with yourself:** a person who is both teacher and parent cannot book a meeting with themselves (`400 SAME_PERSON`). **Chat with yourself is allowed** (for example to share a file as the teacher with yourself as the parent). In the pickers (`/students/{id}/parents`, `/children/{id}/teachers`) that person comes with `is_me: true`: hide them when booking a meeting, show them for chat.
- A **declined** meeting does not hold the time slot: the same teacher and parent can book that time again.
- `join_closes_at`: for a meeting nobody has joined yet it is the **end time** (it becomes `missed` then); once it is live it is the end time + 10 minutes (hard stop).
- `in_call: { teacher, parent }` and `active_participants` (0, 1 or 2) show who is in the call right now. Ring only when the other side is in and you are not.
- When the **last person leaves** (`POST .../leave`), the meeting ends at once: `status: completed`, `end_reason: empty`, and any ring is cancelled. If someone drops without calling leave, it closes 5 minutes after the last activity.
- The reply can be changed (decline → accept) until the meeting starts.
- `403 NOT_MEETING_INVITEE` if the side that booked tries to reply; `409 MEETING_REPLY_CLOSED` once the meeting started, ended or was cancelled.
- Every meeting in lists and details has `response`, `responded_at`, `response_note`; `to` is the invited person.

### Incoming call ring and cancel

When one side joins (`POST .../join` succeeds) and the other side is not in the call, the API rings the other side. The joiner is never rung.

Ring and cancel arrive as a **data-only, high-priority push** (no title or body, every value a string) and as the socket event `meeting.call` with the same payload:

```json
{
  "category": "call",
  "event": "ring",
  "call_id": "c_8f21a3b4c5d6",
  "meeting_id": "11",
  "channel_name": "tzs_1_62b42c63d586b740",
  "caller_name": "Arun Prakash",
  "caller_role": "teacher",
  "student_name": "Harini Arun",
  "timeout_seconds": "45"
}
```

`caller_role` is the role of the person calling (pick the join endpoint for the **other** role on Accept). A `cancel` has the same `call_id` and fields plus `reason`:

| reason        | When                                                        |
| ------------- | ----------------------------------------------------------- |
| `answered`    | The rung side joined                                        |
| `declined`    | The rung side tapped Decline (`POST .../reject-call`)       |
| `caller_left` | The caller left before it was answered                      |
| `ended`       | The host ended the meeting, or it closed (empty or time up) |
| `timeout`     | Nobody answered in 45 seconds                               |

| Endpoint                                         | Who                                             |
| ------------------------------------------------ | ----------------------------------------------- |
| `POST /mobile/teacher/meetings/{id}/reject-call` | Teacher declines a ringing call from the parent |
| `POST /mobile/parent/meetings/{id}/reject-call`  | Parent declines a ringing call from the teacher |

- Accept = `POST .../join` as usual (it also sends `cancel` with `answered` to the caller's other devices).
- `reject-call` is safe to repeat; if the ring already stopped nothing happens. No body.
- One ring at a time per meeting. Rejoining while the other side is in the call does not ring.
- **Rings only the phone signed in for that side.** The ring and cancel go to the devices registered with `POST /me/devices` whose `app` matches the side being called (`staff` for the teacher, `parent` for the parent), never to every phone of the user. A person who is both teacher and parent is not rung on their Staff app for a parent call. Devices registered without `app` (or `mobile`) are used only when the user has no device for the other side. So the app must send `app: "staff"` or `app: "parent"` (the selected side) with `push_token` after login and whenever the user switches side.
- Delivery: `CALL_PUSH_DRIVER` (`kafka` → Notification Service template `school_call` with `dataOnly: true`, `data`, `priority: high`, `ttl`; `onesignal` → OneSignal data-only with `content_available`, `priority 10`, `include_aliases.external_id`; `fcm` → FCM data message, Android priority high). Empty = same as `PUSH_DRIVER`.
- iOS VoIP (PushKit through APNs) is not in this phase: it needs the Apple VoIP certificate.

### Notes, meeting chat and recap

Both apps use the same paths under `/mobile/teacher/meetings/{id}` and `/mobile/parent/meetings/{id}`. Everything is current academic year only, like the meetings themselves.

| Call                                   | What it does                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET .../notes`                        | My notes plus the teacher's shared notes, oldest first. Each note has `author`, `author_party`, `body`, `shared`, `shared_at` and `mine`                                                                                                                                                                                                                                 |
| `POST .../notes`                       | Teacher: `{ "body": "...", "shared": true }`; `shared: true` shows it to the parent and sends `MEETING_NOTES_SHARED`. Parent: `{ "body": "..." }`, always private                                                                                                                                                                                                        |
| `PATCH .../notes/{noteId}`             | Edit my note. Teacher can also send `shared` (sharing tells the parent once; `false` hides it again)                                                                                                                                                                                                                                                                     |
| `DELETE .../notes/{noteId}`            | Delete my note                                                                                                                                                                                                                                                                                                                                                           |
| `GET .../messages?before_id=&limit=50` | Meeting chat, newest first, `{ items, has_more }`                                                                                                                                                                                                                                                                                                                        |
| `POST .../messages`                    | `{ "body": "...", "file_id": null }` (file from `POST /files`). Open from 10 minutes before the start until the meeting ends; the other person gets `meeting.message` on `/comm`                                                                                                                                                                                         |
| `GET .../recap`                        | After a `completed` or `missed` meeting: `{ meeting, call_minutes, attendance, notes, message_count, messages }`. `attendance` has the teacher then the parent with `attended`, `minutes`, `sessions` (reconnects), `first_joined_at`, `last_left_at`, `platforms`; overlapping app and Agora records count once. `messages` is the whole chat, oldest first (up to 500) |

Notes are allowed before, during and after a meeting, but not on a cancelled one (`409 MEETING_CANCELLED`). Someone else's note returns `404 NOTE_NOT_FOUND`. The chat answers `409 MEETING_NOT_OPEN` before the join window, `409 MEETING_CHAT_CLOSED` once the meeting has ended (history stays readable) and `409 MEETING_CANCELLED`. The recap answers `409 MEETING_NOT_OVER` while the meeting is still scheduled or running. The video itself is not recorded.

### Admin web and server

`GET /admin/meetings` (filters `status`, `when`, `scheduled_by`, `teacher_user_id`, `guardian_id`, `student_id`, `date_from`, `date_to`), `/insights` and `/{id}` with the call log. Permission `meetings.view`.

Server settings: `AGORA_APP_ID` and `AGORA_APP_CERTIFICATE` (tokens), `AGORA_TOKEN_TTL_SECONDS` (default 900), `AGORA_CUSTOMER_ID` and `AGORA_CUSTOMER_SECRET` (Agora console → RESTful API; needed to remove everyone when the host ends), `AGORA_REST_URL`, and `AGORA_WEBHOOK_SECRET` (Agora console → Notifications, pointed at `POST /api/v1/integrations/agora/events`; join and leave events 103–108 then fill the call log with what Agora saw, including network drops). Without the customer keys, ending still blocks new tokens, and anyone still connected drops when their 15-minute token runs out.

## Homework (formerly Digital diary)

Teachers post **homework**, **remarks**, **feedback** or **notes** to a whole class (only if they teach every section), a section, or chosen students (up to 60), with up to 5 files and, for homework, a due date. There is no office review: every post reaches parents at once (`diary_review_mode` is always `none` and can no longer be changed). The office can still hide a post. Shown as **Homework** in the admin web; the API routes keep the `diary` name. Published posts reach parents with a `DIARY_POSTED` push.

| Call                                                     | Screen                                                                                                                                                                                                                                   |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/teacher/diary?status=&type=&section_id=`    | My posts this year with `seen_count` of `recipient_count`                                                                                                                                                                                |
| `POST /mobile/teacher/diary`                             | `{ "type": "homework", "scope": "section", "section_id": 4, "title": "Exercise 4.2", "body": "...", "subject_id": 7, "due_date": "2026-11-12", "file_ids": [41] }`; `scope: "students"` with `student_ids`, or `"class"` with `class_id` |
| `GET /mobile/teacher/diary/{id}`                         | With every student and when their parent saw it                                                                                                                                                                                          |
| `PATCH /mobile/teacher/diary/{id}`                       | Edit a post the office sent back earlier (`rejected`); new posts are published at once, so delete and post again to change one                                                                                                           |
| `DELETE /mobile/teacher/diary/{id}`                      | Removes it from the feed                                                                                                                                                                                                                 |
| `GET /mobile/parent/children/{id}/diary?type=`           | Parent feed (published only) with `seen`                                                                                                                                                                                                 |
| `POST /mobile/parent/children/{id}/diary/{entryId}/seen` | Mark as seen                                                                                                                                                                                                                             |

Office: `GET /admin/diary` (+ `/insights`, `/{id}`), `POST /admin/diary/{id}/approve`, `/reject { "note" }` (the teacher gets `DIARY_REJECTED`), `/hide { "note" }` and `/restore`. Permissions `diary.view` and `diary.moderate`.

## Announcements

The office writes announcements (circulars) for `everyone`, `parents`, `staff`, `classes` (parents of chosen `class_ids` / `section_ids`) or `individuals` (parents of chosen `student_ids` and chosen staff `staff_user_ids`). Each can be a draft, scheduled (`publish_at`), or sent now (`publish_now: true`), with an optional `expires_at` and up to 5 attachments (`file_ids` from `POST /files` with purpose `announcement_attachment`; PDF, JPG, PNG or WEBP only). Urgent ones (`priority: urgent`) also go by SMS when the push does not arrive.

A sent announcement can still change its title, message, urgency, expiry and files: it gets `edited_at`, readers keep their read state, and `notify_again: true` sends `ANNOUNCEMENT_UPDATED` to everyone again. Who receives it cannot change after sending (409 `ANNOUNCEMENT_AUDIENCE_LOCKED`). Delete works at any stage and removes it from every feed.

Every app reads them the same way:

| Call                                 | Screen                                                                                                                                                                                                                                          |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /me/announcements`              | Announcements sent to me this year, newest first, with `is_read`, `attachments` and `edited_at`. Filters: `unread`, `search` (title and message), `priority`, `from` / `to` (sent date), `student_id` (parents: only those sent for that child) |
| `GET /me/announcements/unread-count` | Badge                                                                                                                                                                                                                                           |
| `GET /me/announcements/{id}`         | One                                                                                                                                                                                                                                             |
| `POST /me/announcements/{id}/read`   | Mark read                                                                                                                                                                                                                                       |

Office: `GET`/`POST /admin/announcements`, `GET`/`PATCH`/`DELETE /admin/announcements/{id}`, `POST .../publish`, `POST .../archive`, `GET /admin/announcements/insights` and `GET .../readers` (paged; `state=read|unread`, `segment=parent|staff`, `class_id`, `search`; parent rows list the children they received it for as `students`). Permissions `announcements.view` and `announcements.manage`.

## Events and RSVP

The office creates school events with a title, description, `event_date`, `start_time` / `end_time` (24-hour; both empty = all day), `venue` and audience `school` or `classes` (`class_ids` / `section_ids`). `rsvp_required` asks parents to reply until `rsvp_deadline` (empty = until the event starts). Invited students are the current year's active students of the audience, so new admissions are included.

Parent app (Module 8, Academic Calendar & Holidays):

| Call                                  | Screen                                                                                                                                                                                                                                                |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/parent/events?from=&to=` | Calendar or list: events my children are invited to, newest date first. `search`, `student_id`. Each has `my_rsvps` (one per invited child, `response` null until replied), `rsvp_open`, and `status` `published` or `cancelled` with `cancel_reason` |
| `GET /mobile/parent/events/{id}`      | One event                                                                                                                                                                                                                                             |
| `PUT /mobile/parent/events/{id}/rsvp` | `{ "student_id": 12, "response": "attending" }` (`attending`, `not_attending`, `maybe`). Change it any time until the deadline; after it, 409 `EVENT_RSVP_CLOSED`                                                                                     |

Notifications (push, category `announcement`, data `event_id`): `EVENT_PUBLISHED` when published, `EVENT_UPDATED` when the date, time or venue changes, `EVENT_CANCELLED`, `EVENT_REMINDER` the day before at 18:00 (not to children marked Not attending) and 2 hours before the start (to Attending and Maybe; to everyone invited when no reply is asked), and `EVENT_RSVP_REMINDER` in the last day before the reply deadline to parents who have not replied. The `event-reminders` job runs every 10 minutes and sends each reminder once.

Office: `GET /admin/events` (month view with `from` / `to`; `status`, `class_id`, `upcoming`, search; sort `event_date`, `title`), `GET /admin/events/insights`, `POST /admin/events` (`publish: true` to tell parents now), `GET`/`PATCH`/`DELETE /admin/events/{id}`, `POST .../publish`, `POST .../cancel` `{ reason }`, and `GET .../responses` (every invited student with `response` or `no_response`, who replied and when, parent mobile; filters `response`, `class_id`, search). Each event has `counts` (`invited`, `attending`, `not_attending`, `maybe`, `no_response`). Permissions `events.view` and `events.manage` (Principal, AO; school admin has all).

## Online classes (teacher + parent)

A teacher creates a Google Meet link themselves (outside the app), schedules an online class around it and shares it with a section or chosen students. The app shows a Join button that opens the link externally; this API never creates, hosts or ends the meeting itself. Not connected to the Meetings module (Agora 1:1 video calls) or the admin Academics online-classes routes.

Teacher app (Module 15, Online Classes):

| Call                                                | What it does                                                                                                                                                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /mobile/teacher/online-classes?status=`        | My classes, soonest first. `status` filters `scheduled`, `live`, `completed`, `cancelled`                                                                                                             |
| `POST /mobile/teacher/online-classes`               | `{ title, scope, section_id?, student_ids?, scheduled_at, meet_link? }`. `scope` is `section` or `students` (up to 60 students, no duplicates). `scheduled_at` is ISO 8601 with offset, must be in the future. `meet_link` is optional at creation; add it later with addLink. 403 `NOT_YOUR_SECTION`; 409 `NO_STUDENTS`                                                     |
| `GET /mobile/teacher/online-classes/{id}`           | One class with every recipient student                                                                                                                                                                |
| `POST /mobile/teacher/online-classes/{id}/link`     | `{ meet_link }` adds the link, or replaces an existing one. Only while `status = scheduled`. Flips `link_status` to `ready` and re-notifies parents. 409 `ONLINE_CLASS_WRONG_STATUS`                 |
| `POST /mobile/teacher/online-classes/{id}/cancel`   | `{ reason? }`. Only while `status = scheduled`. 409 `ALREADY_CANCELLED`, `ONLINE_CLASS_WRONG_STATUS`                                                                                                   |

`meet_link` must start with `https://meet.google.com/` (400 `VALIDATION_FAILED` on `meet_link` otherwise). A class without a link yet shows `link_status: "pending"` and no Join button; once added, `link_status: "ready"`.

Parent app (Module 12, Online Classes): `GET /mobile/parent/children/{id}/online-classes` lists every online class shared for that child, newest first, with `teacher`, `scheduled_at`, `link_status`, `meet_link` (null until ready) and `status`/`cancel_reason`. The app opens `meet_link` externally (`url_launcher`) on Join; hide the button while `link_status` is `pending`.

**Notifications** (push, category `meeting`, `data.screen = "online_class"`, `data.class_id`): `ONLINE_CLASS_SCHEDULED` when shared with a link ready, or `ONLINE_CLASS_SCHEDULED_PENDING` when shared without one yet (two template variants were chosen over one conditional template so each message reads naturally without an awkward "link pending" clause bolted onto a "join now" sentence). `ONLINE_CLASS_LINK_READY` when a pending link is added. `ONLINE_CLASS_REMINDER_TOMORROW` exactly 24 hours before `scheduled_at`, and `ONLINE_CLASS_REMINDER_SOON` exactly 15 minutes before; both fire regardless of `link_status` (a reminder about today's class is still useful even if the link is not ready yet — the app just hides Join). `ONLINE_CLASS_CANCELLED` on cancel. The `online-class-reminders` job runs every 10 minutes and claims each reminder column before sending, so a class is reminded at most once per reminder type even if two runs overlap.

## HOD dashboard (teacher app)

One global HOD per school today (not department-scoped — `staff.department` is a free-text field, not a structured entity, and only one HOD account is ever seeded). The dashboard is school-wide: every teacher, every section, every student.

Teacher app (Module 16, HOD Dashboard), `@RequireRoles(HOD)`:

| Call                                               | What it does                                                                                                                                                 |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /mobile/teacher/hod/dashboard`                | Teachers present/absent/late/on-leave today (from the staff attendance board), classes with attendance not yet marked today, leave requests waiting on this HOD, school-wide below-average and top-performing students (current year's published exams, top/bottom 10 each), every teacher's workload (scheduled/assigned periods a week, from `admin/timetable/workload`), and the HOD's own timetable (since an HOD still teaches) |
| `POST /mobile/teacher/hod/approvals/{id}/decision` | `{ status: 'approved'\|'rejected', note? }`. Same `StaffLeaveService.decide()` the admin app uses; an HOD approval moves the request to `pending_principal`, a final approver (principal) closes it. 409 `LEAVE_NOT_PENDING`; 403 `OWN_LEAVE`, `NOT_APPROVER`                                                           |

No new tables, no new permission: this reuses `AttendanceService`, `StaffAttendanceService`, `StaffLeaveService` and `TimetableService` as-is. No web screen — this is a quick-glance, quick-approve mobile dashboard, not an admin configuration surface.

## Chat (teacher and parent)

**Each academic year starts fresh.** Conversations belong to an academic year. When a new year becomes current, the earlier year's conversations are **soft-deleted** (hidden from the Staff and Parent apps, kept in the database) by an hourly job. Two years after that academic year ends they are **deleted for good** (messages and audit log too). A year created ahead of time is never touched.

The office can still read an archived year: `GET /admin/chat/threads?academic_year_id=<earlier year id>` lists it (each thread has `archived: true`) and `GET /admin/chat/threads/{id}` opens it read-only. Without `academic_year_id` the list is the current year. Code: `chat/chat-retention.service.ts` (`CHAT_KEEP_YEARS = 2`).

One conversation per teacher, parent and child per academic year. Messages are saved first, then delivered live over `/comm` with a `CHAT_MESSAGE` push.

Office hours (School setup, default 08:00–17:00, Monday to Saturday, not on holidays): a parent message sent outside them is saved and shown to the teacher, but the teacher's push waits until office hours start (`held_for_office_hours: true`; the thread's `office_hours.next_open_at` says when). Teachers can write at any time.

| Call                                                                  | Screen                                                                             |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `GET /mobile/teacher/chat/threads`, `GET /mobile/parent/chat/threads` | My conversations with `other`, `unread`, `last_message_preview` and `office_hours` |
| `POST /mobile/teacher/chat/threads`                                   | `{ "student_id": 12, "parent_user_id": 31 }` opens or reuses                       |
| `POST /mobile/parent/children/{id}/chat/threads`                      | `{ "teacher_user_id": 9 }` opens or reuses                                         |
| `GET .../chat/threads/{id}/messages?before_id=`                       | Newest first, 30 at a time, `has_more`                                             |
| `POST .../chat/threads/{id}/messages`                                 | `{ "body": "...", "file_id": null }` (text or a file)                              |
| `POST .../chat/threads/{id}/read`                                     | Read receipts for the other person's messages                                      |
| `POST .../chat/threads/{id}/messages/{messageId}/flag`                | `{ "reason": "..." }` reports it to the office                                     |

A message the school hides comes back with `hidden: true` and `body: null`. Office audit: `GET /admin/chat/threads?flagged=true`, `/insights`, `/flagged`, `GET /admin/chat/threads/{id}` (whole transcript; the visit is logged), `POST /admin/chat/messages/{id}/hide { "reason" }`, `/unhide` and `/dismiss-flag`. Permission `chat.audit`.

### Deleting, editing, clearing, voice and video

Same paths for both apps: teacher under `/mobile/teacher/chat/threads/{id}/…`, parent under `/mobile/parent/chat/threads/{id}/…`.

| Call                                                         | What it does                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST …/messages/{messageId}/delete` `{ "for": "me" }`       | Removes the message from my chat only; the other person still sees it                                                                                                                                                                                                    |
| `POST …/messages/{messageId}/delete` `{ "for": "everyone" }` | My own message, within 24 hours (`400 DELETE_WINDOW_PASSED` after, `403 NOT_YOUR_MESSAGE`, `409 ALREADY_DELETED`). Both sides get `deleted: true` with `body` and `file` null: show "This message was deleted". `undo_until` = 10 seconds                                |
| `POST …/messages/{messageId}/undo-delete`                    | Brings it back for both within 10 seconds (`400 UNDO_EXPIRED`, `409 NOTHING_TO_UNDO`)                                                                                                                                                                                    |
| `POST …/clear`                                               | Clears the chat for me: older messages disappear from my list and preview; the other person keeps them                                                                                                                                                                   |
| `POST …/messages/{messageId}/edit` `{ "body": "..." }`       | Changes the text of my own message within 24 hours (`400 EDIT_WINDOW_PASSED`, `403 NOT_YOUR_MESSAGE`, `409 ALREADY_DELETED`, `409 MESSAGE_HIDDEN`). Both sides get `edited: true` and `edited_at`: show "edited" next to the time. Sending the same text changes nothing |

Socket events: `chat.deleted { thread_id, message_id, deleted_at }`, `chat.restored` (the message), `chat.edited` (the message). Every message now has `kind` (text, image, file, voice, video), `duration_seconds`, `deleted`, `deleted_at`, `can_delete_for_everyone`, `undo_until`. The office always sees the original in Chat audit with `deleted_by` and `deleted_for_me_by`, and every text an edit replaced in `earlier_versions` (`body`, `replaced_at`, `edited_by`, oldest first); teacher and parent see only the latest text. Clears and edits appear in the audit log.

**Voice and video.** Upload with `POST /files` (multipart `file`, `purpose: chat_media`), then send `{ file_id, duration_seconds }`. Voice: m4a, aac, mp3, ogg, wav, webm, 3gp, up to 25 MB, no length limit. Video: mp4, mov, 3gp, webm, up to 25 MB and 120 seconds (`duration_seconds` required; `400 VIDEO_TOO_LONG`). Images and documents keep the `FILE_MAX_MB` limit.

### Group chats

| Who                 | Create                                                         | Add members                                                    | Members                               | Delete                                    |
| ------------------- | -------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------- | ----------------------------------------- |
| Teacher             | `POST /mobile/teacher/chat/groups` `{ name, member_user_ids }` | `POST /mobile/teacher/chat/groups/{id}/members` `{ user_ids }` | `GET …/groups/{id}/members`           | `DELETE /mobile/teacher/chat/groups/{id}` |
| Parent              | `POST /mobile/parent/chat/groups`                              | `POST /mobile/parent/chat/groups/{id}/members`                 | `GET …/groups/{id}/members`           | `DELETE /mobile/parent/chat/groups/{id}`  |
| Office (Chat audit) | `POST /admin/chat/groups`                                      | `POST /admin/chat/groups/{id}/members`                         | `GET /admin/chat/groups/{id}/members` | `DELETE /admin/chat/groups/{id}`          |

Messages in a group use the normal thread routes (`…/chat/threads/{id}/messages`). **Delete:** in the apps only the person who created the group can delete it (`403 NOT_GROUP_CREATOR`); the office can delete any group in its school. The group disappears from every member's list at once (socket event `chat.group_deleted { thread_id, title }`: remove it from the screen); its messages are kept for the office and the deletion is in the audit log. Deleting again gives `404 GROUP_NOT_FOUND`.

**Directory.** `GET …/chat/directory?search=` rows also carry `children` (parents: `{ id, name, class_section }` this year), `classes` (teachers: `{ class_section, class_teacher }` this year) and `detail`, one line to show under the name, for example "Class teacher 7 - A · Teaches 3 - A · Parent of Harini Narayanan (7 - A)".

**Remove a member.** `DELETE /mobile/teacher/chat/groups/{id}/members/{userId}` (parent: `/mobile/parent/chat/groups/…`, office: `/admin/chat/groups/{id}/members/{userId}`) returns the current members. In the apps only the group admin can remove (`403 NOT_GROUP_ADMIN`); `400 USE_LEAVE_GROUP` for yourself, `404 MEMBER_NOT_FOUND` when they are not in the group.

**Leave.** `POST /mobile/teacher/chat/groups/{id}/leave` (parent: `/mobile/parent/chat/groups/{id}/leave`) returns the group as you now see it. When the group admin leaves, the longest-standing member becomes admin. Leaving again gives `403 NOT_GROUP_MEMBER`.

**Group notices.** Adding, removing, leaving and a new admin each post a message with `kind: "system"`, `event` (`member_added`, `member_removed`, `member_left`, `admin_changed`) and `event_user`. `body` is already worded for whoever reads it; show it centred, not as a bubble. Notices cannot be edited, deleted or reported (`400 SYSTEM_MESSAGE`).

| Event     | The person it is about                                                                                                      | The person who did it | Everyone else                    |
| --------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------- | -------------------------------- |
| Removed   | "Priya removed you from this group. You are no longer a member of this group, so you cannot send or receive messages here." | "You removed Lakshmi" | "Priya removed Lakshmi"          |
| Left      | "You left this group. You are no longer a member of this group, so you cannot send or receive messages here."               |                       | "Arun left the group"            |
| Added     | "Priya added you"                                                                                                           | "You added Lakshmi"   | "Priya added Lakshmi"            |
| New admin | "You are now the group admin"                                                                                               |                       | "Lakshmi is now the group admin" |

**After leaving or being removed** the group stays in your list with `is_member: false`, `can_send: false`, `left_reason` (`left`/`removed`) and `left_at`; the list preview is your own notice. You see the messages up to that moment and nothing after; sending gives `403 NOT_GROUP_MEMBER` with the same "You are no longer a member" text. Hide the message box when `can_send` is false. If someone adds you back you see "… added you" and only messages from then on. Members lists show current members only. Socket events: `chat.message` (each person gets the notice in their own wording) and `chat.members_changed { thread_id, by_user_id, added_user_ids, gone_user_id }`.

## Surveys and feedback forms

The school office builds a form with its own questions, sends it to chosen parents and staff, they answer once in the app, and the office sees the results. Teacher ratings and driver ratings stay as they are. `surveys.view` lists forms, results and the Excel; `surveys.manage` builds, sends, reminds, extends and closes, and manages ready-made forms. School admin and Principal have both.

**Questions.** `{ type, text, options?, is_required }`. `type` = `single_choice`, `multi_choice` (both need 2 to 10 different `options`), `rating` (1 to 5), `short_text` (up to 200 characters), `long_text` (up to 2000), `date` (`YYYY-MM-DD`), `number`. Other types take no options (400 `VALIDATION_FAILED` on `questions.<n>.options`). Up to 50 questions; sending `questions` replaces them all.

**Life of a form.** `status` = `draft` → `scheduled` (sent with `send_at`) or `open` → `closed` (at `closes_at`, or Close). Send fixes the list of people at that moment, one row per person with the app; with `per_child` a parent answers once for each child in the audience ("for Arun", "for Divya"), and a teacher who is also a parent answers once more as staff. People without the app cannot answer; the preview counts them in `without_app`. When it opens everyone gets `SURVEY_NEW` (push and in-app, never SMS). Once, 24 hours before `closes_at`, people who have not answered get `SURVEY_REMINDER` (skipped for a form open for less than a day); extending the close date arms it again for the new date, and Remind now sends it at any time. The first answer locks the form (`locked: true`): its questions cannot change any more, but Extend and Close still work. Answers cannot be changed after they are sent. With `is_anonymous` the school never sees who answered what (results, Excel and the not-answered list have no names, and written answers carry no class or section); the API still keeps who answered so nobody answers twice and reminders reach only those who have not.

**Audience.** The same choices as Emergency broadcast: `everyone`, `parents`, `staff`, `classes` (`class_ids`) or `sections` (`section_ids`). `staff_groups` narrows the staff part of `everyone` and `staff`: `teachers` (Teacher, HOD), `drivers` (bus crew: Driver and Attendant) and `office` (all other staff); empty means all staff.

**Admin web (`/admin/surveys`).**

| Call                                                                                                                        | What it does                                                                                                                                                                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`                                                                                                                       | Forms of the academic year being viewed, paged: `search` (title, description), `status`, `sort=created_at                                                                                                                                            | title                                                                             | closes_at | sent_at` |
| `GET /insights`                                                                                                             | `open`, `drafts`, `answers_this_month`, `average_response_rate` (sent forms this year)                                                                                                                                                               |
| `POST` `{ title, description?, audience?, class_ids?, section_ids?, staff_groups?, is_anonymous?, per_child?, questions? }` | Saves a draft (201). `audience` defaults to `parents`                                                                                                                                                                                                |
| `PATCH /{id}`                                                                                                               | A draft: any field. After sending: only `title`, `description` and `questions` (at least one), until the first answer (409 `SURVEY_LOCKED`); 409 `SURVEY_CLOSED` once closed                                                                         |
| `DELETE /{id}`                                                                                                              | Drafts only (409 `SURVEY_NOT_DRAFT`: close it instead)                                                                                                                                                                                               |
| `POST /preview` `{ audience, class_ids?, section_ids?, staff_groups?, per_child? }`                                         | `recipients` (answer slots), `people` (with the app), `parents`, `staff`, `without_app`                                                                                                                                                              |
| `POST /{id}/send` `{ send_at?, closes_at }`                                                                                 | Sends now, or later at `send_at` (1 minute to 60 days ahead). `closes_at` 15 minutes to 180 days after it opens. 400 `NO_RECIPIENTS`, `VALIDATION_FAILED` (`questions`, `send_at`, `closes_at`); 409 `SURVEY_NOT_DRAFT`                              |
| `POST /{id}/close`                                                                                                          | Closes now. 409 `SURVEY_CLOSED`, `SURVEY_NOT_OPEN` (a draft)                                                                                                                                                                                         |
| `POST /{id}/extend` `{ closes_at }`                                                                                         | A later close date; works after answers came in. 409 `SURVEY_CLOSED` once the close date has passed                                                                                                                                                  |
| `POST /{id}/remind`                                                                                                         | Reminds everyone who has not answered: `{ reminded }` people. 409 `SURVEY_NOT_OPEN`, `SURVEY_CLOSED`                                                                                                                                                 |
| `GET /{id}`                                                                                                                 | One form (shape below)                                                                                                                                                                                                                               |
| `GET /{id}/results?class_id=&section_id=&role=parent                                                                        | staff&search=`                                                                                                                                                                                                                                       | `{ survey, counts, questions }` for the filters; `search` narrows written answers |
| `GET /{id}/not-answered?page=&limit=&search=&class_id=&section_id=&role=`                                                   | Paged `{ id, name, role, student, class_section, reminded_at }`. 403 `SURVEY_ANONYMOUS` for an anonymous form                                                                                                                                        |
| `GET /{id}/export?class_id=&section_id=&role=`                                                                              | Excel: an Answers sheet (one row per answer, with Name, Role, Child and Class / section unless anonymous) and a Summary sheet                                                                                                                        |
| `GET /templates?all=`, `POST /templates`, `PATCH /templates/{id}`, `DELETE /templates/{id}`                                 | Ready-made forms `{ id, key, title, description, questions, is_active, sort_order }`. A school starts with PTM, Event, Transport, Canteen, Annual parent satisfaction and Staff satisfaction; `is_active: false` hides one. 404 `TEMPLATE_NOT_FOUND` |

A form:

```json
{
  "id": 14,
  "title": "Annual Day feedback",
  "description": "Tell us what you thought.",
  "status": "open",
  "audience": "classes",
  "class_ids": [49],
  "section_ids": [],
  "staff_groups": [],
  "audience_label": "Parents of Class 5",
  "is_anonymous": false,
  "per_child": false,
  "send_at": null,
  "closes_at": "2026-11-25T18:00:00.000+05:30",
  "sent_at": "2026-11-18T10:00:00.000+05:30",
  "closed_at": null,
  "questions": [
    {
      "id": 812,
      "type": "single_choice",
      "text": "How well was it organised?",
      "options": ["Very well", "Well", "Poorly"],
      "is_required": true,
      "sort_order": 1
    }
  ],
  "counts": { "recipients": 13, "answered": 9, "response_rate": 69.2 },
  "locked": true,
  "created_by": { "id": 775, "name": "School Admin" },
  "created_at": "2026-11-18T09:40:00.000+05:30"
}
```

Results, one entry per question: `choices: [{ option, count, percent }]` for choice questions (percent of the people who answered it; a multi choice can add up to more than 100), `rating: { average, counts: { "1": n, … "5": n } }`, `number: { average, min, max }`, and `answers: [{ value, name?, class_section? }]` for text and date questions (`name` and `class_section` never come for an anonymous form). Each has `answered`, the number of answers to that question.

### Flutter: `/me/surveys` (Parent, Teacher and Driver apps)

Every signed-in app user can call these; a form shows only for the people it was sent to.

`GET /me/surveys?state=waiting|done&role=parent|staff` returns a plain list (not paged):

```json
[
  {
    "id": 14,
    "title": "Annual Day feedback",
    "closes_at": "2026-11-25T18:00:00.000+05:30",
    "question_count": 4,
    "student": { "id": 41, "name": "Arun" },
    "role": "parent",
    "answered_at": null
  }
]
```

`waiting` (default) = open and not answered, closing soonest first; `done` = answered, newest first. `student` is set only for a form answered once per child, which appears once for each child: show "for Arun" and pass `student_id` to the next two calls. `role` says which app the row belongs to: `parent`, `staff`, or `null` when one family row is for a person who is both (a teacher who is also a parent, sent to everyone). Each shell passes its own `role`; the list then holds that app's rows plus the `null` ones.

`GET /me/surveys/{id}?student_id=` returns `{ id, title, description, status, is_anonymous, closes_at, student, role, questions: [{ id, type, text, options, is_required, sort_order }], answered_at, my_answers }`. When `answered_at` is set, `my_answers` is `[{ question_id, value }]`: show them read only. Show the whole form read only when `status` is `closed` too.

`POST /me/surveys/{id}/answers` (201, same shape as the GET, now with `my_answers`):

```json
{
  "student_id": 41,
  "answers": [
    { "question_id": 812, "value": "Very well" },
    { "question_id": 813, "value": ["Food", "Games"] },
    { "question_id": 814, "value": 4 },
    { "question_id": 815, "value": "More shade for parents please" },
    { "question_id": 816, "value": "2026-11-15" },
    { "question_id": 817, "value": 3 }
  ]
}
```

`value` is text for `single_choice` (one of the options), `short_text` and `long_text`; `YYYY-MM-DD` for `date`; a list of options for `multi_choice`; 1 to 5 for `rating`; a number for `number`. Leave out an optional question, or send `null`. It can be sent once; there is no edit.

| Error                               | HTTP | What the app does                                                                                              |
| ----------------------------------- | ---- | -------------------------------------------------------------------------------------------------------------- |
| `SURVEY_ANSWER_REQUIRED`            | 400  | A required question is empty: highlight `errors[].field` (`answers.<question_id>`)                             |
| `SURVEY_ANSWER_INVALID`             | 400  | A value does not fit its question (not an option, rating outside 1 to 5, bad date): highlight `errors[].field` |
| `VALIDATION_FAILED` on `student_id` | 400  | The form is answered once per child: ask which child                                                           |
| `SURVEY_NOT_FOR_YOU`                | 403  | Not sent to me, or not for this child                                                                          |
| `SURVEY_NOT_FOUND`                  | 404  | Gone: refresh the list                                                                                         |
| `SURVEY_NOT_OPEN`                   | 409  | Scheduled, not open yet                                                                                        |
| `SURVEY_CLOSED`                     | 409  | Closed: show it read only                                                                                      |
| `SURVEY_ALREADY_ANSWERED`           | 409  | Already answered (for example on another phone): reload and show my answers                                    |

The push is `category: "announcement"` with `template` `SURVEY_NEW` or `SURVEY_REMINDER`, `survey_id`, and `role` (`parent` or `staff`) when all of the person's rows are for one app; open `GET /me/surveys/{survey_id}`, or the list when the form is per child.

## Gallery

Photo and video albums in three galleries: the **App Media Gallery** (`scope: school`, school-wide), the **Class-wise Gallery** (`scope: class`, one class of one academic year) and the **Section-wise Gallery** (`scope: section`). One set of tables serves the admin web, the Staff app and the Parent app. There is no student login, so students see the gallery through the Parent app.

**Who can do what.** `gallery.view` sees every album, the dashboard and reports. `gallery.manage` creates, edits, publishes and deletes in every gallery and restores from Trash. `gallery.configure` changes settings, retention policies and holds, runs and pauses the cleanup, and deletes for good. `gallery.audit` reads the audit log. School admin has all four, Principal has view, manage and audit, and the AO has view and manage. In the Staff app, a teacher (a role listed in the setting `upload_roles`, default Teacher and HOD) can add albums and upload only for current-year sections they teach or are class teacher of. A teacher manages their own albums, and a class teacher manages every album of their section. Teachers delete their own uploads only when `teachers_delete_own` is on. Albums of past years are read-only for teachers. Every check runs in the API.

**Who sees an album.** `status`: `draft` (the uploader and managers only), `published`, `archived` (hidden from parents, read-only, kept by the archived-albums policy). `visibility`:

| scope           | visibility                              | seen by                                                                         |
| --------------- | --------------------------------------- | ------------------------------------------------------------------------------- |
| school          | `everyone`                              | all staff and all parents                                                       |
| school          | `staff`                                 | staff only                                                                      |
| school          | `parents`                               | parents only (and gallery admins)                                               |
| school          | `classes` + `class_ids` / `section_ids` | parents of children in those classes or sections in the album's year, and staff |
| class / section | `everyone`                              | parents of children in that class or section that year, and its teachers        |
| class / section | `staff`                                 | its teachers only                                                               |

A parent sees an album only if a linked active child was in that class or section in the album's academic year, including earlier years. Albums they cannot see return 404 `ALBUM_NOT_FOUND`. When the school switches off the gallery (`is_enabled`) or one gallery (`app_gallery_enabled`, `class_gallery_enabled`, `section_gallery_enabled`), staff and parents get 403 `GALLERY_DISABLED` / `GALLERY_SCOPE_DISABLED`, while admins can still see and tidy it.

**Uploading.** `POST .../albums/{id}/media` as `multipart/form-data` with one or more `files` (at most `max_files_per_upload`, default 20) and optional `checksums` (SHA-256 of each file in order; a mismatch fails that file with `CHECKSUM_MISMATCH`). The API checks the real file content, not the name: JPEG, PNG and WebP photos; MP4, MOV, WebM and 3GP videos, as allowed by `image_formats`, `video_formats` and `videos_enabled`. Photos are auto-rotated, resized to `image_max_side` (2048), compressed at `image_quality` (82) and stripped of all EXIF, GPS, XMP and IPTC metadata. Originals are not kept. Each photo gets a `thumbnail_side` (400) WebP thumbnail. For MP4, MOV and 3GP videos, the length is read from the file (`VIDEO_TOO_LONG` above `max_video_seconds`) and the location and metadata boxes are blanked. The server makes no video frames: the app takes a still and sends it with `PUT .../media/{id}/poster` (field `file`). The same file twice in one album is skipped as a duplicate. When storage is full, uploads fail with `STORAGE_FULL`. The reply always comes back 200 with per-file results, so retry only the failed ones:

```json
{
  "session_id": 31,
  "total": 3,
  "accepted": 1,
  "duplicates": 1,
  "failed": 1,
  "items": [
    { "index": 0, "name": "IMG_1.jpg", "status": "accepted", "media_id": 88, "error": null, "message": null },
    {
      "index": 1,
      "name": "IMG_1 copy.jpg",
      "status": "duplicate",
      "media_id": null,
      "error": "DUPLICATE_MEDIA",
      "message": "Already in this album"
    },
    {
      "index": 2,
      "name": "x.jpg",
      "status": "failed",
      "media_id": null,
      "error": "FILE_TYPE_NOT_ALLOWED",
      "message": "..."
    }
  ],
  "media": [/* MediaDto of the accepted files */]
}
```

Other per-file codes: `FILE_TOO_LARGE`, `VIDEOS_DISABLED`, `IMAGE_INVALID`, `UPLOAD_FAILED`. For a progress bar per file, send one file per request. The server refuses any single file larger than `GALLERY_MAX_UPLOAD_MB` (default 200) with 413.

**Viewing.** Media come with `url` (view), `thumbnail_url` and `download_url`, all signed links under `/files/gallery/{id}/content` that work without a token until `url_expires_at` (`FILE_URL_TTL_SECONDS`, 1 hour). Fetch the list again for fresh links. `download_url` is null when `downloads_enabled` is off or the album has `allow_download: false`. Video links accept `Range` (206) for seeking. Album details include `viewer: { slideshow_enabled, downloads_enabled, sharing_enabled, videos_enabled }`, which the app follows. Altered or expired links get 403 `LINK_EXPIRED`. With `download_audit_enabled`, each download is written to the audit log.

**Admin web (`/admin/gallery`).**

| Call                                                                                                                                                                                                         | What it does                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /dashboard?academic_year_id=&from=&to=&class_id=&section_id=&album_id=&media_type=&uploader_id=&category_id=`                                                                                           | `albums`, `photos`, `videos`, `storage` (`used_bytes`, `trash_bytes`, `quota_bytes`, `remaining_bytes`, `used_percent`, `level` ok/warning/full), `uploaded_this_month`, `expiring_soon`, `scheduled_for_deletion`, `pending_deletion` (in Trash), `on_hold`, `by_class`, `by_section`, `recent` |
| `GET /albums`                                                                                                                                                                                                | Albums of the year being viewed, paged: `search`, `scope`, `class_id`, `section_id`, `category_id`, `status`, `visibility`, `media_type`, `uploader_id`, `featured`, `tag`, `from`/`to` (event date), `sort=created_at                                                                           | event_date                                                                                                                                                     | title | published_at` |
| `POST /albums` `{ scope, class_id?, section_id?, academic_year_id?, category_id?, title, description?, event_date?, tags?, visibility?, class_ids?, section_ids?, allow_download?, is_featured?, publish? }` | 201. A draft unless `publish`. Section albums take the section's year                                                                                                                                                                                                                            |
| `GET /albums/{id}`, `PATCH /albums/{id}`                                                                                                                                                                     | Details; edit title, description, event date, category, tags, visibility, downloads, `cover_media_id`                                                                                                                                                                                            |
| `POST /albums/{id}/publish` `{ notify? }`, `/unpublish`, `/archive`                                                                                                                                          | Status changes. `notify` (default true) sends `GALLERY_ALBUM_SHARED` to the audience when sharing is on                                                                                                                                                                                          |
| `PATCH /albums/{id}/feature` `{ is_featured }`                                                                                                                                                               | Featured albums (`featured=true` lists them)                                                                                                                                                                                                                                                     |
| `POST /albums/{id}/share`                                                                                                                                                                                    | Tells everyone who can see the album: `{ recipients }`. 403 `SHARING_DISABLED`, 409 `ALBUM_NOT_PUBLISHED`                                                                                                                                                                                        |
| `DELETE /albums/{id}?note=`                                                                                                                                                                                  | Album and its media go to Trash                                                                                                                                                                                                                                                                  |
| `GET /albums/{id}/media`                                                                                                                                                                                     | Paged media, default `sort_order` then upload order; `media_type`, `uploader_id`, `status`, `from`/`to`                                                                                                                                                                                          |
| `POST /albums/{id}/media`                                                                                                                                                                                    | Upload (above)                                                                                                                                                                                                                                                                                   |
| `GET /media`                                                                                                                                                                                                 | Search media across albums; `expiring=true` lists those whose retention ends within the notice period                                                                                                                                                                                            |
| `GET /media/{id}`, `PATCH /media/{id}` `{ title?, description?, sort_order? }`, `PUT /media/{id}/poster`, `DELETE /media/{id}?note=`, `POST /media/delete` `{ media_ids, note? }`                            | One item, caption, video still, move to Trash                                                                                                                                                                                                                                                    |
| `GET /trash?kind=media                                                                                                                                                                                       | album&reason=&media_type=&scope=&class_id=&section_id=&album_id=`                                                                                                                                                                                                                                | Trash with deletion date, reason (`manual`, `retention`, `album_deleted`, `empty_album`), who deleted it, original album, class and section, and `purge_after` |
| `POST /trash/restore` `{ media_ids?, album_ids?, target_album_id? }`                                                                                                                                         | `{ media_restored, albums_restored, needs_album, duplicates }`. Media whose album is gone come back in `needs_album`: send them again with `target_album_id`                                                                                                                                     |
| `POST /trash/purge` `{ media_ids?, album_ids?, confirm: true }`, `POST /trash/empty` `{ confirm: true }`                                                                                                     | Delete for good, files and thumbnails included (`gallery.configure`). Empty deletes up to 5000 per call                                                                                                                                                                                          |
| `GET /reports/{report}?academic_year_id=&from=&to=`                                                                                                                                                          | `{ report, title, columns, rows }`. `report` = `class_usage`, `section_usage`, `album_counts`, `category_usage`, `upload_activity`, `user_uploads`, `storage`, `expiring`, `deleted`, `restored`, `purged`, `cleanup_activity`, `cleanup_failures`                                               |
| `GET /reports/{report}/export?format=xlsx                                                                                                                                                                    | csv`                                                                                                                                                                                                                                                                                             | The same as a file                                                                                                                                             |
| `GET /audit-logs`, `GET /audit-logs/export`                                                                                                                                                                  | `action`, `user_id`, `album_id`, `media_id`, `result`, `from`/`to`. Each row has user, role, action, album, media, class, section, result, details and IP. Rows can never be changed or deleted: the database refuses it                                                                         |

**Settings, retention and cleanup (`/admin/gallery`, tag `Admin · Gallery settings & retention`).**

| Call                                                                                                                                                                                                                    | What it does                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /settings`, `PATCH /settings`, `POST /settings/reset` `{ confirm: true }`                                                                                                                                          | Every switch and limit. Send only what changes. Changes that can delete media sooner (shorter retention, notice or recovery; automatic or permanent deletion or the cleanup switched on) return 409 `CONFIRMATION_REQUIRED` until sent again with `confirm: true` |
| `GET /categories?all=`, `POST`, `PATCH /categories/{id}`, `DELETE`                                                                                                                                                      | School events, Sports, Cultural activities, Annual day, Independence Day, Republic Day, Educational, Classroom, Excursions, Achievements, Other, plus the school's own. 409 `CATEGORY_IN_USE`                                                                     |
| `GET /retention`                                                                                                                                                                                                        | Default retention, each policy with `applies_to` and `media_count`, `default_media_count`, `kept_forever`                                                                                                                                                         |
| `POST /retention/policies` `{ name, target, album_id?, category_id?, academic_year_id?, scope?, media_type?, retention_value?, retention_unit?, keep_forever?, is_active?, confirm? }`, `PATCH`, `DELETE ?confirm=true` | `target` = `album`, `archived`, `category`, `academic_year`, `scope` (App/Class/Section gallery) or `media_type`. The most specific wins in that order, then the default. 409 `POLICY_EXISTS`; 409 `CONFIRMATION_REQUIRED` when shorter than the default          |
| `GET /retention/holds?active=`, `POST /retention/holds` `{ album_id                                                                                                                                                     | media_id, reason, keep_until? }`, `POST /retention/holds/{id}/release` `{ reason, confirm? }`                                                                                                                                                                     | A hold protects an album or item from automatic deletion. No `keep_until` keeps it until released (permanent retention). A date extends retention to that day (`kind: extension`). Applying a hold takes items off the deletion schedule. Releasing a hold over items already past retention needs `confirm`. Who applied and released it, and why, is kept |
| `GET /cleanup/status`                                                                                                                                                                                                   | `cleanup_enabled`, `paused`, `running`, `next_cleanup_at`, `last_job`, `retryable`                                                                                                                                                                                |
| `GET /cleanup/preview`                                                                                                                                                                                                  | What a run would do now, without changes: `to_mark`, `to_trash`, `to_purge`, `albums_to_trash`, `albums_to_purge`, `held`, `bytes_to_reclaim`, first 100 `items`                                                                                                  |
| `POST /cleanup/run` `{ confirm: true }`                                                                                                                                                                                 | Runs now (show the preview first). 409 `CLEANUP_RUNNING`                                                                                                                                                                                                          |
| `POST /cleanup/pause`, `POST /cleanup/resume`                                                                                                                                                                           | Scheduled runs only                                                                                                                                                                                                                                               |
| `GET /cleanup/jobs`, `GET /cleanup/jobs/{id}`, `GET /cleanup/jobs/{id}/items?action=`, `POST /cleanup/jobs/{id}/retry`, `GET /cleanup/jobs/{id}/export?format=`                                                         | History with scanned, marked, unmarked, trashed, purged, failed, held, albums, orphans removed, storage freed, duration, error; retry of failed deletions; the run's report                                                                                       |

**How the automatic cleanup works.** Defaults: on; retention **1 year from the upload date**; daily at 02:00 in `time_zone` (Asia/Kolkata); 30 days of notice; 30 days of recovery; permanent deletion on. `cleanup_frequency` can be `daily`, `weekly` (`cleanup_weekday` 1 = Monday) or `monthly` (`cleanup_month_day` 1 to 28). Each run, per school:

1. Recalculates every item's `expires_at` from the policies (`retention_source` says which rule applied; `null` means kept forever).
2. Takes items off the schedule if a hold or a longer policy now covers them (`unmarked`).
3. Marks items whose retention ends within `notice_days` as `pending_deletion`, with `trash_at` no earlier than now + notice (so an item is never trashed without notice, even if it expired long ago), and sends `GALLERY_DELETION_SCHEDULED` to `notify_roles`. Held items are skipped and counted in `held`.
4. Moves marked items whose `trash_at` has passed to Trash (`deleted_reason: retention`, `purge_after` = now + `recovery_days`), and albums left empty by that (`delete_empty_albums`).
5. With `permanent_delete_enabled`, deletes Trash items past `purge_after` for good, with their stored files and thumbnails (held items stay), then empty albums past theirs. Failures stay in Trash, are listed as `failed` items and can be retried.
6. Removes stored files left behind by failed uploads (`purge_orphans`) and upload records older than 30 days (`purge_stale_uploads`).
7. Records the run and every item, writes the audit log, sends `GALLERY_CLEANUP_DONE` (when something changed) or `GALLERY_CLEANUP_FAILED`, and checks storage.

With `auto_trash_enabled` off, nothing is marked or trashed automatically. With `permanent_delete_enabled` off, Trash is kept until someone empties it. `GALLERY_STORAGE_WARNING` (at `storage_warning_percent`) and `GALLERY_STORAGE_FULL` go out once each time the level changes. Admin notices are in-app and push; with `notify_email` they are also emailed through the central notification service (Kafka), when it is configured.

**Maintenance.** Files live under `gallery/{school_id}/{yyyy}/{mm}/` in the storage set by `STORAGE_DRIVER` / `STORAGE_LOCAL_DIR`. Back that folder up together with the database. The cleanup runs inside the API (one check a minute). Only one run per school can be in progress; a run cut short by a restart is marked failed after 2 hours. Raise `GALLERY_MAX_UPLOAD_MB` only with enough server memory, since uploads are held in memory while they are processed.

### Staff app (Module 13: Gallery, `/mobile/teacher/gallery`)

Teacher, HOD, Principal and Gate in-charge. `GET /options` gives `can_upload`, `targets` (the current-year sections I teach or am class teacher of, with `is_class_teacher`), `categories`, `accepted_types`, `max_image_mb`, `max_video_mb` (null when videos are off), `max_video_seconds`, `max_files_per_upload`. Then: `GET /albums?mine=&scope=&class_id=&section_id=&category_id=&featured=`, `POST /albums` (scope `class` or `section` only; 403 `CLASS_NOT_ASSIGNED`, `GALLERY_UPLOAD_NOT_ALLOWED`), `GET|PATCH|DELETE /albums/{id}`, `POST /albums/{id}/publish|unpublish|share`, `GET|POST /albums/{id}/media`, `GET|PATCH|DELETE /media/{id}`, `PUT /media/{id}/poster`. `can_manage` on an album and `can_delete` on an item say which buttons to show.

### Parent app (Module 10: Gallery, `/mobile/parent/gallery`)

`GET /albums?student_id=&scope=&class_id=&section_id=&category_id=&featured=` (published albums the children can see; `student_id` narrows to one child), `GET /albums/{id}`, `GET /albums/{id}/media`, `GET /media/{id}`, and `GET /categories?student_id=` (the school's active categories `[{ id, name }]` for the filter).

## Push notification data (tap routing)

**Automatic pushes can be switched off.** With `PUSH_AUTO=false` the API sends no push on its own: every notification is still saved in the app's notification list (`GET /me/notifications`), and its push row is marked `skipped` ("Automatic push is off"), with no SMS fallback because of it. Pushes only go out when the app asks for one:

`POST /me/notifications/test-push` `{ "title"?: "...", "body"?: "...", "data"?: { "category": "chat", "thread_id": "8" } }` sends a push to my own phone now, through the configured channel, even when `PUSH_AUTO=false`. The reply says what happened: `status` (`sent`, `failed` or `skipped`), `provider`, `error`, `devices` (registered with `POST /me/devices`) and `external_id`, the id `OneSignal.login` must use. One every 5 seconds (`429 TEST_PUSH_TOO_SOON`). `sent` means the push left our API; if the phone shows nothing, check the External ID in OneSignal.

Register the phone with `POST /me/devices` `{ "push_token": "<OneSignal subscription id>", "platform": "android" }` (`fcm_token` is the old name and still works); remove with `DELETE /me/devices?push_token=…`.

**Delivery (PUSH_DRIVER=kafka):** pushes go through the central Notification Service with OneSignal. The app only needs the OneSignal **App ID** and must call `OneSignal.login("<our user id>")` right after sign-in (`data.user.id` from `/auth/otp/verify`) and `OneSignal.logout()` on sign-out; we target that external id. The Notification Service needs our templates registered for tenant `TZSMS`: `docs/notification-service/push-template.json` lists all of them (push `school_push` and `school_call`, every SMS template in English and Tamil, and the shared `otp`). Title and body come ready from us in English or Tamil.

Every push (OneSignal `additionalData`) has `category`, `template` and `notification_id`, plus the ids below. Ids are strings.

| category                           | templates                                                                                                                                                                                                                                                                                                                                                                       | ids sent                                                                                                                                                                        | open                                                                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chat`                             | CHAT_MESSAGE                                                                                                                                                                                                                                                                                                                                                                    | `thread_id`                                                                                                                                                                     | the chat thread                                                                                                                                      |
| `meeting`                          | MEETING_SCHEDULED, MEETING_REMINDER, MEETING_ENDING, MEETING_CANCELLED, MEETING_NOTES_SHARED                                                                                                                                                                                                                                                                                    | `meeting_id`, `student_id`                                                                                                                                                      | the meeting                                                                                                                                          |
| `approval`                         | LEAVE_APPROVAL_NEEDED (staff leave waiting for me), STUDENT_LEAVE_REQUEST (parent leave for my class), SUBSTITUTE_ASSIGNED, CLASS_COMBINED                                                                                                                                                                                                                                      | `leave_id` and `student_id` for leaves; `on_date` (YYYY-MM-DD), `section_id` for proxies                                                                                        | the teacher Inbox                                                                                                                                    |
| `attendance`                       | STUDENT_ABSENT (`session`), LEAVE_STATUS (`leave_id`), STAFF_LEAVE_STATUS (`leave_id`)                                                                                                                                                                                                                                                                                          | `student_id` for parent pushes                                                                                                                                                  | attendance                                                                                                                                           |
| `diary`                            | DIARY_POSTED, DIARY_REJECTED                                                                                                                                                                                                                                                                                                                                                    | `entry_id` where present                                                                                                                                                        | diary                                                                                                                                                |
| `fees`                             | FEE_DUE, FEE_DUE_SOON, FEE_OVERDUE, FEE_PAYMENT_RECEIVED, FEE_LATE_FEE, FEE_FINE_CHARGED, FEE_REFUND_PAID, FEE_PAYMENT_REVERSED, FEE_DUE_DATE_CHANGED                                                                                                                                                                                                                           | `student_id`                                                                                                                                                                    | fees                                                                                                                                                 |
| `library`                          | LIBRARY_BOOK_ISSUED, LIBRARY_DUE_SOON, LIBRARY_DUE_TODAY, LIBRARY_OVERDUE, LIBRARY_OVERDUE_ESCALATED, LIBRARY_BOOK_RETURNED, LIBRARY_FINE_RAISED, LIBRARY_FINE_PAID                                                                                                                                                                                                             | `role` (`parent` for a student's parents, `staff` for a teacher's own books and the class teacher), `student_id` (student loans), `issue_id`, `fine_id` / `payment_id` on fines | parent: the child's Library; teacher: My class (with `student_id`) or My books                                                                       |
| `inventory`                        | INVENTORY_ASSET_ASSIGNED, INVENTORY_RETURN_DUE (to the staff member); approvals, maintenance, warranty, low stock (to the office)                                                                                                                                                                                                                                               | `role` (`staff`, or `driver` for drivers and attendants)                                                                                                                        | My assets in the Staff or Driver app; office notices open the notifications list                                                                     |
| `system`                           | RESULT_PUBLISHED (`exam_id`), ACHIEVEMENT_ADDED (`achievement_id`)                                                                                                                                                                                                                                                                                                              | `student_id`                                                                                                                                                                    | results / achievements                                                                                                                               |
| `alert`                            | EMERGENCY_BROADCAST (`broadcast_id`, `severity`) to parents and staff                                                                                                                                                                                                                                                                                                           | —                                                                                                                                                                               | full-screen emergency alert, then `GET /me/emergency-broadcasts/{broadcast_id}`                                                                      |
| `announcement`                     | SURVEY_NEW, SURVEY_REMINDER (`survey_id`, `role` when the form is for one app) to the people it was sent to                                                                                                                                                                                                                                                                     | —                                                                                                                                                                               | the form: `GET /me/surveys/{survey_id}` (a form answered once per child: list `GET /me/surveys` and pick the child)                                  |
| `system`                           | STUDENT_FEEDBACK (`feedback_id`) to the parents                                                                                                                                                                                                                                                                                                                                 | `student_id`                                                                                                                                                                    | the child's feedback                                                                                                                                 |
| `system`                           | STUDENT_FEEDBACK_UPDATED (`feedback_id`) to the parents when the teacher changes feedback                                                                                                                                                                                                                                                                                       | `student_id`                                                                                                                                                                    | the child's feedback                                                                                                                                 |
| `system`                           | TEACHER_RATED (`rating_id`, `teacher_user_id`) to the school admin                                                                                                                                                                                                                                                                                                              | `student_id`                                                                                                                                                                    | admin web, Teacher feedback                                                                                                                          |
| `announcement`                     | GALLERY_ALBUM_SHARED (`album_id`) to the album audience                                                                                                                                                                                                                                                                                                                         | —                                                                                                                                                                               | the album: Parent `GET /mobile/parent/gallery/albums/{album_id}`, Staff `GET /mobile/teacher/gallery/albums/{album_id}`                              |
| `system`                           | GALLERY_DELETION_SCHEDULED, GALLERY_CLEANUP_DONE, GALLERY_CLEANUP_FAILED, GALLERY_STORAGE_WARNING, GALLERY_STORAGE_FULL to the gallery `notify_roles`                                                                                                                                                                                                                           | —                                                                                                                                                                               | admin web, Gallery cleanup monitoring                                                                                                                |
| `transport` (parent)               | BUS_PASS_ISSUED, BUS_PASS_HELD, BUS_PASS_ACTIVE, BUS_FEE_REMINDER; STUDENT_BOARDED, STUDENT_ALIGHTED, STUDENT_NOT_AT_STOP, CHILD_NOT_ON_BUS, BUS_PASS_HOLD_BOARDED, BUS_HANDOVER_ONBOARD, TRANSPORT_ASSIGNED, TRANSPORT_REMOVED (one push per child); BUS_STARTED, BUS_APPROACHING, BUS_ARRIVED, BUS_STOP_SKIPPED, BUS_DELAYED, BUS_SWAPPED, BUS_HANDOVER (one push per parent) | `student_id` on the per-child pushes; `trip_id` or `route_id` where present; the per-parent pushes have no `student_id`                                                         | select the child from `student_id` (keep the current child when it is absent), then Bus Pass for `BUS_PASS_*` and BUS_FEE_REMINDER, Bus for the rest |
| `alert`, `announcement`, `account` | SOS, notices, invites, payslips                                                                                                                                                                                                                                                                                                                                                 | `alert_id`, `announcement_id` where present                                                                                                                                     | the matching screen                                                                                                                                  |

## Inventory and assets (admin web)

Everything is under `/admin/inventory/*` (Swagger tag `Admin · Inventory`). Permissions: `inventory.view`, `inventory.manage` (assets, allocations, masters), `inventory.stock` (receipts, issues, adjustments, stock items), `inventory.approve` (transfers, disposals, requisitions) and `inventory.audit`. The new **Store Keeper** role (demo `9000000012`) has view, manage, stock and audit; Principal and AO approve.

**Assets.** `POST assets` registers one or more identical assets (`quantity`, `serial_nos`), each with its own tag `TZMS-AST-000001`. `status` is `in_store`, `allocated`, `in_maintenance`, `lost` or `disposed`; `GET assets?status=in_store,in_maintenance` takes several values separated by commas. Each asset carries `book_value` (straight-line or written-down depreciation, set in `settings`), `warranty_state` and `current_allocation`. `PATCH assets/{id}` can clear `purchase_date`, `warranty_until` and `amc_until` with `null`. `GET assets/{id}/history` is the full event trail. `GET assets/lookup?code=` finds an asset by tag or serial number (for scanners), `GET assets/labels` returns a PDF of Code 128 tag labels, and `POST assets/import` (multipart `file`, `mode=validate|import`) reads the Excel template from `GET assets/import/template`; each report row has `asset_tags` and `asset_ids`. Dates must be real calendar dates (`YYYY-MM-DD` or `DD-MM-YYYY`); anything else is reported on that row.

**Allocation.** `POST allocations` assigns assets to a staff member (`user_id`), a department or a location, with an optional `expected_return_on`. `POST allocations/return` takes them back, optionally straight to maintenance. Staff see what they hold at `GET /me/assets` (each with `allocated_on`, `expected_return_on`, `overdue`, `days_overdue`, `acknowledged_at` and the store keeper's `remarks`), what they returned at `GET /me/assets/history` (last 50, with `returned_on` and `return_condition`), and confirm receipt with `POST /me/assets/{allocationId}/acknowledge` (409 when already confirmed, 404 for someone else's). These work in every app; a parent gets an empty list. Asset pushes (`category: inventory`) carry `role: driver` for drivers and attendants and `role: staff` for everyone else, so the tap opens the right app; `INVENTORY_ASSET_ASSIGNED` and `INVENTORY_RETURN_DUE` open My assets. A staff member who still holds assets cannot be marked resigned or deleted (409 `ASSETS_PENDING`).

**Transfers and disposals.** `POST transfers` and `POST disposals` create requests; when approvals are on in `settings`, someone with `inventory.approve` calls `.../approve` or `.../reject`. An allocated asset must be returned before it is disposed of (`ASSET_ALLOCATED`). While a transfer is open, the asset cannot be allocated, marked lost or sent for disposal (`ASSET_IN_TRANSFER`); approve, reject or cancel the transfer first.

**Maintenance.** Tickets (`maintenance`) move `open` → `in_progress` → `resolved`/`cancelled`; the asset is `in_maintenance` while one is open. `schedules` hold preventive work with `next_due_on`.

**Stock.** Consumables are valued at weighted average cost. `stock/receipts` (goods received; sort `received_on`, `receipt_no`, `total`, `vendor`), `stock/issues`, `stock/adjustments` and `stock/movements` (the ledger). `requisitions` go `pending` → `approved` → `issued`/`partly_issued`. Issuing more than the store holds is refused with `NOT_ENOUGH_STOCK`.

**Audits.** Asset verification by scanning tags (`audits/{id}/scan`: `found`, `misplaced`, `not_available`, `unknown`) or a stock count (`audits/{id}/count`); closing can mark missing assets lost or post count differences as adjustments.

**Reports.** `reports/assets?group_by=category|location|department|custodian|status`, `reports/depreciation`, `reports/maintenance`, `reports/consumption`, `reports/stock-valuation`. `reports/register/export` (CSV) takes the same filters as `GET assets`; `reports/movements/export` exports the stock ledger.

**Masters.** `categories` (asset or stock, depreciation rate or useful life, maintenance interval), `locations` (`locations/sync-rooms` creates them from timetable rooms), `departments` (`departments/sync` creates them from staff departments), `vendors`, `stores`. Deleting something in use returns `*_IN_USE`; a duplicate code returns `*_EXISTS`.

**Alerts.** A daily job at 08:15 sends overdue-return reminders to staff and maintenance-due, warranty/AMC-ending and (on Mondays) low-stock summaries to the store office. `POST alerts/run` runs it now.

## Payslips (every staff app)

`GET /me/payslips` lists the signed-in staff member's payslips for months the office has finalised (paginated, newest first): `month`, `month_label`, `gross`, `total_deductions`, `net`, `paid_days`, `lop_days` and each earning and deduction. `GET /me/payslips/{id}/pdf` downloads the PDF (`Content-Disposition: attachment`). A `PAYSLIP_READY` push arrives when a month is finalised.

## Staff Performance Reviews & Appraisals (Module 3.3)

The school appraises staff once (or more) a year in **cycles**. Staff are placed in **appraisal groups** (teams) for the academic year; each group has its **own KRA set** (Key Result Areas, weights adding up to 100). Flow: the office opens a cycle → each person scores themselves in the Staff app → the **HOD** of their department scores → the **Principal** gives the final score and publishes → the person acknowledges or appeals.

Permissions: `appraisals.view` (see everything), `appraisals.configure` (groups, KRAs, cycles), `appraisals.finalize` (final score, publish, appeals). Principal: all three; AO: view + configure; Admin: all. The Staff app routes are `/me/*` and work for every staff member (office staff too).

**Groups.** `rules` = `{ staff_types: ['teaching'|'non_teaching'], departments: [], designations: [], roles: ['TEACHER', 'HOD', …] }`: every kind that has values must match; within a kind any value matches (case-insensitive). People can also be **included** or **excluded** by hand. A person goes to the group they are included in, else the first matching group by `sort_order`, else the `is_default` group (the catch-all, which needs no rules). `GET …/members` shows who is in the group today and who also matches it but sits in another group.

**KRAs.** `{ code, title, description?, category, weightage_percent, max_score (2–10, default 5), scoring_mode: manual|auto, auto_metric?, auto_target? }`. Auto KRAs are scored from school data of the academic year: `attendance_percent` (staff check-in), `exam_pass_percent` (published exams of the classes and subjects taught), `parent_rating` (average stars, Parent app), `parent_good_behaviour_percent`, `homework_count` (published diary homework), `driver_rating`. Auto score = `min(max_score, value ÷ auto_target × max_score)`; the default target is 100 for percentages, 5 for ratings and 60 for homework. When there is no data the person scores it by hand.

**Percent and rating.** KRA % = score ÷ max_score × 100; overall % = Σ KRA % × weight ÷ 100 — computed on the server for self, HOD and final. Rating on the final %: ≥92 `outstanding`, ≥76 `exceeds_expectations`, ≥60 `meets_expectations`, ≥40 `needs_improvement`, else `unsatisfactory`. `suggested_increment` comes from the cycle's `increment_bands`; the Principal sets `increment_percent`. Recommendation defaults to `pip` for the two lowest ratings, else `increment`.

**Steps (`stage`).** `self_pending` → `hod_pending` (skipped when the department has no HOD, or the person is an HOD or the Principal) → `principal_pending` → `published` → `completed` (acknowledged) or `appealed` → `completed` (appeal decided). At `self_due_at` the reviews still at `self_pending` move on with `self_missed = true`. Reminders: staff 24 h before `self_due_at`, HODs 24 h before `hod_due_at` (or on demand with `/remind`). Push templates: `APPRAISAL_SELF_OPEN`, `APPRAISAL_SELF_REMINDER`, `APPRAISAL_HOD_REVIEW`, `APPRAISAL_HOD_REMINDER`, `APPRAISAL_PUBLISHED`, `APPRAISAL_APPEAL_RAISED` (Principal), `APPRAISAL_APPEAL_DECIDED`; `data.appraisal_id` opens the appraisal (`category: approval`).

### Admin web

| Call                                                                                                                                                                                | What it does                                                                                                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/appraisal-groups`                                                                                                                                                       | Groups of the year being viewed with their KRAs, `member_count`, `weight_total`                                                                                                                          |
| `POST /admin/appraisal-groups` `{ name, description?, rules?, is_default?, sort_order?, starter_kras?: teaching\|staff\|none }`                                                     | New group in the current year (409 `GROUP_NAME_TAKEN`)                                                                                                                                                   |
| `PATCH /admin/appraisal-groups/{id}`, `DELETE …/{id}`                                                                                                                               | Edit; delete is refused while a cycle that is not closed uses it (409 `GROUP_IN_USE`)                                                                                                                    |
| `GET /admin/appraisal-groups/{id}/members`, `PUT …/members` `{ include_staff_ids, exclude_staff_ids }`                                                                              | Who is in the group; people always in / never in                                                                                                                                                         |
| `PUT /admin/appraisal-groups/{id}/kras` `{ kras: [...] }`                                                                                                                           | Replace the KRA set; 400 when weights do not add up to 100, a code repeats or an auto KRA has no metric. Open appraisals keep the KRAs they started with                                                 |
| `POST /admin/appraisal-groups/copy-year` `{ from_academic_year_id, to_academic_year_id }`                                                                                           | Copy groups, people and KRAs to another year (same names skipped; 409 `YEAR_NOT_WRITABLE`)                                                                                                               |
| `GET /admin/appraisal-cycles`, `POST`, `GET/PATCH/DELETE …/{id}`                                                                                                                    | Cycles `{ title, description?, group_ids, self_opens_at?, self_due_at, hod_due_at, final_due_at, appeal_days?, increment_bands? }`; edits only while draft/scheduled (409 `CYCLE_LOCKED`)                |
| `POST …/{id}/open`                                                                                                                                                                  | Opens now (or schedules for `self_opens_at`): one appraisal per person with the KRAs of their group and the HOD of their department. 409 `GROUP_KRAS_INCOMPLETE`, `CYCLE_NOT_DRAFT`; 400 `NO_RECIPIENTS` |
| `POST …/{id}/close`, `…/extend` `{ self_due_at?, hod_due_at?, final_due_at? }`, `…/remind`                                                                                          | Close (staff and HODs can no longer change scores), move deadlines later, remind                                                                                                                         |
| `GET …/{id}/insights`, `GET …/{id}/export`                                                                                                                                          | Counts per step, average final %, ratings; Excel (summary + KRA scores)                                                                                                                                  |
| `GET /admin/appraisals?cycle_id=&group_id=&stage=&rating=&search=&sort=name\|final_percent\|stage\|created_at`                                                                      | Appraisals of the year being viewed                                                                                                                                                                      |
| `GET /admin/appraisals/{id}`                                                                                                                                                        | Self, HOD, auto and final score per KRA, evidence (signed links), appeals                                                                                                                                |
| `GET /admin/appraisals/staff/{staffId}/dossier?academic_year_id=`                                                                                                                   | Facts for the review: attendance, classes with pass %, homework, parent and driver ratings                                                                                                               |
| `PUT /admin/appraisals/{id}/final` `{ scores?: [{ kra_id, score, override_reason? }], recommendation?, increment_percent?, strengths?, improvements?, goals?, principal_remarks? }` | Principal step; changing a proposed score (HOD, else auto, else self) needs `override_reason`                                                                                                            |
| `POST /admin/appraisals/{id}/publish`, `POST /admin/appraisals/publish` `{ ids }`                                                                                                   | Publish one or many (missing final scores take the proposed score)                                                                                                                                       |
| `GET /admin/appraisals/appeals?status=`, `POST /admin/appraisals/appeals/{id}/decide` `{ decision: accept\|reject, note, scores?, increment_percent? }`                             | Appeals (409 `APPEAL_DECIDED`)                                                                                                                                                                           |

### Staff app (`/me`)

| Call                                                                                                                                                           | What it does                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /me/appraisals`                                                                                                                                           | My appraisals, newest first. `hod_percent`, `final_percent`, `rating` stay empty until published                                            |
| `GET /me/appraisals/{id}`                                                                                                                                      | My KRAs (weights, max score, auto value), my self scores and comments, evidence; the result once published; `appeal_until`                  |
| `PUT /me/appraisals/{id}/self`, `POST …/self/submit` `{ scores: [{ kra_id, score?, comment? }], expected_increment_percent?, hike_justification?, file_ids? }` | Save / send my self-appraisal (every manual KRA needs a score; errors on `scores.<kra_id>`). 409 `APPRAISAL_NOT_IN_STAGE`, `CYCLE_NOT_OPEN` |
| `POST /me/appraisals/{id}/acknowledge` `{ remarks? }`, `POST …/appeal` `{ reason, requested_increment? }`                                                      | Accept or appeal the published result (409 `APPEAL_WINDOW_CLOSED`)                                                                          |
| `GET /me/appraisal-reviews?state=pending\|done`, `GET/PUT …/{id}`, `POST …/{id}/submit` `{ scores, remarks? }`                                                 | HOD: reviews of my department (403 `NOT_YOUR_REVIEW`)                                                                                       |

Reviews made with the earlier appraisal screens were moved into a closed "Earlier reviews" cycle (`is_legacy: true`); the earlier KRAs became an "All staff" group. The routes `admin/staff-appraisals/*`, `admin/staff-kra-configs/*` and `mobile/teacher/appraisals/*` are gone.

## Driver app

**My profile and documents (Module 5).** `GET /mobile/driver/profile` → `me` (details, `checks[]` with `expiry`, `document_status`, `document_remarks` (the office's reason when the counted copy was rejected), `problem` and `renewal`, `duty_status`, `allowed_today`), `duty_message` (one line on why I am not cleared, `null` when cleared) and my bus (`vehicle` with seats, routes, crew and document expiries). `PATCH /mobile/driver/profile` changes `email`, `language`, `address`, emergency contact and `photo_file_id`.

| Call | Use |
| --- | --- |
| `GET /mobile/driver/profile/documents` | My licence, badge, medical and police copies, newest first, with `status`, `remarks` and `expiry_date` |
| `POST /mobile/driver/profile/documents` | `{ type, file_id, expiry_date, title? }` after uploading with `POST /files` (purpose `staff_document`). `type` is one my role needs (`driving_licence`, `psv_badge`, `medical_fitness`, `police_verification`; attendants only the last two). `expiry_date` must be after today. 400 `VALIDATION_FAILED`, 409 `RENEWAL_PENDING` (a copy of this document is already waiting) |
| `DELETE /mobile/driver/profile/documents/{id}` | Remove my upload while it is pending; 409 `DOCUMENT_ALREADY_CHECKED` |

Payslips and announcements use the shared `GET /me/payslips…` and `GET /me/announcements` (every crew member has a staff record).

Driver and Attendant roles. `GET /mobile/driver/duty` returns my bus and its routes, each with stops in travel order (`lat`, `lng`, `geofence_radius_m`, pickup and drop times) and the students at each stop (`full_name`, `class_section`, `mode` both/pickup/drop, `passenger_ref`, and `for`: `pickup` when they only get on here, `drop` when they only get off here, `both` otherwise). A student with a separate evening stop appears at both stops. `passenger_ref` is the opaque id the bus tracking system uses; it is never the student id. Sign in as 9000000007 (driver) or 9000000008 (attendant).

### Buses without a tracker (phone trips)

A bus with no GPS tracker (or when the Telematics service is not configured or does not answer) still runs trips. `POST /mobile/driver/trips` returns `tracking: "phone"` instead of failing with `NO_TRACKER` or `TELEMATICS_UNAVAILABLE`. On a phone trip the driver moves the stops; parents get the same pushes as with a tracker:

| Call | What happens |
| --- | --- |
| `POST /mobile/driver/trips` | `BUS_STARTED` to the route's parents. `tracking` is `telematics` or `phone` on every trip (`TripDto`) |
| `POST /mobile/driver/trips/{id}/stops/{stopId}/arrived` | Stop `arrived`; that stop's parents get `BUS_ARRIVED` |
| `POST /mobile/driver/trips/{id}/stops/{stopId}/departed` | Stop `departed`; earlier stops not reached become `skipped`; the next stop becomes `approaching` and its parents get `BUS_APPROACHING` (ETA from the planned times, else 5 min) |
| `POST /mobile/driver/trips/{id}/stops/{stopId}/skip` | `{ "reason"? }` stop `skipped`; its parents get `BUS_STOP_SKIPPED` with the reason; the next stop becomes `approaching` |
| `POST /mobile/driver/trips/{id}/positions` | Stored on the trip (`position.source: "phone"`) and sent on the `/live` socket |
| `POST /mobile/driver/trips/{id}/end` | Ends the trip and, for every trip (tracker or phone), sends the end-of-trip alerts: `TRIP_NOT_BOARDED` to class teachers and wing AOs, left-on-bus and not-on-bus notices |
| `POST /mobile/driver/trips/{id}/sweep` | `{ "photo_file_id"? }` the driver answered "Bus is empty" after walking the bus; sets `swept_at`. The photo is optional (the app no longer asks for one) |

The stop calls answer 409 `TRIP_TRACKED_BY_GPS` on a tracker trip (the tracker moves the stops), 409 `TRIP_ENDED`, 404 `STOP_NOT_FOUND`. Each returns the trip screen (`TripDetailDto`).

Boarding (`POST /mobile/driver/trips/{id}/boardings`) also takes `handed_to` (drop only: "Lakshmi Narayanan (Mother)", shown to the parent in `STUDENT_ALIGHTED` and returned on the checklist marks and boarding rows) and `occurred_at` (a tap saved offline and sent later, up to 12 hours back).

### Driver duty, safety and hand-over (Driver app)

| Call | Screen |
| --- | --- |
| `GET /mobile/driver/attendance/today` | Duty card: bus, attendant, `first_stop_time`, `reporting_time` (first stop minus 15 min), `duty` (null until check-in), `blocked` and `blocked_reason` (documents or bus papers expired) |
| `POST /mobile/driver/attendance/check-in` | `{ "lat"?, "lng"?, "photo_file_id"?, "attendant_present"? }`. Selfie uploaded first with `POST /files`. `check_in_place`: `school`, `stop` (near a stop of my routes), `other` or `unknown`; it never blocks. `late_minutes` after the reporting time. `attendant_present: false` sends `DRIVER_ATTENDANT_ABSENT` to the admin and transport in-charge. 409 `ALREADY_CHECKED_IN`, 403 `NO_BUS` |
| `POST /mobile/driver/attendance/check-out` | `{ "lat"?, "lng"?, "photo_file_id"? }`. 409 `NOT_CHECKED_IN`, `ALREADY_CHECKED_OUT`, `TRIP_RUNNING` |
| `GET /mobile/driver/attendance?month=YYYY-MM` | `days_on_duty`, `late_days`, `late_minutes` and each day with `hours` |
| `GET /mobile/driver/trips/{id}/handover` | Per student of the trip: `persons` allowed to collect the child (guardians with `can_pickup`, masked mobile, photo; plus the parent's `one_time` person for that day) and `medical_note` (allergies, conditions, medications) |
| `POST /mobile/driver/trips/{id}/breakdown` | `{ "note"?, "lat"?, "lng"?, "photo_file_ids"? }` opens a `breakdown` incident; `TRANSPORT_BREAKDOWN` to admin, transport in-charge and principal. The office then uses `POST /admin/transport/trips/{id}/handover` |
| `POST /mobile/driver/incidents` | `{ "type", "description", "student_ids"?, "photo_file_ids"?, "trip_id"?, "lat"?, "lng"? }`; `type`: `breakdown`, `accident`, `injury`, `medical`, `misbehaviour`, `fight`, `other`. `TRANSPORT_INCIDENT_REPORTED` to the office and principal |
| `GET /mobile/driver/incidents` | Incidents I reported with `status` and the office's `resolution_note`; I get `TRANSPORT_INCIDENT_RESOLVED` when it is closed |

### My Students, bus pass scan and passes on hold (Driver app)

| Call | Screen |
| --- | --- |
| `GET /mobile/driver/my-students` | Everyone on my bus today grouped by stop (route order): `summary` (`total`, `coming_pickup`, `coming_drop`, `away`, `no_bus`, `on_hold`, `pickup_persons`) and per student class-section, roll no, photo, `mode`, `drop_stop`, `pass` (`state`, `label`, `reason`), `today` (`pickup` / `drop`: `coming`, `away` with a note, `not_riding`; `pickup_person`), `medical_note`, `parents` (with `can_pickup` and mobile to call) |
| `POST /mobile/driver/scan` | `{ "qr_token" \| "pass_no", "trip_id"? }`. Scan the bus pass or ID card QR (the same signed student QR) or type the pass number. Returns the student, `pass` (`state` `active` / `on_hold` / `awaiting_payment` / `expired`, `label`, `reason`, `fee_pending`), `route`, `stop`, today's `bus`, `on_my_bus`, `trip` (`rides`, marks so far, `suggested_action`) and `warnings` (`PASS_ON_HOLD`, `PASS_EXPIRED`, `PASS_AWAITING_PAYMENT`, `WRONG_BUS`, `NOT_ON_THIS_TRIP`, `AWAY_TODAY`, `ALREADY_DONE`). Nothing is marked. 400 `QR_INVALID`, 409 `QR_REPLACED`, 404 `PASS_NOT_FOUND` |
| `GET /mobile/driver/passes-on-hold` | Now also `hold_kind` (`fee` / `office`) and `reason` (the office note) |
| `POST /mobile/driver/trips/{id}/boardings` | `action: "missed"` = not at stop: the bus came and the child was not there. The parent gets `STUDENT_NOT_AT_STOP`; the checklist shows `status: not_at_stop` until the child boards; at the end it still counts as not boarded. 409 `ALREADY_BOARDED` once the child is on the bus |

**Absent (not at stop).** Marking `missed` also tells the class teacher at once (`STUDENT_BUS_ABSENT_TEACHER`, Teacher app), besides the parent (`STUDENT_NOT_AT_STOP`).

**Gone home early on a gate pass.** When the gate releases a bus student with a pickup person, the crew of today's bus get `GATE_EARLY_LEAVE_BUS` (student, class, who collected, time and date). For the rest of the day the child is away for the evening drop (`away_note` "Gone home early (gate pass) with Murugan (Uncle)"), so the checklist and attendance skip them and they are not counted as not boarded. `my-students` shows it in `today.early_leave` and lists approved `leaves` (today to 14 days ahead); `summary` has `on_leave` and `early_leave`.

Boarding a child whose pass is on hold is allowed (never leave a child behind): the row has `pass_on_hold: true`, the parents get `BUS_PASS_HOLD_BOARDED` and the admin and transport in-charge (and accountants for a fee hold) get `BUS_PASS_HOLD_BOARDED_OFFICE`, once per student per day. The checklist `summary` has `not_at_stop` and `boarded_on_hold`; each mark has `pass_on_hold`. The parent's `GET /mobile/parent/children/{id}/bus-pass` now keeps `qr` while the pass is on hold, and `GET /v2/mobile/parent/children/{id}/bus` `boarding_status` can be `not_at_stop`.

Printed pass: `GET /admin/transport/bus-passes/{studentId}/qr` returns `{ token, svg }` to print on the bus pass. It is the ID card QR, so replacing the card makes the old pass QR invalid too. The office board (`/admin/transport/operations`) has `not_at_stop` and `boarded_on_hold` per trip and a `boarded_on_hold` exception; bus attendance has `pickup: not_at_stop`, `pass_on_hold` and `boarded_on_hold`.

Driver pushes (`app=driver`): `BUS_OPT_OUT` (a parent says the child will not take the bus), `BUS_PICKUP_PERSON` (one-time pickup person), `TRANSPORT_INCIDENT_RESOLVED`.

### Parent bus requests (Parent app, Module 2)

| Call | What it does |
| --- | --- |
| `GET /mobile/parent/children/{id}/bus/requests` | `opt_outs` (no-bus days) and `pickup_persons` (one-time persons) from today on |
| `POST /mobile/parent/children/{id}/bus/opt-outs` | `{ "date", "trips": ["pickup", "drop"], "reason"? }`, up to 30 days ahead. The child shows as `away` ("Parent: not taking the bus") in the driver's checklist and is not counted as not-boarded. The crew get `BUS_OPT_OUT`. 409 `NO_BUS_ASSIGNED`, `ALREADY_ON_BUS` |
| `DELETE /mobile/parent/children/{id}/bus/opt-outs/{optOutId}` | Undo; 409 `OPT_OUT_PAST` once the day is over |
| `POST /mobile/parent/children/{id}/bus/pickup-person` | `{ "date", "name", "relation", "mobile", "photo_file_id"? }`, up to 7 days ahead, one per day (a new one replaces the old). The crew get `BUS_PICKUP_PERSON` |
| `DELETE /mobile/parent/children/{id}/bus/pickup-person/{personId}` | Remove it |

### Transport operations (admin web)

Swagger tag `Admin · Transport operations`; permission `fleet.view` (resolve needs `fleet.manage`).

- `GET /admin/transport/operations?date=`: today's board. Every route's pickup and drop with `status` (`not_started`, `late_start` 10 min after the first stop time, `running`, `delayed`, `completed`), `tracking`, stop progress and `current_stop`, `expected` / `boarded` / `away`, delay, last position and `swept_at`. `summary` and `drivers` (checked in, total, late) for the cards. `exceptions[]` (`kind`: `sos`, `late_start`, `delayed`, `no_sweep`, `not_boarded`, `attendant_absent`, `driver_not_checked_in`, `open_incident`) with a ready `message` and the `trip_id` / `vehicle_id` / `incident_id` to open.
- `GET /admin/transport/students-today?date=` (`fleet.view`, view only): the bus children of the day. `summary` (`riders`, `coming`, `away_pickup`, `away_drop`, `early_leave`, `early_leave_waiting`, `passes_on_hold`). `early_leaves[]`: gate passes for the day that are `approved` (waiting at the gate) or `released`, with `student`, `admission_no`, `class_section`, `route`, `bus` (a swap counts), `stop`, `status`, `pickup_name`, `pickup_relation`, `reason`, `released_at`. `away[]`: riders with `pickup` and or `drop` `{ reason, note }` (`leave`, `half_day`, `od`, `absent`, `no_bus`, `early_leave`). `on_hold[]`: bus passes on hold with `hold_kind` (`fee`, `office`) and `pass_note`. The transport in-charge sees early leaves here; approving a gate pass stays with `gate.approve` (wing AOs only for their own wings, 403 `OUTSIDE_YOUR_WING`).
- `GET /admin/transport/driver-attendance?date=`: every driver with bus, mobile and the day's duty (check-in time, place, selfie, late minutes, attendant present, check-out, hours) or `null`.
- `GET /admin/transport/bus-attendance?date=&route_id=`: per student `pickup` (`boarded`, `not_boarded`, `waiting`, `away`, `no_trip`, `not_riding`) and `drop` (`dropped`, `on_bus`, …) with times, `handed_to`, `away_note`, the morning `class_attendance` and `mismatch` (boarded but absent in class, or present in class but not boarded).
- `GET /admin/transport/incidents` (filters `status`, `type`, `vehicle_id`, `search`), `GET …/incidents/insights` (`open`, `today`, `this_month`, `breakdowns`), `GET …/incidents/{id}`, `POST …/incidents/{id}/resolve` `{ "note" }` (409 `INCIDENT_RESOLVED`).

## Transport in-charge app (Transport app, `/mobile/transport/*`)

The transport in-charge signs in to the Transport app (`client.app: "mobile"`). `/me.mobile_apps` gives `transport` (label "Transport in-charge") for the role `TRANSPORT_INCHARGE`, opened like the AO's `office`. Every route needs that role; reads need `fleet.view`; acknowledge, resolve, clear, allow and approve need `fleet.manage`. Swagger: `/api/docs/mobile/transport` (Modules 1 to 5).

| Route | What it gives |
|---|---|
| `GET /mobile/transport/home?date=` | `trips` (`total`, `not_started`, `running`, `delayed`, `completed`), `drivers` (`checked_in`, `total`, `late`), `sos[]` (open or acknowledged), `exceptions[]` (top 5 of the board), `students` (the students-today summary), `papers` (`expired`, `due_soon` in 30 days, `items[]` the ten most urgent bus and crew papers), `fuel_pending`, `leaves_pending`, `crew_on_leave[]` (drivers and attendants on approved leave that day, `StaffLeaveDto`), `ops` (optional, added for the Module 4 and 5 tiles): `{ open_incidents, pre_trip_failures, late_trips, open_alerts, passes_on_hold, maintenance_overdue }` (numbers; `pre_trip_failures` and `late_trips` are for `date`, `open_alerts` = open + acknowledged) |
| `GET /mobile/transport/trips?date=` | The operations board (same as `GET /admin/transport/operations`) |
| `GET /mobile/transport/students-today?date=` | Same as `GET /admin/transport/students-today` |
| `GET /mobile/transport/buses` | Paginated `VehicleDto` (crew, seats, road-worthiness, expiries) |
| `GET /mobile/transport/buses/{id}` | `{ vehicle, documents[] }`, the current copy of each paper |
| `GET /mobile/transport/crew` | Paginated drivers and attendants (`CrewListItemDto`) |
| `GET /mobile/transport/crew/{id}` | `{ crew: CrewDetailDto, rating: { average, count, month_average, low_count } \| null }` (rating for drivers only) |
| `GET /mobile/transport/sos` / `POST /mobile/transport/sos/{id}/acknowledge` | Active SOS; acknowledge it (`fleet.manage`) |
| `GET /mobile/transport/fuel` | Fuel entries waiting for review |
| `GET /mobile/transport/leaves?status=waiting\|approved\|rejected` | Driver and attendant leave requests (`StaffLeaveDto[]`), waiting by default |
| `POST /mobile/transport/leaves/{id}/decision` | `{ status: approved\|rejected, note? }`, final; a note is needed to reject. 403 `NOT_CREW_LEAVE` for anyone else's leave, `NOT_APPROVER`; 409 `LEAVE_NOT_PENDING` |

### Module 4: Operations & safety, Module 5: Reports

All under `/mobile/transport`. Dates are `YYYY-MM-DD` and default to today; months are `YYYY-MM` and default to this month (400 `VALIDATION_FAILED` otherwise). Times are `timestamptz` in +05:30. Lists marked *paginated* return `{ items, total, page, limit, total_pages, has_next }` (`page`, `limit` max 100).

| Route | Response `data` |
|---|---|
| `GET incidents?status=open\|resolved&type=&vehicle_id=&search=&page=&limit=` | *paginated* `IncidentDto` (same as `GET /admin/transport/incidents`): `{ id, type (breakdown\|accident\|injury\|medical\|misbehaviour\|fight\|other), description, status (open\|resolved), vehicle: { id, name } \| null, trip_id, reported_by: { id, name }, students: [{ id, name }], photos: [{ id, url }], lat, lng, occurred_at, resolved_by: { id, name } \| null, resolved_at, resolution_note }` |
| `GET incidents/insights` | `{ open, today, this_month, breakdowns }` |
| `GET incidents/{id}` | one `IncidentDto` (shape above). 404 `INCIDENT_NOT_FOUND` |
| `POST incidents/{id}/resolve` | body `{ note }` (3 to 1000). Returns `IncidentDto`; the reporting driver is told. 409 `INCIDENT_RESOLVED` |
| `POST buses/{id}/allow-today` | body `{ reason }`. Lets a bus that is not road-worthy run today only (ends at midnight). Returns `AllowedTodayDto` `{ on_date, reason, by: { id, name } | null, at }` (same as `POST /admin/transport/vehicles/{id}/allow-today`). 404 |
| `POST crew/{id}/approve-duty` | no body. `id` is the same id as `GET crew/{id}`. Returns the same shape as `GET crew/{id}`: `{ crew: CrewDetailDto, rating \| null }`. 400 `CREW_NOT_CLEAR` (failing checks listed), 400 `CREW_INACTIVE`, 404 |
| `GET live` | `{ telematics_available, counts: { total, moving, stopped, offline, no_data, on_trip }, buses: [{ bus_id, bus_name, registration_no, state (moving\|idle\|parked\|offline\|no_data), online, lat, lng, speed, heading, last_seen_at, stopped_since, position_source (telematics\|trip\|null), trip: { trip_id, route_id, route_name, direction (pickup\|drop), started_at, current_stop, delay_minutes } \| null }] }`. Active buses of my school only. `stopped` = idle + parked. **Telematics down:** still 200 with `telematics_available: false`, every `state: no_data`, `online: false`, and `lat`/`lng`/`speed` from the running trip's last saved position (`position_source: trip`) or null. (`GET /admin/fleet/live` instead returns 503 `TELEMATICS_UNAVAILABLE`.) |
| `GET trips/late?date=` | `{ date, counts: { late, not_started, missed_stops }, items: [{ trip_id \| null, route_id, route_name, direction (pickup\|drop), bus_id \| null, bus_name \| null, driver_name \| null, driver_mobile \| null, scheduled_start ('HH:mm' \| null), started_at \| null, delay_minutes, status, missed_stops }] }`, most delayed first. Built from the operations board. Threshold **10 min** against `scheduled_start` (first stop time): `not_started` = no trip yet 10+ min after it (`delay_minutes` = minutes since then; for an earlier date counted to 23:59; a future date never lists it); `late_start` = started 10+ min after it; `running_late` = running with a reported delay of 10+ min (wins over `late_start`); `missed_stops` = completed with skipped stops (`missed_stops` = their count). `counts.late` = `late_start` + `running_late` |
| `GET pre-trip-checks?date=` | `{ date, counts: { failed, blocked, cleared }, items: PreTripCheckDto[] }`: only checks with at least one item not OK. Item: `{ id, vehicle: { id, registration_no, name }, check_date, checked_by, items: [{ item, label, ok, note, critical }], odometer_km, failed_count, critical_failed, blocked, ticket_id, photo_file, cleared_by, cleared_at, clear_note, created_at }`. `blocked` = critical item not OK and not cleared |
| `POST pre-trip-checks/{id}/clear` | body `{ note }` (3 to 300). Returns `PreTripCheckDto`. 409 `CHECK_NOT_BLOCKED`, 404 `CHECK_NOT_FOUND` |
| `GET driver-attendance?date=` | `[{ driver: { id, name }, mobile, vehicle: { id, name } \| null, duty: DutyDto \| null }]` (same as `GET /admin/transport/driver-attendance`). `duty` null = not checked in; `duty.late_minutes > 0` = late; `duty` has `check_in_at`, `check_in_place`, `check_in_photo_url`, `reporting_time`, `attendant_present`, `check_out_at` |
| `GET driver-attendance/month?month=` | `{ month, items: [{ user_id, name, role (driver\|attendant), days_present, late_days, absent_days, leave_days }] }`, drivers first. A bus day is a day the school ran at least one trip, up to today. `absent_days` = bus days with no check-in and no approved leave. `leave_days` counts approved leave inside the month (half day = 0.5) |
| `GET alerts?type=&status=&search=&page=&limit=` | *paginated* `AlertDto` (same as `GET /admin/fleet/alerts`). `type` = alert kind (`sos`, `overspeed`, `harsh_braking`, `idle`, `route_deviation`, `vehicle_fault`, `other`); `status` = `open\|acknowledged\|resolved` |
| `GET alerts/insights` | `{ open, sos_active, high_active, acknowledged, resolved_today, raised_today, active_by_kind: { <kind>: count } }` |
| `POST alerts/{id}/acknowledge` | no body. Returns `AlertDto`. 409 when already acknowledged or resolved |
| `POST alerts/{id}/resolve` | body `{ resolution_note }` (3 to 500). Returns `AlertDto` |
| `GET bus-requests?date=` | view only (they apply by themselves, nothing to approve): `{ date, opt_outs: [{ id, student: { id, name, class_section }, route_name, bus_name, mode (pickup\|drop), reason \| null, created_at }], pickup_persons: [{ id, student: { id, name, class_section }, route_name, bus_name, name, mobile, relation \| null, photo_url \| null }] }`. One opt-out row per trip (a child skipping both has two rows). `bus_name` is the bus on that route that day (swaps included) |
| `GET passes-on-hold?page=&limit=` | *paginated* `BusPassDto` with `state = on_hold` (same items as `GET /admin/transport/bus-passes`) |
| `GET ratings` | `{ summary: DriverRatingSummaryDto[] (same as GET /admin/transport/driver-ratings/summary), recent: DriverRatingDto[] }`. `recent` = the 20 latest ratings, sorted lowest rating first |
| `GET maintenance-due` | `{ counts: { overdue, due_soon }, items: [{ bus_id, bus_name, registration_no, task, due_on \| null, due_km \| null, status (overdue\|due_soon), days_left \| null }] }`, overdue first then soonest. From the active service rules of active buses (`/admin/fleet/schedules`). `overdue` = date or km passed; `due_soon` = due within **30 days or 1000 km** (fixed for the app; the admin web uses the school's own window) |
| `GET summary?month=` | `{ month, trips_run, trips_on_time, on_time_percent, incidents, leave_days, fuel: { litres, cost, km_per_litre \| null }, buses: [{ bus_id, bus_name, trips_run, on_time_percent, litres, cost, km_per_litre \| null, incidents }] }`. A trip is on time when it started less than 10 min after its first stop time and its reported delay is under 10 min; handed-over trips count once. `on_time_percent` has one decimal and is 0 when nothing ran. Fuel = approved entries filled that month; a bus's `km_per_litre` is the fill-to-fill figure of the mileage report, the fleet figure is weighted by litres. `leave_days` = approved driver and attendant leave days in the month |

Check-in, check-out, my attendance and my own leave use `/me/staff/*` like any staff member.

**Crew leave.** When a driver or attendant applies with `POST /me/staff/leaves`, the first approver (`hod`) is the school's transport in-charge and the request starts `pending_hod`. The in-charge's decision is final (`approved` or `rejected`); the principal can still decide it from the admin web. Other staff keep the HOD then principal flow.

## Files

- Upload: `POST /files` as `multipart/form-data` with field `file` and optional `purpose` (snake_case). Images, PDF, Word, Excel and CSV; 10 MB by default.
- The response has `url` and, for images, `thumbnail_url`. Both are signed links that work without a token until `url_expires_at` (1 hour). After that, call `GET /files/{id}` for fresh links.
- Other records store the file `id`, never the URL.
- Gallery photos and videos are not uploaded through `/files`: use the gallery upload endpoints. Their signed links are under `/files/gallery/{id}/content` and accept `Range`.

### Quiz pass marks

`pass_marks` is optional when a teacher creates or edits a quiz (`POST` / `PUT /mobile/teacher/quizzes`). Leave it out and the quiz has no pass or fail: `passed` is `null` in the parent's start, submit, list and result responses and in the teacher's and admin's analytics (`pass_percent` is `null` too), and the apps show only the score and percentage. A pass mark above the total marks is refused with `400 INVALID_PASS_MARKS`. Teacher analytics (`GET /mobile/teacher/quizzes/{id}/analytics`) adds `attended_count`, `not_attended_count` and per-student `attendance` (`attended`, `in_progress`, `not_attended`).

## Complaints and grievances (admin web)

Everything is under `/admin/grievances/*` (Swagger tag `Admin · Grievances`). Permissions: `grievances.view`, `grievances.manage` (create, assign, change status, add notes) and `grievances.resolve` (resolve or escalate). Roles: Super Admin, Admin, Principal and AO.

- `GET /admin/grievances`: Paginated list of grievances with filters (`status`, `category`, `priority`, `assigned_to`, `sla_breached`, `search`, `sort`, `order`). Each item includes SLA countdown/breach flags and linked student or bus info.
- `GET /admin/grievances/insights`: Operational counters (`total_open`, `sla_breached`, `in_progress`, `resolved_this_month`, `avg_resolution_hours`, `by_category`).
- `GET /admin/grievances/:id`: Detailed dossier including public timeline, attachments, and confidential internal investigation notes.
- `POST /admin/grievances`: Log a new complaint (walk-in, phone call, or official). Generates sequential ticket number `GRV-YYYY-XXXX` and computes SLA due date.
- `PATCH /admin/grievances/:id/assign`: Assign or reassign an investigation officer with instructions.
- `PATCH /admin/grievances/:id/status`: Update workflow status (`submitted`, `acknowledged`, `in_progress`, `action_taken`, `resolved`, `reopened`, `closed`, `escalated`).
- `POST /admin/grievances/:id/notes`: Post an update or confidential internal note to the investigation log.
- `POST /admin/grievances/:id/resolve`: Resolve the grievance with final summary and optional notification.
- `POST /admin/grievances/:id/escalate`: Escalate ticket directly to Principal review with mandatory justification.

### Raise a concern (parent app)

`/mobile/parent/grievances/*` (Swagger tag `Mobile · Parent · Module 13: Raise a Concern`). Role: Parent. Reuses the same `Grievance` entity and timeline as the admin board; a concern a parent raises shows up in the admin Grievances list immediately with `complainant_type: parent`.

- `GET /mobile/parent/grievances`: My own concerns, paginated, newest first. Optional `status` filter. Scoped to the signed-in parent (`complainant_user_id`) — never another parent's tickets.
- `GET /mobile/parent/grievances/:id`: One of my concerns with its public status timeline (`submitted` → `acknowledged` → `in_progress`/`action_taken` → `resolved`/`closed`, or `reopened`/`escalated`). Confidential internal investigation notes are never included. `404 GRIEVANCE_NOT_FOUND` if it is not mine.
- `POST /mobile/parent/grievances`: Raise a concern — `category`, optional `subcategory`, optional `priority` (defaults `medium`), optional `student_id` (validated as one of my own children, `404 CHILD_NOT_FOUND` otherwise), `subject`, `description`. Always `complainant_type: parent`, never anonymous. Notifies Admin/Principal/AO on creation and the parent (push) when the ticket is resolved.

## Alumni records (admin web)

Admin endpoints are under `/admin/alumni/*` (Swagger tag `Admin · Alumni`). Permissions: `alumni.view` (list, profile, reports) and `alumni.manage` (edit, update links, approve submissions). Staff never create alumni by hand: students become alumni when they leave. School admin and Principal have both; the AO has `alumni.view`.

**How people become alumni.**

- **Automatically at year close.** When an academic year stops being current (another year is created as current, or made current), every student in the final class (the class with the highest `grade_level`) whose enrolment is still `studying` passes out:
  - the student's `status` becomes `alumni` and `left_on` is the year's end date;
  - the enrolment becomes `completed`;
  - an alumni record is made (`source: pass_out`, `exit_type: graduated`, batch = year of the end date), with their class history, final percent, grade and result, and the primary guardian's mobile, email and address as starting contact details.
  - Students marked `detained` in promotion stay. Fee dues do not block pass-out; they stay on the student. Running it twice does nothing extra.
- **When a TC is issued.** After the NOC is cleared, `POST /admin/students/:id/exit` (transferred or withdrawn) also creates the alumni record in the same transaction (`source: converted`), using the TC for exit type, leaving date, TC number and last class, plus class history and results. Students who already had a TC before this module were added once by the migration `AlumniFromTransferCertificates`.
- **Self-registration:** the public form below, for people who left before the school used this system; staff approve it first.
- Every route copies the student's `emis_number` to the alumni record. Alumni items and details return `emis_number`; `PATCH /admin/alumni/:id` accepts it (max 50). Existing alumni linked to a student were filled once by the migration `AlumniEmisNumber`.
- `PATCH /admin/students/:id` with `status: alumni` is refused with `400 ALUMNI_STATUS_MANAGED`. `GET /admin/students/:id` now returns `left_on` and `alumni_id`.

**Endpoints.**

- `GET /admin/alumni`: paginated list. Filters `batch_year`, `source` (`pass_out`, `converted`, `registered`, `self`), `exit_type` (`graduated`, `transferred`, `withdrawn`), `occupation_status` (`higher_studies`, `employed`, `self_employed`, `seeking`, `other`, `unknown`), `status` (`active`, `inactive`), `reachable` (consent plus a mobile or email), `city`. Search covers name, alumni no, admission no, EMIS number, mobile, email, institution, organisation and city. Sort: `name`, `batch_year` (default), `left_on`, `final_percent`, `alumni_no`, `created_at`.
- `GET /admin/alumni/insights`: `total`, `active`, `reachable`, `latest_batch`, `pending_submissions`, `by_occupation`, `by_batch` (last six).
- `GET /admin/alumni/batches`: `[{ batch_year, count }]`, newest first.
- `GET /admin/alumni/pass-out-preview?academic_year_id=`: the final class, who will pass out when that year closes (with percent and unpaid fees), and how many are detained or already alumni. Defaults to the current year.
- `GET /admin/alumni/export`: Excel file with the list filters.
- `GET /admin/alumni/:id`: profile with `academic_history` (rows with `source: system` were copied from school records and are read-only; `manual` rows are editable), `timeline` (every change as `{ field: [before, after] }`) and `pending_submissions`.
- `PATCH /admin/alumni/:id`: update the profile; every changed field is written to the timeline.
- `PUT /admin/alumni/:id/academic-history { rows }`: replaces the manual rows.
- `PATCH /admin/alumni/:id/status { status, note? }`: `inactive` means do not contact.
- `DELETE /admin/alumni/:id`: soft delete; the student keeps `alumni` status.
- `POST /admin/alumni/:id/update-link`: returns `{ path, expires_at }`. Prefix `path` with the admin web address and send it to the alumnus. It lasts 14 days, works once, and replaces earlier links.
- `GET /admin/alumni/submissions?status=&type=`: self-registrations and self-updates. Updates carry `changes` (`[current, submitted]`); registrations carry `possible_matches` (same mobile, or same first name and batch).
- `POST /admin/alumni/submissions/:id/approve { alumni_id? }`: a registration creates a record (`source: self`), or with `alumni_id` merges its contact and career details into that record; an update applies its changes. `409 SUBMISSION_CLOSED` if already handled.
- `POST /admin/alumni/submissions/:id/reject { note }`.

**Public endpoints (no sign-in, Swagger tag `Public · Alumni`).**

- `GET /public/alumni/schools/:code`: school name and logo for the form header.
- `POST /public/alumni/schools/:code/register`: `first_name`, `batch_year` and a `mobile` or `email` are required, plus optional identity, contact and career fields. Responds with `{ id }`.
- `GET /public/alumni/update/:token`: the alumnus's contact and career details.
- `POST /public/alumni/update/:token`: sends changed contact and career details for approval and uses up the link. `400 NO_CHANGES` if nothing changed.
- Only contact and career fields can be changed this way; staff notes, results and history cannot. Unknown fields are refused. Limits: three pending submissions per mobile (`409 SUBMISSION_PENDING`) and 50 public submissions per school per hour (`429 TOO_MANY_SUBMISSIONS`). Expired or used links give `404 LINK_INVALID`.
- Admins and the Principal get an `ALUMNI_SUBMISSION` notification for each new submission.

## Canteen (admin web)

All routes are `/api/v1/admin/canteen/...`, Swagger tags `Admin · Canteen ...`. Reads need `canteen.view`; writes need the permission named below. Admins have all of them; the Principal has `canteen.view` and `canteen.reports`; the Store keeper has `canteen.view` and `canteen.stock`. Static routes (`insights`, `summary`, `board`, `layout`) come before `:id` routes.

- **Setup** (`canteen.manage`): `GET/PUT settings` (hours `HH:mm`, `accepts_orders`, `wallet_enabled`, `allow_negative_balance`, `allow_walk_in`, `low_balance_limit`, `default_daily_limit`, `tax_percent`, `token_prefix`, `receipt_footer`), `counters` CRUD.
- **Menu** (`canteen.manage`): `categories`, `items` (+ `items/insights`, `PATCH items/:id/availability`, `GET/PUT items/:id/recipe`), `meals` (meals and combos with `items`, `item_total`, `saving`). Deletes are soft; `409 CATEGORY_IN_USE`.
- **Daily menu**: `GET daily-menu?date=&slot=`, `GET daily-menu/week?from=`, `PUT daily-menu { date, slot, entries[] }` (replace; an entry is a `food_item_id` or a `meal_id`, with optional `price` and `quantity_limit`), `POST daily-menu/copy`. Past dates: `400 MENU_DATE_PAST`. Slots: `breakfast|lunch|snacks|dinner`.
- **Diners and meal cards** (`canteen.manage`): `diners` (enrol a student or staff member, `409 DINER_EXISTS`), `diners/insights`, `PATCH diners/:id/status`, `POST diners/:id/card/replace|block|unblock`, `GET cards/lookup?card_no=` or `?qr=` (`409 CARD_NOT_ACTIVE`, `409 DINER_NOT_ACTIVE`).
- **Wallet** (`canteen.wallet`): `POST wallet/topup|refund|adjustment`, `GET wallet/:diner_id/transactions`, `wallet/low-balance`, `wallet/summary`. Amounts are signed (credit +, debit -) with `balance_after`. `409 WALLET_INSUFFICIENT`.
- **Orders and tokens** (`canteen.order`): `POST orders { diner_id? | customer_name?, channel, slot?, counter_id?, table_id?, items[{ food_item_id | meal_id, quantity }], payment_mode?, discount_amount?, note? }` returns the order with `token_label` and `warnings` (diet or allergy). `400 CANTEEN_CLOSED`, `409 ITEM_SOLD_OUT`, `409 DAILY_LIMIT_EXCEEDED`. `GET orders`, `orders/:id`, `orders/board?date=`, `orders/insights?date=`. `PATCH orders/:id/status { status, reason? }` follows `placed -> preparing -> ready -> served`; cancel needs a reason and refunds a paid order (`409 ORDER_STATUS_INVALID`).
- **Billing**: `POST orders/:id/pay`, `POST orders/:id/refund`, `GET orders/:id/receipt`, `GET payments`, `GET payments/summary`. Refund rows are negative amounts with `is_refund: true`.
- **Stock, suppliers, purchases** (`canteen.stock`): `stock` CRUD, `stock/insights`, `stock/low`, `POST stock/:id/adjust`, `GET stock/:id/movements`; `suppliers`; `purchases` with `POST :id/order|receive|cancel` (receiving adds stock). `409 STOCK_INSUFFICIENT`.
- **Kitchen** (`canteen.order`): `kitchen/queue`, `kitchen/plan`, `kitchen/batches` with `start|complete|cancel`. Completing a batch deducts recipe ingredients from stock.
- **Tables** (`canteen.manage`, bookings `canteen.order`): `tables`, `tables/layout`, `tables/bookings` with `seat|release|cancel` (`409 TABLE_BOOKED`).
- **Waste** (`canteen.stock`): `waste`, `waste/summary`; waste of a stock item also deducts stock.
- **Staff**: `staff` CRUD and `staff/insights`; `staff-attendance?date=` roster, `PUT staff-attendance { date, marks[] }`, `POST staff-attendance/check-in|check-out`, `staff-attendance/summary`, `staff-attendance/staff/:id?month=`.
- **Feedback and complaints**: `POST feedback` (`canteen.order`), `GET feedback`, `feedback/insights`, `PATCH feedback/:id/status { status, resolution? }` (`canteen.manage`).
- **Dashboard and reports**: `GET dashboard?date=`; `reports/sales`, `sales/export` (CSV), `items`, `categories`, `payment-modes`, `slots`, `peak-hours`, `wallet`, `stock`, `purchases`, `waste`, `staff`, `feedback`, `profit-summary` (`canteen.reports`, `from`/`to` up to 366 days, `400 REPORT_RANGE_INVALID`).

## Hostel emergency alerts (SOS)

- Raising an alert or starting a drill needs `hostel.sos`: `POST /admin/hostel/sos` (web) and `POST /mobile/teacher/hostel/sos` (warden app) with `{ hostel_id, kind, message, admission_id?, is_drill?, notify_parents? }`. Wardens, assistant wardens, school admins and super admins hold it; other hostel roles can only read alerts. `403 FORBIDDEN` otherwise.
- Every raise sends `HOSTEL_SOS` (push and SMS) to wardens, assistant wardens, admins and the principal, whoever raised it. `notify_parents` also tells every resident's parents (never for drills).
- `GET /admin/hostel/sos/active` and `GET /mobile/teacher/hostel/sos/active` list the open alerts with the live headcount; the web shows them as a red banner on every page for anyone with `hostel.view`.
