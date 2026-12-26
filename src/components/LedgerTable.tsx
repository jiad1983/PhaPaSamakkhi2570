import { useMemo, useState } from 'react';
import { Download, Gift, HeartHandshake, Pencil, Printer, QrCode, Search, Trash2, Trees } from 'lucide-react';
import {
  ALL_CATEGORIES,
  getCategoryMeta,
  INCOME_CATEGORIES,
  type IncomeCategory,
  type LedgerTransaction,
  type PaymentMethod,
  type PhaPaEvent,
  type TransactionCategory,
  type TransactionType,
} from '../types/ledger';
import {
  exportTransactionsCsv,
  formatBaht,
  formatNumber,
  formatThaiDate,
  formatTimestampTime,
  toThaiBahtText,
} from '../lib/ledgerUtils';

interface LedgerTableProps {
  event: PhaPaEvent;
  transactions: LedgerTransaction[];
  currentUserUid: string;
  isAdmin: boolean;
  onEdit: (tx: LedgerTransaction) => void;
  onDelete: (tx: LedgerTransaction) => void;
}

export function LedgerTable({
  event,
  transactions,
  currentUserUid,
  isAdmin,
  onEdit,
  onDelete,
}: LedgerTableProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TransactionCategory>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMethod>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (paymentFilter !== 'all' && tx.paymentMethod !== paymentFilter) return false;
      if (!q) return true;
      return (
        tx.donorOrTitle.toLowerCase().includes(q) ||
        tx.groupRef.toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q) ||
        tx.receiptNo.toLowerCase().includes(q) ||
        tx.createdByName.toLowerCase().includes(q) ||
        tx.stationLabel.toLowerCase().includes(q)
      );
    });
  }, [transactions, search, typeFilter, categoryFilter, paymentFilter]);

  const filteredIncome = filtered.reduce((sum, tx) => (tx.type === 'income' ? sum + tx.amount : sum), 0);
  const filteredExpense = filtered.reduce((sum, tx) => (tx.type === 'expense' ? sum + tx.amount : sum), 0);
  const filteredIncomeCount = filtered.filter((tx) => tx.type === 'income').length;
  const filteredExpenseCount = filtered.filter((tx) => tx.type === 'expense').length;
  const filteredNet = Math.round((filteredIncome - filteredExpense) * 100) / 100;

  const filteredCashIncome = filtered.reduce(
    (sum, tx) => (tx.type === 'income' && tx.paymentMethod === 'cash' ? sum + tx.amount : sum),
    0,
  );
  const filteredCashExpense = filtered.reduce(
    (sum, tx) => (tx.type === 'expense' && tx.paymentMethod === 'cash' ? sum + tx.amount : sum),
    0,
  );
  const filteredTransferIncome = filtered.reduce(
    (sum, tx) => (tx.type === 'income' && tx.paymentMethod === 'transfer' ? sum + tx.amount : sum),
    0,
  );
  const filteredTransferExpense = filtered.reduce(
    (sum, tx) => (tx.type === 'expense' && tx.paymentMethod === 'transfer' ? sum + tx.amount : sum),
    0,
  );
  const filteredNetCash = Math.round((filteredCashIncome - filteredCashExpense) * 100) / 100;
  const filteredNetTransfer = Math.round((filteredTransferIncome - filteredTransferExpense) * 100) / 100;

  const activeFilterLabels: string[] = [];
  if (typeFilter === 'income') activeFilterLabels.push('เฉพาะรายรับ');
  if (typeFilter === 'expense') activeFilterLabels.push('เฉพาะรายจ่าย');
  if (categoryFilter !== 'all') activeFilterLabels.push(`หมวด: ${getCategoryMeta(categoryFilter).label}`);
  if (paymentFilter === 'cash') activeFilterLabels.push('ช่องทาง: เงินสด');
  if (paymentFilter === 'transfer') activeFilterLabels.push('ช่องทาง: โอนเงิน');
  if (search.trim()) activeFilterLabels.push(`คำค้น: "${search.trim()}"`);

  const hasFilters = activeFilterLabels.length > 0;
  const printedAt = new Date().toLocaleString('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  // Sort chronologically (oldest → newest) in printed archive ledger so reading order is official
  const printRows = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const dateCmp = (a.eventDate || '').localeCompare(b.eventDate || '');
      if (dateCmp !== 0) return dateCmp;
      const receiptCmp = (a.receiptNo || '').localeCompare(b.receiptNo || '');
      if (receiptCmp !== 0) return receiptCmp;
      return (a.id || '').localeCompare(b.id || '');
    });
  }, [filtered]);

  return (
    <div>
      {/* ===== SCREEN UI (interactive) ===== */}
      <div className="space-y-5 no-print">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1C1B18]">รายการทั้งหมด</h2>
            <p className="text-sm text-[#5C574E] mt-1">
              แสดง <span className="font-mono tabular-nums">{filtered.length}</span> จาก{' '}
              <span className="font-mono tabular-nums">{transactions.length}</span> รายการ · รายรับ{' '}
              <span className="font-mono tabular-nums text-[#0F6E4A]">{formatBaht(filteredIncome)}</span> · รายจ่าย{' '}
              <span className="font-mono tabular-nums text-[#B42318]">{formatBaht(filteredExpense)}</span> บาท
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportTransactionsCsv(filtered, event.title, event.templeName)}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-[#D1C9BA] bg-white hover:bg-[#F1EFEA] text-sm font-medium text-[#1C1B18] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {hasFilters ? 'ส่งออกรายการที่กรอง' : 'ส่งออก Excel (CSV)'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={filtered.length === 0}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0F5C4E] hover:bg-[#0B473C] text-sm font-medium text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Printer className="w-4 h-4" />
              {hasFilters ? 'พิมพ์รายการที่กรอง' : 'พิมพ์รายงานทั้งหมด'}
            </button>
          </div>
        </div>

      {/* Filters toolbar */}
      <div className="bg-white border border-[#E4DFD5] rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#787266] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              placeholder="ค้นหาชื่อผู้บริจาค, สายผ้าป่า, ครุ, เลขที่อ้างอิง, หรือชื่อกรรมการ..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-10 pl-10 pr-4 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] focus:bg-white focus:border-[#0F5C4E] text-sm text-[#1C1B18] placeholder:text-[#9A9385]"
            />
          </div>

          <div className="inline-flex p-1 bg-[#F1EFEA] rounded-lg shrink-0" role="group" aria-label="กรองประเภทรายการ">
            {[
              { id: 'all', label: 'ทั้งหมด' },
              { id: 'income', label: 'รายรับ' },
              { id: 'expense', label: 'รายจ่าย' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTypeFilter(item.id as 'all' | TransactionType);
                  setCategoryFilter('all');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === item.id
                    ? 'bg-white text-[#1C1B18] shadow-xs'
                    : 'text-[#5C574E] hover:text-[#1C1B18]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-[#1C1B18] border-[#1C1B18] text-white'
                : 'bg-[#F8F7F4] border-[#E4DFD5] text-[#5C574E] hover:text-[#1C1B18]'
            }`}
          >
            ทุกหมวด
          </button>
          {INCOME_CATEGORIES.map((cat) => {
            const id = cat.id as IncomeCategory;
            const iconProps = { className: 'w-3.5 h-3.5 shrink-0', 'aria-hidden': true as const };
            const icon =
              id === 'sai' ? (
                <Trees {...iconProps} />
              ) : id === 'khru' ? (
                <Gift {...iconProps} />
              ) : id === 'general' ? (
                <HeartHandshake {...iconProps} />
              ) : (
                <QrCode {...iconProps} />
              );
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setTypeFilter('income');
                  setCategoryFilter(cat.id);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                  categoryFilter === cat.id
                    ? 'bg-[#0F5C4E] border-[#0F5C4E] text-white'
                    : 'bg-[#F8F7F4] border-[#E4DFD5] text-[#5C574E] hover:text-[#1C1B18]'
                }`}
              >
                {icon}
                <span>{cat.shortLabel}</span>
              </button>
            );
          })}

          <div className="ml-auto flex items-center gap-2">
            <select
              aria-label="เลือกหมวดหมู่"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | TransactionCategory)}
              className="h-9 px-2.5 rounded-md border border-[#E4DFD5] bg-[#F8F7F4] text-xs text-[#1C1B18]"
            >
              <option value="all">หมวดหมู่ทั้งหมด</option>
              {ALL_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.type === 'income' ? 'รายรับ · ' : 'รายจ่าย · '}
                  {c.label}
                </option>
              ))}
            </select>

            <select
              aria-label="เลือกช่องทาง"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as 'all' | PaymentMethod)}
              className="h-9 px-2.5 rounded-md border border-[#E4DFD5] bg-[#F8F7F4] text-xs text-[#1C1B18]"
            >
              <option value="all">ทุกช่องทาง</option>
              <option value="cash">เงินสด</option>
              <option value="transfer">โอนเงิน</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E4DFD5] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#1C1B18]">ไม่พบรายการที่ตรงกับเงื่อนไข</p>
            <p className="text-xs text-[#787266] mt-1">ลองเปลี่ยนคำค้นหาหรือล้างตัวกรองเพื่อดูรายการทั้งหมด</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4DFD5] bg-[#F8F7F4] text-xs text-[#5C574E]">
                  <th className="px-4 py-3 text-left font-medium whitespace-nowrap">วันที่ / เวลา</th>
                  <th className="px-4 py-3 text-left font-medium">รายการ / ผู้บริจาค</th>
                  <th className="px-4 py-3 text-left font-medium whitespace-nowrap">ประเภท</th>
                  <th className="px-4 py-3 text-left font-medium whitespace-nowrap">จุดบันทึก / ผู้คีย์</th>
                  <th className="px-4 py-3 text-right font-medium whitespace-nowrap">จำนวน (บาท)</th>
                  <th className="px-4 py-3 text-right font-medium whitespace-nowrap">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFEA]">
                {filtered.map((tx) => {
                  const meta = getCategoryMeta(tx.category);
                  const canModify = isAdmin || tx.createdByUid === currentUserUid;
                  return (
                    <tr key={tx.id} className="hover:bg-[#F8F7F4]/70 transition-colors">
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <p className="text-xs text-[#1C1B18] tabular-nums">{formatThaiDate(tx.eventDate)}</p>
                        <p className="text-xs font-mono text-[#787266] tabular-nums mt-0.5">
                          {formatTimestampTime(tx.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top min-w-[220px]">
                        <p className="font-medium text-[#1C1B18] leading-snug">{tx.donorOrTitle}</p>
                        <p className="text-xs text-[#787266] mt-0.5">
                          {[
                            tx.groupRef,
                            tx.paymentMethod === 'cash' ? 'เงินสด' : 'โอนเงิน',
                            tx.receiptNo,
                            tx.note,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <p
                          className={`text-xs font-medium ${
                            tx.type === 'income' ? 'text-[#0F6E4A]' : 'text-[#B42318]'
                          }`}
                        >
                          {tx.type === 'income' ? 'รายรับ' : 'รายจ่าย'}
                        </p>
                        <p className="text-xs text-[#5C574E] mt-0.5">{meta.shortLabel}</p>
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <p className="text-xs text-[#1C1B18]">{tx.createdByName}</p>
                        <p className="text-xs text-[#787266] mt-0.5">{tx.stationLabel || '-'}</p>
                      </td>
                      <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                        <span
                          className={`font-mono text-sm font-semibold tabular-nums ${
                            tx.type === 'income' ? 'text-[#0F6E4A]' : 'text-[#B42318]'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatBaht(tx.amount)}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                        {canModify ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(tx)}
                              aria-label="แก้ไขรายการ"
                              className="p-2 rounded-md text-[#5C574E] hover:text-[#0F5C4E] hover:bg-[#EBF4F1] transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(tx)}
                              aria-label="ลบรายการ"
                              className="p-2 rounded-md text-[#5C574E] hover:text-[#B42318] hover:bg-[#FDF0EF] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[#9A9385]">ดูเท่านั้น</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </div>

      {/* ===== DEDICATED MULTI-PAGE A4 ARCHIVE LEDGER REPORT ===== */}
      <article className="hidden print-only text-[#1C1B18] bg-white">
        {/* Official compact header */}
        <header className="flex items-center justify-between gap-4 border-b-2 border-[#0F5C4E] pb-2.5 mb-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 bg-[#0F5C4E]">
              <img
                src="/src/assets/images/logo_wat_3d_1798201529248.jpg"
                alt="ตราสัญลักษณ์วัดประทุมวัน"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-[1.09]"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-[#0F5C4E] leading-snug">
                บัญชีรายละเอียดสำหรับจัดเก็บเอกสาร · ประจำปี พ.ศ. {event.yearBE}
              </p>
              <h1 className="font-display text-[18px] font-bold text-[#1C1B18] leading-tight">
                {hasFilters
                  ? `ใบรายงานรายการที่กรอง ${event.title}`
                  : `ใบรายงานผ้าป่าทั้งหมด ${event.title}`}
              </h1>
              <p className="text-[10px] text-[#4B463F] leading-snug">
                {event.templeName} {event.location}
              </p>
            </div>
          </div>
          <div className="text-right text-[9.5px] text-[#4B463F] shrink-0 leading-relaxed">
            <p className="font-semibold text-[#1C1B18]">วันที่พิมพ์เอกสาร</p>
            <p>{printedAt}</p>
            <p className="text-[#0F5C4E] font-medium">
              {hasFilters
                ? `กรอง ${formatNumber(printRows.length)} / ${formatNumber(transactions.length)} รายการ`
                : `ครบทั้ง ${formatNumber(printRows.length)} รายการ`}
            </p>
          </div>
        </header>

        {/* Active filter bar (only shown when filtered) */}
        {hasFilters && (
          <div className="bg-[#FBF5E8] border border-[#D4B46A] rounded px-3 py-1.5 mb-2.5 text-[10px] text-[#5C4410]">
            <span className="font-semibold">เงื่อนไขที่กรอง:</span> {activeFilterLabels.join(' · ')}
          </div>
        )}

        {/* Compact 4-column summary strip */}
        <div className="grid grid-cols-4 border border-[#0F5C4E]/40 rounded-md overflow-hidden mb-3">
          <div className="px-2.5 py-2 bg-[#F6F4EF] border-r border-[#D1C9BA]">
            <p className="text-[9.5px] font-medium text-[#4B463F]">จำนวนรายการทั้งหมด</p>
            <p className="font-mono text-[15px] font-bold tabular-nums text-[#1C1B18] leading-tight mt-0.5">
              {formatNumber(printRows.length)}
            </p>
            <p className="text-[9px] text-[#5C574E] tabular-nums">
              รับ {formatNumber(filteredIncomeCount)} · จ่าย {formatNumber(filteredExpenseCount)} รายการ
            </p>
          </div>
          <div className="px-2.5 py-2 bg-white border-r border-[#D1C9BA]">
            <p className="text-[9.5px] font-medium text-[#0F6E4A]">รายรับรวม (บาท)</p>
            <p className="font-mono text-[15px] font-bold tabular-nums text-[#0F6E4A] leading-tight mt-0.5">
              {formatBaht(filteredIncome)}
            </p>
            <p className="text-[9px] text-[#5C574E] tabular-nums">
              สด {formatBaht(filteredCashIncome)} · โอน {formatBaht(filteredTransferIncome)}
            </p>
          </div>
          <div className="px-2.5 py-2 bg-white border-r border-[#D1C9BA]">
            <p className="text-[9.5px] font-medium text-[#B42318]">รายจ่ายรวม (บาท)</p>
            <p className="font-mono text-[15px] font-bold tabular-nums text-[#B42318] leading-tight mt-0.5">
              {formatBaht(filteredExpense)}
            </p>
            <p className="text-[9px] text-[#5C574E] tabular-nums">
              สด {formatBaht(filteredCashExpense)} · โอน {formatBaht(filteredTransferExpense)}
            </p>
          </div>
          <div className="px-2.5 py-2 bg-[#EBF4F1]/70">
            <p className="text-[9.5px] font-medium text-[#0F5C4E]">คงเหลือสุทธิ (บาท)</p>
            <p className="font-mono text-[15px] font-bold tabular-nums text-[#0F5C4E] leading-tight mt-0.5">
              {formatBaht(filteredNet)}
            </p>
            <p className="text-[9px] text-[#4B463F] tabular-nums">
              สด {formatBaht(filteredNetCash)} · โอน {formatBaht(filteredNetTransfer)}
            </p>
          </div>
        </div>

        {/* Full archive ledger table with repeating thead */}
        <table className="w-full border-collapse border border-[#B9B2A3] text-[9.5px]">
          <thead>
            <tr className="bg-[#0F5C4E] text-white">
              <th className="px-1.5 py-1.5 text-center font-semibold border-r border-[#1F7061] w-[28px]">
                ลำดับ
              </th>
              <th className="px-1.5 py-1.5 text-left font-semibold border-r border-[#1F7061] w-[62px]">
                เลขที่อ้างอิง
              </th>
              <th className="px-1.5 py-1.5 text-left font-semibold border-r border-[#1F7061] w-[58px]">
                วันที่
              </th>
              <th className="px-2 py-1.5 text-left font-semibold border-r border-[#1F7061]">
                ผู้บริจาค / รายการ
              </th>
              <th className="px-1.5 py-1.5 text-left font-semibold border-r border-[#1F7061] w-[68px]">
                หมวดหมู่
              </th>
              <th className="px-1.5 py-1.5 text-center font-semibold border-r border-[#1F7061] w-[38px]">
                ช่องทาง
              </th>
              <th className="px-1.5 py-1.5 text-left font-semibold border-r border-[#1F7061] w-[72px]">
                ผู้บันทึก
              </th>
              <th className="px-2 py-1.5 text-right font-semibold border-r border-[#1F7061] w-[64px]">
                รายรับ (บาท)
              </th>
              <th className="px-2 py-1.5 text-right font-semibold w-[62px]">
                รายจ่าย (บาท)
              </th>
            </tr>
          </thead>
          <tbody>
            {printRows.map((tx, idx) => {
              const meta = getCategoryMeta(tx.category);
              const showGroupSub =
                Boolean(tx.groupRef && tx.groupRef.trim()) &&
                tx.groupRef.trim() !== tx.donorOrTitle.trim();
              const subDetails = [showGroupSub ? tx.groupRef.trim() : '', tx.note?.trim() || '']
                .filter(Boolean)
                .join(' · ');

              return (
                <tr
                  key={tx.id}
                  className={`border-b border-[#D8D3C8] ${idx % 2 === 1 ? 'bg-[#FAF9F6]' : 'bg-white'}`}
                >
                  <td className="px-1.5 py-1.5 text-center font-mono tabular-nums text-[#5C574E] align-top border-r border-[#E4DFD5]">
                    {idx + 1}
                  </td>
                  <td className="px-1.5 py-1.5 font-mono text-[8.5px] text-[#4B463F] align-top border-r border-[#E4DFD5] whitespace-nowrap">
                    {tx.receiptNo || '-'}
                  </td>
                  <td className="px-1.5 py-1.5 text-[#1C1B18] align-top border-r border-[#E4DFD5] whitespace-nowrap">
                    {formatThaiDate(tx.eventDate)}
                  </td>
                  <td className="px-2 py-1.5 align-top border-r border-[#E4DFD5]">
                    <p className="font-medium text-[#1C1B18] leading-snug">{tx.donorOrTitle}</p>
                    {subDetails && (
                      <p className="text-[8.5px] text-[#5C574E] leading-snug mt-0.5">{subDetails}</p>
                    )}
                  </td>
                  <td className="px-1.5 py-1.5 align-top border-r border-[#E4DFD5] leading-snug">
                    <span
                      className={`font-medium ${
                        tx.type === 'income' ? 'text-[#0F6E4A]' : 'text-[#B42318]'
                      }`}
                    >
                      {meta.shortLabel}
                    </span>
                  </td>
                  <td className="px-1.5 py-1.5 text-center text-[#4B463F] align-top border-r border-[#E4DFD5] whitespace-nowrap">
                    {tx.paymentMethod === 'cash' ? 'เงินสด' : 'โอน'}
                  </td>
                  <td className="px-1.5 py-1.5 align-top border-r border-[#E4DFD5] leading-snug">
                    <p className="text-[#1C1B18]">{tx.createdByName}</p>
                    {tx.stationLabel && (
                      <p className="text-[8px] text-[#787266]">{tx.stationLabel}</p>
                    )}
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono tabular-nums font-medium text-[#0F6E4A] align-top border-r border-[#E4DFD5] whitespace-nowrap">
                    {tx.type === 'income' ? formatBaht(tx.amount) : '-'}
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono tabular-nums font-medium text-[#B42318] align-top whitespace-nowrap">
                    {tx.type === 'expense' ? formatBaht(tx.amount) : '-'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Grand Total & Signatures (kept together at end of report) */}
        <section className="mt-3 print-break-inside-avoid">
          <div className="border-2 border-[#0F5C4E] rounded-md overflow-hidden mb-4">
            <div className="grid grid-cols-12 bg-[#EBF4F1] px-3 py-2 text-[10.5px] font-bold items-baseline">
              <div className="col-span-5 text-[#0F5C4E]">
                รวมทั้งสิ้น {formatNumber(printRows.length)} รายการ
              </div>
              <div className="col-span-3 text-right font-mono tabular-nums text-[#0F6E4A]">
                รับ {formatBaht(filteredIncome)} บาท
              </div>
              <div className="col-span-2 text-right font-mono tabular-nums text-[#B42318]">
                จ่าย {formatBaht(filteredExpense)}
              </div>
              <div className="col-span-2 text-right font-mono tabular-nums text-[#0F5C4E]">
                คงเหลือ {formatBaht(filteredNet)}
              </div>
            </div>
            <div className="bg-white border-t border-[#D1C9BA] px-3 py-1.5 flex items-baseline justify-between gap-4 text-[10px]">
              <span>
                <strong className="text-[#4B463F]">ยอดคงเหลือสุทธิ (ตัวอักษร):</strong>{' '}
                <strong className="text-[#1C1B18]">({toThaiBahtText(filteredNet)})</strong>
              </span>
              <span className="text-[#4B463F] tabular-nums shrink-0">
                เงินสดคงเหลือ <strong className="font-mono text-[#1C1B18]">{formatBaht(filteredNetCash)}</strong> ·
                เงินโอนคงเหลือ <strong className="font-mono text-[#1C1B18]">{formatBaht(filteredNetTransfer)}</strong> บาท
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-6 pt-3 text-center text-[10.5px]">
            <div>
              <div className="h-8" />
              <p className="border-t border-[#4B463F] pt-1.5 mx-2 font-semibold text-[#1C1B18]">
                ผู้จัดทำบัญชี
              </p>
              <p className="text-[9.5px] text-[#5C574E] mt-0.5">( ............................................ )</p>
              <p className="text-[9.5px] text-[#5C574E] mt-0.5">วันที่ ........ / ........ / ........</p>
            </div>
            <div>
              <div className="h-8" />
              <p className="border-t border-[#4B463F] pt-1.5 mx-2 font-semibold text-[#1C1B18]">
                ผู้ตรวจสอบบัญชี
              </p>
              <p className="text-[9.5px] text-[#5C574E] mt-0.5">( ............................................ )</p>
              <p className="text-[9.5px] text-[#5C574E] mt-0.5">วันที่ ........ / ........ / ........</p>
            </div>
            <div>
              <div className="h-8" />
              <p className="border-t border-[#4B463F] pt-1.5 mx-2 font-semibold text-[#1C1B18]">
                ประธานคณะกรรมการ
              </p>
              <p className="text-[9.5px] text-[#5C574E] mt-0.5">( ............................................ )</p>
              <p className="text-[9.5px] text-[#5C574E] mt-0.5">วันที่ ........ / ........ / ........</p>
            </div>
          </div>

          <footer className="mt-4 pt-1.5 border-t border-[#E4DFD5] flex items-center justify-between text-[9px] text-[#787266]">
            <span>
              เอกสารเก็บข้อมูลถาวรจากระบบบัญชีผ้าป่าสามัคคี · {event.templeName} {event.location}
            </span>
            <span>พิมพ์เมื่อ {printedAt}</span>
          </footer>
        </section>
      </article>
    </div>
  );
}
