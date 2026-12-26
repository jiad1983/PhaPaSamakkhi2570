import type { Timestamp } from 'firebase/firestore';
import {
  EXPENSE_CATEGORIES,
  getCategoryMeta,
  INCOME_CATEGORIES,
  type IncomeCategory,
  type LedgerTransaction,
  type TransactionCategory,
} from '../types/ledger';

export function formatBaht(amount: number, showDecimal = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: showDecimal ? 2 : safe % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('th-TH').format(value);
}

export function formatThaiDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimestampTime(ts: Timestamp | null | undefined): string {
  if (!ts) return 'กำลังบันทึก...';
  try {
    const dt = ts.toDate();
    return dt.toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
}

export function formatTimestampDateTime(ts: Timestamp | null | undefined): string {
  if (!ts) return '-';
  try {
    const dt = ts.toDate();
    return dt.toLocaleString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
}

export interface LedgerSummary {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  incomeCount: number;
  expenseCount: number;
  totalCount: number;
  cashIncome: number;
  transferIncome: number;
  cashExpense: number;
  transferExpense: number;
  netCash: number;
  netTransfer: number;
  byIncomeCategory: Record<IncomeCategory, { amount: number; count: number }>;
  byCategory: Record<TransactionCategory, { amount: number; count: number }>;
  byGroup: Array<{ groupRef: string; category: TransactionCategory; amount: number; count: number }>;
  byStation: Array<{ stationLabel: string; income: number; expense: number; count: number }>;
  byRecorder: Array<{ uid: string; name: string; income: number; expense: number; count: number }>;
}

export function computeLedgerSummary(transactions: LedgerTransaction[]): LedgerSummary {
  const byIncomeCategory: Record<IncomeCategory, { amount: number; count: number }> = {
    sai: { amount: 0, count: 0 },
    khru: { amount: 0, count: 0 },
    general: { amount: 0, count: 0 },
    online: { amount: 0, count: 0 },
  };

  const byCategory: Record<TransactionCategory, { amount: number; count: number }> = {
    sai: { amount: 0, count: 0 },
    khru: { amount: 0, count: 0 },
    general: { amount: 0, count: 0 },
    online: { amount: 0, count: 0 },
    expense_food: { amount: 0, count: 0 },
    expense_equipment: { amount: 0, count: 0 },
    expense_offering: { amount: 0, count: 0 },
    expense_transport: { amount: 0, count: 0 },
    expense_print: { amount: 0, count: 0 },
    expense_other: { amount: 0, count: 0 },
  };

  const groupMap = new Map<string, { groupRef: string; category: TransactionCategory; amount: number; count: number }>();
  const stationMap = new Map<string, { stationLabel: string; income: number; expense: number; count: number }>();
  const recorderMap = new Map<string, { uid: string; name: string; income: number; expense: number; count: number }>();

  let totalIncome = 0;
  let totalExpense = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  let cashIncome = 0;
  let transferIncome = 0;
  let cashExpense = 0;
  let transferExpense = 0;

  for (const tx of transactions) {
    if (tx.type === 'income') {
      totalIncome += tx.amount;
      incomeCount += 1;
      if (tx.paymentMethod === 'cash') cashIncome += tx.amount;
      else transferIncome += tx.amount;

      if (tx.category in byIncomeCategory) {
        byIncomeCategory[tx.category as IncomeCategory].amount += tx.amount;
        byIncomeCategory[tx.category as IncomeCategory].count += 1;
      }
    } else {
      totalExpense += tx.amount;
      expenseCount += 1;
      if (tx.paymentMethod === 'cash') cashExpense += tx.amount;
      else transferExpense += tx.amount;
    }

    if (tx.category in byCategory) {
      byCategory[tx.category].amount += tx.amount;
      byCategory[tx.category].count += 1;
    }

    if (tx.type === 'income') {
      const label = tx.groupRef.trim() || tx.donorOrTitle.trim() || 'ไม่ระบุสาย/กลุ่ม';
      const key = `${tx.category}__${label}`;
      const existing = groupMap.get(key);
      if (existing) {
        existing.amount += tx.amount;
        existing.count += 1;
      } else {
        groupMap.set(key, { groupRef: label, category: tx.category, amount: tx.amount, count: 1 });
      }
    }

    const stLabel = tx.stationLabel.trim() || 'ไม่ระบุจุดบันทึก';
    const stEntry = stationMap.get(stLabel);
    if (stEntry) {
      if (tx.type === 'income') stEntry.income += tx.amount;
      else stEntry.expense += tx.amount;
      stEntry.count += 1;
    } else {
      stationMap.set(stLabel, {
        stationLabel: stLabel,
        income: tx.type === 'income' ? tx.amount : 0,
        expense: tx.type === 'expense' ? tx.amount : 0,
        count: 1,
      });
    }

    const recEntry = recorderMap.get(tx.createdByUid);
    if (recEntry) {
      if (tx.type === 'income') recEntry.income += tx.amount;
      else recEntry.expense += tx.amount;
      recEntry.count += 1;
    } else {
      recorderMap.set(tx.createdByUid, {
        uid: tx.createdByUid,
        name: tx.createdByName,
        income: tx.type === 'income' ? tx.amount : 0,
        expense: tx.type === 'expense' ? tx.amount : 0,
        count: 1,
      });
    }
  }

  return {
    totalIncome,
    totalExpense,
    netBalance: totalIncome - totalExpense,
    incomeCount,
    expenseCount,
    totalCount: transactions.length,
    cashIncome,
    transferIncome,
    cashExpense,
    transferExpense,
    netCash: cashIncome - cashExpense,
    netTransfer: transferIncome - transferExpense,
    byIncomeCategory,
    byCategory,
    byGroup: Array.from(groupMap.values()).sort((a, b) => b.amount - a.amount),
    byStation: Array.from(stationMap.values()).sort((a, b) => b.income + b.expense - (a.income + a.expense)),
    byRecorder: Array.from(recorderMap.values()).sort((a, b) => b.count - a.count),
  };
}

export function generateReceiptNo(yearBE: number): string {
  const suffix = Math.floor(1000 + Math.random() * 9000);
  const timeTag = Date.now().toString(36).slice(-3).toUpperCase();
  return `PP${yearBE}-${timeTag}${suffix}`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportTransactionsCsv(
  transactions: LedgerTransaction[],
  eventTitle: string,
  templeName: string,
): void {
  const headers = [
    'เลขที่อ้างอิง',
    'วันที่',
    'ประเภท',
    'หมวดหมู่',
    'ผู้บริจาค / รายการ',
    'สายผ้าป่า / ครุ / รายละเอียดกลุ่ม',
    'จำนวนเงิน (บาท)',
    'ช่องทาง',
    'จุดบันทึก',
    'ผู้บันทึก',
    'หมายเหตุ',
    'เวลาที่บันทึก',
  ];

  const rows = transactions.map((tx) => {
    const meta = getCategoryMeta(tx.category);
    return [
      tx.receiptNo,
      tx.eventDate,
      tx.type === 'income' ? 'รายรับ' : 'รายจ่าย',
      meta.label,
      tx.donorOrTitle,
      tx.groupRef,
      tx.amount,
      tx.paymentMethod === 'cash' ? 'เงินสด' : 'โอนเงิน',
      tx.stationLabel,
      tx.createdByName,
      tx.note,
      formatTimestampDateTime(tx.createdAt),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const summary = computeLedgerSummary(transactions);
  const footerRows = [
    '',
    ['สรุปยอดรวม', eventTitle, templeName].map(escapeCsvCell).join(','),
    ['รายรับรวม (บาท)', summary.totalIncome].map(escapeCsvCell).join(','),
    ...INCOME_CATEGORIES.map((c) =>
      [c.label, summary.byIncomeCategory[c.id as IncomeCategory].amount].map(escapeCsvCell).join(','),
    ),
    ['รายจ่ายรวม (บาท)', summary.totalExpense].map(escapeCsvCell).join(','),
    ...EXPENSE_CATEGORIES.filter((c) => summary.byCategory[c.id].amount > 0).map((c) =>
      [c.label, summary.byCategory[c.id].amount].map(escapeCsvCell).join(','),
    ),
    ['คงเหลือสุทธิ (บาท)', summary.netBalance].map(escapeCsvCell).join(','),
    ['เงินสดสุทธิ (บาท)', summary.netCash].map(escapeCsvCell).join(','),
    ['เงินโอนสุทธิ (บาท)', summary.netTransfer].map(escapeCsvCell).join(','),
  ];

  const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows, ...footerRows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `บัญชีผ้าป่า_วัดประทุมวัน_${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function normalizeCommitteeCode(code: string): string {
  return code.trim().replace(/\s+/g, '').toUpperCase();
}

export function generateCommitteeCode(): string {
  const bytes = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    return String(100000 + (bytes[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function hashCommitteeCode(eventId: string, rawCode: string): Promise<string> {
  const normalized = normalizeCommitteeCode(rawCode);
  const input = `${eventId}::wat-prathumwan::${normalized}`;
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const THAI_DIGITS = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const THAI_POSITIONS = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];

function readThaiUnderMillion(num: number, forceEtForOne: boolean): string {
  const s = String(num);
  const len = s.length;
  let out = '';
  for (let i = 0; i < len; i++) {
    const d = Number(s[i]);
    if (d === 0) continue;
    const pos = len - i - 1;
    if (pos === 1 && d === 1) {
      out += 'สิบ';
    } else if (pos === 1 && d === 2) {
      out += 'ยี่สิบ';
    } else if (pos === 0 && d === 1 && (len > 1 || forceEtForOne)) {
      out += 'เอ็ด';
    } else {
      out += THAI_DIGITS[d] + THAI_POSITIONS[pos];
    }
  }
  return out;
}

function readThaiInt(num: number): string {
  if (num === 0) return 'ศูนย์';
  if (num >= 1_000_000) {
    const millions = Math.floor(num / 1_000_000);
    const rest = num % 1_000_000;
    return readThaiInt(millions) + 'ล้าน' + (rest > 0 ? readThaiUnderMillion(rest, true) : '');
  }
  return readThaiUnderMillion(num, false);
}

export function toThaiBahtText(amount: number): string {
  if (!Number.isFinite(amount)) return '';
  const sign = amount < 0 ? 'ลบ' : '';
  const totalSatang = Math.round(Math.abs(amount) * 100);
  const baht = Math.floor(totalSatang / 100);
  const satang = totalSatang % 100;
  if (baht === 0 && satang === 0) return 'ศูนย์บาทถ้วน';
  if (baht === 0) return `${sign}${readThaiInt(satang)}สตางค์`;
  if (satang === 0) return `${sign}${readThaiInt(baht)}บาทถ้วน`;
  return `${sign}${readThaiInt(baht)}บาท${readThaiInt(satang)}สตางค์`;
}


