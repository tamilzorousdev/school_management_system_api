import { BRAND, createPdf, displayDate, pdfFonts, renderPdf } from './pdf-kit';

export interface TcData {
  school_name: string;
  school_address: string | null;
  school_phone: string | null;
  school_email: string | null;
  school_board: string | null;
  school_logo: Buffer | null;
  tc_no: string;
  issued_on: string;
  student_name: string;
  admission_no: string;
  emis_number?: string | null;
  gender: string;
  dob: string;
  identification_marks: string | null;
  guardian_name: string | null;
  admission_date: string;
  class_name: string | null;
  section_name: string | null;
  academic_year: string | null;
  promotion_eligible: boolean;
  leaving_date: string;
  reason: string;
  conduct: string;
  remarks: string | null;
}

export async function tcPdf(tc: TcData): Promise<Buffer> {
  const doc = createPdf({
    size: 'A4',
    margins: { top: 44, bottom: 16, left: 50, right: 50 },
    info: { Title: `Transfer certificate ${tc.tc_no}` },
  });
  const fonts = pdfFonts(doc);
  const left = 50;
  const width = 495.28;

  doc.rect(0, 0, 595.28, 8).fill(BRAND.green);
  if (tc.school_logo) doc.image(tc.school_logo, left, 30, { fit: [50, 50] });
  const headerX = tc.school_logo ? left + 62 : left;
  doc
    .fillColor(BRAND.dark)
    .font(fonts.bold)
    .fontSize(17)
    .text(tc.school_name, headerX, 32, { width: width - (headerX - left) });
  const contact = [tc.school_address, tc.school_phone ? `Phone ${tc.school_phone}` : null, tc.school_email]
    .filter(Boolean)
    .join('  ·  ');
  doc
    .font(fonts.regular)
    .fontSize(9)
    .fillColor(BRAND.muted)
    .text(contact, headerX, doc.y + 2, {
      width: width - (headerX - left),
    });
  if (tc.school_board) doc.text(`Affiliated board: ${tc.school_board}`, headerX, doc.y + 1);

  const ruleY = Math.max(doc.y + 10, 96);
  doc
    .moveTo(left, ruleY)
    .lineTo(left + width, ruleY)
    .lineWidth(1)
    .strokeColor(BRAND.line)
    .stroke();
  doc
    .font(fonts.bold)
    .fontSize(14)
    .fillColor(BRAND.deep)
    .text('TRANSFER CERTIFICATE', left, ruleY + 12, { width, align: 'center', characterSpacing: 2 });

  const metaY = doc.y + 8;
  doc.font(fonts.regular).fontSize(9.5).fillColor(BRAND.dark);
  doc.text(`TC No: `, left, metaY, { continued: true }).font(fonts.bold).text(tc.tc_no);
  const issued = displayDate(tc.issued_on);
  const issuedWidth = doc.font(fonts.bold).widthOfString(issued);
  doc.text(issued, left + width - issuedWidth, metaY, { lineBreak: false });
  const label = 'Date of issue: ';
  doc
    .font(fonts.regular)
    .text(label, left + width - issuedWidth - doc.widthOfString(label), metaY, { lineBreak: false });

  const rows: [string, string][] = [
    ['Name of the pupil', tc.student_name],
    ['Admission number', tc.admission_no],
    ['EMIS number', tc.emis_number ?? '—'],
    ['Gender', tc.gender.charAt(0).toUpperCase() + tc.gender.slice(1)],
    ['Date of birth', displayDate(tc.dob)],
    ['Personal marks of identification', tc.identification_marks ?? '—'],
    ['Parent or guardian', tc.guardian_name ?? '—'],
    ['Date of admission', displayDate(tc.admission_date)],
    ['Class last studied', [tc.class_name, tc.section_name].filter(Boolean).join(' - ') || '—'],
    ['Academic year', tc.academic_year ?? '—'],
    ['Qualified for promotion', tc.promotion_eligible ? 'Yes' : 'No'],
    ['Date of leaving', displayDate(tc.leaving_date)],
    ['Reason for leaving', tc.reason],
    ['General conduct', tc.conduct],
    ['Remarks', tc.remarks ?? '—'],
  ];

  const tableStartY = metaY + 26;
  const maxTableEnd = 720;
  let valueFontSize = 10;
  let labelFontSize = 9.5;
  let minRowHeight = 25;
  let rowPad = 12;
  let rowHeights: number[] = [];

  for (const scale of [
    { v: 10, l: 9.5, min: 25, pad: 12 },
    { v: 9, l: 9, min: 22, pad: 9 },
    { v: 8, l: 8, min: 19, pad: 6 },
    { v: 7.2, l: 7.2, min: 17, pad: 4 },
  ]) {
    valueFontSize = scale.v;
    labelFontSize = scale.l;
    minRowHeight = scale.min;
    rowPad = scale.pad;
    rowHeights = rows.map(([, value]) =>
      Math.max(
        minRowHeight,
        doc.font(fonts.bold).fontSize(valueFontSize).heightOfString(value, { width: 270 }) + rowPad,
      ),
    );
    const totalHeight = rowHeights.reduce((sum, h) => sum + h, 0);
    if (tableStartY + totalHeight <= maxTableEnd) break;
  }

  let y = tableStartY;
  rows.forEach(([rowLabel, value], index) => {
    const height = rowHeights[index]!;
    const textTop = Math.max(4, Math.floor(rowPad / 2));
    if (index % 2 === 0) doc.rect(left, y, width, height).fill('#f5f7f6');
    doc
      .font(fonts.regular)
      .fontSize(labelFontSize)
      .fillColor(BRAND.muted)
      .text(`${index + 1}.`, left + 10, y + textTop, { width: 20 })
      .text(rowLabel, left + 32, y + textTop, { width: 180 });
    doc
      .font(fonts.bold)
      .fontSize(valueFontSize)
      .fillColor(BRAND.dark)
      .text(value, left + 215, y + textTop - 0.5, { width: 270 });
    y += height;
  });
  doc
    .rect(left, tableStartY, width, y - tableStartY)
    .lineWidth(0.6)
    .strokeColor(BRAND.line)
    .stroke();

  doc
    .font(fonts.regular)
    .fontSize(9)
    .fillColor(BRAND.muted)
    .text('Certified that the above information is in accordance with the school admission register.', left, y + 14, {
      width,
    });

  const signY = Math.min(Math.max(y + 68, 735), 785);
  const signatures = ['Prepared by', 'Class teacher', 'Principal'];
  const slot = width / signatures.length;
  signatures.forEach((sigLabel, index) => {
    const x = left + index * slot;
    doc
      .moveTo(x + 15, signY)
      .lineTo(x + slot - 15, signY)
      .lineWidth(0.6)
      .strokeColor(BRAND.muted)
      .stroke();
    doc
      .font(fonts.regular)
      .fontSize(9)
      .fillColor(BRAND.muted)
      .text(sigLabel, x, signY + 6, { width: slot, align: 'center', lineBreak: false });
  });
  doc.rect(0, 833.89, 595.28, 8).fill(BRAND.green);
  return renderPdf(doc);
}
