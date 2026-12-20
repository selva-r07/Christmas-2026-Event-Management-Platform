import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query, setDoc, writeBatch } from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseConfigured } from '../firebase';
import {
  INITIAL_SYSTEM_CONTROLS,
  PRIMARY_ADMIN_EMAIL,
  createInitialJudges,
} from '../data/defaults';
import {
  applyOfficial23Events,
  createOfficial23Events,
  upgradePlaceholderEvents,
} from '../data/officialEvents2026';
import type {
  AdminTabId,
  Announcement,
  AppLanguage,
  AttendanceStatus,
  AuditAction,
  AuditLogEntry,
  EmergencyFunctionKey,
  EventRecord,
  EventResultRecord,
  GenderCategory,
  JudgeEvaluation,
  JudgeProfile,
  JudgeSlotId,
  ParticipantRegistration,
  ParticipationType,
  SessionUser,
  SystemControls,
  ToastMessage,
  UserRole,
} from '../types/christmas';
import { getAllLocalEvaluations, saveEvaluationToIndexedDB } from '../utils/offlineDb';
import { generateIdempotencyKey, generateRegistrationRef } from '../utils/regId';
import { computeEventRankings, computeWeightedTotal } from '../utils/scoring';

const STORAGE_KEY = 'christmas_2026_platform_state_v3';
const SESSION_KEY = 'christmas_2026_active_session_v3';
const SESSION_VER_KEY = 'christmas_2026_judge_session_ver_v3';
const LANG_KEY = 'christmas_2026_lang_v2';
const OFFLINE_DB_NAME = 'christmas_2026_offline_judging';

export function getJudgeUserId(judge: Pick<JudgeProfile, 'id' | 'userId'>): string {
  return (judge.userId?.trim() || judge.id).toUpperCase();
}

function cleanForFirestore<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function safeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function pickEvaluationWinner(local: JudgeEvaluation, remote: JudgeEvaluation): JudgeEvaluation {
  const localTs = Date.parse(local.localSavedAtIso || '') || 0;
  const remoteTs = Date.parse(remote.localSavedAtIso || '') || 0;

  if (remoteTs > localTs) return remote;
  if (localTs > remoteTs) {
    if (remote.locked && !local.locked && local.syncStatus !== 'sync-pending') {
      return remote;
    }
    return local;
  }
  if (remote.locked && !local.locked) return remote;
  return remote.syncStatus === 'server-confirmed' ? remote : local;
}

function deleteLocalEvaluationsById(ids: string[]): void {
  if (ids.length === 0 || typeof indexedDB === 'undefined') return;

  const runDelete = () => {
    try {
      const req = indexedDB.open(OFFLINE_DB_NAME);
      req.onsuccess = () => {
        const idb = req.result;
        try {
          if (!idb.objectStoreNames.contains('evaluations')) {
            idb.close();
            return;
          }
          const tx = idb.transaction('evaluations', 'readwrite');
          const store = tx.objectStore('evaluations');
          for (const id of ids) {
            store.delete(id);
          }
          tx.oncomplete = () => idb.close();
          tx.onerror = () => idb.close();
        } catch {
          idb.close();
        }
      };
      req.onerror = () => undefined;
    } catch {
      // ignore IndexedDB errors
    }
  };

  const idbWithList = indexedDB as IDBFactory & {
    databases?: () => Promise<Array<{ name?: string }>>;
  };
  if (typeof idbWithList.databases === 'function') {
    void idbWithList
      .databases()
      .then((list) => {
        if (list.some((d) => d.name === OFFLINE_DB_NAME)) {
          runDelete();
        }
      })
      .catch(() => undefined);
  } else {
    runDelete();
  }
}

interface PersistedState {
  events: EventRecord[];
  registrations: ParticipantRegistration[];
  judges: JudgeProfile[];
  results: Record<string, EventResultRecord>;
  announcements: Announcement[];
  auditLogs: AuditLogEntry[];
  systemControls: SystemControls;
}

function createEmptyPersistedState(): PersistedState {
  return {
    events: createOfficial23Events(),
    registrations: [],
    judges: createInitialJudges(),
    results: {},
    announcements: [],
    auditLogs: [],
    systemControls: INITIAL_SYSTEM_CONTROLS,
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) || localStorage.getItem('christmas_2026_platform_state_v2');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.events) && parsed.events.length > 0) {
        const { events } = upgradePlaceholderEvents(parsed.events);
        return {
          events,
          registrations: parsed.registrations || [],
          judges:
            Array.isArray(parsed.judges) && parsed.judges.length > 0
              ? parsed.judges
              : createInitialJudges(),
          results: parsed.results || {},
          announcements: parsed.announcements || [],
          auditLogs: parsed.auditLogs || [],
          systemControls: parsed.systemControls || INITIAL_SYSTEM_CONTROLS,
        };
      }
    }
  } catch {
    // fallback to official poster defaults
  }
  return createEmptyPersistedState();
}

function loadSavedSession(): SessionUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessionUser>;
    if (parsed.uid && parsed.role && parsed.email) {
      return parsed as SessionUser;
    }
  } catch {
    // ignore corrupt session
  }
  return null;
}

function loadSavedLanguage(): AppLanguage {
  try {
    const raw = localStorage.getItem(LANG_KEY);
    if (raw === 'en' || raw === 'ta') return raw;
  } catch {
    // ignore
  }
  return 'en';
}

interface AddEventInput {
  name: string;
  nameTa?: string;
  description?: string;
  descriptionTa?: string;
  participationType: ParticipationType;
  maxTeamSize: number;
  capacity: number | null;
  genderCategory: GenderCategory;
  eligibilityNote?: string;
  eligibilityNoteTa?: string;
  registrationOpen?: boolean;
}

interface PlatformContextValue {
  session: SessionUser | null;
  activeRole: UserRole;
  adminTab: AdminTabId;
  setAdminTab: (tab: AdminTabId) => void;
  projectorMode: boolean;
  setProjectorMode: (on: boolean) => void;

  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;

  isOnline: boolean;
  simulateOffline: boolean;
  setSimulateOffline: (val: boolean) => void;
  effectiveOnline: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;

  events: EventRecord[];
  registrations: ParticipantRegistration[];
  judges: JudgeProfile[];
  evaluations: JudgeEvaluation[];
  results: Record<string, EventResultRecord>;
  announcements: Announcement[];
  auditLogs: AuditLogEntry[];
  systemControls: SystemControls;

  toast: ToastMessage | null;
  showToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;

  loginWithRole: (
    role: Exclude<UserRole, 'public'>,
    email: string,
    name: string,
    judgeSlotId?: JudgeSlotId,
    password?: string
  ) => void;
  loginJudgeWithCredentials: (userId: string, password: string) => boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;

  addEvent: (input: AddEventInput) => EventRecord | null;
  updateEvent: (event: EventRecord) => void;
  syncEventsToCloud: (overrideList?: EventRecord[]) => Promise<void>;
  loadOfficialPosterEvents: () => Promise<void>;
  createRegistration: (input: {
    eventId: string;
    participantName: string;
    participantEmail: string;
    phone: string;
    gender?: 'male' | 'female';
    teamName?: string;
    teamMembers?: { name: string; phone?: string }[];
  }) => ParticipantRegistration | null;
  reviewRegistration: (regId: string, decision: 'approved' | 'rejected', note?: string) => void;
  markParticipantAttendance: (regId: string, status: AttendanceStatus) => void;

  updateJudgeProfile: (judge: JudgeProfile) => void;
  revokeJudgeSessions: (judgeId: JudgeSlotId) => void;
  markJudgeAttendance: (judgeId: JudgeSlotId, eventId: string, status: AttendanceStatus) => void;

  saveJudgeEvaluation: (input: {
    eventId: string;
    registrationId: string;
    scores: Record<string, number>;
    remarks: string;
    submit: boolean;
  }) => Promise<void>;
  syncPendingEvaluations: () => Promise<void>;
  reopenEvaluation: (evaluationId: string, reason: string) => Promise<void>;
  exportJudgeLocalBackup: () => void;
  importJudgeLocalBackup: (file: File) => Promise<void>;

  approveEventResult: (eventId: string) => void;
  togglePublishEventResult: (eventId: string, publish: boolean) => void;
  addAnnouncement: (title: string, message: string) => void;

  toggleFunctionStop: (fn: EmergencyFunctionKey, stop: boolean, reason: string) => void;
  togglePlatformPause: (pause: boolean, reason: string) => void;
  exportFullBackupJson: () => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [evaluations, setEvaluations] = useState<JudgeEvaluation[]>([]);
  const [session, setSession] = useState<SessionUser | null>(() => loadSavedSession());
  const [language, setLanguageState] = useState<AppLanguage>(() => loadSavedLanguage());
  const [adminTab, setAdminTab] = useState<AdminTabId>('monitoring');
  const [projectorMode, setProjectorMode] = useState<boolean>(() => {
    try {
      return (
        window.location.pathname === '/projector' || window.location.search.includes('projector=1')
      );
    } catch {
      return false;
    }
  });
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulateOffline, setSimulateOffline] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const stateRef = useRef(state);
  const evaluationsRef = useRef(evaluations);
  const syncInFlightRef = useRef(false);
  const retryDelayRef = useRef(5000);
  const skipNextPersistRef = useRef(false);
  const legacyEventsRef = useRef<EventRecord[]>([]);
  const atomicEventsRef = useRef<EventRecord[]>([]);
  const legacyRegsRef = useRef<ParticipantRegistration[]>([]);
  const atomicRegsRef = useRef<ParticipantRegistration[]>([]);

  stateRef.current = state;
  evaluationsRef.current = evaluations;

  const effectiveOnline = isOnline && !simulateOffline;
  const activeRole: UserRole = session?.role ?? 'public';

  const setLanguage = useCallback((next: AppLanguage) => {
    const resolved: AppLanguage = next === 'ta' ? 'ta' : 'en';
    setLanguageState(resolved);
    try {
      localStorage.setItem(LANG_KEY, resolved);
      document.documentElement.lang = resolved;
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      document.documentElement.lang = language === 'ta' ? 'ta' : 'en';
    } catch {
      // ignore
    }
  }, [language]);

  const pendingSyncCount = useMemo(
    () =>
      evaluations.filter(
        (e) => e.syncStatus === 'sync-pending' || e.syncStatus === 'sync-failed'
      ).length,
    [evaluations]
  );

  const showToast = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    setToast({ id: Date.now(), tone, message });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // Keep open Projector and other tabs in sync when localStorage is cleared or updated
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === null) {
        skipNextPersistRef.current = true;
        legacyEventsRef.current = [];
        atomicEventsRef.current = [];
        legacyRegsRef.current = [];
        atomicRegsRef.current = [];
        setState(createEmptyPersistedState());
        setEvaluations([]);
        setSession(null);
        setLanguageState('en');
        return;
      }

      if (e.key === STORAGE_KEY) {
        skipNextPersistRef.current = true;
        if (!e.newValue) {
          legacyEventsRef.current = [];
          atomicEventsRef.current = [];
          legacyRegsRef.current = [];
          atomicRegsRef.current = [];
          setState(createEmptyPersistedState());
          setEvaluations([]);
          return;
        }
        try {
          const parsed = JSON.parse(e.newValue) as Partial<PersistedState>;
          const nextRegs = Array.isArray(parsed.registrations) ? parsed.registrations : [];
          if (nextRegs.length === 0) {
            legacyRegsRef.current = [];
            atomicRegsRef.current = [];
          }
          setState((prev) => ({
            ...prev,
            events:
              Array.isArray(parsed.events) && parsed.events.length > 0
                ? parsed.events
                : prev.events,
            registrations: nextRegs,
            judges:
              Array.isArray(parsed.judges) && parsed.judges.length > 0
                ? parsed.judges
                : prev.judges,
            results:
              parsed.results && typeof parsed.results === 'object' ? parsed.results : {},
            announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
            auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
            systemControls: parsed.systemControls || prev.systemControls,
          }));
        } catch {
          // ignore malformed storage updates
        }
      } else if (e.key === LANG_KEY) {
        setLanguageState(e.newValue === 'ta' ? 'ta' : 'en');
      } else if (e.key === SESSION_KEY) {
        setSession(loadSavedSession());
      }
    };

    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    try {
      if (session) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(SESSION_VER_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [session]);

  useEffect(() => {
    void getAllLocalEvaluations().then((items) => {
      if (items.length === 0) return;
      setEvaluations((prev) => {
        const merged = new Map<string, JudgeEvaluation>();
        for (const r of prev) merged.set(r.id, r);
        for (const local of items) {
          const existing = merged.get(local.id);
          merged.set(local.id, existing ? pickEvaluationWinner(local, existing) : local);
        }
        return Array.from(merged.values());
      });
    });
  }, []);

  useEffect(() => {
    if (session?.role !== 'judge' || !session.judgeSlotId) return;
    const matched = state.judges.find((j) => j.id === session.judgeSlotId);
    if (!matched) return;
    if (matched.active === false) {
      try {
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(SESSION_VER_KEY);
      } catch {
        // ignore
      }
      setSession(null);
      showToast('Your Judge account has been suspended by the Admin.', 'warning');
      return;
    }
    try {
      const savedVer = Number(localStorage.getItem(SESSION_VER_KEY) || '1');
      const liveVer = matched.sessionVersion ?? 1;
      if (liveVer > savedVer) {
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(SESSION_VER_KEY);
        setSession(null);
        showToast('Signed out because the Admin reset your access or credentials.', 'warning');
      }
    } catch {
      // ignore storage read errors
    }
  }, [session, showToast, state.judges]);

  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;

    const mergeEvents = () => {
      if (legacyEventsRef.current.length === 0 && atomicEventsRef.current.length === 0) return;
      const map = new Map<string, EventRecord>();
      for (const e of legacyEventsRef.current) map.set(e.id, e);
      for (const e of atomicEventsRef.current) map.set(e.id, e);
      const list = Array.from(map.values()).sort((a, b) => a.eventNumber - b.eventNumber);
      setState((prev) => ({ ...prev, events: upgradePlaceholderEvents(list).events }));
    };

    const mergeRegistrations = () => {
      const map = new Map<string, ParticipantRegistration>();
      for (const r of legacyRegsRef.current) map.set(r.id, r);
      for (const r of atomicRegsRef.current) map.set(r.id, r);
      const list = Array.from(map.values()).sort(
        (a, b) => (Date.parse(b.createdAtIso) || 0) - (Date.parse(a.createdAtIso) || 0)
      );
      setState((prev) => ({ ...prev, registrations: list }));
    };

    const unsubLegacyEvents = onSnapshot(
      doc(db, 'platform_config', 'events'),
      (snap) => {
        if (!snap.exists()) {
          if (!snap.metadata.fromCache) {
            legacyEventsRef.current = [];
            mergeEvents();
          }
          return;
        }
        const data = snap.data() as { list?: EventRecord[] } | undefined;
        legacyEventsRef.current = Array.isArray(data?.list) ? data.list : [];
        mergeEvents();
      },
      () => undefined
    );

    const unsubAtomicEvents = onSnapshot(
      collection(db, 'events'),
      (snap) => {
        if (snap.metadata.fromCache && snap.empty) return;
        atomicEventsRef.current = snap.docs.map((d) => d.data() as EventRecord);
        if (atomicEventsRef.current.length === 0 && legacyEventsRef.current.length === 0) {
          return;
        }
        mergeEvents();
      },
      () => undefined
    );

    const unsubJudges = onSnapshot(
      doc(db, 'platform_config', 'judges'),
      (snap) => {
        const data = snap.data() as { list?: JudgeProfile[] } | undefined;
        if (Array.isArray(data?.list) && data.list.length > 0) {
          setState((prev) => ({ ...prev, judges: data.list! }));
        }
      },
      () => undefined
    );

    const unsubLegacyRegs = onSnapshot(
      doc(db, 'platform_config', 'registrations'),
      (snap) => {
        if (!snap.exists()) {
          if (!snap.metadata.fromCache) {
            legacyRegsRef.current = [];
            mergeRegistrations();
          }
          return;
        }
        const data = snap.data() as { list?: ParticipantRegistration[] } | undefined;
        legacyRegsRef.current = Array.isArray(data?.list) ? data.list : [];
        mergeRegistrations();
      },
      () => undefined
    );

    const unsubAtomicRegs = onSnapshot(
      collection(db, 'registrations'),
      (snap) => {
        if (snap.metadata.fromCache && snap.empty && atomicRegsRef.current.length > 0) return;
        atomicRegsRef.current = snap.docs.map((d) => d.data() as ParticipantRegistration);
        mergeRegistrations();
      },
      () => undefined
    );

    const unsubAnnouncements = onSnapshot(
      doc(db, 'platform_config', 'announcements'),
      (snap) => {
        if (!snap.exists()) {
          if (!snap.metadata.fromCache) {
            setState((prev) => ({ ...prev, announcements: [] }));
          }
          return;
        }
        const data = snap.data() as { list?: Announcement[] } | undefined;
        setState((prev) => ({
          ...prev,
          announcements: Array.isArray(data?.list) ? data.list : [],
        }));
      },
      () => undefined
    );

    const unsubResults = onSnapshot(
      doc(db, 'platform_config', 'results'),
      (snap) => {
        if (!snap.exists()) {
          if (!snap.metadata.fromCache) {
            setState((prev) => ({ ...prev, results: {} }));
          }
          return;
        }
        const data = snap.data() as { map?: Record<string, EventResultRecord> } | undefined;
        const nextMap = data?.map && typeof data.map === 'object' ? data.map : {};
        setState((prev) => ({ ...prev, results: nextMap }));
      },
      () => undefined
    );

    const unsubControls = onSnapshot(
      doc(db, 'platform_config', 'system_controls'),
      (snap) => {
        const data = snap.data() as SystemControls | undefined;
        if (data && typeof data.fullPlatformPause === 'boolean') {
          setState((prev) => ({ ...prev, systemControls: data }));
        }
      },
      () => undefined
    );

    const unsubEvaluations = onSnapshot(
      collection(db, 'evaluations'),
      (snap) => {
        const remoteEvals = snap.docs.map((d) => d.data() as JudgeEvaluation);
        const remoteIds = new Set(remoteEvals.map((e) => e.id));
        const isServerSnapshot = !snap.metadata.fromCache;
        const deletedIds: string[] = [];

        setEvaluations((prev) => {
          const merged = new Map<string, JudgeEvaluation>();
          for (const local of prev) {
            const isUnsynced =
              local.syncStatus === 'sync-pending' ||
              local.syncStatus === 'sync-failed' ||
              (local.syncStatus === 'local-only' && !local.serverSyncedAtIso);

            if (isServerSnapshot && !isUnsynced && !remoteIds.has(local.id)) {
              deletedIds.push(local.id);
              continue;
            }
            merged.set(local.id, local);
          }

          for (const remote of remoteEvals) {
            const existing = merged.get(remote.id);
            const winner = existing ? pickEvaluationWinner(existing, remote) : remote;
            merged.set(remote.id, winner);
            if (winner === remote) {
              void saveEvaluationToIndexedDB(remote).catch(() => undefined);
            }
          }

          if (deletedIds.length > 0) {
            deleteLocalEvaluationsById(deletedIds);
          }
          return Array.from(merged.values());
        });
      },
      () => undefined
    );

    return () => {
      unsubLegacyEvents();
      unsubAtomicEvents();
      unsubJudges();
      unsubLegacyRegs();
      unsubAtomicRegs();
      unsubAnnouncements();
      unsubResults();
      unsubControls();
      unsubEvaluations();
    };
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !db || activeRole !== 'admin') return;
    const q = query(collection(db, 'audit_logs'), orderBy('timestampIso', 'desc'), limit(500));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const remoteLogs = snap.docs.map((d) => d.data() as AuditLogEntry);
        if (!snap.metadata.fromCache) {
          setState((prev) => ({
            ...prev,
            auditLogs: remoteLogs.slice(0, 500),
          }));
          return;
        }
        if (remoteLogs.length === 0) return;
        setState((prev) => {
          const map = new Map<string, AuditLogEntry>();
          for (const item of prev.auditLogs) map.set(item.id, item);
          for (const item of remoteLogs) map.set(item.id, item);
          const merged = Array.from(map.values())
            .sort((a, b) => (Date.parse(b.timestampIso) || 0) - (Date.parse(a.timestampIso) || 0))
            .slice(0, 500);
          return { ...prev, auditLogs: merged };
        });
      },
      () => undefined
    );
    return () => unsub();
  }, [activeRole]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      retryDelayRef.current = 5000;
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const appendAudit = useCallback(
    (
      action: AuditAction,
      target: string,
      reason?: string,
      metadata?: string,
      actorOverride?: SessionUser | null
    ) => {
      const actor = actorOverride ?? session;
      const entry: AuditLogEntry = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        actorEmail: actor?.email || 'public',
        actorRole: actor?.role || 'public',
        action,
        target,
        ...(reason !== undefined ? { reason } : {}),
        ...(metadata !== undefined ? { metadata } : {}),
        timestampIso: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        auditLogs: [entry, ...prev.auditLogs].slice(0, 500),
      }));
      if (isFirebaseConfigured && db) {
        try {
          void setDoc(doc(db, 'audit_logs', entry.id), cleanForFirestore(entry)).catch(
            () => undefined
          );
        } catch {
          // Never block UI actions if Firestore audit write throws
        }
      }
    },
    [session]
  );

  const loginJudgeWithCredentials = useCallback(
    (userIdInput: string, passwordInput: string): boolean => {
      const cleanId = userIdInput.trim().toLowerCase();
      const cleanPassword = passwordInput.trim();
      if (!cleanId || !cleanPassword) {
        showToast('Please enter both User ID and Password.', 'warning');
        return false;
      }

      const matched = stateRef.current.judges.find((j) => {
        const uid = getJudgeUserId(j).toLowerCase();
        return uid === cleanId || j.id.toLowerCase() === cleanId || j.email.toLowerCase() === cleanId;
      });

      if (!matched) {
        showToast('Invalid Judge User ID. Check with the Admin.', 'warning');
        return false;
      }
      if (matched.active === false) {
        showToast('This Judge account is suspended. Contact Admin.', 'warning');
        return false;
      }
      const expectedPassword = (matched.password || '').trim();
      if (!expectedPassword) {
        showToast('Password not set for this Judge yet. Ask Admin to set one.', 'warning');
        return false;
      }
      if (!safeEquals(cleanPassword, expectedPassword)) {
        showToast('Incorrect Judge password. Please try again.', 'warning');
        return false;
      }

      const resolvedUserId = getJudgeUserId(matched);
      const nextSession: SessionUser = {
        uid: `judge_${matched.id}`,
        name: matched.name,
        email: matched.email || `${resolvedUserId.toLowerCase()}@christmas2026.local`,
        role: 'judge',
        judgeSlotId: matched.id,
      };
      try {
        localStorage.setItem(SESSION_VER_KEY, String(matched.sessionVersion ?? 1));
      } catch {
        // ignore
      }
      setSession(nextSession);
      appendAudit(
        'auth_login',
        `judge:${resolvedUserId}`,
        'Judge User ID login (multi-device)',
        undefined,
        nextSession
      );
      showToast(`Welcome, ${matched.name} (${resolvedUserId})`, 'success');
      return true;
    },
    [appendAudit, showToast]
  );

  const loginWithRole = useCallback(
    (
      role: Exclude<UserRole, 'public'>,
      email: string,
      name: string,
      judgeSlotId?: JudgeSlotId,
      password?: string
    ) => {
      if (role === 'judge') {
        void loginJudgeWithCredentials(judgeSlotId || email, password || '');
        return;
      }

      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        showToast('Please enter a valid email address to sign in.', 'warning');
        return;
      }

      if (role === 'admin' && cleanEmail !== PRIMARY_ADMIN_EMAIL.toLowerCase()) {
        showToast('Unauthorized email for Admin access.', 'warning');
        return;
      }

      const nextSession: SessionUser = {
        uid: `local_${role}_${cleanEmail}`,
        name: name.trim() || role.toUpperCase(),
        email: cleanEmail,
        role,
      };
      setSession(nextSession);
      appendAudit('auth_login', `role:${role}`, 'Session started', undefined, nextSession);
      showToast(`Signed in as ${nextSession.name} (${role.toUpperCase()})`, 'success');
    },
    [appendAudit, loginJudgeWithCredentials, showToast]
  );

  const loginWithGoogle = useCallback(async () => {
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      showToast('Firebase keys not configured yet. Use role login or add .env keys.', 'warning');
      return;
    }
    try {
      const res = await signInWithPopup(auth, googleProvider);
      const email = (res.user.email || '').trim().toLowerCase();
      if (!email) {
        showToast('Google account did not return a valid email.', 'warning');
        return;
      }
      const name = res.user.displayName || email;
      const role: Exclude<UserRole, 'public'> =
        email === PRIMARY_ADMIN_EMAIL.toLowerCase() ? 'admin' : 'participant';

      const nextSession: SessionUser = {
        uid: res.user.uid,
        name,
        email,
        role,
      };
      setSession(nextSession);
      appendAudit('auth_login', `google:${role}`, 'Firebase Google Sign-In', undefined, nextSession);
      showToast(`Welcome ${name} (${role})`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Google sign-in failed', 'warning');
    }
  }, [appendAudit, showToast]);

  const logout = useCallback(async () => {
    const previousEmail = session?.email || 'session';
    const previousSession = session;

    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_VER_KEY);
    } catch {
      // ignore storage errors
    }
    setSession(null);
    showToast('Signed out. Any offline drafts remain safely saved on this device.', 'info');

    try {
      appendAudit('auth_logout', previousEmail, 'User signed out', undefined, previousSession);
    } catch {
      // ignore audit errors
    }

    if (isFirebaseConfigured && auth) {
      try {
        void signOut(auth).catch(() => undefined);
      } catch {
        // ignore Firebase signOut errors
      }
    }
  }, [appendAudit, session, showToast]);

  const addEvent = useCallback(
    (input: AddEventInput): EventRecord | null => {
      if (activeRole !== 'admin') return null;
      const cleanName = input.name.trim();
      if (!cleanName) {
        showToast('Event name is required.', 'warning');
        return null;
      }

      const currentEvents = stateRef.current.events;
      const maxNum = currentEvents.reduce((max, e) => Math.max(max, e.eventNumber), 0);
      const nextNum = maxNum + 1;
      let nextId = `evt_${String(nextNum).padStart(2, '0')}`;
      if (currentEvents.some((e) => e.id === nextId)) {
        nextId = `evt_${nextNum}_${Date.now().toString(36)}`;
      }

      const nowIso = new Date().toISOString();
      const newEvent: EventRecord = {
        id: nextId,
        eventNumber: nextNum,
        name: cleanName,
        ...(input.nameTa?.trim() ? { nameTa: input.nameTa.trim() } : {}),
        description: input.description?.trim() || 'Official Christmas 2026 event.',
        ...(input.descriptionTa?.trim() ? { descriptionTa: input.descriptionTa.trim() } : {}),
        isOfficialNameConfirmed: true,
        participationType: input.participationType,
        genderCategory: input.genderCategory || 'open',
        maxTeamSize:
          input.participationType === 'team' ? Math.max(2, Number(input.maxTeamSize) || 2) : 1,
        capacity: input.capacity,
        eligibilityNote: input.eligibilityNote?.trim() || '',
        ...(input.eligibilityNoteTa?.trim()
          ? { eligibilityNoteTa: input.eligibilityNoteTa.trim() }
          : {}),
        registrationOpen: input.registrationOpen ?? true,
        status: 'not_started',
        criteriaConfigVersion: 1,
        criteria: [
          { id: 'c1', label: 'Skill & Execution', labelTa: 'திறமை & செயல்பாடு', maxMarks: 25, weight: 1 },
          { id: 'c2', label: 'Rules & Discipline', labelTa: 'விதிமுறை & ஒழுக்கம்', maxMarks: 25, weight: 1 },
          { id: 'c3', label: 'Presentation & Spirit', labelTa: 'வெளிப்பாடு & உற்சாகம்', maxMarks: 25, weight: 1 },
          { id: 'c4', label: 'Overall Performance', labelTa: 'ஒட்டுமொத்த செயல்பாடு', maxMarks: 25, weight: 1 },
        ],
        tieBreakRule: 'pending_confirmation',
        updatedAtIso: nowIso,
      };

      atomicEventsRef.current = [
        newEvent,
        ...atomicEventsRef.current.filter((e) => e.id !== newEvent.id),
      ].sort((a, b) => a.eventNumber - b.eventNumber);

      setState((prev) => ({
        ...prev,
        events: [...prev.events, newEvent].sort((a, b) => a.eventNumber - b.eventNumber),
      }));

      if (isFirebaseConfigured && db) {
        try {
          void setDoc(doc(db, 'events', newEvent.id), cleanForFirestore(newEvent)).catch(() =>
            showToast('Saved locally. Cloud sync failed - check connection.', 'warning')
          );
        } catch {
          showToast('Saved locally. Cloud sync failed - check connection.', 'warning');
        }
      }

      appendAudit(
        'event_create',
        newEvent.id,
        `Added #${nextNum} ${cleanName} (${newEvent.genderCategory})`
      );
      showToast(`Added Event #${nextNum}: ${cleanName}`, 'success');
      return newEvent;
    },
    [activeRole, appendAudit, showToast]
  );

  const updateEvent = useCallback(
    (updated: EventRecord) => {
      if (activeRole !== 'admin') return;
      const savedEvent: EventRecord = {
        ...updated,
        genderCategory: updated.genderCategory || 'open',
        updatedAtIso: new Date().toISOString(),
      };
      atomicEventsRef.current = [
        savedEvent,
        ...atomicEventsRef.current.filter((e) => e.id !== savedEvent.id),
      ].sort((a, b) => a.eventNumber - b.eventNumber);

      setState((prev) => ({
        ...prev,
        events: prev.events
          .map((e) => (e.id === savedEvent.id ? savedEvent : e))
          .sort((a, b) => a.eventNumber - b.eventNumber),
      }));

      if (isFirebaseConfigured && db) {
        try {
          void setDoc(doc(db, 'events', savedEvent.id), cleanForFirestore(savedEvent)).catch(() =>
            showToast('Saved locally. Cloud sync failed - check connection.', 'warning')
          );
        } catch {
          showToast('Saved locally. Cloud sync failed - check connection.', 'warning');
        }
      }
      appendAudit('event_update', savedEvent.id, `Updated #${savedEvent.eventNumber} ${savedEvent.name}`);
      showToast(`Saved Event #${savedEvent.eventNumber}`, 'success');
    },
    [activeRole, appendAudit, showToast]
  );

  const syncEventsToCloud = useCallback(
    async (overrideList?: EventRecord[]) => {
      if (activeRole !== 'admin') return;
      const source = (overrideList || stateRef.current.events).map((e) => ({
        ...e,
        genderCategory: e.genderCategory || 'open',
        updatedAtIso: new Date().toISOString(),
      }));
      const sorted = [...source].sort((a, b) => a.eventNumber - b.eventNumber);
      atomicEventsRef.current = sorted;
      setState((prev) => ({ ...prev, events: sorted }));

      if (!isFirebaseConfigured || !db) {
        showToast('Saved locally. Configure Firebase to sync events to cloud.', 'warning');
        return;
      }

      try {
        const batch = writeBatch(db);
        for (const ev of sorted) {
          batch.set(doc(db, 'events', ev.id), cleanForFirestore(ev));
        }
        await batch.commit();
        appendAudit('events_seed', 'events', `Synced ${sorted.length} separate event docs`);
        showToast(`Synced all ${sorted.length} events separately to Firestore events/`, 'success');
      } catch (err) {
        showToast(
          err instanceof Error ? `Cloud sync failed: ${err.message}` : 'Cloud sync failed.',
          'warning'
        );
      }
    },
    [activeRole, appendAudit, showToast]
  );

  const loadOfficialPosterEvents = useCallback(async () => {
    if (activeRole !== 'admin') return;
    const merged = applyOfficial23Events(stateRef.current.events);
    await syncEventsToCloud(merged);
  }, [activeRole, syncEventsToCloud]);

  const createRegistration = useCallback(
    (input: {
      eventId: string;
      participantName: string;
      participantEmail: string;
      phone: string;
      gender?: 'male' | 'female';
      teamName?: string;
      teamMembers?: { name: string; phone?: string }[];
    }): ParticipantRegistration | null => {
      const current = stateRef.current;
      if (
        current.systemControls.fullPlatformPause ||
        current.systemControls.stoppedFunctions.registrations
      ) {
        showToast('Registrations are currently paused by the Admin.', 'warning');
        return null;
      }
      const event = current.events.find((e) => e.id === input.eventId);
      if (!event || !event.registrationOpen) {
        showToast('Registration is closed for this event.', 'warning');
        return null;
      }

      const requiredGender = event.genderCategory || 'open';
      if (requiredGender === 'boys' && input.gender !== 'male') {
        showToast(
          input.gender === 'female'
            ? `Blocked: Event #${event.eventNumber} is for Boys / Men only.`
            : 'Please select your gender (Male / Boy) to register for this event.',
          'warning'
        );
        return null;
      }
      if (requiredGender === 'girls' && input.gender !== 'female') {
        showToast(
          input.gender === 'male'
            ? `Blocked: Event #${event.eventNumber} is for Girls / Women only.`
            : 'Please select your gender (Female / Girl) to register for this event.',
          'warning'
        );
        return null;
      }

      const cleanEmail = input.participantEmail.trim().toLowerCase();
      const activeEventRegs = current.registrations.filter(
        (r) => r.eventId === input.eventId && r.status !== 'rejected'
      );

      if (event.capacity !== null && activeEventRegs.length >= event.capacity) {
        showToast(
          `Event #${event.eventNumber} has reached its maximum capacity (${event.capacity}).`,
          'warning'
        );
        return null;
      }

      const dup = activeEventRegs.find((r) => r.participantEmail.toLowerCase() === cleanEmail);
      if (dup) {
        showToast(`Already registered! Your Attendance ID is ${dup.referenceId}.`, 'warning');
        return null;
      }

      const reg: ParticipantRegistration = {
        id: `reg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        referenceId: generateRegistrationRef(event.eventNumber),
        eventId: event.id,
        eventNumber: event.eventNumber,
        eventName: event.name,
        ...(event.nameTa ? { eventNameTa: event.nameTa } : {}),
        participantUid: session?.uid || `user_${cleanEmail}`,
        participantName: input.participantName.trim(),
        participantEmail: cleanEmail,
        phone: input.phone.trim(),
        ...(input.gender ? { gender: input.gender } : {}),
        participationType: event.participationType,
        teamName: event.participationType === 'team' ? input.teamName?.trim() : undefined,
        teamMembers: event.participationType === 'team' ? input.teamMembers : undefined,
        status: 'approved',
        attendanceStatus: 'unmarked',
        createdAtIso: new Date().toISOString(),
      };

      atomicRegsRef.current = [reg, ...atomicRegsRef.current.filter((r) => r.id !== reg.id)];
      setState((prev) => ({
        ...prev,
        registrations: [reg, ...prev.registrations.filter((r) => r.id !== reg.id)],
      }));

      if (isFirebaseConfigured && db) {
        try {
          void setDoc(doc(db, 'registrations', reg.id), cleanForFirestore(reg)).catch(() =>
            showToast('Saved locally; cloud sync will retry when online.', 'warning')
          );
        } catch {
          showToast('Saved locally; cloud sync will retry when online.', 'warning');
        }
      }

      appendAudit(
        'registration_create',
        reg.referenceId,
        `Event #${event.eventNumber} ${event.name}`
      );
      showToast(`Registered instantly! Attendance ID: ${reg.referenceId}`, 'success');
      return reg;
    },
    [appendAudit, session, showToast]
  );

  const reviewRegistration = useCallback(
    (regId: string, decision: 'approved' | 'rejected', note?: string) => {
      if (activeRole !== 'admin') return;
      const existing = stateRef.current.registrations.find((r) => r.id === regId);
      if (!existing) return;
      const updated: ParticipantRegistration = {
        ...existing,
        status: decision,
        reviewedBy: session?.email || PRIMARY_ADMIN_EMAIL,
        reviewedAtIso: new Date().toISOString(),
        reviewNote: note,
      };
      atomicRegsRef.current = [updated, ...atomicRegsRef.current.filter((r) => r.id !== regId)];
      setState((prev) => ({
        ...prev,
        registrations: prev.registrations.map((r) => (r.id === regId ? updated : r)),
      }));
      if (isFirebaseConfigured && db) {
        try {
          void setDoc(doc(db, 'registrations', regId), cleanForFirestore(updated), {
            merge: true,
          }).catch(() => undefined);
        } catch {
          // ignore
        }
      }
      appendAudit(
        decision === 'approved' ? 'registration_approve' : 'registration_reject',
        regId,
        note || `Marked ${decision}`
      );
      showToast(`Registration ${decision}.`, decision === 'approved' ? 'success' : 'info');
    },
    [activeRole, appendAudit, session, showToast]
  );

  const markParticipantAttendance = useCallback(
    (regId: string, status: AttendanceStatus) => {
      if (activeRole !== 'judge' && activeRole !== 'admin') return;
      const existing = stateRef.current.registrations.find((r) => r.id === regId);
      if (!existing) return;

      if (activeRole === 'judge' && session?.judgeSlotId) {
        const judge = stateRef.current.judges.find((j) => j.id === session.judgeSlotId);
        if (!judge || !judge.assignedEventIds.includes(existing.eventId)) {
          showToast('You are not assigned to this event.', 'warning');
          return;
        }
      }

      const updated: ParticipantRegistration = {
        ...existing,
        attendanceStatus: status,
        attendanceMarkedBy: session?.name || session?.email || activeRole,
        attendanceMarkedAtIso: new Date().toISOString(),
      };

      atomicRegsRef.current = [updated, ...atomicRegsRef.current.filter((r) => r.id !== regId)];
      setState((prev) => ({
        ...prev,
        registrations: prev.registrations.map((r) => (r.id === regId ? updated : r)),
      }));

      if (isFirebaseConfigured && db) {
        try {
          void setDoc(doc(db, 'registrations', regId), cleanForFirestore(updated), {
            merge: true,
          }).catch(() => showToast('Attendance saved on device; will retry syncing.', 'warning'));
        } catch {
          showToast('Attendance saved on device; will retry syncing.', 'warning');
        }
      }

      appendAudit('participant_attendance', existing.referenceId, `Marked ${status}`);
      showToast(`${existing.teamName || existing.participantName}: ${status.toUpperCase()}`, 'success');
    },
    [activeRole, appendAudit, session, showToast]
  );

  const updateJudgeProfile = useCallback(
    (judge: JudgeProfile) => {
      if (activeRole !== 'admin') return;
      const current = stateRef.current.judges;
      const exists = current.some((j) => j.id === judge.id);
      const cleanJudge: JudgeProfile = {
        ...judge,
        userId: getJudgeUserId(judge),
        sessionVersion: judge.sessionVersion ?? 1,
        updatedAtIso: new Date().toISOString(),
      };
      const nextJudges = exists
        ? current.map((j) => (j.id === judge.id ? cleanJudge : j))
        : [...current, cleanJudge];

      setState((prev) => ({ ...prev, judges: nextJudges }));
      if (isFirebaseConfigured && db) {
        try {
          void setDoc(
            doc(db, 'platform_config', 'judges'),
            cleanForFirestore({ list: nextJudges }),
            { merge: true }
          ).catch(() => showToast('Saved locally; Firestore sync failed.', 'warning'));
        } catch {
          showToast('Saved locally; Firestore sync failed.', 'warning');
        }
      }
      appendAudit(
        exists ? 'judge_assign' : 'judge_create',
        cleanJudge.userId || cleanJudge.id,
        `Updated ${cleanJudge.name}`
      );
      showToast(`Saved ${cleanJudge.name} (${cleanJudge.userId})`, 'success');
    },
    [activeRole, appendAudit, showToast]
  );

  const revokeJudgeSessions = useCallback(
    (judgeId: JudgeSlotId) => {
      if (activeRole !== 'admin') return;
      const nextJudges = stateRef.current.judges.map((j) =>
        j.id === judgeId
          ? {
              ...j,
              sessionVersion: (j.sessionVersion ?? 1) + 1,
              updatedAtIso: new Date().toISOString(),
            }
          : j
      );
      setState((prev) => ({ ...prev, judges: nextJudges }));
      if (isFirebaseConfigured && db) {
        try {
          void setDoc(
            doc(db, 'platform_config', 'judges'),
            cleanForFirestore({ list: nextJudges }),
            { merge: true }
          ).catch(() => undefined);
        } catch {
          // ignore
        }
      }
      appendAudit('judge_session_revoke', judgeId, 'Forced sign-out on all old devices');
      showToast('All active sessions for this judge will sign out on reconnect.', 'info');
    },
    [activeRole, appendAudit, showToast]
  );

  const markJudgeAttendance = useCallback(
    (judgeId: JudgeSlotId, eventId: string, status: AttendanceStatus) => {
      if (activeRole !== 'admin' && !(activeRole === 'judge' && session?.judgeSlotId === judgeId)) {
        return;
      }
      const nextJudges = stateRef.current.judges.map((j) =>
        j.id === judgeId
          ? {
              ...j,
              attendanceByEvent: { ...j.attendanceByEvent, [eventId]: status },
              updatedAtIso: new Date().toISOString(),
            }
          : j
      );
      setState((prev) => ({ ...prev, judges: nextJudges }));
      if (isFirebaseConfigured && db) {
        try {
          void setDoc(
            doc(db, 'platform_config', 'judges'),
            cleanForFirestore({ list: nextJudges }),
            { merge: true }
          ).catch(() => undefined);
        } catch {
          // ignore
        }
      }
      appendAudit('judge_attendance', `${judgeId}:${eventId}`, `Marked ${status}`);
      showToast(`Attendance marked: ${status}`, 'success');
    },
    [activeRole, appendAudit, session, showToast]
  );

  const pushEvaluationToServer = useCallback(
    async (evaluation: JudgeEvaluation): Promise<JudgeEvaluation> => {
      if (!effectiveOnline || !isFirebaseConfigured || !db) {
        return { ...evaluation, syncStatus: evaluation.submitted ? 'sync-pending' : 'local-only' };
      }
      try {
        const syncedAtIso = new Date().toISOString();
        const synced: JudgeEvaluation = {
          ...evaluation,
          syncStatus: 'server-confirmed',
          syncError: undefined,
          serverSyncedAtIso: syncedAtIso,
        };
        await setDoc(doc(db, 'evaluations', evaluation.id), cleanForFirestore(synced));
        return synced;
      } catch (err) {
        return {
          ...evaluation,
          syncStatus: evaluation.submitted ? 'sync-failed' : 'local-only',
          syncError: err instanceof Error ? err.message : 'Sync failed; retained safely on device.',
        };
      }
    },
    [effectiveOnline]
  );

  const saveJudgeEvaluation = useCallback(
    async (input: {
      eventId: string;
      registrationId: string;
      scores: Record<string, number>;
      remarks: string;
      submit: boolean;
    }) => {
      if (activeRole !== 'judge' || !session?.judgeSlotId) return;
      const current = stateRef.current;
      const judge = current.judges.find((j) => j.id === session.judgeSlotId);
      const event = current.events.find((e) => e.id === input.eventId);
      if (!judge || !event || !judge.assignedEventIds.includes(event.id)) {
        showToast('You are not assigned to evaluate this event.', 'warning');
        return;
      }

      const evalId = `${event.id}_${input.registrationId}_${judge.id}`;
      const existing = evaluationsRef.current.find((e) => e.id === evalId);
      if (existing?.locked) {
        showToast('This score is locked. Ask Admin to reopen if an edit is needed.', 'warning');
        return;
      }

      const reg = current.registrations.find((r) => r.id === input.registrationId);
      const { totalScore, maxPossibleScore } = computeWeightedTotal(event.criteria, input.scores);
      const nowIso = new Date().toISOString();

      let nextEval: JudgeEvaluation = {
        id: evalId,
        idempotencyKey: existing?.idempotencyKey || generateIdempotencyKey(),
        eventId: event.id,
        eventNumber: event.eventNumber,
        eventName: event.name,
        ...(event.nameTa ? { eventNameTa: event.nameTa } : {}),
        registrationId: input.registrationId,
        ...(reg?.referenceId ? { referenceId: reg.referenceId } : {}),
        judgeId: judge.id,
        judgeEmail: judge.email,
        judgeName: judge.name,
        configVersion: event.criteriaConfigVersion,
        scores: input.scores,
        totalScore,
        maxPossibleScore,
        remarks: input.remarks.trim(),
        submitted: input.submit,
        locked: input.submit,
        syncStatus: input.submit ? 'sync-pending' : 'local-only',
        localSavedAtIso: nowIso,
      };

      await saveEvaluationToIndexedDB(nextEval);

      const blockedByEmergency =
        current.systemControls.fullPlatformPause || current.systemControls.stoppedFunctions.judging;

      if (!blockedByEmergency && effectiveOnline && isFirebaseConfigured && db) {
        nextEval = await pushEvaluationToServer(nextEval);
        await saveEvaluationToIndexedDB(nextEval);
        if (input.submit) {
          appendAudit('evaluation_submit', evalId, `Total: ${totalScore}/${maxPossibleScore}`);
          showToast('Final score submitted & synced to cloud.', 'success');
        } else {
          showToast('Draft saved & backed up to cloud (safe to switch phones).', 'success');
        }
      } else if (input.submit) {
        appendAudit('evaluation_local_save', evalId, 'Saved offline; queued for auto-sync');
        showToast('Offline: Score saved on device. Will auto-sync when online.', 'warning');
      } else {
        showToast('Draft saved locally on device.', 'info');
      }

      setEvaluations((prev) => {
        const idx = prev.findIndex((e) => e.id === evalId);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = nextEval;
          return copy;
        }
        return [nextEval, ...prev];
      });
    },
    [activeRole, appendAudit, effectiveOnline, pushEvaluationToServer, session, showToast]
  );

  const syncPendingEvaluations = useCallback(async () => {
    if (syncInFlightRef.current) return;
    if (!effectiveOnline) {
      showToast('Offline right now. All scores are safely stored on this device.', 'warning');
      return;
    }
    const current = stateRef.current;
    if (current.systemControls.fullPlatformPause || current.systemControls.stoppedFunctions.judging) {
      showToast('Judging sync is paused by Admin Emergency Controls.', 'warning');
      return;
    }
    const pending = evaluationsRef.current.filter(
      (e) =>
        e.syncStatus === 'sync-pending' ||
        e.syncStatus === 'sync-failed' ||
        (e.syncStatus === 'local-only' && !e.serverSyncedAtIso)
    );
    if (pending.length === 0) return;

    syncInFlightRef.current = true;
    setIsSyncing(true);
    try {
      const syncedList = await Promise.all(
        pending.map(async (item) => {
          const synced = await pushEvaluationToServer(item);
          await saveEvaluationToIndexedDB(synced);
          return synced;
        })
      );
      const updatedMap = new Map(syncedList.map((s) => [s.id, s]));
      setEvaluations((prev) => prev.map((e) => updatedMap.get(e.id) || e));

      const confirmedCount = syncedList.filter((s) => s.syncStatus === 'server-confirmed').length;
      if (confirmedCount > 0) {
        retryDelayRef.current = 5000;
        showToast(`Synced ${confirmedCount} evaluation(s) to cloud.`, 'success');
      } else {
        retryDelayRef.current = Math.min(retryDelayRef.current * 2, 30000);
      }
    } finally {
      syncInFlightRef.current = false;
      setIsSyncing(false);
    }
  }, [effectiveOnline, pushEvaluationToServer, showToast]);

  useEffect(() => {
    if (!effectiveOnline || !isFirebaseConfigured || !db) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const tick = async () => {
      if (cancelled) return;
      const hasPending = evaluationsRef.current.some(
        (e) =>
          e.syncStatus === 'sync-pending' ||
          e.syncStatus === 'sync-failed' ||
          (e.syncStatus === 'local-only' && !e.serverSyncedAtIso)
      );
      if (hasPending) {
        await syncPendingEvaluations();
      }
      if (!cancelled) {
        timer = setTimeout(() => void tick(), retryDelayRef.current);
      }
    };

    timer = setTimeout(() => void tick(), 2500);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [effectiveOnline, syncPendingEvaluations]);

  const exportJudgeLocalBackup = useCallback(() => {
    if (!session?.judgeSlotId) return;
    const judge = stateRef.current.judges.find((j) => j.id === session.judgeSlotId);
    const mine = evaluationsRef.current.filter((e) => e.judgeId === session.judgeSlotId);
    const payload = {
      type: 'xmas26_judge_backup',
      exportedAtIso: new Date().toISOString(),
      judgeId: session.judgeSlotId,
      userId: judge ? getJudgeUserId(judge) : session.judgeSlotId,
      evaluations: mine,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xmas26_${payload.userId}_backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${mine.length} evaluation(s). Share this file to your next phone.`, 'success');
  }, [session, showToast]);

  const importJudgeLocalBackup = useCallback(
    async (file: File) => {
      if (!session?.judgeSlotId) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as { evaluations?: JudgeEvaluation[]; judgeId?: string };
        if (!Array.isArray(parsed.evaluations)) {
          showToast('Invalid backup file.', 'warning');
          return;
        }
        const incoming = parsed.evaluations.filter((e) => e.judgeId === session.judgeSlotId);
        if (incoming.length === 0) {
          showToast('No evaluations matching your Judge account found in this file.', 'warning');
          return;
        }
        let imported = 0;
        const map = new Map(evaluationsRef.current.map((e) => [e.id, e]));
        for (const item of incoming) {
          const existing = map.get(item.id);
          const winner = existing ? pickEvaluationWinner(existing, item) : item;
          if (winner === item) {
            const marked: JudgeEvaluation = {
              ...item,
              syncStatus: item.submitted ? 'sync-pending' : 'local-only',
            };
            map.set(item.id, marked);
            await saveEvaluationToIndexedDB(marked);
            imported += 1;
          }
        }
        setEvaluations(Array.from(map.values()));
        showToast(`Restored ${imported} score(s) from backup file.`, 'success');
        if (effectiveOnline) void syncPendingEvaluations();
      } catch {
        showToast('Could not read the backup JSON file.', 'warning');
      }
    },
    [effectiveOnline, session, showToast, syncPendingEvaluations]
  );

  const reopenEvaluation = useCallback(
    async (evaluationId: string, reason: string) => {
      if (activeRole !== 'admin') return;
      const target = evaluationsRef.current.find((e) => e.id === evaluationId);
      if (!target) return;
      const reopened: JudgeEvaluation = {
        ...target,
        locked: false,
        submitted: false,
        syncStatus:
          effectiveOnline && isFirebaseConfigured && db ? 'server-confirmed' : 'local-only',
        localSavedAtIso: new Date().toISOString(),
      };
      await saveEvaluationToIndexedDB(reopened);
      if (isFirebaseConfigured && db) {
        try {
          void setDoc(doc(db, 'evaluations', evaluationId), cleanForFirestore(reopened), {
            merge: true,
          }).catch(() => undefined);
        } catch {
          // ignore
        }
      }
      setEvaluations((prev) => prev.map((e) => (e.id === evaluationId ? reopened : e)));
      appendAudit('evaluation_reopen', evaluationId, reason);
      showToast('Evaluation reopened for judge correction.', 'info');
    },
    [activeRole, appendAudit, effectiveOnline, showToast]
  );

  const approveEventResult = useCallback(
    (eventId: string) => {
      if (activeRole !== 'admin') return;
      const current = stateRef.current;
      const event = current.events.find((e) => e.id === eventId);
      if (!event) return;
      const rankings = computeEventRankings(event, current.registrations, evaluationsRef.current);
      const record: EventResultRecord = {
        eventId,
        rankings,
        approvedBy: session?.email || PRIMARY_ADMIN_EMAIL,
        approvedAtIso: new Date().toISOString(),
        isApproved: true,
        isPublished: current.results[eventId]?.isPublished ?? false,
        publishedAtIso: current.results[eventId]?.publishedAtIso,
      };
      const nextResults = { ...current.results, [eventId]: record };
      setState((prev) => ({ ...prev, results: nextResults }));
      if (isFirebaseConfigured && db) {
        try {
          void setDoc(
            doc(db, 'platform_config', 'results'),
            cleanForFirestore({ map: nextResults }),
            { merge: true }
          ).catch(() => undefined);
        } catch {
          // ignore
        }
      }
      appendAudit('result_approve', eventId, `Approved rankings (${rankings.length} entries)`);
      showToast(`Results approved for ${event.name}.`, 'success');
    },
    [activeRole, appendAudit, session, showToast]
  );

  const togglePublishEventResult = useCallback(
    (eventId: string, publish: boolean) => {
      if (activeRole !== 'admin') return;
      const current = stateRef.current;
      if (
        publish &&
        (current.systemControls.fullPlatformPause ||
          current.systemControls.stoppedFunctions.results_publication)
      ) {
        showToast('Result publication is currently paused by Emergency Controls.', 'warning');
        return;
      }
      const existing = current.results[eventId];
      if (!existing?.isApproved) {
        showToast('Approve the results before publishing.', 'warning');
        return;
      }
      const nextResults = {
        ...current.results,
        [eventId]: {
          ...existing,
          isPublished: publish,
          publishedAtIso: publish ? new Date().toISOString() : undefined,
        },
      };
      setState((prev) => ({ ...prev, results: nextResults }));
      if (isFirebaseConfigured && db) {
        try {
          void setDoc(
            doc(db, 'platform_config', 'results'),
            cleanForFirestore({ map: nextResults }),
            { merge: true }
          ).catch(() => undefined);
        } catch {
          // ignore
        }
      }
      appendAudit('result_publish', eventId, publish ? 'Published live' : 'Unpublished');
      showToast(
        publish ? 'Results are LIVE on Public & Projector views.' : 'Results unpublished.',
        'success'
      );
    },
    [activeRole, appendAudit, showToast]
  );

  const addAnnouncement = useCallback(
    (title: string, message: string) => {
      if (activeRole !== 'admin') return;
      const item: Announcement = {
        id: `ann_${Date.now()}`,
        title: title.trim(),
        message: message.trim(),
        createdBy: session?.email || PRIMARY_ADMIN_EMAIL,
        createdAtIso: new Date().toISOString(),
        isPublic: true,
      };
      const nextAnnouncements = [item, ...stateRef.current.announcements];
      setState((prev) => ({ ...prev, announcements: nextAnnouncements }));
      if (isFirebaseConfigured && db) {
        try {
          void setDoc(
            doc(db, 'platform_config', 'announcements'),
            cleanForFirestore({ list: nextAnnouncements }),
            { merge: true }
          ).catch(() => undefined);
        } catch {
          // ignore
        }
      }
      appendAudit('announcement_create', item.id, title);
      showToast('Public announcement posted.', 'success');
    },
    [activeRole, appendAudit, session, showToast]
  );

  const toggleFunctionStop = useCallback(
    (fn: EmergencyFunctionKey, stop: boolean, reason: string) => {
      if (activeRole !== 'admin') return;
      const nextControls: SystemControls = {
        ...stateRef.current.systemControls,
        stoppedFunctions: { ...stateRef.current.systemControls.stoppedFunctions, [fn]: stop },
        functionStopReasons: {
          ...stateRef.current.systemControls.functionStopReasons,
          [fn]: stop ? reason : undefined,
        },
        updatedAtIso: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, systemControls: nextControls }));
      if (isFirebaseConfigured && db) {
        try {
          void setDoc(
            doc(db, 'platform_config', 'system_controls'),
            cleanForFirestore(nextControls)
          ).catch(() => undefined);
        } catch {
          // ignore
        }
      }
      appendAudit('emergency_function_stop', fn, `${stop ? 'STOPPED' : 'RESUMED'}: ${reason}`);
      showToast(`Function "${fn}" ${stop ? 'EMERGENCY STOPPED' : 'resumed'}.`, 'warning');
    },
    [activeRole, appendAudit, showToast]
  );

  const togglePlatformPause = useCallback(
    (pause: boolean, reason: string) => {
      if (activeRole !== 'admin') return;
      const nextControls: SystemControls = {
        ...stateRef.current.systemControls,
        fullPlatformPause: pause,
        pauseReason: pause ? reason : undefined,
        pausedBy: pause ? session?.email || PRIMARY_ADMIN_EMAIL : undefined,
        pausedAtIso: pause ? new Date().toISOString() : undefined,
        updatedAtIso: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, systemControls: nextControls }));
      if (isFirebaseConfigured && db) {
        try {
          void setDoc(
            doc(db, 'platform_config', 'system_controls'),
            cleanForFirestore(nextControls)
          ).catch(() => undefined);
        } catch {
          // ignore
        }
      }
      appendAudit('emergency_platform_pause', 'global', `${pause ? 'PAUSED' : 'RESUMED'}: ${reason}`);
      showToast(pause ? 'FULL-PLATFORM PAUSE ACTIVE across all devices.' : 'Platform resumed.', 'warning');
    },
    [activeRole, appendAudit, session, showToast]
  );

  const exportFullBackupJson = useCallback(() => {
    const payload = {
      exportedAtIso: new Date().toISOString(),
      platform: 'Christmas 2026 Event Management & Judging Platform',
      ...stateRef.current,
      evaluations: evaluationsRef.current,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `christmas2026_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    appendAudit('backup_export', 'full_json_backup', 'Downloaded full platform snapshot');
    showToast('Full JSON backup downloaded.', 'success');
  }, [appendAudit, showToast]);

  return (
    <PlatformContext.Provider
      value={{
        session,
        activeRole,
        adminTab,
        setAdminTab,
        projectorMode,
        setProjectorMode,
        language,
        setLanguage,
        isOnline,
        simulateOffline,
        setSimulateOffline,
        effectiveOnline,
        isSyncing,
        pendingSyncCount,
        events: state.events,
        registrations: state.registrations,
        judges: state.judges,
        evaluations,
        results: state.results,
        announcements: state.announcements,
        auditLogs: state.auditLogs,
        systemControls: state.systemControls,
        toast,
        showToast,
        dismissToast,
        loginWithRole,
        loginJudgeWithCredentials,
        loginWithGoogle,
        logout,
        addEvent,
        updateEvent,
        syncEventsToCloud,
        loadOfficialPosterEvents,
        createRegistration,
        reviewRegistration,
        markParticipantAttendance,
        updateJudgeProfile,
        revokeJudgeSessions,
        markJudgeAttendance,
        saveJudgeEvaluation,
        syncPendingEvaluations,
        reopenEvaluation,
        exportJudgeLocalBackup,
        importJudgeLocalBackup,
        approveEventResult,
        togglePublishEventResult,
        addAnnouncement,
        toggleFunctionStop,
        togglePlatformPause,
        exportFullBackupJson,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}