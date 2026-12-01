import { MealKind, MealSlot } from '../../modules/canteen/entities/canteen-menu.entity';
import {
  CanteenAttendanceStatus,
  CanteenStaffRole,
  FeedbackCategory,
  FeedbackKind,
  FeedbackStatus,
} from '../../modules/canteen/entities/canteen-people.entity';
import {
  Diet,
  DinerStatus,
  CardStatus,
  PaymentMode,
  TopupMode,
} from '../../modules/canteen/entities/canteen-sales.entity';
import { StockUnit, WasteReason } from '../../modules/canteen/entities/canteen-supply.entity';

export const SEED_VALUE = 20260601;

export const SETTINGS = {
  opens_at: '06:00',
  closes_at: '21:00',
  accepts_orders: true,
  wallet_enabled: true,
  allow_negative_balance: false,
  allow_walk_in: true,
  low_balance_limit: 50,
  default_daily_limit: 200,
  order_cutoff_minutes: 15,
  token_prefix: 'T',
  tax_percent: 5,
  receipt_footer: 'Thank you! Eat fresh, stay healthy. Tamilzorous Model School Canteen',
};

export const COUNTERS = [
  { name: 'Main counter', description: 'Breakfast, meals and beverages' },
  { name: 'Snacks counter', description: 'Evening snacks and sweets' },
];

export const CATEGORIES = ['Breakfast', 'Meals', 'Snacks', 'Beverages', 'Sweets'];

export interface FoodSeed {
  name: string;
  code: string;
  category: string;
  price: number;
  is_veg: boolean;
  prep_minutes: number;
  calories: number;
  allergens: string | null;
  description: string;
  available?: boolean;
}

export const FOODS: FoodSeed[] = [
  {
    name: 'Idli (2 pcs)',
    code: 'BRK-IDL',
    category: 'Breakfast',
    price: 20,
    is_veg: true,
    prep_minutes: 5,
    calories: 120,
    allergens: null,
    description: 'Soft steamed idli with sambar and chutney',
  },
  {
    name: 'Ven Pongal',
    code: 'BRK-PNG',
    category: 'Breakfast',
    price: 30,
    is_veg: true,
    prep_minutes: 8,
    calories: 260,
    allergens: 'milk',
    description: 'Rice and moong pongal with ghee and pepper',
  },
  {
    name: 'Masala Dosa',
    code: 'BRK-MSD',
    category: 'Breakfast',
    price: 40,
    is_veg: true,
    prep_minutes: 10,
    calories: 310,
    allergens: null,
    description: 'Crisp dosa with potato masala',
  },
  {
    name: 'Rava Upma',
    code: 'BRK-UPM',
    category: 'Breakfast',
    price: 25,
    is_veg: true,
    prep_minutes: 8,
    calories: 230,
    allergens: 'wheat',
    description: 'Vegetable rava upma',
  },
  {
    name: 'Poori Masala',
    code: 'BRK-POO',
    category: 'Breakfast',
    price: 35,
    is_veg: true,
    prep_minutes: 12,
    calories: 340,
    allergens: 'wheat',
    description: 'Two pooris with potato masala',
    available: false,
  },
  {
    name: 'Veg Meals',
    code: 'MLS-VEG',
    category: 'Meals',
    price: 60,
    is_veg: true,
    prep_minutes: 5,
    calories: 620,
    allergens: null,
    description: 'Rice, sambar, rasam, two kootu or poriyal, curd and pickle',
  },
  {
    name: 'Curd Rice',
    code: 'MLS-CRD',
    category: 'Meals',
    price: 35,
    is_veg: true,
    prep_minutes: 4,
    calories: 280,
    allergens: 'milk',
    description: 'Curd rice with pickle',
  },
  {
    name: 'Lemon Rice',
    code: 'MLS-LMN',
    category: 'Meals',
    price: 40,
    is_veg: true,
    prep_minutes: 6,
    calories: 300,
    allergens: 'peanuts',
    description: 'Lemon rice with roasted peanuts',
  },
  {
    name: 'Sambar Rice',
    code: 'MLS-SMB',
    category: 'Meals',
    price: 45,
    is_veg: true,
    prep_minutes: 5,
    calories: 330,
    allergens: null,
    description: 'Rice mixed with vegetable sambar and papad',
  },
  {
    name: 'Egg Fried Rice',
    code: 'MLS-EGG',
    category: 'Meals',
    price: 55,
    is_veg: false,
    prep_minutes: 10,
    calories: 420,
    allergens: 'egg,soy',
    description: 'Fried rice with scrambled egg',
  },
  {
    name: 'Samosa',
    code: 'SNK-SAM',
    category: 'Snacks',
    price: 15,
    is_veg: true,
    prep_minutes: 3,
    calories: 180,
    allergens: 'wheat',
    description: 'Potato and pea samosa',
  },
  {
    name: 'Medu Vada',
    code: 'SNK-VAD',
    category: 'Snacks',
    price: 12,
    is_veg: true,
    prep_minutes: 3,
    calories: 150,
    allergens: null,
    description: 'Crisp urad dal vada',
  },
  {
    name: 'Onion Bajji',
    code: 'SNK-BAJ',
    category: 'Snacks',
    price: 20,
    is_veg: true,
    prep_minutes: 5,
    calories: 210,
    allergens: null,
    description: 'Gram flour onion bajji',
  },
  {
    name: 'Veg Sandwich',
    code: 'SNK-SND',
    category: 'Snacks',
    price: 30,
    is_veg: true,
    prep_minutes: 6,
    calories: 240,
    allergens: 'wheat,milk',
    description: 'Grilled vegetable sandwich',
  },
  {
    name: 'Tea',
    code: 'BEV-TEA',
    category: 'Beverages',
    price: 10,
    is_veg: true,
    prep_minutes: 2,
    calories: 70,
    allergens: 'milk',
    description: 'Hot milk tea',
  },
  {
    name: 'Filter Coffee',
    code: 'BEV-COF',
    category: 'Beverages',
    price: 15,
    is_veg: true,
    prep_minutes: 3,
    calories: 90,
    allergens: 'milk',
    description: 'South Indian filter coffee',
  },
  {
    name: 'Lime Juice',
    code: 'BEV-LIM',
    category: 'Beverages',
    price: 20,
    is_veg: true,
    prep_minutes: 3,
    calories: 80,
    allergens: null,
    description: 'Fresh lime juice',
  },
  {
    name: 'Buttermilk',
    code: 'BEV-BTM',
    category: 'Beverages',
    price: 15,
    is_veg: true,
    prep_minutes: 2,
    calories: 60,
    allergens: 'milk',
    description: 'Spiced buttermilk',
  },
  {
    name: 'Semiya Payasam',
    code: 'SWT-PAY',
    category: 'Sweets',
    price: 25,
    is_veg: true,
    prep_minutes: 3,
    calories: 280,
    allergens: 'milk,nuts',
    description: 'Vermicelli payasam with cashew',
  },
  {
    name: 'Kesari',
    code: 'SWT-KES',
    category: 'Sweets',
    price: 20,
    is_veg: true,
    prep_minutes: 3,
    calories: 260,
    allergens: 'milk,nuts,wheat',
    description: 'Rava kesari with ghee',
  },
];

export interface MealSeed {
  name: string;
  code: string;
  kind: MealKind;
  price: number;
  description: string;
  items: [string, number][];
}

export const MEALS: MealSeed[] = [
  {
    name: 'Student lunch combo',
    code: 'CMB-LUN',
    kind: 'meal',
    price: 70,
    description: 'Veg meals with buttermilk',
    items: [
      ['Veg Meals', 1],
      ['Buttermilk', 1],
    ],
  },
  {
    name: 'Snack combo',
    code: 'CMB-SNK',
    kind: 'combo',
    price: 22,
    description: 'Samosa with a cup of tea',
    items: [
      ['Samosa', 1],
      ['Tea', 1],
    ],
  },
  {
    name: 'Breakfast combo',
    code: 'CMB-BRK',
    kind: 'combo',
    price: 32,
    description: 'Idli with filter coffee',
    items: [
      ['Idli (2 pcs)', 1],
      ['Filter Coffee', 1],
    ],
  },
];

export type ServedSlot = Extract<MealSlot, 'breakfast' | 'lunch' | 'snacks'>;

export const SERVED_SLOTS: ServedSlot[] = ['breakfast', 'lunch', 'snacks'];

export const SLOT_WINDOWS: Record<ServedSlot, [number, number]> = {
  breakfast: [450, 570],
  lunch: [735, 825],
  snacks: [935, 1005],
};

export const SLOT_WEIGHTS: [ServedSlot, number][] = [
  ['breakfast', 0.3],
  ['lunch', 0.45],
  ['snacks', 0.25],
];

export const MENU_BASE: Record<ServedSlot, { foods: string[]; meals: string[] }> = {
  breakfast: {
    foods: ['Idli (2 pcs)', 'Ven Pongal', 'Masala Dosa', 'Tea', 'Filter Coffee'],
    meals: ['Breakfast combo'],
  },
  lunch: {
    foods: ['Veg Meals', 'Curd Rice', 'Lemon Rice', 'Buttermilk', 'Semiya Payasam'],
    meals: ['Student lunch combo'],
  },
  snacks: {
    foods: ['Samosa', 'Medu Vada', 'Onion Bajji', 'Veg Sandwich', 'Lime Juice', 'Tea'],
    meals: ['Snack combo'],
  },
};

export const MENU_ROTATING: Record<ServedSlot, { odd: string; even: string }> = {
  breakfast: { odd: 'Rava Upma', even: 'Kesari' },
  lunch: { odd: 'Egg Fried Rice', even: 'Sambar Rice' },
  snacks: { odd: 'Buttermilk', even: 'Filter Coffee' },
};

export function priceOverride(name: string, dayIndex: number, offset: number): number | null {
  if (name === 'Masala Dosa' && dayIndex % 3 === 0) return 42;
  if (name === 'Lime Juice' && offset === 0) return 18;
  if (name === 'Filter Coffee' && dayIndex % 4 === 1) return 12;
  return null;
}

export function quantityLimit(name: string, offset: number): number | null {
  const limits: Record<string, number> = {
    'Idli (2 pcs)': 200,
    'Breakfast combo': 30,
    'Veg Meals': 150,
    'Egg Fried Rice': 30,
    'Semiya Payasam': 25,
    Samosa: 60,
    'Veg Sandwich': 20,
  };
  if (name === 'Student lunch combo') return offset === 0 ? 10 : 40;
  return limits[name] ?? null;
}

export interface SupplierSeed {
  key: string;
  name: string;
  contact_person: string;
  mobile: string;
  email: string;
  address: string;
  gstin: string;
  supplies: string;
}

export const SUPPLIERS: SupplierSeed[] = [
  {
    key: 'grain',
    name: 'Sri Lakshmi Provisions',
    contact_person: 'Lakshmanan R',
    mobile: '9841011001',
    email: 'orders@srilakshmiprovisions.in',
    address: '45, Mint Street, Sowcarpet, Chennai 600079',
    gstin: '33AABCS1234F1Z5',
    supplies: 'Rice, dal, oil, sugar',
  },
  {
    key: 'dairy',
    name: 'Madurai Dairy and Vegetables',
    contact_person: 'Karuppasamy M',
    mobile: '9841011002',
    email: 'supply@maduraidairy.in',
    address: 'Koyambedu Market, Chennai 600107',
    gstin: '33AABCM5678K1Z2',
    supplies: 'Milk, vegetables, tea powder',
  },
  {
    key: 'bulk',
    name: 'Anbu Traders',
    contact_person: 'Anbalagan S',
    mobile: '9841011003',
    email: 'anbu.traders@example.in',
    address: '12, Usman Road, T. Nagar, Chennai 600017',
    gstin: '33AABCA9012L1Z8',
    supplies: 'Rava, flour, spices',
  },
];

export interface StockSeed {
  key: string;
  name: string;
  code: string;
  unit: StockUnit;
  reorder_level: number;
  cost_per_unit: number;
  expiry_in_days: number | null;
  supplier: string;
  target: number;
}

export const STOCK: StockSeed[] = [
  {
    key: 'rice',
    name: 'Raw Rice',
    code: 'RICE',
    unit: 'kg',
    reorder_level: 50,
    cost_per_unit: 52,
    expiry_in_days: 365,
    supplier: 'grain',
    target: 120,
  },
  {
    key: 'dal',
    name: 'Toor Dal',
    code: 'DAL',
    unit: 'kg',
    reorder_level: 25,
    cost_per_unit: 135,
    expiry_in_days: 240,
    supplier: 'grain',
    target: 18,
  },
  {
    key: 'oil',
    name: 'Sunflower Oil',
    code: 'OIL',
    unit: 'l',
    reorder_level: 20,
    cost_per_unit: 140,
    expiry_in_days: 180,
    supplier: 'grain',
    target: 45,
  },
  {
    key: 'rava',
    name: 'Rava (Sooji)',
    code: 'RAVA',
    unit: 'kg',
    reorder_level: 15,
    cost_per_unit: 48,
    expiry_in_days: 150,
    supplier: 'bulk',
    target: 0,
  },
  {
    key: 'flour',
    name: 'Wheat Flour',
    code: 'FLOUR',
    unit: 'kg',
    reorder_level: 20,
    cost_per_unit: 42,
    expiry_in_days: 120,
    supplier: 'bulk',
    target: 60,
  },
  {
    key: 'veg',
    name: 'Mixed Vegetables',
    code: 'VEG',
    unit: 'kg',
    reorder_level: 15,
    cost_per_unit: 40,
    expiry_in_days: 10,
    supplier: 'dairy',
    target: 9,
  },
  {
    key: 'milk',
    name: 'Milk',
    code: 'MILK',
    unit: 'l',
    reorder_level: 20,
    cost_per_unit: 54,
    expiry_in_days: 3,
    supplier: 'dairy',
    target: 38,
  },
  {
    key: 'tea',
    name: 'Tea Powder',
    code: 'TEA',
    unit: 'kg',
    reorder_level: 3,
    cost_per_unit: 380,
    expiry_in_days: 300,
    supplier: 'dairy',
    target: 12,
  },
  {
    key: 'sugar',
    name: 'Sugar',
    code: 'SUGAR',
    unit: 'kg',
    reorder_level: 15,
    cost_per_unit: 44,
    expiry_in_days: 400,
    supplier: 'grain',
    target: 32,
  },
  {
    key: 'spice',
    name: 'Spice Mix',
    code: 'SPICE',
    unit: 'kg',
    reorder_level: 4,
    cost_per_unit: 320,
    expiry_in_days: 200,
    supplier: 'bulk',
    target: 7,
  },
];

export const RECIPES: { food: string; lines: [string, number][] }[] = [
  {
    food: 'Idli (2 pcs)',
    lines: [
      ['rice', 0.06],
      ['dal', 0.02],
    ],
  },
  {
    food: 'Ven Pongal',
    lines: [
      ['rice', 0.08],
      ['dal', 0.03],
      ['oil', 0.01],
    ],
  },
  {
    food: 'Masala Dosa',
    lines: [
      ['rice', 0.07],
      ['dal', 0.02],
      ['oil', 0.015],
      ['veg', 0.05],
    ],
  },
  {
    food: 'Rava Upma',
    lines: [
      ['rava', 0.08],
      ['oil', 0.01],
      ['veg', 0.03],
    ],
  },
  {
    food: 'Veg Meals',
    lines: [
      ['rice', 0.15],
      ['dal', 0.04],
      ['veg', 0.12],
      ['oil', 0.02],
      ['spice', 0.005],
    ],
  },
  {
    food: 'Curd Rice',
    lines: [
      ['rice', 0.12],
      ['milk', 0.1],
    ],
  },
  {
    food: 'Lemon Rice',
    lines: [
      ['rice', 0.15],
      ['oil', 0.015],
      ['spice', 0.003],
    ],
  },
  {
    food: 'Samosa',
    lines: [
      ['flour', 0.04],
      ['veg', 0.03],
      ['oil', 0.03],
    ],
  },
  {
    food: 'Tea',
    lines: [
      ['milk', 0.1],
      ['tea', 0.004],
      ['sugar', 0.012],
    ],
  },
  {
    food: 'Filter Coffee',
    lines: [
      ['milk', 0.12],
      ['sugar', 0.012],
    ],
  },
];

export interface PurchaseSeed {
  supplier: string;
  days_ago: number;
  expected_days_ago: number;
  status: 'received' | 'partial' | 'ordered';
  note: string;
  lines: { item: string; quantity: number; unit_cost: number; received: number }[];
}

export const PURCHASES: PurchaseSeed[] = [
  {
    supplier: 'grain',
    days_ago: 12,
    expected_days_ago: 10,
    status: 'received',
    note: 'Monthly grocery order',
    lines: [
      { item: 'rice', quantity: 100, unit_cost: 52, received: 100 },
      { item: 'dal', quantity: 10, unit_cost: 135, received: 10 },
      { item: 'oil', quantity: 30, unit_cost: 140, received: 30 },
      { item: 'sugar', quantity: 25, unit_cost: 44, received: 25 },
    ],
  },
  {
    supplier: 'dairy',
    days_ago: 5,
    expected_days_ago: 3,
    status: 'partial',
    note: 'Weekly dairy and vegetable order, short supply on vegetables',
    lines: [
      { item: 'milk', quantity: 60, unit_cost: 54, received: 40 },
      { item: 'veg', quantity: 40, unit_cost: 40, received: 12 },
      { item: 'tea', quantity: 10, unit_cost: 380, received: 10 },
    ],
  },
  {
    supplier: 'bulk',
    days_ago: 1,
    expected_days_ago: -2,
    status: 'ordered',
    note: 'Rava, flour and spices for next week',
    lines: [
      { item: 'rava', quantity: 50, unit_cost: 48, received: 0 },
      { item: 'flour', quantity: 50, unit_cost: 42, received: 0 },
      { item: 'spice', quantity: 10, unit_cost: 320, received: 0 },
    ],
  },
];

export const OPENING_DAYS_AGO = 20;
export const PURCHASE_RECEIVED_DAYS_AGO = { first: 10, second: 3 };

export interface StaffSeed {
  name: string;
  mobile: string;
  role: CanteenStaffRole;
  daily_wage: number;
  joined_days_ago: number;
  address: string;
  pattern: string;
}

export const CANTEEN_STAFF: StaffSeed[] = [
  {
    name: 'Raghavan K',
    mobile: '9841022001',
    role: 'manager',
    daily_wage: 900,
    joined_days_ago: 1460,
    address: '8, Gandhi Street, Anna Nagar, Chennai',
    pattern: 'PPPPPPP',
  },
  {
    name: 'Murugesan P',
    mobile: '9841022002',
    role: 'cook',
    daily_wage: 750,
    joined_days_ago: 1100,
    address: '22, Pillayar Koil Street, Villivakkam, Chennai',
    pattern: 'PPHPPAP',
  },
  {
    name: 'Selvi A',
    mobile: '9841022003',
    role: 'cook',
    daily_wage: 700,
    joined_days_ago: 640,
    address: '5, Bharathi Nagar, Kolathur, Chennai',
    pattern: 'PPPLPPP',
  },
  {
    name: 'Valli M',
    mobile: '9841022004',
    role: 'helper',
    daily_wage: 500,
    joined_days_ago: 420,
    address: '17, Nehru Street, Padi, Chennai',
    pattern: 'PHPPPPP',
  },
  {
    name: 'Bharathi S',
    mobile: '9841022005',
    role: 'cashier',
    daily_wage: 650,
    joined_days_ago: 300,
    address: '3, Periyar Salai, Ambattur, Chennai',
    pattern: 'PPPPAPP',
  },
  {
    name: 'Ponnamma D',
    mobile: '9841022006',
    role: 'cleaner',
    daily_wage: 450,
    joined_days_ago: 200,
    address: '41, MGR Nagar, Chennai',
    pattern: 'LLPPPPL',
  },
];

export const ATTENDANCE_CODES: Record<string, CanteenAttendanceStatus> = {
  P: 'present',
  H: 'half_day',
  A: 'absent',
  L: 'leave',
};

export const ABSENCE_NOTES: Partial<Record<CanteenAttendanceStatus, string>> = {
  absent: 'Informed late, fever',
  leave: 'Casual leave',
  half_day: 'Left at noon for a bank visit',
};

export interface DinerSeed {
  diet: Diet;
  allergies: string | null;
  meal_slots: string | null;
  daily_limit: number | null;
  card_status: CardStatus;
  status: DinerStatus;
  min_final: number;
  step: number;
  last_order_offset: number;
  notes: string | null;
}

const diner = (overrides: Partial<DinerSeed>): DinerSeed => ({
  diet: 'veg',
  allergies: null,
  meal_slots: null,
  daily_limit: 200,
  card_status: 'active',
  status: 'active',
  min_final: 100,
  step: 10,
  last_order_offset: 0,
  notes: null,
  ...overrides,
});

export const DINERS: DinerSeed[] = [
  diner({ min_final: 180 }),
  diner({ min_final: 240, daily_limit: 100 }),
  diner({ diet: 'non_veg', min_final: 12, step: 5, daily_limit: 100 }),
  diner({ allergies: 'peanuts', min_final: 150, notes: 'Severe peanut allergy, parents informed' }),
  diner({ min_final: 0, step: 0 }),
  diner({ meal_slots: 'breakfast,lunch', min_final: 120 }),
  diner({ diet: 'egg', min_final: 27, step: 5 }),
  diner({ diet: 'non_veg', min_final: 310 }),
  diner({ min_final: 95 }),
  diner({ min_final: 41, step: 5 }),
  diner({ diet: 'non_veg', min_final: 260 }),
  diner({ min_final: 130 }),
  diner({
    min_final: 75,
    card_status: 'blocked',
    last_order_offset: -4,
    notes: 'Card blocked after repeated misuse report',
  }),
  diner({ min_final: 60, status: 'suspended', last_order_offset: -4, notes: 'Suspended by class teacher for a week' }),
  diner({ diet: 'non_veg', daily_limit: null, min_final: 400 }),
  diner({ daily_limit: null, min_final: 220 }),
  diner({ daily_limit: null, min_final: 150 }),
];

export const STUDENT_DINERS = 14;

export const TOPUP_MODE_CYCLE: TopupMode[] = ['cash', 'upi', 'online', 'fee_account'];

export const WALK_IN_NAMES = [
  'Parent visitor',
  'Guest teacher',
  'Bus driver',
  'Office staff',
  'Exam invigilator',
  'Vendor',
  'Visitor',
];

export const ORDER_NOTES = ['Less spicy', 'No onion', 'Extra chutney', 'Pack to carry'];

export const PAST_ORDERS_PER_DAY = [9, 10, 11, 12, 14];

export interface TodayOrderSeed {
  minutes_ago: number;
  diner: number | null;
  customer?: string;
  status: 'placed' | 'preparing' | 'ready' | 'served' | 'cancelled';
  mode: PaymentMode | null;
  table?: 'seated' | 'completed';
  refunded?: boolean;
  note?: string;
}

export const TODAY_ORDERS: TodayOrderSeed[] = [
  { minutes_ago: 95, diner: 0, status: 'served', mode: 'wallet' },
  { minutes_ago: 88, diner: null, customer: 'Guest teacher', status: 'served', mode: 'cash' },
  { minutes_ago: 80, diner: 7, status: 'served', mode: 'upi', table: 'completed' },
  { minutes_ago: 70, diner: 1, status: 'served', mode: 'wallet' },
  { minutes_ago: 62, diner: 8, status: 'cancelled', mode: 'wallet', refunded: true },
  { minutes_ago: 55, diner: 14, status: 'served', mode: 'wallet' },
  { minutes_ago: 45, diner: null, customer: 'Office staff', status: 'served', mode: 'cash' },
  { minutes_ago: 20, diner: 3, status: 'ready', mode: 'wallet' },
  { minutes_ago: 18, diner: null, customer: 'Parent visitor', status: 'ready', mode: null, note: 'Will pay at pickup' },
  { minutes_ago: 12, diner: 6, status: 'preparing', mode: 'wallet', table: 'seated' },
  { minutes_ago: 9, diner: null, customer: 'Bus driver', status: 'preparing', mode: 'upi' },
  { minutes_ago: 5, diner: 10, status: 'placed', mode: 'wallet' },
  { minutes_ago: 3, diner: null, customer: 'Vendor', status: 'placed', mode: 'cash' },
];

export const CANCEL_REASONS = {
  today: 'Student was called to the exam hall',
  past: 'Customer changed mind',
};

export const TABLES: { name: string; area: string; seats: number }[] = [
  { name: 'Table 1', area: 'Main hall', seats: 4 },
  { name: 'Table 2', area: 'Main hall', seats: 4 },
  { name: 'Table 3', area: 'Main hall', seats: 6 },
  { name: 'Table 4', area: 'Garden court', seats: 6 },
  { name: 'Table 5', area: 'Garden court', seats: 4 },
  { name: 'Table 6', area: 'Staff lounge', seats: 4 },
];

export interface WasteSeed {
  days_ago: number;
  food?: string;
  stock?: string;
  item_name?: string;
  quantity: number;
  unit: StockUnit;
  reason: WasteReason;
  cost: number;
  note: string;
}

export const WASTE: WasteSeed[] = [
  {
    days_ago: 6,
    food: 'Idli (2 pcs)',
    quantity: 12,
    unit: 'pcs',
    reason: 'leftover',
    cost: 60,
    note: 'Batch made for a class that was on a trip',
  },
  {
    days_ago: 5,
    food: 'Ven Pongal',
    quantity: 8,
    unit: 'pcs',
    reason: 'leftover',
    cost: 70,
    note: 'Unsold after the breakfast slot',
  },
  {
    days_ago: 4,
    food: 'Curd Rice',
    quantity: 3,
    unit: 'pcs',
    reason: 'returned',
    cost: 60,
    note: 'Returned by students, too sour',
  },
  {
    days_ago: 3,
    stock: 'milk',
    quantity: 2.5,
    unit: 'l',
    reason: 'spoiled',
    cost: 135,
    note: 'Cold storage was off overnight',
  },
  {
    days_ago: 3,
    food: 'Samosa',
    quantity: 10,
    unit: 'pcs',
    reason: 'preparation_error',
    cost: 120,
    note: 'Filling too salty',
  },
  {
    days_ago: 2,
    item_name: 'Curry leaves and coriander',
    quantity: 1,
    unit: 'kg',
    reason: 'expired',
    cost: 40,
    note: 'Wilted before use',
  },
  {
    days_ago: 1,
    food: 'Lemon Rice',
    quantity: 6,
    unit: 'pcs',
    reason: 'leftover',
    cost: 170,
    note: 'Lunch slot closed early for assembly',
  },
  {
    days_ago: 1,
    food: 'Medu Vada',
    quantity: 5,
    unit: 'pcs',
    reason: 'spoiled',
    cost: 50,
    note: 'Oil absorbed, discarded',
  },
];

export interface BatchSeed {
  slot: ServedSlot;
  food: string;
  planned: number;
  prepared: number;
  status: 'planned' | 'cooking' | 'done';
  cook: number;
  start: string;
  finish: string;
  note: string | null;
}

export const BATCHES: BatchSeed[] = [
  {
    slot: 'breakfast',
    food: 'Idli (2 pcs)',
    planned: 120,
    prepared: 118,
    status: 'done',
    cook: 1,
    start: '05:45',
    finish: '07:10',
    note: null,
  },
  {
    slot: 'breakfast',
    food: 'Ven Pongal',
    planned: 60,
    prepared: 57,
    status: 'done',
    cook: 2,
    start: '06:00',
    finish: '07:30',
    note: null,
  },
  {
    slot: 'breakfast',
    food: 'Rava Upma',
    planned: 40,
    prepared: 40,
    status: 'done',
    cook: 2,
    start: '06:30',
    finish: '07:40',
    note: 'Last of the rava',
  },
  {
    slot: 'breakfast',
    food: 'Tea',
    planned: 80,
    prepared: 80,
    status: 'done',
    cook: 1,
    start: '06:50',
    finish: '07:30',
    note: null,
  },
  {
    slot: 'lunch',
    food: 'Veg Meals',
    planned: 80,
    prepared: 0,
    status: 'cooking',
    cook: 1,
    start: '10:30',
    finish: '',
    note: 'Sambar on the stove',
  },
  {
    slot: 'lunch',
    food: 'Lemon Rice',
    planned: 50,
    prepared: 0,
    status: 'planned',
    cook: 2,
    start: '',
    finish: '',
    note: null,
  },
  {
    slot: 'lunch',
    food: 'Curd Rice',
    planned: 40,
    prepared: 0,
    status: 'planned',
    cook: 2,
    start: '',
    finish: '',
    note: null,
  },
  {
    slot: 'snacks',
    food: 'Samosa',
    planned: 100,
    prepared: 0,
    status: 'planned',
    cook: 1,
    start: '',
    finish: '',
    note: 'Fry after lunch service',
  },
];

export interface FeedbackSeed {
  kind: FeedbackKind;
  category: FeedbackCategory;
  rating: number | null;
  subject: string;
  message: string;
  diner: number | null;
  days_ago: number;
  status: FeedbackStatus;
  resolution: string | null;
  resolve_after_hours: number | null;
}

export const FEEDBACK: FeedbackSeed[] = [
  {
    kind: 'feedback',
    category: 'food_quality',
    rating: 5,
    subject: 'Idli was soft and hot',
    message: 'The idli and sambar were very good this morning. Please keep it the same.',
    diner: 0,
    days_ago: 4,
    status: 'closed',
    resolution: 'Thank you, shared with the kitchen team.',
    resolve_after_hours: 20,
  },
  {
    kind: 'feedback',
    category: 'service',
    rating: 4,
    subject: 'Queue moves fast',
    message: 'Token system is helpful, the snacks counter had no crowd.',
    diner: 7,
    days_ago: 3,
    status: 'closed',
    resolution: 'Noted. Second counter will stay open at snack time.',
    resolve_after_hours: 30,
  },
  {
    kind: 'feedback',
    category: 'price',
    rating: 3,
    subject: 'Combos are good value',
    message: 'Combos are cheaper than buying separately but tea is costly for the size.',
    diner: 14,
    days_ago: 2,
    status: 'open',
    resolution: null,
    resolve_after_hours: null,
  },
  {
    kind: 'feedback',
    category: 'quantity',
    rating: 2,
    subject: 'Pongal portion was small',
    message: 'The pongal portion looked smaller than last week.',
    diner: 2,
    days_ago: 1,
    status: 'open',
    resolution: null,
    resolve_after_hours: null,
  },
  {
    kind: 'complaint',
    category: 'hygiene',
    rating: null,
    subject: 'Plates were not dry',
    message: 'The steel plates at the lunch counter were wet and had soap marks.',
    diner: 3,
    days_ago: 1,
    status: 'open',
    resolution: null,
    resolve_after_hours: null,
  },
  {
    kind: 'complaint',
    category: 'food_quality',
    rating: null,
    subject: 'Sambar too watery',
    message: 'Sambar with the meals was watery and had very few vegetables.',
    diner: 9,
    days_ago: 3,
    status: 'in_progress',
    resolution: null,
    resolve_after_hours: null,
  },
  {
    kind: 'complaint',
    category: 'service',
    rating: null,
    subject: 'Wrong token announced',
    message: 'My token was called twice for a different order and I waited an extra ten minutes.',
    diner: 6,
    days_ago: 5,
    status: 'resolved',
    resolution: 'Token board display was reset and the cashier was briefed.',
    resolve_after_hours: 26,
  },
  {
    kind: 'complaint',
    category: 'price',
    rating: null,
    subject: 'Charged higher than the menu',
    message: 'I was charged 45 rupees for the dosa, but the menu shows 40.',
    diner: 11,
    days_ago: 6,
    status: 'closed',
    resolution: 'Tax of 5 percent explained, price board now shows tax included.',
    resolve_after_hours: 48,
  },
];
