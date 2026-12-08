import { EntityManager, In, IsNull } from 'typeorm';
import { ROLES, RoleCode } from '../../modules/access/access.catalog';
import { SequencesService } from '../../modules/schools/sequences.service';
import { School } from '../../modules/schools/entities/school.entity';
import { AcademicYear } from '../../modules/setup/entities/academic-year.entity';
import { ClassSubject } from '../../modules/setup/entities/class-subject.entity';
import { Holiday } from '../../modules/setup/entities/holiday.entity';
import { SchoolClass } from '../../modules/setup/entities/school-class.entity';
import { Section } from '../../modules/setup/entities/section.entity';
import { Subject } from '../../modules/setup/entities/subject.entity';
import { Term } from '../../modules/setup/entities/term.entity';
import { StaffQualification } from '../../modules/staff/entities/staff-qualification.entity';
import { Staff } from '../../modules/staff/entities/staff.entity';
import { TeacherAssignment } from '../../modules/staff/entities/teacher-assignment.entity';
import { Guardian } from '../../modules/students/entities/guardian.entity';
import { StudentEnrollment } from '../../modules/students/entities/student-enrollment.entity';
import { StudentGuardian } from '../../modules/students/entities/student-guardian.entity';
import { Student } from '../../modules/students/entities/student.entity';
import { UserRole } from '../../modules/users/entities/user-role.entity';
import { Language, User } from '../../modules/users/entities/user.entity';
import {
  CLASS_TEACHERS,
  GreenValleyParent,
  GREEN_VALLEY_ADMIN,
  GREEN_VALLEY_CODE,
  GREEN_VALLEY_FAMILIES,
  GREEN_VALLEY_HOLIDAYS,
  GREEN_VALLEY_SCHOOL,
  GREEN_VALLEY_SECTIONS,
  GREEN_VALLEY_STAFF,
  GREEN_VALLEY_SUBJECTS,
  MIDDLE_ASSIGNED_SECTIONS,
  MIDDLE_PERIODS,
  MIDDLE_TEACHERS,
  PRIMARY_PERIODS,
} from './demo-green-valley.data';
import { RoleMap } from './seed-helpers';

const STREETS = ['Avinashi Road', 'Trichy Road', 'Gandhipuram', 'RS Puram', 'Saibaba Colony'];
const MIDDLE_CLASSES = ['6', '7', '8'];

interface Counts {
  created: number;
  kept: number;
}

function sectionKey(className: string, letter: string): string {
  return `${className}-${letter}`;
}

function tally(counts: Counts, created: boolean): void {
  if (created) counts.created += 1;
  else counts.kept += 1;
}

function report(label: string, counts: Counts): void {
  console.log(`${GREEN_VALLEY_CODE}      ${label.padEnd(18)} ${counts.created} created, ${counts.kept} kept`);
}

async function ensureSchool(manager: EntityManager): Promise<School> {
  const existing = await manager.findOneBy(School, { code: GREEN_VALLEY_CODE, deleted_at: IsNull() });
  if (!existing) {
    const school = await manager.save(manager.create(School, GREEN_VALLEY_SCHOOL));
    console.log(`School    ${school.code}  ${school.name} (#${school.id}): created`);
    return school;
  }
  const missing = Object.fromEntries(
    Object.entries(GREEN_VALLEY_SCHOOL).filter(([field]) => existing[field as keyof School] == null),
  );
  if (Object.keys(missing).length) await manager.update(School, existing.id, missing);
  console.log(
    `School    ${existing.code}  ${existing.name} (#${existing.id}): kept, filled ${Object.keys(missing).join(', ') || 'nothing'}`,
  );
  return { ...existing, ...missing } as School;
}

async function ensureUser(
  manager: EntityManager,
  roles: RoleMap,
  schoolId: number,
  person: { name: string; mobile: string; language?: Language },
  roleCodes: RoleCode[],
): Promise<{ user: User; created: boolean }> {
  const existing = await manager.findOneBy(User, { mobile: person.mobile, deleted_at: IsNull() });
  if (existing && existing.school_id !== schoolId) {
    throw new Error(`${person.mobile} already belongs to school #${existing.school_id}; pick another number`);
  }
  const user =
    existing ??
    (await manager.save(
      manager.create(User, {
        school_id: schoolId,
        name: person.name,
        mobile: person.mobile,
        status: 'active',
        language: person.language ?? 'en',
      }),
    ));
  for (const code of roleCodes) {
    const role = roles.get(code);
    if (!role) throw new Error(`Role ${code} does not exist`);
    await manager
      .createQueryBuilder()
      .insert()
      .into(UserRole)
      .values({ user_id: user.id, role_id: role.id })
      .orIgnore()
      .execute();
  }
  return { user, created: !existing };
}

async function ensureYear(manager: EntityManager, schoolId: number): Promise<AcademicYear> {
  const current = await manager.findOneBy(AcademicYear, { school_id: schoolId, is_current: true });
  if (current) return current;
  return manager.save(
    manager.create(AcademicYear, {
      school_id: schoolId,
      name: '2026-27',
      start_date: '2026-06-01',
      end_date: '2027-04-30',
      is_current: true,
      status: 'active',
    }),
  );
}

async function ensureTerms(manager: EntityManager, schoolId: number, yearId: number): Promise<void> {
  if (await manager.exists(Term, { where: { school_id: schoolId, academic_year_id: yearId } })) return;
  await manager.save(
    [
      ['Term 1', '2026-06-01', '2026-09-30'],
      ['Term 2', '2026-10-01', '2026-12-31'],
      ['Term 3', '2027-01-01', '2027-04-30'],
    ].map(([name, start, end], index) =>
      manager.create(Term, {
        school_id: schoolId,
        academic_year_id: yearId,
        name,
        start_date: start,
        end_date: end,
        sort_order: index + 1,
      }),
    ),
  );
}

function gradeLevel(name: string): number {
  if (name === 'LKG') return -1;
  if (name === 'UKG') return 0;
  return Number(name);
}

async function ensureSections(
  manager: EntityManager,
  schoolId: number,
  yearId: number,
): Promise<{ classes: Map<string, SchoolClass>; sections: Map<string, Section> }> {
  const classes = new Map<string, SchoolClass>();
  const sections = new Map<string, Section>();
  const counts: Counts = { created: 0, kept: 0 };
  for (const [className, letters] of Object.entries(GREEN_VALLEY_SECTIONS)) {
    const schoolClass =
      (await manager.findOneBy(SchoolClass, { school_id: schoolId, name: className })) ??
      (await manager.save(
        manager.create(SchoolClass, { school_id: schoolId, name: className, grade_level: gradeLevel(className) }),
      ));
    classes.set(className, schoolClass);
    for (const letter of letters) {
      const existing = await manager.findOneBy(Section, {
        school_id: schoolId,
        class_id: schoolClass.id,
        academic_year_id: yearId,
        name: letter,
      });
      const section =
        existing ??
        (await manager.save(
          manager.create(Section, {
            school_id: schoolId,
            class_id: schoolClass.id,
            academic_year_id: yearId,
            name: letter,
            room: `Block ${gradeLevel(className) <= 5 ? 'A' : 'B'} · ${Math.max(1, gradeLevel(className) + 2)}0${letter === 'A' ? 1 : 2}`,
            capacity: 40,
          }),
        ));
      tally(counts, !existing);
      sections.set(sectionKey(className, letter), section);
    }
  }
  report('sections', counts);
  return { classes, sections };
}

async function ensureSubjects(manager: EntityManager, schoolId: number): Promise<Map<string, Subject>> {
  const subjects = new Map<string, Subject>();
  const counts: Counts = { created: 0, kept: 0 };
  for (const [code, name, type] of GREEN_VALLEY_SUBJECTS) {
    const existing = await manager.findOneBy(Subject, { school_id: schoolId, code, deleted_at: IsNull() });
    subjects.set(
      code,
      existing ?? (await manager.save(manager.create(Subject, { school_id: schoolId, code, name, type }))),
    );
    tally(counts, !existing);
  }
  report('subjects', counts);
  return subjects;
}

async function ensureClassSubjects(
  manager: EntityManager,
  schoolId: number,
  yearId: number,
  classes: Map<string, SchoolClass>,
  subjects: Map<string, Subject>,
): Promise<void> {
  const counts: Counts = { created: 0, kept: 0 };
  for (const className of ['1', '2', '3', '4', '5', ...MIDDLE_CLASSES]) {
    const plan = MIDDLE_CLASSES.includes(className) ? MIDDLE_PERIODS : PRIMARY_PERIODS;
    for (const [code, periods] of plan) {
      const row = {
        school_id: schoolId,
        class_id: classes.get(className)!.id,
        subject_id: subjects.get(code)!.id,
        academic_year_id: yearId,
      };
      const existing = await manager.exists(ClassSubject, { where: row });
      if (!existing) await manager.insert(ClassSubject, { ...row, periods_per_week: periods, is_optional: false });
      tally(counts, !existing);
    }
  }
  report('class subjects', counts);
}

async function ensureStaff(manager: EntityManager, roles: RoleMap, school: School): Promise<Map<string, number>> {
  const userIds = new Map<string, number>();
  const counts: Counts = { created: 0, kept: 0 };
  for (const [index, item] of GREEN_VALLEY_STAFF.entries()) {
    const { user } = await ensureUser(manager, roles, school.id, item, item.roles);
    userIds.set(item.mobile, user.id);
    const existing = await manager.exists(Staff, { where: { user_id: user.id, deleted_at: IsNull() } });
    tally(counts, !existing);
    if (existing) continue;
    const staff = await manager.save(
      manager.create(Staff, {
        school_id: school.id,
        user_id: user.id,
        employee_no: `${school.code}-EMP-${String(index + 1).padStart(4, '0')}`,
        staff_type: item.type,
        designation: item.designation,
        department: item.department,
        gender: item.gender,
        dob: `${1976 + (index % 16)}-${String((index % 12) + 1).padStart(2, '0')}-${String((index % 27) + 1).padStart(2, '0')}`,
        joining_date: item.joined,
        prior_experience_years: item.prior,
        max_periods_per_week: item.type === 'teaching' ? (item.designation === 'Principal' ? 8 : 30) : 0,
        address: `${index + 7}, ${STREETS[index % STREETS.length]}, Coimbatore`,
        emergency_contact_name: 'Family contact',
        emergency_contact_mobile: `98420${String(30000 + index * 43).slice(0, 5)}`,
        status: 'active',
      }),
    );
    await manager.insert(
      StaffQualification,
      item.degrees.map(([degree, specialization, completed]) => ({
        staff_id: staff.id,
        degree,
        specialization,
        institution: ['Bharathiar University', 'PSG College', 'Anna University', 'Madras University'][index % 4],
        year_completed: completed,
      })),
    );
  }
  report('staff', counts);
  return userIds;
}

async function ensureTeaching(
  manager: EntityManager,
  schoolId: number,
  yearId: number,
  sections: Map<string, Section>,
  subjects: Map<string, Subject>,
  userIds: Map<string, number>,
): Promise<void> {
  const periods = new Map(MIDDLE_PERIODS);
  const counts: Counts = { created: 0, kept: 0 };
  for (const key of MIDDLE_ASSIGNED_SECTIONS) {
    const section = sections.get(key)!;
    for (const [code, mobile] of Object.entries(MIDDLE_TEACHERS)) {
      const subjectId = subjects.get(code)!.id;
      const existing = await manager.exists(TeacherAssignment, {
        where: { section_id: section.id, subject_id: subjectId },
      });
      if (!existing) {
        await manager.insert(TeacherAssignment, {
          school_id: schoolId,
          academic_year_id: yearId,
          section_id: section.id,
          subject_id: subjectId,
          teacher_user_id: userIds.get(mobile)!,
          periods_per_week: periods.get(code)!,
        });
      }
      tally(counts, !existing);
    }
  }
  report('teacher subjects', counts);
  for (const [key, mobile] of Object.entries(CLASS_TEACHERS)) {
    const section = sections.get(key)!;
    if (section.class_teacher_user_id == null) {
      await manager.update(Section, section.id, { class_teacher_user_id: userIds.get(mobile)! });
    }
  }
}

async function ensureHolidays(manager: EntityManager, schoolId: number): Promise<void> {
  const counts: Counts = { created: 0, kept: 0 };
  for (const [date, endDate, name, type] of GREEN_VALLEY_HOLIDAYS) {
    const existing = await manager.exists(Holiday, { where: { school_id: schoolId, date, name } });
    if (!existing)
      await manager.save(manager.create(Holiday, { school_id: schoolId, date, end_date: endDate, name, type }));
    tally(counts, !existing);
  }
  report('holidays', counts);
}

async function ensureGuardian(
  manager: EntityManager,
  schoolId: number,
  userId: number,
  parent: GreenValleyParent,
): Promise<Guardian> {
  const existing = await manager.findOneBy(Guardian, {
    school_id: schoolId,
    mobile: parent.mobile,
    deleted_at: IsNull(),
  });
  if (existing) return existing;
  return manager.save(
    manager.create(Guardian, {
      school_id: schoolId,
      name: parent.name,
      mobile: parent.mobile,
      occupation: parent.occupation,
      qualification: parent.qualification,
      city: 'Coimbatore',
      user_id: userId,
    }),
  );
}

async function ensureFamilies(
  manager: EntityManager,
  roles: RoleMap,
  school: School,
  yearId: number,
  sections: Map<string, Section>,
): Promise<void> {
  const sequences = new SequencesService();
  const counts: Counts = { created: 0, kept: 0 };
  let position = 0;
  for (const family of GREEN_VALLEY_FAMILIES) {
    const guardians: { guardian: Guardian; relation: GreenValleyParent['relation'] }[] = [];
    for (const parent of family.parents) {
      const { user } = await ensureUser(manager, roles, school.id, parent, [ROLES.PARENT]);
      guardians.push({
        guardian: await ensureGuardian(manager, school.id, user.id, parent),
        relation: parent.relation,
      });
    }
    for (const kid of family.children) {
      position += 1;
      const existing = await manager.findOneBy(Student, {
        school_id: school.id,
        first_name: kid.first_name,
        last_name: kid.last_name,
        dob: kid.dob,
        deleted_at: IsNull(),
      });
      tally(counts, !existing);
      if (existing) continue;
      const admittedYear = kid.admitted.slice(0, 4);
      const number = await sequences.next(manager, school.id, `admission:${admittedYear}`);
      const student = await manager.save(
        manager.create(Student, {
          school_id: school.id,
          admission_no: SequencesService.format(school.code, admittedYear, number),
          first_name: kid.first_name,
          last_name: kid.last_name,
          dob: kid.dob,
          gender: kid.gender,
          house: kid.house,
          admission_date: kid.admitted,
          status: 'active',
          city: 'Coimbatore',
          address_line: `${position + 10}, ${STREETS[position % STREETS.length]}`,
          pincode: `6410${String(10 + (position % 40)).padStart(2, '0')}`,
        }),
      );
      const section = sections.get(sectionKey(kid.class, kid.section))!;
      await manager.insert(StudentEnrollment, {
        school_id: school.id,
        student_id: student.id,
        academic_year_id: yearId,
        class_id: section.class_id,
        section_id: section.id,
        status: 'studying',
      });
      for (const [index, { guardian, relation }] of guardians.entries()) {
        await manager.insert(StudentGuardian, {
          school_id: school.id,
          student_id: student.id,
          guardian_id: guardian.id,
          relation,
          is_primary: index === 0,
          can_pickup: true,
          receives_alerts: true,
        });
      }
    }
  }
  report('students', counts);
  await renumberRolls(
    manager,
    [...sections.values()].map((section) => section.id),
  );
}

async function renumberRolls(manager: EntityManager, sectionIds: number[]): Promise<void> {
  await manager.update(StudentEnrollment, { section_id: In(sectionIds) }, { roll_no: null });
  for (const sectionId of sectionIds) {
    const rows: { id: number }[] = await manager.query(
      `SELECT e.id FROM student_enrollments e JOIN students s ON s.id = e.student_id
       WHERE e.section_id = $1 ORDER BY s.first_name, s.last_name`,
      [sectionId],
    );
    for (const [index, row] of rows.entries()) {
      await manager.update(StudentEnrollment, Number(row.id), { roll_no: index + 1 });
    }
  }
}

export async function seedGreenValley(manager: EntityManager, roles: RoleMap): Promise<void> {
  const school = await ensureSchool(manager);
  await ensureUser(manager, roles, school.id, GREEN_VALLEY_ADMIN, [ROLES.ADMIN]);
  const year = await ensureYear(manager, school.id);
  await ensureTerms(manager, school.id, year.id);
  const { classes, sections } = await ensureSections(manager, school.id, year.id);
  const subjects = await ensureSubjects(manager, school.id);
  await ensureClassSubjects(manager, school.id, year.id, classes, subjects);
  const userIds = await ensureStaff(manager, roles, school);
  await ensureTeaching(manager, school.id, year.id, sections, subjects, userIds);
  await ensureHolidays(manager, school.id);
  await ensureFamilies(manager, roles, school, year.id, sections);
}
