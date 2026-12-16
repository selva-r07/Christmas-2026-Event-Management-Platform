import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_TEST_MODE_ALLOW_ANY_GOOGLE,
  DEFAULT_FACULTY_DESIGNATION,
  DEFAULT_PORTAL_CONFIG,
  MAX_FACULTY_SLOTS,
  PRIMARY_ADMIN_EMAIL,
  PRODUCTION_ADMIN_EMAILS,
  SAMPLE_STUDENT_ROSTER,
} from '../data/defaults';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import {
  AuditActionType,
  AuditLogEntry,
  AuthRole,
  Batch,
  BatchStatus,
  CarryForwardFieldRef,
  FacultyEvaluation,
  FacultyProfile,
  FacultySlotId,
  FormFieldDef,
  LinkToken,
  MarkingCriterionDef,
  PortalPublicConfig,
  Review,
  ReviewLifecycleStatus,
  ReviewSubmission,
  Student,
  ViewId,
} from '../types/portal';
import {
  computeEvaluationTotal,
  computeMarkingSchemeTotal,
  createRandomToken,
  sanitizeFirestoreId,
} from '../utils/scoring';
import { ImportedStudentDraft } from '../utils/studentImport';
import { isValidRegNo, normalizeRegNo, REG_NO_ERROR } from '../utils/regNo';

export interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'warning' | 'info';
}

interface PortalContextValue {
  firebaseUser: User | null;
  authLoading: boolean;
  authReady: boolean;
  authRole: AuthRole;
  isAdminAccount: boolean;
  /** Root admin email hardcoded in firestore.rules; only this account can edit the allowlist. */
  rootAdminEmail: string;
  isRootAdminAccount: boolean;
  /** Companion admin emails stored in adminSettings/allowlist (Firestore-backed). */
  companionAdminEmails: string[];
  adminEmailsLoading: boolean;
  saveCompanionAdminEmails: (emails: string[]) => Promise<void>;
  matchedFaculty: FacultyProfile | null;
  activeWorkspaceRole: 'admin' | 'faculty' | null;
  setWorkspaceRoleOverride: (role: 'admin' | 'faculty' | null) => void;
  loginError: string | null;
  clearLoginError: () => void;
  signInWithGoogle: (intent: 'admin' | 'faculty') => Promise<void>;
  signOutAccount: () => Promise<void>;

  publicConfig: PortalPublicConfig;
  batches: Batch[];
  batchesLoading: boolean;
  activeBatchId: string | null;
  activeBatch: Batch | null;
  selectBatch: (batchId: string | null) => void;

  facultyList: FacultyProfile[];
  students: Student[];
  reviews: Review[];
  submissions: ReviewSubmission[];
  evaluations: FacultyEvaluation[];
  linkTokens: LinkToken[];
  auditLogs: AuditLogEntry[];
  batchDataLoading: boolean;

  activeView: ViewId;
  navigate: (view: ViewId) => void;
  selectedReviewId: string | null;
  setSelectedReviewId: (reviewId: string | null) => void;
  selectedStudentId: string | null;
  setSelectedStudentId: (studentId: string | null) => void;

  toast: ToastState | null;
  showToast: (message: string, tone?: 'success' | 'warning' | 'info') => void;
  dismissToast: () => void;

  // Batch Actions
  createBatch: (payload: {
    name: string;
    program: string;
    startYear: number;
    endYear: number;
    description: string;
  }) => Promise<string>;
  updateBatch: (
    batchId: string,
    payload: {
      name: string;
      program: string;
      startYear: number;
      endYear: number;
      status: BatchStatus;
      description: string;
    }
  ) => Promise<void>;
  deleteBatch: (batchId: string) => Promise<void>;
  toggleBatchEvaluationOpen: (batchId: string, isOpen: boolean) => Promise<void>;
  toggleBatchAdminSession: (batchId: string, isActive: boolean) => Promise<void>;

  // Link Toggles (ON/OFF)
  toggleBatchRegistrationLink: (
    batchId: string,
    isOpen: boolean,
    regenerateToken?: boolean
  ) => Promise<void>;
  toggleReviewSubmissionLink: (
    batchId: string,
    reviewId: string,
    isOpen: boolean,
    regenerateToken?: boolean
  ) => Promise<void>;

  // Student CRUD & Roster Import
  createStudent: (
    batchId: string,
    payload: {
      regNo: string;
      name: string;
      email: string;
      mobile: string;
      projectTitle: string;
      projectDomain: string;
      guideName: string;
      /** Manual admin entry defaults to Registered; QR self-registration is optional. */
      registrationStatus?: 'Pending' | 'Registered';
    }
  ) => Promise<void>;
  updateStudent: (
    batchId: string,
    studentId: string,
    payload: {
      regNo: string;
      name: string;
      email: string;
      mobile: string;
      projectTitle: string;
      projectDomain: string;
      guideName: string;
      registrationStatus: 'Pending' | 'Registered';
      active: boolean;
    }
  ) => Promise<void>;
  deleteStudent: (batchId: string, studentId: string) => Promise<void>;
  importStudentsBatch: (batchId: string, drafts: ImportedStudentDraft[]) => Promise<number>;
  seedSampleStudents: (batchId: string) => Promise<number>;

  // Review, Dynamic Form Builder & Marking Scheme
  createReview: (
    batchId: string,
    payload: {
      title: string;
      description: string;
      scheduledDate: string;
      minIntervalDays: number;
      formFields: FormFieldDef[];
      carryForwardFields: CarryForwardFieldRef[];
      markingScheme: MarkingCriterionDef[];
    }
  ) => Promise<string>;
  updateReview: (
    batchId: string,
    reviewId: string,
    payload: {
      title: string;
      description: string;
      scheduledDate: string;
      minIntervalDays: number;
      status: ReviewLifecycleStatus;
      formFields: FormFieldDef[];
      carryForwardFields: CarryForwardFieldRef[];
      markingScheme: MarkingCriterionDef[];
    }
  ) => Promise<void>;
  deleteReview: (batchId: string, reviewId: string) => Promise<void>;

  // Per-Batch Staff Management (up to 7 per batch)
  saveFacultyProfile: (
    batchId: string,
    slotId: FacultySlotId,
    payload: {
      name: string;
      designation: string;
      email: string;
      department: string;
      phone: string;
      active: boolean;
    }
  ) => Promise<void>;
  deleteFacultyProfile: (batchId: string, slotId: FacultySlotId) => Promise<void>;

  // Evaluation Grading
  saveEvaluationDraft: (params: {
    batchId: string;
    reviewId: string;
    studentId: string;
    criterionScores: Record<string, number>;
    remarks: string;
  }) => Promise<void>;
  submitEvaluation: (params: {
    batchId: string;
    reviewId: string;
    studentId: string;
    criterionScores: Record<string, number>;
    remarks: string;
  }) => Promise<void>;
  reopenEvaluation: (batchId: string, evalId: string, reason: string) => Promise<void>;

  // Portal Config
  updatePortalConfig: (payload: {
    portalTitle: string;
    departmentName: string;
    institutionName: string;
    description: string;
    academicTermLabel: string;
  }) => Promise<void>;
  logExportAudit: (batchId: string, details: string) => Promise<void>;
}

const PortalContext = createContext<PortalContextValue | null>(null);

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdminAccount, setIsAdminAccount] = useState(false);
  const [isRootAdminAccount, setIsRootAdminAccount] = useState(false);
  const [companionAdminEmails, setCompanionAdminEmails] = useState<string[]>([]);
  const [adminEmailsLoading, setAdminEmailsLoading] = useState(true);
  const [staffCandidateBatches, setStaffCandidateBatches] = useState<Batch[]>([]);
  const [roleChecked, setRoleChecked] = useState(false);
  const [workspaceRoleOverride, setWorkspaceRoleOverride] = useState<'admin' | 'faculty' | null>(
    null
  );
  const [loginError, setLoginError] = useState<string | null>(null);

  const pendingIntentRef = useRef<'admin' | 'faculty' | null>(null);

  const [publicConfig, setPublicConfig] = useState<PortalPublicConfig>(DEFAULT_PORTAL_CONFIG);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchesLoading, setBatchesLoading] = useState(false);
  const [activeBatchId, setActiveBatchId] = useState<string | null>(null);

  const [facultyList, setFacultyList] = useState<FacultyProfile[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [submissions, setSubmissions] = useState<ReviewSubmission[]>([]);
  const [evaluations, setEvaluations] = useState<FacultyEvaluation[]>([]);
  const [linkTokens, setLinkTokens] = useState<LinkToken[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [batchDataLoading, setBatchDataLoading] = useState(false);

  const [activeView, setActiveView] = useState<ViewId>('universal-board');
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, tone: 'success' | 'warning' | 'info' = 'info') => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), message, tone });
      toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const clearLoginError = useCallback(() => setLoginError(null), []);

  const writeAuditLog = useCallback(
    async (action: AuditActionType, batchId: string, reason: string, details: string) => {
      const actorEmail = auth.currentUser?.email?.trim().toLowerCase() || '';
      if (!actorEmail) return;
      const id = `log_${Date.now()}_${createRandomToken(6)}`;
      try {
        await setDoc(doc(db, 'auditLogs', id), {
          id,
          batchId: batchId || '',
          action,
          actorEmail,
          reason: reason.slice(0, 600) || action,
          details: details.slice(0, 1000),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Audit log write skipped:', err);
      }
    },
    []
  );

  // Public institutional config listener
  useEffect(() => {
    const ref = doc(db, 'portalConfig', 'public');
    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          setPublicConfig(snap.data() as PortalPublicConfig);
        }
      },
      (error) => {
        console.warn('Public config read issue:', error);
      }
    );
    return unsubscribe;
  }, []);

  // Auth listener & role resolution (Admin test mode + Batch-Admin-gated Staff access)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setIsAdminAccount(false);
        setIsRootAdminAccount(false);
        setCompanionAdminEmails([]);
        setAdminEmailsLoading(false);
        setStaffCandidateBatches([]);
        setWorkspaceRoleOverride(null);
        setRoleChecked(true);
        setActiveBatchId(null);
        setBatches([]);
        setFacultyList([]);
        setStudents([]);
        setReviews([]);
        setSubmissions([]);
        setEvaluations([]);
        setLinkTokens([]);
        setAuditLogs([]);
        return;
      }

      setRoleChecked(false);
      const email = (user.email ?? '').trim().toLowerCase();
      const intent = pendingIntentRef.current;
      pendingIntentRef.current = null;

      try {
        const isRootAdmin = PRODUCTION_ADMIN_EMAILS.some(
          (e) => e.trim().toLowerCase() === email
        );

        // Read the Firestore-backed companion admin allowlist. This doc is
        // readable by any signed-in verified user (it only contains emails) and
        // writable only by the root admin (see firestore.rules).
        let companions: string[] = [];
        try {
          const allowSnap = await getDoc(doc(db, 'adminSettings', 'allowlist'));
          const raw = allowSnap.exists()
            ? (allowSnap.data() as { emails?: unknown }).emails
            : undefined;
          if (Array.isArray(raw)) {
            companions = raw
              .filter((v): v is string => typeof v === 'string')
              .map((v) => v.trim().toLowerCase())
              .filter(Boolean);
          }
        } catch (err) {
          console.warn('Unable to read admin allowlist:', err);
        }
        setCompanionAdminEmails(companions);
        setIsRootAdminAccount(isRootAdmin);
        setAdminEmailsLoading(false);

        const isCompanionAdmin = companions.includes(email);
        // Admin access is allowlist-only (root + companions) and is derived from
        // the signed-in identity, not from which sign-in button was pressed.
        // The /admins document is an audit record, NOT an authorization source.
        const adminFlag =
          isRootAdmin ||
          isCompanionAdmin ||
          (intent === 'admin' && ADMIN_TEST_MODE_ALLOW_ANY_GOOGLE);

        if (adminFlag) {
          try {
            const adminDocSnap = await getDoc(doc(db, 'admins', user.uid));
            if (!adminDocSnap.exists()) {
              await setDoc(doc(db, 'admins', user.uid), {
                uid: user.uid,
                email,
                displayName: user.displayName || 'Department Admin',
                createdAt: serverTimestamp(),
              });
            }
          } catch (err) {
            console.warn('Unable to write admin audit record:', err);
          }
        }

        if (adminFlag) {
          const configRef = doc(db, 'portalConfig', 'public');
          const configSnap = await getDoc(configRef);
          if (!configSnap.exists()) {
            await setDoc(configRef, {
              ...DEFAULT_PORTAL_CONFIG,
              updatedAt: serverTimestamp(),
            });
          }

          // Activate every batch for this admin session. Root and companion admins
          // are equivalent, so staff access follows any admin being online.
          try {
            const myBatchesSnap = await getDocs(
              query(collection(db, 'batches'), limit(100))
            );
            const inactiveBatches = myBatchesSnap.docs.filter(
              (d) => (d.data() as Batch).adminSessionActive !== true
            );
            if (inactiveBatches.length > 0) {
              const wb = writeBatch(db);
              inactiveBatches.forEach((d) =>
                wb.update(d.ref, {
                  adminSessionActive: true,
                  updatedAt: serverTimestamp(),
                })
              );
              await wb.commit();
            }
          } catch (err) {
            console.warn('Unable to activate admin batches on sign-in:', err);
          }

          setIsAdminAccount(true);
          setStaffCandidateBatches([]);
          setWorkspaceRoleOverride('admin');
          setActiveView('universal-board');
          setActiveBatchId(null);
          await writeAuditLog('sign_in', '', 'Admin signed in via Google', email);
          return;
        }

        // Otherwise resolve Staff role scoped to batches where this email is listed
        // AND the batch's owning Admin is currently signed in active (adminSessionActive === true)
        let assignedBatches: Batch[] = [];
        if (email) {
          try {
            const staffBatchesSnap = await getDocs(
              query(
                collection(db, 'batches'),
                where('staffEmails', 'array-contains', email),
                limit(25)
              )
            );
            assignedBatches = staffBatchesSnap.docs.map((d) => d.data() as Batch);
          } catch {
            assignedBatches = [];
          }
        }

        const activeAdminBatches = assignedBatches.filter(
          (b) => b.adminSessionActive === true
        );

        if (assignedBatches.length > 0 && activeAdminBatches.length === 0) {
          setIsAdminAccount(false);
          setStaffCandidateBatches([]);
          setLoginError(
            `Signed in as ${email}. Your Batch Administrator is not currently signed in. Staff sign-in is only permitted while your Batch Admin is active.`
          );
          return;
        }

        if (activeAdminBatches.length === 0 && intent === 'faculty') {
          setIsAdminAccount(false);
          setStaffCandidateBatches([]);
          setLoginError(
            `Signed in as ${email}. No batch staff profile matches this email address.`
          );
          return;
        }

        setIsAdminAccount(false);
        setStaffCandidateBatches(activeAdminBatches);
        if (activeAdminBatches.length > 0) {
          setWorkspaceRoleOverride('faculty');
          setActiveView('faculty-dashboard');
          await writeAuditLog(
            'sign_in',
            activeAdminBatches[0].id,
            'Staff signed in via Google',
            email
          );
        }
      } catch (err) {
        console.error('Role resolution error:', err);
        setIsAdminAccount(false);
        setStaffCandidateBatches([]);
      } finally {
        setRoleChecked(true);
      }
    });

    return unsubscribe;
  }, [writeAuditLog]);

  // Keep the companion admin list live for the Admin Settings page.
  useEffect(() => {
    if (!firebaseUser) return;
    const unsub = onSnapshot(
      doc(db, 'adminSettings', 'allowlist'),
      (snap) => {
        const raw = snap.exists()
          ? (snap.data() as { emails?: unknown }).emails
          : undefined;
        if (Array.isArray(raw)) {
          setCompanionAdminEmails(
            raw
              .filter((v): v is string => typeof v === 'string')
              .map((v) => v.trim().toLowerCase())
              .filter(Boolean)
          );
        } else {
          setCompanionAdminEmails([]);
        }
        setAdminEmailsLoading(false);
      },
      (error) => {
        console.warn('Admin allowlist subscription issue:', error);
        setAdminEmailsLoading(false);
      }
    );
    return unsub;
  }, [firebaseUser]);

  const saveCompanionAdminEmails: PortalContextValue['saveCompanionAdminEmails'] =
    useCallback(
      async (emails) => {
        const clean = Array.from(
          new Set(
            emails
              .map((e) => e.trim().toLowerCase())
              .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e))
          )
        ).slice(0, 20);
        try {
          await setDoc(
            doc(db, 'adminSettings', 'allowlist'),
            {
              emails: clean,
              updatedByEmail: auth.currentUser?.email?.trim().toLowerCase() || '',
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          setCompanionAdminEmails(clean);
          showToast('Companion admins updated', 'success');
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, 'adminSettings/allowlist');
        }
      },
      [showToast]
    );

  const authRole: AuthRole = useMemo(() => {
    if (!firebaseUser) return 'public';
    if (!roleChecked) return 'public';
    if (isAdminAccount) return 'admin';
    if (staffCandidateBatches.length > 0) return 'faculty';
    return 'unauthorized';
  }, [firebaseUser, roleChecked, isAdminAccount, staffCandidateBatches.length]);

  const activeWorkspaceRole: 'admin' | 'faculty' | null = useMemo(() => {
    if (authRole === 'public' || authRole === 'unauthorized') return null;
    if (workspaceRoleOverride === 'admin' && isAdminAccount) return 'admin';
    if (isAdminAccount) return 'admin';
    if (staffCandidateBatches.length > 0) return 'faculty';
    return null;
  }, [authRole, workspaceRoleOverride, isAdminAccount, staffCandidateBatches.length]);

  // Root listeners for authenticated Admin / Staff
  useEffect(() => {
    if (!authReady || !firebaseUser || !roleChecked) return;
    if (authRole !== 'admin' && authRole !== 'faculty') return;

    const email = (firebaseUser.email ?? '').trim().toLowerCase();
    setBatchesLoading(true);

    const batchesQuery = isAdminAccount
      ? query(collection(db, 'batches'), limit(100))
      : query(
          collection(db, 'batches'),
          where('staffEmails', 'array-contains', email),
          limit(25)
        );

    const unsubBatches = onSnapshot(
      batchesQuery,
      (snap) => {
        const rawList = snap.docs.map((d) => d.data() as Batch);
        const list = (
          isAdminAccount ? rawList : rawList.filter((b) => b.adminSessionActive === true)
        ).sort((a, b) => b.startYear - a.startYear || a.name.localeCompare(b.name));

        setBatches(list);
        if (!isAdminAccount) {
          setStaffCandidateBatches(list);
        }
        setBatchesLoading(false);
      },
      (err) => {
        setBatchesLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'batches');
      }
    );

    let unsubLinks = () => {};
    let unsubAudit = () => {};

    if (isAdminAccount) {
      unsubLinks = onSnapshot(
        query(collection(db, 'linkTokens'), limit(200)),
        (snap) => {
          setLinkTokens(snap.docs.map((d) => d.data() as LinkToken));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'linkTokens')
      );

      unsubAudit = onSnapshot(
        query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => {
          setAuditLogs(snap.docs.map((d) => d.data() as AuditLogEntry));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
      );
    }

    return () => {
      unsubBatches();
      unsubLinks();
      unsubAudit();
    };
  }, [authReady, firebaseUser, roleChecked, authRole, isAdminAccount]);

  // Auto-select first active batch for Staff if none selected
  useEffect(() => {
    if (activeWorkspaceRole === 'faculty' && batches.length > 0) {
      if (!activeBatchId || !batches.some((b) => b.id === activeBatchId)) {
        const firstActive = batches.find((b) => b.status === 'active') ?? batches[0];
        setActiveBatchId(firstActive.id);
      }
    }
  }, [activeWorkspaceRole, activeBatchId, batches]);

  // Active batch subcollection listeners (Batch -> Staff / Students / Reviews / Submissions / Evaluations)
  useEffect(() => {
    if (!authReady || !firebaseUser || !activeBatchId) {
      setFacultyList([]);
      setStudents([]);
      setReviews([]);
      setSubmissions([]);
      setEvaluations([]);
      return;
    }
    if (authRole !== 'admin' && authRole !== 'faculty') return;

    setBatchDataLoading(true);
    const email = (firebaseUser.email ?? '').trim().toLowerCase();

    const staffQuery = isAdminAccount
      ? query(collection(db, 'batches', activeBatchId, 'staff'), limit(7))
      : query(
          collection(db, 'batches', activeBatchId, 'staff'),
          where('email', '==', email),
          limit(1)
        );

    const unsubStaff = onSnapshot(
      staffQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as FacultyProfile)
          .sort((a, b) => a.id.localeCompare(b.id));
        setFacultyList(list);

        // Link staff UID on first login if missing
        if (!isAdminAccount && list[0] && !list[0].uid) {
          void updateDoc(doc(db, 'batches', activeBatchId, 'staff', list[0].id), {
            uid: firebaseUser.uid,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `batches/${activeBatchId}/staff`)
    );

    const unsubStudents = onSnapshot(
      query(collection(db, 'batches', activeBatchId, 'students'), limit(500)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Student)
          .sort((a, b) => a.regNo.localeCompare(b.regNo, undefined, { numeric: true }));
        setStudents(list);
        setBatchDataLoading(false);
      },
      (err) => {
        setBatchDataLoading(false);
        handleFirestoreError(err, OperationType.LIST, `batches/${activeBatchId}/students`);
      }
    );

    const unsubReviews = onSnapshot(
      query(collection(db, 'batches', activeBatchId, 'reviews'), orderBy('order', 'asc'), limit(100)),
      (snap) => {
        setReviews(snap.docs.map((d) => d.data() as Review));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `batches/${activeBatchId}/reviews`)
    );

    const unsubSubmissions = onSnapshot(
      query(collection(db, 'batches', activeBatchId, 'submissions'), limit(1000)),
      (snap) => {
        setSubmissions(snap.docs.map((d) => d.data() as ReviewSubmission));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `batches/${activeBatchId}/submissions`)
    );

    const evalQuery = isAdminAccount
      ? query(collection(db, 'batches', activeBatchId, 'evaluations'), limit(1500))
      : query(
          collection(db, 'batches', activeBatchId, 'evaluations'),
          where('facultyEmail', '==', email),
          limit(1500)
        );

    const unsubEvaluations = onSnapshot(
      evalQuery,
      (snap) => {
        setEvaluations(snap.docs.map((d) => d.data() as FacultyEvaluation));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `batches/${activeBatchId}/evaluations`)
    );

    return () => {
      unsubStaff();
      unsubStudents();
      unsubReviews();
      unsubSubmissions();
      unsubEvaluations();
    };
  }, [authReady, firebaseUser, activeBatchId, authRole, isAdminAccount]);

  // Keep selectedReviewId valid when switching batches
  useEffect(() => {
    if (reviews.length === 0) {
      setSelectedReviewId(null);
      return;
    }
    if (!selectedReviewId || !reviews.some((r) => r.id === selectedReviewId)) {
      setSelectedReviewId(reviews[0].id);
    }
  }, [reviews, selectedReviewId]);

  const activeBatch = useMemo(
    () => batches.find((b) => b.id === activeBatchId) ?? null,
    [batches, activeBatchId]
  );

  const matchedFaculty = useMemo(() => {
    if (!firebaseUser?.email) return null;
    const email = firebaseUser.email.trim().toLowerCase();
    return (
      facultyList.find(
        (f) => f.active && f.email.trim().toLowerCase() === email
      ) ?? null
    );
  }, [facultyList, firebaseUser?.email]);

  const selectBatch = useCallback((batchId: string | null) => {
    setActiveBatchId(batchId);
    setSelectedReviewId(null);
    setSelectedStudentId(null);
  }, []);

  const navigate = useCallback((view: ViewId) => {
    setActiveView(view);
  }, []);

  const signInWithGoogle = useCallback(
    async (intent: 'admin' | 'faculty') => {
      setLoginError(null);
      pendingIntentRef.current = intent;
      try {
        await signInWithPopup(auth, googleProvider);
      } catch (err) {
        pendingIntentRef.current = null;
        const msg = err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
        if (!msg.includes('popup-closed-by-user')) {
          setLoginError(msg);
        }
      }
    },
    []
  );

  const signOutAccount = useCallback(async () => {
    try {
      if (isAdminAccount && batches.length > 0) {
        const wb = writeBatch(db);
        batches.forEach((b) => {
          wb.update(doc(db, 'batches', b.id), {
            adminSessionActive: false,
            updatedAt: serverTimestamp(),
          });
        });
        await wb.commit();
      }
    } catch (err) {
      console.warn('Could not pause batch admin sessions on sign-out:', err);
    }

    await writeAuditLog(
      'sign_out',
      activeBatchId ?? '',
      'User signed out',
      firebaseUser?.email || ''
    );
    await signOut(auth);
  }, [activeBatchId, batches, firebaseUser?.email, isAdminAccount, writeAuditLog]);

  const syncPortalPublicCounts = useCallback(
    async (batchCountDelta = 0) => {
      const nextBatchCount = Math.max(
        0,
        batches.filter((b) => b.status === 'active').length + batchCountDelta
      );
      try {
        await updateDoc(doc(db, 'portalConfig', 'public'), {
          activeBatchCount: Math.min(200, nextBatchCount),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // non-blocking
      }
    },
    [batches]
  );

  // Batch CRUD
  const createBatch: PortalContextValue['createBatch'] = useCallback(
    async (payload) => {
      const user = auth.currentUser;
      const actorEmail = user?.email?.trim().toLowerCase() || '';
      if (!user || !actorEmail) {
        throw new Error('Authenticated admin session required.');
      }

      const slug = sanitizeFirestoreId(payload.name);
      const id = batches.some((b) => b.id === slug)
        ? `${slug}_${createRandomToken(4).toLowerCase()}`
        : slug;
      const token = createRandomToken(28);

      try {
        const wb = writeBatch(db);
        wb.set(doc(db, 'batches', id), {
          id,
          name: payload.name.trim(),
          program: payload.program.trim() || 'M.Sc. Data Science',
          startYear: payload.startYear,
          endYear: payload.endYear,
          status: 'active',
          description: payload.description.trim(),
          ownerAdminUid: user.uid,
          ownerAdminEmail: actorEmail,
          adminSessionActive: true,
          evaluationOpen: false,
          staffEmails: [],
          studentCount: 0,
          reviewCount: 0,
          registrationLinkOpen: false,
          registrationLinkToken: token,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        wb.set(doc(db, 'linkTokens', token), {
          token,
          batchId: id,
          batchName: payload.name.trim(),
          mode: 'registration',
          reviewId: '',
          reviewTitle: '',
          isOpen: false,
          expiresAtIso: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
          createdByEmail: actorEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await wb.commit();
        await syncPortalPublicCounts(1);
        await writeAuditLog('manage_batch', id, 'Created academic batch', payload.name.trim());
        showToast(`Batch "${payload.name.trim()}" created`, 'success');
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `batches/${id}`);
      }
    },
    [batches, showToast, syncPortalPublicCounts, writeAuditLog]
  );

  const updateBatch: PortalContextValue['updateBatch'] = useCallback(
    async (batchId, payload) => {
      const existingBatch = batches.find((b) => b.id === batchId);
      try {
        const wb = writeBatch(db);
        wb.update(doc(db, 'batches', batchId), {
          name: payload.name.trim(),
          program: payload.program.trim(),
          startYear: payload.startYear,
          endYear: payload.endYear,
          status: payload.status,
          description: payload.description.trim(),
          updatedAt: serverTimestamp(),
        });
        if (existingBatch?.registrationLinkToken) {
          wb.update(doc(db, 'linkTokens', existingBatch.registrationLinkToken), {
            batchName: payload.name.trim(),
            updatedAt: serverTimestamp(),
          });
        }
        await wb.commit();
        await syncPortalPublicCounts(0);
        await writeAuditLog('manage_batch', batchId, 'Updated batch details', payload.name.trim());
        showToast('Batch updated', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `batches/${batchId}`);
      }
    },
    [batches, showToast, syncPortalPublicCounts, writeAuditLog]
  );

  const deleteBatch: PortalContextValue['deleteBatch'] = useCallback(
    async (batchId) => {
      const target = batches.find((b) => b.id === batchId);
      try {
        const subcollections = ['staff', 'students', 'reviews', 'submissions', 'evaluations'] as const;
        for (const sub of subcollections) {
          const snap = await getDocs(query(collection(db, 'batches', batchId, sub), limit(500)));
          if (!snap.empty) {
            const wb = writeBatch(db);
            snap.docs.forEach((d) => wb.delete(d.ref));
            await wb.commit();
          }
        }
        const batchTokens = linkTokens.filter((t) => t.batchId === batchId);
        if (batchTokens.length > 0) {
          const wb = writeBatch(db);
          batchTokens.forEach((t) => wb.delete(doc(db, 'linkTokens', t.token)));
          await wb.commit();
        }
        await deleteDoc(doc(db, 'batches', batchId));
        if (activeBatchId === batchId) {
          setActiveBatchId(null);
          setActiveView('universal-board');
        }
        await syncPortalPublicCounts(target?.status === 'active' ? -1 : 0);
        await writeAuditLog('manage_batch', batchId, 'Deleted academic batch', target?.name || batchId);
        showToast('Batch removed', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `batches/${batchId}`);
      }
    },
    [activeBatchId, batches, linkTokens, showToast, syncPortalPublicCounts, writeAuditLog]
  );

  const toggleBatchEvaluationOpen: PortalContextValue['toggleBatchEvaluationOpen'] = useCallback(
    async (batchId, isOpen) => {
      const target = batches.find((b) => b.id === batchId);
      try {
        await updateDoc(doc(db, 'batches', batchId), {
          evaluationOpen: isOpen,
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog(
          'manage_batch',
          batchId,
          isOpen ? 'Turned ON staff mark evaluation' : 'Turned OFF staff mark evaluation',
          target?.name || batchId
        );
        showToast(
          isOpen ? 'Staff evaluation turned ON' : 'Staff evaluation turned OFF',
          isOpen ? 'success' : 'info'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `batches/${batchId}`);
      }
    },
    [batches, showToast, writeAuditLog]
  );

  const toggleBatchAdminSession: PortalContextValue['toggleBatchAdminSession'] = useCallback(
    async (batchId, isActive) => {
      const target = batches.find((b) => b.id === batchId);
      try {
        await updateDoc(doc(db, 'batches', batchId), {
          adminSessionActive: isActive,
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog(
          'manage_batch',
          batchId,
          isActive ? 'Activated batch staff sign-in access' : 'Paused batch staff sign-in access',
          target?.name || batchId
        );
        showToast(
          isActive ? 'Batch staff login enabled' : 'Batch staff login paused',
          isActive ? 'success' : 'info'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `batches/${batchId}`);
      }
    },
    [batches, showToast, writeAuditLog]
  );

  // Temporary Link ON/OFF Controls
  const toggleBatchRegistrationLink: PortalContextValue['toggleBatchRegistrationLink'] =
    useCallback(
      async (batchId, isOpen, regenerateToken = false) => {
        const target = batches.find((b) => b.id === batchId);
        if (!target) return;
        const actorEmail = auth.currentUser?.email?.trim().toLowerCase() || '';
        const oldToken = target.registrationLinkToken;
        const token = regenerateToken || !oldToken ? createRandomToken(28) : oldToken;

        try {
          const wb = writeBatch(db);
          wb.update(doc(db, 'batches', batchId), {
            registrationLinkOpen: isOpen,
            registrationLinkToken: token,
            updatedAt: serverTimestamp(),
          });

          if (regenerateToken && oldToken && oldToken !== token) {
            wb.delete(doc(db, 'linkTokens', oldToken));
          }

          const tokenExists = !regenerateToken && linkTokens.some((t) => t.token === token);
          if (tokenExists) {
            wb.update(doc(db, 'linkTokens', token), {
              batchName: target.name,
              isOpen,
              updatedAt: serverTimestamp(),
            });
          } else {
            wb.set(doc(db, 'linkTokens', token), {
              token,
              batchId,
              batchName: target.name,
              mode: 'registration',
              reviewId: '',
              reviewTitle: '',
              isOpen,
              expiresAtIso: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
              createdByEmail: actorEmail,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          await wb.commit();
          await writeAuditLog(
            'toggle_link',
            batchId,
            isOpen ? 'Turned ON batch registration link' : 'Turned OFF batch registration link',
            target.name
          );
          showToast(
            isOpen ? 'Registration link turned ON' : 'Registration link turned OFF',
            isOpen ? 'success' : 'info'
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `batches/${batchId}`);
        }
      },
      [batches, linkTokens, showToast, writeAuditLog]
    );

  const toggleReviewSubmissionLink: PortalContextValue['toggleReviewSubmissionLink'] =
    useCallback(
      async (batchId, reviewId, isOpen, regenerateToken = false) => {
        const batch = batches.find((b) => b.id === batchId);
        const review = reviews.find((r) => r.id === reviewId);
        if (!batch || !review) return;
        const actorEmail = auth.currentUser?.email?.trim().toLowerCase() || '';
        const oldToken = review.submissionLinkToken;
        const token = regenerateToken || !oldToken ? createRandomToken(28) : oldToken;

        try {
          const wb = writeBatch(db);
          wb.update(doc(db, 'batches', batchId, 'reviews', reviewId), {
            submissionLinkOpen: isOpen,
            submissionLinkToken: token,
            status: isOpen ? 'published' : review.status,
            updatedAt: serverTimestamp(),
          });

          if (regenerateToken && oldToken && oldToken !== token) {
            wb.delete(doc(db, 'linkTokens', oldToken));
          }

          const tokenExists = !regenerateToken && linkTokens.some((t) => t.token === token);
          if (tokenExists) {
            wb.update(doc(db, 'linkTokens', token), {
              batchName: batch.name,
              reviewTitle: review.title,
              isOpen,
              updatedAt: serverTimestamp(),
            });
          } else {
            wb.set(doc(db, 'linkTokens', token), {
              token,
              batchId,
              batchName: batch.name,
              mode: 'review',
              reviewId,
              reviewTitle: review.title,
              isOpen,
              expiresAtIso: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
              createdByEmail: actorEmail,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          await wb.commit();
          await writeAuditLog(
            'toggle_link',
            batchId,
            isOpen ? `Turned ON ${review.title} submission link` : `Turned OFF ${review.title} submission link`,
            review.title
          );
          showToast(
            isOpen ? `${review.title} submission link ON` : `${review.title} submission link OFF`,
            isOpen ? 'success' : 'info'
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `batches/${batchId}/reviews/${reviewId}`);
        }
      },
      [batches, linkTokens, reviews, showToast, writeAuditLog]
    );

  // Student CRUD
  const createStudent: PortalContextValue['createStudent'] = useCallback(
    async (batchId, payload) => {
      const regNo = normalizeRegNo(payload.regNo);
      if (!isValidRegNo(regNo)) throw new Error(REG_NO_ERROR);
      const email = payload.email.trim().toLowerCase();
      const id = sanitizeFirestoreId(regNo);
      if (students.some((s) => s.id === id || s.email.toLowerCase() === email)) {
        throw new Error('A student with this Registration Number or Email already exists in this batch.');
      }

      try {
        const wb = writeBatch(db);
        wb.set(doc(db, 'batches', batchId, 'students', id), {
          id,
          batchId,
          regNo,
          name: payload.name.trim(),
          email,
          mobile: payload.mobile.trim(),
          projectTitle: payload.projectTitle.trim(),
          projectDomain: payload.projectDomain.trim(),
          guideName: payload.guideName.trim(),
          registrationStatus: payload.registrationStatus ?? 'Pending',
          registeredAt:
            payload.registrationStatus === 'Registered' ? serverTimestamp() : null,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        wb.update(doc(db, 'batches', batchId), {
          studentCount: students.length + 1,
          updatedAt: serverTimestamp(),
        });
        await wb.commit();
        await writeAuditLog('manage_student', batchId, 'Added student profile', `${regNo} · ${payload.name.trim()}`);
        showToast(`Student ${regNo} added`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `batches/${batchId}/students/${id}`);
      }
    },
    [showToast, students, writeAuditLog]
  );

  const updateStudent: PortalContextValue['updateStudent'] = useCallback(
    async (batchId, studentId, payload) => {
      const regNo = normalizeRegNo(payload.regNo);
      if (!isValidRegNo(regNo)) {
        showToast(REG_NO_ERROR, 'warning');
        return;
      }
      try {
        await updateDoc(doc(db, 'batches', batchId, 'students', studentId), {
          regNo,
          name: payload.name.trim(),
          email: payload.email.trim().toLowerCase(),
          mobile: payload.mobile.trim(),
          projectTitle: payload.projectTitle.trim(),
          projectDomain: payload.projectDomain.trim(),
          guideName: payload.guideName.trim(),
          registrationStatus: payload.registrationStatus,
          active: payload.active,
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog(
          'manage_student',
          batchId,
          'Updated student profile',
          `${regNo} · ${payload.name.trim()}`
        );
        showToast('Student profile updated', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `batches/${batchId}/students/${studentId}`);
      }
    },
    [showToast, writeAuditLog]
  );

  const deleteStudent: PortalContextValue['deleteStudent'] = useCallback(
    async (batchId, studentId) => {
      const target = students.find((s) => s.id === studentId);
      try {
        const wb = writeBatch(db);
        wb.delete(doc(db, 'batches', batchId, 'students', studentId));
        submissions
          .filter((s) => s.studentId === studentId)
          .forEach((s) => wb.delete(doc(db, 'batches', batchId, 'submissions', s.id)));
        evaluations
          .filter((e) => e.studentId === studentId)
          .forEach((e) => wb.delete(doc(db, 'batches', batchId, 'evaluations', e.id)));
        wb.update(doc(db, 'batches', batchId), {
          studentCount: Math.max(0, students.length - 1),
          updatedAt: serverTimestamp(),
        });
        await wb.commit();
        await writeAuditLog(
          'manage_student',
          batchId,
          'Deleted student profile',
          target ? `${target.regNo} · ${target.name}` : studentId
        );
        showToast('Student removed', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `batches/${batchId}/students/${studentId}`);
      }
    },
    [evaluations, showToast, students, submissions, writeAuditLog]
  );

  const importStudentsBatch: PortalContextValue['importStudentsBatch'] = useCallback(
    async (batchId, drafts) => {
      const existingEmails = new Set(students.map((s) => s.email.toLowerCase()));
      const existingIds = new Set(students.map((s) => s.id));
      const toCreate = drafts.filter((d) => {
        if (!isValidRegNo(normalizeRegNo(d.regNo))) return false;
        const id = sanitizeFirestoreId(normalizeRegNo(d.regNo));
        return !existingEmails.has(d.email.toLowerCase()) && !existingIds.has(id);
      });
      if (toCreate.length === 0) return 0;

      try {
        const chunkSize = 200;
        for (let i = 0; i < toCreate.length; i += chunkSize) {
          const chunk = toCreate.slice(i, i + chunkSize);
          const wb = writeBatch(db);
          chunk.forEach((item) => {
            const id = sanitizeFirestoreId(item.regNo);
            wb.set(doc(db, 'batches', batchId, 'students', id), {
              id,
              batchId,
              regNo: normalizeRegNo(item.regNo),
              name: item.name.trim(),
              email: item.email.trim().toLowerCase(),
              mobile: item.mobile.trim(),
              projectTitle: item.projectTitle.trim(),
              projectDomain: item.projectDomain.trim(),
              guideName: item.guideName.trim(),
              registrationStatus: 'Pending',
              registeredAt: null,
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });
          if (i + chunkSize >= toCreate.length) {
            wb.update(doc(db, 'batches', batchId), {
              studentCount: students.length + toCreate.length,
              updatedAt: serverTimestamp(),
            });
          }
          await wb.commit();
        }
        await writeAuditLog(
          'import_students',
          batchId,
          `Imported ${toCreate.length} student records`,
          `Added ${toCreate.length} students via roster import`
        );
        showToast(`Imported ${toCreate.length} students`, 'success');
        return toCreate.length;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `batches/${batchId}/students`);
      }
    },
    [showToast, students, writeAuditLog]
  );

  const seedSampleStudents: PortalContextValue['seedSampleStudents'] = useCallback(
    async (batchId) => {
      return importStudentsBatch(
        batchId,
        SAMPLE_STUDENT_ROSTER.map((s) => ({
          ...s,
          mobile: '',
        }))
      );
    },
    [importStudentsBatch]
  );

  // Review & Dynamic Form Builder
  const createReview: PortalContextValue['createReview'] = useCallback(
    async (batchId, payload) => {
      const batch = batches.find((b) => b.id === batchId);
      const nextOrder =
        reviews.length > 0 ? Math.max(...reviews.map((r) => r.order)) + 1 : 0;
      const slug = sanitizeFirestoreId(payload.title);
      const id = reviews.some((r) => r.id === slug)
        ? `${slug}_${createRandomToken(4).toLowerCase()}`
        : slug;
      const token = createRandomToken(28);
      const actorEmail = auth.currentUser?.email?.trim().toLowerCase() || '';
      const totalMaxMarks = computeMarkingSchemeTotal(payload.markingScheme);

      try {
        const wb = writeBatch(db);
        wb.set(doc(db, 'batches', batchId, 'reviews', id), {
          id,
          batchId,
          order: nextOrder,
          title: payload.title.trim(),
          description: payload.description.trim(),
          scheduledDate: payload.scheduledDate,
          minIntervalDays: payload.minIntervalDays,
          status: 'draft',
          submissionLinkOpen: false,
          submissionLinkToken: token,
          formFields: payload.formFields,
          carryForwardFields: payload.carryForwardFields,
          markingScheme: payload.markingScheme,
          totalMaxMarks,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        wb.set(doc(db, 'linkTokens', token), {
          token,
          batchId,
          batchName: batch?.name || batchId,
          mode: 'review',
          reviewId: id,
          reviewTitle: payload.title.trim(),
          isOpen: false,
          expiresAtIso: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
          createdByEmail: actorEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        wb.update(doc(db, 'batches', batchId), {
          reviewCount: reviews.length + 1,
          updatedAt: serverTimestamp(),
        });
        await wb.commit();
        await writeAuditLog('manage_review', batchId, 'Created review', payload.title.trim());
        showToast(`${payload.title.trim()} created`, 'success');
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `batches/${batchId}/reviews/${id}`);
      }
    },
    [batches, reviews, showToast, writeAuditLog]
  );

  const updateReview: PortalContextValue['updateReview'] = useCallback(
    async (batchId, reviewId, payload) => {
      const existingRev = reviews.find((r) => r.id === reviewId);
      const totalMaxMarks = computeMarkingSchemeTotal(payload.markingScheme);

      try {
        const wb = writeBatch(db);
        wb.update(doc(db, 'batches', batchId, 'reviews', reviewId), {
          title: payload.title.trim(),
          description: payload.description.trim(),
          scheduledDate: payload.scheduledDate,
          minIntervalDays: payload.minIntervalDays,
          status: payload.status,
          formFields: payload.formFields,
          carryForwardFields: payload.carryForwardFields,
          markingScheme: payload.markingScheme,
          totalMaxMarks,
          updatedAt: serverTimestamp(),
        });
        if (existingRev?.submissionLinkToken) {
          wb.update(doc(db, 'linkTokens', existingRev.submissionLinkToken), {
            reviewTitle: payload.title.trim(),
            updatedAt: serverTimestamp(),
          });
        }
        await wb.commit();
        await writeAuditLog('manage_review', batchId, 'Updated review configuration', payload.title.trim());
        showToast('Review configuration saved', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `batches/${batchId}/reviews/${reviewId}`);
      }
    },
    [reviews, showToast, writeAuditLog]
  );

  const deleteReview: PortalContextValue['deleteReview'] = useCallback(
    async (batchId, reviewId) => {
      const target = reviews.find((r) => r.id === reviewId);
      try {
        const wb = writeBatch(db);
        wb.delete(doc(db, 'batches', batchId, 'reviews', reviewId));
        if (target?.submissionLinkToken) {
          wb.delete(doc(db, 'linkTokens', target.submissionLinkToken));
        }
        submissions
          .filter((s) => s.reviewId === reviewId)
          .forEach((s) => wb.delete(doc(db, 'batches', batchId, 'submissions', s.id)));
        evaluations
          .filter((e) => e.reviewId === reviewId)
          .forEach((e) => wb.delete(doc(db, 'batches', batchId, 'evaluations', e.id)));
        wb.update(doc(db, 'batches', batchId), {
          reviewCount: Math.max(0, reviews.length - 1),
          updatedAt: serverTimestamp(),
        });
        await wb.commit();
        await writeAuditLog('manage_review', batchId, 'Deleted review', target?.title || reviewId);
        showToast('Review deleted', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `batches/${batchId}/reviews/${reviewId}`);
      }
    },
    [evaluations, reviews, showToast, submissions, writeAuditLog]
  );

  // Per-Batch Staff Management (<= 7 slots f1..f7 inside /batches/{batchId}/staff/{slotId})
  const saveFacultyProfile: PortalContextValue['saveFacultyProfile'] = useCallback(
    async (batchId, slotId, payload) => {
      const cleanEmail = payload.email.trim().toLowerCase();
      if (
        facultyList.some(
          (f) => f.id !== slotId && f.email.trim().toLowerCase() === cleanEmail
        )
      ) {
        throw new Error('Another staff evaluator in this batch is already using this email address.');
      }

      const existingFac = facultyList.find((f) => f.id === slotId);
      const nextProfile: FacultyProfile = {
        id: slotId,
        batchId,
        name: payload.name.trim(),
        designation: payload.designation.trim() || DEFAULT_FACULTY_DESIGNATION,
        email: cleanEmail,
        department: payload.department.trim() || 'Department of Data Science',
        phone: payload.phone.trim(),
        uid: existingFac?.uid || '',
        active: payload.active,
      };

      const updatedList = existingFac
        ? facultyList.map((f) => (f.id === slotId ? nextProfile : f))
        : [...facultyList, nextProfile];
      const staffEmails = updatedList
        .filter((f) => f.active)
        .map((f) => f.email.trim().toLowerCase())
        .slice(0, MAX_FACULTY_SLOTS);

      try {
        const wb = writeBatch(db);
        if (existingFac) {
          wb.update(doc(db, 'batches', batchId, 'staff', slotId), {
            ...nextProfile,
            updatedAt: serverTimestamp(),
          });
        } else {
          wb.set(doc(db, 'batches', batchId, 'staff', slotId), {
            ...nextProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        wb.update(doc(db, 'batches', batchId), {
          staffEmails,
          updatedAt: serverTimestamp(),
        });
        await wb.commit();

        await writeAuditLog(
          'manage_faculty',
          batchId,
          existingFac ? 'Updated batch staff profile' : 'Added batch staff profile',
          `${nextProfile.name} (${nextProfile.designation}) · ${nextProfile.email}`
        );
        showToast(`${nextProfile.name} saved to batch`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `batches/${batchId}/staff/${slotId}`);
      }
    },
    [facultyList, showToast, writeAuditLog]
  );

  const deleteFacultyProfile: PortalContextValue['deleteFacultyProfile'] = useCallback(
    async (batchId, slotId) => {
      const target = facultyList.find((f) => f.id === slotId);
      const nextList = facultyList.filter((f) => f.id !== slotId);
      const staffEmails = nextList
        .filter((f) => f.active)
        .map((f) => f.email.trim().toLowerCase())
        .slice(0, MAX_FACULTY_SLOTS);

      try {
        const wb = writeBatch(db);
        wb.delete(doc(db, 'batches', batchId, 'staff', slotId));
        wb.update(doc(db, 'batches', batchId), {
          staffEmails,
          updatedAt: serverTimestamp(),
        });
        await wb.commit();
        await writeAuditLog(
          'manage_faculty',
          batchId,
          'Removed batch staff profile',
          target ? `${target.name} · ${target.email}` : slotId
        );
        showToast('Staff profile removed from batch', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `batches/${batchId}/staff/${slotId}`);
      }
    },
    [facultyList, showToast, writeAuditLog]
  );

  // Faculty Evaluation Save / Submit / Reopen
  const persistEvaluation = useCallback(
    async (
      status: 'Draft' | 'Submitted',
      params: {
        batchId: string;
        reviewId: string;
        studentId: string;
        criterionScores: Record<string, number>;
        remarks: string;
      }
    ) => {
      const batch = batches.find((b) => b.id === params.batchId);
      if (!isAdminAccount && !batch?.evaluationOpen) {
        throw new Error('Evaluation is currently turned OFF by the Batch Administrator.');
      }

      const faculty = matchedFaculty;
      if (!faculty) throw new Error('Active batch staff profile is required.');
      const review = reviews.find((r) => r.id === params.reviewId);
      if (!review) throw new Error('Target review not found.');

      const evalId = `${params.reviewId}_${params.studentId}_${faculty.id}`;
      const existingEval = evaluations.find((e) => e.id === evalId);
      const totalMarks = computeEvaluationTotal(params.criterionScores, review.markingScheme);
      const maxMarks = computeMarkingSchemeTotal(review.markingScheme);

      try {
        if (existingEval) {
          await updateDoc(doc(db, 'batches', params.batchId, 'evaluations', evalId), {
            status,
            criterionScores: params.criterionScores,
            totalMarks,
            maxMarks,
            remarks: params.remarks.trim(),
            facultyName: faculty.name,
            updatedAt: serverTimestamp(),
            submittedAt: status === 'Submitted' ? serverTimestamp() : existingEval.submittedAt,
          });
        } else {
          await setDoc(doc(db, 'batches', params.batchId, 'evaluations', evalId), {
            id: evalId,
            batchId: params.batchId,
            reviewId: params.reviewId,
            studentId: params.studentId,
            facultyId: faculty.id,
            facultyEmail: faculty.email.trim().toLowerCase(),
            facultyName: faculty.name,
            status,
            criterionScores: params.criterionScores,
            totalMarks,
            maxMarks,
            remarks: params.remarks.trim(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            submittedAt: status === 'Submitted' ? serverTimestamp() : null,
          });
        }
        await writeAuditLog(
          status === 'Submitted' ? 'submit_evaluation' : 'save_evaluation_draft',
          params.batchId,
          `${status} evaluation for ${params.studentId}`,
          `${review.title} · ${totalMarks}/${maxMarks}`
        );
        showToast(
          status === 'Submitted' ? 'Evaluation submitted' : 'Draft saved',
          'success'
        );
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `batches/${params.batchId}/evaluations/${evalId}`
        );
      }
    },
    [batches, evaluations, isAdminAccount, matchedFaculty, reviews, showToast, writeAuditLog]
  );

  const saveEvaluationDraft: PortalContextValue['saveEvaluationDraft'] = useCallback(
    (params) => persistEvaluation('Draft', params),
    [persistEvaluation]
  );

  const submitEvaluation: PortalContextValue['submitEvaluation'] = useCallback(
    (params) => persistEvaluation('Submitted', params),
    [persistEvaluation]
  );

  const reopenEvaluation: PortalContextValue['reopenEvaluation'] = useCallback(
    async (batchId, evalId, reason) => {
      try {
        await updateDoc(doc(db, 'batches', batchId, 'evaluations', evalId), {
          status: 'Draft',
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog('reopen_evaluation', batchId, reason, evalId);
        showToast('Evaluation reopened for staff revision', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `batches/${batchId}/evaluations/${evalId}`);
      }
    },
    [showToast, writeAuditLog]
  );

  const updatePortalConfig: PortalContextValue['updatePortalConfig'] = useCallback(
    async (payload) => {
      try {
        await updateDoc(doc(db, 'portalConfig', 'public'), {
          portalTitle: payload.portalTitle.trim(),
          departmentName: payload.departmentName.trim(),
          institutionName: payload.institutionName.trim(),
          description: payload.description.trim(),
          academicTermLabel: payload.academicTermLabel.trim(),
          updatedAt: serverTimestamp(),
        });
        showToast('Portal details updated', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'portalConfig/public');
      }
    },
    [showToast]
  );

  const logExportAudit = useCallback(
    async (batchId: string, details: string) => {
      await writeAuditLog('export_report', batchId, 'Exported filtered evaluation sheet', details);
    },
    [writeAuditLog]
  );

  const value: PortalContextValue = {
    firebaseUser,
    authLoading: !authReady || (Boolean(firebaseUser) && !roleChecked),
    authReady,
    authRole,
    isAdminAccount,
    rootAdminEmail: PRIMARY_ADMIN_EMAIL,
    isRootAdminAccount,
    companionAdminEmails,
    adminEmailsLoading,
    saveCompanionAdminEmails,
    matchedFaculty,
    activeWorkspaceRole,
    setWorkspaceRoleOverride,
    loginError,
    clearLoginError,
    signInWithGoogle,
    signOutAccount,
    publicConfig,
    batches,
    batchesLoading,
    activeBatchId,
    activeBatch,
    selectBatch,
    facultyList,
    students,
    reviews,
    submissions,
    evaluations,
    linkTokens,
    auditLogs,
    batchDataLoading,
    activeView,
    navigate,
    selectedReviewId,
    setSelectedReviewId,
    selectedStudentId,
    setSelectedStudentId,
    toast,
    showToast,
    dismissToast,
    createBatch,
    updateBatch,
    deleteBatch,
    toggleBatchEvaluationOpen,
    toggleBatchAdminSession,
    toggleBatchRegistrationLink,
    toggleReviewSubmissionLink,
    createStudent,
    updateStudent,
    deleteStudent,
    importStudentsBatch,
    seedSampleStudents,
    createReview,
    updateReview,
    deleteReview,
    saveFacultyProfile,
    deleteFacultyProfile,
    saveEvaluationDraft,
    submitEvaluation,
    reopenEvaluation,
    updatePortalConfig,
    logExportAudit,
  };

  return <PortalContext.Provider value={value}>{children}</PortalContext.Provider>;
}

export function usePortal(): PortalContextValue {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error('usePortal must be used inside PortalProvider');
  }
  return ctx;
}
