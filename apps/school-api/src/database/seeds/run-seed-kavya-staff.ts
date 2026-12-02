import { IsNull } from 'typeorm';
import { User } from '../../modules/users/entities/user.entity';
import { School } from '../../modules/schools/entities/school.entity';
import { FieldCipher, lastDigits } from '../../modules/security/field-cipher';
import { Staff } from '../../modules/staff/entities/staff.entity';
import { StaffQualification } from '../../modules/staff/entities/staff-qualification.entity';
import { DEMO_SCHOOL } from './demo.data';
import { runSeed } from './seed-helpers';

if (process.env.NODE_ENV === 'production') {
  console.error('Demo data is for local and test databases only. It is refused when NODE_ENV=production.');
  process.exit(1);
}

const MOBILE = '9000000029';

runSeed('Kavya Raghunathan Staff Record', async (manager) => {
  const school = await manager.findOneBy(School, { code: DEMO_SCHOOL.code, deleted_at: IsNull() });
  if (!school) {
    console.error('Demo school not found');
    return;
  }

  const user = await manager.findOneBy(User, { mobile: MOBILE, deleted_at: IsNull() });
  if (!user) {
    console.error(`User ${MOBILE} not found; run npm run seed:demo first`);
    return;
  }

  if (await manager.exists(Staff, { where: { user_id: user.id } })) {
    console.log(`Staff     ${school.code}  ${MOBILE}  Kavya Raghunathan: kept`);
    return;
  }

  const key = process.env.DATA_ENCRYPTION_KEY;
  if (!key) throw new Error('DATA_ENCRYPTION_KEY is missing in .env');
  const cipher = new FieldCipher(key);

  const employeeCount = await manager.count(Staff, { where: { school_id: school.id } });

  const staff = await manager.save(
    manager.create(Staff, {
      school_id: school.id,
      user_id: user.id,
      employee_no: `${school.code}-EMP-${String(employeeCount + 1).padStart(4, '0')}`,
      staff_type: 'non_teaching',
      designation: 'Academic Coordinator',
      department: 'Administration',
      gender: 'female',
      dob: '1982-03-14',
      joining_date: '2015-06-01',
      prior_experience_years: 5,
      max_periods_per_week: 0,
      address: '14, Gandhi Street, Chennai',
      emergency_contact_name: 'Family contact',
      emergency_contact_mobile: '9840010370',
      status: 'active',
      bank_account_holder: user.name,
      bank_name: 'Indian Bank',
      bank_ifsc: 'IDIB000A045',
      bank_account_enc: cipher.encrypt('6012345729'),
      bank_account_last4: lastDigits('6012345729'),
    }),
  );

  await manager.insert(StaffQualification, [
    { staff_id: staff.id, degree: 'M.Sc.', specialization: 'Chemistry', year_completed: 2009 },
    { staff_id: staff.id, degree: 'M.Ed.', specialization: null, year_completed: 2011 },
  ]);

  console.log(`Staff     ${school.code}  ${MOBILE}  Kavya Raghunathan: created`);
});
