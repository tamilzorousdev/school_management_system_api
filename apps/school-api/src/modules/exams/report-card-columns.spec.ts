import { ReportCardDto } from './dto/report-card.dto';
import { examCellFontSize, examColumnWidth, reportCardsPdf } from './report-card.pdf';

const TABLE_WIDTH = 515;
const SUBJECT_NAMES = ['English', 'Tamil', 'Mathematics', 'Science', 'Social Science', 'Hindi', 'Computer Science'];

function yearCard(exams: number): ReportCardDto {
  const columns = Array.from({ length: exams }, (_, i) => ({
    exam_id: i + 1,
    name: `Unit test ${i + 1} with a long name`,
    start_date: '2026-09-01',
    end_date: '2026-09-10',
    common_max: 100,
    total: 600,
    max_total: 700,
    percent: 85.7,
    grade: 'A2',
    result: 'pass',
    section_rank: 1,
    section_size: 20,
    class_rank: 1,
    class_size: 40,
  }));
  const subjects = SUBJECT_NAMES.map((name, s) => ({
    subject_id: s + 1,
    name,
    code: name.slice(0, 3).toUpperCase(),
    cells: columns.map((col) => ({
      exam_id: col.exam_id,
      marks: 100,
      max_marks: 100,
      pass_marks: 35,
      is_absent: false,
      passed: true,
    })),
    total: 100 * exams,
    max_total: 100 * exams,
    percent: 100,
    grade: 'A1',
    passed: true,
  }));
  return {
    school: {
      name: 'Tamilzorous Model School',
      address: 'Chennai',
      phone: '04426201234',
      email: null,
      board: 'CBSE',
      logo_url: null,
      principal_name: null,
    },
    student: {
      id: 1,
      full_name: 'Kavin Narayanan',
      admission_no: 'TZMS-1',
      class_name: '6',
      section_name: 'A',
      roll_no: 1,
      dob: null,
      parent_name: null,
      class_teacher: null,
      photo_url: null,
    },
    scope: {
      kind: 'year',
      title: 'Annual report card',
      academic_year: { id: 1, name: '2026-27' },
      term: null,
      exam: null,
      from: '2026-06-01',
      to: '2027-03-31',
    },
    terms: [],
    columns,
    subjects,
    overall: { total: 700 * exams, max_total: 700 * exams, percent: 100, grade: 'A1', result: 'pass' },
    attendance: { working_days: 100, present_days: 95, percent: 95 },
    remarks: null,
    teacher_remark: null,
    auto_remark: null,
    remark_by: null,
    remark_updated_at: null,
    grade_scale: [],
    options: { academic_years: [], terms: [], exams: [] },
    pdf_path: '/pdf',
    generated_at: new Date('2026-12-01T00:00:00Z'),
  } as unknown as ReportCardDto;
}

describe('report card with many exams in the year', () => {
  jest.setTimeout(30000);

  it.each([2, 4, 7, 8, 13, 20])('keeps the subject column wide enough with %i exams', (exams) => {
    const examWidth = examColumnWidth(TABLE_WIDTH, exams);
    const subjectWidth = TABLE_WIDTH - (examWidth * exams + 20 + 52 + 58 + 42 + 66);
    expect(examWidth).toBeGreaterThan(0);
    expect(examWidth).toBeLessThanOrEqual(62);
    expect(subjectWidth).toBeGreaterThanOrEqual(110);
  });

  it('uses a smaller font only when exam columns are narrow', () => {
    expect(examCellFontSize(examColumnWidth(TABLE_WIDTH, 3))).toBe(8);
    expect(examCellFontSize(examColumnWidth(TABLE_WIDTH, 13))).toBe(6);
  });

  it.each([8, 13])('renders a whole-year card with %i exams instead of hanging', async (exams) => {
    const pdf = await reportCardsPdf([{ card: yearCard(exams), logo: null, photo: null, generated_on: '2026-12-01' }]);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
