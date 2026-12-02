import { ROLES } from '../../modules/access/access.catalog';
import { School } from '../../modules/schools/entities/school.entity';
import { SeedUser } from './seed-helpers';

export const DEMO_PLATFORM_USERS: SeedUser[] = [
  { name: 'Tamilzorous Super Admin', mobile: '9999999999', roles: [ROLES.SUPER_ADMIN] },
];

export const DEMO_SCHOOL: Partial<School> = {
  code: 'TZMS',
  name: 'Tamilzorous Model School',
  board: 'CBSE',
  address: '12, 2nd Avenue, Anna Nagar',
  city: 'Chennai',
  state: 'Tamil Nadu',
  pincode: '600040',
  phone: '04426201234',
  emergency_phone: '04426201235',
  email: 'office@tzms.edu.in',
  timezone: 'Asia/Kolkata',
  latitude: 13.0878,
  longitude: 80.2101,
  geofence_radius_m: 200,
};

export const DEMO_SCHOOL_USERS: SeedUser[] = [
  { name: 'School Admin', mobile: '9876543210', roles: [ROLES.ADMIN] },
  { name: 'Meenakshi Sundaram', mobile: '9000000001', roles: [ROLES.PRINCIPAL] },
  { name: 'Karthik Raman', mobile: '9000000002', roles: [ROLES.AO] },
  { name: 'Selvam Murugan', mobile: '9000000003', roles: [ROLES.TRANSPORT_INCHARGE] },
  { name: 'Suresh Raina', mobile: '9000000004', roles: [ROLES.TEACHER, ROLES.HOD] },
  { name: 'Lakshmi Narayanan', mobile: '9000000005', roles: [ROLES.PARENT], language: 'ta' },
  { name: 'Arun Prakash', mobile: '9000000006', roles: [ROLES.TEACHER, ROLES.PARENT] },
  { name: 'Ganesan Pillai', mobile: '9000000007', roles: [ROLES.DRIVER], language: 'ta' },
  { name: 'Revathi Kannan', mobile: '9000000008', roles: [ROLES.ATTENDANT], language: 'ta' },
  { name: 'Kalaivani Sekar', mobile: '9000000009', roles: [ROLES.LIBRARIAN] },
  { name: 'Divya Shankar', mobile: '9000000010', roles: [ROLES.ACCOUNTANT] },
  { name: 'Muniyandi Raja', mobile: '9000000011', roles: [ROLES.GATE_INCHARGE], language: 'ta' },
  { name: 'Muthu Kumar', mobile: '9000000012', roles: [ROLES.STORE_KEEPER] },
  { name: 'Meena Rajan', mobile: '9000000013', roles: [ROLES.AO] },
  { name: 'Ravi Shankar', mobile: '9000000014', roles: [ROLES.AO] },
  { name: 'Senthil Nathan', mobile: '9000000019', roles: [ROLES.WARDEN] },
  { name: 'Kavitha Ramesh', mobile: '9000000020', roles: [ROLES.ASSISTANT_WARDEN] },
  { name: 'Ramesh Kannan', mobile: '9000000025', roles: [ROLES.WARDEN, ROLES.TEACHER] },
  { name: 'Anitha Joseph', mobile: '9000000026', roles: [ROLES.WARDEN, ROLES.PARENT] },
  { name: 'Vijay Anand', mobile: '9000000027', roles: [ROLES.WARDEN, ROLES.AO] },
  { name: 'Deepa Mohan', mobile: '9000000028', roles: [ROLES.ASSISTANT_WARDEN, ROLES.TEACHER] },
  { name: 'Kamala Devi', mobile: '9000000030', roles: [ROLES.CANTEEN_MANAGER] },
  { name: 'Rajesh Kumar', mobile: '9000000031', roles: [ROLES.CANTEEN_CASHIER] },
  { name: 'Saranya Devi', mobile: '9000000021', roles: [ROLES.AO] },
  { name: 'Gopal Krishnan', mobile: '9000000022', roles: [ROLES.AO] },
  { name: 'Hema Malini', mobile: '9000000023', roles: [ROLES.AO] },
  { name: 'Suresh Babu', mobile: '9000000024', roles: [ROLES.AO] },
  { name: 'Kavya Raghunathan', mobile: '9000000029', roles: [ROLES.HOD] },
];
