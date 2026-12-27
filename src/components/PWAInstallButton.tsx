import { useState } from 'react';
import { Download, MonitorSmartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compactAtLg = true }: { compactAtLg?: boolean } = {}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const labelVisibilityClass = compactAtLg ? 'hidden sm:inline lg:hidden xl:inline' : 'hidden sm:inline';
  const paddingClass = compactAtLg ? 'px-2.5 sm:px-3 lg:px-2.5 xl:px-3' : 'px-2.5 sm:px-3';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        aria-label="ติดตั้งแอป"
        title="ติดตั้งเป็นโปรแกรมบนคอมพิวเตอร์หรือมือถือ"
        className={`inline-flex items-center justify-center gap-1.5 h-9 ${paddingClass} rounded-lg border border-[#E4DFD5] bg-white hover:bg-[#F1EFEA] text-xs font-medium text-[#1C1B18] whitespace-nowrap shrink-0 transition-colors cursor-pointer`}
      >
        <Download className="w-4 h-4 text-[#0F5C4E] shrink-0" aria-hidden="true" />
        <span className={labelVisibilityClass}>ติดตั้งแอป</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="ติดตั้งแอป"
          title="ติดตั้งเป็นแอปบนหน้าจอโฮม iPhone / iPad"
          className={`inline-flex items-center justify-center gap-1.5 h-9 ${paddingClass} rounded-lg border border-[#E4DFD5] bg-white hover:bg-[#F1EFEA] text-xs font-medium text-[#1C1B18] whitespace-nowrap shrink-0 transition-colors cursor-pointer`}
        >
          <MonitorSmartphone className="w-4 h-4 text-[#0F5C4E] shrink-0" aria-hidden="true" />
          <span className={labelVisibilityClass}>ติดตั้งแอป</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B18]/40 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#E4DFD5] bg-white p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <h3 id="ios-install-title" className="font-display text-lg font-semibold text-[#1C1B18]">
                  ติดตั้งแอปบน iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="ปิดหน้าต่าง"
                  className="p-1 rounded-lg text-[#787266] hover:bg-[#F1EFEA] hover:text-[#1C1B18] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-[#5C574E] leading-relaxed list-decimal pl-5">
                <li>
                  แตะปุ่ม <strong>แชร์ (Share)</strong> บนแถบเครื่องมือ Safari
                </li>
                <li>
                  เลื่อนลงแล้วเลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong>
                </li>
                <li>
                  แตะ <strong>เพิ่ม (Add)</strong> เพื่อสร้างไอคอนเปิดใช้งานแบบเต็มจอ
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full h-10 rounded-lg bg-[#0F5C4E] hover:bg-[#0B473C] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                เข้าใจแล้ว
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 lg:bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-lg border border-[#E6D4AC] bg-[#FBF5E8] px-3 py-2 text-xs font-medium text-[#5C4410] no-print"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>ออฟไลน์ — แสดงข้อมูลล่าสุดที่บันทึกไว้ชั่วคราว</span>
    </div>
  );
}
