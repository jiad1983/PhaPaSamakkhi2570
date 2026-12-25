import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  clampStr,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  STATION_PRESETS,
  VALIDATION,
  type LedgerTransaction,
  type PaymentMethod,
  type TransactionCategory,
  type TransactionType,
} from '../types/ledger';
import { formatBaht } from '../lib/ledgerUtils';

interface EditModalProps {
  transaction: LedgerTransaction | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (
    tx: LedgerTransaction,
    updates: {
      type: TransactionType;
      category: TransactionCategory;
      amount: number;
      donorOrTitle: string;
      groupRef: string;
      paymentMethod: PaymentMethod;
      stationLabel: string;
      note: string;
      eventDate: string;
    },
  ) => Promise<void>;
}

export function EditTransactionModal({ transaction, isSaving, onClose, onSave }: EditModalProps) {
  const [txType, setTxType] = useState<TransactionType>('income');
  const [category, setCategory] = useState<TransactionCategory>('sai');
  const [amount, setAmount] = useState('');
  const [donorOrTitle, setDonorOrTitle] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [stationLabel, setStationLabel] = useState('');
  const [note, setNote] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!transaction) return;
    setTxType(transaction.type);
    setCategory(transaction.category);
    setAmount(String(transaction.amount));
    const merged = [transaction.donorOrTitle, transaction.groupRef]
      .filter((s) => s && s.trim())
      .join(' · ');
    setDonorOrTitle(merged);
    setPaymentMethod(transaction.paymentMethod);
    setStationLabel(transaction.stationLabel);
    setNote(transaction.note);
    setEventDate(transaction.eventDate);
    setErrorMsg('');
  }, [transaction]);

  if (!transaction) return null;

  const categories = txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!transaction) return;
    const parsed = Number(amount.replace(/,/g, '').trim());
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > VALIDATION.maxAmount) {
      setErrorMsg('กรุณากรอกจำนวนเงินที่ถูกต้อง');
      return;
    }
    const trimmedDonor = clampStr(donorOrTitle, VALIDATION.donorOrTitleMaxLength);
    const cleanDonor = trimmedDonor || (txType === 'income' ? 'ผู้ไม่ประสงค์ออกนาม' : '');
    if (!cleanDonor) {
      setErrorMsg('กรุณาระบุรายการจ่าย');
      return;
    }
    if (!VALIDATION.eventDatePattern.test(eventDate)) {
      setErrorMsg('รูปแบบวันที่ไม่ถูกต้อง');
      return;
    }

    await onSave(transaction, {
      type: txType,
      category,
      amount: Math.round(parsed * 100) / 100,
      donorOrTitle: cleanDonor,
      groupRef: '',
      paymentMethod,
      stationLabel: clampStr(stationLabel, VALIDATION.stationLabelMaxLength),
      note: clampStr(note, VALIDATION.noteMaxLength),
      eventDate,
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-tx-title"
    >
      <div className="bg-white border border-[#E4DFD5] rounded-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h3 id="edit-tx-title" className="font-display text-lg font-semibold text-[#1C1B18]">
              แก้ไขรายการ
            </h3>
            <p className="text-xs font-mono text-[#787266] mt-0.5">{transaction.receiptNo}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-2 rounded-md text-[#787266] hover:bg-[#F1EFEA] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setTxType('income');
                setCategory('sai');
              }}
              className={`h-10 rounded-lg border text-sm font-medium cursor-pointer ${
                txType === 'income'
                  ? 'bg-[#0F5C4E] border-[#0F5C4E] text-white'
                  : 'bg-[#F8F7F4] border-[#E4DFD5] text-[#5C574E]'
              }`}
            >
              รายรับ
            </button>
            <button
              type="button"
              onClick={() => {
                setTxType('expense');
                setCategory('expense_other');
              }}
              className={`h-10 rounded-lg border text-sm font-medium cursor-pointer ${
                txType === 'expense'
                  ? 'bg-[#B42318] border-[#B42318] text-white'
                  : 'bg-[#F8F7F4] border-[#E4DFD5] text-[#5C574E]'
              }`}
            >
              รายจ่าย
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#5C574E] mb-1">หมวดหมู่</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] text-sm text-[#1C1B18]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#5C574E] mb-1">จำนวนเงิน (บาท)</label>
              <input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
                className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] font-mono tabular-nums text-sm text-[#1C1B18]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#5C574E] mb-1">
              {txType === 'income'
                ? 'ชื่อผู้บริจาค / เจ้าภาพ / ชื่อสาย / หมู่บ้าน / ประธานสาย'
                : 'รายการจ่าย / ร้านค้า / ผู้เบิก'}
            </label>
            <input
              type="text"
              maxLength={VALIDATION.donorOrTitleMaxLength}
              placeholder={txType === 'income' ? 'เว้นว่างไว้จะบันทึกเป็น ผู้ไม่ประสงค์ออกนาม' : ''}
              value={donorOrTitle}
              onChange={(e) => setDonorOrTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] text-sm text-[#1C1B18] placeholder:text-[#9A9385]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#5C574E] mb-1">ช่องทาง</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] text-sm text-[#1C1B18]"
            >
              <option value="cash">เงินสด</option>
              <option value="transfer">โอนเงิน</option>
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#5C574E] mb-1">วันที่</label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] font-mono tabular-nums text-sm text-[#1C1B18]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C574E] mb-1">จุดบันทึก</label>
              <input
                type="text"
                list="station-presets-list"
                maxLength={VALIDATION.stationLabelMaxLength}
                value={stationLabel}
                onChange={(e) => setStationLabel(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] text-sm text-[#1C1B18]"
              />
              <datalist id="station-presets-list">
                {STATION_PRESETS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#5C574E] mb-1">หมายเหตุ</label>
            <input
              type="text"
              maxLength={VALIDATION.noteMaxLength}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] text-sm text-[#1C1B18]"
            />
          </div>

          {errorMsg && <p className="text-xs text-[#B42318]">{errorMsg}</p>}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E4DFD5]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#E4DFD5] text-sm font-medium text-[#5C574E] hover:bg-[#F1EFEA] cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-lg bg-[#0F5C4E] hover:bg-[#0B473C] text-sm font-medium text-white cursor-pointer disabled:opacity-60"
            >
              {isSaving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeleteConfirmModalProps {
  transaction: LedgerTransaction | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: (tx: LedgerTransaction) => Promise<void>;
}

export function DeleteConfirmModal({
  transaction,
  isDeleting,
  onClose,
  onConfirm,
}: DeleteConfirmModalProps) {
  if (!transaction) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="del-tx-title"
    >
      <div className="bg-white border border-[#E4DFD5] rounded-xl max-w-md w-full p-6">
        <h3 id="del-tx-title" className="font-display text-lg font-semibold text-[#1C1B18] mb-2">
          ยืนยันการลบรายการ
        </h3>
        <p className="text-sm text-[#5C574E] leading-relaxed mb-4">
          คุณต้องการลบรายการ <strong className="text-[#1C1B18]">{transaction.donorOrTitle}</strong>{' '}
          จำนวน <strong className="font-mono tabular-nums text-[#1C1B18]">{formatBaht(transaction.amount)}</strong> บาท
          ใช่หรือไม่? เมื่อลบแล้วไม่สามารถกู้คืนได้
        </p>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#E4DFD5] text-sm font-medium text-[#5C574E] hover:bg-[#F1EFEA] cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={async () => {
              await onConfirm(transaction);
              onClose();
            }}
            className="px-5 py-2 rounded-lg bg-[#B42318] hover:bg-[#911C13] text-sm font-medium text-white cursor-pointer disabled:opacity-60"
          >
            {isDeleting ? 'กำลังลบ...' : 'ลบรายการ'}
          </button>
        </div>
      </div>
    </div>
  );
}
