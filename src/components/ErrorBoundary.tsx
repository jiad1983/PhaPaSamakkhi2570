import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = 'เกิดข้อผิดพลาดในการแสดงผล กรุณาลองโหลดหน้าใหม่อีกครั้ง';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.includes('permission-denied') || parsed.error.includes('Missing or insufficient permissions')) {
          message = 'คุณไม่มีสิทธิ์เข้าถึงหรือบันทึกข้อมูลส่วนนี้ กรุณาตรวจสอบสิทธิ์กรรมการกับผู้ดูแลระบบ';
        } else if (parsed.error.includes('Quota exceeded')) {
          message = 'การใช้งานฐานข้อมูลถึงขีดจำกัดรายวันแล้ว กรุณาลองใหม่อีกครั้งหลังเที่ยงคืนตามเวลาแปซิฟิก';
        } else {
          message = parsed.error;
        }
      }
    } catch {
      if (error.message) {
        message = error.message;
      }
    }
    return { hasError: true, message };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E4DFD5] rounded-xl p-8 text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-[#FDF0EF] flex items-center justify-center text-[#B42318] mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-xl font-semibold text-[#1C1B18] mb-2">
              ระบบพบข้อขัดข้อง
            </h1>
            <p className="text-sm text-[#5C574E] leading-relaxed mb-6 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F5C4E] text-white text-sm font-medium hover:bg-[#0B473C] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
