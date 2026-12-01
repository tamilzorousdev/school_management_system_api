import { selfAlertThreshold } from '../transport/transport.logic';
import {
  CrewDates,
  crewChecks,
  CrewDocumentRef,
  dateProblems,
  dueChecks,
  dutyStatus,
  earliestExpiry,
  reminderText,
  renewalRefusal,
  renewedExpiryField,
} from './crew.logic';

const TODAY = '2026-11-16';

const validDates: CrewDates = {
  licence_expiry: '2029-08-14',
  badge_expiry: '2027-08-14',
  medical_fitness_expiry: '2027-03-31',
  police_verification_expiry: '2028-04-09',
};

const doc = (id: number, type: string, status: CrewDocumentRef['status'], day = 1): CrewDocumentRef => ({
  id,
  type,
  status,
  created_at: new Date(`2026-11-0${day}T10:00:00Z`),
});

const allVerified = [
  doc(1, 'driving_licence', 'verified'),
  doc(2, 'psv_badge', 'verified'),
  doc(3, 'medical_fitness', 'verified'),
  doc(4, 'police_verification', 'verified'),
];

describe('renewed expiry', () => {
  it('applies the expiry of a verified clearance copy to its profile field', () => {
    expect(renewedExpiryField({ type: 'driving_licence', status: 'verified', expiry_date: '2031-08-14' })).toBe(
      'licence_expiry',
    );
    expect(renewedExpiryField({ type: 'psv_badge', status: 'verified', expiry_date: '2030-01-01' })).toBe(
      'badge_expiry',
    );
  });

  it('ignores pending, rejected, undated and non-clearance copies', () => {
    expect(renewedExpiryField({ type: 'driving_licence', status: 'pending', expiry_date: '2031-08-14' })).toBeNull();
    expect(renewedExpiryField({ type: 'driving_licence', status: 'rejected', expiry_date: '2031-08-14' })).toBeNull();
    expect(renewedExpiryField({ type: 'driving_licence', status: 'verified', expiry_date: null })).toBeNull();
    expect(renewedExpiryField({ type: 'id_proof', status: 'verified', expiry_date: '2031-08-14' })).toBeNull();
  });
});

describe('driver renewal upload', () => {
  it('accepts a renewed copy that is valid after today', () => {
    expect(renewalRefusal('driver', 'driving_licence', '2031-08-14', TODAY, [])).toBeNull();
  });

  it('refuses documents the role does not need', () => {
    expect(renewalRefusal('attendant', 'driving_licence', '2031-08-14', TODAY, [])).toBe('DOCUMENT_TYPE_NOT_NEEDED');
    expect(renewalRefusal('driver', 'id_proof', '2031-08-14', TODAY, [])).toBe('DOCUMENT_TYPE_NOT_NEEDED');
  });

  it('refuses a copy that is not valid beyond today', () => {
    expect(renewalRefusal('driver', 'psv_badge', TODAY, TODAY, [])).toBe('EXPIRY_NOT_RENEWED');
    expect(renewalRefusal('driver', 'psv_badge', '2026-01-01', TODAY, [])).toBe('EXPIRY_NOT_RENEWED');
  });

  it('allows one waiting copy per document', () => {
    expect(renewalRefusal('driver', 'psv_badge', '2031-08-14', TODAY, ['psv_badge'])).toBe('RENEWAL_PENDING');
    expect(renewalRefusal('driver', 'driving_licence', '2031-08-14', TODAY, ['psv_badge'])).toBeNull();
  });
});

describe('crew checks', () => {
  it('asks drivers for four checks and attendants for two', () => {
    expect(crewChecks('driver', validDates, allVerified, TODAY).map((check) => check.kind)).toEqual([
      'licence',
      'badge',
      'medical',
      'police',
    ]);
    expect(crewChecks('attendant', validDates, allVerified, TODAY).map((check) => check.kind)).toEqual([
      'medical',
      'police',
    ]);
  });

  it('is clear when every document is verified and in date', () => {
    expect(crewChecks('driver', validDates, allVerified, TODAY).every((check) => check.clear)).toBe(true);
  });

  it('explains what is wrong with each check', () => {
    const checks = crewChecks(
      'driver',
      { ...validDates, badge_expiry: null, police_verification_expiry: '2026-11-01' },
      [
        doc(1, 'driving_licence', 'pending'),
        doc(3, 'medical_fitness', 'rejected'),
        doc(2, 'psv_badge', 'verified'),
        doc(4, 'police_verification', 'verified'),
      ],
      TODAY,
    );
    expect(checks.map((check) => check.problem)).toEqual([
      'Waiting for verification',
      'Add the expiry date',
      'Document rejected',
      'Expired',
    ]);
  });

  it('keeps the verified copy while a renewal waits, and shows the renewal', () => {
    const checks = crewChecks(
      'attendant',
      validDates,
      [
        doc(3, 'medical_fitness', 'verified', 1),
        { ...doc(9, 'medical_fitness', 'pending', 5), expiry_date: '2028-03-31' },
        doc(4, 'police_verification', 'verified'),
      ],
      TODAY,
    );
    expect(checks[0]).toMatchObject({ document_id: 3, document_status: 'verified', clear: true });
    expect(checks[0].renewal).toMatchObject({ document_id: 9, status: 'pending', expiry_date: '2028-03-31' });
    expect(checks[1].renewal).toBeNull();
  });

  it('gives the reason when the counted copy itself was rejected', () => {
    const [check] = crewChecks(
      'attendant',
      validDates,
      [{ ...doc(9, 'medical_fitness', 'rejected', 5), remarks: 'Photo is blurred' }],
      TODAY,
    );
    expect(check).toMatchObject({ document_status: 'rejected', document_remarks: 'Photo is blurred', renewal: null });
    const [ok] = crewChecks('attendant', validDates, [doc(3, 'medical_fitness', 'verified', 1)], TODAY);
    expect(ok.document_remarks).toBeNull();
  });

  it('shows a rejected renewal with its reason and keeps the verified copy', () => {
    const [check] = crewChecks(
      'attendant',
      validDates,
      [
        doc(3, 'medical_fitness', 'verified', 1),
        { ...doc(9, 'medical_fitness', 'rejected', 5), remarks: 'Blurred photo' },
        doc(4, 'police_verification', 'verified'),
      ],
      TODAY,
    );
    expect(check).toMatchObject({ document_id: 3, clear: true });
    expect(check.renewal).toMatchObject({ status: 'rejected', remarks: 'Blurred photo' });
  });

  it('uses the newest verified copy when several are verified', () => {
    const [check] = crewChecks(
      'attendant',
      validDates,
      [doc(3, 'medical_fitness', 'verified', 1), doc(7, 'medical_fitness', 'verified', 4)],
      TODAY,
    );
    expect(check).toMatchObject({ document_id: 7, renewal: null });
  });

  it('uses the newest copy when none is verified yet', () => {
    const [check] = crewChecks(
      'attendant',
      validDates,
      [doc(3, 'medical_fitness', 'rejected', 1), doc(9, 'medical_fitness', 'pending', 5)],
      TODAY,
    );
    expect(check).toMatchObject({ document_id: 9, document_status: 'pending', clear: false, renewal: null });
  });

  it('reports a missing document', () => {
    const checks = crewChecks('attendant', validDates, [], TODAY);
    expect(checks.map((check) => check.document_status)).toEqual(['missing', 'missing']);
  });
});

describe('duty status', () => {
  const clear = crewChecks('driver', validDates, allVerified, TODAY);
  const expired = crewChecks('driver', { ...validDates, licence_expiry: '2026-11-10' }, allVerified, TODAY);

  it('is pending until approved', () => {
    expect(dutyStatus(null, clear)).toBe('pending');
  });

  it('is approved while every check stays clear', () => {
    expect(dutyStatus(new Date(), clear)).toBe('approved');
  });

  it('blocks an approved driver when a date passes', () => {
    expect(dutyStatus(new Date(), expired)).toBe('blocked');
  });
});

describe('expiry helpers', () => {
  it('finds the earliest date', () => {
    expect(earliestExpiry(crewChecks('driver', validDates, allVerified, TODAY))).toBe('2027-03-31');
  });

  it('lists only expired and due-soon checks for a reminder', () => {
    const checks = crewChecks(
      'driver',
      { ...validDates, medical_fitness_expiry: '2026-11-23', police_verification_expiry: '2026-11-10' },
      allVerified,
      TODAY,
    );
    const due = dueChecks(checks);
    expect(due.map((check) => check.kind)).toEqual(['medical', 'police']);
    expect(reminderText(due)).toBe('Medical fitness ends on 23-11-2026, Police verification expired on 10-11-2026');
  });

  it('sends the driver reminders only at 7, 1 and 0 days', () => {
    expect(selfAlertThreshold(20)).toBeNull();
    expect(selfAlertThreshold(7)).toBe(7);
    expect(selfAlertThreshold(3)).toBe(7);
    expect(selfAlertThreshold(1)).toBe(1);
    expect(selfAlertThreshold(-2)).toBe(0);
  });
});

describe('date rules', () => {
  const base = { ...validDates, licence_issued_on: null, police_verified_on: null };

  it('accepts sensible dates', () => {
    expect(dateProblems({ ...base, licence_issued_on: '2015-08-15', police_verified_on: '2026-04-10' }, TODAY)).toEqual(
      [],
    );
  });

  it('refuses future issue dates and expiry before issue', () => {
    expect(
      dateProblems({ ...base, licence_issued_on: '2030-01-01', police_verified_on: '2028-05-01' }, TODAY).map(
        (problem) => problem.field,
      ),
    ).toEqual(['licence_issued_on', 'licence_expiry', 'police_verified_on', 'police_verification_expiry']);
  });
});
