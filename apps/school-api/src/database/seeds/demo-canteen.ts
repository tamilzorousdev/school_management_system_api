import { EntityManager, EntityTarget, IsNull, ObjectLiteral } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import {
  Bill,
  billFor,
  dailyLimitRefusal,
  documentNo,
  money,
  slotAt,
  tokenLabel,
} from '../../modules/canteen/canteen.logic';
import { allergenWarnings, cardNoFor, lineTotal, slotAllowed } from '../../modules/canteen/canteen-sales.logic';
import { linesTotal, round3 } from '../../modules/canteen/canteen-supply.logic';
import {
  CanteenCounter,
  CanteenSettings,
  DailyMenuEntry,
  FoodCategory,
  FoodItem,
  Meal,
  MealItem,
  RecipeLine,
} from '../../modules/canteen/entities/canteen-menu.entity';
import {
  CanteenFeedback,
  CanteenStaff,
  CanteenStaffAttendance,
} from '../../modules/canteen/entities/canteen-people.entity';
import {
  CanteenDiner,
  CanteenOrder,
  CanteenOrderItem,
  CanteenPayment,
  OrderChannel,
  OrderStatus,
  PaymentMode,
  TopupMode,
  WalletKind,
  WalletTransaction,
} from '../../modules/canteen/entities/canteen-sales.entity';
import {
  CanteenStockItem,
  CanteenStockMovement,
  CanteenTable,
  KitchenBatch,
  PurchaseLine,
  PurchaseOrder,
  StockMovementKind,
  Supplier,
  TableBooking,
  WasteLog,
} from '../../modules/canteen/entities/canteen-supply.entity';
import { School } from '../../modules/schools/entities/school.entity';
import { User } from '../../modules/users/entities/user.entity';
import { todayIn } from '../../shared/dates';
import {
  ABSENCE_NOTES,
  ATTENDANCE_CODES,
  BATCHES,
  CANCEL_REASONS,
  CANTEEN_STAFF,
  CATEGORIES,
  COUNTERS,
  DinerSeed,
  DINERS,
  FEEDBACK,
  FOODS,
  MEALS,
  MENU_BASE,
  MENU_ROTATING,
  OPENING_DAYS_AGO,
  ORDER_NOTES,
  PAST_ORDERS_PER_DAY,
  priceOverride,
  PURCHASE_RECEIVED_DAYS_AGO,
  PURCHASES,
  quantityLimit,
  RECIPES,
  SEED_VALUE,
  SERVED_SLOTS,
  ServedSlot,
  SETTINGS,
  SLOT_WEIGHTS,
  SLOT_WINDOWS,
  STOCK,
  STUDENT_DINERS,
  SUPPLIERS,
  TABLES,
  TODAY_ORDERS,
  TOPUP_MODE_CYCLE,
  WALK_IN_NAMES,
  WASTE,
} from './demo-canteen.data';
import { LedgerEvent, openingQuantity, Rng, runLedger, seededRng, splitTopup, topupTotal } from './demo-canteen.plan';

const IST = '+05:30';
const MINUTE = 60_000;
const HOUR = 3_600_000;

const shift = (date: string, days: number): string => {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

const atDay = (date: string, time: string): number => Date.parse(`${date}T${time}:00${IST}`);

const clockText = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

interface Context {
  manager: EntityManager;
  schoolId: number;
  admin: number;
  timeZone: string;
  today: string;
  nowMs: number;
  dayStartMs: number;
  rng: Rng;
}

const live = (ctx: Context, ms: number, floor = 0): number =>
  Math.max(ctx.dayStartMs + 1000 + floor, Math.min(ms, ctx.nowMs - 1000));

async function add<E extends ObjectLiteral>(
  ctx: Context,
  target: EntityTarget<E>,
  values: QueryDeepPartialEntity<E>,
  at?: number,
): Promise<number> {
  const stamp = at === undefined ? {} : { created_at: new Date(at), updated_at: new Date(at) };
  const result = await ctx.manager.insert(target, {
    ...values,
    school_id: ctx.schoolId,
    created_by: ctx.admin,
    ...stamp,
  } as QueryDeepPartialEntity<E>);
  return Number((result.identifiers[0] as { id: number }).id);
}

interface StockRow {
  id: number;
  key: string;
  name: string;
  target: number;
  cost: number;
}

interface ItemInfo {
  id: number;
  isMeal: boolean;
  name: string;
  price: number;
  is_veg: boolean;
  allergens: string | null;
}

async function seedSettings(ctx: Context): Promise<number[]> {
  const existing = await ctx.manager.findOneBy(CanteenSettings, { school_id: ctx.schoolId });
  if (existing) await ctx.manager.update(CanteenSettings, { school_id: ctx.schoolId }, { ...SETTINGS });
  else await add(ctx, CanteenSettings, { ...SETTINGS }, ctx.nowMs - 30 * 24 * HOUR);
  const ids: number[] = [];
  for (const counter of COUNTERS) {
    ids.push(await add(ctx, CanteenCounter, { ...counter, active: true }, ctx.nowMs - 30 * 24 * HOUR));
  }
  return ids;
}

async function seedStock(ctx: Context): Promise<{ stock: Map<string, StockRow>; suppliers: Map<string, number> }> {
  const suppliers = new Map<string, number>();
  for (const supplier of SUPPLIERS) {
    const { key, ...fields } = supplier;
    suppliers.set(key, await add(ctx, Supplier, { ...fields, active: true }, ctx.nowMs - 40 * 24 * HOUR));
  }
  const stock = new Map<string, StockRow>();
  for (const item of STOCK) {
    const id = await add(
      ctx,
      CanteenStockItem,
      {
        name: item.name,
        code: item.code,
        unit: item.unit,
        quantity_on_hand: 0,
        reorder_level: item.reorder_level,
        cost_per_unit: item.cost_per_unit,
        expiry_date: item.expiry_in_days === null ? null : shift(ctx.today, item.expiry_in_days),
        supplier_id: suppliers.get(item.supplier)!,
        active: true,
      },
      ctx.nowMs - 30 * 24 * HOUR,
    );
    stock.set(item.key, { id, key: item.key, name: item.name, target: item.target, cost: item.cost_per_unit });
  }
  return { stock, suppliers };
}

async function seedMenu(ctx: Context, stock: Map<string, StockRow>): Promise<Map<string, ItemInfo>> {
  const created = ctx.nowMs - 30 * 24 * HOUR;
  const categories = new Map<string, number>();
  for (const [index, name] of CATEGORIES.entries()) {
    categories.set(name, await add(ctx, FoodCategory, { name, sort_order: index, active: true }, created));
  }
  const items = new Map<string, ItemInfo>();
  const foods = new Map<string, { id: number; is_veg: boolean; allergens: string | null }>();
  for (const food of FOODS) {
    const id = await add(
      ctx,
      FoodItem,
      {
        category_id: categories.get(food.category)!,
        name: food.name,
        code: food.code,
        description: food.description,
        price: food.price,
        is_veg: food.is_veg,
        prep_minutes: food.prep_minutes,
        calories: food.calories,
        allergens: food.allergens,
        available: food.available ?? true,
        active: true,
      },
      created,
    );
    foods.set(food.name, { id, is_veg: food.is_veg, allergens: food.allergens });
    items.set(food.name, {
      id,
      isMeal: false,
      name: food.name,
      price: food.price,
      is_veg: food.is_veg,
      allergens: food.allergens,
    });
  }
  for (const recipe of RECIPES) {
    for (const [key, quantity] of recipe.lines) {
      await add(
        ctx,
        RecipeLine,
        { food_item_id: foods.get(recipe.food)!.id, stock_item_id: stock.get(key)!.id, quantity },
        created,
      );
    }
  }
  for (const meal of MEALS) {
    const id = await add(
      ctx,
      Meal,
      {
        name: meal.name,
        code: meal.code,
        kind: meal.kind,
        description: meal.description,
        price: meal.price,
        active: true,
      },
      created,
    );
    const parts = meal.items.map(([name]) => foods.get(name)!);
    for (const [name, quantity] of meal.items) {
      await add(ctx, MealItem, { meal_id: id, food_item_id: foods.get(name)!.id, quantity }, created);
    }
    const allergens = [...new Set(parts.flatMap((part) => (part.allergens ? part.allergens.split(',') : [])))];
    items.set(meal.name, {
      id,
      isMeal: true,
      name: meal.name,
      price: meal.price,
      is_veg: parts.every((part) => part.is_veg),
      allergens: allergens.length ? allergens.join(',') : null,
    });
  }
  return items;
}

async function seedStaff(ctx: Context): Promise<number[]> {
  const ids: number[] = [];
  for (const [staffIndex, person] of CANTEEN_STAFF.entries()) {
    const id = await add(
      ctx,
      CanteenStaff,
      {
        name: person.name,
        mobile: person.mobile,
        role: person.role,
        joined_on: shift(ctx.today, -person.joined_days_ago),
        daily_wage: person.daily_wage,
        status: 'active',
        address: person.address,
      },
      ctx.nowMs - 60 * 24 * HOUR,
    );
    ids.push(id);
    for (let offset = -6; offset <= 0; offset += 1) {
      const date = shift(ctx.today, offset);
      const status = ATTENDANCE_CODES[person.pattern[offset + 6]!]!;
      const working = status === 'present' || status === 'half_day';
      const inMinutes = 390 + ((staffIndex * 7 + (offset + 6) * 3) % 25);
      const outMinutes = status === 'half_day' ? 750 : 960 + ((staffIndex * 5 + (offset + 6) * 4) % 30);
      const checkIn = working ? atDay(date, clockText(inMinutes)) : null;
      const checkOut = working && offset < 0 ? atDay(date, clockText(outMinutes)) : null;
      await add(
        ctx,
        CanteenStaffAttendance,
        {
          canteen_staff_id: id,
          attendance_date: date,
          status,
          check_in_at: checkIn === null ? null : new Date(offset === 0 ? live(ctx, checkIn) : checkIn),
          check_out_at: checkOut === null ? null : new Date(checkOut),
          note: ABSENCE_NOTES[status] ?? null,
        },
        offset === 0 ? live(ctx, atDay(date, '08:00')) : atDay(date, '08:00'),
      );
    }
  }
  return ids;
}

interface BatchPlan {
  id: number;
  completedAt: number;
  lines: { stock_item_id: number; quantity: number }[];
}

interface SupplyPlan {
  events: LedgerEvent<{
    kind: StockMovementKind;
    unit_cost: number | null;
    reference_type: string | null;
    reference_id: number | null;
    note: string;
  }>[];
}

async function seedSupply(
  ctx: Context,
  stock: Map<string, StockRow>,
  suppliers: Map<string, number>,
  items: Map<string, ItemInfo>,
  cooks: number[],
): Promise<{ purchases: number; lines: number; batches: number; waste: number; movements: number }> {
  const plan: SupplyPlan = { events: [] };
  let seq = 0;
  const push = (stockId: number, at: number, delta: number, payload: SupplyPlan['events'][number]['payload']): void => {
    seq += 1;
    plan.events.push({ key: stockId, at, seq, delta, payload });
  };

  const recipeFor = new Map(RECIPES.map((recipe) => [recipe.food, recipe.lines]));
  const batches: BatchPlan[] = [];
  for (const batch of BATCHES) {
    const started = batch.start ? live(ctx, atDay(ctx.today, batch.start)) : null;
    const finished = batch.finish ? live(ctx, atDay(ctx.today, batch.finish), 60_000) : null;
    const id = await add(
      ctx,
      KitchenBatch,
      {
        batch_date: ctx.today,
        slot: batch.slot,
        food_item_id: items.get(batch.food)!.id,
        planned_quantity: batch.planned,
        prepared_quantity: batch.prepared,
        status: batch.status,
        cook_id: cooks[batch.cook]!,
        started_at: started === null ? null : new Date(started),
        completed_at: batch.status === 'done' && finished !== null ? new Date(finished) : null,
        note: batch.note,
      },
      live(ctx, atDay(ctx.today, '05:30')),
    );
    if (batch.status === 'done') {
      const lines = (recipeFor.get(batch.food) ?? []).map(([key, quantity]) => ({
        stock_item_id: stock.get(key)!.id,
        quantity: round3(quantity * batch.prepared),
      }));
      batches.push({ id, completedAt: finished!, lines });
      for (const line of lines) {
        push(line.stock_item_id, finished!, -line.quantity, {
          kind: 'issue',
          unit_cost: [...stock.values()].find((row) => row.id === line.stock_item_id)!.cost,
          reference_type: 'kitchen_batch',
          reference_id: id,
          note: 'Kitchen batch',
        });
      }
    }
  }

  let purchaseLines = 0;
  for (const purchase of PURCHASES) {
    const orderDate = shift(ctx.today, -purchase.days_ago);
    const created = atDay(orderDate, '10:00');
    const poId = await add(
      ctx,
      PurchaseOrder,
      {
        po_no: documentNo('PO', orderDate, 1),
        supplier_id: suppliers.get(purchase.supplier)!,
        order_date: orderDate,
        expected_date: shift(ctx.today, -purchase.expected_days_ago),
        status: purchase.status,
        total_amount: linesTotal(purchase.lines),
        note: purchase.note,
        received_at:
          purchase.status === 'received'
            ? new Date(atDay(shift(ctx.today, -PURCHASE_RECEIVED_DAYS_AGO.first), '11:30'))
            : null,
      },
      created,
    );
    const receivedDay =
      purchase.status === 'partial' ? PURCHASE_RECEIVED_DAYS_AGO.second : PURCHASE_RECEIVED_DAYS_AGO.first;
    for (const line of purchase.lines) {
      purchaseLines += 1;
      await add(
        ctx,
        PurchaseLine,
        {
          purchase_order_id: poId,
          stock_item_id: stock.get(line.item)!.id,
          quantity: line.quantity,
          unit_cost: line.unit_cost,
          received_quantity: line.received,
        },
        created,
      );
      if (line.received > 0) {
        push(
          stock.get(line.item)!.id,
          atDay(shift(ctx.today, -receivedDay), purchase.status === 'partial' ? '09:15' : '11:30'),
          line.received,
          {
            kind: 'purchase',
            unit_cost: line.unit_cost,
            reference_type: 'purchase',
            reference_id: poId,
            note: documentNo('PO', orderDate, 1),
          },
        );
      }
    }
  }

  for (const entry of WASTE) {
    const date = shift(ctx.today, -entry.days_ago);
    const at = atDay(date, '17:30');
    const stockRow = entry.stock ? stock.get(entry.stock)! : null;
    const food = entry.food ? items.get(entry.food)! : null;
    const id = await add(
      ctx,
      WasteLog,
      {
        waste_date: date,
        food_item_id: food?.id ?? null,
        stock_item_id: stockRow?.id ?? null,
        item_name: stockRow?.name ?? food?.name ?? entry.item_name ?? '',
        quantity: entry.quantity,
        unit: entry.unit,
        reason: entry.reason,
        cost: entry.cost,
        note: entry.note,
      },
      at,
    );
    if (stockRow) {
      push(stockRow.id, at, -entry.quantity, {
        kind: 'wastage',
        unit_cost: stockRow.cost,
        reference_type: 'waste',
        reference_id: id,
        note: entry.reason,
      });
    }
  }

  const openingAt = atDay(shift(ctx.today, -OPENING_DAYS_AGO), '10:00');
  for (const row of stock.values()) {
    const others = round3(
      plan.events.filter((event) => event.key === row.id).reduce((sum, event) => sum + event.delta, 0),
    );
    const opening = openingQuantity(row.target, others);
    if (opening > 0) {
      push(row.id, openingAt, opening, {
        kind: 'adjustment',
        unit_cost: row.cost,
        reference_type: null,
        reference_id: null,
        note: 'Opening stock',
      });
    }
  }

  const ledger = runLedger(plan.events, round3);
  for (const row of ledger.rows) {
    await add(
      ctx,
      CanteenStockMovement,
      {
        stock_item_id: row.key,
        kind: row.payload.kind,
        quantity: row.delta,
        balance_after: row.balance_after,
        unit_cost: row.payload.unit_cost,
        reference_type: row.payload.reference_type,
        reference_id: row.payload.reference_id,
        note: row.payload.note,
      },
      row.at,
    );
  }
  for (const [stockId, balance] of ledger.balances) {
    await ctx.manager.update(CanteenStockItem, { id: stockId }, { quantity_on_hand: balance });
  }
  return {
    purchases: PURCHASES.length,
    lines: purchaseLines,
    batches: BATCHES.length,
    waste: WASTE.length,
    movements: ledger.rows.length,
  };
}

interface DinerRow {
  index: number;
  id: number;
  seed: DinerSeed;
}

async function seedDiners(ctx: Context): Promise<DinerRow[]> {
  const students: { id: number }[] = await ctx.manager.query(
    `SELECT id FROM students WHERE school_id = $1 AND deleted_at IS NULL AND status = 'active' ORDER BY id`,
    [ctx.schoolId],
  );
  const teachers: { id: number }[] = await ctx.manager.query(
    `SELECT id FROM staff WHERE school_id = $1 AND deleted_at IS NULL AND status = 'active'
     ORDER BY (staff_type = 'teaching') DESC, id LIMIT $2`,
    [ctx.schoolId, DINERS.length - STUDENT_DINERS],
  );
  if (students.length < STUDENT_DINERS || teachers.length < DINERS.length - STUDENT_DINERS) {
    throw new Error('Canteen demo needs at least 14 students and 3 staff in the demo school');
  }
  const people = [
    ...Array.from({ length: STUDENT_DINERS }, (_, index) => ({
      student_id: students[Math.floor((index * students.length) / STUDENT_DINERS)]!.id,
      staff_id: null as number | null,
    })),
    ...teachers.map((teacher) => ({ student_id: null as number | null, staff_id: teacher.id })),
  ];
  const issuedAt = ctx.nowMs - 30 * 24 * HOUR;
  const rows: DinerRow[] = [];
  for (const [index, seed] of DINERS.entries()) {
    const person = people[index]!;
    const id = await add(
      ctx,
      CanteenDiner,
      {
        person_type: person.student_id ? 'student' : 'staff',
        student_id: person.student_id,
        staff_id: person.staff_id,
        card_no: `TMP${index}`,
        card_status: seed.card_status,
        card_version: 1,
        card_issued_at: new Date(issuedAt),
        wallet_balance: 0,
        daily_limit: seed.daily_limit,
        diet: seed.diet,
        allergies: seed.allergies,
        meal_slots: seed.meal_slots,
        status: seed.status,
        notes: seed.notes,
      },
      issuedAt,
    );
    await ctx.manager.update(CanteenDiner, { id }, { card_no: cardNoFor(id) });
    rows.push({ index, id, seed });
  }
  return rows;
}

async function seedTables(ctx: Context): Promise<number[]> {
  const ids: number[] = [];
  for (const [index, table] of TABLES.entries()) {
    const status = index === 0 ? 'occupied' : index === 1 ? 'cleaning' : 'free';
    ids.push(await add(ctx, CanteenTable, { ...table, status, active: true }, ctx.nowMs - 30 * 24 * HOUR));
  }
  return ids;
}

interface MenuEntry {
  date: string;
  slot: ServedSlot;
  item: ItemInfo;
  price: number | null;
  quantity_limit: number | null;
  sold: number;
}

interface PlannedLine {
  item: ItemInfo;
  unit_price: number;
  quantity: number;
}

interface PlannedOrder {
  seq: number;
  date: string;
  slot: ServedSlot;
  created: number;
  diner: DinerRow | null;
  customer: string | null;
  channel: OrderChannel;
  status: OrderStatus;
  lines: PlannedLine[];
  bill: Bill;
  mode: PaymentMode | null;
  refunded: boolean;
  counter_id: number;
  table_index: number | null;
  tableRole: 'seated' | 'completed' | null;
  note: string | null;
  ready_at: number | null;
  served_at: number | null;
  cancelled_at: number | null;
  cancel_reason: string | null;
  reference: string | null;
  id: number;
  order_no: string;
  token_no: number;
  token_label: string;
}

function buildMenu(items: Map<string, ItemInfo>, today: string): Map<string, MenuEntry[]> {
  const menu = new Map<string, MenuEntry[]>();
  for (let offset = -5; offset <= 6; offset += 1) {
    const date = shift(today, offset);
    const dayIndex = offset + 5;
    for (const slot of SERVED_SLOTS) {
      const rotating = MENU_ROTATING[slot][dayIndex % 2 === 1 ? 'odd' : 'even'];
      const names = [...new Set([...MENU_BASE[slot].foods, rotating, ...MENU_BASE[slot].meals])];
      menu.set(
        `${date}|${slot}`,
        names.map((name) => ({
          date,
          slot,
          item: items.get(name)!,
          price: priceOverride(name, dayIndex, offset),
          quantity_limit: quantityLimit(name, offset),
          sold: 0,
        })),
      );
    }
  }
  return menu;
}

function dinerAccepts(diner: DinerRow | null, item: ItemInfo): boolean {
  if (!diner) return true;
  if (diner.seed.diet === 'veg' && !item.is_veg) return false;
  return allergenWarnings(diner.seed.allergies, item.name, item.allergens).length === 0;
}

function pickLines(rng: Rng, entries: MenuEntry[], diner: DinerRow | null, countSold: boolean): PlannedLine[] {
  const eligible = entries.filter(
    (entry) =>
      dinerAccepts(diner, entry.item) && (entry.quantity_limit === null || entry.sold + 1 <= entry.quantity_limit),
  );
  if (eligible.length === 0) throw new Error('No menu item fits this diner');
  const wanted = Math.min(rng.between(1, 3), eligible.length);
  const pool = [...eligible];
  const lines: PlannedLine[] = [];
  for (let index = 0; index < wanted; index += 1) {
    const entry = pool.splice(rng.int(pool.length), 1)[0]!;
    let quantity = rng.chance(0.25) ? 2 : 1;
    if (entry.quantity_limit !== null && entry.sold + quantity > entry.quantity_limit) quantity = 1;
    if (countSold) entry.sold += quantity;
    lines.push({ item: entry.item, unit_price: entry.price ?? entry.item.price, quantity });
  }
  return lines;
}

function currentSlot(ctx: Context): ServedSlot {
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: ctx.timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ctx.nowMs));
  const slot = slotAt(clock);
  return slot === 'dinner' ? 'snacks' : slot;
}

interface Planning {
  orders: PlannedOrder[];
  menu: Map<string, MenuEntry[]>;
}

function planOrders(
  ctx: Context,
  items: Map<string, ItemInfo>,
  diners: DinerRow[],
  counters: number[],
  tables: number[],
): Planning {
  const menu = buildMenu(items, ctx.today);
  const orders: PlannedOrder[] = [];
  const spent = new Map<string, number>();
  const taxPercent = SETTINGS.tax_percent;
  let seq = 0;

  const chooseMode = (
    diner: DinerRow | null,
    date: string,
    total: number,
    fixed: PaymentMode | null | 'auto',
  ): PaymentMode | null => {
    let mode: PaymentMode | null;
    if (fixed !== 'auto') mode = fixed;
    else if (diner) mode = ctx.rng.chance(0.78) ? 'wallet' : ctx.rng.pick<PaymentMode>(['upi', 'cash']);
    else mode = ctx.rng.chance(0.6) ? 'cash' : 'upi';
    if (mode !== 'wallet' || !diner) return mode;
    const key = `${diner.index}|${date}`;
    const already = spent.get(key) ?? 0;
    if (dailyLimitRefusal(already, total, diner.seed.daily_limit)) return 'upi';
    spent.set(key, money(already + total));
    return mode;
  };

  const reference = (mode: PaymentMode | null): string | null =>
    mode === 'upi' ? `UPI${ctx.rng.between(100000000, 999999999)}` : null;

  for (let offset = -5; offset <= -1; offset += 1) {
    const date = shift(ctx.today, offset);
    const count = PAST_ORDERS_PER_DAY[offset + 5]!;
    const specs = Array.from({ length: count }, () => {
      let roll = ctx.rng.next();
      let slot = SLOT_WEIGHTS[SLOT_WEIGHTS.length - 1]![0];
      for (const [candidate, weight] of SLOT_WEIGHTS) {
        if (roll < weight) {
          slot = candidate;
          break;
        }
        roll -= weight;
      }
      const [from, to] = SLOT_WINDOWS[slot];
      return { slot, minute: ctx.rng.between(from, to), second: ctx.rng.int(60) };
    }).sort((a, b) => a.minute - b.minute || a.second - b.second);

    for (const [position, spec] of specs.entries()) {
      const cancelled = offset === -2 && position === 3;
      const candidates = diners.filter(
        (row) => offset <= row.seed.last_order_offset && slotAllowed(row.seed.meal_slots, spec.slot),
      );
      const diner = !cancelled && ctx.rng.chance(0.7) ? ctx.rng.pick(candidates) : null;
      const entries = menu.get(`${date}|${spec.slot}`)!;
      const lines = pickLines(ctx.rng, entries, diner, !cancelled);
      const bill = billFor(
        lines.map((line) => ({ unit_price: line.unit_price, quantity: line.quantity })),
        taxPercent,
      );
      const mode = chooseMode(diner, date, bill.total_amount, cancelled ? 'cash' : 'auto');
      const created = atDay(date, `${clockText(spec.minute)}`) + spec.second * 1000;
      const readyAt = created + ctx.rng.between(5, 10) * MINUTE;
      const servedAt = readyAt + ctx.rng.between(2, 5) * MINUTE;
      seq += 1;
      orders.push({
        seq,
        date,
        slot: spec.slot,
        created,
        diner,
        customer: diner ? null : ctx.rng.pick(WALK_IN_NAMES),
        channel: diner && ctx.rng.chance(0.12) ? 'preorder' : 'counter',
        status: cancelled ? 'cancelled' : 'served',
        lines,
        bill,
        mode,
        refunded: cancelled,
        counter_id: spec.slot === 'snacks' ? counters[1]! : counters[0]!,
        table_index: null,
        tableRole: null,
        note: ctx.rng.chance(0.1) ? ctx.rng.pick(ORDER_NOTES) : null,
        ready_at: cancelled ? null : readyAt,
        served_at: cancelled ? null : servedAt,
        cancelled_at: cancelled ? created + 5 * MINUTE : null,
        cancel_reason: cancelled ? CANCEL_REASONS.past : null,
        reference: reference(mode),
        id: 0,
        order_no: '',
        token_no: 0,
        token_label: '',
      });
    }
  }

  const slotNow = currentSlot(ctx);
  const todayEntries = menu.get(`${ctx.today}|${slotNow}`)!;
  for (const [position, spec] of TODAY_ORDERS.entries()) {
    const diner = spec.diner === null ? null : diners[spec.diner]!;
    const created = live(ctx, ctx.nowMs - spec.minutes_ago * MINUTE, (position + 1) * MINUTE);
    const cancelled = spec.status === 'cancelled';
    const lines = pickLines(ctx.rng, todayEntries, diner, !cancelled);
    const bill = billFor(
      lines.map((line) => ({ unit_price: line.unit_price, quantity: line.quantity })),
      taxPercent,
    );
    const mode = cancelled ? spec.mode : chooseMode(diner, ctx.today, bill.total_amount, spec.mode);
    const cap = (value: number): number => Math.min(value, ctx.nowMs - 1000);
    const hasReady = spec.status === 'ready' || spec.status === 'served';
    const readyAt = hasReady ? cap(created + (spec.status === 'ready' ? 6 : 8) * MINUTE) : null;
    seq += 1;
    orders.push({
      seq,
      date: ctx.today,
      slot: slotNow,
      created,
      diner,
      customer: diner ? null : (spec.customer ?? 'Visitor'),
      channel: spec.table ? 'table' : spec.status === 'placed' && diner ? 'preorder' : 'counter',
      status: spec.status,
      lines,
      bill,
      mode,
      refunded: spec.refunded ?? false,
      counter_id: slotNow === 'snacks' ? counters[1]! : counters[0]!,
      table_index: spec.table === 'seated' ? 0 : spec.table === 'completed' ? 1 : null,
      tableRole: spec.table ?? null,
      note: spec.note ?? null,
      ready_at: readyAt,
      served_at: spec.status === 'served' && readyAt !== null ? cap(readyAt + 4 * MINUTE) : null,
      cancelled_at: cancelled ? cap(created + 4 * MINUTE) : null,
      cancel_reason: cancelled ? CANCEL_REASONS.today : null,
      reference: reference(mode),
      id: 0,
      order_no: '',
      token_no: 0,
      token_label: '',
    });
  }

  orders.sort((a, b) => a.created - b.created || a.seq - b.seq);
  const perDay = new Map<string, number>();
  for (const order of orders) {
    const serial = (perDay.get(order.date) ?? 0) + 1;
    perDay.set(order.date, serial);
    order.order_no = documentNo('ORD', order.date, serial);
    order.token_no = serial;
    order.token_label = tokenLabel(SETTINGS.token_prefix, serial);
    if (order.table_index !== null) order.table_index = tables[order.table_index]!;
  }
  return { orders, menu };
}

interface PaymentPlan {
  order: PlannedOrder;
  at: number;
  amount: number;
  is_refund: boolean;
}

async function persistSales(
  ctx: Context,
  planning: Planning,
  diners: DinerRow[],
  tables: number[],
): Promise<{ orders: number; items: number; payments: number; wallet: number; bookings: number; menu: number }> {
  const { orders, menu } = planning;
  let itemCount = 0;
  for (const order of orders) {
    const refundedOrPaid = order.mode !== null;
    order.id = await add(
      ctx,
      CanteenOrder,
      {
        order_no: order.order_no,
        token_no: order.token_no,
        token_label: order.token_label,
        order_date: order.date,
        slot: order.slot,
        diner_id: order.diner?.id ?? null,
        customer_name: order.customer,
        channel: order.channel,
        status: order.status,
        subtotal: order.bill.subtotal,
        tax_amount: order.bill.tax_amount,
        discount_amount: order.bill.discount_amount,
        total_amount: order.bill.total_amount,
        paid_amount: refundedOrPaid && !order.refunded ? order.bill.total_amount : 0,
        payment_status: order.refunded ? 'refunded' : refundedOrPaid ? 'paid' : 'unpaid',
        counter_id: order.counter_id,
        table_id: order.table_index,
        note: order.note,
        ready_at: order.ready_at === null ? null : new Date(order.ready_at),
        served_at: order.served_at === null ? null : new Date(order.served_at),
        cancelled_at: order.cancelled_at === null ? null : new Date(order.cancelled_at),
        cancel_reason: order.cancel_reason,
      },
      order.created,
    );
    for (const line of order.lines) {
      itemCount += 1;
      await add(
        ctx,
        CanteenOrderItem,
        {
          order_id: order.id,
          food_item_id: line.item.isMeal ? null : line.item.id,
          meal_id: line.item.isMeal ? line.item.id : null,
          name: line.item.name,
          unit_price: line.unit_price,
          quantity: line.quantity,
          line_total: lineTotal(line.unit_price, line.quantity),
        },
        order.created,
      );
    }
  }

  const payments: PaymentPlan[] = [];
  const walletEvents: LedgerEvent<{
    kind: WalletKind;
    order_id: number | null;
    mode: TopupMode | null;
    reference: string | null;
    note: string;
  }>[] = [];
  let walletSeq = 0;
  const pushWallet = (
    diner: DinerRow,
    at: number,
    delta: number,
    payload: (typeof walletEvents)[number]['payload'],
  ): void => {
    walletSeq += 1;
    walletEvents.push({ key: diner.id, at, seq: walletSeq, delta, payload });
  };
  for (const order of orders) {
    if (order.mode === null) continue;
    const paidAt = order.created + 20_000;
    payments.push({ order, at: paidAt, amount: order.bill.total_amount, is_refund: false });
    if (order.mode === 'wallet' && order.diner) {
      pushWallet(order.diner, paidAt, -order.bill.total_amount, {
        kind: 'purchase',
        order_id: order.id,
        mode: null,
        reference: null,
        note: `Order ${order.order_no}`,
      });
    }
    if (order.refunded) {
      const refundAt = (order.cancelled_at ?? order.created) + 20_000;
      payments.push({ order, at: refundAt, amount: -order.bill.total_amount, is_refund: true });
      if (order.mode === 'wallet' && order.diner) {
        pushWallet(order.diner, refundAt, order.bill.total_amount, {
          kind: 'refund',
          order_id: order.id,
          mode: null,
          reference: null,
          note: `Refund for order ${order.order_no}: ${order.cancel_reason}`,
        });
      }
    }
  }

  const firstTopupAt = atDay(shift(ctx.today, -7), '09:00');
  const secondTopupAt = atDay(shift(ctx.today, -3), '08:30');
  for (const diner of diners) {
    const mine = walletEvents.filter((event) => event.key === diner.id);
    const net = money(-mine.reduce((sum, event) => sum + event.delta, 0));
    let running = 0;
    let peak = 0;
    for (const event of [...mine].sort((a, b) => a.at - b.at || a.seq - b.seq)) {
      running = money(running - event.delta);
      peak = Math.max(peak, running);
    }
    const total = topupTotal(Math.max(net, peak), diner.seed.min_final, diner.seed.step);
    if (total <= 0) continue;
    const before = money(
      -mine.filter((event) => event.at < secondTopupAt).reduce((sum, event) => sum + event.delta, 0),
    );
    const [first, second] = splitTopup(total, before);
    const firstMode = TOPUP_MODE_CYCLE[diner.index % TOPUP_MODE_CYCLE.length]!;
    pushWallet(diner, firstTopupAt, first, {
      kind: 'topup',
      order_id: null,
      mode: firstMode,
      reference: firstMode === 'upi' ? `UPI${100000000 + diner.index * 7919}` : null,
      note: 'Meal card top-up',
    });
    if (second > 0) {
      pushWallet(diner, secondTopupAt, second, {
        kind: 'topup',
        order_id: null,
        mode: diner.index % 2 === 0 ? 'upi' : 'cash',
        reference: diner.index % 2 === 0 ? `UPI${200000000 + diner.index * 6131}` : null,
        note: 'Meal card top-up',
      });
    }
  }

  const ledger = runLedger(walletEvents, money);
  for (const row of ledger.rows) {
    await add(
      ctx,
      WalletTransaction,
      {
        diner_id: row.key,
        kind: row.payload.kind,
        amount: row.delta,
        balance_after: row.balance_after,
        mode: row.payload.mode,
        reference: row.payload.reference,
        order_id: row.payload.order_id,
        note: row.payload.note,
      },
      row.at,
    );
  }
  for (const [dinerId, balance] of ledger.balances) {
    await ctx.manager.update(CanteenDiner, { id: dinerId }, { wallet_balance: balance });
  }

  payments.sort((a, b) => a.at - b.at);
  const receiptCount = new Map<string, number>();
  const receiptOf = new Map<number, string>();
  for (const payment of payments) {
    const date = todayIn(ctx.timeZone, new Date(payment.at));
    const serial = (receiptCount.get(date) ?? 0) + 1;
    receiptCount.set(date, serial);
    const receipt = documentNo('RCP', date, serial);
    if (!payment.is_refund) receiptOf.set(payment.order.id, receipt);
    await add(
      ctx,
      CanteenPayment,
      {
        order_id: payment.order.id,
        receipt_no: receipt,
        mode: payment.order.mode!,
        amount: payment.amount,
        reference: payment.is_refund ? (receiptOf.get(payment.order.id) ?? null) : payment.order.reference,
        is_refund: payment.is_refund,
      },
      payment.at,
    );
  }

  const bookingFor = (role: 'seated' | 'completed') => orders.find((order) => order.tableRole === role)!;
  const seated = bookingFor('seated');
  const completed = bookingFor('completed');
  const slotNow = currentSlot(ctx);
  const bookings = [
    {
      table_id: tables[1]!,
      booking_date: ctx.today,
      slot: slotNow,
      party_size: 2,
      diner_id: completed.diner?.id ?? null,
      guest_name: null,
      status: 'completed' as const,
      seated_at: new Date(completed.created),
      released_at: new Date(live(ctx, (completed.served_at ?? completed.created) + 20 * MINUTE)),
      order_id: completed.id,
      at: completed.created - 10 * MINUTE,
    },
    {
      table_id: tables[0]!,
      booking_date: ctx.today,
      slot: slotNow,
      party_size: 3,
      diner_id: seated.diner?.id ?? null,
      guest_name: null,
      status: 'seated' as const,
      seated_at: new Date(seated.created),
      released_at: null,
      order_id: seated.id,
      at: seated.created - 15 * MINUTE,
    },
    {
      table_id: tables[3]!,
      booking_date: ctx.today,
      slot: 'snacks' as const,
      party_size: 5,
      diner_id: null,
      guest_name: 'Mr. Selvaraj (parent visit)',
      status: 'reserved' as const,
      seated_at: null,
      released_at: null,
      order_id: null,
      at: live(ctx, ctx.nowMs - 3 * HOUR),
    },
    {
      table_id: tables[2]!,
      booking_date: shift(ctx.today, 1),
      slot: 'lunch' as const,
      party_size: 6,
      diner_id: null,
      guest_name: 'Staff meeting lunch',
      status: 'reserved' as const,
      seated_at: null,
      released_at: null,
      order_id: null,
      at: live(ctx, ctx.nowMs - 5 * HOUR),
    },
  ];
  for (const { at, ...booking } of bookings) {
    await add(ctx, TableBooking, booking, at);
  }

  let menuRows = 0;
  for (const entries of menu.values()) {
    for (const entry of entries) {
      menuRows += 1;
      await add(
        ctx,
        DailyMenuEntry,
        {
          menu_date: entry.date,
          slot: entry.slot,
          food_item_id: entry.item.isMeal ? null : entry.item.id,
          meal_id: entry.item.isMeal ? entry.item.id : null,
          price: entry.price,
          quantity_limit: entry.quantity_limit,
          sold_quantity: entry.sold,
          active: true,
        },
        Math.min(atDay(shift(entry.date, -1), '18:00'), ctx.nowMs - MINUTE),
      );
    }
  }

  return {
    orders: orders.length,
    items: itemCount,
    payments: payments.length,
    wallet: ledger.rows.length,
    bookings: bookings.length,
    menu: menuRows,
  };
}

async function seedFeedback(ctx: Context, orders: PlannedOrder[], diners: DinerRow[]): Promise<number> {
  for (const [index, entry] of FEEDBACK.entries()) {
    const diner = entry.diner === null ? null : diners[entry.diner]!;
    const lastOrder = diner
      ? orders.filter((order) => order.diner?.id === diner.id && order.status === 'served').pop()
      : undefined;
    const created = atDay(shift(ctx.today, -entry.days_ago), '14:10') + index * MINUTE;
    const resolvedAt =
      entry.resolve_after_hours === null
        ? null
        : Math.min(created + entry.resolve_after_hours * HOUR, ctx.nowMs - MINUTE);
    await add(
      ctx,
      CanteenFeedback,
      {
        kind: entry.kind,
        category: entry.category,
        rating: entry.rating,
        subject: entry.subject,
        message: entry.message,
        diner_id: diner?.id ?? null,
        order_id: lastOrder?.id ?? null,
        status: entry.status,
        resolution: entry.resolution,
        resolved_at: resolvedAt === null ? null : new Date(resolvedAt),
        resolved_by: resolvedAt === null ? null : ctx.admin,
      },
      created,
    );
  }
  return FEEDBACK.length;
}

export async function seedDemoCanteen(manager: EntityManager, school: School): Promise<void> {
  if (await manager.exists(FoodCategory, { where: { school_id: school.id } })) {
    console.log('Canteen   kept');
    return;
  }
  const timeZone = school.timezone || 'Asia/Kolkata';
  const nowMs = Date.now();
  const today = todayIn(timeZone, new Date(nowMs));
  const admin = await manager.findOneByOrFail(User, { mobile: '9876543210', deleted_at: IsNull() });
  const ctx: Context = {
    manager,
    schoolId: school.id,
    admin: admin.id,
    timeZone,
    today,
    nowMs,
    dayStartMs: atDay(today, '00:00'),
    rng: seededRng(SEED_VALUE),
  };

  const counters = await seedSettings(ctx);
  const { stock, suppliers } = await seedStock(ctx);
  const items = await seedMenu(ctx, stock);
  const staff = await seedStaff(ctx);
  const cooks = [0, staff[1]!, staff[2]!];
  const supply = await seedSupply(ctx, stock, suppliers, items, cooks);
  const diners = await seedDiners(ctx);
  const tables = await seedTables(ctx);
  const planning = planOrders(ctx, items, diners, counters, tables);
  const sales = await persistSales(ctx, planning, diners, tables);
  const feedback = await seedFeedback(ctx, planning.orders, diners);

  console.log(
    `Canteen   ${school.code}  ${CATEGORIES.length} categories, ${FOODS.length} items, ${MEALS.length} combos, ` +
      `${stock.size} stock items, ${supply.purchases} purchase orders, ${diners.length} diners, ` +
      `${sales.orders} orders, ${sales.wallet} wallet entries, ${sales.payments} payments, ` +
      `${supply.batches} batches, ${tables.length} tables, ${supply.waste} waste logs, ` +
      `${staff.length} staff, ${feedback} feedback: created`,
  );
}
