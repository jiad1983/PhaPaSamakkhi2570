import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Minus, Plus, Printer, RotateCcw } from 'lucide-react';
import { THAI_DENOMINATIONS, type DenominationItem, type PhaPaEvent } from '../types/ledger';
import { formatBaht, formatNumber } from '../lib/ledgerUtils';

const STORAGE_KEY = 'wat-prathumwan-cash-count-v1';

interface CashCounterViewProps {
  event: PhaPaEvent;
  ledgerNetCash: number;
  ledgerNetTransfer: number;
  onUseAmountForEntry: (amount: number) => void;
}

type CountMap = Record<string, string>;

function loadSavedCounts(): { counts: CountMap; note: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { counts: {}, note: '' };
    const parsed = JSON.parse(raw);
    return {
      counts: parsed && typeof parsed.counts === 'object' ? parsed.counts : {},
      note: typeof parsed?.note === 'string' ? parsed.note : '',
    };
  } catch {
    return { counts: {}, note: '' };
  }
}

export function CashCounterView({
  event,
  ledgerNetCash,
  ledgerNetTransfer,
  onUseAmountForEntry,
}: CashCounterViewProps) {
  const [counts, setCounts] = useState<CountMap>(() => loadSavedCounts().counts);
  const [countNote, setCountNote] = useState<string>(() => loadSavedCounts().note);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ counts, note: countNote }));
    } catch {
      // ignore storage quota errors
    }
  }, [counts, countNote]);

  const banknotes = THAI_DENOMINATIONS.filter((d) => d.kind === 'banknote');
  const coins = THAI_DENOMINATIONS.filter((d) => d.kind === 'coin');

  const totals = useMemo(() => {
    let noteSum = 0;
    let coinSum = 0;
    let notePieces = 0;
    let coinPieces = 0;
    for (const d of THAI_DENOMINATIONS) {
      const qty = Math.max(0, Math.floor(Number(counts[d.key] || 0) || 0));
      const sub = qty * d.value;
      if (d.kind === 'banknote') {
        noteSum += sub;
        notePieces += qty;
      } else {
        coinSum += sub;
        coinPieces += qty;
      }
    }
    const grandTotal = Math.round((noteSum + coinSum) * 100) / 100;
    const diff = Math.round((grandTotal - ledgerNetCash) * 100) / 100;
    return { noteSum, coinSum, notePieces, coinPieces, grandTotal, diff };
  }, [counts, ledgerNetCash]);

  function setQty(key: string, nextVal: number) {
    const safe = Math.max(0, Math.min(99999, Math.floor(nextVal)));
    setCounts((prev) => ({ ...prev, [key]: safe === 0 ? '' : String(safe) }));
    setConfirmReset(false);
  }

  function adjustQty(key: string, delta: number) {
    const current = Math.max(0, Math.floor(Number(counts[key] || 0) || 0));
    setQty(key, current + delta);
  }

  async function handleCopySummary() {
    const lines = [
      `รายงานนับเงินสด ${event.title} ${event.templeName}`,
      countNote ? `รอบ/หมายเหตุ: ${countNote}` : '',
      `เวลาที่นับ: ${new Date().toLocaleString('th-TH')}`,
      `--- ธนบัตร (${formatNumber(totals.notePieces)} ใบ) = ${formatBaht(totals.noteSum)} บาท ---`,
      ...banknotes
        .filter((d) => Number(counts[d.key] || 0) > 0)
        .map((d) => {
          const q = Number(counts[d.key]);
          return `${d.label} × ${formatNumber(q)} ${d.unit} = ${formatBaht(q * d.value)} บาท`;
        }),
      `--- เหรียญ (${formatNumber(totals.coinPieces)} เหรียญ) = ${formatBaht(totals.coinSum)} บาท ---`,
      ...coins
        .filter((d) => Number(counts[d.key] || 0) > 0)
        .map((d) => {
          const q = Number(counts[d.key]);
          return `${d.label} × ${formatNumber(q)} ${d.unit} = ${formatBaht(q * d.value)} บาท`;
        }),
      `รวมเงินสดที่นับได้จริง: ${formatBaht(totals.grandTotal)} บาท`,
      `เงินสดตามบัญชีระบบ: ${formatBaht(ledgerNetCash)} บาท`,
      `ผลต่าง: ${
        totals.diff === 0
          ? 'ตรงพอดี'
          : totals.diff > 0
            ? `เกิน +${formatBaht(totals.diff)} บาท`
            : `ขาด ${formatBaht(totals.diff)} บาท`
      }`,
      `เงินโอนคงเหลือในระบบ: ${formatBaht(ledgerNetTransfer)} บาท`,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // clipboard unavailable
    }
  }

  function renderDenomRow(item: DenominationItem) {
    const raw = counts[item.key] || '';
    const qty = Math.max(0, Math.floor(Number(raw || 0) || 0));
    const subtotal = Math.round(qty * item.value * 100) / 100;

    return (
      <div
        key={item.key}
        className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F8F7F4]/70 transition-colors"
      >
        <div className="min-w-[84px] sm:min-w-[100px]">
          <p className="font-mono text-sm sm:text-base font-semibold tabular-nums text-[#1C1B18]">
            {item.label}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={`ลดจำนวน ${item.label}`}
            onClick={() => adjustQty(item.key, -1)}
            disabled={qty === 0}
            className="w-9 h-9 rounded-md border border-[#E4DFD5] bg-[#F8F7F4] hover:bg-[#F1EFEA] flex items-center justify-center text-[#1C1B18] disabled:opacity-40 cursor-pointer no-print"
          >
            <Minus className="w-4 h-4" />
          </button>

          <input
            type="text"
            inputMode="numeric"
            aria-label={`จำนวน${item.unit} ${item.label}`}
            placeholder="0"
            value={raw}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/[^0-9]/g, '');
              setCounts((prev) => ({ ...prev, [item.key]: cleaned }));
              setConfirmReset(false);
            }}
            className="w-16 sm:w-20 h-9 px-2 text-center rounded-md border border-[#D1C9BA] bg-white font-mono text-sm sm:text-base font-medium tabular-nums text-[#1C1B18]"
          />

          <button
            type="button"
            aria-label={`เพิ่มจำนวน ${item.label}`}
            onClick={() => adjustQty(item.key, 1)}
            className="w-9 h-9 rounded-md border border-[#E4DFD5] bg-[#F8F7F4] hover:bg-[#F1EFEA] flex items-center justify-center text-[#1C1B18] cursor-pointer no-print"
          >
            <Plus className="w-4 h-4" />
          </button>

          <span className="hidden sm:inline text-xs text-[#787266] w-11 text-left ml-0.5">
            {item.unit}
          </span>
        </div>

        <div className="min-w-[84px] sm:min-w-[110px] text-right font-mono text-sm sm:text-base font-semibold tabular-nums text-[#1C1B18]">
          {formatBaht(subtotal)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1C1B18]">นับ / เช็คเงินสด</h2>
          <p className="text-sm text-[#5C574E] mt-1">
            นับธนบัตรและเหรียญจริง เทียบกับยอดเงินสดคงเหลือในบัญชีระบบแบบเรียลไทม์
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopySummary}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#D1C9BA] bg-white hover:bg-[#F1EFEA] text-xs sm:text-sm font-medium text-[#1C1B18] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4 text-[#0F6E4A]" /> : <Copy className="w-4 h-4" />}
            {copied ? 'คัดลอกแล้ว' : 'คัดลอกผลนับ'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#D1C9BA] bg-white hover:bg-[#F1EFEA] text-xs sm:text-sm font-medium text-[#1C1B18] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            พิมพ์ใบนับเงิน
          </button>
          {confirmReset ? (
            <button
              type="button"
              onClick={() => {
                setCounts({});
                setCountNote('');
                setConfirmReset(false);
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#B42318] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              ยืนยันล้างยอดนับ
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#E4DFD5] bg-white hover:bg-[#FDF0EF] hover:text-[#B42318] text-xs sm:text-sm font-medium text-[#5C574E] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              ล้างการนับ
            </button>
          )}
        </div>
      </div>

      {/* Print-only header */}
      <div className="hidden print-only border-b border-black pb-3 mb-4 text-center">
        <div className="w-14 h-14 rounded-full overflow-hidden mx-auto mb-2 bg-[#0F5C4E]">
          <img
            src="/src/assets/images/logo_wat_modern_1798194115439.jpg"
            alt="ตราสัญลักษณ์วัดประทุมวัน"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover scale-[1.06]"
          />
        </div>
        <h1 className="font-display text-xl font-bold text-black">
          ใบตรวจนับเงินสด {event.title} · {event.templeName}
        </h1>
        <p className="text-xs text-neutral-700 mt-1">
          {countNote ? `${countNote} · ` : ''}พิมพ์เมื่อ {new Date().toLocaleString('th-TH')}
        </p>
      </div>

      {/* Live Reconciliation KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-[#E4DFD5] border border-[#D1C9BA] rounded-xl overflow-hidden print-break-inside-avoid">
        <div className="bg-white p-5">
          <p className="text-xs text-[#787266]">เงินสดที่นับได้จริง</p>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#0F5C4E] mt-1.5">
            {formatBaht(totals.grandTotal)}
          </p>
          <p className="text-xs text-[#5C574E] mt-1 tabular-nums">
            ธนบัตร {formatBaht(totals.noteSum)} · เหรียญ {formatBaht(totals.coinSum)} บาท
          </p>
        </div>

        <div className="bg-white p-5">
          <p className="text-xs text-[#787266]">เงินสดคงเหลือตามบัญชีระบบ</p>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1C1B18] mt-1.5">
            {formatBaht(ledgerNetCash)}
          </p>
          <p className="text-xs text-[#5C574E] mt-1 tabular-nums">
            (ยอดโอนคงเหลือในระบบ {formatBaht(ledgerNetTransfer)} บาท)
          </p>
        </div>

        <div className="bg-white p-5">
          <p className="text-xs text-[#787266]">ผลต่าง (นับจริง − บัญชี)</p>
          <p
            className={`font-mono text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5 ${
              totals.diff === 0
                ? 'text-[#0F6E4A]'
                : totals.diff > 0
                  ? 'text-[#A87A24]'
                  : 'text-[#B42318]'
            }`}
          >
            {totals.diff > 0 ? '+' : ''}
            {formatBaht(totals.diff)}
          </p>
          <p
            className={`text-xs font-medium mt-1 ${
              totals.diff === 0
                ? 'text-[#0F6E4A]'
                : totals.diff > 0
                  ? 'text-[#A87A24]'
                  : 'text-[#B42318]'
            }`}
          >
            {totals.diff === 0
              ? 'ยอดตรงตามบัญชีพอดี'
              : totals.diff > 0
                ? 'เงินเกินกว่ายอดในระบบ'
                : 'เงินขาดจากยอดในระบบ'}
          </p>
        </div>
      </div>

      {/* Note + send counted total to Quick Entry */}
      <div className="bg-white border border-[#E4DFD5] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 no-print">
        <input
          type="text"
          maxLength={120}
          placeholder="หมายเหตุรอบการนับ เช่น นับปิดรอบเย็น 17:00 น. / ครุที่ 01"
          value={countNote}
          onChange={(e) => setCountNote(e.target.value)}
          className="flex-1 h-10 px-3.5 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] focus:bg-white focus:border-[#0F5C4E] text-sm text-[#1C1B18]"
        />
        <button
          type="button"
          disabled={totals.grandTotal <= 0}
          onClick={() => onUseAmountForEntry(totals.grandTotal)}
          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0F5C4E] hover:bg-[#0B473C] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          ส่งยอด {formatBaht(totals.grandTotal)} ไปบันทึกด่วน
        </button>
      </div>

      {/* Banknotes & Coins Grid */}
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <section className="bg-white border border-[#E4DFD5] rounded-xl overflow-hidden print-break-inside-avoid">
          <div className="px-5 py-3.5 border-b border-[#E4DFD5] bg-[#F8F7F4] flex items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[#1C1B18]">ธนบัตร</h3>
              <p className="text-xs text-[#787266] tabular-nums">รวม {formatNumber(totals.notePieces)} ใบ</p>
            </div>
            <span className="font-mono text-base font-semibold tabular-nums text-[#0F5C4E]">
              {formatBaht(totals.noteSum)} บาท
            </span>
          </div>
          <div className="divide-y divide-[#F1EFEA]">
            {banknotes.map(renderDenomRow)}
          </div>
        </section>

        <section className="bg-white border border-[#E4DFD5] rounded-xl overflow-hidden print-break-inside-avoid">
          <div className="px-5 py-3.5 border-b border-[#E4DFD5] bg-[#F8F7F4] flex items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[#1C1B18]">เหรียญ</h3>
              <p className="text-xs text-[#787266] tabular-nums">รวม {formatNumber(totals.coinPieces)} เหรียญ</p>
            </div>
            <span className="font-mono text-base font-semibold tabular-nums text-[#A87A24]">
              {formatBaht(totals.coinSum)} บาท
            </span>
          </div>
          <div className="divide-y divide-[#F1EFEA]">
            {coins.map(renderDenomRow)}
          </div>
        </section>
      </div>

      <p className="text-xs text-[#787266] no-print">
        ยอดนับจะถูกเก็บไว้ชั่วคราวบนเครื่องนี้โดยอัตโนมัติ ไม่กระทบยอดบัญชีจริงจนกว่าคุณจะนำไปกดบันทึกที่เมนู "บันทึกด่วน"
      </p>

      {/* Print-only signature row */}
      <div className="hidden print-only pt-10 grid grid-cols-2 gap-10 text-center text-sm text-black print-break-inside-avoid">
        <div>
          <p className="border-t border-black pt-2 mx-6">ผู้ตรวจนับเงินสด</p>
        </div>
        <div>
          <p className="border-t border-black pt-2 mx-6">ผู้ตรวจสอบ / พยาน</p>
        </div>
      </div>
    </div>
  );
}
