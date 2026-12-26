import { useState } from 'react';
import { Download, Gift, HeartHandshake, Printer, QrCode, Trees } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  getCategoryMeta,
  INCOME_CATEGORIES,
  type IncomeCategory,
  type LedgerTransaction,
  type PhaPaEvent,
} from '../types/ledger';
import { computeLedgerSummary, exportTransactionsCsv, formatBaht, formatNumber } from '../lib/ledgerUtils';

const INCOME_ICON_MAP: Record<IncomeCategory, { src: string; alt: string; scaleClass?: string }> = {
  sai: {
    src: '/src/assets/images/icon_phapa_sai_1798130804268.jpg',
    alt: 'ไอคอนต้นผ้าป่าสาย',
  },
  khru: {
    src: '/src/assets/images/icon_phapa_khru_1798130802078.jpg',
    alt: 'ไอคอนครุผ้าป่า',
  },
  general: {
    src: '/src/assets/images/icon_phapa_general_1798130805816.jpg',
    alt: 'ไอคอนบริจาคทั่วไป',
    scaleClass: 'scale-[1.08]',
  },
  online: {
    src: '/src/assets/images/icon_phapa_online_1798130806239.jpg',
    alt: 'ไอคอนผ้าป่าออนไลน์',
  },
};

function CategoryFallbackIcon({ id, color }: { id: IncomeCategory; color: string }) {
  const props = { className: 'w-7 h-7', style: { color } };
  switch (id) {
    case 'sai':
      return <Trees {...props} />;
    case 'khru':
      return <Gift {...props} />;
    case 'general':
      return <HeartHandshake {...props} />;
    case 'online':
      return <QrCode {...props} />;
  }
}

interface SummaryViewProps {
  event: PhaPaEvent;
  transactions: LedgerTransaction[];
}

export function SummaryView({ event, transactions }: SummaryViewProps) {
  const [failedIcons, setFailedIcons] = useState<Partial<Record<IncomeCategory, boolean>>>({});
  const summary = computeLedgerSummary(transactions);
  const targetProgress =
    event.targetAmount > 0 ? Math.min(100, Math.round((summary.totalIncome / event.targetAmount) * 1000) / 10) : 0;

  const printedAt = new Date().toLocaleString('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  // Bound detail rows in print so totals remain 100% exact while strictly fitting 1 A4 sheet
  const MAX_PRINT_GROUPS = 10;
  const printTopGroups = summary.byGroup.slice(0, MAX_PRINT_GROUPS);
  const printRestGroups = summary.byGroup.slice(MAX_PRINT_GROUPS);
  const printRestGroupsAmount = printRestGroups.reduce((s, r) => s + r.amount, 0);
  const printRestGroupsCount = printRestGroups.reduce((s, r) => s + r.count, 0);

  const MAX_PRINT_STATIONS = 8;
  const printTopStations = summary.byStation.slice(0, MAX_PRINT_STATIONS);
  const printRestStations = summary.byStation.slice(MAX_PRINT_STATIONS);
  const printRestStationsIncome = printRestStations.reduce((s, r) => s + r.income, 0);
  const printRestStationsExpense = printRestStations.reduce((s, r) => s + r.expense, 0);
  const printRestStationsCount = printRestStations.reduce((s, r) => s + r.count, 0);

  const activeExpenseCats = EXPENSE_CATEGORIES.filter((c) => summary.byCategory[c.id].count > 0);

  return (
    <div>
      {/* ===== SCREEN UI (interactive) ===== */}
      <div className="space-y-6 no-print">
        {/* Header actions */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1C1B18]">
              สรุปยอดรายรับ-รายจ่าย
            </h2>
            <p className="text-sm text-[#5C574E] mt-1">
              {event.title} · {event.templeName} · {event.location}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportTransactionsCsv(transactions, event.title, event.templeName)}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-[#D1C9BA] bg-white hover:bg-[#F1EFEA] text-sm font-medium text-[#1C1B18] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              ส่งออก Excel (CSV)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0F5C4E] hover:bg-[#0B473C] text-sm font-medium text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              พิมพ์รายงาน A4
            </button>
          </div>
        </div>

        {/* Prominent 4 Pha Pa Income Categories Showcase — TOP OF PAGE */}
        <section
          aria-label="สรุปรายรับผ้าป่า 4 ประเภท"
          className="bg-white border border-[#D1C9BA] rounded-xl p-5 sm:p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#1C1B18]">
                สรุปรายรับผ้าป่า 4 ประเภท
              </h3>
              <p className="text-xs sm:text-sm text-[#5C574E] mt-0.5">
                ยอดสะสมแยกตามประเภทการทำบุญ พร้อมสัดส่วนต่อรายรับทั้งหมด
              </p>
            </div>
            <p className="text-sm text-[#5C574E] whitespace-nowrap shrink-0">
              รวม 4 ประเภท{' '}
              <span className="font-mono text-lg font-semibold tabular-nums text-[#0F5C4E] ml-1">
                {formatBaht(summary.totalIncome)}
              </span>{' '}
              บาท
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {INCOME_CATEGORIES.map((cat, idx) => {
              const id = cat.id as IncomeCategory;
              const iconMeta = INCOME_ICON_MAP[id];
              const bucket = summary.byIncomeCategory[id];
              const pct =
                summary.totalIncome > 0
                  ? Math.round((bucket.amount / summary.totalIncome) * 1000) / 10
                  : 0;
              return (
                <div
                  key={cat.id}
                  className="rounded-xl bg-[#F8F7F4] overflow-hidden border border-[#E4DFD5] flex flex-col justify-between transition-colors hover:border-[#D1C9BA]"
                >
                  <div className="h-1.5 w-full" style={{ backgroundColor: cat.barColor }} />
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-16 h-16 rounded-xl overflow-hidden border border-[#E4DFD5] bg-[#F4F1EB] shrink-0 flex items-center justify-center">
                        {!failedIcons[id] ? (
                          <img
                            src={iconMeta.src}
                            alt={iconMeta.alt}
                            referrerPolicy="no-referrer"
                            onError={() => setFailedIcons((prev) => ({ ...prev, [id]: true }))}
                            className={`w-full h-full object-cover ${iconMeta.scaleClass ?? ''}`}
                          />
                        ) : (
                          <CategoryFallbackIcon id={id} color={cat.barColor} />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono text-xs font-medium text-[#787266] tabular-nums">
                            0{idx + 1}
                          </span>
                          <span
                            data-income-cat={id}
                            className="font-mono text-xs font-semibold tabular-nums"
                            style={{ color: cat.barColor }}
                          >
                            {pct}%
                          </span>
                        </div>
                        <h4 className="text-base font-semibold text-[#1C1B18] mt-1 leading-snug">
                          {cat.label}
                        </h4>
                      </div>
                    </div>

                    <div>
                      <p
                        data-income-cat={id}
                        className="font-mono text-2xl sm:text-[1.85rem] font-semibold tabular-nums leading-tight break-all"
                        style={{ color: cat.barColor }}
                      >
                        {formatBaht(bucket.amount)}
                      </p>
                      <p className="text-xs text-[#5C574E] mt-1 tabular-nums">
                        บาท · {formatNumber(bucket.count)} รายการ
                      </p>
                      <div className="h-2 rounded-full bg-[#E4DFD5]/70 overflow-hidden mt-3">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: cat.barColor }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Stacked proportional comparison bar across all 4 categories */}
          {summary.totalIncome > 0 && (
            <div className="mt-6 pt-5 border-t border-[#E4DFD5]">
              <div className="h-3.5 w-full rounded-full bg-[#F1EFEA] overflow-hidden flex">
                {INCOME_CATEGORIES.map((cat) => {
                  const bucket = summary.byIncomeCategory[cat.id as IncomeCategory];
                  const pct = (bucket.amount / summary.totalIncome) * 100;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={cat.id}
                      className="h-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: cat.barColor }}
                      title={`${cat.label}: ${formatBaht(bucket.amount)} บาท`}
                    />
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3 text-xs text-[#5C574E]">
                {INCOME_CATEGORIES.map((cat) => {
                  const bucket = summary.byIncomeCategory[cat.id as IncomeCategory];
                  const pct =
                    summary.totalIncome > 0
                      ? Math.round((bucket.amount / summary.totalIncome) * 1000) / 10
                      : 0;
                  return (
                    <span key={cat.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: cat.barColor }}
                        aria-hidden="true"
                      />
                      <span>{cat.shortLabel}</span>
                      <span className="font-mono tabular-nums text-[#1C1B18] font-medium">
                        {pct}%
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Primary KPI row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E4DFD5] border border-[#E4DFD5] rounded-xl overflow-hidden">
          <div className="bg-white p-5">
            <p className="text-xs text-[#787266]">ยอดคงเหลือสุทธิ</p>
            <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#0F5C4E] mt-1.5 break-all">
              {formatBaht(summary.netBalance)}
            </p>
            <p className="text-xs text-[#787266] mt-1">บาท · รวม {formatNumber(summary.totalCount)} รายการ</p>
          </div>
          <div className="bg-white p-5">
            <p className="text-xs text-[#787266]">รายรับรวมทั้งหมด</p>
            <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#0F6E4A] mt-1.5 break-all">
              {formatBaht(summary.totalIncome)}
            </p>
            <p className="text-xs text-[#787266] mt-1">บาท · {formatNumber(summary.incomeCount)} รายการ</p>
          </div>
          <div className="bg-white p-5">
            <p className="text-xs text-[#787266]">รายจ่ายรวมทั้งหมด</p>
            <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#B42318] mt-1.5 break-all">
              {formatBaht(summary.totalExpense)}
            </p>
            <p className="text-xs text-[#787266] mt-1">บาท · {formatNumber(summary.expenseCount)} รายการ</p>
          </div>
          <div className="bg-white p-5">
            <p className="text-xs text-[#787266]">เป้าหมายยอดผ้าป่า</p>
            <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1C1B18] mt-1.5 break-all">
              {event.targetAmount > 0 ? `${targetProgress}%` : '-'}
            </p>
            <p className="text-xs text-[#787266] mt-1">
              {event.targetAmount > 0 ? `เป้า ${formatBaht(event.targetAmount)} บาท` : 'ยังไม่ได้ตั้งเป้าหมาย'}
            </p>
          </div>
        </div>

        {/* Split: Target progress + Cash/Transfer reconciliation */}
        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 bg-white border border-[#E4DFD5] rounded-xl p-6 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#1C1B18] mb-1">
                ความคืบหน้าเทียบเป้าหมายงานผ้าป่า
              </h3>
              <p className="text-xs text-[#787266] mb-5">
                ติดตามยอดรายรับรวมเมื่อเทียบกับเป้าหมายที่คณะกรรมการกำหนด
              </p>

              {event.targetAmount > 0 ? (
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-3xl font-semibold tabular-nums text-[#0F5C4E]">
                      {targetProgress}%
                    </span>
                    <span className="font-mono text-sm tabular-nums text-[#5C574E]">
                      {formatBaht(summary.totalIncome)} / {formatBaht(event.targetAmount)} บาท
                    </span>
                  </div>
                  <div className="h-3.5 rounded-full bg-[#F1EFEA] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0F5C4E] transition-all duration-300"
                      style={{ width: `${Math.min(100, targetProgress)}%` }}
                    />
                  </div>
                  <p className="text-xs text-[#5C574E] pt-1">
                    {summary.totalIncome >= event.targetAmount
                      ? `ยอดรายรับเกินเป้าหมายแล้ว ${formatBaht(summary.totalIncome - event.targetAmount)} บาท`
                      : `ยังขาดอีก ${formatBaht(event.targetAmount - summary.totalIncome)} บาท จะครบเป้าหมาย`}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-[#787266]">
                  ยังไม่ได้กำหนดเป้าหมายยอดผ้าป่า (ผู้ดูแลระบบสามารถตั้งค่าได้ที่เมนู "ตั้งค่าระบบ")
                </p>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[#E4DFD5] flex flex-wrap items-baseline justify-between gap-2 text-xs text-[#5C574E]">
              <span>จำนวนรายการทั้งหมด</span>
              <span className="font-mono tabular-nums text-[#1C1B18] font-medium">
                รายรับ {formatNumber(summary.incomeCount)} · รายจ่าย {formatNumber(summary.expenseCount)} · รวม {formatNumber(summary.totalCount)} รายการ
              </span>
            </div>
          </div>

          {/* Cash vs Transfer reconciliation */}
          <div className="lg:col-span-6 bg-white border border-[#E4DFD5] rounded-xl p-6 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#1C1B18] mb-1">
                กระทบยอดเงินสดและเงินโอน
              </h3>
              <p className="text-xs text-[#787266] mb-5">สำหรับตรวจนับเงินหน้างานและยอดในบัญชี</p>

              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E4DFD5] text-xs text-[#787266]">
                    <th className="py-2 text-left font-medium">ช่องทาง</th>
                    <th className="py-2 text-right font-medium">รายรับ</th>
                    <th className="py-2 text-right font-medium">รายจ่าย</th>
                    <th className="py-2 text-right font-medium">คงเหลือ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFEA]">
                  <tr>
                    <td className="py-3 font-medium text-[#1C1B18]">เงินสด</td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#0F6E4A]">
                      {formatBaht(summary.cashIncome)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#B42318]">
                      {formatBaht(summary.cashExpense)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums font-semibold text-[#1C1B18]">
                      {formatBaht(summary.netCash)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 font-medium text-[#1C1B18]">โอนเงิน</td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#0F6E4A]">
                      {formatBaht(summary.transferIncome)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#B42318]">
                      {formatBaht(summary.transferExpense)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums font-semibold text-[#1C1B18]">
                      {formatBaht(summary.netTransfer)}
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="border-t border-[#D1C9BA] font-semibold">
                    <td className="py-3 text-[#1C1B18]">รวมสุทธิ</td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#0F6E4A]">
                      {formatBaht(summary.totalIncome)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#B42318]">
                      {formatBaht(summary.totalExpense)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#0F5C4E]">
                      {formatBaht(summary.netBalance)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="mt-6 pt-4 border-t border-[#E4DFD5] text-xs text-[#787266] leading-relaxed">
              ยอดเงินสดคงเหลือควรตรงกับเงินที่นับได้จริง และยอดเงินโอนคงเหลือควรตรงกับรายการเดินบัญชีธนาคาร
            </div>
          </div>
        </div>

        {/* Expense breakdown + Top Pha Pa lines/buckets */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E4DFD5] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4DFD5]">
              <h3 className="font-display text-lg font-semibold text-[#1C1B18]">
                สรุปยอดตามสายผ้าป่า / ครุ / กลุ่มผู้บริจาค
              </h3>
            </div>
            {summary.byGroup.length === 0 ? (
              <p className="p-6 text-sm text-[#787266]">ยังไม่มีข้อมูลรายรับ</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E4DFD5] bg-[#F8F7F4] text-xs text-[#5C574E]">
                      <th className="px-6 py-2.5 text-left font-medium">สาย / กลุ่ม / ครุ</th>
                      <th className="px-4 py-2.5 text-left font-medium">ประเภท</th>
                      <th className="px-4 py-2.5 text-right font-medium">จำนวนรายการ</th>
                      <th className="px-6 py-2.5 text-right font-medium">ยอดรวม (บาท)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1EFEA]">
                    {summary.byGroup.slice(0, 20).map((row) => {
                      const meta = getCategoryMeta(row.category);
                      return (
                        <tr key={`${row.category}-${row.groupRef}`} className="hover:bg-[#F8F7F4]/60">
                          <td className="px-6 py-2.5 font-medium text-[#1C1B18]">{row.groupRef}</td>
                          <td className="px-4 py-2.5 text-xs text-[#5C574E] whitespace-nowrap">{meta.shortLabel}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#5C574E]">
                            {formatNumber(row.count)}
                          </td>
                          <td className="px-6 py-2.5 text-right font-mono tabular-nums font-medium text-[#1C1B18]">
                            {formatBaht(row.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-6">
            {/* Expense categories */}
            <div className="bg-white border border-[#E4DFD5] rounded-xl p-6">
              <h3 className="font-display text-lg font-semibold text-[#1C1B18] mb-4">
                สรุปรายจ่ายแยกหมวด
              </h3>
              {summary.expenseCount === 0 ? (
                <p className="text-sm text-[#787266]">ยังไม่มีรายการรายจ่าย</p>
              ) : (
                <div className="space-y-3">
                  {activeExpenseCats.map((cat) => {
                    const bucket = summary.byCategory[cat.id];
                    return (
                      <div key={cat.id} className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="text-[#1C1B18]">
                          {cat.label}
                          <span className="text-xs text-[#787266] ml-2">({bucket.count})</span>
                        </span>
                        <span className="font-mono tabular-nums font-medium text-[#B42318]">
                          {formatBaht(bucket.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Committee / Station summary */}
            <div className="bg-white border border-[#E4DFD5] rounded-xl p-6">
              <h3 className="font-display text-lg font-semibold text-[#1C1B18] mb-4">
                สรุปตามจุดบันทึกกรรมการ
              </h3>
              {summary.byStation.length === 0 ? (
                <p className="text-sm text-[#787266]">ยังไม่มีรายการบันทึก</p>
              ) : (
                <div className="divide-y divide-[#F1EFEA]">
                  {summary.byStation.map((st) => (
                    <div key={st.stationLabel} className="py-2.5 first:pt-0 last:pb-0 flex items-baseline justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-[#1C1B18] leading-normal py-0.5 truncate">{st.stationLabel}</p>
                        <p className="text-xs text-[#787266]">{formatNumber(st.count)} รายการ</p>
                      </div>
                      <div className="text-right font-mono text-xs tabular-nums shrink-0">
                        <p className="text-[#0F6E4A]">+{formatBaht(st.income)}</p>
                        {st.expense > 0 && <p className="text-[#B42318]">-{formatBaht(st.expense)}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ===== DEDICATED SINGLE-PAGE A4 PRINT REPORT ===== */}
      <article className="hidden print-only text-[#1C1B18] bg-white print-break-inside-avoid">
        {/* Official compact horizontal header */}
        <header className="flex items-center justify-between gap-4 border-b-2 border-[#0F5C4E] pb-2.5 mb-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-13 h-13 rounded-full overflow-hidden shrink-0 bg-[#0F5C4E]">
              <img
                src="/src/assets/images/logo_wat_3d_1798201529248.jpg"
                alt="ตราสัญลักษณ์วัดประทุมวัน"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-[1.09]"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-[#0F5C4E] leading-snug">
                รายงานสรุปบัญชีทางการเงิน · ประจำปี พ.ศ. {event.yearBE}
              </p>
              <h1 className="font-display text-[19px] font-bold text-[#1C1B18] leading-tight">
                รายงานสรุปรายรับ-รายจ่าย {event.title}
              </h1>
              <p className="text-[10.5px] text-[#4B463F] leading-snug">
                {event.templeName} {event.location}
              </p>
            </div>
          </div>
          <div className="text-right text-[9.5px] text-[#4B463F] shrink-0 leading-relaxed">
            <p className="font-semibold text-[#1C1B18]">พิมพ์รายงานเมื่อ</p>
            <p>{printedAt}</p>
            <p className="text-[#0F5C4E] font-medium">สรุปรวม {formatNumber(summary.totalCount)} รายการ</p>
          </div>
        </header>

        {/* Primary KPI Row (strict 4 columns) */}
        <div className="grid grid-cols-4 border border-[#0F5C4E]/40 rounded-md overflow-hidden mb-2.5">
          <div className="px-3 py-2 bg-[#EBF4F1]/70 border-r border-[#D1C9BA]">
            <p className="text-[10px] font-medium text-[#0F5C4E]">ยอดคงเหลือสุทธิ</p>
            <p className="font-mono text-[17px] font-bold tabular-nums text-[#0F5C4E] leading-tight mt-0.5">
              {formatBaht(summary.netBalance)}
            </p>
            <p className="text-[9.5px] text-[#4B463F] mt-0.5 tabular-nums">
              บาท · {formatNumber(summary.totalCount)} รายการ
            </p>
          </div>
          <div className="px-3 py-2 bg-white border-r border-[#D1C9BA]">
            <p className="text-[10px] font-medium text-[#0F6E4A]">รายรับรวมทั้งหมด</p>
            <p className="font-mono text-[17px] font-bold tabular-nums text-[#0F6E4A] leading-tight mt-0.5">
              {formatBaht(summary.totalIncome)}
            </p>
            <p className="text-[9.5px] text-[#4B463F] mt-0.5 tabular-nums">
              บาท · {formatNumber(summary.incomeCount)} รายการ
            </p>
          </div>
          <div className="px-3 py-2 bg-white border-r border-[#D1C9BA]">
            <p className="text-[10px] font-medium text-[#B42318]">รายจ่ายรวมทั้งหมด</p>
            <p className="font-mono text-[17px] font-bold tabular-nums text-[#B42318] leading-tight mt-0.5">
              {formatBaht(summary.totalExpense)}
            </p>
            <p className="text-[9.5px] text-[#4B463F] mt-0.5 tabular-nums">
              บาท · {formatNumber(summary.expenseCount)} รายการ
            </p>
          </div>
          <div className="px-3 py-2 bg-[#F6F4EF]">
            <p className="text-[10px] font-medium text-[#4B463F]">เป้าหมายยอดผ้าป่า</p>
            <p className="font-mono text-[17px] font-bold tabular-nums text-[#1C1B18] leading-tight mt-0.5">
              {event.targetAmount > 0 ? `${targetProgress}%` : '-'}
            </p>
            <p className="text-[9.5px] text-[#4B463F] mt-0.5 tabular-nums">
              {event.targetAmount > 0 ? `เป้า ${formatBaht(event.targetAmount)} บาท` : 'ยังไม่ตั้งเป้าหมาย'}
            </p>
          </div>
        </div>

        {/* 4 Pha Pa Income Categories (strict 4 columns) */}
        <section className="border border-[#B9B2A3] rounded-md overflow-hidden mb-2.5">
          <div className="bg-[#F6F4EF] border-b border-[#D8D3C8] px-3 py-1.5 flex items-baseline justify-between">
            <h2 className="text-[11.5px] font-bold text-[#1C1B18]">สรุปรายรับผ้าป่า 4 ประเภท</h2>
            <span className="text-[10px] text-[#4B463F] tabular-nums">
              รวม 4 ประเภท{' '}
              <strong className="font-mono text-[#0F5C4E]">{formatBaht(summary.totalIncome)}</strong> บาท
            </span>
          </div>
          <div className="grid grid-cols-4 divide-x divide-[#D8D3C8]">
            {INCOME_CATEGORIES.map((cat, idx) => {
              const id = cat.id as IncomeCategory;
              const bucket = summary.byIncomeCategory[id];
              const pct =
                summary.totalIncome > 0
                  ? Math.round((bucket.amount / summary.totalIncome) * 1000) / 10
                  : 0;
              return (
                <div key={cat.id} className="bg-white">
                  <div className="h-1 w-full" style={{ backgroundColor: cat.barColor }} />
                  <div className="px-2.5 py-2">
                    <div className="flex items-baseline justify-between gap-1 text-[9.5px]">
                      <span className="font-mono text-[#787266]">0{idx + 1}</span>
                      <span className="font-mono font-semibold tabular-nums" style={{ color: cat.barColor }}>
                        {pct}%
                      </span>
                    </div>
                    <p className="text-[10.5px] font-semibold text-[#1C1B18] leading-snug mt-0.5">
                      {cat.shortLabel}
                    </p>
                    <p
                      className="font-mono text-[14.5px] font-bold tabular-nums leading-tight mt-0.5"
                      style={{ color: cat.barColor }}
                    >
                      {formatBaht(bucket.amount)}
                    </p>
                    <p className="text-[9px] text-[#5C574E] tabular-nums">
                      บาท · {formatNumber(bucket.count)} รายการ
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          {summary.totalIncome > 0 && (
            <div className="px-2.5 py-1.5 bg-[#FAF9F6] border-t border-[#E4DFD5]">
              <div className="h-2 w-full rounded-full bg-[#E4DFD5]/60 overflow-hidden flex">
                {INCOME_CATEGORIES.map((cat) => {
                  const bucket = summary.byIncomeCategory[cat.id as IncomeCategory];
                  const pct = (bucket.amount / summary.totalIncome) * 100;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={cat.id}
                      className="h-full"
                      style={{ width: `${pct}%`, backgroundColor: cat.barColor }}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Row 2: Cash/Transfer Reconciliation + Expense Breakdown (strict 12 cols) */}
        <div className="grid grid-cols-12 gap-2.5 mb-2.5">
          <div className="col-span-7 border border-[#B9B2A3] rounded-md overflow-hidden">
            <div className="bg-[#0F5C4E] text-white px-3 py-1 flex items-baseline justify-between">
              <h2 className="text-[11px] font-semibold">กระทบยอดเงินสดและเงินโอน</h2>
              <span className="text-[9.5px] opacity-90">ตรวจเทียบเงินสดจริงและสมุดบัญชี</span>
            </div>
            <table className="w-full border-collapse text-[10.5px]">
              <thead>
                <tr className="bg-[#F6F4EF] border-b border-[#D8D3C8] text-[#4B463F]">
                  <th className="px-2.5 py-1 text-left font-semibold">ช่องทาง</th>
                  <th className="px-2 py-1 text-right font-semibold">รายรับ</th>
                  <th className="px-2 py-1 text-right font-semibold">รายจ่าย</th>
                  <th className="px-2.5 py-1 text-right font-semibold">คงเหลือ (บาท)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DFD5]">
                <tr>
                  <td className="px-2.5 py-1.5 font-medium text-[#1C1B18]">เงินสด</td>
                  <td className="px-2 py-1.5 text-right font-mono tabular-nums text-[#0F6E4A]">
                    {formatBaht(summary.cashIncome)}
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono tabular-nums text-[#B42318]">
                    {formatBaht(summary.cashExpense)}
                  </td>
                  <td className="px-2.5 py-1.5 text-right font-mono tabular-nums font-semibold text-[#1C1B18]">
                    {formatBaht(summary.netCash)}
                  </td>
                </tr>
                <tr>
                  <td className="px-2.5 py-1.5 font-medium text-[#1C1B18]">โอนเงิน</td>
                  <td className="px-2 py-1.5 text-right font-mono tabular-nums text-[#0F6E4A]">
                    {formatBaht(summary.transferIncome)}
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono tabular-nums text-[#B42318]">
                    {formatBaht(summary.transferExpense)}
                  </td>
                  <td className="px-2.5 py-1.5 text-right font-mono tabular-nums font-semibold text-[#1C1B18]">
                    {formatBaht(summary.netTransfer)}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="bg-[#EBF4F1] border-t-2 border-[#0F5C4E] font-bold">
                  <td className="px-2.5 py-1.5 text-[#0F5C4E]">รวมสุทธิ</td>
                  <td className="px-2 py-1.5 text-right font-mono tabular-nums text-[#0F6E4A]">
                    {formatBaht(summary.totalIncome)}
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono tabular-nums text-[#B42318]">
                    {formatBaht(summary.totalExpense)}
                  </td>
                  <td className="px-2.5 py-1.5 text-right font-mono tabular-nums text-[#0F5C4E]">
                    {formatBaht(summary.netBalance)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="col-span-5 border border-[#B9B2A3] rounded-md overflow-hidden flex flex-col">
            <div className="bg-[#B42318] text-white px-3 py-1 flex items-baseline justify-between">
              <h2 className="text-[11px] font-semibold">สรุปรายจ่ายแยกหมวด</h2>
              <span className="text-[9.5px] opacity-90 tabular-nums">
                {formatNumber(summary.expenseCount)} รายการ
              </span>
            </div>
            {activeExpenseCats.length === 0 ? (
              <div className="flex-1 flex items-center justify-center p-3 text-[10.5px] text-[#787266]">
                ยังไม่มีรายการรายจ่าย
              </div>
            ) : (
              <table className="w-full border-collapse text-[10px]">
                <tbody className="divide-y divide-[#E4DFD5]">
                  {activeExpenseCats.map((cat) => {
                    const bucket = summary.byCategory[cat.id];
                    return (
                      <tr key={cat.id}>
                        <td className="px-2.5 py-1 text-[#1C1B18]">
                          {cat.shortLabel}{' '}
                          <span className="text-[#787266]">({bucket.count})</span>
                        </td>
                        <td className="px-2.5 py-1 text-right font-mono tabular-nums font-medium text-[#B42318]">
                          {formatBaht(bucket.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-[#FDF0EF] border-t border-[#B42318]/40 font-bold">
                    <td className="px-2.5 py-1 text-[#B42318]">รวมรายจ่าย</td>
                    <td className="px-2.5 py-1 text-right font-mono tabular-nums text-[#B42318]">
                      {formatBaht(summary.totalExpense)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        </div>

        {/* Row 3: Groups Breakdown + Committee Stations Breakdown (strict 12 cols) */}
        <div className="grid grid-cols-12 gap-2.5 mb-3">
          <div className="col-span-7 border border-[#B9B2A3] rounded-md overflow-hidden">
            <div className="bg-[#F6F4EF] border-b border-[#D8D3C8] px-3 py-1 flex items-baseline justify-between">
              <h2 className="text-[11px] font-bold text-[#1C1B18]">
                สรุปยอดตามสายผ้าป่า / ครุ / กลุ่มผู้บริจาค
              </h2>
              <span className="text-[9.5px] text-[#5C574E] tabular-nums">
                ทั้งหมด {formatNumber(summary.byGroup.length)} กลุ่ม
              </span>
            </div>
            {summary.byGroup.length === 0 ? (
              <p className="p-3 text-[10.5px] text-[#787266]">ยังไม่มีข้อมูลรายรับ</p>
            ) : (
              <table className="w-full border-collapse text-[10px]">
                <thead>
                  <tr className="bg-[#FAF9F6] border-b border-[#D8D3C8] text-[#4B463F]">
                    <th className="px-2.5 py-1 text-left font-semibold">สาย / กลุ่ม / ครุ</th>
                    <th className="px-2 py-1 text-left font-semibold w-[82px]">ประเภท</th>
                    <th className="px-1.5 py-1 text-right font-semibold w-[40px]">จำนวน</th>
                    <th className="px-2.5 py-1 text-right font-semibold w-[82px]">ยอดรวม (บาท)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE6DC]">
                  {printTopGroups.map((row) => {
                    const meta = getCategoryMeta(row.category);
                    return (
                      <tr key={`${row.category}-${row.groupRef}`}>
                        <td className="px-2.5 py-1 font-medium text-[#1C1B18] leading-snug">
                          {row.groupRef}
                        </td>
                        <td className="px-2 py-1 text-[#5C574E] whitespace-nowrap">
                          {meta.shortLabel}
                        </td>
                        <td className="px-1.5 py-1 text-right font-mono tabular-nums text-[#5C574E]">
                          {formatNumber(row.count)}
                        </td>
                        <td className="px-2.5 py-1 text-right font-mono tabular-nums font-medium text-[#1C1B18]">
                          {formatBaht(row.amount)}
                        </td>
                      </tr>
                    );
                  })}
                  {printRestGroups.length > 0 && (
                    <tr className="bg-[#FAF9F6] text-[#5C574E] italic">
                      <td className="px-2.5 py-1" colSpan={2}>
                        และอื่น ๆ อีก {formatNumber(printRestGroups.length)} กลุ่ม
                      </td>
                      <td className="px-1.5 py-1 text-right font-mono tabular-nums">
                        {formatNumber(printRestGroupsCount)}
                      </td>
                      <td className="px-2.5 py-1 text-right font-mono tabular-nums font-medium text-[#1C1B18]">
                        {formatBaht(printRestGroupsAmount)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>

          <div className="col-span-5 border border-[#B9B2A3] rounded-md overflow-hidden">
            <div className="bg-[#F6F4EF] border-b border-[#D8D3C8] px-3 py-1 flex items-baseline justify-between">
              <h2 className="text-[11px] font-bold text-[#1C1B18]">สรุปตามจุดบันทึกกรรมการ</h2>
              <span className="text-[9.5px] text-[#5C574E] tabular-nums">
                {formatNumber(summary.byStation.length)} จุด
              </span>
            </div>
            {summary.byStation.length === 0 ? (
              <p className="p-3 text-[10.5px] text-[#787266]">ยังไม่มีรายการบันทึก</p>
            ) : (
              <table className="w-full border-collapse text-[10px]">
                <thead>
                  <tr className="bg-[#FAF9F6] border-b border-[#D8D3C8] text-[#4B463F]">
                    <th className="px-2.5 py-1 text-left font-semibold">จุดบันทึก</th>
                    <th className="px-1.5 py-1 text-right font-semibold w-[36px]">ครั้ง</th>
                    <th className="px-2.5 py-1 text-right font-semibold w-[84px]">รับ / จ่าย</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE6DC]">
                  {printTopStations.map((st) => (
                    <tr key={st.stationLabel}>
                      <td className="px-2.5 py-1 font-medium text-[#1C1B18] leading-snug">
                        {st.stationLabel}
                      </td>
                      <td className="px-1.5 py-1 text-right font-mono tabular-nums text-[#5C574E]">
                        {formatNumber(st.count)}
                      </td>
                      <td className="px-2.5 py-1 text-right font-mono tabular-nums leading-snug">
                        <span className="text-[#0F6E4A]">+{formatBaht(st.income)}</span>
                        {st.expense > 0 && (
                          <span className="block text-[9px] text-[#B42318]">
                            -{formatBaht(st.expense)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {printRestStations.length > 0 && (
                    <tr className="bg-[#FAF9F6] text-[#5C574E] italic">
                      <td className="px-2.5 py-1">
                        จุดอื่น ๆ อีก {formatNumber(printRestStations.length)} จุด
                      </td>
                      <td className="px-1.5 py-1 text-right font-mono tabular-nums">
                        {formatNumber(printRestStationsCount)}
                      </td>
                      <td className="px-2.5 py-1 text-right font-mono tabular-nums leading-snug">
                        <span className="text-[#0F6E4A]">+{formatBaht(printRestStationsIncome)}</span>
                        {printRestStationsExpense > 0 && (
                          <span className="block text-[9px] text-[#B42318]">
                            -{formatBaht(printRestStationsExpense)}
                          </span>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Official 3-Column Signature Block */}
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

        {/* Subtle single-page footer */}
        <footer className="mt-4 pt-1.5 border-t border-[#E4DFD5] flex items-center justify-between text-[9px] text-[#787266]">
          <span>
            รายงานสรุปอัตโนมัติจากระบบบัญชีผ้าป่าสามัคคี · {event.templeName} {event.location}
          </span>
          <span className="font-mono">หน้า 1 / 1</span>
        </footer>
      </article>
    </div>
  );
}
