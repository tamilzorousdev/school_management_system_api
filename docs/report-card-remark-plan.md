# Report-card remarks — plan

Save a copy of this plan as `school_management_system_api/docs/report-card-remark-plan.md` before building.

## Context
Task "[Teacher] Report-card remarks" (Mobile + API + Web). Today the class teacher can only **sign** report cards in the Teacher app. The card's "Remarks" line is an automatic text built from the percentage (`remarkFor()` in `modules/exams/report-card.logic.ts:211`). The teacher can't write their own remark, the web report card doesn't show any remark, and the PDF doesn't print one.

Goal:
- The class teacher writes a remark per student while signing.
- Admin staff see and edit it on the web report card.
- Parents see it in the app and on the PDF.

**State found:** the API side is mostly built but **uncommitted** in `school_management_system_api`:
- 10 modified files
- new `1796500000000-ReportCardRemarks.ts`
- new `report-cards.service.spec.ts`

Web and Flutter have nothing yet. This plan finishes and checks the API work, then builds Web and Flutter.

## Rules (as already built in the API; keep)
- **Storage:** one remark per report-card scope (student × year × term/exam), stored on `report_card_signatures` as `remark varchar(500)`, `remark_by_user_id`, `remark_updated_at`.
- **Who:** only the section's class teacher (`assertClassTeacher` → 403 `NOT_CLASS_TEACHER`) on teacher routes. Admin needs `exams.manage`.
- **Scope:** the card needs a published exam in the scope, otherwise 404 `NO_PUBLISHED_RESULTS`.
- **Saving and clearing:** a remark can be saved without signing, and signing can carry `remark` in the body. `null` or `""` clears it; leaving the field out keeps the current remark.
- **Not locked:** the remark stays editable after signing; `remark_updated_at` and `remark_by` record the last change.
- **Response:** `ReportCardDto` gets `teacher_remark`, `auto_remark`, `remark_by {id,name}` and `remark_updated_at`. `remarks` = `teacher_remark ?? auto_remark`, so older parent apps show the teacher's remark with no change.

## 1 · API — finish and check (`apps/school-api/src/modules/exams/`)
Files already changed:
- `entities/report-card-signature.entity.ts`
- `dto/report-card.dto.ts` (`SignReportCardDto.remark?`, `UpdateReportCardRemarkDto`, the DTO fields)
- `report-cards.service.ts` (`updateRemark`, `applyRemark` ~884, `assertClassTeacher` ~799, `resolveScope` ~818)
- `mobile-exams.controller.ts`: `PUT /mobile/teacher/students/:id/report-card/remark`, tag `TEACHER_MODULE_TAGS.MODULE_5`
- `report-cards.controller.ts`: `PUT /admin/students/:id/report-card/remark`, `exams.manage`
- `report-card.pdf.ts`: `remarksBlock()` ~739, printed before the signatures
- `exams.service.ts` / `dto/exams.dto.ts`: `academic_year_id` on exams, so the app stops using the `?? exam.id` fallback

Steps:
1. Review the diff for the CLAUDE.md rules (no comments, snake_case, Swagger `@ApiEnvelope`/`@ApiErrors`, stable codes).
   - Confirm the migration matches the entity, and that `down()` drops the 3 columns.
2. Section roster `GET /mobile/teacher/sections/:id/report-cards/signatures`: confirm items carry `remark`, `auto_remark`, `remark_by_name` and `remark_updated_at`. The app needs them.
3. `npm run lint && npm test && npm run build`. Let the running dev server apply the migration, or run `npm run migration:run`.
4. Check `docs/api-guide.md`: report-card section, new routes, `NOT_CLASS_TEACHER`.

## 2 · Web (`school_management_system_web/src/features/exams/`)
- `report-card-api.ts`:
  - `ReportCard` type gets `teacher_remark`, `auto_remark`, `remark_by: {id,name}|null`, `remark_updated_at`.
  - `reportCardsApi.updateRemark(studentId, { academic_year_id, term_id?, exam_id?, remark })` → `PUT /admin/students/:id/report-card/remark`.
  - `useUpdateReportCardRemark` invalidates the `report-card` query key.
- `components/report-card.tsx`: a **Remarks** block in `Sheet` between the grading table (~463) and the signatures (~465):
  - Teacher remark: shows "Class teacher's remark", the text, and "By X · date".
  - Otherwise: shows the auto remark marked "Suggested", in muted text.
  - **Edit remark** button, only when `can(me, 'exams.manage')`, hidden in print. It opens a small modal with:
    - a textarea (max 500 with a counter), prefilled with the teacher remark, or with the suggestion offered as "Use suggestion"
    - **Save** and **Clear remark**, sent with the current scope selection (year, term or exam)
  - Toasts follow existing patterns; error codes are shown through the shared error helper.

## 3 · Flutter (`c:\Users\TZ\StudioProjects\sms`)
**Teacher signing flow (`packages/sms_staff`)**
- `sms_core/lib/utils/constant.dart`: `TEACHER_STUDENT_REPORT_CARD_REMARK = '/api/v1/mobile/teacher/students/{id}/report-card/remark'`.
- `http/teacher_repository.dart`:
  - `saveReportCardRemark(studentId, {academicYearId, termId, examId, remark})`, a PUT.
  - `signStudentReportCard` gets an optional `remark`.
- `model/teacher_models.dart` `ReportCardSignStudent`: `remark`, `autoRemark`, `remarkByName`, `remarkUpdatedAt`, plus a `hasRemark` getter. `Exam` reads `academic_year_id`.
- `view/staff/exams/report_card_sign_controller.dart`:
  - `saveRemark(student, text)`: an empty string clears the remark; reload the row on success.
  - `signStudent(student, {remark})`.
  - `_errorText` also maps `NOT_CLASS_TEACHER` and `NO_PUBLISHED_RESULTS`.
- `view/staff/exams/report_card_sign.dart`:
  - **`_StudentRow`**: a remark line under the name. If written, show it in two lines; otherwise show the suggestion in muted italic as "Suggested: …".
  - **Remark button**: an edit icon labelled "Remark" / "Edit remark" next to Sign.
  - **New `report_card_remark_sheet.dart`**, a bottom sheet:
    - student name
    - a multiline `TextField` (maxLength 500, counter)
    - a "Use suggestion" chip that fills in the auto remark
    - **Save**, **Save & sign** (shown while the teacher hasn't signed) and **Clear**
  - **Filter**: add a "No remark" chip to `FilterChipBar`.
  - **Summary**: the card shows "Remarks written: n / total".
- `exams_screen.dart:455-480`: pass `exam.academicYearId` with no `?? exam.id` fallback.

**Parent view (`packages/sms_parent`)**
- `model/parent_models.dart` `ReportCard`: add `teacherRemark` and `remarkByName`.
- `view/parent/academics/results_screen.dart` ~715: under "Remarks", show the text and, when a teacher wrote it, "— {name}, Class teacher".

**Strings:** `lang_en.dart` and `lang_ta.dart` (keep keys in sync, check with `python tool/check_i18n.py`):
- `rc_remark`, `rc_edit_remark`, `rc_add_remark`, `rc_remark_hint`, `rc_use_suggestion`, `rc_save_and_sign`, `rc_clear_remark`, `rc_suggested`, `rc_no_remark`, `rc_remarks_written`, `rc_remark_saved`, `rc_not_class_teacher`, `rc_by_class_teacher`

**Tests:** a model test for `ReportCardSignStudent` remark parsing in `apps/sms_teacher_app/test/` (pattern: `test/assets/asset_models_test.dart`).

## 4 · Verify
1. **API:** `npm run lint && npm test && npm run build`; migration applied.
2. **Live API** (`npm run start:dev`, OTP 123456). Use the class teacher of a section with a published exam (find it from `sections.class_teacher_user_id`). Save tokens once, because of `OTP_RATE_LIMITED`.
   - `PUT …/report-card/remark` with 501 characters → 400. With valid text → 200, `teacher_remark` set, `remark_by` = teacher.
   - Roster `GET …/signatures` shows the remark.
   - `POST …/sign` with `remark` → signed, and the remark is updated.
   - `remark: ""` → cleared, and `remarks` falls back to `auto_remark`.
   - Another teacher (not the class teacher) → 403 `NOT_CLASS_TEACHER`.
   - Admin `PUT /admin/students/:id/report-card/remark` → 200. A user without `exams.manage` → 403.
   - Parent `GET /mobile/parent/children/:id/report-card` shows `teacher_remark` and `remarks`.
   - The PDF downloads (200, `application/pdf`).
3. **Web:** `npm run lint && npm run typecheck && npm run build`.
4. **Flutter:** `flutter analyze packages/sms_core packages/sms_staff packages/sms_parent`, `flutter test` for the new test, and `python tool/check_i18n.py`.

## 5 · Commit (developer name only, no co-author line)
- API: the exams module, the migration, the spec, `docs/api-guide.md` and `docs/report-card-remark-plan.md`. Leave out `.claude/skills/fullstack-feature/reference/flutter.md`, which isn't part of this task.
- Web: `src/features/exams/`.
- Flutter: only the files named above. Leave out the unrelated `integration_test/`, `pubspec.*` and `my_assets_nudge.dart` changes.
- Message: `feat(report-cards): class teacher remarks on report cards`, plus a per-repo line.
- No push.
