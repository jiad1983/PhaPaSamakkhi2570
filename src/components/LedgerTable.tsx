import { useMemo, useState } from 'react';
import { Download, Pencil, Search, Trash2 } from 'lucide-react';
import {
  ALL_CATEGORIES,
  getCategoryMeta,
  INCOME_CATEGORIES,
  type LedgerTransaction,
  type PaymentMethod,
  type PhaPaEvent,
  type TransactionCategory,
  type TransactionType,
} from '../types/ledger';
import { exportTransactionsCsv, formatBaht, formatThaiDate, formatTimestampTime } from '../lib/ledgerUtils';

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

  return (
    <div className="space-y-5">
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

        <button
          type="button"
          onClick={() => exportTransactionsCsv(filtered, event.title, event.templeName)}
          className="min-h-[42px] px-4 py-2 rounded-lg border border-[#D1C9BA] bg-white hover:bg-[#F1EFEA] text-sm font-medium text-[#1C1B18] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          ส่งออกรายการที่กรอง
        </button>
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
          {INCOME_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setTypeFilter('income');
                setCategoryFilter(cat.id);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-[#0F5C4E] border-[#0F5C4E] text-white'
                  : 'bg-[#F8F7F4] border-[#E4DFD5] text-[#5C574E] hover:text-[#1C1B18]'
              }`}
            >
              {cat.shortLabel}
            </button>
          ))}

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
  );
}
