import type { Timestamp } from 'firebase/firestore';

export const ADMIN_EMAIL = 'jiad_1983@hotmail.com';
export const DEFAULT_EVENT_ID = 'wat-prathumwan-2569';

// Verbatim synced with firebase-blueprint.json & firestore.rules
export const VALIDATION = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  eventDatePattern: /^\d{4}-\d{2}-\d{2}$/,
  idMaxLength: 128,
  emailMaxLength: 160,
  displayNameMaxLength: 80,
  stationLabelMaxLength: 60,
  eventTitleMaxLength: 140,
  templeNameMaxLength: 120,
  locationMaxLength: 200,
  donorOrTitleMaxLength: 140,
  groupRefMaxLength: 80,
  noteMaxLength: 280,
  receiptNoMaxLength: 32,
  plainCodeMinLength: 4,
  plainCodeMaxLength: 24,
  maxAmount: 50_000_000,
  maxTargetAmount: 100_000_000,
  minYearBE: 2500,
  maxYearBE: 2700,
} as const;

export type TransactionType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'transfer';
export type IncomeCategory = 'sai' | 'khru' | 'general' | 'online';
export type ExpenseCategory =
  | 'expense_food'
  | 'expense_equipment'
  | 'expense_offering'
  | 'expense_transport'
  | 'expense_print'
  | 'expense_other';
export type TransactionCategory = IncomeCategory | ExpenseCategory;

export type MemberRole = 'admin' | 'recorder';
export type MemberStatus = 'active' | 'pending' | 'revoked';
export type AccessCodeStatus = 'active' | 'revoked';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  stationLabel: string;
  updatedAt: Timestamp | null;
}

export interface PhaPaEvent {
  id: string;
  title: string;
  templeName: string;
  location: string;
  yearBE: number;
  targetAmount: number;
  openCommitteeJoin: boolean;
  createdByUid: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CommitteeMember {
  uid: string;
  displayName: string;
  stationLabel: string;
  role: MemberRole;
  status: MemberStatus;
  joinedAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AccessCodeRecord {
  codeHash: string;
  displayName: string;
  stationLabel: string;
  status: AccessCodeStatus;
  createdByUid: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AdminCodeRecord {
  codeHash: string;
  plainCode: string;
  displayName: string;
  stationLabel: string;
  status: AccessCodeStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface RecorderSession {
  uid: string;
  codeHash: string;
  displayName: string;
  stationLabel: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface LedgerTransaction {
  id: string;
  type: TransactionType;
  category: TransactionCategory;
  amount: number;
  donorOrTitle: string;
  groupRef: string;
  paymentMethod: PaymentMethod;
  stationLabel: string;
  note: string;
  receiptNo: string;
  eventDate: string;
  createdByUid: string;
  createdByName: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CategoryMeta {
  id: TransactionCategory;
  type: TransactionType;
  label: string;
  shortLabel: string;
  description: string;
  donorPlaceholder: string;
  groupLabel: string;
  groupPlaceholder: string;
  defaultPayment: PaymentMethod;
  shortcut: string;
  barColor: string;
}

export const INCOME_CATEGORIES: CategoryMeta[] = [
  {
    id: 'sai',
    type: 'income',
    label: 'รายรับผ้าป่าสาย',
    shortLabel: 'ผ้าป่าสาย',
    description: 'ยอดรวบรวมจากซองผ้าป่าตามสาย ประธานสาย หรือหมู่บ้าน',
    donorPlaceholder: 'เช่น สายที่ 1 บ้านตะกุย · คุณสมชาย ใจดี (ประธานสาย)',
    groupLabel: 'ชื่อผู้บริจาค / เจ้าภาพ / ชื่อสาย / หมู่บ้าน / ประธานสาย',
    groupPlaceholder: 'เช่น สายที่ 1 บ้านตะกุย · คุณสมชาย ใจดี',
    defaultPayment: 'cash',
    shortcut: '1',
    barColor: '#0F5C4E',
  },
  {
    id: 'khru',
    type: 'income',
    label: 'รายรับผ้าป่าครุ',
    shortLabel: 'ผ้าป่าครุ',
    description: 'ยอดจากถังผ้าป่า / ครุผ้าป่า หรือคณะศรัทธาถือครุ',
    donorPlaceholder: 'เช่น ครุที่ 05 คุ้มเหนือ · คณะแม่บ้านบ้านตะกุย',
    groupLabel: 'ชื่อผู้บริจาค / เจ้าภาพ / หมายเลขครุ / คุ้ม / กลุ่ม',
    groupPlaceholder: 'เช่น ครุที่ 05 คุ้มเหนือ · คณะแม่บ้าน',
    defaultPayment: 'cash',
    shortcut: '2',
    barColor: '#A87A24',
  },
  {
    id: 'general',
    type: 'income',
    label: 'รายรับบริจาคทั่วไป',
    shortLabel: 'บริจาคทั่วไป',
    description: 'ผู้มีจิตศรัทธาร่วมบริจาคหน้าศาลา ตู้บริจาค หรือไม่ระบุสาย',
    donorPlaceholder: 'เช่น ผู้ไม่ประสงค์ออกนาม · ตู้หน้าศาลา',
    groupLabel: 'ชื่อผู้บริจาค / เจ้าภาพ / จุดรับบริจาค',
    groupPlaceholder: 'เช่น ตู้หน้าศาลาการเปรียญ',
    defaultPayment: 'cash',
    shortcut: '3',
    barColor: '#3B6E8C',
  },
  {
    id: 'online',
    type: 'income',
    label: 'รายรับผ้าป่าออนไลน์',
    shortLabel: 'ผ้าป่าออนไลน์',
    description: 'ยอดโอนผ่านบัญชีธนาคาร หรือสแกน QR พร้อมเพย์',
    donorPlaceholder: 'เช่น คุณวิภาดา สุขสันต์ · สลิป 14:22',
    groupLabel: 'ชื่อผู้โอน / เจ้าภาพ / เลขอ้างอิงสลิป / ธนาคาร',
    groupPlaceholder: 'เช่น กสิกรไทย / สลิป 14:22',
    defaultPayment: 'transfer',
    shortcut: '4',
    barColor: '#6B5294',
  },
];

export const EXPENSE_CATEGORIES: CategoryMeta[] = [
  {
    id: 'expense_food',
    type: 'expense',
    label: 'ค่าอาหาร / โรงทาน',
    shortLabel: 'อาหาร/โรงทาน',
    description: 'วัตถุดิบ น้ำดื่ม ถวายภัตตาหาร และอาหารเลี้ยงแขก',
    donorPlaceholder: 'เช่น ซื้อน้ำดื่ม 40 แพ็ค',
    groupLabel: 'ร้านค้า / ผู้เบิก',
    groupPlaceholder: 'เช่น ร้านป้าสมศรี',
    defaultPayment: 'cash',
    shortcut: '1',
    barColor: '#B42318',
  },
  {
    id: 'expense_equipment',
    type: 'expense',
    label: 'ค่าเต็นท์ / เครื่องเสียง',
    shortLabel: 'เต็นท์/เสียง',
    description: 'เช่าเต็นท์ เก้าอี้ เครื่องเสียง ไฟฟ้า และจัดสถานที่',
    donorPlaceholder: 'เช่น ค่าเช่าเต็นท์และเก้าอี้',
    groupLabel: 'ผู้ให้บริการ / ผู้เบิก',
    groupPlaceholder: 'เช่น ร้านศีขรภูมิซาวด์',
    defaultPayment: 'cash',
    shortcut: '2',
    barColor: '#C2410C',
  },
  {
    id: 'expense_offering',
    type: 'expense',
    label: 'ดอกไม้ / เครื่องไทยธรรม',
    shortLabel: 'ไทยธรรม/ดอกไม้',
    description: 'ผ้าไตร จตุปัจจัยไทยธรรม ดอกไม้ ธูปเทียน พุ่มผ้าป่า',
    donorPlaceholder: 'เช่น เครื่องไทยธรรมและผ้าไตร',
    groupLabel: 'ร้านค้า / ผู้เบิก',
    groupPlaceholder: 'เช่น ร้านสังฆภัณฑ์',
    defaultPayment: 'cash',
    shortcut: '3',
    barColor: '#B45309',
  },
  {
    id: 'expense_transport',
    type: 'expense',
    label: 'ค่าน้ำมัน / พาหนะ',
    shortLabel: 'เดินทาง/น้ำมัน',
    description: 'ค่าน้ำมันรถรับส่ง นิมนต์พระ และขนของ',
    donorPlaceholder: 'เช่น ค่าน้ำมันรถรับส่งพระ',
    groupLabel: 'ผู้เบิก / ทะเบียนรถ',
    groupPlaceholder: 'เช่น คุณอำนาจ',
    defaultPayment: 'cash',
    shortcut: '4',
    barColor: '#7C2D12',
  },
  {
    id: 'expense_print',
    type: 'expense',
    label: 'พิมพ์ซอง / ป้าย / อุปกรณ์',
    shortLabel: 'ซอง/ป้าย',
    description: 'ค่าพิมพ์ฎีกา ซองผ้าป่า ป้ายไวนิล ใบอนุโมทนา',
    donorPlaceholder: 'เช่น ค่าพิมพ์ซองผ้าป่า 1,000 ซอง',
    groupLabel: 'ร้านค้า / ผู้เบิก',
    groupPlaceholder: 'เช่น โรงพิมพ์ตรมไพร',
    defaultPayment: 'transfer',
    shortcut: '5',
    barColor: '#9F1239',
  },
  {
    id: 'expense_other',
    type: 'expense',
    label: 'รายจ่ายอื่นๆ',
    shortLabel: 'อื่นๆ',
    description: 'ค่าใช้จ่ายเบ็ดเตล็ดอื่นภายในงานผ้าป่า',
    donorPlaceholder: 'เช่น ค่าอุปกรณ์ทำความสะอาด',
    groupLabel: 'ผู้รับเงิน / ผู้เบิก',
    groupPlaceholder: 'เช่น คณะกรรมการจัดงาน',
    defaultPayment: 'cash',
    shortcut: '6',
    barColor: '#57534E',
  },
];

export const ALL_CATEGORIES: CategoryMeta[] = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];

export function getCategoryMeta(id: TransactionCategory): CategoryMeta {
  return ALL_CATEGORIES.find((c) => c.id === id) || INCOME_CATEGORIES[0];
}

export const STATION_PRESETS = [
  'โต๊ะรับซองหน้าศาลา',
  'จุดนับผ้าป่าสาย',
  'จุดรับผ้าป่าครุ',
  'โต๊ะรับบริจาคทั่วไป',
  'ฝ่ายการเงินออนไลน์',
  'ฝ่ายเบิกจ่ายกลาง',
] as const;

export const QUICK_AMOUNTS = [20, 50, 100, 500, 1000, 5000] as const;

export interface DenominationItem {
  key: string;
  value: number;
  label: string;
  unit: string;
  kind: 'banknote' | 'coin';
}

export const THAI_DENOMINATIONS: DenominationItem[] = [
  { key: 'b1000', value: 1000, label: '1,000 บาท', unit: 'ใบ', kind: 'banknote' },
  { key: 'b500', value: 500, label: '500 บาท', unit: 'ใบ', kind: 'banknote' },
  { key: 'b100', value: 100, label: '100 บาท', unit: 'ใบ', kind: 'banknote' },
  { key: 'b50', value: 50, label: '50 บาท', unit: 'ใบ', kind: 'banknote' },
  { key: 'b20', value: 20, label: '20 บาท', unit: 'ใบ', kind: 'banknote' },
  { key: 'c10', value: 10, label: '10 บาท', unit: 'เหรียญ', kind: 'coin' },
  { key: 'c5', value: 5, label: '5 บาท', unit: 'เหรียญ', kind: 'coin' },
  { key: 'c2', value: 2, label: '2 บาท', unit: 'เหรียญ', kind: 'coin' },
  { key: 'c1', value: 1, label: '1 บาท', unit: 'เหรียญ', kind: 'coin' },
  { key: 'c050', value: 0.5, label: '0.50 บาท', unit: 'เหรียญ', kind: 'coin' },
  { key: 'c025', value: 0.25, label: '0.25 บาท', unit: 'เหรียญ', kind: 'coin' },
];

export const DEFAULT_EVENT_META = {
  id: DEFAULT_EVENT_ID,
  title: 'งานผ้าป่าสามัคคี',
  templeName: 'วัดประทุมวัน (บ้านตะกุย)',
  location: 'ตำบลตรมไพร อำเภอศีขรภูมิ จังหวัดสุรินทร์',
  yearBE: 2569,
  targetAmount: 300_000,
  openCommitteeJoin: true,
};

export function clampStr(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateDocId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${random}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}
