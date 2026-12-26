import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  ShieldPlus,
  Trash2,
  UserPlus,
  UserX,
} from 'lucide-react';
import {
  clampStr,
  STATION_PRESETS,
  VALIDATION,
  type AccessCodeRecord,
  type AccessCodeStatus,
  type AdminCodeRecord,
  type CommitteeMember,
  type MemberStatus,
  type PhaPaEvent,
} from '../types/ledger';
import {
  formatBaht,
  generateCommitteeCode,
  normalizeCommitteeCode,
} from '../lib/ledgerUtils';

interface CommitteeViewProps {
  event: PhaPaEvent;
  members: CommitteeMember[];
  adminUids: string[];
  currentUserUid: string;
  accessCodes: AccessCodeRecord[];
  adminCodes: AdminCodeRecord[];
  currentDisplayName: string;
  currentStation: string;
  isAdmin: boolean;
  isPrimaryAdmin: boolean;
  isCodeRecorder: boolean;
  transactionCount: number;
  txLimit: number;
  onChangeTxLimit: (nextLimit: number) => void;
  onUpdateMyStation: (displayName: string, stationLabel: string) => Promise<void>;
  onUpdateMemberStatus: (member: CommitteeMember, status: MemberStatus) => Promise<void>;
  onSetCoAdmin: (member: CommitteeMember, grant: boolean) => Promise<void>;
  onCreateAccessCode: (payload: {
    displayName: string;
    stationLabel: string;
    plainCode: string;
  }) => Promise<void>;
  onUpdateAccessCodeStatus: (codeHash: string, status: AccessCodeStatus) => Promise<void>;
  onDeleteAccessCode: (codeHash: string) => Promise<void>;
  onUpdateEventSettings: (updates: {
    title: string;
    templeName: string;
    location: string;
    yearBE: number;
    targetAmount: number;
    openCommitteeJoin: boolean;
  }) => Promise<void>;
  onSeedSampleData: () => Promise<void>;
}

export function CommitteeView({
  event,
  members,
  adminUids,
  currentUserUid,
  accessCodes,
  adminCodes,
  currentDisplayName,
  currentStation,
  isAdmin,
  isPrimaryAdmin,
  isCodeRecorder,
  transactionCount,
  txLimit,
  onChangeTxLimit,
  onUpdateMyStation,
  onUpdateMemberStatus,
  onSetCoAdmin,
  onCreateAccessCode,
  onUpdateAccessCodeStatus,
  onDeleteAccessCode,
  onUpdateEventSettings,
  onSeedSampleData,
}: CommitteeViewProps) {
  const [myName, setMyName] = useState(currentDisplayName);
  const [myStation, setMyStation] = useState(currentStation);
  const [profileSaved, setProfileSaved] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [updatingAdminUid, setUpdatingAdminUid] = useState('');
  const [confirmRevokeAdminUid, setConfirmRevokeAdminUid] = useState('');

  // Admin: Add recorder code form
  const [newName, setNewName] = useState('');
  const [newStation, setNewStation] = useState<string>(STATION_PRESETS[0]);
  const [newCode, setNewCode] = useState(() => generateCommitteeCode());
  const [codeError, setCodeError] = useState('');
  const [creatingCode, setCreatingCode] = useState(false);
  const [codeCreatedMsg, setCodeCreatedMsg] = useState('');
  const [copiedHash, setCopiedHash] = useState('');

  // Admin: Event settings
  const [evTitle, setEvTitle] = useState(event.title);
  const [evTemple, setEvTemple] = useState(event.templeName);
  const [evLocation, setEvLocation] = useState(event.location);
  const [evYear, setEvYear] = useState(String(event.yearBE));
  const [evTarget, setEvTarget] = useState(String(event.targetAmount));
  const [evOpenJoin, setEvOpenJoin] = useState(event.openCommitteeJoin);
  const [eventSaved, setEventSaved] = useState(false);
  const [savingEvent, setSavingEvent] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    setMyName(currentDisplayName);
    setMyStation(currentStation);
  }, [currentDisplayName, currentStation]);

  useEffect(() => {
    setEvTitle(event.title);
    setEvTemple(event.templeName);
    setEvLocation(event.location);
    setEvYear(String(event.yearBE));
    setEvTarget(String(event.targetAmount));
    setEvOpenJoin(event.openCommitteeJoin);
  }, [event]);

  async function handleSaveMyProfile(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = isCodeRecorder
      ? currentDisplayName
      : clampStr(myName, VALIDATION.displayNameMaxLength);
    if (!cleanName) return;
    setSavingProfile(true);
    try {
      await onUpdateMyStation(cleanName, clampStr(myStation, VALIDATION.stationLabelMaxLength));
      setProfileSaved(true);
      window.setTimeout(() => setProfileSaved(false), 2500);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleCreateCode(e: React.FormEvent) {
    e.preventDefault();
    setCodeError('');
    setCodeCreatedMsg('');

    const cleanName = clampStr(newName, VALIDATION.displayNameMaxLength);
    const cleanStation = clampStr(newStation, VALIDATION.stationLabelMaxLength);
    const normalizedCode = normalizeCommitteeCode(newCode);

    if (!cleanName) {
      setCodeError('กรุณากรอกชื่อกรรมการผู้บันทึก');
      return;
    }
    if (
      normalizedCode.length < VALIDATION.plainCodeMinLength ||
      normalizedCode.length > VALIDATION.plainCodeMaxLength
    ) {
      setCodeError(
        `รหัสเข้าใช้งานต้องมี ${VALIDATION.plainCodeMinLength}–${VALIDATION.plainCodeMaxLength} ตัวอักษรหรือตัวเลข`,
      );
      return;
    }

    setCreatingCode(true);
    try {
      await onCreateAccessCode({
        displayName: cleanName,
        stationLabel: cleanStation,
        plainCode: normalizedCode,
      });
      setCodeCreatedMsg(`เพิ่มกรรมการ "${cleanName}" รหัส ${normalizedCode} เรียบร้อยแล้ว`);
      setNewName('');
      setNewCode(generateCommitteeCode());
      window.setTimeout(() => setCodeCreatedMsg(''), 5000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'DUPLICATE_CODE') {
        setCodeError('รหัสนี้ถูกใช้งานแล้ว กรุณาเปลี่ยนหรือสุ่มรหัสใหม่');
      } else {
        setCodeError('เพิ่มกรรมการไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setCreatingCode(false);
    }
  }

  async function handleCopyInvite(rec: AdminCodeRecord) {
    const shareUrl = window.location.origin;
    const text = [
      `เชิญช่วยบันทึกรายรับ-รายจ่าย ${event.title} ${event.templeName}`,
      `กรรมการ: ${rec.displayName} (${rec.stationLabel || 'จุดบันทึกทั่วไป'})`,
      `เข้าใช้งานได้ที่: ${shareUrl}`,
      `เลือก "เข้าสู่ระบบกรรมการด้วยรหัส" แล้วกรอกรหัส: ${rec.plainCode}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedHash(rec.codeHash);
      window.setTimeout(() => setCopiedHash(''), 2500);
    } catch {
      setCodeError('คัดลอกอัตโนมัติไม่สำเร็จ กรุณาจดหรือคัดลอกรหัสด้วยตนเอง');
    }
  }

  async function handleSaveEvent(e: React.FormEvent) {
    e.preventDefault();
    const yearNum = Math.min(VALIDATION.maxYearBE, Math.max(VALIDATION.minYearBE, Number(evYear) || 2569));
    const targetNum = Math.min(VALIDATION.maxTargetAmount, Math.max(0, Number(evTarget.replace(/,/g, '')) || 0));
    setSavingEvent(true);
    try {
      await onUpdateEventSettings({
        title: clampStr(evTitle, VALIDATION.eventTitleMaxLength) || event.title,
        templeName: clampStr(evTemple, VALIDATION.templeNameMaxLength) || event.templeName,
        location: clampStr(evLocation, VALIDATION.locationMaxLength) || event.location,
        yearBE: yearNum,
        targetAmount: targetNum,
        openCommitteeJoin: evOpenJoin,
      });
      setEventSaved(true);
      window.setTimeout(() => setEventSaved(false), 2500);
    } finally {
      setSavingEvent(false);
    }
  }

  const activeGoogleCount = members.filter((m) => m.status === 'active').length;
  const activeCodeCount = accessCodes.filter((c) => c.status === 'active').length;
  const pendingCount = members.filter((m) => m.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#1C1B18]">ตั้งค่าระบบและกรรมการ</h2>
        <p className="text-sm text-[#5C574E] mt-1">
          กรรมการใช้งานได้รวม{' '}
          <span className="font-mono tabular-nums">{activeGoogleCount + activeCodeCount}</span> ท่าน
          {activeCodeCount > 0 ? ` · ใช้รหัสกรรมการ ${activeCodeCount} ท่าน` : ''}
          {pendingCount > 0 ? ` · รออนุมัติ ${pendingCount} ท่าน` : ''}
        </p>
      </div>

      {/* Admin: Create & manage no-Google committee access codes */}
      {isAdmin && (
        <div className="grid lg:grid-cols-12 gap-6">
          <section className="lg:col-span-5 bg-white border border-[#E4DFD5] rounded-xl p-6">
            <div className="flex items-center gap-2 mb-1">
              <UserPlus className="w-5 h-5 text-[#0F5C4E]" />
              <h3 className="font-display text-lg font-semibold text-[#1C1B18]">
                เพิ่มกรรมการ (ไม่ต้องใช้ Google)
              </h3>
            </div>
            <p className="text-xs text-[#787266] mb-5 leading-relaxed">
              สร้างชื่อและรหัส 6 หลักให้กรรมการนำไปกรอกเพื่อช่วยกันบันทึกได้ทันที โดยไม่ต้องสมัครหรือจำบัญชี Google
            </p>

            <form onSubmit={handleCreateCode} className="space-y-4">
              <div>
                <label htmlFor="new-rec-name" className="block text-xs font-medium text-[#5C574E] mb-1">
                  ชื่อกรรมการ *
                </label>
                <input
                  id="new-rec-name"
                  type="text"
                  maxLength={VALIDATION.displayNameMaxLength}
                  placeholder="เช่น คุณสมชาย, แม่ใหญ่คำ"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] focus:bg-white focus:border-[#0F5C4E] text-sm text-[#1C1B18]"
                />
              </div>

              <div>
                <label htmlFor="new-rec-station" className="block text-xs font-medium text-[#5C574E] mb-1">
                  จุดบันทึก / โต๊ะรับเงิน
                </label>
                <input
                  id="new-rec-station"
                  type="text"
                  maxLength={VALIDATION.stationLabelMaxLength}
                  value={newStation}
                  onChange={(e) => setNewStation(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] focus:bg-white focus:border-[#0F5C4E] text-sm text-[#1C1B18]"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {STATION_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNewStation(preset)}
                      className={`px-2 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                        newStation === preset
                          ? 'bg-[#EBF4F1] border-[#0F5C4E] text-[#0F5C4E] font-medium'
                          : 'bg-[#F8F7F4] border-[#E4DFD5] text-[#5C574E] hover:text-[#1C1B18]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="new-rec-code" className="text-xs font-medium text-[#5C574E]">
                    รหัสเข้าใช้งาน (4–24 ตัว) *
                  </label>
                  <button
                    type="button"
                    onClick={() => setNewCode(generateCommitteeCode())}
                    className="text-xs text-[#0F5C4E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    สุ่มรหัสใหม่
                  </button>
                </div>
                <input
                  id="new-rec-code"
                  type="text"
                  maxLength={VALIDATION.plainCodeMaxLength}
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  className="w-full h-12 px-3.5 rounded-lg border border-[#D1C9BA] bg-[#F8F7F4] focus:bg-white focus:border-[#0F5C4E] font-mono text-lg font-semibold tracking-widest tabular-nums text-[#1C1B18]"
                />
              </div>

              {codeError && (
                <p role="alert" className="text-xs text-[#B42318] bg-[#FDF0EF] border border-[#F5C6C2] rounded-lg px-3 py-2">
                  {codeError}
                </p>
              )}

              {codeCreatedMsg && (
                <p role="status" className="text-xs text-[#0F6E4A] bg-[#EAF5F0] border border-[#BFE0D2] rounded-lg px-3 py-2 flex items-center gap-1.5">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{codeCreatedMsg}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={creatingCode}
                className="w-full min-h-[46px] rounded-lg bg-[#0F5C4E] hover:bg-[#0B473C] text-sm font-medium text-white transition-colors cursor-pointer disabled:opacity-60"
              >
                {creatingCode ? 'กำลังสร้างรหัส...' : 'เพิ่มกรรมการและสร้างรหัส'}
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-white border border-[#E4DFD5] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4DFD5]">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#A87A24]" />
                <h3 className="font-display text-lg font-semibold text-[#1C1B18]">
                  รหัสกรรมการที่ออกให้ ({adminCodes.length})
                </h3>
              </div>
              <p className="text-xs text-[#787266] mt-0.5">
                กด "คัดลอกเชิญ" เพื่อส่งลิงก์และรหัสให้กรรมการทาง LINE ได้ทันที
              </p>
            </div>

            {adminCodes.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-[#1C1B18]">ยังไม่ได้เพิ่มกรรมการแบบใช้รหัส</p>
                <p className="text-xs text-[#787266] mt-1">
                  ใช้แบบฟอร์มด้านซ้ายเพื่อสร้างรหัสให้กรรมการที่ไม่ต้องใช้บัญชี Google
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F1EFEA]">
                {adminCodes.map((rec) => (
                  <div
                    key={rec.codeHash}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <p className="text-sm font-medium text-[#1C1B18]">{rec.displayName}</p>
                        <span className="font-mono text-sm font-semibold tracking-wider tabular-nums text-[#0F5C4E]">
                          {rec.plainCode}
                        </span>
                      </div>
                      <p className="text-xs text-[#787266] mt-0.5">
                        {[
                          rec.stationLabel || 'จุดบันทึกทั่วไป',
                          rec.status === 'active' ? 'ใช้งานได้' : 'ระงับสิทธิ์แล้ว',
                        ].join(' · ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyInvite(rec)}
                        className="px-3 py-1.5 rounded-md border border-[#D1C9BA] bg-[#F8F7F4] hover:bg-[#F1EFEA] text-xs font-medium text-[#1C1B18] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        {copiedHash === rec.codeHash ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#0F6E4A]" />
                            คัดลอกแล้ว
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            คัดลอกเชิญ
                          </>
                        )}
                      </button>

                      {rec.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() => onUpdateAccessCodeStatus(rec.codeHash, 'revoked')}
                          className="px-2.5 py-1.5 rounded-md bg-[#FDF0EF] text-[#B42318] hover:bg-[#f9dedb] text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          ระงับ
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onUpdateAccessCodeStatus(rec.codeHash, 'active')}
                          className="px-2.5 py-1.5 rounded-md bg-[#EBF4F1] text-[#0F5C4E] hover:bg-[#d8ebe4] text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          เปิดใช้
                        </button>
                      )}

                      <button
                        type="button"
                        aria-label="ลบรหัสกรรมการ"
                        onClick={() => onDeleteAccessCode(rec.codeHash)}
                        className="p-1.5 rounded-md text-[#787266] hover:text-[#B42318] hover:bg-[#FDF0EF] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Current member station */}
        <section className="lg:col-span-5 bg-white border border-[#E4DFD5] rounded-xl p-6">
          <h3 className="font-display text-lg font-semibold text-[#1C1B18] mb-1">
            ข้อมูลผู้บันทึกของคุณ
          </h3>
          <p className="text-xs text-[#787266] mb-5">
            ชื่อและจุดบันทึกจะแนบไปกับทุกรายการที่คุณบันทึก เพื่อให้ตรวจสอบย้อนหลังได้ง่าย
          </p>

          <form onSubmit={handleSaveMyProfile} className="space-y-4">
            <div>
              <label htmlFor="my-display-name" className="block text-xs font-medium text-[#5C574E] mb-1">
                ชื่อกรรมการผู้บันทึก
              </label>
              <input
                id="my-display-name"
                type="text"
                maxLength={VALIDATION.displayNameMaxLength}
                disabled={isCodeRecorder}
                value={myName}
                onChange={(e) => setMyName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] focus:bg-white text-sm text-[#1C1B18] disabled:opacity-75"
              />
              {isCodeRecorder && (
                <p className="text-xs text-[#787266] mt-1">
                  ชื่อกรรมการถูกกำหนดโดยผู้ดูแลระบบตามรหัสที่ใช้งาน
                </p>
              )}
            </div>

            <div>
              <label htmlFor="my-station" className="block text-xs font-medium text-[#5C574E] mb-1">
                จุดบันทึก / โต๊ะรับเงิน
              </label>
              <input
                id="my-station"
                type="text"
                maxLength={VALIDATION.stationLabelMaxLength}
                value={myStation}
                onChange={(e) => setMyStation(e.target.value)}
                placeholder="เช่น โต๊ะรับซองหน้าศาลา"
                className="w-full h-11 px-3.5 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] focus:bg-white text-sm text-[#1C1B18]"
              />
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {STATION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMyStation(preset)}
                    className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                      myStation === preset
                        ? 'bg-[#EBF4F1] border-[#0F5C4E] text-[#0F5C4E] font-medium'
                        : 'bg-[#F8F7F4] border-[#E4DFD5] text-[#5C574E] hover:text-[#1C1B18]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {profileSaved && (
              <p className="text-xs text-[#0F6E4A] flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                บันทึกจุดบันทึกเรียบร้อย
              </p>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full min-h-[44px] rounded-lg bg-[#0F5C4E] hover:bg-[#0B473C] text-sm font-medium text-white transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingProfile ? 'กำลังบันทึก...' : 'อัปเดตจุดบันทึก'}
            </button>
          </form>
        </section>

        {/* Combined committee roster */}
        <section className="lg:col-span-7 bg-white border border-[#E4DFD5] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E4DFD5]">
            <h3 className="font-display text-lg font-semibold text-[#1C1B18]">
              รายชื่อกรรมการทั้งหมดในระบบ
            </h3>
            {isPrimaryAdmin && (
              <p className="text-xs text-[#787266] mt-1 leading-relaxed">
                หากต้องการให้พระอาจารย์หรือกรรมการจัดการระบบได้เหมือนผู้ดูแล ให้ท่านเข้าสู่ระบบด้วยบัญชี Google อย่างน้อย 1 ครั้ง แล้วกดปุ่ม “ตั้งเป็นผู้ดูแลร่วม”
              </p>
            )}
          </div>
          {members.length === 0 && accessCodes.length === 0 ? (
            <p className="p-6 text-sm text-[#787266]">ยังไม่มีรายชื่อกรรมการ</p>
          ) : (
            <div className="divide-y divide-[#F1EFEA]">
              {members.map((m) => {
                const isSelf = m.uid === currentUserUid;
                const isMemberCoAdmin = adminUids.includes(m.uid);
                const isMemberPrimary =
                  (isSelf && isPrimaryAdmin) || (!isMemberCoAdmin && m.role === 'admin');
                const isAnyAdmin = isMemberPrimary || isMemberCoAdmin || m.role === 'admin';
                const roleLabel = isMemberPrimary
                  ? 'ผู้ดูแลหลัก (Google)'
                  : isMemberCoAdmin || m.role === 'admin'
                    ? 'ผู้ดูแลร่วม (Google)'
                    : 'กรรมการ (Google)';
                const isBusyAdmin = updatingAdminUid === m.uid;

                return (
                  <div
                    key={m.uid}
                    className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1C1B18] truncate">
                        {m.displayName}
                        {isSelf ? ' (คุณ)' : ''}
                      </p>
                      <p className="text-xs text-[#787266] mt-0.5">
                        {[
                          m.stationLabel || 'ยังไม่ระบุจุดบันทึก',
                          roleLabel,
                          m.status === 'active'
                            ? 'ใช้งานได้'
                            : m.status === 'pending'
                              ? 'รออนุมัติ'
                              : 'ระงับสิทธิ์',
                        ].join(' · ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {/* Primary admin: grant or revoke Google co-admin */}
                      {isPrimaryAdmin && !isSelf && (
                        isMemberCoAdmin ? (
                          confirmRevokeAdminUid === m.uid ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusyAdmin}
                                onClick={async () => {
                                  setUpdatingAdminUid(m.uid);
                                  try {
                                    await onSetCoAdmin(m, false);
                                    setConfirmRevokeAdminUid('');
                                  } finally {
                                    setUpdatingAdminUid('');
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-md bg-[#B42318] text-white text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
                              >
                                ยืนยันถอนสิทธิ์
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRevokeAdminUid('')}
                                className="px-2 py-1.5 rounded-md border border-[#E4DFD5] text-xs text-[#5C574E] cursor-pointer whitespace-nowrap"
                              >
                                ยกเลิก
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusyAdmin}
                              onClick={() => setConfirmRevokeAdminUid(m.uid)}
                              className="px-2.5 py-1.5 rounded-md border border-[#D1C9BA] bg-white hover:bg-[#FDF0EF] hover:text-[#B42318] hover:border-[#F5C6C2] text-xs font-medium text-[#5C574E] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                            >
                              <ShieldOff className="w-3.5 h-3.5" />
                              ถอนสิทธิ์ผู้ดูแล
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            disabled={isBusyAdmin}
                            onClick={async () => {
                              setUpdatingAdminUid(m.uid);
                              try {
                                await onSetCoAdmin(m, true);
                              } finally {
                                setUpdatingAdminUid('');
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-md bg-[#FBF5E8] border border-[#E6D4AC] text-[#8F6518] hover:bg-[#f4e7ca] text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                          >
                            <ShieldPlus className="w-3.5 h-3.5" />
                            ตั้งเป็นผู้ดูแลร่วม
                          </button>
                        )
                      )}

                      {/* Status controls: Primary admin manages non-self; co-admin manages regular recorders */}
                      {isAdmin && !isSelf && (isPrimaryAdmin || !isAnyAdmin) && !isMemberCoAdmin && (
                        <>
                          {m.status !== 'active' && (
                            <button
                              type="button"
                              onClick={() => onUpdateMemberStatus(m, 'active')}
                              className="px-3 py-1.5 rounded-md bg-[#EBF4F1] text-[#0F5C4E] hover:bg-[#d8ebe4] text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              อนุมัติ
                            </button>
                          )}
                          {m.status !== 'revoked' && (
                            <button
                              type="button"
                              onClick={() => onUpdateMemberStatus(m, 'revoked')}
                              className="px-3 py-1.5 rounded-md bg-[#FDF0EF] text-[#B42318] hover:bg-[#f9dedb] text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <UserX className="w-3.5 h-3.5" />
                              ระงับ
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}

              {accessCodes.map((c) => (
                <div key={c.codeHash} className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1C1B18] truncate">{c.displayName}</p>
                    <p className="text-xs text-[#787266] mt-0.5">
                      {[
                        c.stationLabel || 'จุดบันทึกทั่วไป',
                        'กรรมการ (รหัสเข้าใช้)',
                        c.status === 'active' ? 'ใช้งานได้' : 'ระงับสิทธิ์',
                      ].join(' · ')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Admin-only event settings */}
      {isAdmin && (
        <section className="bg-white border border-[#E4DFD5] rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#1C1B18]">
                ตั้งค่างานผ้าป่า (ผู้ดูแลระบบ)
              </h3>
              <p className="text-xs text-[#787266] mt-0.5">
                สามารถใช้ได้ทั้งระบบรหัสกรรมการ (ไม่ใช้ Google) และบัญชี Google ควบคู่กัน
              </p>
            </div>
            {transactionCount === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  try {
                    await onSeedSampleData();
                  } finally {
                    setSeeding(false);
                  }
                }}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-[#D1C9BA] bg-[#F8F7F4] hover:bg-[#F1EFEA] text-xs font-medium text-[#1C1B18] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Database className="w-4 h-4" />
                {seeding ? 'กำลังเพิ่มตัวอย่าง...' : 'เพิ่มรายการตัวอย่าง (6 รายการ)'}
              </button>
            )}
          </div>

          <form onSubmit={handleSaveEvent} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#5C574E] mb-1">ชื่องาน</label>
              <input
                type="text"
                maxLength={VALIDATION.eventTitleMaxLength}
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] text-sm text-[#1C1B18]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C574E] mb-1">ชื่อวัด</label>
              <input
                type="text"
                maxLength={VALIDATION.templeNameMaxLength}
                value={evTemple}
                onChange={(e) => setEvTemple(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] text-sm text-[#1C1B18]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C574E] mb-1">ปี พ.ศ.</label>
              <input
                type="number"
                min={VALIDATION.minYearBE}
                max={VALIDATION.maxYearBE}
                value={evYear}
                onChange={(e) => setEvYear(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] font-mono tabular-nums text-sm text-[#1C1B18]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#5C574E] mb-1">สถานที่ / ที่ตั้งวัด</label>
              <input
                type="text"
                maxLength={VALIDATION.locationMaxLength}
                value={evLocation}
                onChange={(e) => setEvLocation(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] text-sm text-[#1C1B18]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C574E] mb-1">
                เป้าหมายยอดผ้าป่า (บาท)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={evTarget}
                onChange={(e) => setEvTarget(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder={formatBaht(300000)}
                className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] font-mono tabular-nums text-sm text-[#1C1B18]"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label htmlFor="tx-limit-select" className="block text-xs text-[#5C574E] mb-1">
                จำนวนรายการสูงสุดที่ดึงมาคำนวณ (เฉพาะเครื่องนี้)
              </label>
              <select
                id="tx-limit-select"
                value={txLimit}
                onChange={(e) => onChangeTxLimit(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-lg border border-[#E4DFD5] bg-[#F8F7F4] text-sm text-[#1C1B18]"
              >
                <option value={1000}>1,000 รายการล่าสุด (ประหยัดเน็ต/โควต้า)</option>
                <option value={2000}>2,000 รายการล่าสุด (แนะนำสำหรับงานผ้าป่า)</option>
                <option value={3000}>3,000 รายการล่าสุด (งานขนาดกลาง–ใหญ่)</option>
                <option value={5000}>5,000 รายการล่าสุด (งานใหญ่พิเศษ)</option>
              </select>
              <p className="text-[11px] text-[#787266] mt-1">
                ระบบคิดโควต้าตามจำนวนรายการที่มีจริงเท่านั้น ปัจจุบันดึงอยู่ {transactionCount.toLocaleString('th-TH')} รายการ (เปลี่ยนแล้วมีผลทันที)
              </p>
            </div>

            <div className="sm:col-span-2 lg:col-span-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#F1EFEA]">
              <label className="inline-flex items-start gap-2.5 text-sm text-[#1C1B18] cursor-pointer">
                <input
                  type="checkbox"
                  checked={evOpenJoin}
                  onChange={(e) => setEvOpenJoin(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#0F5C4E]"
                />
                <span>
                  <span className="font-medium">เปิดให้ผู้ที่ใช้บัญชี Google เข้าบันทึกได้ทันที</span>
                  <span className="block text-xs text-[#787266] mt-0.5">
                    หากปิดไว้ เฉพาะผู้ดูแลระบบ และกรรมการที่ได้รับรหัส (หรืออนุมัติแล้ว) เท่านั้นที่จะเข้าบันทึกได้
                  </span>
                </span>
              </label>

              <div className="flex items-center gap-3 shrink-0">
                {eventSaved && (
                  <span className="text-xs text-[#0F6E4A] flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    บันทึกแล้ว
                  </span>
                )}
                <button
                  type="submit"
                  disabled={savingEvent}
                  className="px-5 py-2.5 rounded-lg bg-[#0F5C4E] hover:bg-[#0B473C] text-sm font-medium text-white cursor-pointer disabled:opacity-60"
                >
                  {savingEvent ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
