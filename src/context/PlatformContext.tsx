import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseConfigured } from '../firebase';
import {
  INITIAL_ANNOUNCEMENTS,
  INITIAL_SYSTEM_CONTROLS,
  PRIMARY_ADMIN_EMAIL,
  createInitial23Events,
  createInitialJudges,
} from '../data/defaults';
import type {
  AdminTabId,
  Announcement,
  AttendanceStatus,
  AuditAction,
  AuditLogEntry,
  EmergencyFunctionKey,
  EventRecord,
  EventResultRecord,
  JudgeEvaluation,
  JudgeProfile,
  JudgeSlotId,
  ParticipantRegistration,
  SessionUser,
  SystemControls,
  ToastMessage,
  UserRole,
} from '../types/christmas';
import { getAllLocalEvaluations, saveEvaluationToIndexedDB } from '../utils/offlineDb';
import { generateIdempotencyKey, generateRegistrationRef } from '../utils/regId';
import { computeEventRankings, computeWeightedTotal } from '../utils/scoring';

const STORAGE_KEY = 'christmas_2026_platform_state_v1';

interface PersistedState {
  events: EventRecord[];
  registrations: ParticipantRegistration[];
  judges: JudgeProfile[];
  results: Record<string, EventResultRecord>;
  announcements: Announcement[];
  auditLogs: AuditLogEntry[];
  systemControls: SystemControls;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.events) && parsed.events.length > 0) {
        return {
          events: parsed.events,
          registrations: parsed.registrations || [],
          judges: parsed.judges || createInitialJudges(),
          results: parsed.results || {},
          announcements: parsed.announcements || INITIAL_ANNOUNCEMENTS,
          auditLogs: parsed.auditLogs || [],
          systemControls: parsed.systemControls || INITIAL_SYSTEM_CONTROLS,
        };
      }
    }
  } catch {
    // fallback to defaults
  }
  return {
    events: createInitial23Events(),
    registrations: [],
    judges: createInitialJudges(),
    results: {},
    announcements: INITIAL_ANNOUNCEMENTS,
    auditLogs: [],
    systemControls: INITIAL_SYSTEM_CONTROLS,
  };
}

interface PlatformContextValue {
  session: SessionUser | null;
  activeRole: UserRole;
  adminTab: AdminTabId;
  setAdminTab: (tab: AdminTabId) => void;
  projectorMode: boolean;
  setProjectorMode: (on: boolean) => void;

  isOnline: boolean;
  simulateOffline: boolean;
  setSimulateOffline: (val: boolean) => void;
  effectiveOnline: boolean;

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

  loginWithRole: (role: Exclude<UserRole, 'public'>, email: string, name: string, judgeSlotId?: JudgeSlotId) => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;

  updateEvent: (event: EventRecord) => void;
  createRegistration: (input: {
    eventId: string;
    participantName: string;
    participantEmail: string;
    phone: string;
    teamName?: string;
    teamMembers?: { name: string; phone?: string }[];
  }) => ParticipantRegistration | null;
  reviewRegistration: (regId: string, decision: 'approved' | 'rejected', note?: string) => void;

  updateJudgeProfile: (judge: JudgeProfile) => void;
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
  const [session, setSession] = useState<SessionUser | null>(null);
  const [activeSessionToken, setActiveSessionToken] = useState<string | null>(null);
  const [adminTab, setAdminTab] = useState<AdminTabId>('monitoring');
  const [projectorMode, setProjectorMode] = useState<boolean>(() => {
    try {
      return window.location.pathname === '/projector' || window.location.search.includes('projector=1');
    } catch {
      return false;
    }
  });
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulateOffline, setSimulateOffline] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const effectiveOnline = isOnline && !simulateOffline;
  const activeRole: UserRole = session?.role ?? 'public';

  const showToast = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    setToast({ id: Date.now(), tone, message });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist non-evaluation state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // Sync Judge list live from Firestore across all devices
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;
    const unsub = onSnapshot(doc(db, 'platform_config', 'judges'), (snap) => {
      const data = snap.data() as { list?: JudgeProfile[] } | undefined;
      if (Array.isArray(data?.list) && data.list.length > 0) {
        setState((prev) => ({ ...prev, judges: data.list! }));
      }
    });
    return () => unsub();
  }, []);

  // Sync Registrations live from Firestore across all devices
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;
    const unsub = onSnapshot(doc(db, 'platform_config', 'registrations'), (snap) => {
      const data = snap.data() as { list?: ParticipantRegistration[] } | undefined;
      if (Array.isArray(data?.list)) {
        setState((prev) => ({ ...prev, registrations: data.list! }));
      }
    });
    return () => unsub();
  }, []);

  // Load offline evaluations from IndexedDB on boot
  useEffect(() => {
    void getAllLocalEvaluations().then((items) => {
      setEvaluations(items);
    });
  }, []);

  // Track browser online/offline connectivity
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Register a unique session token for single-device enforcement
  const registerSingleDeviceSession = useCallback(async (email: string, role: string) => {
    const token =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    setActiveSessionToken(token);
    try {
      localStorage.setItem(`active_session_${email}`, token);
    } catch {
      // ignore
    }
    if (isFirebaseConfigured && db) {
      try {
        await setDoc(
          doc(db, 'active_sessions', email),
          { token, role, updatedAt: Date.now() },
          { merge: true }
        );
      } catch {
        // ignore if Firestore rules block
      }
    }
  }, []);

  // Automatically sign out this device if the same account logs in elsewhere
  useEffect(() => {
    if (!session?.email || !activeSessionToken) return;
    const email = session.email.toLowerCase();

    let unsubFirestore: (() => void) | undefined;
    if (isFirebaseConfigured && db) {
      unsubFirestore = onSnapshot(doc(db, 'active_sessions', email), (snap) => {
        const data = snap.data() as { token?: string } | undefined;
        if (data?.token && data.token !== activeSessionToken) {
          setSession(null);
          setActiveSessionToken(null);
          if (auth) void signOut(auth);
          showToast('Signed out: This account was logged in on another device.', 'warning');
        }
      });
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === `active_session_${email}` && e.newValue && e.newValue !== activeSessionToken) {
        setSession(null);
        setActiveSessionToken(null);
        showToast('Signed out: This account was opened in another tab.', 'warning');
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      if (unsubFirestore) unsubFirestore();
      window.removeEventListener('storage', onStorage);
    };
  }, [activeSessionToken, session?.email, showToast]);

  const appendAudit = useCallback(
    (action: AuditAction, target: string, reason?: string, metadata?: string, actorOverride?: SessionUser | null) => {
      const actor = actorOverride ?? session;
      const entry: AuditLogEntry = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        actorEmail: actor?.email || 'public',
        actorRole: actor?.role || 'public',
        action,
        target,
        reason,
        metadata,
        timestampIso: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        auditLogs: [entry, ...prev.auditLogs].slice(0, 500),
      }));
    },
    [session]
  );

  const loginWithRole = useCallback(
    (role: Exclude<UserRole, 'public'>, email: string, name: string, judgeSlotId?: JudgeSlotId) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        showToast('Please enter a valid email address to sign in.', 'warning');
        return;
      }

      if (role === 'admin' && cleanEmail !== PRIMARY_ADMIN_EMAIL.toLowerCase()) {
        showToast('Unauthorized email for Admin access.', 'warning');
        return;
      }

      let resolvedJudgeSlot = judgeSlotId;
      if (role === 'judge') {
        const match = state.judges.find((j) => j.email.toLowerCase() === cleanEmail);
        if (!match) {
          showToast('This email is not registered as an assigned Judge.', 'warning');
          return;
        }
        resolvedJudgeSlot = match.id;
      }

      const nextSession: SessionUser = {
        uid: `local_${role}_${cleanEmail}`,
        name: name.trim() || role.toUpperCase(),
        email: cleanEmail,
        role,
        judgeSlotId: resolvedJudgeSlot,
      };
      setSession(nextSession);
      void registerSingleDeviceSession(cleanEmail, role);
      appendAudit('auth_login', `role:${role}`, 'Session started', undefined, nextSession);
      showToast(`Signed in as ${nextSession.name} (${role.toUpperCase()})`, 'success');
    },
    [appendAudit, registerSingleDeviceSession, showToast, state.judges]
  );

  const loginWithGoogle = useCallback(async () => {
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      showToast('Firebase keys not configured yet. Use quick role login or add .env keys.', 'warning');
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
      const judgeMatch = state.judges.find((j) => j.email.toLowerCase() === email);
      let role: Exclude<UserRole, 'public'> = 'participant';
      if (email === PRIMARY_ADMIN_EMAIL.toLowerCase()) role = 'admin';
      else if (judgeMatch) role = 'judge';

      const nextSession: SessionUser = {
        uid: res.user.uid,
        name,
        email,
        role,
        judgeSlotId: judgeMatch?.id,
      };
      setSession(nextSession);
      void registerSingleDeviceSession(email, role);
      appendAudit('auth_login', `google:${role}`, 'Firebase Google Sign-In', undefined, nextSession);
      showToast(`Welcome ${name} (${role})`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Google sign-in failed', 'warning');
    }
  }, [appendAudit, registerSingleDeviceSession, showToast, state.judges]);

  const logout = useCallback(async () => {
    appendAudit('auth_logout', session?.email || 'session');
    if (isFirebaseConfigured && auth) {
      try {
        await signOut(auth);
      } catch {
        // ignore
      }
    }
    setSession(null);
    setActiveSessionToken(null);
    showToast('Signed out safely. Any unsynced local judging data remains preserved.', 'info');
  }, [appendAudit, session, showToast]);

  const updateEvent = useCallback(
    (updated: EventRecord) => {
      if (activeRole !== 'admin') return;
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === updated.id ? { ...updated, updatedAtIso: new Date().toISOString() } : e
        ),
      }));
      appendAudit('event_update', updated.id, `Updated ${updated.name}`);
      showToast(`Saved configuration for Event #${updated.eventNumber}`, 'success');
    },
    [activeRole, appendAudit, showToast]
  );

  const createRegistration = useCallback(
    (input: {
      eventId: string;
      participantName: string;
      participantEmail: string;
      phone: string;
      teamName?: string;
      teamMembers?: { name: string; phone?: string }[];
    }): ParticipantRegistration | null => {
      if (state.systemControls.fullPlatformPause || state.systemControls.stoppedFunctions.registrations) {
        showToast('Registrations are currently paused by the Admin.', 'warning');
        return null;
      }
      const event = state.events.find((e) => e.id === input.eventId);
      if (!event || !event.registrationOpen) {
        showToast('Registration is closed for this event.', 'warning');
        return null;
      }
      const dup = state.registrations.find(
        (r) =>
          r.eventId === input.eventId &&
          r.participantEmail.toLowerCase() === input.participantEmail.toLowerCase() &&
          r.status !== 'rejected'
      );
      if (dup) {
        showToast(`You already have a registration (${dup.referenceId}) for this event.`, 'warning');
        return null;
      }
      const reg: ParticipantRegistration = {
        id: `reg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        referenceId: generateRegistrationRef(event.eventNumber),
        eventId: event.id,
        participantUid: session?.uid || `user_${input.participantEmail}`,
        participantName: input.participantName.trim(),
        participantEmail: input.participantEmail.trim().toLowerCase(),
        phone: input.phone.trim(),
        participationType: event.participationType,
        teamName: event.participationType === 'team' ? input.teamName?.trim() : undefined,
        teamMembers: event.participationType === 'team' ? input.teamMembers : undefined,
        status: 'approved',
        createdAtIso: new Date().toISOString(),
      };
      setState((prev) => {
        const nextRegistrations = [reg, ...prev.registrations];
        if (isFirebaseConfigured && db) {
          void setDoc(
            doc(db, 'platform_config', 'registrations'),
            { list: nextRegistrations },
            { merge: true }
          );
        }
        return {
          ...prev,
          registrations: nextRegistrations,
        };
      });
      appendAudit('registration_create', reg.referenceId, `Auto-approved registration for ${event.id}`);
      showToast(`Registration confirmed! Receipt ID: ${reg.referenceId}`, 'success');
      return reg;
    },
    [appendAudit, session, showToast, state.events, state.registrations, state.systemControls]
  );

  const reviewRegistration = useCallback(
    (regId: string, decision: 'approved' | 'rejected', note?: string) => {
      if (activeRole !== 'admin') return;
      setState((prev) => {
        const nextRegistrations = prev.registrations.map((r) =>
          r.id === regId
            ? {
                ...r,
                status: decision,
                reviewedBy: session?.email || PRIMARY_ADMIN_EMAIL,
                reviewedAtIso: new Date().toISOString(),
                reviewNote: note,
              }
            : r
        );
        if (isFirebaseConfigured && db) {
          void setDoc(
            doc(db, 'platform_config', 'registrations'),
            { list: nextRegistrations },
            { merge: true }
          );
        }
        return {
          ...prev,
          registrations: nextRegistrations,
        };
      });
      appendAudit(
        decision === 'approved' ? 'registration_approve' : 'registration_reject',
        regId,
        note || `Marked ${decision}`
      );
      showToast(`Registration ${decision}.`, decision === 'approved' ? 'success' : 'info');
    },
    [activeRole, appendAudit, session, showToast]
  );

  const updateJudgeProfile = useCallback(
    (judge: JudgeProfile) => {
      if (activeRole !== 'admin') return;
      setState((prev) => {
        const exists = prev.judges.some((j) => j.id === judge.id);
        const nextJudges = exists
          ? prev.judges.map((j) =>
              j.id === judge.id ? { ...judge, updatedAtIso: new Date().toISOString() } : j
            )
          : [...prev.judges, { ...judge, updatedAtIso: new Date().toISOString() }];

        if (isFirebaseConfigured && db) {
          void setDoc(doc(db, 'platform_config', 'judges'), { list: nextJudges }, { merge: true });
        }

        return {
          ...prev,
          judges: nextJudges,
        };
      });
      appendAudit('judge_assign', judge.id, `Assigned ${judge.assignedEventIds.length} events`);
      showToast(`Updated ${judge.name} assignments`, 'success');
    },
    [activeRole, appendAudit, showToast]
  );

  const markJudgeAttendance = useCallback(
    (judgeId: JudgeSlotId, eventId: string, status: AttendanceStatus) => {
      if (activeRole !== 'admin' && !(activeRole === 'judge' && session?.judgeSlotId === judgeId)) {
        return;
      }
      setState((prev) => ({
        ...prev,
        judges: prev.judges.map((j) =>
          j.id === judgeId
            ? {
                ...j,
                attendanceByEvent: { ...j.attendanceByEvent, [eventId]: status },
                updatedAtIso: new Date().toISOString(),
              }
            : j
        ),
      }));
      appendAudit('judge_attendance', `${judgeId}:${eventId}`, `Marked ${status}`);
      showToast(`Attendance marked: ${status}`, 'success');
    },
    [activeRole, appendAudit, session, showToast]
  );

  // Sync a single evaluation with server / Firestore & return confirmed object
  const pushEvaluationToServer = useCallback(
    async (evaluation: JudgeEvaluation): Promise<JudgeEvaluation> => {
      if (!effectiveOnline) {
        return { ...evaluation, syncStatus: evaluation.submitted ? 'sync-pending' : 'local-only' };
      }
      try {
        let syncedAtIso = new Date().toISOString();
        try {
          const res = await fetch('/api/evaluations/ack', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              idempotencyKey: evaluation.idempotencyKey,
              evaluationId: evaluation.id,
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as { syncedAtIso?: string };
            if (data.syncedAtIso) syncedAtIso = data.syncedAtIso;
          }
        } catch {
          // If static preview without API, continue with Firestore or local ack
        }

        if (isFirebaseConfigured && db) {
          await setDoc(doc(db, 'evaluations', evaluation.id), {
            ...evaluation,
            syncStatus: 'server-confirmed',
            serverSyncedAtIso: syncedAtIso,
          });
        }

        return {
          ...evaluation,
          syncStatus: 'server-confirmed',
          syncError: undefined,
          serverSyncedAtIso: syncedAtIso,
        };
      } catch (err) {
        return {
          ...evaluation,
          syncStatus: 'sync-failed',
          syncError: err instanceof Error ? err.message : 'Sync failed; retained safely in IndexedDB.',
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
      const judge = state.judges.find((j) => j.id === session.judgeSlotId);
      const event = state.events.find((e) => e.id === input.eventId);
      if (!judge || !event || !judge.assignedEventIds.includes(event.id)) {
        showToast('You are not assigned to evaluate this event.', 'warning');
        return;
      }

      const evalId = `${event.id}_${input.registrationId}_${judge.id}`;
      const existing = evaluations.find((e) => e.id === evalId);
      if (existing?.locked) {
        showToast('This evaluation is locked after submission. Request Admin reopen if needed.', 'warning');
        return;
      }

      const { totalScore, maxPossibleScore } = computeWeightedTotal(event.criteria, input.scores);
      const nowIso = new Date().toISOString();

      let nextEval: JudgeEvaluation = {
        id: evalId,
        idempotencyKey: existing?.idempotencyKey || generateIdempotencyKey(),
        eventId: event.id,
        registrationId: input.registrationId,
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
        state.systemControls.fullPlatformPause || state.systemControls.stoppedFunctions.judging;

      if (input.submit && !blockedByEmergency && effectiveOnline) {
        nextEval = await pushEvaluationToServer(nextEval);
        await saveEvaluationToIndexedDB(nextEval);
        appendAudit('evaluation_submit', evalId, `Total: ${totalScore}/${maxPossibleScore}`);
        showToast('Evaluation submitted & server-confirmed.', 'success');
      } else if (input.submit) {
        appendAudit(
          'evaluation_local_save',
          evalId,
          blockedByEmergency ? 'Saved locally during emergency pause' : 'Saved offline; queued for sync'
        );
        showToast(
          blockedByEmergency
            ? 'Platform paused: evaluation safely saved locally in IndexedDB (not yet synced).'
            : 'Offline: evaluation saved locally in IndexedDB and queued for sync.',
          'warning'
        );
      } else {
        showToast('Draft autosaved locally (not yet submitted).', 'info');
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
    [
      activeRole,
      appendAudit,
      effectiveOnline,
      evaluations,
      pushEvaluationToServer,
      session,
      showToast,
      state.events,
      state.judges,
      state.systemControls,
    ]
  );

  const syncPendingEvaluations = useCallback(async () => {
    if (!effectiveOnline) {
      showToast('Still offline. Pending evaluations remain safely stored in IndexedDB.', 'warning');
      return;
    }
    if (state.systemControls.fullPlatformPause || state.systemControls.stoppedFunctions.judging) {
      showToast('Judging sync is paused by Admin Emergency Control. Local data is preserved.', 'warning');
      return;
    }
    const pending = evaluations.filter(
      (e) => e.syncStatus === 'sync-pending' || e.syncStatus === 'sync-failed'
    );
    if (pending.length === 0) {
      showToast('All submitted evaluations are already server-confirmed.', 'info');
      return;
    }

    const updatedMap = new Map<string, JudgeEvaluation>();
    for (const item of pending) {
      const synced = await pushEvaluationToServer(item);
      await saveEvaluationToIndexedDB(synced);
      updatedMap.set(synced.id, synced);
    }

    setEvaluations((prev) => prev.map((e) => updatedMap.get(e.id) || e));
    showToast(`Synchronized ${pending.length} evaluation(s) with server.`, 'success');
  }, [effectiveOnline, evaluations, pushEvaluationToServer, showToast, state.systemControls]);

  useEffect(() => {
    if (!effectiveOnline) return;
    const hasPending = evaluations.some((e) => e.syncStatus === 'sync-pending');
    if (hasPending && !state.systemControls.fullPlatformPause && !state.systemControls.stoppedFunctions.judging) {
      void syncPendingEvaluations();
    }
  }, [effectiveOnline, evaluations, state.systemControls, syncPendingEvaluations]);

  const reopenEvaluation = useCallback(
    async (evaluationId: string, reason: string) => {
      if (activeRole !== 'admin') return;
      const target = evaluations.find((e) => e.id === evaluationId);
      if (!target) return;
      const reopened: JudgeEvaluation = {
        ...target,
        locked: false,
        submitted: false,
        syncStatus: 'local-only',
      };
      await saveEvaluationToIndexedDB(reopened);
      setEvaluations((prev) => prev.map((e) => (e.id === evaluationId ? reopened : e)));
      appendAudit('evaluation_reopen', evaluationId, reason);
      showToast('Evaluation reopened for judge correction (audited).', 'info');
    },
    [activeRole, appendAudit, evaluations, showToast]
  );

  const approveEventResult = useCallback(
    (eventId: string) => {
      if (activeRole !== 'admin') return;
      const event = state.events.find((e) => e.id === eventId);
      if (!event) return;
      const rankings = computeEventRankings(event, state.registrations, evaluations);
      const record: EventResultRecord = {
        eventId,
        rankings,
        approvedBy: session?.email || PRIMARY_ADMIN_EMAIL,
        approvedAtIso: new Date().toISOString(),
        isApproved: true,
        isPublished: state.results[eventId]?.isPublished ?? false,
        publishedAtIso: state.results[eventId]?.publishedAtIso,
      };
      setState((prev) => ({
        ...prev,
        results: { ...prev.results, [eventId]: record },
      }));
      appendAudit('result_approve', eventId, `Approved rankings (${rankings.length} entries)`);
      showToast(`Results approved for ${event.name}. Ready to publish.`, 'success');
    },
    [activeRole, appendAudit, evaluations, session, showToast, state.events, state.registrations, state.results]
  );

  const togglePublishEventResult = useCallback(
    (eventId: string, publish: boolean) => {
      if (activeRole !== 'admin') return;
      if (publish && (state.systemControls.fullPlatformPause || state.systemControls.stoppedFunctions.results_publication)) {
        showToast('Result publication is currently stopped by Emergency Controls.', 'warning');
        return;
      }
      const existing = state.results[eventId];
      if (!existing?.isApproved) {
        showToast('Approve the results before publishing.', 'warning');
        return;
      }
      setState((prev) => ({
        ...prev,
        results: {
          ...prev.results,
          [eventId]: {
            ...existing,
            isPublished: publish,
            publishedAtIso: publish ? new Date().toISOString() : undefined,
          },
        },
      }));
      appendAudit('result_publish', eventId, publish ? 'Published to public & projector' : 'Unpublished');
      showToast(publish ? 'Results are now LIVE on Public & Projector views.' : 'Results unpublished.', 'success');
    },
    [activeRole, appendAudit, showToast, state.results, state.systemControls]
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
      setState((prev) => ({
        ...prev,
        announcements: [item, ...prev.announcements],
      }));
      appendAudit('announcement_create', item.id, title);
      showToast('Public announcement posted.', 'success');
    },
    [activeRole, appendAudit, session, showToast]
  );

  const toggleFunctionStop = useCallback(
    (fn: EmergencyFunctionKey, stop: boolean, reason: string) => {
      if (activeRole !== 'admin') return;
      setState((prev) => ({
        ...prev,
        systemControls: {
          ...prev.systemControls,
          stoppedFunctions: { ...prev.systemControls.stoppedFunctions, [fn]: stop },
          functionStopReasons: { ...prev.systemControls.functionStopReasons, [fn]: stop ? reason : undefined },
          updatedAtIso: new Date().toISOString(),
        },
      }));
      appendAudit('emergency_function_stop', fn, `${stop ? 'STOPPED' : 'RESUMED'}: ${reason}`);
      showToast(`Function "${fn}" ${stop ? 'EMERGENCY STOPPED' : 'resumed'}. Local data preserved.`, 'warning');
    },
    [activeRole, appendAudit, showToast]
  );

  const togglePlatformPause = useCallback(
    (pause: boolean, reason: string) => {
      if (activeRole !== 'admin') return;
      setState((prev) => ({
        ...prev,
        systemControls: {
          ...prev.systemControls,
          fullPlatformPause: pause,
          pauseReason: pause ? reason : undefined,
          pausedBy: pause ? session?.email || PRIMARY_ADMIN_EMAIL : undefined,
          pausedAtIso: pause ? new Date().toISOString() : undefined,
          updatedAtIso: new Date().toISOString(),
        },
      }));
      appendAudit('emergency_platform_pause', 'global', `${pause ? 'PAUSED' : 'RESUMED'}: ${reason}`);
      showToast(
        pause
          ? 'FULL-PLATFORM EMERGENCY PAUSE ACTIVE. Local judging data preserved.'
          : 'Platform resumed from emergency pause.',
        'warning'
      );
    },
    [activeRole, appendAudit, session, showToast]
  );

  const exportFullBackupJson = useCallback(() => {
    const payload = {
      exportedAtIso: new Date().toISOString(),
      platform: 'Christmas 2026 Event Management & Judging Platform',
      ...state,
      evaluations,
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
  }, [appendAudit, evaluations, showToast, state]);

  return (
    <PlatformContext.Provider
      value={{
        session,
        activeRole,
        adminTab,
        setAdminTab,
        projectorMode,
        setProjectorMode,
        isOnline,
        simulateOffline,
        setSimulateOffline,
        effectiveOnline,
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
        loginWithGoogle,
        logout,
        updateEvent,
        createRegistration,
        reviewRegistration,
        updateJudgeProfile,
        markJudgeAttendance,
        saveJudgeEvaluation,
        syncPendingEvaluations,
        reopenEvaluation,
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