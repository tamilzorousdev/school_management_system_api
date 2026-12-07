import { tcPdf } from './tc.pdf';
import { nocPdf } from './noc.pdf';

function pageCount(buffer: Buffer): number {
  return (buffer.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;
}

function expectBundledUnicodeFont(buffer: Buffer): void {
  const text = buffer.toString('latin1');
  expect(text).toContain('Identity-H');
  expect(text).toMatch(/\/BaseFont \/[A-Z]{6}\+HindMadurai-Regular/);
  expect(text).toMatch(/\/BaseFont \/[A-Z]{6}\+HindMadurai-Bold/);
  expect(text).not.toContain('Helvetica');
}

describe('TC and NOC PDFs', () => {
  jest.setTimeout(30000);

  it('keeps TC with max-length fields on one A4 page', async () => {
    const pdf = await tcPdf({
      school_name: 'Tamilzorous Model School',
      school_address: '12, Avinashi Road, Coimbatore, Tamil Nadu 641018',
      school_phone: '0422 2345678',
      school_email: 'office@tzschool.in',
      school_board: 'CBSE',
      school_logo: null,
      tc_no: 'TZMS-TC-2026-0001',
      issued_on: '2026-11-02',
      student_name: 'Kavin Narayanan',
      admission_no: 'TZMS-2021-0001',
      emis_number: '33020100101',
      gender: 'male',
      dob: '2014-06-12',
      identification_marks: 'M'.repeat(255),
      guardian_name: 'Lakshmi Narayanan',
      admission_date: '2021-06-01',
      class_name: '10',
      section_name: 'A',
      academic_year: '2026-27',
      promotion_eligible: true,
      leaving_date: '2026-11-02',
      reason: 'R'.repeat(255),
      conduct: 'Very Good',
      remarks: 'N'.repeat(255),
    });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pageCount(pdf)).toBe(1);
  });

  it('embeds Unicode font CMap for Tamil and handles emoji without crashing', async () => {
    const tc = await tcPdf({
      school_name: 'Tamilzorous Model School',
      school_address: 'Coimbatore',
      school_phone: null,
      school_email: null,
      school_board: 'CBSE',
      school_logo: null,
      tc_no: 'TZMS-TC-2026-0002',
      issued_on: '2026-11-02',
      student_name: 'கவின் நாராயணன்',
      admission_no: 'TZMS-2021-0002',
      gender: 'male',
      dob: '2014-06-12',
      identification_marks: null,
      guardian_name: 'லட்சுமி',
      admission_date: '2021-06-01',
      class_name: '6',
      section_name: 'A',
      academic_year: '2026-27',
      promotion_eligible: true,
      leaving_date: '2026-11-02',
      reason: 'குடும்ப இடமாற்றம் 🎓',
      conduct: 'நல்ல நடத்தை',
      remarks: 'வாழ்த்துக்கள் 😊',
    });
    expect(pageCount(tc)).toBe(1);
    expectBundledUnicodeFont(tc);

    const noc = await nocPdf({
      school_name: 'Tamilzorous Model School',
      school_address: 'Coimbatore',
      school_logo: null,
      student_name: 'கவின் நாராயணன்',
      admission_no: 'TZMS-2021-0002',
      emis_number: null,
      class_name: '6 - A',
      leaving_date: '2026-11-02',
      reason: 'குடும்ப இடமாற்றம் 🎓',
      requested_on: '2026-10-30',
      cleared: true,
      lines: [
        {
          department: 'Accounts',
          status: 'Cleared',
          cleared_by: 'Admin',
          cleared_on: '2026-11-01',
          remarks: 'நிலுவை இல்லை 😊',
        },
      ],
    });
    expect(pageCount(noc)).toBe(1);
    expectBundledUnicodeFont(noc);
  });
});
