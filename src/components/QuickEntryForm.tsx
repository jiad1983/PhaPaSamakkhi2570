import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  Calculator,
  Check,
  Gift,
  HeartHandshake,
  Lock,
  Minus,
  Plus,
  QrCode,
  Smartphone,
  Trees,
  Unlock,
  X,
} from 'lucide-react';
import {
  clampStr,
  EXPENSE_CATEGORIES,
  getCategoryMeta,
  getTodayIsoDate,
  INCOME_CATEGORIES,
  QUICK_AMOUNTS,
  THAI_DENOMINATIONS,
  VALIDATION,
  type IncomeCategory,
  type LedgerTransaction,
  type PaymentMethod,
  type TransactionCategory,
  type TransactionType,
} from '../types/ledger';
import { formatBaht } from '../lib/ledgerUtils';

const INCOME_ICON_MAP: Record<IncomeCategory, { src: string; alt: string; scaleClass?: string }> = {
  sai: {
    src: '/src/assets/images/icon_phapa_sai_1798130804268.jpg',
    alt: 'ไอคอนผ้าป่าสาย',
  },
  khru: {
    src: '/src/assets/images/icon_phapa_khru_1798130802078.jpg',
    alt: 'ไอคอนผ้าป่าครุ',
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

function IncomeFallbackIcon({ id, color }: { id: IncomeCategory; color: string }) {
  const props = { className: 'w-5 h-5 shrink-0', style: { color }, 'aria-hidden': true as const };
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

export interface QuickEntryPayload {
  type: TransactionType;
  category: TransactionCategory;
  amount: number;
  donorOrTitle: string;
  groupRef: string;
  paymentMethod: PaymentMethod;
  note: string;
  eventDate: string;
}

interface QuickEntryFormProps {
  stationLabel: string;
  recentTransactions: LedgerTransaction[];
  isSubmitting: boolean;
  prefillAmount?: number | null;
  onClearPrefillAmount?: () => void;
  onSubmit: (payload: QuickEntryPayload) => Promise<void>;
  onStationChangeClick: () => void;
}

const INLINE_DENOMS = THAI_DENOMINATIONS.filter((d) => d.value >= 1);

export function QuickEntryForm({
  stationLabel,
  recentTransactions,
  isSubmitting,
  prefillAmount,
  onClearPrefillAmount,
  onSubmit,
  onStationChangeClick,
}: QuickEntryFormProps) {
  const [txType, setTxType] = useState<TransactionType>('income');
  const [category, setCategory] = useState<TransactionCategory>('sai');
  const [amountInput, setAmountInput] = useState('');
  const [combinedDetail, setCombinedDetail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [eventDate, setEventDate] = useState(getTodayIsoDate());
  const [keepDetail, setKeepDetail] = useState(false);
  const [showOptional, setShowOptional] = useState(false);
  const [showMiniCounter, setShowMiniCounter] = useState(false);
  const [miniCounts, setMiniCounts] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState('');
  const [lastSavedText, setLastSavedText] = useState('');
  const [failedIcons, setFailedIcons] = useState<Partial<Record<IncomeCategory, boolean>>>({});

  const amountRef = useRef<HTMLInputElement>(null);
  const detailRef = useRef<HTMLInputElement>(null);

  const categories = txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const activeMeta = getCategoryMeta(category);

  // Receive counted cash total from the CashCounterView tab
  useEffect(() => {
    if (prefillAmount && prefillAmount > 0) {
      setAmountInput(String(prefillAmount));
      setPaymentMethod('cash');
      onClearPrefillAmount?.();
      amountRef.current?.focus();
    }
  }, [prefillAmount, onClearPrefillAmount]);

  const miniCountTotal = useMemo(() => {
    let sum = 0;
    for (const d of INLINE_DENOMS) {
      const qty = Math.max(0, Math.floor(Number(miniCounts[d.key] || 0) || 0));
      sum += qty * d.value;
    }
    return Math.round(sum * 100) / 100;
  }, [miniCounts]);

  // Recent combined donor/line suggestions for the active category
  const recentDetails = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const tx of recentTransactions) {
      if (tx.category !== category) continue;
      const combined = [tx.donorOrTitle, tx.groupRef].filter(Boolean).join(' · ').trim();
      if (combined && !seen.has(combined)) {
        seen.add(combined);
        list.push(combined);
        if (list.length >= 5) break;
      }
    }
    return list;
  }, [recentTransactions, category]);

  useEffect(() => {
    if (!lastSavedText) return;
    const timer = window.setTimeout(() => setLastSavedText(''), 3200);
    return () => window.clearTimeout(timer);
  }, [lastSavedText]);

  // Keyboard shortcuts 1–4 (income) / 1–6 (expense)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < categories.length) {
        const picked = categories[idx];
        setCategory(picked.id);
        setPaymentMethod(picked.defaultPayment);
        amountRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [categories]);

  const parsedAmount = useMemo(() => {
    const cleaned = amountInput.replace(/,/g, '').trim();
    if (!cleaned) return 0;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : NaN;
  }, [amountInput]);

  function handleTypeSwitch(nextType: TransactionType) {
    if (nextType === txType) return;
    setTxType(nextType);
    const defaultCat = nextType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0];
    setCategory(defaultCat.id);
    setPaymentMethod(defaultCat.defaultPayment);
    setErrorMsg('');
  }

  function handleCategoryPick(catId: TransactionCategory) {
    setCategory(catId);
    const meta = getCategoryMeta(catId);
    setPaymentMethod(meta.defaultPayment);
    setErrorMsg('');
  }

  function handleQuickAdd(delta: number) {
    const base = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;
    const next = Math.min(base + delta, VALIDATION.maxAmount);
    setAmountInput(String(next));
    setErrorMsg('');
  }

  function adjustMiniQty(key: string, delta: number) {
    setMiniCounts((prev) => {
      const current = Math.max(0, Math.floor(Number(prev[key] || 0) || 0));
      const next = Math.max(0, current + delta);
      return { ...prev, [key]: next === 0 ? '' : String(next) };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('กรุณากรอกจำนวนเงินที่มากกว่า 0 บาท');
      amountRef.current?.focus();
      return;
    }
    if (parsedAmount > VALIDATION.maxAmount) {
      setErrorMsg(`จำนวนเงินต้องไม่เกิน ${formatBaht(VALIDATION.maxAmount)} บาทต่อรายการ`);
      return;
    }

    const fallbackDetail =
      txType === 'income' ? 'ผู้ไม่ประสงค์ออกนาม' : activeMeta.label;

    const finalDetail = clampStr(
      combinedDetail.trim() || fallbackDetail,
      VALIDATION.donorOrTitleMaxLength,
    );
    const finalNote = clampStr(note, VALIDATION.noteMaxLength);

    if (!finalDetail) {
      setErrorMsg('กรุณาระบุชื่อผู้บริจาคหรือรายละเอียดรายการ');
      detailRef.current?.focus();
      return;
    }

    if (!VALIDATION.eventDatePattern.test(eventDate)) {
      setErrorMsg('รูปแบบวันที่ไม่ถูกต้อง');
      return;
    }

    try {
      await onSubmit({
        type: txType,
        category,
        amount: Math.round(parsedAmount * 100) / 100,
        donorOrTitle: finalDetail,
        groupRef: '',
        paymentMethod,
        note: finalNote,
        eventDate,
      });

      setLastSavedText(
        `บันทึก${txType === 'income' ? 'รายรับ' : 'รายจ่าย'} ${formatBaht(parsedAmount)} บาท (${activeMeta.shortLabel}) เรียบร้อย`,
      );
      setAmountInput('');
      setNote('');
      setMiniCounts({});
      if (!keepDetail) {
        setCombinedDetail('');
      }
      amountRef.current?.focus();
    } catch {
      setErrorMsg('บันทึกไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองอีกครั้ง');
    }
  }

  return (
    <section
      aria-label="แบบฟอร์มบันทึกด่วน"
      className="bg-white border border-[#E4DFD5] rounded-xl p-5 sm:p-6"
    >
      {/* Header row */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#1C1B18] leading-snug">
            บันทึกด่วน
          </h2>
          <p className="text-xs text-[#787266] mt-0.5 flex items-center gap-1.5 flex-wrap">
            <span>จุดบันทึก: {stationLabel || 'ไม่ระบุจุด'}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onStationChangeClick}
              className="text-[#0F5C4E] hover:underline font-medium cursor-pointer"
            >
              เปลี่ยนจุด
            </button>
          </p>
        </div>

        {/* Income / Expense Segmented Control */}
        <div className="inline-flex p-1 bg-[#F1EFEA] rounded-lg shrink-0" role="tablist" aria-label="ประเภทรายการ">
          <button
            type="button"
            role="tab"
            aria-selected={txType === 'income'}
            onClick={() => handleTypeSwitch('income')}
            className={`px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              txType === 'income'
                ? 'bg-[#0F5C4E] text-white'
                : 'text-[#5C574E] hover:text-[#1C1B18]'
            }`}
          >
            รายรับ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={txType === 'expense'}
            onClick={() => handleTypeSwitch('expense')}
            className={`px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              txType === 'expense'
                ? 'bg-[#B42318] text-white'
                : 'text-[#5C574E] hover:text-[#1C1B18]'
            }`}
          >
            รายจ่าย
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Category quick selector */}
        <div>
          <label className="block text-xs font-medium text-[#5C574E] mb-2">
            {txType === 'income' ? 'เลือกรายรับผ้าป่า (กดปุ่ม 1–4 ได้)' : 'เลือกหมวดรายจ่าย'}
          </label>
          <div className={`grid gap-2 ${txType === 'income' ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
            {categories.map((cat) => {
              const isSelected = category === cat.id;
              const incomeId = txType === 'income' ? (cat.id as IncomeCategory) : null;
              const iconMeta = incomeId ? INCOME_ICON_MAP[incomeId] : null;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryPick(cat.id)}
                  className={`${
                    incomeId ? 'min-h-[52px] px-2 sm:px-2.5 py-2' : 'min-h-[46px] px-3 py-2.5'
                  } rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-1.5 sm:gap-2 ${
                    isSelected
                      ? txType === 'income'
                        ? 'bg-[#EBF4F1] border-[#0F5C4E] text-[#0F5C4E]'
                        : 'bg-[#FDF0EF] border-[#B42318] text-[#B42318]'
                      : 'bg-[#F8F7F4] border-[#E4DFD5] text-[#1C1B18] hover:border-[#D1C9BA]'
                  }`}
                >
                  <span className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                    {incomeId && iconMeta && (
                      <span
                        className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg overflow-hidden shrink-0 border flex items-center justify-center bg-[#F4F1EB] ${
                          isSelected ? 'border-[#0F5C4E]/35' : 'border-[#E4DFD5]'
                        }`}
                      >
                        {!failedIcons[incomeId] ? (
                          <img
                            src={iconMeta.src}
                            alt={iconMeta.alt}
                            referrerPolicy="no-referrer"
                            onError={() => setFailedIcons((prev) => ({ ...prev, [incomeId]: true }))}
                            className={`w-full h-full object-cover ${iconMeta.scaleClass ?? ''}`}
                          />
                        ) : (
                          <IncomeFallbackIcon id={incomeId} color={cat.barColor} />
                        )}
                      </span>
                    )}
                    <span className="text-[13px] sm:text-sm font-medium leading-normal py-0.5 whitespace-nowrap">
                      {cat.shortLabel}
                    </span>
                  </span>
                  <span
                    className={`hidden sm:inline font-mono text-xs tabular-nums shrink-0 ${
                      isSelected ? 'opacity-80' : 'text-[#787266]'
                    }`}
                  >
                    {cat.shortcut}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[#787266] mt-2">{activeMeta.description}</p>
        </div>

        {/* Amount input + inline cash counter toggle + rapid denomination buttons */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <label htmlFor="quick-amount" className="text-xs font-medium text-[#5C574E]">
              จำนวนเงิน (บาท) *
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowMiniCounter((prev) => !prev)}
                className={`text-xs inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  showMiniCounter ? 'text-[#0F5C4E] font-medium' : 'text-[#5C574E] hover:text-[#1C1B18]'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                {showMiniCounter ? 'ซ่อนตัวนับเงิน' : 'นับธนบัตร/เหรียญ'}
              </button>
              {amountInput && (
                <button
                  type="button"
                  onClick={() => {
                    setAmountInput('');
                    amountRef.current?.focus();
                  }}
                  className="text-xs text-[#787266] hover:text-[#1C1B18] inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  ล้างยอด
                </button>
              )}
            </div>
          </div>

          <div className="relative">
            <input
              ref={amountRef}
              id="quick-amount"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={amountInput}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9.,]/g, '');
                setAmountInput(raw);
                if (errorMsg) setErrorMsg('');
              }}
              className={`w-full h-14 pl-4 pr-14 rounded-lg border bg-[#F8F7F4] focus:bg-white font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1C1B18] placeholder:text-[#B5AEA1] transition-colors ${
                txType === 'income'
                  ? 'border-[#D1C9BA] focus:border-[#0F5C4E]'
                  : 'border-[#D1C9BA] focus:border-[#B42318]'
              }`}
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-[#787266] pointer-events-none">
              บาท
            </span>
          </div>

          {/* Collapsible inline denomination counter (original compact grid with -/+ steppers) */}
          {showMiniCounter && (
            <div className="mt-3 p-3.5 sm:p-4 rounded-lg bg-[#F8F7F4] border border-[#E4DFD5] space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {INLINE_DENOMS.map((d) => {
                  const raw = miniCounts[d.key] || '';
                  const qty = Math.max(0, Math.floor(Number(raw || 0) || 0));
                  return (
                    <div key={d.key} className="space-y-1">
                      <label className="block font-mono text-xs text-[#5C574E] tabular-nums">
                        {d.label}
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`ลดจำนวน ${d.label}`}
                          onClick={() => adjustMiniQty(d.key, -1)}
                          disabled={qty === 0}
                          className="w-8 h-9 rounded-md border border-[#E4DFD5] bg-white hover:bg-[#F1EFEA] flex items-center justify-center text-[#1C1B18] shrink-0 disabled:opacity-40 cursor-pointer transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label={`จำนวน${d.unit} ${d.label}`}
                          placeholder="0"
                          value={raw}
                          onChange={(e) => {
                            const cleaned = e.target.value.replace(/[^0-9]/g, '');
                            setMiniCounts((prev) => ({ ...prev, [d.key]: cleaned }));
                          }}
                          className="flex-1 min-w-0 h-9 px-1.5 text-center rounded-md border border-[#D1C9BA] bg-white font-mono text-sm tabular-nums text-[#1C1B18]"
                        />
                        <button
                          type="button"
                          aria-label={`เพิ่มจำนวน ${d.label}`}
                          onClick={() => adjustMiniQty(d.key, 1)}
                          className="w-8 h-9 rounded-md border border-[#E4DFD5] bg-white hover:bg-[#F1EFEA] flex items-center justify-center text-[#1C1B18] shrink-0 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="pt-2.5 border-t border-[#E4DFD5] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#5C574E]">
                  รวมนับได้{' '}
                  <strong className="font-mono text-sm tabular-nums text-[#0F5C4E]">
                    {formatBaht(miniCountTotal)}
                  </strong>{' '}
                  บาท
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMiniCounts({})}
                    className="px-2.5 py-1.5 rounded-md text-xs text-[#5C574E] hover:bg-[#E4DFD5]/60 cursor-pointer"
                  >
                    ล้าง
                  </button>
                  <button
                    type="button"
                    disabled={miniCountTotal <= 0}
                    onClick={() => {
                      setAmountInput(String(miniCountTotal));
                      setPaymentMethod('cash');
                      setShowMiniCounter(false);
                      amountRef.current?.focus();
                    }}
                    className="px-3 py-1.5 rounded-md bg-[#0F5C4E] hover:bg-[#0B473C] text-white text-xs font-medium cursor-pointer disabled:opacity-45 transition-colors"
                  >
                    ใช้ยอดนี้
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 mt-2.5">
            {QUICK_AMOUNTS.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => handleQuickAdd(val)}
                className="min-h-[38px] px-2 rounded-md border border-[#E4DFD5] bg-white hover:bg-[#F1EFEA] font-mono text-xs font-medium tabular-nums text-[#1C1B18] transition-colors cursor-pointer"
              >
                +{val.toLocaleString('en-US')}
              </button>
            ))}
          </div>
        </div>

        {/* Unified single field: Donor / Host / Line / Village / Chair */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="quick-detail" className="text-xs font-medium text-[#5C574E]">
              {txType === 'income' ? activeMeta.groupLabel : 'รายการจ่าย / ร้านค้า / ผู้เบิก'}
            </label>
            <button
              type="button"
              onClick={() => setKeepDetail((prev) => !prev)}
              className={`text-xs inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 ${
                keepDetail ? 'text-[#0F5C4E] font-medium' : 'text-[#787266] hover:text-[#1C1B18]'
              }`}
              title="เปิดไว้เพื่อคงข้อความเดิมหลังบันทึกเสร็จ ช่วยคีย์หลายซองจากสายเดียวกันได้เร็วขึ้น"
            >
              {keepDetail ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              {keepDetail ? 'คงค่าเดิมไว้' : 'คงค่าไว้'}
            </button>
          </div>
          <input
            ref={detailRef}
            id="quick-detail"
            type="text"
            maxLength={VALIDATION.donorOrTitleMaxLength}
            placeholder={activeMeta.donorPlaceholder}
            value={combinedDetail}
            onChange={(e) => setCombinedDetail(e.target.value)}
            className="w-full h-11 px-3.5 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] focus:bg-white focus:border-[#0F5C4E] text-sm text-[#1C1B18] placeholder:text-[#9A9385] transition-colors"
          />
          {txType === 'income' && !combinedDetail.trim() && (
            <p className="text-[11px] text-[#787266] mt-1.5">
              หากเว้นว่างไว้จะบันทึกเป็น “ผู้ไม่ประสงค์ออกนาม”
            </p>
          )}
          {recentDetails.length > 0 && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-xs">
              <span className="text-[#787266]">ใช้ล่าสุด:</span>
              {recentDetails.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setCombinedDetail(d)}
                  className="text-[#0F5C4E] hover:underline cursor-pointer leading-normal py-0.5 truncate max-w-[220px]"
                >
                  {d}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Payment method toggle */}
        <div>
          <span className="block text-xs font-medium text-[#5C574E] mb-1.5">ช่องทางรับ/จ่าย</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPaymentMethod('cash')}
              className={`min-h-[42px] px-3 rounded-lg border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                paymentMethod === 'cash'
                  ? 'bg-[#1C1B18] border-[#1C1B18] text-white'
                  : 'bg-[#F8F7F4] border-[#E4DFD5] text-[#5C574E] hover:text-[#1C1B18]'
              }`}
            >
              <Banknote className="w-4 h-4" />
              เงินสด
            </button>
            <button
              type="button"
              onClick={() => setPaymentMethod('transfer')}
              className={`min-h-[42px] px-3 rounded-lg border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                paymentMethod === 'transfer'
                  ? 'bg-[#1C1B18] border-[#1C1B18] text-white'
                  : 'bg-[#F8F7F4] border-[#E4DFD5] text-[#5C574E] hover:text-[#1C1B18]'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              โอนเงิน
            </button>
          </div>
        </div>

        {/* Optional date & note collapsible */}
        <div>
          <button
            type="button"
            onClick={() => setShowOptional((prev) => !prev)}
            className="text-xs text-[#5C574E] hover:text-[#1C1B18] underline underline-offset-4 cursor-pointer"
          >
            {showOptional ? 'ซ่อนวันที่ / หมายเหตุเพิ่มเติม' : 'เพิ่มวันที่ / หมายเหตุ (ถ้ามี)'}
          </button>

          {showOptional && (
            <div className="grid sm:grid-cols-2 gap-3 mt-3">
              <div>
                <label htmlFor="quick-date" className="block text-xs text-[#5C574E] mb-1">
                  วันที่รายการ
                </label>
                <input
                  id="quick-date"
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] focus:bg-white text-sm font-mono tabular-nums text-[#1C1B18]"
                />
              </div>
              <div>
                <label htmlFor="quick-note" className="block text-xs text-[#5C574E] mb-1">
                  หมายเหตุ
                </label>
                <input
                  id="quick-note"
                  type="text"
                  maxLength={VALIDATION.noteMaxLength}
                  placeholder="รายละเอียดเพิ่มเติม"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] focus:bg-white text-sm text-[#1C1B18] placeholder:text-[#9A9385]"
                />
              </div>
            </div>
          )}
        </div>

        {errorMsg && (
          <p role="alert" className="text-sm text-[#B42318] bg-[#FDF0EF] border border-[#F5C6C2] rounded-lg px-3.5 py-2.5">
            {errorMsg}
          </p>
        )}

        {lastSavedText && (
          <div
            role="status"
            className="text-sm text-[#0F6E4A] bg-[#EAF5F0] border border-[#BFE0D2] rounded-lg px-3.5 py-2.5 flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{lastSavedText}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className={`w-full min-h-[50px] px-5 py-3 rounded-lg text-white text-base font-medium transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
            txType === 'income'
              ? 'bg-[#0F5C4E] hover:bg-[#0B473C]'
              : 'bg-[#B42318] hover:bg-[#911C13]'
          }`}
        >
          {isSubmitting
            ? 'กำลังบันทึก...'
            : `บันทึก${txType === 'income' ? 'รายรับ' : 'รายจ่าย'}${
                Number.isFinite(parsedAmount) && parsedAmount > 0
                  ? ` ${formatBaht(parsedAmount)} บาท`
                  : ''
              }`}
        </button>
      </form>
    </section>
  );
}
