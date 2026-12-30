/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Activity,
  User,
  UserCircle,
  Users,
  Sliders,
  Database,
  CheckCircle,
  AlertTriangle,
  LogOut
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
  DailyActivity
} from './types';

import WelcomeOverview from './components/WelcomeOverview';
import PatientPortal from './components/PatientPortal';
import MedicalStaffPortal from './components/MedicalStaffPortal';
import ResourcePlanner from './components/ResourcePlanner';
import DatabaseAuditing from './components/DatabaseAuditing';
import LoginScreen from './components/LoginScreen';
import UserProfileSection from './components/UserProfileSection';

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

function getUserInitials(name: string): string {
  return name
    .replace(/^Dr\.\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';
}

export default function App() {
  // Navigation & Role Simulation States
  const [activeTab, setActiveTab] = useState<'overview' | 'patient' | 'staff' | 'planner' | 'database' | 'profile'>('overview');
  const [activePatientSubTab, setActivePatientSubTab] = useState<'dashboard' | 'book' | 'records' | 'chat'>('dashboard');
  const [activeStaffSubTab, setActiveStaffSubTab] = useState<'dashboard' | 'patients' | 'roster' | 'diagnostics' | 'registry'>('dashboard');
  
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return safeStorageGet('careflow_logged_in') === 'true';
  });

  // Simulated Logged-In Users (for role switching and active auth session)
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    username: string;
    role: 'admin' | 'doctor' | 'patient';
    name: string;
    title: string;
    patientId: string | null;
    doctorId: string | null;
  }>(() => {
    const stored = safeStorageGet('careflow_user');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (parsed && typeof parsed === 'object' && typeof parsed.id === 'string' && typeof parsed.name === 'string' && (parsed.role === 'admin' || parsed.role === 'doctor' || parsed.role === 'patient')) {
          return parsed;
        }
      } catch (e) {
        // Fallback
      }
    }
    return {
      id: 'u-admin',
      username: 'admin',
      role: 'admin',
      name: 'Dr. Arthur Vance',
      title: 'Chief Medical Officer & Administrator',
      patientId: null,
      doctorId: null
    };
  });

  // DB States
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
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
    const response = await fetch(url);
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

  const fetchAllData = async () => {
    try {
      setIsLoading(true);
      const [resPatients, resDoctors, resAppointments, resDepts, resResources, resLogs, resDeptRegs, resActivities] = await Promise.all([
        fetchJson('/api/patients'),
        fetchJson('/api/doctors'),
        fetchJson('/api/appointments'),
        fetchJson('/api/planning/departments'),
        fetchJson('/api/planning/resources'),
        fetchJson('/api/security/logs'),
        tryFetchJsonArray<DepartmentRegistration>('/api/department-registrations', DEPT_REGS_STORAGE_KEY),
        tryFetchJsonArray<DailyActivity>('/api/daily-activities', DAILY_ACTIVITIES_STORAGE_KEY)
      ]);

      setPatients(resPatients);
      setDoctors(resDoctors);
      setAppointments(resAppointments);
      setDepartments(resDepts);
      setResources(resResources);
      setAuditLogs(resLogs);
      setDepartmentRegistrations(resDeptRegs);
      setDailyActivities(resActivities);

      if (resDoctors.length > 0 && !selectedDoctorId) {
        setSelectedDoctorId(resDoctors[0].id);
      }
    } catch (err) {
      console.warn('Backend API unavailable, loading bundled static snapshot:', err);
      try {
        const staticDbModule = await import('../data/db.json');
        const staticDb: any = staticDbModule.default || staticDbModule;
        const localPatients = readLocalList<Patient>('careflow_local_patients');
        const localDoctors = readLocalList<Doctor>('careflow_local_doctors');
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
        if (fallbackDoctors.length > 0 && !selectedDoctorId) {
          setSelectedDoctorId(fallbackDoctors[0].id);
        }
      } catch (fallbackErr) {
        console.error('Failed to load bundled static data fallback:', fallbackErr);
        setErrorMessage('Could not load hospital database records.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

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
      const response = await fetch('/api/department-registrations', {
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
      const response = await fetch(`/api/department-registrations/${encodeURIComponent(id)}`, {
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
      const response = await fetch('/api/daily-activities', {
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

  // --- Handler Actions ---

  // Simulated Login Switching for Evaluation Ease
  const switchSimulatedUser = (role: 'admin' | 'doctor' | 'patient') => {
    let newUser: any = null;
    if (role === 'admin') {
      newUser = {
        id: 'u-admin',
        username: 'admin',
        role: 'admin',
        name: 'Dr. Arthur Vance',
        title: 'Chief Medical Officer & Administrator',
        patientId: null,
        doctorId: null
      };
      setCurrentUser(newUser);
      setActiveTab('planner');
    } else if (role === 'doctor') {
      newUser = {
        id: 'u-doc-jenkins',
        username: 'drjenkins',
        role: 'doctor',
        name: 'Dr. Sarah Jenkins',
        title: 'Lead Cardiologist',
        patientId: null,
        doctorId: 'd-jenkins'
      };
      setCurrentUser(newUser);
      setActiveTab('staff');
      setActiveStaffSubTab('dashboard');
    } else {
      newUser = {
        id: 'u-patient-1',
        username: 'patient1',
        role: 'patient',
        name: 'Sarah Miller',
        title: 'Patient',
        patientId: 'p-101',
        doctorId: null
      };
      setCurrentUser(newUser);
      setActiveTab('patient');
      setActivePatientSubTab('dashboard');
    }
    setIsAuthenticated(true);
    safeStorageSet('careflow_logged_in', 'true');
    safeStorageSet('careflow_user', JSON.stringify(newUser));
    setEhrDecrypted(false);
    triggerSuccessAlert(`Switched simulated login to: ${role.toUpperCase()} (${role === 'patient' ? 'Patient' : role === 'doctor' ? 'Doctor' : 'CMO (Admin)'})`);
  };

  // Impersonate any selected doctor or patient from the 320-record registry
  const impersonateUser = (type: 'doctor' | 'patient', id: string) => {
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
      const res = await fetch('/api/appointments/book', {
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
      const res = await fetch('/api/appointments/update-status', {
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
      const res = await fetch('/api/patients/history/add', {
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
      const res = await fetch('/api/patients/prescription/add', {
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
      const res = await fetch('/api/planning/departments/update', {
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
      const res = await fetch('/api/planning/resources/update', {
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
      const res = await fetch('/api/planning/ai-optimize', {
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
      const res = await fetch('/api/chat', {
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
      const res = await fetch('/api/security/sandbox', {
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
        const cols = data.columns || (data.rows.length > 0 ? Object.keys(data.rows[0]) : []);
        setSqlResult({
          columns: cols,
          rows: data.rows
        });
        triggerSuccessAlert('SQL command completed. Integrity block cleared.');
      } else {
        triggerErrorAlert(data.error || 'SQL statement execution failed.');
      }
      await fetchAllData(); // Refresh logs
    } catch (err) {
      triggerErrorAlert('Severe: Database driver returned transport execution error.');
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

  // Schema details for browser columns helper
  const getSchemaColumns = () => {
    switch (activeDbTableTab) {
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
            setCurrentUser(user);
            setIsAuthenticated(true);
            setActiveTab(user.role === 'doctor' ? 'staff' : user.role === 'patient' ? 'patient' : 'overview');
            safeStorageSet('careflow_logged_in', 'true');
            safeStorageSet('careflow_user', JSON.stringify(user));
            triggerSuccessAlert(`Welcome, ${user.name}! Secure session established.`);
            void fetchAllData();
          }}
        />

      </div>
    );
  }

  return (
    <div className="relative">
      <div id="careflow-app" className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans antialiased">
      {/* --- Brand Top Header --- */}
      <header id="main-header" className="bg-white/95 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="flex items-center gap-3 text-left shrink-0 cursor-pointer group"
          >
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-violet-500 to-pink-500 p-[2px] shadow-sm shrink-0">
              <div className="h-full w-full bg-white rounded-[10px] flex items-center justify-center">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" className="stroke-pink-500" strokeWidth="2" />
                  <path d="M12 6v12M6 12h12" className="stroke-indigo-600" strokeWidth="3" />
                </svg>
              </div>
            </div>
            <div className="leading-tight">
              <span className="text-lg font-extrabold tracking-tight text-slate-900 flex items-center gap-1 group-hover:text-indigo-700 transition-colors">
                CareFlow <span className="text-indigo-600">HMS</span>
              </span>
              <span className="text-[11px] text-slate-500 font-medium block">
                Hospital Management System
              </span>
            </div>
          </button>

          {/* Compact Role Switcher */}
          <div className="order-3 lg:order-2 w-full lg:w-auto flex justify-center">
            <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 h-10">
              <button
                id="switch-btn-admin"
                type="button"
                onClick={() => switchSimulatedUser('admin')}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  currentUser.role === 'admin'
                    ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/70'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Admin
              </button>
              <button
                id="switch-btn-doctor"
                type="button"
                onClick={() => switchSimulatedUser('doctor')}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  currentUser.role === 'doctor'
                    ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/70'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Doctor
              </button>
              <button
                id="switch-btn-patient"
                type="button"
                onClick={() => switchSimulatedUser('patient')}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  currentUser.role === 'patient'
                    ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/70'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Patient
              </button>
            </div>
          </div>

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
              title="Open your profile, daily activities & department registration"
            >
              <div className="h-7 w-7 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {getUserInitials(currentUser.name)}
              </div>
              <div className="hidden sm:block text-left leading-tight max-w-[160px]">
                <span className="text-xs font-bold text-slate-900 block truncate">{currentUser.name}</span>
                <span className="text-[10px] font-medium text-slate-500 capitalize block truncate">
                  {currentUser.role} · My Profile
                </span>
              </div>
            </button>

            <button
              id="logout-btn"
              type="button"
              onClick={() => {
                safeStorageRemove('careflow_logged_in');
                safeStorageRemove('careflow_user');
                setIsAuthenticated(false);
                triggerSuccessAlert('Signed out successfully.');
              }}
              className="h-10 px-3 rounded-xl bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 hover:border-rose-200 flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* --- Top Sub-Navigation Menu --- */}
      <nav id="main-tabs" className="bg-white border-b border-slate-200 px-4 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center gap-2 overflow-x-auto py-3 scrollbar-thin">
          <button
            id="tab-btn-overview"
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-amber-50/70 text-amber-900 border border-amber-100 shadow-sm shadow-amber-50/50'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'overview'
                ? 'bg-gradient-to-tr from-amber-500 to-orange-400 text-white shadow-sm'
                : 'bg-amber-50 text-amber-600 border border-amber-100/50'
            }`}>
              <Activity className="h-4 w-4" strokeWidth={2.5} />
            </div>
            Welcome Overview
          </button>
          <button
            id="tab-btn-patient"
            onClick={() => {
              setActiveTab('patient');
              if (currentUser.role !== 'patient') switchSimulatedUser('patient');
            }}
            className={`flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'patient'
                ? 'bg-indigo-50/70 text-indigo-900 border border-indigo-100 shadow-sm shadow-indigo-50/50'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'patient'
                ? 'bg-gradient-to-tr from-indigo-600 to-violet-500 text-white shadow-sm'
                : 'bg-indigo-50 text-indigo-600 border border-indigo-100/50'
            }`}>
              <User className="h-4 w-4" strokeWidth={2.5} />
            </div>
            Patient Portal
          </button>
          <button
            id="tab-btn-staff"
            onClick={() => {
              setActiveTab('staff');
              if (currentUser.role !== 'doctor') switchSimulatedUser('doctor');
            }}
            className={`flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'staff'
                ? 'bg-emerald-50/70 text-emerald-900 border border-emerald-100 shadow-sm shadow-emerald-50/50'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'staff'
                ? 'bg-gradient-to-tr from-emerald-500 to-teal-400 text-white shadow-sm'
                : 'bg-emerald-50 text-emerald-600 border border-emerald-100/50'
            }`}>
              <Users className="h-4 w-4" strokeWidth={2.5} />
            </div>
            Medical Staff Portal
          </button>
          <button
            id="tab-btn-planner"
            onClick={() => {
              setActiveTab('planner');
              if (currentUser.role !== 'admin') switchSimulatedUser('admin');
            }}
            className={`flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'planner'
                ? 'bg-violet-50/70 text-violet-900 border border-violet-100 shadow-sm shadow-violet-50/50'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'planner'
                ? 'bg-gradient-to-tr from-violet-600 to-purple-400 text-white shadow-sm'
                : 'bg-violet-50 text-violet-600 border border-violet-100/50'
            }`}>
              <Sliders className="h-4 w-4" strokeWidth={2.5} />
            </div>
            Resource Planner
          </button>
          <button
            id="tab-btn-database"
            onClick={() => setActiveTab('database')}
            className={`flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'database'
                ? 'bg-rose-50/70 text-rose-900 border border-rose-100 shadow-sm shadow-rose-50/50'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'database'
                ? 'bg-gradient-to-tr from-rose-500 to-pink-500 text-white shadow-sm'
                : 'bg-rose-50 text-rose-600 border border-rose-100/50'
            }`}>
              <Database className="h-4 w-4" strokeWidth={2.5} />
            </div>
            Database & Auditing
          </button>
          <button
            id="tab-btn-profile"
            onClick={() => setActiveTab('profile')}
            className={`flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-sky-50/80 text-sky-900 border border-sky-100 shadow-sm shadow-sky-50/50'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
            }`}
          >
            <div className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'profile'
                ? 'bg-gradient-to-tr from-sky-500 to-indigo-500 text-white shadow-sm'
                : 'bg-sky-50 text-sky-600 border border-sky-100/50'
            }`}>
              <UserCircle className="h-4 w-4" strokeWidth={2.5} />
            </div>
            My Profile
          </button>
        </div>
      </nav>

      {/* --- Notification Ribbon --- */}
      {successMessage && (
        <div id="success-banner" className="bg-green-50 border-b border-green-200 text-green-800 px-4 py-2.5 text-center text-sm font-semibold flex items-center justify-center gap-2 animate-fadeIn shadow-sm select-none">
          <CheckCircle className="h-4 w-4 stroke-[2.5] text-green-600" />
          {successMessage}
        </div>
      )}
      {errorMessage && (
        <div id="error-banner" className="bg-red-50 border-b border-red-200 text-red-800 px-4 py-2.5 text-center text-sm font-semibold flex items-center justify-center gap-2 animate-fadeIn shadow-sm select-none">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          {errorMessage}
        </div>
      )}

      {/* --- Main Dashboard Container --- */}
      <main className="flex-grow max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-8">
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
            patients={patients}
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
            onRunPreset={(q) => handleExecuteQuery(undefined, q)}
          />
        )}

        {activeTab === 'profile' && (
          <UserProfileSection
            currentUser={currentUser}
            patients={patients}
            doctors={doctors}
            departments={departments}
            appointments={appointments}
            auditLogs={auditLogs}
            registrations={departmentRegistrations}
            dailyActivities={dailyActivities}
            onAddDepartmentRegistration={handleAddDepartmentRegistration}
            onDeleteDepartmentRegistration={handleDeleteDepartmentRegistration}
            onAddDailyActivity={handleAddDailyActivity}
          />
        )}
      </main>

      {/* --- Main Dashboard Footer --- */}
      <footer className="bg-white border-t border-slate-200 px-4 py-6 text-center text-xs text-slate-500 font-sans space-y-2 mt-auto">
        <p className="font-semibold text-slate-600">CareFlow Health Cloud-V3 Secure Engine Dashboard</p>
        <p className="font-medium text-slate-400">HIPAA Protected Health Information System. All clinical write actions published and linked cryptographically.</p>
      </footer>
    </div>
  </div>
);
}
