/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useState, useEffect } from 'react';
import {
  Activity,
  Briefcase,
  User,
  UserCircle,
  Users,
  Sliders,
  Database,
  CheckCircle,
  AlertTriangle,
  LogOut,
  ClipboardList,
  Stethoscope
} from 'lucide-react';

// --- Shared Types & Sub-Components ---
import {
  Patient,
  Doctor,
  Appointment,
  Department,
  Resource,
  AuditLog,
  Message,
  AIOptimizationPlan,
  DepartmentRegistration,
  DailyActivity,
  AppUser,
  UserRole,
  StaffMember,
  AdmissionRecord,
  ResignationRecord,
  FinancialEntry
} from './types';

import LoginScreen from './components/LoginScreen';
import { getDayOnWebsite, getTodayIsoDate, getUserInitials } from './utils/profileImage';
import { apiFetch, isStaticHost } from './utils/api';

const WelcomeOverview = lazy(() => import('./components/WelcomeOverview'));
const PatientPortal = lazy(() => import('./components/PatientPortal'));
const MedicalStaffPortal = lazy(() => import('./components/MedicalStaffPortal'));
const ResourcePlanner = lazy(() => import('./components/ResourcePlanner'));
const DatabaseAuditing = lazy(() => import('./components/DatabaseAuditing'));
const UserProfileSection = lazy(() => import('./components/UserProfileSection'));
const DirectorDashboard = lazy(() => import('./components/DirectorDashboard'));
const StaffPortal = lazy(() => import('./components/StaffPortal'));

function safeStorageGet(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or privacy restrictions
  }
}

function safeStorageRemove(key: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage privacy restrictions
  }
}

const DEPT_REGS_STORAGE_KEY = 'careflow_department_registrations';
const DAILY_ACTIVITIES_STORAGE_KEY = 'careflow_daily_activities';
const LOCAL_USERS_KEY = 'careflow_local_users';
const LOCAL_PATIENTS_KEY = 'careflow_local_patients';
const LOCAL_DOCTORS_KEY = 'careflow_local_doctors';
const LOCAL_STAFF_KEY = 'careflow_local_staff';
const ADMISSIONS_STORAGE_KEY = 'careflow_admissions';
const RESIGNATIONS_STORAGE_KEY = 'careflow_resignations';
const FINANCIALS_STORAGE_KEY = 'careflow_financial_entries';
const SESSION_ROLE_KEY = 'careflow_session_role';

const DEFAULT_STAFF_MEMBERS: StaffMember[] = [
  { id: 's-201', name: 'Priya Nair', email: 'staff@careflow.com', phone: '+1 (555) 234-8891', department: 'Emergency', designation: 'Charge Nurse & Ward Coordinator', shift: 'Morning', employeeId: 'EMP-201', joinedAt: '2026-09-12T08:00:00.000Z', status: 'Active' },
  { id: 's-202', name: 'Daniel Brooks', email: 'daniel.brooks@careflow.com', phone: '+1 (555) 391-4420', department: 'Cardiology', designation: 'Senior Lab Technician', shift: 'Afternoon', employeeId: 'EMP-202', joinedAt: '2026-10-03T08:00:00.000Z', status: 'Active' },
  { id: 's-203', name: 'Maya Patel', email: 'maya.patel@careflow.com', phone: '+1 (555) 701-1204', department: 'Pediatrics', designation: 'Patient Intake Specialist', shift: 'Morning', employeeId: 'EMP-203', joinedAt: '2026-11-08T08:00:00.000Z', status: 'Active' }
];

const DEFAULT_ADMISSIONS: AdmissionRecord[] = [
  { id: 'adm-101', patientId: 'p-101', patientName: 'Sarah Miller', department: 'Cardiology', room: 'C-204', admittedDate: '2026-12-26', status: 'Admitted', reason: 'Cardiac rhythm monitoring and medication adjustment', attendingDoctor: 'Dr. Sarah Jenkins' },
  { id: 'adm-102', patientId: 'p-102', patientName: 'Robert Chen', department: 'Neurology', room: 'N-112', admittedDate: '2026-12-28', status: 'Admitted', reason: 'Migraine observation and MRI follow-up', attendingDoctor: 'Dr. Marcus Vance' },
  { id: 'adm-103', patientId: 'p-103', patientName: 'Emily Davis', department: 'Pediatrics', room: 'P-305', admittedDate: '2026-12-19', dischargedDate: '2026-12-24', status: 'Discharged', reason: 'Respiratory recovery observation', attendingDoctor: 'Dr. Elena Rostova' }
];

const DEFAULT_RESIGNATIONS: ResignationRecord[] = [
  { id: 'res-101', personName: 'Dr. Kevin Alvarez', role: 'Doctor', department: 'Orthopedics', resignationDate: '2026-11-30', reason: 'Relocating to another city', status: 'Resigned' },
  { id: 'res-102', personName: 'Hannah Moore', role: 'Staff', department: 'Emergency', resignationDate: '2026-12-15', reason: 'Pursuing graduate nursing degree', status: 'Resigned' },
  { id: 'res-103', personName: 'Lucas Carter', role: 'Staff', department: 'Oncology', resignationDate: '2027-01-10', reason: 'Career transition — serving notice period', status: 'Notice Period' }
];

const DEFAULT_FINANCIALS: FinancialEntry[] = [
  { id: 'fin-101', date: '2026-12-20', type: 'Revenue', category: 'Patient Billing', department: 'Cardiology', description: 'Inpatient cardiac care & diagnostic billing', amount: 148500, status: 'Cleared' },
  { id: 'fin-102', date: '2026-12-22', type: 'Revenue', category: 'Insurance Claims', department: 'Emergency', description: 'Monthly emergency trauma insurance reimbursements', amount: 215000, status: 'Cleared' },
  { id: 'fin-103', date: '2026-12-25', type: 'Revenue', category: 'Outpatient Clinics', department: 'Neurology', description: 'MRI & specialist consultation receipts', amount: 92400, status: 'Pending' },
  { id: 'fin-104', date: '2026-12-27', type: 'Expense', category: 'Payroll', department: 'Hospital-Wide', description: 'December doctors & nursing staff payroll', amount: 196000, status: 'Cleared' },
  { id: 'fin-105', date: '2026-12-28', type: 'Expense', category: 'Medical Supplies', department: 'Emergency', description: 'Surgical consumables & diagnostic kits', amount: 42300, status: 'Cleared' },
  { id: 'fin-106', date: '2026-12-29', type: 'Expense', category: 'Equipment Maintenance', department: 'Cardiology', description: 'Telemetry & ECG calibration contract', amount: 18700, status: 'Pending' }
];

const VALID_ROLES: UserRole[] = ['admin', 'director', 'doctor', 'staff', 'patient'];

function readLocalList<T>(key: string): T[] {
  const raw = safeStorageGet(key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getDefaultTabForRole(role: UserRole): 'overview' | 'patient' | 'staff' | 'staffPortal' | 'director' | 'planner' | 'database' | 'profile' {
  switch (role) {
    case 'director':
      return 'director';
    case 'admin':
    case 'doctor':
    case 'staff':
    case 'patient':
    default:
      return 'overview';
  }
}

function ensureUserDayFields(user: AppUser): AppUser {
  const today = getTodayIsoDate();
  const joinedAt = user.joinedAt || new Date().toISOString();
  const existingDays = Array.isArray(user.activeDays) ? user.activeDays : [];
  const activeDays = existingDays.includes(today) ? existingDays : [...existingDays, today];
  return {
    ...user,
    joinedAt,
    lastActiveAt: new Date().toISOString(),
    activeDays
  };
}

function persistLocalUserRecord(updatedUser: AppUser) {
  safeStorageSet('careflow_user', JSON.stringify(updatedUser));
  const localAccounts = readLocalList<any>(LOCAL_USERS_KEY);
  const idx = localAccounts.findIndex((acc: any) => acc?.user?.id === updatedUser.id);
  if (idx !== -1) {
    localAccounts[idx] = { ...localAccounts[idx], user: updatedUser };
    safeStorageSet(LOCAL_USERS_KEY, JSON.stringify(localAccounts));
  }
}

export default function App() {
  // Navigation & Role Simulation States
  const [activeTab, setActiveTab] = useState<'overview' | 'patient' | 'staff' | 'staffPortal' | 'director' | 'planner' | 'database' | 'profile'>('overview');
  const [activePatientSubTab, setActivePatientSubTab] = useState<'dashboard' | 'book' | 'records' | 'chat'>('dashboard');
  const [activeStaffSubTab, setActiveStaffSubTab] = useState<'dashboard' | 'patients' | 'roster' | 'diagnostics' | 'registry'>('dashboard');

  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return safeStorageGet('careflow_logged_in') === 'true';
  });

  // Logged-In User Profile
  const [currentUser, setCurrentUser] = useState<AppUser>(() => {
    const stored = safeStorageGet('careflow_user');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (parsed && typeof parsed === 'object' && typeof parsed.id === 'string' && typeof parsed.name === 'string' && VALID_ROLES.includes(parsed.role)) {
          return ensureUserDayFields(parsed as AppUser);
        }
      } catch {
        // Fallback
      }
    }
    return {
      id: 'u-admin',
      username: 'admin',
      email: 'admin@careflow.com',
      role: 'admin',
      name: 'Dr. Arthur Vance',
      title: 'Chief Medical Officer & Administrator',
      patientId: null,
      doctorId: null,
      staffId: null,
      joinedAt: '2026-08-01T08:00:00.000Z',
      lastActiveAt: new Date().toISOString(),
      activeDays: [getTodayIsoDate()]
    };
  });

  // Actual authenticated account role (gates admin-only role switcher & impersonation)
  const [sessionAccountRole, setSessionAccountRole] = useState<UserRole>(() => {
    const storedRole = safeStorageGet(SESSION_ROLE_KEY) as UserRole | null;
    if (storedRole && VALID_ROLES.includes(storedRole)) return storedRole;
    return currentUser.role;
  });

  const isSessionAdmin = sessionAccountRole === 'admin';
  const canViewDirector = isSessionAdmin || currentUser.role === 'director';
  const canViewPlanner = isSessionAdmin || currentUser.role === 'director';
  const canViewStaffPortal = isSessionAdmin || currentUser.role === 'doctor' || currentUser.role === 'staff';
  const canViewPatientPortal = isSessionAdmin || currentUser.role === 'patient';
  const canViewPatientDetails = isSessionAdmin || currentUser.role === 'doctor' || currentUser.role === 'staff';

  useEffect(() => {
    if (!isAuthenticated) return;
    const isAllowed =
      activeTab === 'overview' ||
      activeTab === 'patient' ||
      activeTab === 'staff' ||
      activeTab === 'staffPortal' ||
      activeTab === 'director' ||
      activeTab === 'planner' ||
      activeTab === 'database' ||
      activeTab === 'profile';
    if (!isAllowed) {
      setActiveTab(getDefaultTabForRole(currentUser.role));
    }
  }, [isAuthenticated, activeTab, currentUser.role]);

  // DB States
  const [allUsers, setAllUsers] = useState<AppUser[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>(() => {
    const stored = readLocalList<StaffMember>(LOCAL_STAFF_KEY);
    return stored.length > 0 ? stored : DEFAULT_STAFF_MEMBERS;
  });
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [departmentRegistrations, setDepartmentRegistrations] = useState<DepartmentRegistration[]>(() =>
    readLocalList<DepartmentRegistration>(DEPT_REGS_STORAGE_KEY)
  );
  const [dailyActivities, setDailyActivities] = useState<DailyActivity[]>(() =>
    readLocalList<DailyActivity>(DAILY_ACTIVITIES_STORAGE_KEY)
  );
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>(() => {
    const stored = readLocalList<AdmissionRecord>(ADMISSIONS_STORAGE_KEY);
    return stored.length > 0 ? stored : DEFAULT_ADMISSIONS;
  });
  const [resignations, setResignations] = useState<ResignationRecord[]>(() => {
    const stored = readLocalList<ResignationRecord>(RESIGNATIONS_STORAGE_KEY);
    return stored.length > 0 ? stored : DEFAULT_RESIGNATIONS;
  });
  const [financialEntries, setFinancialEntries] = useState<FinancialEntry[]>(() => {
    const stored = readLocalList<FinancialEntry>(FINANCIALS_STORAGE_KEY);
    return stored.length > 0 ? stored : DEFAULT_FINANCIALS;
  });

  // UI Interactive States
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [ehrDecrypted, setEhrDecrypted] = useState<boolean>(false);
  const [decrypting, setDecrypting] = useState<boolean>(false);

  // Patient Booking Form
  const [selectedDept, setSelectedDept] = useState<string>('Cardiology');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [bookingDate, setBookingDate] = useState<string>('2026-07-20');
  const [bookingTime, setBookingTime] = useState<string>('10:30 AM');
  const [bookingReason, setBookingReason] = useState<string>('');
  const [bookingUrgency, setBookingUrgency] = useState<'Routine' | 'Urgent' | 'Emergency'>('Routine');

  // Doctor EHR Editing States
  const [selectedDirectoryPatientId, setSelectedDirectoryPatientId] = useState<string>('p-101');
  const [newDiagnosisCondition, setNewDiagnosisCondition] = useState<string>('');
  const [newDiagnosisNotes, setNewDiagnosisNotes] = useState<string>('');
  const [newMedicationName, setNewMedicationName] = useState<string>('');
  const [newMedicationDosage, setNewMedicationDosage] = useState<string>('');
  const [newMedicationRefills, setNewMedicationRefills] = useState<number>(3);

  // Administrative Planning Resource Editing
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [editDeptBeds, setEditDeptBeds] = useState<number>(0);
  const [editDeptStaff, setEditDeptStaff] = useState<number>(0);
  const [editDeptBudget, setEditDeptBudget] = useState<number>(0);

  // Intelligent Engine States
  const [aiContextInput, setAiContextInput] = useState<string>('Optimize staff distribution and beds allocation considering Cardiology\'s high usage rate.');
  const [aiPlan, setAiPlan] = useState<AIOptimizationPlan | null>(null);
  const [generatingAiPlan, setGeneratingAiPlan] = useState<boolean>(false);
  
  // Chat Widget States
  const [patientChatInput, setPatientChatInput] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<Message[]>([
    { role: 'assistant', content: 'Hello! I am your CareFlow Health Assistant. How can I assist you with scheduling, clinical navigation, or system queries today?' }
  ]);
  const [sendingChatMessage, setSendingChatMessage] = useState<boolean>(false);

  // SQL Sandbox States
  const [sqlQuery, setSqlQuery] = useState<string>('SELECT * FROM patients WHERE bloodType = \'A+\'');
  const [sqlResult, setSqlResult] = useState<any>(null);
  const [sqlError, setSqlError] = useState<string>('');
  const [activeDbTableTab, setActiveDbTableTab] = useState<string>('audit_logs');

  // Diagnostics Image Analyzer Simulation
  const [diagnosticImage, setDiagnosticImage] = useState<string | null>(null);
  const [analyzingImage, setAnalyzingImage] = useState<boolean>(false);
  const [imageAnalysisResult, setImageAnalysisResult] = useState<string>('');

  // --- Fetch Initial Database ---
  const fetchJson = async (url: string) => {
    const response = await apiFetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} for ${url}`);
    }
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(`Non-JSON response for ${url}`);
    }
    return response.json();
  };

  const tryFetchJsonArray = async <T,>(url: string, fallbackKey: string): Promise<T[]> => {
    try {
      const data = await fetchJson(url);
      if (Array.isArray(data)) {
        safeStorageSet(fallbackKey, JSON.stringify(data));
        return data as T[];
      }
    } catch {
      // Backend route unavailable or static hosting — fall back to browser storage
    }
    return readLocalList<T>(fallbackKey);
  };

  const loadStaticSnapshot = async () => {
    const staticDbModule = await import('../data/db.json');
    const staticDb: any = staticDbModule.default || staticDbModule;
    const localPatients = readLocalList<Patient>('careflow_local_patients');
    const localDoctors = readLocalList<Doctor>('careflow_local_doctors');
    const localStaff = readLocalList<StaffMember>(LOCAL_STAFF_KEY);
    const fallbackPatients = [...localPatients, ...(Array.isArray(staticDb.patients) ? staticDb.patients : [])];
    const fallbackDoctors = [...localDoctors, ...(Array.isArray(staticDb.doctors) ? staticDb.doctors : [])];
    setPatients(fallbackPatients);
    setDoctors(fallbackDoctors);
    setAppointments(Array.isArray(staticDb.appointments) ? staticDb.appointments : []);
    setDepartments(Array.isArray(staticDb.departments) ? staticDb.departments : []);
    setResources(Array.isArray(staticDb.resources) ? staticDb.resources : []);
    setAuditLogs(Array.isArray(staticDb.audit_logs) ? staticDb.audit_logs : []);
    setDepartmentRegistrations(readLocalList<DepartmentRegistration>(DEPT_REGS_STORAGE_KEY));
    setDailyActivities(readLocalList<DailyActivity>(DAILY_ACTIVITIES_STORAGE_KEY));
    if (localStaff.length > 0) setStaffMembers(localStaff);
    const localAccounts = readLocalList<any>(LOCAL_USERS_KEY).map((acc: any) => acc?.user).filter(Boolean);
    const staticUsers = Array.isArray(staticDb.users) ? staticDb.users.map(({ password: _pw, ...u }: any) => u) : [];
    const mergedMap = new Map<string, AppUser>();
    [...localAccounts, ...staticUsers].forEach((u: AppUser) => {
      if (u && u.id) mergedMap.set(u.id, u);
    });
    setAllUsers(Array.from(mergedMap.values()));
    if (fallbackDoctors.length > 0 && !selectedDoctorId) {
      setSelectedDoctorId(fallbackDoctors[0].id);
    }
  };

  const fetchAllData = async () => {
    if (isStaticHost()) {
      try {
        setIsLoading(true);
        await loadStaticSnapshot();
      } catch (fallbackErr) {
        console.error('Failed to load bundled static data snapshot:', fallbackErr);
        setErrorMessage('Could not load hospital database records.');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    try {
      setIsLoading(true);
      const [resPatients, resDoctors, resAppointments, resDepts, resResources, resLogs, resDeptRegs, resActivities, resStaff] = await Promise.all([
        fetchJson('/api/patients'),
        fetchJson('/api/doctors'),
        fetchJson('/api/appointments'),
        fetchJson('/api/planning/departments'),
        fetchJson('/api/planning/resources'),
        fetchJson('/api/security/logs'),
        tryFetchJsonArray<DepartmentRegistration>('/api/department-registrations', DEPT_REGS_STORAGE_KEY),
        tryFetchJsonArray<DailyActivity>('/api/daily-activities', DAILY_ACTIVITIES_STORAGE_KEY),
        tryFetchJsonArray<StaffMember>('/api/staff', LOCAL_STAFF_KEY)
      ]);

      setPatients(resPatients);
      setDoctors(resDoctors);
      setAppointments(resAppointments);
      setDepartments(resDepts);
      setResources(resResources);
      setAuditLogs(resLogs);
      setDepartmentRegistrations(resDeptRegs);
      setDailyActivities(resActivities);
      if (resStaff.length > 0) setStaffMembers(resStaff);

      try {
        const usersData = await fetchJson('/api/users');
        if (Array.isArray(usersData)) {
          setAllUsers(usersData);
        }
      } catch {
        // Fallback populated by static/local sync effect below
      }

      try {
        const dirData = await fetchJson('/api/director/overview');
        if (dirData && Array.isArray(dirData.admissions)) {
          setAdmissions(dirData.admissions);
          safeStorageSet(ADMISSIONS_STORAGE_KEY, JSON.stringify(dirData.admissions));
        }
        if (dirData && Array.isArray(dirData.resignations)) {
          setResignations(dirData.resignations);
          safeStorageSet(RESIGNATIONS_STORAGE_KEY, JSON.stringify(dirData.resignations));
        }
        if (dirData && Array.isArray(dirData.financialEntries)) {
          setFinancialEntries(dirData.financialEntries);
          safeStorageSet(FINANCIALS_STORAGE_KEY, JSON.stringify(dirData.financialEntries));
        }
      } catch {
        // Use local fallback records for director dashboard
      }

      if (resDoctors.length > 0 && !selectedDoctorId) {
        setSelectedDoctorId(resDoctors[0].id);
      }
    } catch (err) {
      console.warn('Backend API unavailable, loading bundled static snapshot:', err);
      try {
        await loadStaticSnapshot();
      } catch (fallbackErr) {
        console.error('Failed to load bundled static data fallback:', fallbackErr);
        setErrorMessage('Could not load hospital database records.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchAllData();
    }
  }, [isAuthenticated]);

  // Handle temporary alert display
  const triggerSuccessAlert = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 4500);
  };

  const triggerErrorAlert = (msg: string) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(''), 5000);
  };

  // --- Department Registration & Daily Activity Handlers (Backend + Browser Storage Fallback) ---
  const handleAddDepartmentRegistration = async (payload: {
    fullName: string;
    email: string;
    phone: string;
    departmentId: string;
    departmentName: string;
    purpose: string;
    preferredDate: string;
    preferredTime: string;
    notes: string;
  }): Promise<boolean> => {
    const trimmedName = payload.fullName.trim();
    const trimmedEmail = payload.email.trim().toLowerCase();
    if (!trimmedName || !trimmedEmail || (!payload.departmentId && !payload.departmentName)) {
      triggerErrorAlert('Full name, email address, and department are required.');
      return false;
    }

    const requestBody = {
      userId: currentUser.id,
      role: currentUser.role,
      ...payload,
      fullName: trimmedName,
      email: trimmedEmail
    };

    try {
      const response = await apiFetch('/api/department-registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await response.json();
        if (!response.ok || !data?.success) {
          triggerErrorAlert(data?.message || 'Could not save department registration.');
          return false;
        }
        const savedReg: DepartmentRegistration = data.registration;
        const savedAct: DailyActivity | undefined = data.activity;
        setDepartmentRegistrations((prev) => {
          const next = [savedReg, ...prev.filter((r) => r.id !== savedReg.id)];
          safeStorageSet(DEPT_REGS_STORAGE_KEY, JSON.stringify(next));
          return next;
        });
        if (savedAct) {
          setDailyActivities((prev) => {
            const next = [savedAct, ...prev.filter((a) => a.id !== savedAct.id)].slice(0, 200);
            safeStorageSet(DAILY_ACTIVITIES_STORAGE_KEY, JSON.stringify(next));
            return next;
          });
        }
        triggerSuccessAlert(`Registered in ${savedReg.departmentName} and saved to your profile.`);
        return true;
      }
    } catch {
      // Static hosting or unreachable backend — persist locally below
    }

    const now = new Date().toISOString();
    const localReg: DepartmentRegistration = {
      id: `dreg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: currentUser.id,
      fullName: trimmedName,
      email: trimmedEmail,
      phone: payload.phone.trim() || 'Not provided',
      role: currentUser.role,
      departmentId: payload.departmentId || 'dept-custom',
      departmentName: payload.departmentName.trim(),
      purpose: payload.purpose.trim() || 'Consultation',
      preferredDate: payload.preferredDate || now.split('T')[0],
      preferredTime: payload.preferredTime || '09:00 AM',
      notes: payload.notes.trim(),
      status: 'Registered',
      createdAt: now
    };
    const localAct: DailyActivity = {
      id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: currentUser.id,
      userName: trimmedName,
      category: 'Department',
      title: `Registered for ${localReg.departmentName}`,
      details: `${localReg.purpose} scheduled for ${localReg.preferredDate} at ${localReg.preferredTime}${localReg.notes ? ` — ${localReg.notes}` : ''}`,
      timestamp: now
    };

    setDepartmentRegistrations((prev) => {
      const next = [localReg, ...prev];
      safeStorageSet(DEPT_REGS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    setDailyActivities((prev) => {
      const next = [localAct, ...prev].slice(0, 200);
      safeStorageSet(DAILY_ACTIVITIES_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    triggerSuccessAlert(`Registered in ${localReg.departmentName} and saved locally on this device.`);
    return true;
  };

  const handleDeleteDepartmentRegistration = async (id: string): Promise<void> => {
    try {
      const response = await apiFetch(`/api/department-registrations/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      const contentType = response.headers.get('content-type') || '';
      if (response.ok && contentType.includes('application/json')) {
        setDepartmentRegistrations((prev) => {
          const next = prev.filter((item) => item.id !== id);
          safeStorageSet(DEPT_REGS_STORAGE_KEY, JSON.stringify(next));
          return next;
        });
        triggerSuccessAlert('Department registration removed.');
        return;
      }
    } catch {
      // Static hosting or unreachable backend — remove locally below
    }

    setDepartmentRegistrations((prev) => {
      const next = prev.filter((item) => item.id !== id);
      safeStorageSet(DEPT_REGS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    triggerSuccessAlert('Department registration removed.');
  };

  const handleAddDailyActivity = async (payload: {
    category: DailyActivity['category'];
    title: string;
    details: string;
  }): Promise<boolean> => {
    const trimmedTitle = payload.title.trim();
    if (!trimmedTitle) {
      triggerErrorAlert('Activity title is required.');
      return false;
    }

    const requestBody = {
      userId: currentUser.id,
      userName: currentUser.name,
      category: payload.category,
      title: trimmedTitle,
      details: payload.details.trim()
    };

    try {
      const response = await apiFetch('/api/daily-activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await response.json();
        if (!response.ok || !data?.success) {
          triggerErrorAlert(data?.message || 'Could not log daily activity.');
          return false;
        }
        const savedAct: DailyActivity = data.activity;
        setDailyActivities((prev) => {
          const next = [savedAct, ...prev.filter((a) => a.id !== savedAct.id)].slice(0, 200);
          safeStorageSet(DAILY_ACTIVITIES_STORAGE_KEY, JSON.stringify(next));
          return next;
        });
        triggerSuccessAlert('Daily activity saved to your timeline.');
        return true;
      }
    } catch {
      // Static hosting or unreachable backend — persist locally below
    }

    const localAct: DailyActivity = {
      id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: currentUser.id,
      userName: currentUser.name,
      category: payload.category,
      title: trimmedTitle,
      details: payload.details.trim(),
      timestamp: new Date().toISOString()
    };
    setDailyActivities((prev) => {
      const next = [localAct, ...prev].slice(0, 200);
      safeStorageSet(DAILY_ACTIVITIES_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    triggerSuccessAlert('Daily activity saved locally on this device.');
    return true;
  };

  // --- Profile Photo, Role Registration & Director Handlers ---
  const handleUpdateUserProfile = async (payload: {
    name?: string;
    email?: string;
    phone?: string;
    title?: string;
    department?: string;
    specialization?: string;
    avatarUrl?: string | null;
    removeAvatar?: boolean;
    patientDetails?: { age: number; gender: string; bloodType: string; allergies: string[] };
    doctorDetails?: { availability: string[] };
    staffDetails?: { designation: string; shift: StaffMember['shift']; employeeId: string };
  }): Promise<boolean> => {
    try {
      const response = await apiFetch(`/api/users/${encodeURIComponent(currentUser.id)}/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const contentType = response.headers.get('content-type') || '';
      if (response.ok && contentType.includes('application/json')) {
        const data = await response.json();
        if (data?.success && data.user) {
          const nextUser = ensureUserDayFields(data.user as AppUser);
          setCurrentUser(nextUser);
          persistLocalUserRecord(nextUser);
          if (data.patient) {
            setPatients((prev) => prev.map((p) => (p.id === data.patient.id ? data.patient : p)));
          }
          if (data.doctor) {
            setDoctors((prev) => prev.map((d) => (d.id === data.doctor.id ? data.doctor : d)));
          }
          if (data.staffMember) {
            setStaffMembers((prev) => prev.map((s) => (s.id === data.staffMember.id ? data.staffMember : s)));
          }
          triggerSuccessAlert(
            payload.removeAvatar ? 'Profile photo removed.' : payload.avatarUrl ? 'Profile photo uploaded and saved.' : 'Your profile details have been saved.'
          );
          return true;
        }
      }
    } catch {
      // Static fallback below
    }

    const nextUser: AppUser = ensureUserDayFields({
      ...currentUser,
      ...(payload.name ? { name: payload.name } : {}),
      ...(payload.email ? { email: payload.email } : {}),
      ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
      ...(payload.title ? { title: payload.title } : {}),
      ...(payload.department !== undefined ? { department: payload.department } : {}),
      ...(payload.specialization !== undefined ? { specialization: payload.specialization } : {}),
      ...(payload.removeAvatar ? { avatarUrl: null } : payload.avatarUrl !== undefined ? { avatarUrl: payload.avatarUrl } : {})
    });
    setCurrentUser(nextUser);
    persistLocalUserRecord(nextUser);

    if (payload.patientDetails && currentUser.patientId) {
      setPatients((prev) =>
        prev.map((p) =>
          p.id === currentUser.patientId
            ? {
                ...p,
                name: nextUser.name,
                email: nextUser.email || p.email,
                phone: nextUser.phone || p.phone,
                ...payload.patientDetails
              }
            : p
        )
      );
    }
    if (payload.doctorDetails && currentUser.doctorId) {
      setDoctors((prev) =>
        prev.map((d) =>
          d.id === currentUser.doctorId
            ? {
                ...d,
                name: nextUser.name,
                email: nextUser.email || d.email,
                department: nextUser.department || d.department,
                specialization: nextUser.specialization || d.specialization,
                availability: payload.doctorDetails!.availability
              }
            : d
        )
      );
    }
    if (payload.staffDetails && currentUser.staffId) {
      setStaffMembers((prev) => {
        const next = prev.map((s) =>
          s.id === currentUser.staffId
            ? {
                ...s,
                name: nextUser.name,
                email: nextUser.email || s.email,
                phone: nextUser.phone || s.phone,
                department: nextUser.department || s.department,
                ...payload.staffDetails
              }
            : s
        );
        safeStorageSet(LOCAL_STAFF_KEY, JSON.stringify(next));
        return next;
      });
    }

    triggerSuccessAlert(
      payload.removeAvatar ? 'Profile photo removed.' : payload.avatarUrl ? 'Profile photo uploaded and saved locally.' : 'Your profile details have been saved locally.'
    );
    return true;
  };

  const handleRegisterRoleRecord = async (payload: {
    role: 'patient' | 'doctor' | 'staff';
    name: string;
    email: string;
    phone: string;
    age?: number;
    gender?: string;
    bloodType?: string;
    allergies?: string;
    department?: string;
    specialization?: string;
    designation?: string;
    shift?: StaffMember['shift'];
    employeeId?: string;
  }): Promise<boolean> => {
    const endpoint =
      payload.role === 'patient'
        ? '/api/patients/register'
        : payload.role === 'doctor'
        ? '/api/doctors/register'
        : '/api/staff';

    try {
      const response = await apiFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const contentType = response.headers.get('content-type') || '';
      if (response.ok && contentType.includes('application/json')) {
        const data = await response.json();
        if (data?.success) {
          if (data.patient) setPatients((prev) => [data.patient, ...prev]);
          if (data.doctor) setDoctors((prev) => [data.doctor, ...prev]);
          if (data.staffMember) {
            setStaffMembers((prev) => {
              const next = [data.staffMember, ...prev];
              safeStorageSet(LOCAL_STAFF_KEY, JSON.stringify(next));
              return next;
            });
          }
          triggerSuccessAlert(`Registered ${payload.role} record for ${payload.name}.`);
          return true;
        }
      }
    } catch {
      // Static fallback below
    }

    const ts = Date.now();
    if (payload.role === 'patient') {
      const p: Patient = {
        id: `p-local-${ts}`,
        name: payload.name,
        email: payload.email.toLowerCase(),
        phone: payload.phone || 'Not provided',
        age: payload.age || 30,
        gender: payload.gender || 'Other',
        bloodType: payload.bloodType || 'O+',
        allergies: (payload.allergies || '').split(',').map((a) => a.trim()).filter(Boolean),
        medicalHistory: [{ date: getTodayIsoDate(), condition: 'Profile Registration', doctor: 'System Intake', notes: 'Registered via CareFlow Profile.', status: 'Active' }],
        prescriptions: []
      };
      setPatients((prev) => {
        const next = [p, ...prev];
        safeStorageSet(LOCAL_PATIENTS_KEY, JSON.stringify([p, ...readLocalList<Patient>(LOCAL_PATIENTS_KEY)]));
        return next;
      });
    } else if (payload.role === 'doctor') {
      const d: Doctor = {
        id: `d-local-${ts}`,
        name: payload.name.startsWith('Dr.') ? payload.name : `Dr. ${payload.name}`,
        department: payload.department || 'General Medicine',
        specialization: payload.specialization || 'General Practice',
        email: payload.email.toLowerCase(),
        availability: ['Monday', 'Wednesday', 'Friday'],
        slots: ['09:00 AM', '10:00 AM', '11:00 AM', '02:00 PM', '03:00 PM']
      };
      setDoctors((prev) => {
        const next = [d, ...prev];
        safeStorageSet(LOCAL_DOCTORS_KEY, JSON.stringify([d, ...readLocalList<Doctor>(LOCAL_DOCTORS_KEY)]));
        return next;
      });
    } else {
      const s: StaffMember = {
        id: `s-local-${ts}`,
        name: payload.name,
        email: payload.email.toLowerCase(),
        phone: payload.phone || 'Not provided',
        department: payload.department || 'General Medicine',
        designation: payload.designation || 'Clinical Support Staff',
        shift: payload.shift || 'Morning',
        employeeId: payload.employeeId || `EMP-${Math.floor(100 + Math.random() * 900)}`,
        joinedAt: new Date().toISOString(),
        status: 'Active'
      };
      setStaffMembers((prev) => {
        const next = [s, ...prev];
        safeStorageSet(LOCAL_STAFF_KEY, JSON.stringify(next));
        return next;
      });
    }
    triggerSuccessAlert(`Registered ${payload.role} record locally for ${payload.name}.`);
    return true;
  };

  const handleAddAdmission = async (payload: {
    patientName: string;
    department: string;
    room: string;
    admittedDate: string;
    reason: string;
    attendingDoctor: string;
  }): Promise<boolean> => {
    try {
      const res = await apiFetch('/api/director/admissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        if (data?.success && data.admission) {
          setAdmissions((prev) => {
            const next = [data.admission, ...prev];
            safeStorageSet(ADMISSIONS_STORAGE_KEY, JSON.stringify(next));
            return next;
          });
          triggerSuccessAlert(`Admitted ${data.admission.patientName}.`);
          return true;
        }
      }
    } catch {
      // Fallback
    }
    const localAdm: AdmissionRecord = { id: `adm-${Date.now()}`, ...payload, status: 'Admitted' };
    setAdmissions((prev) => {
      const next = [localAdm, ...prev];
      safeStorageSet(ADMISSIONS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    triggerSuccessAlert(`Admitted ${localAdm.patientName}.`);
    return true;
  };

  const handleToggleAdmissionStatus = async (id: string, nextStatus: 'Admitted' | 'Discharged'): Promise<void> => {
    try {
      const res = await apiFetch(`/api/director/admissions/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        if (data?.success && data.admission) {
          setAdmissions((prev) => {
            const next = prev.map((a) => (a.id === id ? data.admission : a));
            safeStorageSet(ADMISSIONS_STORAGE_KEY, JSON.stringify(next));
            return next;
          });
          triggerSuccessAlert(`Updated admission status to ${nextStatus}.`);
          return;
        }
      }
    } catch {
      // Fallback
    }
    setAdmissions((prev) => {
      const next = prev.map((a) => (a.id === id ? { ...a, status: nextStatus, dischargedDate: nextStatus === 'Discharged' ? getTodayIsoDate() : undefined } : a));
      safeStorageSet(ADMISSIONS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    triggerSuccessAlert(`Updated admission status to ${nextStatus}.`);
  };

  const handleAddResignation = async (payload: {
    personName: string;
    role: 'Doctor' | 'Staff' | 'Other';
    department: string;
    resignationDate: string;
    reason: string;
    status: 'Resigned' | 'Notice Period';
  }): Promise<boolean> => {
    try {
      const res = await apiFetch('/api/director/resignations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        if (data?.success && data.resignation) {
          setResignations((prev) => {
            const next = [data.resignation, ...prev];
            safeStorageSet(RESIGNATIONS_STORAGE_KEY, JSON.stringify(next));
            return next;
          });
          triggerSuccessAlert(`Recorded resignation for ${data.resignation.personName}.`);
          return true;
        }
      }
    } catch {
      // Fallback
    }
    const localRec: ResignationRecord = { id: `res-${Date.now()}`, ...payload };
    setResignations((prev) => {
      const next = [localRec, ...prev];
      safeStorageSet(RESIGNATIONS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    triggerSuccessAlert(`Recorded resignation for ${localRec.personName}.`);
    return true;
  };

  const handleAddFinancialEntry = async (payload: {
    date: string;
    type: 'Revenue' | 'Expense';
    category: string;
    department: string;
    description: string;
    amount: number;
    status: 'Cleared' | 'Pending';
  }): Promise<boolean> => {
    try {
      const res = await apiFetch('/api/director/financials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        if (data?.success && data.entry) {
          setFinancialEntries((prev) => {
            const next = [data.entry, ...prev];
            safeStorageSet(FINANCIALS_STORAGE_KEY, JSON.stringify(next));
            return next;
          });
          triggerSuccessAlert(`Recorded ${data.entry.type.toLowerCase()} entry.`);
          return true;
        }
      }
    } catch {
      // Fallback
    }
    const localEntry: FinancialEntry = { id: `fin-${Date.now()}`, ...payload };
    setFinancialEntries((prev) => {
      const next = [localEntry, ...prev];
      safeStorageSet(FINANCIALS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    triggerSuccessAlert(`Recorded ${localEntry.type.toLowerCase()} entry.`);
    return true;
  };

  const handleDeleteFinancialEntry = async (id: string): Promise<void> => {
    try {
      await apiFetch(`/api/director/financials/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch {
      // Fallback
    }
    setFinancialEntries((prev) => {
      const next = prev.filter((f) => f.id !== id);
      safeStorageSet(FINANCIALS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    triggerSuccessAlert('Financial entry removed.');
  };

  // --- Handler Actions ---

  // Simulated Login Switching (Admin Only)
  const switchSimulatedUser = (role: 'admin' | 'director' | 'doctor' | 'staff' | 'patient') => {
    if (!isSessionAdmin) return;
    const today = getTodayIsoDate();
    let newUser: AppUser | null = null;
    if (role === 'admin') {
      newUser = {
        id: 'u-admin',
        username: 'admin',
        email: 'admin@careflow.com',
        role: 'admin',
        name: 'Dr. Arthur Vance',
        title: 'Chief Medical Officer & Administrator',
        patientId: null,
        doctorId: null,
        staffId: null,
        joinedAt: '2026-08-01T08:00:00.000Z',
        activeDays: [today]
      };
      setCurrentUser(newUser);
      setActiveTab('planner');
    } else if (role === 'director') {
      newUser = {
        id: 'u-director',
        username: 'director',
        email: 'director@careflow.com',
        role: 'director',
        name: 'Dr. Eleanor Shaw',
        title: 'Hospital Director & Executive Officer',
        department: 'Executive Administration',
        phone: '+1 (555) 900-0100',
        patientId: null,
        doctorId: null,
        staffId: null,
        joinedAt: '2026-08-15T08:00:00.000Z',
        activeDays: [today]
      };
      setCurrentUser(newUser);
      setActiveTab('director');
    } else if (role === 'doctor') {
      newUser = {
        id: 'u-doc-jenkins',
        username: 'drjenkins',
        email: 's.jenkins@careflow.com',
        role: 'doctor',
        name: 'Dr. Sarah Jenkins',
        title: 'Lead Cardiologist',
        department: 'Cardiology',
        patientId: null,
        doctorId: 'd-jenkins',
        staffId: null,
        joinedAt: '2026-09-01T08:00:00.000Z',
        activeDays: [today]
      };
      setCurrentUser(newUser);
      setActiveTab('staff');
      setActiveStaffSubTab('dashboard');
    } else if (role === 'staff') {
      newUser = {
        id: 'u-staff',
        username: 'staff',
        email: 'staff@careflow.com',
        role: 'staff',
        name: 'Priya Nair',
        title: 'Charge Nurse & Ward Coordinator',
        department: 'Emergency',
        phone: '+1 (555) 234-8891',
        patientId: null,
        doctorId: null,
        staffId: 's-201',
        joinedAt: '2026-09-12T08:00:00.000Z',
        activeDays: [today]
      };
      setCurrentUser(newUser);
      setActiveTab('staff');
      setActiveStaffSubTab('dashboard');
    } else {
      newUser = {
        id: 'u-patient-1',
        username: 'patient1',
        email: 'sarah.miller@example.com',
        role: 'patient',
        name: 'Sarah Miller',
        title: 'Patient',
        patientId: 'p-101',
        doctorId: null,
        staffId: null,
        joinedAt: '2026-10-05T08:00:00.000Z',
        activeDays: [today]
      };
      setCurrentUser(newUser);
      setActiveTab('patient');
      setActivePatientSubTab('dashboard');
    }
    setIsAuthenticated(true);
    safeStorageSet('careflow_logged_in', 'true');
    safeStorageSet('careflow_user', JSON.stringify(newUser));
    setEhrDecrypted(false);
    triggerSuccessAlert(`Switched active view to: ${role.toUpperCase()}`);
  };

  // Impersonate any selected doctor or patient from the 320-record registry (Admin Only)
  const impersonateUser = (type: 'doctor' | 'patient', id: string) => {
    if (!isSessionAdmin) return;
    if (type === 'doctor') {
      const doc = doctors.find(d => d.id === id);
      if (doc) {
        setCurrentUser({
          id: `u-doc-imp-${doc.id}`,
          username: `dr${doc.name.replace('Dr. ', '').split(' ').pop()?.toLowerCase() || 'doc'}`,
          role: 'doctor',
          name: doc.name,
          title: `${doc.specialization} (${doc.department})`,
          patientId: null,
          doctorId: doc.id
        });
        setActiveTab('staff');
        setActiveStaffSubTab('dashboard');
        setSelectedDoctorId(doc.id);
        setEhrDecrypted(false);
        triggerSuccessAlert(`Switched active clinical workspace to Physician: ${doc.name}`);
      }
    } else {
      const pat = patients.find(p => p.id === id);
      if (pat) {
        setCurrentUser({
          id: `u-pat-imp-${pat.id}`,
          username: `${pat.name.split(' ')[0]?.toLowerCase() || 'patient'}${pat.name.split(' ')[1]?.toLowerCase() || ''}`,
          role: 'patient',
          name: pat.name,
          title: 'Patient',
          patientId: pat.id,
          doctorId: null
        });
        setActiveTab('patient');
        setActivePatientSubTab('dashboard');
        setSelectedDirectoryPatientId(pat.id);
        setEhrDecrypted(false);
        triggerSuccessAlert(`Switched active portal view to Patient: ${pat.name}`);
      }
    }
  };

  // Book Appointment
  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser.patientId) return;

    const doc = doctors.find(d => d.id === selectedDoctorId);
    if (!doc) return;

    try {
      setIsLoading(true);
      const res = await apiFetch('/api/appointments/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: currentUser.patientId,
          patientName: currentUser.name,
          doctorId: doc.id,
          doctorName: doc.name,
          department: selectedDept,
          date: bookingDate,
          time: bookingTime,
          reason: bookingReason,
          urgency: bookingUrgency,
          requestTimestamp: new Date().toISOString()
        })
      });

      const data = await res.json();
      if (data.success) {
        triggerSuccessAlert(`Appointment requested with ${doc.name} successfully. Pending medical team review.`);
        setBookingReason('');
        await fetchAllData();
        setActivePatientSubTab('dashboard');
      } else {
        triggerErrorAlert(data.message || 'Booking failed');
      }
    } catch (err) {
      triggerErrorAlert('Connection timed out. Appointment scheduling rejected by server.');
    } finally {
      setIsLoading(false);
    }
  };

  // Update Appointment Status (Approve/Cancel)
  const handleUpdateAppointmentStatus = async (appointmentId: string, status: string) => {
    try {
      const res = await apiFetch('/api/appointments/update-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appointmentId,
          status,
          updaterName: currentUser.name
        })
      });
      const data = await res.json();
      if (data.success) {
        triggerSuccessAlert(`Appointment has been successfully ${status.toLowerCase()}.`);
        await fetchAllData();
      } else {
        triggerErrorAlert(data.message);
      }
    } catch (err) {
      triggerErrorAlert('Failed to update appointment on secure database.');
    }
  };

  // Decrypt Clinical File (Simulating Secure EHR Decryption Layer)
  const handleDecryptEHR = () => {
    setDecrypting(true);
    setTimeout(() => {
      setDecrypting(false);
      setEhrDecrypted(true);
      triggerSuccessAlert('EHR medical history payload decrypted securely using local GCM key.');
    }, 1200);
  };

  // Add Patient Clinical Diagnosis
  const handleAddDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDiagnosisCondition || !newDiagnosisNotes) {
      triggerErrorAlert('Please provide both diagnostic condition and descriptive notes.');
      return;
    }

    try {
      const res = await apiFetch('/api/patients/history/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: selectedDirectoryPatientId,
          condition: newDiagnosisCondition,
          notes: newDiagnosisNotes,
          doctorName: currentUser.name,
          status: 'Active'
        })
      });
      const data = await res.json();
      if (data.success) {
        triggerSuccessAlert(`Added diagnosis record [${newDiagnosisCondition}] to patient timeline.`);
        setNewDiagnosisCondition('');
        setNewDiagnosisNotes('');
        await fetchAllData();
      } else {
        triggerErrorAlert(data.message);
      }
    } catch (err) {
      triggerErrorAlert('Failed to write clinical file. Transaction aborted.');
    }
  };

  // Add Medication Prescription
  const handleAddPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMedicationName || !newMedicationDosage) {
      triggerErrorAlert('Please input prescription drug name and dosage directive.');
      return;
    }

    try {
      const res = await apiFetch('/api/patients/prescription/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: selectedDirectoryPatientId,
          medication: newMedicationName,
          dosage: newMedicationDosage,
          refills: newMedicationRefills,
          doctorName: currentUser.name
        })
      });
      const data = await res.json();
      if (data.success) {
        triggerSuccessAlert(`Prescription drug ${newMedicationName} recorded in database ledger.`);
        setNewMedicationName('');
        setNewMedicationDosage('');
        setNewMedicationRefills(3);
        await fetchAllData();
      } else {
        triggerErrorAlert(data.message);
      }
    } catch (err) {
      triggerErrorAlert('Security block or network error writing medication logs.');
    }
  };

  // Trigger Administrative Capacity Editing Panel
  const handleStartEditingDept = (dept: Department) => {
    setEditingDeptId(dept.id);
    setEditDeptBeds(dept.bedsAllocated);
    setEditDeptStaff(dept.staffCount);
    setEditDeptBudget(dept.budget);
  };

  const handleSaveDeptPlanning = async () => {
    if (!editingDeptId) return;

    try {
      const res = await apiFetch('/api/planning/departments/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          departmentId: editingDeptId,
          bedsAllocated: editDeptBeds,
          staffCount: editDeptStaff,
          budget: editDeptBudget,
          modifierName: currentUser.name
        })
      });
      const data = await res.json();
      if (data.success) {
        triggerSuccessAlert(`Administrative blueprint for department updated.`);
        setEditingDeptId(null);
        await fetchAllData();
      } else {
        triggerErrorAlert(data.message);
      }
    } catch (err) {
      triggerErrorAlert('Failed to submit administrative records update.');
    }
  };

  // Administrative Resource Asset Adjustment
  const handleAdjustResourceQuantity = async (resourceId: string, delta: number) => {
    const resrc = resources.find(r => r.id === resourceId);
    if (!resrc) return;

    const newQty = Math.max(0, resrc.quantity + delta);
    const newAlloc = Math.min(newQty, resrc.allocated);

    try {
      const res = await apiFetch('/api/planning/resources/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resourceId,
          quantity: newQty,
          allocated: newAlloc,
          modifierName: currentUser.name
        })
      });
      const data = await res.json();
      if (data.success) {
        triggerSuccessAlert(`Resource asset inventory adjusted.`);
        await fetchAllData();
      } else {
        triggerErrorAlert(data.message);
      }
    } catch (err) {
      triggerErrorAlert('Failed to record resource inventory ledger changes.');
    }
  };

  // Intelligent Strategic Optimization Advisor
  const handleAIOptimizePlanning = async () => {
    setGeneratingAiPlan(true);
    setAiPlan(null);

    try {
      const res = await apiFetch('/api/planning/ai-optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ promptContext: aiContextInput })
      });
      const data = await res.json();
      if (data.success) {
        setAiPlan(data.plan);
        triggerSuccessAlert('Strategic Optimizer completed. Department strategy computed.');
      } else {
        triggerErrorAlert('AI Optimizer returned empty advisory.');
      }
    } catch (err) {
      triggerErrorAlert('AI pipeline error. Executed static rule-based fallback advisory.');
    } finally {
      setGeneratingAiPlan(false);
    }
  };

  // Client-side fallback generator if backend connection fails
  const getClientFallbackResponse = (userRole: string, userName: string, input: string): string => {
    const text = input.toLowerCase();
    let res = `Hello ${userName || 'Patient'}, I am CareFlow's Virtual Assistant. `;
    
    if (userRole === 'patient') {
      if (text.includes('chest') || text.includes('pain') || text.includes('heart') || text.includes('breathing') || text.includes('severe') || text.includes('emergency')) {
        res += `\n\n⚠️ **CRITICAL SAFETY WARNING:** Your symptoms sound potentially serious. If you or a loved one are experiencing chest pressure, pain radiating to your arm, or acute difficulty breathing, please immediately call **911** or go to the nearest Emergency Room.\n\nFor general Cardiology routing, our Lead Cardiologist Dr. Sarah Jenkins is available for urgent triages. You can request a clinical consult on the **Book Appointment** tab. Please stay calm, avoid physical exertion, and seek immediate clinical attention.`;
      } else if (text.includes('cough') || text.includes('fever') || text.includes('cold') || text.includes('sore throat') || text.includes('flu') || text.includes('asthma') || text.includes('wheez')) {
        res += `\n\nIt sounds like you might be experiencing cold, flu, respiratory infection, or fever symptoms.\n\n**Wellness Recommendations:**\n- **Hydrate:** Drink plenty of warm fluids (water, herbal tea).\n- **Rest:** Avoid physical exertion to support recovery.\n- **Monitor:** Watch for temperature spikes (above 103°F).\n- **Schedule:** Please book an appointment under **General Medicine** or **Pediatrics** (for children) for persistent symptoms.`;
      } else if (text.includes('book') || text.includes('appointment') || text.includes('schedule') || text.includes('hour') || text.includes('time')) {
        res += `\n\nYou can schedule appointments anytime! Here's how:\n1. Click the **Book Appointment** sub-tab in this Portal.\n2. Choose a specialized department (Cardiology, Pediatrics, Neurology, or General Medicine).\n3. Choose your preferred doctor, date, and time.\n4. Input your symptom reason and confirm your booking.\n\nOur clinics are open Monday to Friday, 8:00 AM to 6:00 PM. Emergency intake is active 24/7.`;
      } else if (text.includes('prescription') || text.includes('medication') || text.includes('pill') || text.includes('refill') || text.includes('lisinopril')) {
        res += `\n\nYour active medication history is stored securely. \n\nCurrently: \n- **Lisinopril 10mg** (Active, prescribed by Dr. Jenkins on 2026-06-05) for hypertension control.\n\nTo request refills or view complete treatment logs, head over to the **EHR Medical Records** tab to verify historical diagnostic notes. Always consult your physician before modifying doses.`;
      } else if (text.includes('allergy') || text.includes('peanut') || text.includes('penicillin')) {
        res += `\n\nYour clinical profile shows known allergies to **Penicillin** and **Peanuts**. Our integrated Electronic Health Records will automatically trigger safety alerts to physicians when prescribing. Please consult your clinician for new allergic symptoms.`;
      } else {
        res += `\n\nI have received your inquiry: *"${input}"*.\n\nWhile I am a virtual assistant and cannot diagnose medical issues, our specialized clinical teams are fully available. You can book a direct doctor's consult on the **Book Appointment** tab or decrypt your full clinical notes under the **EHR Medical Records** tab. Please let me know how else I can assist!`;
      }
    } else if (userRole === 'doctor' || userRole === 'nurse') {
      res = `Hello Dr. ${userName || 'Jenkins'}, as your CareFlow Informatics Assistant, I have recorded your clinical query: "${input}".\n\n**Recommended Clinical SOAP Note Outline:**\n- **S (Subjective):** Patient symptomatology, history of presenting illness.\n- **O (Objective):** Vital sign parameters, diagnostic images, exam findings.\n- **A (Assessment):** Diagnostic impressions, differential criteria.\n- **P (Plan):** Treatment directives, medications, follow-up parameters.\n\nLet me know if you need specific standard record formats.`;
    } else {
      res = `Hello Administrator ${userName || 'Vance'}, as CareFlow's Hospital Operation Planner, I have processed your inquiry: "${input}".\n\nBased on current system records:\n- **ICU Beds:** 90% utilization (Highly utilized, consider expansion options).\n- **Pediatrics:** 46% occupancy (Capacity available for resource cross-allocation).\n- **Audit Trails:** Secure SHA-256 ledger integrity confirmed.\n\nPlease use the **Resource Planner** workspace to adjust budgeting parameters or simulate active bed quotas live.`;
    }
    return res;
  };

  // Multi-Turn Patient/Staff support assistant
  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientChatInput.trim()) return;

    const userMsg: Message = { role: 'user', content: patientChatInput };
    setChatMessages(prev => [...prev, userMsg]);
    setPatientChatInput('');
    setSendingChatMessage(true);

    try {
      const res = await apiFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...chatMessages, userMsg],
          userRole: currentUser.role,
          userName: currentUser.name
        })
      });

      const data = await res.json();
      if (data.success && data.content) {
        setChatMessages(prev => [...prev, { role: 'assistant', content: data.content }]);
      } else {
        // Use smart fallback returned by server or client-side generator
        const fallbackMsg = data.fallback || getClientFallbackResponse(currentUser.role, currentUser.name, userMsg.content);
        setChatMessages(prev => [...prev, { role: 'assistant', content: fallbackMsg }]);
      }
    } catch (err) {
      const localFallback = getClientFallbackResponse(currentUser.role, currentUser.name, userMsg.content);
      setChatMessages(prev => [...prev, { role: 'assistant', content: localFallback }]);
    } finally {
      setSendingChatMessage(false);
    }
  };

  // SQL Sandbox Database Executor Simulation
  const handleExecuteQuery = async (e?: React.FormEvent, customQuery?: string) => {
    if (e && e.preventDefault) e.preventDefault();
    const queryToRun = (typeof customQuery === 'string' ? customQuery : sqlQuery).trim();
    if (!queryToRun) return;

    setSqlResult(null);
    setSqlError('');

    try {
      const res = await apiFetch('/api/security/sandbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sqlQuery: queryToRun,
          userName: currentUser.name
        })
      });
      const data = await res.json();
      if (data.success) {
        // Adapt response columns and rows to sandbox format
        const cols = data.columns || data.fields || (data.rows.length > 0 ? Object.keys(data.rows[0]) : []);
        setSqlResult({
          columns: cols,
          rows: data.rows
        });
        triggerSuccessAlert('SQL command completed. Integrity block cleared.');
      } else {
        triggerErrorAlert(data.error || 'SQL statement execution failed.');
      }
      await fetchAllData(); // Refresh logs
    } catch {
      // Static/local fallback SQL execution across all stored tables
      const cleanQuery = queryToRun.replace(/;\s*$/, '').toLowerCase();
      if (!cleanQuery.startsWith('select')) {
        triggerErrorAlert('SECURITY EXCEPTION: Only read-only SELECT queries are permitted in the SQL sandbox.');
        return;
      }
      const tables: Record<string, any[]> = {
        users: combinedAllUsers.map((u) => ({ ...u, avatarUrl: u.avatarUrl ? '[Photo Saved]' : 'None' })),
        patients,
        doctors,
        staff_members: staffMembers,
        appointments,
        departments,
        resources,
        department_registrations: departmentRegistrations,
        daily_activities: dailyActivities,
        admissions,
        resignations,
        financial_entries: financialEntries,
        audit_logs: auditLogs
      };
      const matchedTable = Object.keys(tables).find((t) => cleanQuery.includes(`from ${t}`));
      if (!matchedTable) {
        triggerErrorAlert(`Table not found. Supported tables: ${Object.keys(tables).join(', ')}`);
        return;
      }
      let rows = [...tables[matchedTable]];
      const whereIdx = cleanQuery.indexOf('where');
      if (whereIdx !== -1) {
        const parts = cleanQuery.slice(whereIdx + 5).trim().split('=');
        if (parts.length === 2) {
          const field = parts[0].trim();
          const val = parts[1].trim().replace(/['"]/g, '').toLowerCase();
          rows = rows.filter((item) => {
            const key = Object.keys(item).find((k) => k.toLowerCase() === field.toLowerCase()) || field;
            return String(item[key] ?? '').toLowerCase() === val;
          });
        }
      }
      rows = rows.slice(0, 50);
      setSqlResult({
        columns: rows.length > 0 ? Object.keys(rows[0]) : [],
        rows
      });
      triggerSuccessAlert(`Local SQL query returned ${rows.length} row(s) from ${matchedTable}.`);
    }
  };

  // Diagnostic Medical Image Analyzer Simulator
  const handleUploadDiagnosticImageMock = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setDiagnosticImage(event.target?.result as string);
        setImageAnalysisResult('');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyzeDiagnosticImage = () => {
    if (!diagnosticImage) return;

    setAnalyzingImage(true);
    setTimeout(() => {
      setAnalyzingImage(false);
      setImageAnalysisResult(
        "DIAGNOSTIC LABS - RADIOLOGICAL EVALUATION REPORT\n" +
        "-----------------------------------------------\n" +
        "STUDY CLASSIFICATION: Simulated CXR (Chest X-Ray) Projection\n" +
        "CLINICAL FINDINGS:\n" +
        "- Pulmonary Fields: Mild bronchial cuffing present. Normal lobar expansion. No acute parenchymal infiltration or dense consolidation.\n" +
        "- Cardiac Silhouette: Heart size is within acceptable limits. Transverse diameter matches expected ratios.\n" +
        "- Skeletal Structures: Intact clavicles, ribs, and shoulders with no acute cortical fracturing.\n" +
        "IMPRESSION: Mild peribronchial thickening, consistent with previous resolved history of bronchitis. No evidence of active pneumonia or acute cardiopulmonary distress."
      );
      triggerSuccessAlert('Diagnostics imaging completed. Results written to clinical viewer.');
    }, 2000);
  };

  // Combine all server, local, current, and role-derived user accounts so the Database Portal always stores every user
  const combinedAllUsers = React.useMemo<AppUser[]>(() => {
    const map = new Map<string, AppUser>();
    const localAccounts = readLocalList<any>(LOCAL_USERS_KEY)
      .map((acc: any) => acc?.user)
      .filter((u: any) => u && typeof u.id === 'string');

    allUsers.forEach((u) => {
      if (u?.id) map.set(u.id, u);
    });
    localAccounts.forEach((u: AppUser) => {
      map.set(u.id, { ...(map.get(u.id) || {}), ...u });
    });

    // Ensure system accounts exist
    const defaults: AppUser[] = [
      { id: 'u-admin', username: 'admin', email: 'admin@careflow.com', role: 'admin', name: 'Dr. Arthur Vance', title: 'Chief Medical Officer & Administrator', department: 'Executive Administration', patientId: null, doctorId: null, staffId: null, joinedAt: '2026-08-01T08:00:00.000Z', activeDays: [getTodayIsoDate()] },
      { id: 'u-director', username: 'director', email: 'director@careflow.com', role: 'director', name: 'Dr. Eleanor Shaw', title: 'Hospital Director & Executive Officer', department: 'Executive Administration', phone: '+1 (555) 900-0100', patientId: null, doctorId: null, staffId: null, joinedAt: '2026-08-15T08:00:00.000Z', activeDays: [getTodayIsoDate()] },
      { id: 'u-staff', username: 'staff', email: 'staff@careflow.com', role: 'staff', name: 'Priya Nair', title: 'Charge Nurse & Ward Coordinator', department: 'Emergency', phone: '+1 (555) 234-8891', patientId: null, doctorId: null, staffId: 's-201', joinedAt: '2026-09-12T08:00:00.000Z', activeDays: [getTodayIsoDate()] }
    ];
    defaults.forEach((d) => {
      if (!map.has(d.id)) map.set(d.id, d);
    });

    // Include staff members as user rows if not already represented
    staffMembers.forEach((s) => {
      const hasMatch = Array.from(map.values()).some((u) => u.staffId === s.id || (u.email && u.email.toLowerCase() === s.email.toLowerCase()));
      if (!hasMatch) {
        map.set(`u-staff-${s.id}`, {
          id: `u-staff-${s.id}`,
          username: s.email.split('@')[0] || s.employeeId.toLowerCase(),
          email: s.email,
          phone: s.phone,
          role: 'staff',
          name: s.name,
          title: s.designation,
          department: s.department,
          patientId: null,
          doctorId: null,
          staffId: s.id,
          joinedAt: s.joinedAt || new Date().toISOString(),
          activeDays: [getTodayIsoDate()]
        });
      }
    });

    // Always include active currentUser with latest avatar/profile edits
    if (currentUser?.id) {
      map.set(currentUser.id, { ...(map.get(currentUser.id) || {}), ...currentUser });
    }

    return Array.from(map.values());
  }, [allUsers, currentUser, staffMembers]);

  // Schema details for browser columns helper
  const getSchemaColumns = () => {
    switch (activeDbTableTab) {
      case 'users':
        return [
          { name: 'id', type: 'VARCHAR(50)', constraints: 'PRIMARY KEY' },
          { name: 'username', type: 'VARCHAR(80)', constraints: 'UNIQUE NOT NULL' },
          { name: 'email', type: 'VARCHAR(150)', constraints: 'UNIQUE NOT NULL' },
          { name: 'role', type: 'VARCHAR(20)', constraints: "CHECK (role IN ('admin','director','doctor','staff','patient'))" },
          { name: 'name', type: 'VARCHAR(120)', constraints: 'NOT NULL' },
          { name: 'department', type: 'VARCHAR(80)', constraints: 'NULL' },
          { name: 'avatar_url', type: 'TEXT', constraints: 'NULL (Profile Photo)' },
          { name: 'joined_at', type: 'TIMESTAMP', constraints: 'NOT NULL' },
          { name: 'active_days', type: 'TEXT[]', constraints: 'NOT NULL' }
        ];
      case 'staff_members':
        return [
          { name: 'id', type: 'VARCHAR(50)', constraints: 'PRIMARY KEY' },
          { name: 'employee_id', type: 'VARCHAR(30)', constraints: 'UNIQUE NOT NULL' },
          { name: 'name', type: 'VARCHAR(100)', constraints: 'NOT NULL' },
          { name: 'email', type: 'VARCHAR(150)', constraints: 'UNIQUE NOT NULL' },
          { name: 'department', type: 'VARCHAR(60)', constraints: 'NOT NULL' },
          { name: 'designation', type: 'VARCHAR(80)', constraints: 'NOT NULL' },
          { name: 'shift', type: 'VARCHAR(20)', constraints: 'NOT NULL' },
          { name: 'status', type: 'VARCHAR(20)', constraints: "DEFAULT 'Active'" }
        ];
      case 'department_registrations':
        return [
          { name: 'id', type: 'VARCHAR(50)', constraints: 'PRIMARY KEY' },
          { name: 'user_id', type: 'VARCHAR(50)', constraints: 'REFERENCES users(id)' },
          { name: 'full_name', type: 'VARCHAR(100)', constraints: 'NOT NULL' },
          { name: 'department_name', type: 'VARCHAR(80)', constraints: 'NOT NULL' },
          { name: 'purpose', type: 'VARCHAR(80)', constraints: 'NOT NULL' },
          { name: 'preferred_date', type: 'DATE', constraints: 'NOT NULL' },
          { name: 'status', type: 'VARCHAR(30)', constraints: "DEFAULT 'Registered'" }
        ];
      case 'daily_activities':
        return [
          { name: 'id', type: 'VARCHAR(50)', constraints: 'PRIMARY KEY' },
          { name: 'user_id', type: 'VARCHAR(50)', constraints: 'REFERENCES users(id)' },
          { name: 'category', type: 'VARCHAR(40)', constraints: 'NOT NULL' },
          { name: 'title', type: 'VARCHAR(160)', constraints: 'NOT NULL' },
          { name: 'details', type: 'TEXT', constraints: 'NULL' },
          { name: 'timestamp', type: 'TIMESTAMP', constraints: 'DEFAULT NOW()' }
        ];
      case 'admissions':
        return [
          { name: 'id', type: 'VARCHAR(50)', constraints: 'PRIMARY KEY' },
          { name: 'patient_name', type: 'VARCHAR(100)', constraints: 'NOT NULL' },
          { name: 'department', type: 'VARCHAR(60)', constraints: 'NOT NULL' },
          { name: 'room', type: 'VARCHAR(20)', constraints: 'NOT NULL' },
          { name: 'attending_doctor', type: 'VARCHAR(100)', constraints: 'NOT NULL' },
          { name: 'admitted_date', type: 'DATE', constraints: 'NOT NULL' },
          { name: 'status', type: 'VARCHAR(20)', constraints: "CHECK (status IN ('Admitted','Discharged'))" }
        ];
      case 'resignations':
        return [
          { name: 'id', type: 'VARCHAR(50)', constraints: 'PRIMARY KEY' },
          { name: 'person_name', type: 'VARCHAR(100)', constraints: 'NOT NULL' },
          { name: 'role', type: 'VARCHAR(30)', constraints: 'NOT NULL' },
          { name: 'department', type: 'VARCHAR(60)', constraints: 'NOT NULL' },
          { name: 'resignation_date', type: 'DATE', constraints: 'NOT NULL' },
          { name: 'status', type: 'VARCHAR(30)', constraints: "DEFAULT 'Resigned'" }
        ];
      case 'financial_entries':
        return [
          { name: 'id', type: 'VARCHAR(50)', constraints: 'PRIMARY KEY' },
          { name: 'date', type: 'DATE', constraints: 'NOT NULL' },
          { name: 'type', type: 'VARCHAR(20)', constraints: "CHECK (type IN ('Revenue','Expense'))" },
          { name: 'category', type: 'VARCHAR(60)', constraints: 'NOT NULL' },
          { name: 'department', type: 'VARCHAR(60)', constraints: 'NOT NULL' },
          { name: 'amount', type: 'DECIMAL(15,2)', constraints: 'NOT NULL' },
          { name: 'status', type: 'VARCHAR(20)', constraints: "DEFAULT 'Cleared'" }
        ];
      case 'patients':
        return [
          { name: 'id', type: 'VARCHAR(50)', constraints: 'PRIMARY KEY' },
          { name: 'name', type: 'VARCHAR(100)', constraints: 'NOT NULL' },
          { name: 'email', type: 'VARCHAR(150)', constraints: 'UNIQUE NOT NULL' },
          { name: 'phone', type: 'VARCHAR(20)', constraints: 'NULL' },
          { name: 'age', type: 'INT', constraints: 'CHECK (age >= 0)' },
          { name: 'gender', type: 'VARCHAR(15)', constraints: 'NULL' },
          { name: 'blood_type', type: 'VARCHAR(5)', constraints: 'NULL' },
          { name: 'allergies', type: 'TEXT[]', constraints: 'NULL' },
        ];
      case 'doctors':
        return [
          { name: 'id', type: 'VARCHAR(50)', constraints: 'PRIMARY KEY' },
          { name: 'name', type: 'VARCHAR(100)', constraints: 'NOT NULL' },
          { name: 'department', type: 'VARCHAR(50)', constraints: 'NOT NULL' },
          { name: 'specialization', type: 'VARCHAR(100)', constraints: 'NULL' },
          { name: 'email', type: 'VARCHAR(150)', constraints: 'UNIQUE NOT NULL' },
          { name: 'availability', type: 'TEXT[]', constraints: 'NULL' },
        ];
      case 'appointments':
        return [
          { name: 'id', type: 'VARCHAR(50)', constraints: 'PRIMARY KEY' },
          { name: 'patient_id', type: 'VARCHAR(50)', constraints: 'REFERENCES patients(id)' },
          { name: 'doctor_id', type: 'VARCHAR(50)', constraints: 'REFERENCES doctors(id)' },
          { name: 'date', type: 'DATE', constraints: 'NOT NULL' },
          { name: 'time', type: 'VARCHAR(20)', constraints: 'NOT NULL' },
          { name: 'status', type: 'VARCHAR(30)', constraints: "DEFAULT 'Pending'" },
          { name: 'reason', type: 'TEXT', constraints: 'NULL' },
        ];
      case 'departments':
        return [
          { name: 'id', type: 'VARCHAR(50)', constraints: 'PRIMARY KEY' },
          { name: 'name', type: 'VARCHAR(100)', constraints: 'NOT NULL' },
          { name: 'code', type: 'VARCHAR(10)', constraints: 'UNIQUE NOT NULL' },
          { name: 'beds_allocated', type: 'INT', constraints: 'DEFAULT 0' },
          { name: 'beds_occupied', type: 'INT', constraints: 'DEFAULT 0' },
          { name: 'staff_count', type: 'INT', constraints: 'DEFAULT 0' },
          { name: 'budget', type: 'DECIMAL(15,2)', constraints: 'DEFAULT 0.00' },
        ];
      case 'resources':
        return [
          { name: 'id', type: 'VARCHAR(50)', constraints: 'PRIMARY KEY' },
          { name: 'name', type: 'VARCHAR(100)', constraints: 'NOT NULL' },
          { name: 'category', type: 'VARCHAR(50)', constraints: 'NOT NULL' },
          { name: 'quantity', type: 'INT', constraints: 'DEFAULT 0' },
          { name: 'allocated', type: 'INT', constraints: 'DEFAULT 0' },
          { name: 'maintenance_status', type: 'VARCHAR(50)', constraints: "DEFAULT 'Operational'" },
        ];
      case 'audit_logs':
      default:
        return [
          { name: 'id', type: 'VARCHAR(50)', constraints: 'PRIMARY KEY' },
          { name: 'timestamp', type: 'TIMESTAMP', constraints: 'DEFAULT NOW()' },
          { name: 'user', type: 'VARCHAR(100)', constraints: 'NOT NULL' },
          { name: 'action', type: 'VARCHAR(50)', constraints: 'NOT NULL' },
          { name: 'status', type: 'VARCHAR(30)', constraints: 'NOT NULL' },
          { name: 'ip_address', type: 'VARCHAR(45)', constraints: 'NULL' },
          { name: 'details', type: 'TEXT', constraints: 'NULL' },
          { name: 'hash', type: 'VARCHAR(64)', constraints: 'NOT NULL' },
        ];
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="relative">

        <LoginScreen
          doctors={doctors}
          patients={patients}
          onLoginSuccess={(user, createdRecords) => {
            if (createdRecords?.patient) {
              setPatients((prev) =>
                prev.some((p) => p.id === createdRecords.patient!.id)
                  ? prev
                  : [createdRecords.patient!, ...prev]
              );
            }
            if (createdRecords?.doctor) {
              setDoctors((prev) =>
                prev.some((d) => d.id === createdRecords.doctor!.id)
                  ? prev
                  : [createdRecords.doctor!, ...prev]
              );
            }
            if (createdRecords?.staffMember) {
              setStaffMembers((prev) => {
                const next = prev.some((s) => s.id === createdRecords.staffMember!.id)
                  ? prev
                  : [createdRecords.staffMember!, ...prev];
                safeStorageSet(LOCAL_STAFF_KEY, JSON.stringify(next));
                return next;
              });
            }
            const enrichedUser = ensureUserDayFields(user);
            setCurrentUser(enrichedUser);
            setSessionAccountRole(enrichedUser.role);
            setIsAuthenticated(true);
            setActiveTab(getDefaultTabForRole(enrichedUser.role));
            safeStorageSet('careflow_logged_in', 'true');
            safeStorageSet(SESSION_ROLE_KEY, enrichedUser.role);
            persistLocalUserRecord(enrichedUser);
            triggerSuccessAlert(`Welcome, ${enrichedUser.name}! Day ${getDayOnWebsite(enrichedUser.joinedAt)} on CareFlow.`);
            if (!isStaticHost()) {
              void apiFetch(`/api/users/${encodeURIComponent(enrichedUser.id)}/visit`, { method: 'POST' }).catch(() => {});
            }
          }}
        />

      </div>
    );
  }

  return (
    <div className="relative w-full">
      <div id="careflow-app" className="w-full min-h-[100dvh] overflow-x-clip bg-slate-50 text-slate-800 flex flex-col font-sans antialiased">
      {/* --- Brand Top Header --- */}
      <header id="main-header" className="w-full bg-white/95 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-50">
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 min-h-16 py-2.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 sm:gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveTab(getDefaultTabForRole(currentUser.role))}
            className="flex items-center gap-3 text-left shrink-0 cursor-pointer group"
          >
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-violet-500 to-pink-500 p-[2px] shadow-sm shrink-0" aria-hidden="true">
              <div className="h-full w-full bg-white rounded-[10px] flex items-center justify-center">
                <svg aria-hidden="true" className="w-5 h-5" viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" className="stroke-pink-600" strokeWidth="2" />
                  <path d="M12 6v12M6 12h12" className="stroke-indigo-700" strokeWidth="3" />
                </svg>
              </div>
            </div>
            <div className="leading-tight">
              <span className="text-lg font-extrabold tracking-tight text-slate-900 flex items-center gap-1 group-hover:text-indigo-700 transition-colors">
                CareFlow <span className="text-indigo-700">HMS</span>
              </span>
              <span className="text-[11px] text-slate-600 font-medium block">
                Hospital Management System
              </span>
            </div>
          </button>

          {/* Compact Role Switcher (Admin Only — non-admins only access their own profile) */}
          {isSessionAdmin && (
            <div className="order-3 lg:order-2 w-full lg:w-auto flex justify-center">
              <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 h-10 overflow-x-auto max-w-full">
                {([
                  ['admin', 'Admin'],
                  ['director', 'Director'],
                  ['doctor', 'Doctor'],
                  ['staff', 'Staff'],
                  ['patient', 'Patient']
                ] as const).map(([roleKey, roleLabel]) => (
                  <button
                    key={roleKey}
                    id={`switch-btn-${roleKey}`}
                    type="button"
                    onClick={() => switchSimulatedUser(roleKey)}
                    className={`h-8 px-2.5 sm:px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      currentUser.role === roleKey
                        ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/70'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {roleLabel}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* User Profile & Sign Out */}
          <div className="order-2 lg:order-3 flex items-center gap-2.5 shrink-0">
            <button
              id="header-profile-btn"
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`h-10 pl-1.5 pr-3 rounded-xl border flex items-center gap-2.5 transition-all cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-indigo-50 border-indigo-200 ring-2 ring-indigo-100'
                  : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-slate-300'
              }`}
              title="Open your profile, photo, daily activities & registration"
            >
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  className="h-7 w-7 rounded-full object-cover shrink-0 border border-indigo-200"
                />
              ) : (
                <div className="h-7 w-7 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {getUserInitials(currentUser.name)}
                </div>
              )}
              <div className="hidden sm:block text-left leading-tight max-w-[175px]">
                <span className="text-xs font-bold text-slate-900 block truncate">{currentUser.name}</span>
                <span className="text-[10px] font-medium text-slate-600 capitalize block truncate">
                  {currentUser.role} · Day {getDayOnWebsite(currentUser.joinedAt)}
                </span>
              </div>
            </button>

            <button
              id="logout-btn"
              type="button"
              onClick={() => {
                safeStorageRemove('careflow_logged_in');
                safeStorageRemove('careflow_user');
                safeStorageRemove(SESSION_ROLE_KEY);
                setIsAuthenticated(false);
                triggerSuccessAlert('Signed out successfully.');
              }}
              aria-label="Sign out"
              className="h-10 px-3 rounded-xl bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0"
              title="Sign Out"
            >
              <LogOut aria-hidden="true" className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* --- Top Sub-Navigation Menu --- */}
      <nav id="main-tabs" aria-label="Main navigation" className="w-full bg-white border-b border-slate-200 px-3 sm:px-6 lg:px-8 shadow-sm">
        <div className="w-full max-w-7xl mx-auto flex items-center lg:flex-wrap lg:justify-center gap-1.5 sm:gap-2 overflow-x-auto lg:overflow-visible py-2.5 scrollbar-thin">
          <button
            id="tab-btn-overview"
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs sm:text-[13px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-amber-50/70 text-amber-900 border border-amber-100 shadow-sm shadow-amber-50/50'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div aria-hidden="true" className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'overview'
                ? 'bg-gradient-to-tr from-amber-600 to-orange-600 text-white shadow-sm'
                : 'bg-amber-50 text-amber-700 border border-amber-100/50'
            }`}>
              <Activity aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />
            </div>
            Welcome Overview
          </button>

          <button
            id="tab-btn-patient"
            onClick={() => setActiveTab('patient')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs sm:text-[13px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'patient'
                ? 'bg-indigo-50/70 text-indigo-900 border border-indigo-100 shadow-sm shadow-indigo-50/50'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div aria-hidden="true" className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'patient'
                ? 'bg-gradient-to-tr from-indigo-600 to-violet-600 text-white shadow-sm'
                : 'bg-indigo-50 text-indigo-700 border border-indigo-100/50'
            }`}>
              <User aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />
            </div>
            Patient Portal
          </button>

          <button
            id="tab-btn-doctor"
            onClick={() => setActiveTab('staff')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs sm:text-[13px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'staff'
                ? 'bg-emerald-50/70 text-emerald-900 border border-emerald-100 shadow-sm shadow-emerald-50/50'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div aria-hidden="true" className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'staff'
                ? 'bg-gradient-to-tr from-emerald-600 to-teal-600 text-white shadow-sm'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-100/50'
            }`}>
              <Stethoscope aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />
            </div>
            Doctor Portal
          </button>

          <button
            id="tab-btn-staff-portal"
            onClick={() => setActiveTab('staffPortal')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs sm:text-[13px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'staffPortal'
                ? 'bg-teal-50/80 text-teal-900 border border-teal-100 shadow-sm shadow-teal-50/50'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div aria-hidden="true" className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'staffPortal'
                ? 'bg-gradient-to-tr from-teal-700 to-cyan-700 text-white shadow-sm'
                : 'bg-teal-50 text-teal-700 border border-teal-100/50'
            }`}>
              <ClipboardList aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />
            </div>
            Staff Portal
          </button>

          <button
            id="tab-btn-director"
            onClick={() => setActiveTab('director')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs sm:text-[13px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'director'
                ? 'bg-amber-50/80 text-amber-900 border border-amber-200 shadow-sm shadow-amber-50/50'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div aria-hidden="true" className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'director'
                ? 'bg-gradient-to-tr from-amber-600 to-rose-600 text-white shadow-sm'
                : 'bg-amber-50 text-amber-700 border border-amber-100/50'
            }`}>
              <Briefcase aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />
            </div>
            Director Portal
          </button>

          <button
            id="tab-btn-planner"
            onClick={() => setActiveTab('planner')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs sm:text-[13px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'planner'
                ? 'bg-violet-50/70 text-violet-900 border border-violet-100 shadow-sm shadow-violet-50/50'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div aria-hidden="true" className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'planner'
                ? 'bg-gradient-to-tr from-violet-600 to-purple-600 text-white shadow-sm'
                : 'bg-violet-50 text-violet-700 border border-violet-100/50'
            }`}>
              <Sliders aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />
            </div>
            Resource Planner
          </button>

          <button
            id="tab-btn-database"
            onClick={() => setActiveTab('database')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs sm:text-[13px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'database'
                ? 'bg-rose-50/70 text-rose-900 border border-rose-100 shadow-sm shadow-rose-50/50'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div aria-hidden="true" className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'database'
                ? 'bg-gradient-to-tr from-rose-600 to-pink-600 text-white shadow-sm'
                : 'bg-rose-50 text-rose-700 border border-rose-100/50'
            }`}>
              <Database aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />
            </div>
            Database Portal
          </button>

          <button
            id="tab-btn-profile"
            onClick={() => setActiveTab('profile')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs sm:text-[13px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-sky-50/80 text-sky-900 border border-sky-100 shadow-sm shadow-sky-50/50'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div aria-hidden="true" className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'profile'
                ? 'bg-gradient-to-tr from-sky-600 to-indigo-600 text-white shadow-sm'
                : 'bg-sky-50 text-sky-700 border border-sky-100/50'
            }`}>
              <UserCircle aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />
            </div>
            My Profile
          </button>
        </div>
      </nav>

      {/* --- Notification Ribbon --- */}
      {successMessage && (
        <div id="success-banner" role="status" className="bg-green-50 border-b border-green-200 text-green-800 px-4 py-2.5 text-center text-sm font-semibold flex items-center justify-center gap-2 animate-fadeIn shadow-sm select-none">
          <CheckCircle aria-hidden="true" className="h-4 w-4 stroke-[2.5] text-green-700" />
          {successMessage}
        </div>
      )}
      {errorMessage && (
        <div id="error-banner" role="alert" className="bg-red-50 border-b border-red-200 text-red-800 px-4 py-2.5 text-center text-sm font-semibold flex items-center justify-center gap-2 animate-fadeIn shadow-sm select-none">
          <AlertTriangle aria-hidden="true" className="h-4 w-4 text-red-700" />
          {errorMessage}
        </div>
      )}

      {/* --- Main Dashboard Container --- */}
      <main className="flex-grow min-w-0 max-w-7xl w-full mx-auto px-3 py-4 sm:p-6 lg:p-8 space-y-6 sm:space-y-8">
        <Suspense
          fallback={
            <div role="status" aria-live="polite" className="min-h-[320px] flex items-center justify-center">
              <div className="text-center space-y-3">
                <div aria-hidden="true" className="h-8 w-8 mx-auto rounded-full border-3 border-slate-200 border-t-indigo-600 animate-spin" />
                <p className="text-sm font-semibold text-slate-600">Loading portal...</p>
              </div>
            </div>
          }
        >
        {activeTab === 'overview' && (
          <WelcomeOverview
            patients={patients}
            doctors={doctors}
            appointments={appointments}
            departments={departments}
            auditLogs={auditLogs}
            switchSimulatedUser={switchSimulatedUser}
            onImpersonate={impersonateUser}
            currentUserId={currentUser.id}
            isAdmin={isSessionAdmin}
            canViewPatientDetails={canViewPatientDetails}
            userRole={currentUser.role}
            totalUsersCount={combinedAllUsers.length}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'patient' && (
          <PatientPortal
            currentUser={currentUser}
            appointments={appointments}
            doctors={doctors}
            patients={patients}
            activePatientSubTab={activePatientSubTab}
            setActivePatientSubTab={setActivePatientSubTab}
            selectedDept={selectedDept}
            setSelectedDept={setSelectedDept}
            selectedDoctorId={selectedDoctorId}
            setSelectedDoctorId={setSelectedDoctorId}
            bookingDate={bookingDate}
            setBookingDate={setBookingDate}
            bookingTime={bookingTime}
            setBookingTime={setBookingTime}
            bookingReason={bookingReason}
            setBookingReason={setBookingReason}
            bookingUrgency={bookingUrgency}
            setBookingUrgency={setBookingUrgency}
            handleBookAppointment={handleBookAppointment}
            ehrDecrypted={ehrDecrypted}
            decrypting={decrypting}
            handleDecryptEHR={handleDecryptEHR}
            chatMessages={chatMessages}
            patientChatInput={patientChatInput}
            setPatientChatInput={setPatientChatInput}
            handleSendChatMessage={handleSendChatMessage}
            sendingChatMessage={sendingChatMessage}
            isLoading={isLoading}
          />
        )}

        {activeTab === 'staff' && (
          <MedicalStaffPortal
            currentUser={currentUser}
            appointments={appointments}
            doctors={doctors}
            patients={canViewPatientDetails ? patients : []}
            activeStaffSubTab={activeStaffSubTab}
            setActiveStaffSubTab={setActiveStaffSubTab}
            handleUpdateAppointmentStatus={handleUpdateAppointmentStatus}
            selectedDirectoryPatientId={selectedDirectoryPatientId}
            setSelectedDirectoryPatientId={setSelectedDirectoryPatientId}
            newDiagnosisCondition={newDiagnosisCondition}
            setNewDiagnosisCondition={setNewDiagnosisCondition}
            newDiagnosisNotes={newDiagnosisNotes}
            setNewDiagnosisNotes={setNewDiagnosisNotes}
            handleAddDiagnosis={handleAddDiagnosis}
            newMedicationName={newMedicationName}
            setNewMedicationName={setNewMedicationName}
            newMedicationDosage={newMedicationDosage}
            setNewMedicationDosage={setNewMedicationDosage}
            newMedicationRefills={newMedicationRefills}
            setNewMedicationRefills={setNewMedicationRefills}
            handleAddPrescription={handleAddPrescription}
            diagnosticImage={diagnosticImage}
            setDiagnosticImage={setDiagnosticImage}
            analyzingImage={analyzingImage}
            imageAnalysisResult={imageAnalysisResult}
            handleUploadDiagnosticImageMock={handleUploadDiagnosticImageMock}
            handleAnalyzeDiagnosticImage={handleAnalyzeDiagnosticImage}
            onRefreshData={fetchAllData}
            onImpersonate={impersonateUser}
            currentUserId={currentUser.id}
            canImpersonate={isSessionAdmin}
          />
        )}

        {activeTab === 'staffPortal' && (
          <StaffPortal
            staffMembers={staffMembers}
            departments={departments}
            patients={patients}
            admissions={admissions}
            canViewPatientDetails={canViewPatientDetails}
            onRegisterStaff={handleRegisterRoleRecord}
          />
        )}

        {activeTab === 'director' && (
          <DirectorDashboard
            departments={departments}
            patients={patients}
            doctors={doctors}
            staffMembers={staffMembers}
            admissions={admissions}
            resignations={resignations}
            financialEntries={financialEntries}
            onAddAdmission={handleAddAdmission}
            onToggleAdmissionStatus={handleToggleAdmissionStatus}
            onAddResignation={handleAddResignation}
            onAddFinancialEntry={handleAddFinancialEntry}
            onDeleteFinancialEntry={handleDeleteFinancialEntry}
          />
        )}

        {activeTab === 'planner' && (
          <ResourcePlanner
            departments={departments}
            editingDeptId={editingDeptId}
            setEditingDeptId={setEditingDeptId}
            editDeptBeds={editDeptBeds}
            setEditDeptBeds={setEditDeptBeds}
            editDeptStaff={editDeptStaff}
            setEditDeptStaff={setEditDeptStaff}
            editDeptBudget={editDeptBudget}
            setEditDeptBudget={setEditDeptBudget}
            handleStartEditingDept={handleStartEditingDept}
            handleSaveDeptPlanning={handleSaveDeptPlanning}
            resources={resources}
            handleAdjustResourceQuantity={handleAdjustResourceQuantity}
            aiContextInput={aiContextInput}
            setAiContextInput={setAiContextInput}
            handleAIOptimizePlanning={handleAIOptimizePlanning}
            generatingAiPlan={generatingAiPlan}
            aiPlan={aiPlan}
          />
        )}

        {activeTab === 'database' && (
          <DatabaseAuditing
            queryInput={sqlQuery}
            setQueryInput={setSqlQuery}
            handleExecuteQuery={handleExecuteQuery}
            queryResult={sqlResult}
            selectedSchemaTable={activeDbTableTab as any}
            setSelectedSchemaTable={setActiveDbTableTab as any}
            getSchemaColumns={getSchemaColumns}
            auditLogs={auditLogs}
            appointments={appointments}
            allUsers={combinedAllUsers}
            patients={patients}
            doctors={doctors}
            staffMembers={staffMembers}
            departments={departments}
            resources={resources}
            departmentRegistrations={departmentRegistrations}
            dailyActivities={dailyActivities}
            admissions={admissions}
            resignations={resignations}
            financialEntries={financialEntries}
            onRunPreset={(q) => handleExecuteQuery(undefined, q)}
          />
        )}

        {activeTab === 'profile' && (
          <UserProfileSection
            currentUser={currentUser}
            patients={patients}
            doctors={doctors}
            staffMembers={staffMembers}
            departments={departments}
            appointments={appointments}
            auditLogs={auditLogs}
            registrations={departmentRegistrations}
            dailyActivities={dailyActivities}
            onUpdateUserProfile={handleUpdateUserProfile}
            onRegisterRoleRecord={handleRegisterRoleRecord}
            onAddDepartmentRegistration={handleAddDepartmentRegistration}
            onDeleteDepartmentRegistration={handleDeleteDepartmentRegistration}
            onAddDailyActivity={handleAddDailyActivity}
          />
        )}
        </Suspense>
      </main>

      {/* --- Main Dashboard Footer --- */}
      <footer className="bg-white border-t border-slate-200 px-4 py-6 text-center text-xs text-slate-600 font-sans space-y-2 mt-auto">
        <p className="font-semibold text-slate-700">CareFlow Health Cloud-V3 Secure Engine Dashboard</p>
        <p className="font-medium text-slate-600">HIPAA Protected Health Information System. All clinical write actions published and linked cryptographically.</p>
      </footer>
    </div>
  </div>
);
}
