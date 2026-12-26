import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Minus, Plus, Printer, RotateCcw } from 'lucide-react';
import { THAI_DENOMINATIONS, type DenominationItem, type PhaPaEvent } from '../types/ledger';
import { formatBaht, formatNumber, toThaiBahtText } from '../lib/ledgerUtils';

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

  const isBlankSheet = totals.grandTotal === 0 && totals.notePieces === 0 && totals.coinPieces === 0;
  const totalPieces = totals.notePieces + totals.coinPieces;
  const printedAt = new Date().toLocaleString('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  function renderPrintDenomRows(items: DenominationItem[], padEmptyRows = 0) {
    return (
      <>
        {items.map((item) => {
          const qty = Math.max(0, Math.floor(Number(counts[item.key] || 0) || 0));
          const subtotal = Math.round(qty * item.value * 100) / 100;
          return (
            <tr key={item.key} className="border-b border-[#D8D3C8]">
              <td className="px-3 py-2 text-[12px] font-semibold text-[#1C1B18] whitespace-nowrap">
                {item.label}
              </td>
              <td className="px-2 py-2 text-center font-mono text-[12px] tabular-nums text-[#1C1B18] border-l border-[#E4DFD5]">
                {isBlankSheet ? (
                  <span className="inline-block w-12 border-b border-dotted border-[#9CA3AF]">&nbsp;</span>
                ) : qty > 0 ? (
                  formatNumber(qty)
                ) : (
                  <span className="text-[#9CA3AF]">-</span>
                )}
              </td>
              <td className="px-3 py-2 text-right font-mono text-[12px] tabular-nums font-medium text-[#1C1B18] border-l border-[#E4DFD5]">
                {isBlankSheet ? (
                  <span className="inline-block w-16 border-b border-dotted border-[#9CA3AF]">&nbsp;</span>
                ) : subtotal > 0 ? (
                  formatBaht(subtotal)
                ) : (
                  <span className="text-[#9CA3AF]">-</span>
                )}
              </td>
            </tr>
          );
        })}
        {Array.from({ length: padEmptyRows }).map((_, idx) => (
          <tr key={`pad-${idx}`} className="border-b border-[#D8D3C8]">
            <td className="px-3 py-2 text-[12px] text-transparent select-none">-</td>
            <td className="px-2 py-2 border-l border-[#E4DFD5] text-transparent select-none">-</td>
            <td className="px-3 py-2 border-l border-[#E4DFD5] text-transparent select-none">-</td>
          </tr>
        ))}
      </>
    );
  }

  return (
    <div>
      {/* ===== SCREEN UI (interactive) ===== */}
      <div className="space-y-6 no-print">
        {/* Header actions */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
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

        {/* Live Reconciliation KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-[#E4DFD5] border border-[#D1C9BA] rounded-xl overflow-hidden">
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
        <div className="bg-white border border-[#E4DFD5] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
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
          <section className="bg-white border border-[#E4DFD5] rounded-xl overflow-hidden">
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

          <section className="bg-white border border-[#E4DFD5] rounded-xl overflow-hidden">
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

        <p className="text-xs text-[#787266]">
          ยอดนับจะถูกเก็บไว้ชั่วคราวบนเครื่องนี้โดยอัตโนมัติ ไม่กระทบยอดบัญชีจริงจนกว่าคุณจะนำไปกดบันทึกที่เมนู "บันทึกด่วน"
        </p>
      </div>

      {/* ===== DEDICATED SINGLE-PAGE A4 PRINT SHEET ===== */}
      <article className="hidden print-only text-[#1C1B18] bg-white print-break-inside-avoid">
        {/* Official compact horizontal header */}
        <header className="flex items-center justify-between gap-4 border-b-2 border-[#0F5C4E] pb-3 mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-14 h-14 rounded-full overflow-hidden shrink-0 bg-[#0F5C4E]">
              <img
                src="/src/assets/images/logo_wat_3d_1798201529248.jpg"
                alt="ตราสัญลักษณ์วัดประทุมวัน"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-[1.09]"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#0F5C4E] leading-snug">
                แบบฟอร์มตรวจสอบเงินสดหน้างาน · ประจำปี พ.ศ. {event.yearBE}
              </p>
              <h1 className="font-display text-[20px] font-bold text-[#1C1B18] leading-tight">
                ใบตรวจนับเงินสด {event.title}
              </h1>
              <p className="text-[11px] text-[#4B463F] leading-snug mt-0.5">
                {event.templeName} {event.location}
              </p>
            </div>
          </div>
          <div className="text-right text-[10px] text-[#4B463F] shrink-0 leading-relaxed">
            <p className="font-semibold text-[#1C1B18]">วันที่พิมพ์เอกสาร</p>
            <p>{printedAt}</p>
            <p className="text-[#0F5C4E] font-medium mt-0.5">เอกสารต้นฉบับ (1 หน้า)</p>
          </div>
        </header>

        {/* Meta strip: Round / Note + Location */}
        <div className="grid grid-cols-12 gap-3 bg-[#F6F4EF] border border-[#D8D3C8] rounded-md px-3.5 py-2 mb-3 text-[11px]">
          <div className="col-span-7 flex items-baseline gap-2 min-w-0">
            <span className="font-semibold text-[#1C1B18] whitespace-nowrap">รอบการนับ / หมายเหตุ:</span>
            {countNote.trim() ? (
              <span className="text-[#1C1B18] font-medium truncate leading-normal">{countNote}</span>
            ) : (
              <span className="flex-1 border-b border-dotted border-[#8C8579]">&nbsp;</span>
            )}
          </div>
          <div className="col-span-5 flex items-baseline gap-2">
            <span className="font-semibold text-[#1C1B18] whitespace-nowrap">เวลาเริ่ม–สิ้นสุด:</span>
            <span className="flex-1 border-b border-dotted border-[#8C8579]">&nbsp;</span>
          </div>
        </div>

        {/* Reconciliation KPI Strip (strict 3 columns) */}
        <div className="grid grid-cols-3 border border-[#0F5C4E]/40 rounded-md overflow-hidden mb-3.5">
          <div className="p-3 bg-[#EBF4F1]/60 border-r border-[#D1C9BA]">
            <p className="text-[11px] font-medium text-[#0F5C4E]">เงินสดที่นับได้จริง</p>
            <p className="font-mono text-[22px] font-bold tabular-nums text-[#0F5C4E] leading-tight mt-1">
              {isBlankSheet ? '_____________' : formatBaht(totals.grandTotal)}
            </p>
            <p className="text-[10px] text-[#4B463F] mt-1 tabular-nums">
              ธนบัตร {isBlankSheet ? '-' : formatBaht(totals.noteSum)} · เหรียญ {isBlankSheet ? '-' : formatBaht(totals.coinSum)} บาท
            </p>
          </div>
          <div className="p-3 bg-white border-r border-[#D1C9BA]">
            <p className="text-[11px] font-medium text-[#4B463F]">เงินสดคงเหลือตามบัญชีระบบ</p>
            <p className="font-mono text-[22px] font-bold tabular-nums text-[#1C1B18] leading-tight mt-1">
              {formatBaht(ledgerNetCash)}
            </p>
            <p className="text-[10px] text-[#4B463F] mt-1 tabular-nums">
              เงินโอนคงเหลือในระบบ {formatBaht(ledgerNetTransfer)} บาท
            </p>
          </div>
          <div className="p-3 bg-white">
            <p className="text-[11px] font-medium text-[#4B463F]">ผลต่าง (นับจริง − บัญชี)</p>
            <p
              className={`font-mono text-[22px] font-bold tabular-nums leading-tight mt-1 ${
                isBlankSheet
                  ? 'text-[#1C1B18]'
                  : totals.diff === 0
                    ? 'text-[#0F6E4A]'
                    : totals.diff > 0
                      ? 'text-[#A87A24]'
                      : 'text-[#B42318]'
              }`}
            >
              {isBlankSheet ? '_____________' : `${totals.diff > 0 ? '+' : ''}${formatBaht(totals.diff)}`}
            </p>
            <p className="text-[10px] font-medium mt-1 text-[#4B463F]">
              {isBlankSheet
                ? '[ ] ตรงพอดี   [ ] เกิน   [ ] ขาด'
                : totals.diff === 0
                  ? 'สถานะ: ยอดตรงตามบัญชีพอดี'
                  : totals.diff > 0
                    ? 'สถานะ: เงินเกินกว่ายอดในระบบ'
                    : 'สถานะ: เงินขาดจากยอดในระบบ'}
            </p>
          </div>
        </div>

        {/* Side-by-side Banknotes & Coins Tables (strict 2 columns) */}
        <div className="grid grid-cols-2 gap-3.5 mb-3.5">
          {/* Banknotes Table */}
          <div className="border border-[#B9B2A3] rounded-md overflow-hidden">
            <div className="bg-[#0F5C4E] text-white px-3 py-1.5 flex items-baseline justify-between">
              <span className="text-[12px] font-semibold">รายการธนบัตร</span>
              <span className="text-[10px] opacity-90 tabular-nums">
                {isBlankSheet ? 'รวม _______ ใบ' : `รวม ${formatNumber(totals.notePieces)} ใบ`}
              </span>
            </div>
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-[#F6F4EF] border-b border-[#B9B2A3] text-[11px] text-[#4B463F]">
                  <th className="px-3 py-1.5 text-left font-semibold">ชนิดราคา</th>
                  <th className="px-2 py-1.5 text-center font-semibold border-l border-[#E4DFD5] w-[86px]">
                    จำนวน (ใบ)
                  </th>
                  <th className="px-3 py-1.5 text-right font-semibold border-l border-[#E4DFD5] w-[108px]">
                    เป็นเงิน (บาท)
                  </th>
                </tr>
              </thead>
              <tbody>{renderPrintDenomRows(banknotes, Math.max(0, coins.length - banknotes.length))}</tbody>
              <tfoot>
                <tr className="bg-[#EBF4F1] border-t-2 border-[#0F5C4E] text-[12px] font-bold">
                  <td className="px-3 py-2 text-[#0F5C4E]">รวมธนบัตร</td>
                  <td className="px-2 py-2 text-center font-mono tabular-nums text-[#0F5C4E] border-l border-[#D1C9BA]">
                    {isBlankSheet ? '-' : formatNumber(totals.notePieces)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-[#0F5C4E] border-l border-[#D1C9BA]">
                    {isBlankSheet ? '-' : formatBaht(totals.noteSum)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Coins Table */}
          <div className="border border-[#B9B2A3] rounded-md overflow-hidden">
            <div className="bg-[#A87A24] text-white px-3 py-1.5 flex items-baseline justify-between">
              <span className="text-[12px] font-semibold">รายการเหรียญ</span>
              <span className="text-[10px] opacity-90 tabular-nums">
                {isBlankSheet ? 'รวม _______ เหรียญ' : `รวม ${formatNumber(totals.coinPieces)} เหรียญ`}
              </span>
            </div>
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-[#F6F4EF] border-b border-[#B9B2A3] text-[11px] text-[#4B463F]">
                  <th className="px-3 py-1.5 text-left font-semibold">ชนิดราคา</th>
                  <th className="px-2 py-1.5 text-center font-semibold border-l border-[#E4DFD5] w-[86px]">
                    จำนวน (เหรียญ)
                  </th>
                  <th className="px-3 py-1.5 text-right font-semibold border-l border-[#E4DFD5] w-[108px]">
                    เป็นเงิน (บาท)
                  </th>
                </tr>
              </thead>
              <tbody>{renderPrintDenomRows(coins)}</tbody>
              <tfoot>
                <tr className="bg-[#FBF5E8] border-t-2 border-[#A87A24] text-[12px] font-bold">
                  <td className="px-3 py-2 text-[#845E16]">รวมเหรียญ</td>
                  <td className="px-2 py-2 text-center font-mono tabular-nums text-[#845E16] border-l border-[#E4DFD5]">
                    {isBlankSheet ? '-' : formatNumber(totals.coinPieces)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-[#845E16] border-l border-[#E4DFD5]">
                    {isBlankSheet ? '-' : formatBaht(totals.coinSum)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Grand Total Bar + Thai Baht text */}
        <div className="border-2 border-[#0F5C4E] rounded-md overflow-hidden mb-3.5">
          <div className="bg-[#EBF4F1] px-4 py-2.5 flex items-baseline justify-between gap-4">
            <div>
              <p className="text-[13px] font-bold text-[#0F5C4E]">
                รวมเงินสดทั้งสิ้น (ธนบัตร + เหรียญ)
              </p>
              <p className="text-[10px] text-[#4B463F] tabular-nums">
                {isBlankSheet
                  ? 'จำนวนรวมทั้งหมด __________ ใบ/เหรียญ'
                  : `จำนวนรวมทั้งหมด ${formatNumber(totalPieces)} ชิ้น (ธนบัตร ${formatNumber(totals.notePieces)} ใบ · เหรียญ ${formatNumber(totals.coinPieces)} เหรียญ)`}
              </p>
            </div>
            <div className="text-right">
              <span className="font-mono text-[24px] font-bold tabular-nums text-[#0F5C4E]">
                {isBlankSheet ? '________________' : formatBaht(totals.grandTotal)}
              </span>
              <span className="text-[13px] font-semibold text-[#0F5C4E] ml-1.5">บาท</span>
            </div>
          </div>
          <div className="bg-white border-t border-[#D1C9BA] px-4 py-2 flex items-baseline gap-2 text-[11px]">
            <span className="font-semibold text-[#4B463F] whitespace-nowrap">จำนวนเงิน (ตัวอักษร):</span>
            {isBlankSheet ? (
              <span className="flex-1 border-b border-dotted border-[#8C8579]">&nbsp;</span>
            ) : (
              <span className="font-semibold text-[#1C1B18]">({toThaiBahtText(totals.grandTotal)})</span>
            )}
          </div>
        </div>

        {/* Optional Notes / Committee remarks box */}
        <div className="border border-[#D8D3C8] rounded-md px-3.5 py-2.5 mb-5">
          <p className="text-[11px] font-semibold text-[#1C1B18] mb-2">
            บันทึกเพิ่มเติม / การนำส่งเงินสด (เช่น ฝากเข้าบัญชีธนาคาร / เก็บรักษาไว้ที่กรรมการ)
          </p>
          <div className="space-y-4 pt-1">
            <div className="border-b border-dotted border-[#9CA3AF] h-3" />
            <div className="border-b border-dotted border-[#9CA3AF] h-3" />
          </div>
        </div>

        {/* Official 3-Column Signature Block */}
        <div className="grid grid-cols-3 gap-6 pt-4 text-center text-[11px]">
          <div>
            <div className="h-9" />
            <p className="border-t border-[#4B463F] pt-1.5 mx-2 font-semibold text-[#1C1B18]">
              ผู้ตรวจนับเงินสด
            </p>
            <p className="text-[10px] text-[#5C574E] mt-1">( .............................................. )</p>
            <p className="text-[10px] text-[#5C574E] mt-1">วันที่ ......... / ......... / .........</p>
          </div>
          <div>
            <div className="h-9" />
            <p className="border-t border-[#4B463F] pt-1.5 mx-2 font-semibold text-[#1C1B18]">
              ผู้ตรวจสอบ (กรรมการ)
            </p>
            <p className="text-[10px] text-[#5C574E] mt-1">( .............................................. )</p>
            <p className="text-[10px] text-[#5C574E] mt-1">วันที่ ......... / ......... / .........</p>
          </div>
          <div>
            <div className="h-9" />
            <p className="border-t border-[#4B463F] pt-1.5 mx-2 font-semibold text-[#1C1B18]">
              พยาน / ประธานคณะกรรมการ
            </p>
            <p className="text-[10px] text-[#5C574E] mt-1">( .............................................. )</p>
            <p className="text-[10px] text-[#5C574E] mt-1">วันที่ ......... / ......... / .........</p>
          </div>
        </div>

        {/* Subtle single-page footer */}
        <footer className="mt-6 pt-2 border-t border-[#E4DFD5] flex items-center justify-between text-[9px] text-[#787266]">
          <span>เอกสารจากระบบบัญชีผ้าป่าสามัคคี · {event.templeName} {event.location}</span>
          <span className="font-mono">หน้า 1 / 1</span>
        </footer>
      </article>
    </div>
  );
}
