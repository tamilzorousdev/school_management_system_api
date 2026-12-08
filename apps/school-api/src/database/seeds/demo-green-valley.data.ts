import { ROLES, RoleCode } from '../../modules/access/access.catalog';
import { School } from '../../modules/schools/entities/school.entity';
import { HolidayType } from '../../modules/setup/entities/holiday.entity';
import { SubjectType } from '../../modules/setup/entities/subject.entity';
import { StaffType } from '../../modules/staff/entities/staff.entity';
import { Relation } from '../../modules/students/entities/student-guardian.entity';
import { Gender } from '../../modules/students/entities/student.entity';
import { Language } from '../../modules/users/entities/user.entity';

export const GREEN_VALLEY_CODE = 'GVMS';

export const GREEN_VALLEY_SCHOOL: Partial<School> = {
  code: GREEN_VALLEY_CODE,
  name: 'Green Valley Matric School',
  board: 'STATE',
  address: '45, Avinashi Road, Peelamedu',
  city: 'Coimbatore',
  state: 'Tamil Nadu',
  pincode: '641004',
  phone: '04222571234',
  emergency_phone: '04222571235',
  email: 'office@greenvalley.edu.in',
  timezone: 'Asia/Kolkata',
  latitude: 11.0255,
  longitude: 77.002,
  geofence_radius_m: 200,
};

export const GREEN_VALLEY_ADMIN = { name: 'Meena Raghavan', mobile: '9000000501' };

export interface GreenValleyStaff {
  mobile: string;
  name: string;
  roles: RoleCode[];
  type: StaffType;
  designation: string;
  department: string;
  gender: 'male' | 'female';
  joined: string;
  prior: number;
  degrees: [string, string | null, number][];
  language?: Language;
}

export const GREEN_VALLEY_STAFF: GreenValleyStaff[] = [
  {
    mobile: '9000000801',
    name: 'Jayanthi Ramasamy',
    roles: [ROLES.PRINCIPAL],
    type: 'teaching',
    designation: 'Principal',
    department: 'Administration',
    gender: 'female',
    joined: '2010-06-02',
    prior: 9,
    degrees: [
      ['M.Sc.', 'Physics', 1996],
      ['M.Ed.', null, 1999],
    ],
  },
  {
    mobile: '9000000802',
    name: 'Manikandan Subbiah',
    roles: [ROLES.AO],
    type: 'non_teaching',
    designation: 'Administrative Officer',
    department: 'Administration',
    gender: 'male',
    joined: '2014-06-02',
    prior: 4,
    degrees: [['M.B.A.', 'Administration', 2009]],
  },
  {
    mobile: '9000000803',
    name: 'Sangeetha Velmurugan',
    roles: [ROLES.ACCOUNTANT],
    type: 'non_teaching',
    designation: 'Accountant',
    department: 'Accounts',
    gender: 'female',
    joined: '2017-06-05',
    prior: 3,
    degrees: [['M.Com.', null, 2013]],
  },
  {
    mobile: '9000000804',
    name: 'Vasanthi Krishnan',
    roles: [ROLES.TEACHER, ROLES.HOD],
    type: 'teaching',
    designation: 'PG Assistant',
    department: 'Mathematics',
    gender: 'female',
    joined: '2012-06-04',
    prior: 6,
    degrees: [
      ['M.Sc.', 'Mathematics', 2004],
      ['B.Ed.', null, 2005],
    ],
  },
  {
    mobile: '9000000805',
    name: 'Prakash Natarajan',
    roles: [ROLES.TEACHER],
    type: 'teaching',
    designation: 'BT Assistant',
    department: 'Science',
    gender: 'male',
    joined: '2016-06-01',
    prior: 2,
    degrees: [
      ['B.Sc.', 'Chemistry', 2011],
      ['B.Ed.', null, 2012],
    ],
  },
  {
    mobile: '9000000806',
    name: 'Malathi Shanmugam',
    roles: [ROLES.TEACHER],
    type: 'teaching',
    designation: 'BT Assistant',
    department: 'Tamil',
    gender: 'female',
    joined: '2015-06-01',
    prior: 5,
    degrees: [
      ['M.A.', 'Tamil', 2008],
      ['B.Ed.', null, 2009],
    ],
    language: 'ta',
  },
  {
    mobile: '9000000807',
    name: 'Joseph Arulraj',
    roles: [ROLES.TEACHER],
    type: 'teaching',
    designation: 'BT Assistant',
    department: 'English',
    gender: 'male',
    joined: '2018-06-04',
    prior: 3,
    degrees: [
      ['M.A.', 'English', 2014],
      ['B.Ed.', null, 2015],
    ],
  },
  {
    mobile: '9000000808',
    name: 'Kalpana Devi',
    roles: [ROLES.TEACHER],
    type: 'teaching',
    designation: 'Secondary Grade Teacher',
    department: 'Primary',
    gender: 'female',
    joined: '2019-06-03',
    prior: 1,
    degrees: [
      ['B.A.', 'English', 2016],
      ['D.T.Ed.', null, 2018],
    ],
  },
  {
    mobile: '9000000809',
    name: 'Palanisamy Gounder',
    roles: [ROLES.TRANSPORT_INCHARGE],
    type: 'non_teaching',
    designation: 'Transport In-charge',
    department: 'Transport',
    gender: 'male',
    joined: '2013-06-03',
    prior: 10,
    degrees: [['Diploma', 'Automobile Engineering', 2001]],
    language: 'ta',
  },
  {
    mobile: '9000000810',
    name: 'Murugesan Kandasamy',
    roles: [ROLES.DRIVER],
    type: 'non_teaching',
    designation: 'Driver',
    department: 'Transport',
    gender: 'male',
    joined: '2016-06-01',
    prior: 8,
    degrees: [['SSLC', null, 1998]],
    language: 'ta',
  },
  {
    mobile: '9000000811',
    name: 'Selvi Raju',
    roles: [ROLES.ATTENDANT],
    type: 'non_teaching',
    designation: 'Bus Attendant',
    department: 'Transport',
    gender: 'female',
    joined: '2018-06-04',
    prior: 2,
    degrees: [['SSLC', null, 2004]],
    language: 'ta',
  },
  {
    mobile: '9000000812',
    name: 'Saravanan Mani',
    roles: [ROLES.GATE_INCHARGE],
    type: 'non_teaching',
    designation: 'Gate In-charge',
    department: 'Security',
    gender: 'male',
    joined: '2020-06-01',
    prior: 6,
    degrees: [['HSC', null, 2006]],
    language: 'ta',
  },
];

export const GREEN_VALLEY_SECTIONS: Record<string, string[]> = {
  LKG: ['A'],
  UKG: ['A'],
  '1': ['A'],
  '2': ['A'],
  '3': ['A'],
  '4': ['A'],
  '5': ['A'],
  '6': ['A', 'B'],
  '7': ['A', 'B'],
  '8': ['A', 'B'],
};

export const GREEN_VALLEY_SUBJECTS: [string, string, SubjectType][] = [
  ['ENG', 'English', 'language'],
  ['TAM', 'Tamil', 'language'],
  ['MATH', 'Mathematics', 'theory'],
  ['SCI', 'Science', 'theory'],
  ['SOC', 'Social Science', 'theory'],
  ['EVS', 'Environmental Studies', 'theory'],
  ['CS', 'Computer Science', 'practical'],
  ['PE', 'Physical Education', 'activity'],
];

export const PRIMARY_PERIODS: [string, number][] = [
  ['ENG', 7],
  ['TAM', 7],
  ['MATH', 7],
  ['EVS', 6],
  ['CS', 1],
  ['PE', 2],
];

export const MIDDLE_PERIODS: [string, number][] = [
  ['ENG', 6],
  ['TAM', 5],
  ['MATH', 6],
  ['SCI', 6],
  ['SOC', 5],
  ['CS', 1],
  ['PE', 1],
];

export const MIDDLE_TEACHERS: Record<string, string> = {
  MATH: '9000000804',
  SCI: '9000000805',
  TAM: '9000000806',
  ENG: '9000000807',
};

export const MIDDLE_ASSIGNED_SECTIONS = ['6-A', '6-B', '7-A', '7-B'];

export const CLASS_TEACHERS: Record<string, string> = {
  '1-A': '9000000808',
  '6-A': '9000000804',
  '6-B': '9000000805',
  '7-A': '9000000806',
  '7-B': '9000000807',
};

export const GREEN_VALLEY_HOLIDAYS: [string, string | null, string, HolidayType][] = [
  ['2026-08-15', null, 'Independence Day', 'holiday'],
  ['2026-10-02', null, 'Gandhi Jayanti', 'holiday'],
  ['2026-11-08', null, 'Deepavali', 'holiday'],
  ['2026-12-24', '2027-01-01', 'Christmas holidays', 'holiday'],
  ['2027-01-14', '2027-01-16', 'Pongal', 'holiday'],
  ['2027-01-26', null, 'Republic Day', 'holiday'],
  ['2027-02-13', null, 'Annual Day', 'event'],
];

export interface GreenValleyParent {
  name: string;
  mobile: string;
  relation: Relation;
  occupation: string;
  qualification: string;
  language?: Language;
}

export interface GreenValleyChild {
  first_name: string;
  last_name: string;
  gender: Gender;
  dob: string;
  admitted: string;
  class: string;
  section: string;
  house: string;
}

export interface GreenValleyFamily {
  parents: GreenValleyParent[];
  children: GreenValleyChild[];
}

const parent = (
  name: string,
  mobile: string,
  relation: Relation,
  occupation: string,
  qualification: string,
  language?: Language,
): GreenValleyParent => ({ name, mobile, relation, occupation, qualification, language });

const child = (
  first_name: string,
  last_name: string,
  gender: Gender,
  dob: string,
  admitted: string,
  [className, section]: [string, string],
  house: string,
): GreenValleyChild => ({ first_name, last_name, gender, dob, admitted, class: className, section, house });

export const GREEN_VALLEY_FAMILIES: GreenValleyFamily[] = [
  {
    parents: [
      parent('Meena Raghavan', '9000000501', 'mother', 'Business owner', 'M.B.A.'),
      parent('Raghavan Sundar', '9000000831', 'father', 'Civil engineer', 'B.E.'),
    ],
    children: [
      child('Harini', 'Raghavan', 'female', '2016-02-11', '2021-06-02', ['5', 'A'], 'Kurinji'),
      child('Hari', 'Raghavan', 'male', '2019-07-23', '2023-06-05', ['2', 'A'], 'Kurinji'),
    ],
  },
  {
    parents: [
      parent('Kumaravel Ponnusamy', '9000000832', 'father', 'Textile mill supervisor', 'Diploma'),
      parent('Lalitha Kumaravel', '9000000833', 'mother', 'Homemaker', 'HSC', 'ta'),
    ],
    children: [child('Dhanush', 'Kumaravel', 'male', '2015-05-18', '2020-06-03', ['6', 'A'], 'Mullai')],
  },
  {
    parents: [parent('Arumugam Velu', '9000000834', 'father', 'Farmer', 'SSLC', 'ta')],
    children: [child('Kaviya', 'Arumugam', 'female', '2015-09-02', '2020-06-03', ['6', 'A'], 'Marutham')],
  },
  {
    parents: [parent('Revathi Selvaraj', '9000000835', 'mother', 'Nurse', 'B.Sc. Nursing', 'ta')],
    children: [child('Sakthi', 'Selvaraj', 'male', '2015-01-27', '2020-06-03', ['6', 'B'], 'Neithal')],
  },
  {
    parents: [parent('Balamurugan Karuppusamy', '9000000836', 'father', 'Shop owner', 'B.Com.')],
    children: [child('Yazhini', 'Balamurugan', 'female', '2015-11-14', '2026-06-01', ['6', 'B'], 'Kurinji')],
  },
  {
    parents: [parent('Ganesh Moorthy', '9000000837', 'father', 'Software engineer', 'B.E.')],
    children: [
      child('Rohith', 'Ganesh', 'male', '2014-03-09', '2019-06-04', ['7', 'A'], 'Mullai'),
      child('Swetha', 'Ganesh', 'female', '2018-08-30', '2023-06-05', ['3', 'A'], 'Mullai'),
    ],
  },
  {
    parents: [parent('Priya Dharshini', '9000000838', 'mother', 'Bank officer', 'M.Com.')],
    children: [child('Akash', 'Raj', 'male', '2014-06-21', '2019-06-04', ['7', 'A'], 'Marutham')],
  },
  {
    parents: [parent('Saravanakumar Rangasamy', '9000000839', 'father', 'Auto driver', 'SSLC', 'ta')],
    children: [child('Nivetha', 'Saravanakumar', 'female', '2014-12-05', '2019-06-04', ['7', 'B'], 'Neithal')],
  },
  {
    parents: [parent('Mohammed Ismail', '9000000840', 'father', 'Doctor', 'MBBS')],
    children: [child('Aysha', 'Ismail', 'female', '2013-04-16', '2018-06-04', ['8', 'A'], 'Kurinji')],
  },
  {
    parents: [parent('Venkatesh Iyer', '9000000841', 'father', 'Chartered accountant', 'C.A.')],
    children: [child('Aditya', 'Venkatesh', 'male', '2013-10-28', '2018-06-04', ['8', 'B'], 'Mullai')],
  },
  {
    parents: [parent('Anbu Selvan', '9000000842', 'father', 'Electrician', 'ITI', 'ta')],
    children: [child('Mugilan', 'Anbu', 'male', '2020-01-19', '2026-06-01', ['1', 'A'], 'Marutham')],
  },
  {
    parents: [parent('Gayathri Murali', '9000000843', 'mother', 'Teacher', 'M.A., B.Ed.')],
    children: [child('Tharani', 'Murali', 'female', '2021-05-07', '2025-06-02', ['UKG', 'A'], 'Neithal')],
  },
  {
    parents: [parent('Rajendran Periyasamy', '9000000844', 'father', 'Police constable', 'HSC', 'ta')],
    children: [child('Vishal', 'Rajendran', 'male', '2017-03-25', '2022-06-06', ['4', 'A'], 'Kurinji')],
  },
];
