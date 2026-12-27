import { useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Banknote,
  BarChart3,
  Clock,
  Gift,
  HeartHandshake,
  KeyRound,
  LogIn,
  LogOut,
  Moon,
  QrCode,
  ReceiptText,
  Settings,
  ShieldAlert,
  SquarePen,
  Sun,
  SunMoon,
  Trees,
  type LucideIcon,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import {
  ADMIN_EMAIL,
  clampStr,
  DEFAULT_EVENT_ID,
  DEFAULT_EVENT_META,
  generateDocId,
  getTodayIsoDate,
  INCOME_CATEGORIES,
  STATION_PRESETS,
  VALIDATION,
  type AccessCodeRecord,
  type AccessCodeStatus,
  type AdminCodeRecord,
  type CommitteeMember,
  type IncomeCategory,
  type LedgerTransaction,
  type MemberStatus,
  type PaymentMethod,
  type PhaPaEvent,
  type RecorderSession,
  type TransactionCategory,
  type TransactionType,
} from './types/ledger';
import {
  computeLedgerSummary,
  generateReceiptNo,
  hashCommitteeCode,
  normalizeCommitteeCode,
} from './lib/ledgerUtils';
import { QuickEntryForm, type QuickEntryPayload } from './components/QuickEntryForm';
import { CashCounterView } from './components/CashCounterView';
import { SummaryView } from './components/SummaryView';
import { LedgerTable } from './components/LedgerTable';
import { CommitteeView } from './components/CommitteeView';
import { DeleteConfirmModal, EditTransactionModal } from './components/TransactionModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

type TabId = 'entry' | 'counter' | 'summary' | 'ledger' | 'committee';

const HERO_IMAGE = '/src/assets/images/hero_ubosot_modern_3d_1798290720299.jpg';
const EMBLEM_IMAGE = '/src/assets/images/logo_wat_3d_1798201529248.jpg';
const TX_LIMIT_STORAGE_KEY = 'wat-prathumwan-tx-limit';
const DEFAULT_TX_LIMIT = 2000;
const ALLOWED_TX_LIMITS = [1000, 2000, 3000, 5000];

const LANDING_CATEGORY_ICONS: Record<
  IncomeCategory,
  { src: string; alt: string; shortNote: string; scaleClass?: string; Fallback: LucideIcon }
> = {
  sai: {
    src: '/src/assets/images/icon_phapa_sai_1798130804268.jpg',
    alt: 'ไอคอนผ้าป่าสาย',
    shortNote: 'ซองรายสาย / หมู่บ้าน',
    Fallback: Trees,
  },
  khru: {
    src: '/src/assets/images/icon_phapa_khru_1798130802078.jpg',
    alt: 'ไอคอนผ้าป่าครุ',
    shortNote: 'รวมยอดประจำคุ้ม',
    Fallback: Gift,
  },
  general: {
    src: '/src/assets/images/icon_phapa_general_1798130805816.jpg',
    alt: 'ไอคอนบริจาคทั่วไป',
    shortNote: 'ตู้และโต๊ะหน้างาน',
    scaleClass: 'scale-[1.08]',
    Fallback: HeartHandshake,
  },
  online: {
    src: '/src/assets/images/icon_phapa_online_1798130806239.jpg',
    alt: 'ไอคอนผ้าป่าออนไลน์',
    shortNote: 'โอนพร้อมเพย์ / บัญชีวัด',
    Fallback: QrCode,
  },
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');
  const [needsAnonEnableGuide, setNeedsAnonEnableGuide] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [signingInWithCode, setSigningInWithCode] = useState(false);
  const skipAnonAutoBootstrapRef = useRef(false);
  const [themeMode, setThemeMode] = useState<'auto' | 'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('wat-prathumwan-theme');
      if (saved === 'light' || saved === 'dark' || saved === 'auto') return saved;
      return 'auto';
    } catch {
      return 'auto';
    }
  });

  useEffect(() => {
    function applyTheme() {
      const hour = new Date().getHours();
      const shouldDark =
        themeMode === 'dark' || (themeMode === 'auto' && (hour >= 18 || hour < 6));
      document.documentElement.classList.toggle('dark', shouldDark);
    }

    applyTheme();
    try {
      localStorage.setItem('wat-prathumwan-theme', themeMode);
    } catch {
      // ignore storage quota errors
    }

    if (themeMode !== 'auto') return;

    const intervalId = window.setInterval(applyTheme, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') applyTheme();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [themeMode]);

  function cycleThemeMode() {
    setThemeMode((prev) => (prev === 'auto' ? 'light' : prev === 'light' ? 'dark' : 'auto'));
  }

  const themeToggleMeta =
    themeMode === 'auto'
      ? {
          label: 'อัตโนมัติ',
          title: 'โหมดอัตโนมัติตามเวลาจริง (06:00–17:59 สว่าง · 18:00–05:59 มืด) — กดเพื่อสลับเป็นโหมดกลางวัน',
          aria: 'โหมดอัตโนมัติตามเวลาจริง กดเพื่อสลับเป็นโหมดกลางวัน',
        }
      : themeMode === 'light'
        ? {
            label: 'กลางวัน',
            title: 'โหมดกลางวัน (สว่างตลอด) — กดเพื่อสลับเป็นโหมดกลางคืน',
            aria: 'โหมดกลางวัน กดเพื่อสลับเป็นโหมดกลางคืน',
          }
        : {
            label: 'กลางคืน',
            title: 'โหมดกลางคืน (มืดตลอด) — กดเพื่อสลับเป็นโหมดอัตโนมัติ',
            aria: 'โหมดกลางคืน กดเพื่อสลับเป็นโหมดอัตโนมัติ',
          };

  const [txLimit, setTxLimit] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(TX_LIMIT_STORAGE_KEY));
      if (ALLOWED_TX_LIMITS.includes(saved)) return saved;
      return DEFAULT_TX_LIMIT;
    } catch {
      return DEFAULT_TX_LIMIT;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(TX_LIMIT_STORAGE_KEY, String(txLimit));
    } catch {
      // ignore storage quota errors
    }
  }, [txLimit]);

  const themeToggleBtn = (
    <button
      type="button"
      onClick={cycleThemeMode}
      aria-label={themeToggleMeta.aria}
      title={themeToggleMeta.title}
      className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 lg:px-2.5 xl:px-3 rounded-lg border border-[#E4DFD5] bg-white hover:bg-[#F1EFEA] text-xs font-medium text-[#1C1B18] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
    >
      {themeMode === 'auto' ? (
        <SunMoon className="w-4 h-4 text-[#0F5C4E] shrink-0" aria-hidden="true" />
      ) : themeMode === 'light' ? (
        <Sun className="w-4 h-4 text-[#A87A24] shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 text-[#E5B75C] shrink-0" aria-hidden="true" />
      )}
      <span className="hidden sm:inline lg:hidden xl:inline">{themeToggleMeta.label}</span>
    </button>
  );

  const appFooter = (
    <footer className="border-t border-[#E4DFD5] bg-[#F8F7F4] no-print">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-2.5 text-center text-[11px] text-[#787266] leading-snug">
        <span>ผู้พัฒนา: </span>
        <span className="font-medium text-[#0F5C4E]">พระบุญทัน ธมฺมธาตา</span>
      </div>
    </footer>
  );

  const [eventData, setEventData] = useState<PhaPaEvent | null>(null);
  const [currentMember, setCurrentMember] = useState<CommitteeMember | null>(null);
  const [activeSession, setActiveSession] = useState<RecorderSession | null>(null);
  const [sessionRevoked, setSessionRevoked] = useState(false);
  const [members, setMembers] = useState<CommitteeMember[]>([]);
  const [adminUids, setAdminUids] = useState<string[]>([]);
  const [isCoAdmin, setIsCoAdmin] = useState(false);
  const [accessCodes, setAccessCodes] = useState<AccessCodeRecord[]>([]);
  const [adminCodes, setAdminCodes] = useState<AdminCodeRecord[]>([]);
  const [transactions, setTransactions] = useState<LedgerTransaction[]>([]);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [waitingForAdminSetup, setWaitingForAdminSetup] = useState(false);
  const [bootstrapError, setBootstrapError] = useState('');
  const [requestingJoin, setRequestingJoin] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>('entry');
  const [prefillAmount, setPrefillAmount] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const summary = useMemo(() => computeLedgerSummary(transactions), [transactions]);
  const [editingTx, setEditingTx] = useState<LedgerTransaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<LedgerTransaction | null>(null);
  const [isMutatingTx, setIsMutatingTx] = useState(false);

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [emblemImgFailed, setEmblemImgFailed] = useState(false);
  const [landingIconFailed, setLandingIconFailed] = useState<Partial<Record<IncomeCategory, boolean>>>({});

  const isCodeRecorder = Boolean(user?.isAnonymous);
  const isPrimaryAdmin = Boolean(
    user && !user.isAnonymous && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL,
  );
  const isAdmin = Boolean(
    isPrimaryAdmin || (user && !user.isAnonymous && user.emailVerified && isCoAdmin),
  );
  const isAuthorized = Boolean(
    user &&
      (isAdmin ||
        (!user.isAnonymous && user.emailVerified && currentMember?.status === 'active') ||
        (user.isAnonymous && activeSession && !sessionRevoked)),
  );

  // Startup connection check & auth subscription
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setEventData(null);
        setCurrentMember(null);
        setActiveSession(null);
        setSessionRevoked(false);
        setMembers([]);
        setAdminUids([]);
        setIsCoAdmin(false);
        setAccessCodes([]);
        setAdminCodes([]);
        setTransactions([]);
        setWaitingForAdminSetup(false);
        setBootstrapError('');
      }
    });
    return unsub;
  }, []);

  // Bootstrap Google user OR restore active anonymous committee code session
  useEffect(() => {
    if (!authReady || !user) return;

    if (user.isAnonymous) {
      if (skipAnonAutoBootstrapRef.current) return;
      let cancelled = false;
      async function restoreSession() {
        if (!user) return;
        setWorkspaceLoading(true);
        setBootstrapError('');
        setSessionRevoked(false);
        try {
          const sessSnap = await getDoc(
            doc(db, 'events', DEFAULT_EVENT_ID, 'sessions', user.uid),
          );
          if (!sessSnap.exists()) {
            await signOut(auth);
            return;
          }
          const sess = sessSnap.data() as RecorderSession;
          const codeSnap = await getDoc(
            doc(db, 'events', DEFAULT_EVENT_ID, 'accessCodes', sess.codeHash),
          );
          if (!codeSnap.exists() || codeSnap.data().status !== 'active') {
            if (!cancelled) {
              setSessionRevoked(true);
              setActiveSession(sess);
              setWorkspaceLoading(false);
            }
            return;
          }
          const evSnap = await getDoc(doc(db, 'events', DEFAULT_EVENT_ID));
          if (!cancelled) {
            if (evSnap.exists()) setEventData(evSnap.data() as PhaPaEvent);
            setActiveSession(sess);
          }
        } catch (err) {
          console.error(err);
          if (!cancelled) {
            await signOut(auth);
          }
        } finally {
          if (!cancelled) setWorkspaceLoading(false);
        }
      }
      void restoreSession();
      return () => {
        cancelled = true;
      };
    }

    if (!user.emailVerified) {
      setBootstrapError('บัญชีนี้ยังไม่ได้ยืนยันอีเมล กรุณาใช้บัญชี Google ที่ยืนยันแล้ว');
      return;
    }

    let cancelled = false;

    async function bootstrap() {
      if (!user) return;
      setWorkspaceLoading(true);
      setBootstrapError('');
      setWaitingForAdminSetup(false);

      const safeName = clampStr(
        user.displayName || user.email?.split('@')[0] || 'กรรมการวัด',
        VALIDATION.displayNameMaxLength,
      );
      const userIsAdmin = user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL;

      try {
        // 1. Ensure private user profile exists (isolated PII)
        const userRef = doc(db, 'users', user.uid);
        let stationLabel: string = STATION_PRESETS[0];
        try {
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const existingProfile = userSnap.data();
            if (typeof existingProfile.stationLabel === 'string' && existingProfile.stationLabel.trim()) {
              stationLabel = existingProfile.stationLabel.trim();
            }
          } else {
            await setDoc(userRef, {
              uid: user.uid,
              email: clampStr(user.email || '', VALIDATION.emailMaxLength),
              displayName: safeName,
              stationLabel,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        }

        if (cancelled) return;

        // 2. Check/bootstrap default event
        const eventRef = doc(db, 'events', DEFAULT_EVENT_ID);
        let eventSnap;
        try {
          eventSnap = await getDoc(eventRef);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `events/${DEFAULT_EVENT_ID}`);
        }

        let resolvedEvent: PhaPaEvent | null = null;
        if (!eventSnap.exists()) {
          if (userIsAdmin) {
            const initialEventPayload = {
              id: DEFAULT_EVENT_META.id,
              title: DEFAULT_EVENT_META.title,
              templeName: DEFAULT_EVENT_META.templeName,
              location: DEFAULT_EVENT_META.location,
              yearBE: DEFAULT_EVENT_META.yearBE,
              targetAmount: DEFAULT_EVENT_META.targetAmount,
              openCommitteeJoin: DEFAULT_EVENT_META.openCommitteeJoin,
              createdByUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            try {
              await setDoc(eventRef, initialEventPayload);
            } catch (err) {
              handleFirestoreError(err, OperationType.CREATE, `events/${DEFAULT_EVENT_ID}`);
            }
            const freshSnap = await getDoc(eventRef);
            if (freshSnap.exists()) {
              resolvedEvent = freshSnap.data() as PhaPaEvent;
            }
          } else {
            if (!cancelled) {
              setWaitingForAdminSetup(true);
              setWorkspaceLoading(false);
            }
            return;
          }
        } else {
          resolvedEvent = eventSnap.data() as PhaPaEvent;
        }

        if (cancelled) return;
        setEventData(resolvedEvent);

        // 3. Check/create committee member doc
        const memberPath = `events/${DEFAULT_EVENT_ID}/members/${user.uid}`;
        const memberRef = doc(db, 'events', DEFAULT_EVENT_ID, 'members', user.uid);
        let memberSnap;
        try {
          memberSnap = await getDoc(memberRef);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, memberPath);
        }

        if (!memberSnap.exists()) {
          if (userIsAdmin) {
            try {
              await setDoc(memberRef, {
                uid: user.uid,
                displayName: safeName,
                stationLabel,
                role: 'admin',
                status: 'active',
                joinedAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } catch (err) {
              handleFirestoreError(err, OperationType.CREATE, memberPath);
            }
            const createdSnap = await getDoc(memberRef);
            if (!cancelled && createdSnap.exists()) {
              setCurrentMember(createdSnap.data() as CommitteeMember);
            }
          } else if (resolvedEvent?.openCommitteeJoin) {
            try {
              await setDoc(memberRef, {
                uid: user.uid,
                displayName: safeName,
                stationLabel,
                role: 'recorder',
                status: 'active',
                joinedAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } catch (err) {
              handleFirestoreError(err, OperationType.CREATE, memberPath);
            }
            const createdSnap = await getDoc(memberRef);
            if (!cancelled && createdSnap.exists()) {
              setCurrentMember(createdSnap.data() as CommitteeMember);
            }
          } else {
            if (!cancelled) {
              setCurrentMember(null);
            }
          }
        } else {
          if (!cancelled) {
            setCurrentMember(memberSnap.data() as CommitteeMember);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error(err);
          setBootstrapError('ไม่สามารถโหลดข้อมูลระบบได้ กรุณาลองเข้าสู่ระบบอีกครั้ง');
        }
      } finally {
        if (!cancelled) {
          setWorkspaceLoading(false);
        }
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Real-time event listener
  useEffect(() => {
    if (!authReady || !user || !isAuthorized) return;
    const eventPath = `events/${DEFAULT_EVENT_ID}`;
    const unsub = onSnapshot(
      doc(db, 'events', DEFAULT_EVENT_ID),
      (snap) => {
        if (snap.exists()) {
          setEventData(snap.data() as PhaPaEvent);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, eventPath);
      },
    );
    return unsub;
  }, [authReady, user, isAuthorized]);

  // Real-time transactions listener (bounded by configurable txLimit, default 2,000)
  useEffect(() => {
    if (!authReady || !user || !isAuthorized) return;
    const txPath = `events/${DEFAULT_EVENT_ID}/transactions`;
    const txQuery = query(
      collection(db, 'events', DEFAULT_EVENT_ID, 'transactions'),
      orderBy('createdAt', 'desc'),
      limit(txLimit),
    );
    const unsub = onSnapshot(
      txQuery,
      (snapshot) => {
        const list: LedgerTransaction[] = snapshot.docs.map(
          (d) => d.data() as LedgerTransaction,
        );
        setTransactions(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, txPath);
      },
    );
    return unsub;
  }, [authReady, user, isAuthorized, txLimit]);

  // Real-time members listener
  useEffect(() => {
    if (!authReady || !user || !isAuthorized) return;
    const memPath = `events/${DEFAULT_EVENT_ID}/members`;
    const memQuery = query(
      collection(db, 'events', DEFAULT_EVENT_ID, 'members'),
      limit(100),
    );
    const unsub = onSnapshot(
      memQuery,
      (snapshot) => {
        const list = snapshot.docs.map((d) => d.data() as CommitteeMember);
        list.sort((a, b) => {
          if (a.role === 'admin' && b.role !== 'admin') return -1;
          if (b.role === 'admin' && a.role !== 'admin') return 1;
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (b.status === 'pending' && a.status !== 'pending') return 1;
          return a.displayName.localeCompare(b.displayName, 'th');
        });
        setMembers(list);
        const me = list.find((m) => m.uid === user.uid);
        if (me) setCurrentMember(me);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, memPath);
      },
    );
    return unsub;
  }, [authReady, user, isAuthorized]);

  // Real-time access codes listener (roster for everyone; admin also listens to adminCodes)
  useEffect(() => {
    if (!authReady || !user || !isAuthorized) return;
    const acPath = `events/${DEFAULT_EVENT_ID}/accessCodes`;
    const acQuery = query(
      collection(db, 'events', DEFAULT_EVENT_ID, 'accessCodes'),
      limit(100),
    );
    const unsub = onSnapshot(
      acQuery,
      (snapshot) => {
        const list = snapshot.docs.map((d) => d.data() as AccessCodeRecord);
        list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'th'));
        setAccessCodes(list);
        if (user.isAnonymous && activeSession) {
          const mine = list.find((c) => c.codeHash === activeSession.codeHash);
          if (!mine || mine.status !== 'active') {
            setSessionRevoked(true);
          }
        }
      },
      (error) => {
        if (user.isAnonymous) {
          setSessionRevoked(true);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, acPath);
      },
    );
    return unsub;
  }, [authReady, user, isAuthorized, activeSession]);

  // Live check of own co-admin status for verified Google users
  useEffect(() => {
    if (!authReady || !user || user.isAnonymous || !user.emailVerified) {
      setIsCoAdmin(false);
      return;
    }
    if (isPrimaryAdmin) {
      setIsCoAdmin(false);
      return;
    }
    const adminDocPath = `admins/${user.uid}`;
    const unsub = onSnapshot(
      doc(db, 'admins', user.uid),
      (snap) => {
        setIsCoAdmin(snap.exists());
      },
      (error) => {
        // Silently treat permission errors as non-admin; report unexpected errors
        if ((error as { code?: string })?.code === 'permission-denied') {
          setIsCoAdmin(false);
          return;
        }
        handleFirestoreError(error, OperationType.GET, adminDocPath);
      },
    );
    return unsub;
  }, [authReady, user, isPrimaryAdmin]);

  // Real-time list of co-admin UIDs (admin only)
  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setAdminUids([]);
      return;
    }
    const adminsPath = 'admins';
    const q = query(collection(db, 'admins'), limit(50));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        setAdminUids(snapshot.docs.map((d) => d.id));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, adminsPath);
      },
    );
    return unsub;
  }, [authReady, user, isAdmin]);

  // Real-time admin-only plaintext code records
  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setAdminCodes([]);
      return;
    }
    const adminCodesPath = `events/${DEFAULT_EVENT_ID}/adminCodes`;
    const q = query(
      collection(db, 'events', DEFAULT_EVENT_ID, 'adminCodes'),
      limit(100),
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => d.data() as AdminCodeRecord);
        list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'th'));
        setAdminCodes(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, adminCodesPath);
      },
    );
    return unsub;
  }, [authReady, user, isAdmin]);

  async function handleGoogleSignIn() {
    setAuthError('');
    setNeedsAnonEnableGuide(false);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('คุณปิดหน้าต่างเข้าสู่ระบบก่อนเสร็จสิ้น กรุณาลองอีกครั้ง');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('เบราว์เซอร์บล็อกหน้าต่างเข้าสู่ระบบ กรุณาอนุญาตป๊อปอัปแล้วลองใหม่');
      } else {
        setAuthError('เข้าสู่ระบบด้วย Google ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handleCodeSignIn(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setNeedsAnonEnableGuide(false);

    const normalized = normalizeCommitteeCode(codeInput);
    if (
      normalized.length < VALIDATION.plainCodeMinLength ||
      normalized.length > VALIDATION.plainCodeMaxLength
    ) {
      setAuthError(
        `กรุณากรอกรหัสกรรมการ ${VALIDATION.plainCodeMinLength}–${VALIDATION.plainCodeMaxLength} ตัวอักษรหรือตัวเลข`,
      );
      return;
    }

    setSigningInWithCode(true);
    skipAnonAutoBootstrapRef.current = true;
    try {
      const cred = await signInAnonymously(auth);
      const codeHash = await hashCommitteeCode(DEFAULT_EVENT_ID, normalized);
      const codeSnap = await getDoc(
        doc(db, 'events', DEFAULT_EVENT_ID, 'accessCodes', codeHash),
      );
      if (!codeSnap.exists() || codeSnap.data().status !== 'active') {
        await signOut(auth);
        setAuthError('ไม่พบรหัสกรรมการนี้ หรือรหัสถูกระงับสิทธิ์แล้ว กรุณาตรวจสอบกับผู้ดูแลระบบ');
        return;
      }

      const codeData = codeSnap.data() as AccessCodeRecord;
      const sessionRef = doc(db, 'events', DEFAULT_EVENT_ID, 'sessions', cred.user.uid);
      const existingSess = await getDoc(sessionRef);
      if (existingSess.exists()) {
        await updateDoc(sessionRef, {
          codeHash,
          displayName: codeData.displayName,
          stationLabel: codeData.stationLabel || STATION_PRESETS[0],
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(sessionRef, {
          uid: cred.user.uid,
          codeHash,
          displayName: codeData.displayName,
          stationLabel: codeData.stationLabel || STATION_PRESETS[0],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const evSnap = await getDoc(doc(db, 'events', DEFAULT_EVENT_ID));
      if (evSnap.exists()) {
        setEventData(evSnap.data() as PhaPaEvent);
      }
      setActiveSession({
        uid: cred.user.uid,
        codeHash,
        displayName: codeData.displayName,
        stationLabel: codeData.stationLabel || STATION_PRESETS[0],
        createdAt: null,
        updatedAt: null,
      });
      setSessionRevoked(false);
      setCodeInput('');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/admin-restricted-operation'
      ) {
        setNeedsAnonEnableGuide(true);
        setAuthError('ยังไม่ได้เปิดใช้งาน Anonymous Sign-in ใน Firebase Console');
      } else {
        console.error(err);
        try {
          await signOut(auth);
        } catch {
          // ignore cleanup sign-out failure
        }
        setAuthError('เข้าสู่ระบบด้วยรหัสไม่สำเร็จ กรุณาลองอีกครั้งหรือแจ้งผู้ดูแลระบบ');
      }
    } finally {
      skipAnonAutoBootstrapRef.current = false;
      setSigningInWithCode(false);
    }
  }

  async function handleRequestJoin() {
    if (!user || !eventData) return;
    setRequestingJoin(true);
    const memberPath = `events/${DEFAULT_EVENT_ID}/members/${user.uid}`;
    const safeName = clampStr(
      user.displayName || user.email?.split('@')[0] || 'กรรมการวัด',
      VALIDATION.displayNameMaxLength,
    );
    try {
      await setDoc(doc(db, 'events', DEFAULT_EVENT_ID, 'members', user.uid), {
        uid: user.uid,
        displayName: safeName,
        stationLabel: STATION_PRESETS[0],
        role: 'recorder',
        status: eventData.openCommitteeJoin ? 'active' : 'pending',
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const snap = await getDoc(doc(db, 'events', DEFAULT_EVENT_ID, 'members', user.uid));
      if (snap.exists()) {
        setCurrentMember(snap.data() as CommitteeMember);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, memberPath);
    } finally {
      setRequestingJoin(false);
    }
  }

  async function handleCreateTransaction(payload: QuickEntryPayload) {
    if (!user || !eventData) return;
    setIsSubmitting(true);
    const txId = generateDocId('tx');
    const txPath = `events/${DEFAULT_EVENT_ID}/transactions/${txId}`;
    const displayName = clampStr(
      activeSession?.displayName || currentMember?.displayName || user.displayName || 'กรรมการวัด',
      VALIDATION.displayNameMaxLength,
    );
    const stationLabel = clampStr(
      activeSession?.stationLabel || currentMember?.stationLabel || STATION_PRESETS[0],
      VALIDATION.stationLabelMaxLength,
    );
    try {
      await setDoc(doc(db, 'events', DEFAULT_EVENT_ID, 'transactions', txId), {
        id: txId,
        type: payload.type,
        category: payload.category,
        amount: payload.amount,
        donorOrTitle: clampStr(payload.donorOrTitle, VALIDATION.donorOrTitleMaxLength),
        groupRef: clampStr(payload.groupRef, VALIDATION.groupRefMaxLength),
        paymentMethod: payload.paymentMethod,
        stationLabel,
        note: clampStr(payload.note, VALIDATION.noteMaxLength),
        receiptNo: generateReceiptNo(eventData.yearBE),
        eventDate: payload.eventDate,
        createdByUid: user.uid,
        createdByName: displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, txPath);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleUpdateTransaction(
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
  ) {
    const txPath = `events/${DEFAULT_EVENT_ID}/transactions/${tx.id}`;
    setIsMutatingTx(true);
    try {
      await updateDoc(doc(db, 'events', DEFAULT_EVENT_ID, 'transactions', tx.id), {
        type: updates.type,
        category: updates.category,
        amount: updates.amount,
        donorOrTitle: updates.donorOrTitle,
        groupRef: updates.groupRef,
        paymentMethod: updates.paymentMethod,
        stationLabel: updates.stationLabel,
        note: updates.note,
        eventDate: updates.eventDate,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, txPath);
    } finally {
      setIsMutatingTx(false);
    }
  }

  async function handleDeleteTransaction(tx: LedgerTransaction) {
    const txPath = `events/${DEFAULT_EVENT_ID}/transactions/${tx.id}`;
    setIsMutatingTx(true);
    try {
      await deleteDoc(doc(db, 'events', DEFAULT_EVENT_ID, 'transactions', tx.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, txPath);
    } finally {
      setIsMutatingTx(false);
    }
  }

  async function handleUpdateMyStation(displayName: string, stationLabel: string) {
    if (!user) return;
    if (user.isAnonymous && activeSession) {
      const sessPath = `events/${DEFAULT_EVENT_ID}/sessions/${user.uid}`;
      try {
        await updateDoc(doc(db, 'events', DEFAULT_EVENT_ID, 'sessions', user.uid), {
          stationLabel,
          updatedAt: serverTimestamp(),
        });
        setActiveSession((prev) => (prev ? { ...prev, stationLabel } : prev));
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, sessPath);
      }
      return;
    }

    const memberPath = `events/${DEFAULT_EVENT_ID}/members/${user.uid}`;
    const userPath = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName,
        stationLabel,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
    try {
      await updateDoc(doc(db, 'events', DEFAULT_EVENT_ID, 'members', user.uid), {
        displayName,
        stationLabel,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, memberPath);
    }
  }

  async function handleCreateAccessCode(payload: {
    displayName: string;
    stationLabel: string;
    plainCode: string;
  }) {
    if (!user || !isAdmin) return;
    const codeHash = await hashCommitteeCode(DEFAULT_EVENT_ID, payload.plainCode);
    const existingSnap = await getDoc(
      doc(db, 'events', DEFAULT_EVENT_ID, 'accessCodes', codeHash),
    );
    if (existingSnap.exists()) {
      throw new Error('DUPLICATE_CODE');
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'events', DEFAULT_EVENT_ID, 'accessCodes', codeHash), {
      codeHash,
      displayName: payload.displayName,
      stationLabel: payload.stationLabel,
      status: 'active',
      createdByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'events', DEFAULT_EVENT_ID, 'adminCodes', codeHash), {
      codeHash,
      plainCode: payload.plainCode,
      displayName: payload.displayName,
      stationLabel: payload.stationLabel,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `events/${DEFAULT_EVENT_ID}/accessCodes/${codeHash}`);
    }
  }

  async function handleUpdateAccessCodeStatus(codeHash: string, status: AccessCodeStatus) {
    if (!isAdmin) return;
    const batch = writeBatch(db);
    batch.update(doc(db, 'events', DEFAULT_EVENT_ID, 'accessCodes', codeHash), {
      status,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'events', DEFAULT_EVENT_ID, 'adminCodes', codeHash), {
      status,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `events/${DEFAULT_EVENT_ID}/accessCodes/${codeHash}`);
    }
  }

  async function handleDeleteAccessCode(codeHash: string) {
    if (!isAdmin) return;
    const batch = writeBatch(db);
    batch.delete(doc(db, 'events', DEFAULT_EVENT_ID, 'accessCodes', codeHash));
    batch.delete(doc(db, 'events', DEFAULT_EVENT_ID, 'adminCodes', codeHash));
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `events/${DEFAULT_EVENT_ID}/accessCodes/${codeHash}`);
    }
  }

  async function handleUpdateMemberStatus(member: CommitteeMember, status: MemberStatus) {
    if (!isAdmin) return;
    if (!isPrimaryAdmin && member.role === 'admin') return;
    const memberPath = `events/${DEFAULT_EVENT_ID}/members/${member.uid}`;
    try {
      await updateDoc(doc(db, 'events', DEFAULT_EVENT_ID, 'members', member.uid), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, memberPath);
    }
  }

  async function handleSetCoAdmin(member: CommitteeMember, grant: boolean) {
    if (!isPrimaryAdmin || !user || member.uid === user.uid) return;
    const batch = writeBatch(db);
    const adminRef = doc(db, 'admins', member.uid);
    const memberRef = doc(db, 'events', DEFAULT_EVENT_ID, 'members', member.uid);

    if (grant) {
      batch.set(adminRef, {
        uid: member.uid,
        grantedAt: serverTimestamp(),
      });
      batch.update(memberRef, {
        role: 'admin',
        status: 'active',
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.delete(adminRef);
      batch.update(memberRef, {
        role: 'recorder',
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `admins/${member.uid}`);
    }
  }

  async function handleUpdateEventSettings(updates: {
    title: string;
    templeName: string;
    location: string;
    yearBE: number;
    targetAmount: number;
    openCommitteeJoin: boolean;
  }) {
    const eventPath = `events/${DEFAULT_EVENT_ID}`;
    try {
      await updateDoc(doc(db, 'events', DEFAULT_EVENT_ID), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, eventPath);
    }
  }

  // Explicit admin-only sample seeding (<= 6 docs, never automatic)
  async function handleSeedSampleData() {
    if (!user || !eventData || !isAdmin) return;
    const today = getTodayIsoDate();
    const displayName = clampStr(
      currentMember?.displayName || user.displayName || 'ผู้ดูแลระบบ',
      VALIDATION.displayNameMaxLength,
    );
    const samples: Array<{
      type: TransactionType;
      category: TransactionCategory;
      amount: number;
      donorOrTitle: string;
      groupRef: string;
      paymentMethod: PaymentMethod;
      stationLabel: string;
      note: string;
    }> = [
      {
        type: 'income',
        category: 'sai',
        amount: 25500,
        donorOrTitle: 'สายบ้านตะกุย หมู่ที่ 5',
        groupRef: 'สายที่ 1 บ้านตะกุย',
        paymentMethod: 'cash',
        stationLabel: 'จุดนับผ้าป่าสาย',
        note: 'รวมซอง 52 ซอง',
      },
      {
        type: 'income',
        category: 'sai',
        amount: 18900,
        donorOrTitle: 'สายตำบลตรมไพร และคณะครู',
        groupRef: 'สายที่ 2 ตรมไพร',
        paymentMethod: 'cash',
        stationLabel: 'จุดนับผ้าป่าสาย',
        note: 'รวมซอง 38 ซอง',
      },
      {
        type: 'income',
        category: 'khru',
        amount: 4200,
        donorOrTitle: 'คณะแม่บ้านคุ้มเหนือ',
        groupRef: 'ครุที่ 01 คุ้มเหนือ',
        paymentMethod: 'cash',
        stationLabel: 'จุดรับผ้าป่าครุ',
        note: 'นับเหรียญและธนบัตรเรียบร้อย',
      },
      {
        type: 'income',
        category: 'general',
        amount: 3500,
        donorOrTitle: 'ผู้มีจิตศรัทธาบริจาคหน้าศาลา',
        groupRef: 'ตู้รับบริจาคหน้าศาลา',
        paymentMethod: 'cash',
        stationLabel: 'โต๊ะรับบริจาคทั่วไป',
        note: 'ยอดรวมช่วงเช้า',
      },
      {
        type: 'income',
        category: 'online',
        amount: 5000,
        donorOrTitle: 'คุณพรทิพย์ ศรีสุรินทร์ และครอบครัว',
        groupRef: 'โอนพร้อมเพย์ สลิป #8841',
        paymentMethod: 'transfer',
        stationLabel: 'ฝ่ายการเงินออนไลน์',
        note: 'ตรวจสอบยอดเข้าบัญชีแล้ว',
      },
      {
        type: 'expense',
        category: 'expense_food',
        amount: 4800,
        donorOrTitle: 'ค่าน้ำดื่มและวัตถุดิบโรงทาน',
        groupRef: 'ร้านค้าชุมชนบ้านตะกุย',
        paymentMethod: 'cash',
        stationLabel: 'ฝ่ายเบิกจ่ายกลาง',
        note: 'มีบิลเงินสดแนบ',
      },
    ];

    try {
      const batch = writeBatch(db);
      for (const s of samples) {
        const txId = generateDocId('sample');
        batch.set(doc(db, 'events', DEFAULT_EVENT_ID, 'transactions', txId), {
          id: txId,
          type: s.type,
          category: s.category,
          amount: s.amount,
          donorOrTitle: s.donorOrTitle,
          groupRef: s.groupRef,
          paymentMethod: s.paymentMethod,
          stationLabel: s.stationLabel,
          note: s.note,
          receiptNo: generateReceiptNo(eventData.yearBE),
          eventDate: today,
          createdByUid: user.uid,
          createdByName: displayName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `events/${DEFAULT_EVENT_ID}/transactions`);
    }
  }

  // Loading auth screen
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
        <p className="text-sm text-[#5C574E]">กำลังเตรียมระบบบัญชีผ้าป่า...</p>
      </div>
    );
  }

  // Signed-out landing view (compact single-screen layout)
  if (!user) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col">
        <header className="border-b border-[#E4DFD5] bg-white">
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-2.5 shrink-0">
              {!emblemImgFailed && (
                <span className="w-9 h-9 rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center bg-[#0F5C4E] shadow-sm">
                  <img
                    src={EMBLEM_IMAGE}
                    alt="ตราสัญลักษณ์วัดประทุมวัน"
                    referrerPolicy="no-referrer"
                    onError={() => setEmblemImgFailed(true)}
                    className="w-full h-full object-cover scale-[1.09]"
                  />
                </span>
              )}
              <span className="flex flex-col items-start text-left leading-tight">
                <span className="font-display text-base sm:text-lg font-semibold text-[#1C1B18] whitespace-nowrap">
                  วัดประทุมวัน
                </span>
                <span className="text-[10px] sm:text-[11px] text-[#5C574E] whitespace-nowrap mt-0.5">
                  ต.ตรมไพร อ.ศีขรภูมิ จ.สุรินทร์
                </span>
              </span>
            </span>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <PWAInstallButton compactAtLg={false} />
              {themeToggleBtn}
              <button
                type="button"
                disabled={signingIn}
                onClick={handleGoogleSignIn}
                className="inline-flex items-center gap-1.5 h-9 px-3 sm:px-3.5 rounded-lg bg-[#0F5C4E] hover:bg-[#0B473C] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{signingIn ? 'กำลังเข้า...' : 'เข้าสู่ระบบ'}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-[1120px] w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col justify-center">
          <div className="grid lg:grid-cols-12 gap-4 lg:gap-6 items-stretch">
            {/* Temple visual showcase */}
            <div className="lg:col-span-7">
              <div className="h-full min-h-[188px] sm:min-h-[250px] lg:min-h-[410px] rounded-2xl overflow-hidden border border-[#E4DFD5] bg-[#E4DFD5] relative flex flex-col justify-end">
                {!heroImgFailed ? (
                  <>
                    <img
                      src={HERO_IMAGE}
                      alt="พระอุโบสถวัดประทุมวัน (บ้านตะกุย) แบบ 3 มิติ ตำบลตรมไพร อำเภอศีขรภูมิ จังหวัดสุรินทร์"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="absolute inset-0 w-full h-full object-cover object-center"
                    />
                    <div className="relative z-10 w-full bg-gradient-to-t from-black/80 via-black/32 to-transparent pt-14 sm:pt-16 pb-4 sm:pb-5 px-4 sm:px-6">
                      <p className="text-xs sm:text-sm text-white/90 tracking-[0.01em] mb-1">
                        บัญชีรายรับ-รายจ่าย งานผ้าป่าสามัคคี
                      </p>
                      <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.15rem] font-semibold text-white tracking-[0.01em] leading-snug [text-wrap:balance]">
                        วัดประทุมวัน (บ้านตะกุย)
                      </h1>
                      <p className="text-xs sm:text-sm text-white/90 tracking-[0.01em] mt-1">
                        ตำบลตรมไพร · อำเภอศีขรภูมิ · จังหวัดสุรินทร์
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#0F5C4E]/15 via-[#F8F7F4] to-[#A87A24]/15 flex flex-col items-center justify-center p-6 text-center">
                    <p className="text-xs sm:text-sm text-[#5C574E] mb-1">
                      บัญชีรายรับ-รายจ่าย งานผ้าป่าสามัคคี
                    </p>
                    <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F5C4E] [text-wrap:balance]">
                      วัดประทุมวัน (บ้านตะกุย)
                    </h1>
                    <p className="text-xs sm:text-sm text-[#5C574E] mt-1.5">
                      ตำบลตรมไพร · อำเภอศีขรภูมิ · จังหวัดสุรินทร์
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Compact sign-in panel */}
            <div className="lg:col-span-5 flex flex-col">
              <div className="flex-1 bg-white border border-[#E4DFD5] rounded-2xl p-5 sm:p-6 flex flex-col justify-center">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1B18] leading-snug">
                    เข้าสู่ระบบบันทึกบัญชี
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5C574E] leading-relaxed mt-1">
                    ซิงค์สดหลายเครื่อง · แยกเงินสด/โอน · พิมพ์รายงาน A4 และ Excel
                  </p>
                </div>

                <form onSubmit={handleCodeSignIn} className="mt-5 space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-[#0F5C4E] shrink-0" aria-hidden="true" />
                    <label htmlFor="committee-code-input" className="text-sm font-medium text-[#1C1B18]">
                      กรรมการเข้าด้วยรหัส 6 หลัก
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <input
                      id="committee-code-input"
                      type="text"
                      autoComplete="one-time-code"
                      inputMode="text"
                      maxLength={VALIDATION.plainCodeMaxLength}
                      placeholder="เช่น 482915"
                      value={codeInput}
                      onChange={(e) => {
                        setCodeInput(e.target.value);
                        if (authError) setAuthError('');
                      }}
                      className="flex-1 min-w-0 h-11 px-3.5 rounded-lg border border-[#D1C9BA] bg-[#F8F7F4] focus:bg-white focus:border-[#0F5C4E] font-mono text-base tracking-widest tabular-nums text-[#1C1B18] placeholder:font-sans placeholder:tracking-normal placeholder:text-sm transition-colors"
                    />
                    <button
                      type="submit"
                      disabled={signingInWithCode}
                      className="h-11 px-4 rounded-lg bg-[#0F5C4E] hover:bg-[#0B473C] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {signingInWithCode ? 'กำลังเข้า...' : 'เข้าใช้งาน'}
                    </button>
                  </div>
                </form>

                <div className="my-4 flex items-center gap-3">
                  <span className="h-px flex-1 bg-[#E4DFD5]" aria-hidden="true" />
                  <span className="text-xs text-[#787266] whitespace-nowrap">หรือสำหรับผู้ดูแล / เจ้าภาพ</span>
                  <span className="h-px flex-1 bg-[#E4DFD5]" aria-hidden="true" />
                </div>

                <button
                  type="button"
                  disabled={signingIn}
                  onClick={handleGoogleSignIn}
                  className="w-full h-11 px-4 rounded-lg border border-[#D1C9BA] bg-white hover:bg-[#F1EFEA] text-[#1C1B18] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  <LogIn className="w-4 h-4 text-[#0F5C4E] shrink-0" aria-hidden="true" />
                  <span>{signingIn ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วย Google'}</span>
                </button>

                {authError && (
                  <p role="alert" className="mt-3 text-xs text-[#B42318] bg-[#FDF0EF] border border-[#F5C6C2] rounded-lg px-3 py-2">
                    {authError}
                  </p>
                )}

                {needsAnonEnableGuide && (
                  <div className="mt-3 text-xs text-[#1C1B18] bg-[#FBF5E8] border border-[#E6D4AC] rounded-lg p-3 leading-relaxed space-y-1.5">
                    <p className="font-medium">วิธีเปิดใช้ระบบรหัสกรรมการ (ทำครั้งเดียวโดยผู้ดูแล):</p>
                    <ol className="list-decimal pl-4 space-y-1 text-[#5C574E]">
                      <li>เปิด Firebase Console → Authentication → Sign-in method</li>
                      <li>กดเปิด (Enable) ตัวเลือก <strong>Anonymous</strong> แล้วกด Save</li>
                      <li>กลับมาหน้านี้แล้วกรอกรหัสกรรมการใช้งานได้ทันที</li>
                    </ol>
                  </div>
                )}

                <p className="mt-4 pt-3.5 border-t border-[#E4DFD5] text-xs text-[#787266] leading-relaxed text-center">
                  บันทึกด่วน · นับเงินสด · สรุปยอดสด · ตรวจสอบย้อนหลังได้ทุกรายการ
                </p>
              </div>
            </div>
          </div>

          {/* Slim 4-category income strip */}
          <section aria-label="หมวดรายรับผ้าป่าสามัคคี" className="mt-4 sm:mt-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {INCOME_CATEGORIES.map((cat) => {
                const incomeId = cat.id as IncomeCategory;
                const iconMeta = LANDING_CATEGORY_ICONS[incomeId];
                const FallbackIcon = iconMeta.Fallback;
                const imgFailed = Boolean(landingIconFailed[incomeId]);
                return (
                  <div
                    key={cat.id}
                    className="bg-white border border-[#E4DFD5] rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-3 flex items-center gap-2.5 sm:gap-3 min-w-0"
                  >
                    <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg overflow-hidden shrink-0 inline-flex items-center justify-center bg-[#F1EFEA]">
                      {!imgFailed ? (
                        <img
                          src={iconMeta.src}
                          alt={iconMeta.alt}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setLandingIconFailed((prev) => ({ ...prev, [incomeId]: true }))
                          }
                          className={`w-full h-full object-cover ${iconMeta.scaleClass || ''}`}
                        />
                      ) : (
                        <FallbackIcon className="w-5 h-5" style={{ color: cat.barColor }} aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] sm:text-sm font-medium text-[#1C1B18] leading-normal py-0.5 whitespace-nowrap">
                        {cat.shortLabel}
                      </p>
                      <p className="text-[11px] sm:text-xs text-[#787266] leading-snug truncate">
                        {iconMeta.shortNote}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </main>
        {appFooter}
        <OfflineIndicator />
      </div>
    );
  }

  // Signed-in status/loading/gate screens
  if (workspaceLoading) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
        <p className="text-sm text-[#5C574E]">กำลังเชื่อมต่อฐานข้อมูลงานผ้าป่า...</p>
      </div>
    );
  }

  if (bootstrapError) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E4DFD5] rounded-xl p-8 text-center">
          <ShieldAlert className="w-10 h-10 text-[#B42318] mx-auto mb-3" />
          <h1 className="font-display text-xl font-semibold text-[#1C1B18] mb-2">
            ไม่สามารถเข้าใช้งานได้
          </h1>
          <p className="text-sm text-[#5C574E] mb-6">{bootstrapError}</p>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="px-5 py-2.5 rounded-lg bg-[#0F5C4E] text-white text-sm font-medium cursor-pointer"
          >
            ออกจากระบบ
          </button>
        </div>
      </div>
    );
  }

  if (waitingForAdminSetup) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E4DFD5] rounded-xl p-8 text-center">
          <Clock className="w-10 h-10 text-[#A87A24] mx-auto mb-3" />
          <h1 className="font-display text-xl font-semibold text-[#1C1B18] mb-2">
            รอผู้ดูแลระบบเปิดงานผ้าป่า
          </h1>
          <p className="text-sm text-[#5C574E] leading-relaxed mb-6">
            ระบบงานผ้าป่าสามัคคี วัดประทุมวัน (บ้านตะกุย) ยังไม่ได้ถูกเปิดใช้งานโดยผู้ดูแลระบบ
            กรุณาแจ้งประธาน/ผู้ดูแลระบบเข้าสู่ระบบครั้งแรกก่อน แล้วลองโหลดหน้าใหม่อีกครั้ง
          </p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#0F5C4E] text-white text-sm font-medium cursor-pointer"
            >
              รีเฟรชหน้า
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="px-4 py-2 rounded-lg border border-[#E4DFD5] text-sm font-medium text-[#5C574E] cursor-pointer"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    const isRevoked = sessionRevoked || currentMember?.status === 'revoked';
    const status = isRevoked ? 'revoked' : currentMember?.status;
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E4DFD5] rounded-xl p-8 text-center">
          <Clock className="w-10 h-10 text-[#A87A24] mx-auto mb-3" />
          <h1 className="font-display text-xl font-semibold text-[#1C1B18] mb-2">
            {status === 'revoked'
              ? 'สิทธิ์กรรมการถูกระงับ'
              : status === 'pending'
                ? 'อยู่ระหว่างรอผู้ดูแลอนุมัติ'
                : 'ขอเข้าร่วมเป็นกรรมการบันทึก'}
          </h1>
          <p className="text-sm text-[#5C574E] leading-relaxed mb-6">
            {status === 'revoked'
              ? 'รหัสหรือบัญชีของคุณถูกระงับสิทธิ์การเข้าถึงบัญชีงานผ้าป่า กรุณาติดต่อผู้ดูแลระบบวัดประทุมวัน'
              : status === 'pending'
                ? 'ส่งคำขอเข้าร่วมเรียบร้อยแล้ว กรุณาแจ้งผู้ดูแลระบบกดอนุมัติในหน้า "กรรมการ"'
                : 'ขณะนี้งานผ้าป่าตั้งค่าให้ผู้ดูแลระบบอนุมัติกรรมการก่อนเข้าบันทึก กดปุ่มด้านล่างเพื่อส่งคำขอเข้าร่วม'}
          </p>
          <div className="flex items-center justify-center gap-2">
            {!status && !isCodeRecorder && (
              <button
                type="button"
                disabled={requestingJoin}
                onClick={handleRequestJoin}
                className="px-5 py-2.5 rounded-lg bg-[#0F5C4E] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
              >
                {requestingJoin ? 'กำลังส่งคำขอ...' : 'ส่งคำขอเข้าร่วม'}
              </button>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 rounded-lg border border-[#D1C9BA] text-sm font-medium text-[#1C1B18] cursor-pointer"
            >
              ตรวจสอบสถานะ
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="px-4 py-2.5 rounded-lg border border-[#E4DFD5] text-sm font-medium text-[#5C574E] cursor-pointer"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeEvent: PhaPaEvent = eventData || {
    ...DEFAULT_EVENT_META,
    createdByUid: user.uid,
    createdAt: null,
    updatedAt: null,
  };

  const navItems: Array<{ id: TabId; label: string; mobileLabel: string; icon: LucideIcon }> = [
    { id: 'entry', label: 'บันทึกด่วน', mobileLabel: 'บันทึก', icon: SquarePen },
    { id: 'counter', label: 'นับเงิน', mobileLabel: 'นับเงิน', icon: Banknote },
    { id: 'summary', label: 'สรุปยอด', mobileLabel: 'สรุปยอด', icon: BarChart3 },
    { id: 'ledger', label: 'รายการทั้งหมด', mobileLabel: 'รายการ', icon: ReceiptText },
    { id: 'committee', label: 'ตั้งค่าระบบ', mobileLabel: 'ตั้งค่า', icon: Settings },
  ];

  const myDisplayName =
    activeSession?.displayName || currentMember?.displayName || user.displayName || 'กรรมการวัด';
  const myStation =
    activeSession?.stationLabel || currentMember?.stationLabel || STATION_PRESETS[0];

  return (
    <div className="min-h-screen bg-[#F8F7F4] flex flex-col pb-20 lg:pb-10 print:min-h-0 print:bg-white print:pb-0">
      {/* Top Bar Contract: strictly 3 zones; bottom bar used below lg (1024px) for phone & tablet portrait */}
      <header className="border-b border-[#E4DFD5] bg-white sticky top-0 z-30 no-print">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 xl:px-8 h-16 flex items-center justify-between gap-3 xl:gap-8">
          {/* Zone 1: Brand emblem + title + location subtitle */}
          <button
            type="button"
            onClick={() => setActiveTab('entry')}
            className="inline-flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            {!emblemImgFailed && (
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center bg-[#0F5C4E] shadow-sm">
                <img
                  src={EMBLEM_IMAGE}
                  alt="ตราสัญลักษณ์วัดประทุมวัน"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemImgFailed(true)}
                  className="w-full h-full object-cover scale-[1.09]"
                />
              </span>
            )}
            <span className="flex flex-col items-start text-left leading-tight">
              <span className="font-display text-base sm:text-lg font-semibold text-[#1C1B18] whitespace-nowrap">
                วัดประทุมวัน
              </span>
              <span className="text-[10px] sm:text-[11px] text-[#5C574E] whitespace-nowrap mt-0.5">
                ต.ตรมไพร อ.ศีขรภูมิ จ.สุรินทร์
              </span>
            </span>
          </button>

          {/* Zone 2: Clean single-line text nav links (shown from 1024px+ to prevent tablet overflow) */}
          <nav className="hidden lg:flex items-center gap-3.5 xl:gap-6 text-sm font-medium" aria-label="เมนูหลัก">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-[#0F5C4E] border-[#0F5C4E]'
                      : 'text-[#5C574E] border-transparent hover:text-[#1C1B18]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Install PWA + Theme toggle + Sign out */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton />
            {themeToggleBtn}
            <button
              type="button"
              onClick={() => signOut(auth)}
              aria-label="ออกจากระบบ"
              title="ออกจากระบบ"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3.5 lg:px-2.5 xl:px-3.5 rounded-lg border border-[#E4DFD5] bg-white hover:bg-[#F1EFEA] text-xs font-medium text-[#1C1B18] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline lg:hidden xl:inline">ออกจากระบบ</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 py-6 sm:py-8 print:max-w-none print:px-0 print:py-0 print:m-0">
        {/* Contextual Workspace Header (shown on summary, ledger, and committee tabs) */}
        {activeTab !== 'entry' && (
          <div className="mb-6 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 no-print">
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1B18] truncate">
                {activeEvent.title} · {activeEvent.templeName}
              </h1>
              <p className="text-xs sm:text-sm text-[#5C574E] mt-0.5">
                {activeEvent.location} · พ.ศ. {activeEvent.yearBE}
              </p>
            </div>
            <p className="text-xs text-[#5C574E] whitespace-nowrap shrink-0">
              ผู้บันทึก: <span className="font-medium text-[#1C1B18]">{myDisplayName}</span> · ซิงค์สดแล้ว
            </p>
          </div>
        )}

        {activeTab !== 'entry' && transactions.length >= txLimit && (
          <div className="mb-5 rounded-lg border border-[#E6D4AC] bg-[#FBF5E8] px-4 py-3 text-xs sm:text-sm text-[#5C4410] flex flex-col sm:flex-row sm:items-center justify-between gap-2 no-print">
            <span>
              ขณะนี้ระบบดึงข้อมูลมาคำนวณครบเพดาน{' '}
              <strong className="font-mono tabular-nums">{txLimit.toLocaleString('th-TH')}</strong>{' '}
              รายการล่าสุดแล้ว หากงานมีรายการมากกว่านี้สามารถปรับเพิ่มได้สูงสุด 5,000 รายการ
            </span>
            {isAdmin && activeTab !== 'committee' && (
              <button
                type="button"
                onClick={() => setActiveTab('committee')}
                className="text-xs font-semibold text-[#0F5C4E] hover:underline whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
              >
                ไปปรับที่ตั้งค่าระบบ
              </button>
            )}
          </div>
        )}

        {/* Active View */}
        {activeTab === 'entry' && (
          <div className="max-w-xl mx-auto">
            <QuickEntryForm
              stationLabel={myStation}
              recentTransactions={transactions}
              isSubmitting={isSubmitting}
              prefillAmount={prefillAmount}
              onClearPrefillAmount={() => setPrefillAmount(null)}
              onSubmit={handleCreateTransaction}
              onStationChangeClick={() => setActiveTab('committee')}
            />
          </div>
        )}

        {activeTab === 'counter' && (
          <CashCounterView
            event={activeEvent}
            ledgerNetCash={summary.netCash}
            ledgerNetTransfer={summary.netTransfer}
            onUseAmountForEntry={(amt) => {
              setPrefillAmount(amt);
              setActiveTab('entry');
            }}
          />
        )}

        {activeTab === 'summary' && <SummaryView event={activeEvent} transactions={transactions} />}

        {activeTab === 'ledger' && (
          <LedgerTable
            event={activeEvent}
            transactions={transactions}
            currentUserUid={user.uid}
            isAdmin={isAdmin}
            onEdit={setEditingTx}
            onDelete={setDeletingTx}
          />
        )}

        {activeTab === 'committee' && (
          <CommitteeView
            event={activeEvent}
            members={members}
            adminUids={adminUids}
            currentUserUid={user.uid}
            accessCodes={accessCodes}
            adminCodes={adminCodes}
            currentDisplayName={myDisplayName}
            currentStation={myStation}
            isAdmin={isAdmin}
            isPrimaryAdmin={isPrimaryAdmin}
            isCodeRecorder={isCodeRecorder}
            transactionCount={transactions.length}
            txLimit={txLimit}
            onChangeTxLimit={setTxLimit}
            onUpdateMyStation={handleUpdateMyStation}
            onUpdateMemberStatus={handleUpdateMemberStatus}
            onSetCoAdmin={handleSetCoAdmin}
            onCreateAccessCode={handleCreateAccessCode}
            onUpdateAccessCodeStatus={handleUpdateAccessCodeStatus}
            onDeleteAccessCode={handleDeleteAccessCode}
            onUpdateEventSettings={handleUpdateEventSettings}
            onSeedSampleData={handleSeedSampleData}
          />
        )}
      </main>
      {appFooter}

      {/* Mobile & tablet portrait bottom navigation bar (compact, <= 15% viewport height) */}
      <nav
        aria-label="เมนูมือถือและแท็บเล็ต"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E4DFD5] grid grid-cols-5 h-[60px] no-print"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                isActive ? 'text-[#0F5C4E] bg-[#EBF4F1]/60' : 'text-[#5C574E]'
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="text-[10px] font-medium leading-none">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Edit & Delete Modals */}
      <EditTransactionModal
        transaction={editingTx}
        isSaving={isMutatingTx}
        onClose={() => setEditingTx(null)}
        onSave={handleUpdateTransaction}
      />
      <DeleteConfirmModal
        transaction={deletingTx}
        isDeleting={isMutatingTx}
        onClose={() => setDeletingTx(null)}
        onConfirm={handleDeleteTransaction}
      />
      <OfflineIndicator />
    </div>
  );
}
