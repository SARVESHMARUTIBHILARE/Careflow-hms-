/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  Upload,
  User,
  UserPlus
} from 'lucide-react';
import {
  AppUser,
  Appointment,
  AuditLog,
  DailyActivity,
  Department,
  DepartmentRegistration,
  Doctor,
  Patient,
  StaffMember
} from '../types';
import {
  formatDayAndDate,
  getDayOnWebsite,
  getUserInitials,
  readAndResizeProfileImage
} from '../utils/profileImage';

interface UserProfileSectionProps {
  currentUser: AppUser;
  patients: Patient[];
  doctors: Doctor[];
  staffMembers: StaffMember[];
  departments: Department[];
  appointments: Appointment[];
  auditLogs: AuditLog[];
  registrations: DepartmentRegistration[];
  dailyActivities: DailyActivity[];
  onUpdateUserProfile: (payload: {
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
  }) => Promise<boolean>;
  onRegisterRoleRecord: (payload: {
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
  }) => Promise<boolean>;
  onAddDepartmentRegistration: (payload: {
    fullName: string;
    email: string;
    phone: string;
    departmentId: string;
    departmentName: string;
    purpose: string;
    preferredDate: string;
    preferredTime: string;
    notes: string;
  }) => Promise<boolean>;
  onDeleteDepartmentRegistration: (id: string) => Promise<void>;
  onAddDailyActivity: (payload: {
    category: DailyActivity['category'];
    title: string;
    details: string;
  }) => Promise<boolean>;
}

const PURPOSES = [
  'Consultation',
  'Follow-up Visit',
  'Diagnostic Test',
  'Staff Assignment',
  'Resource Request',
  'Training & Onboarding',
  'General Inquiry'
];

const TIME_SLOTS = [
  '09:00 AM',
  '10:00 AM',
  '11:00 AM',
  '12:00 PM',
  '02:00 PM',
  '03:30 PM',
  '05:00 PM'
];

function getInitials(name: string): string {
  return name
    .replace(/^Dr\.\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function isSameDay(iso: string, targetDate: Date): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === targetDate.getFullYear() &&
    d.getMonth() === targetDate.getMonth() &&
    d.getDate() === targetDate.getDate()
  );
}

export default function UserProfileSection({
  currentUser,
  patients,
  doctors,
  staffMembers,
  departments,
  appointments,
  auditLogs,
  registrations,
  dailyActivities,
  onUpdateUserProfile,
  onRegisterRoleRecord,
  onAddDepartmentRegistration,
  onDeleteDepartmentRegistration,
  onAddDailyActivity
}: UserProfileSectionProps) {
  const [activeSubTab, setActiveSubTab] = useState<'register' | 'departments' | 'activities' | 'overview'>('register');
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');

  // Resolve linked contact details
  const linkedDoctor = useMemo(
    () => (currentUser.doctorId ? doctors.find((d) => d.id === currentUser.doctorId) : null),
    [currentUser.doctorId, doctors]
  );
  const linkedPatient = useMemo(
    () => (currentUser.patientId ? patients.find((p) => p.id === currentUser.patientId) : null),
    [currentUser.patientId, patients]
  );
  const linkedStaff = useMemo(
    () => (currentUser.staffId ? staffMembers.find((s) => s.id === currentUser.staffId) : null),
    [currentUser.staffId, staffMembers]
  );

  const userEmail =
    currentUser.email ||
    linkedDoctor?.email ||
    linkedPatient?.email ||
    linkedStaff?.email ||
    (currentUser.id === 'u-admin'
      ? 'admin@careflow.com'
      : currentUser.id === 'u-director'
      ? 'director@careflow.com'
      : `${currentUser.username}@careflow.com`);
  const userPhone =
    currentUser.phone ||
    (linkedPatient?.phone && linkedPatient.phone !== 'Not provided' ? linkedPatient.phone : '') ||
    (linkedStaff?.phone && linkedStaff.phone !== 'Not provided' ? linkedStaff.phone : '');

  const dayOnWebsite = getDayOnWebsite(currentUser.joinedAt);
  const todayLabel = formatDayAndDate();
  const joinedLabel = formatDayAndDate(currentUser.joinedAt);
  const activeDaysCount = Math.max(1, Array.isArray(currentUser.activeDays) ? currentUser.activeDays.length : 1);

  const todayIso = new Date().toISOString().split('T')[0];

  // Role Registration / Profile Details Form State
  const isAdmin = currentUser.role === 'admin';
  const [regTargetRole, setRegTargetRole] = useState<'patient' | 'doctor' | 'staff'>(
    currentUser.role === 'doctor' ? 'doctor' : currentUser.role === 'staff' ? 'staff' : 'patient'
  );
  const [regFullName, setRegFullName] = useState(currentUser.name);
  const [regEmail, setRegEmail] = useState(userEmail);
  const [regPhone, setRegPhone] = useState(userPhone);
  const [regAge, setRegAge] = useState(String(linkedPatient?.age || 30));
  const [regGender, setRegGender] = useState(linkedPatient?.gender || 'Other');
  const [regBloodType, setRegBloodType] = useState(linkedPatient?.bloodType || 'O+');
  const [regAllergies, setRegAllergies] = useState((linkedPatient?.allergies || []).join(', '));
  const [regDepartment, setRegDepartment] = useState(
    linkedDoctor?.department || linkedStaff?.department || currentUser.department || departments[0]?.name || 'General Medicine'
  );
  const [regSpecialization, setRegSpecialization] = useState(
    linkedDoctor?.specialization || currentUser.specialization || 'General Practice'
  );
  const [regDesignation, setRegDesignation] = useState(
    linkedStaff?.designation || currentUser.title || 'Clinical Support Staff'
  );
  const [regShift, setRegShift] = useState<StaffMember['shift']>(linkedStaff?.shift || 'Morning');
  const [regEmployeeId, setRegEmployeeId] = useState(linkedStaff?.employeeId || '');
  const [savingRoleProfile, setSavingRoleProfile] = useState(false);
  const [roleFormError, setRoleFormError] = useState('');

  // Department registration form state
  const [fullName, setFullName] = useState(currentUser.name);
  const [email, setEmail] = useState(userEmail);
  const [phone, setPhone] = useState(userPhone);
  const [departmentId, setDepartmentId] = useState(departments[0]?.id || '');
  const [purpose, setPurpose] = useState(PURPOSES[0]);
  const [preferredDate, setPreferredDate] = useState(todayIso);
  const [preferredTime, setPreferredTime] = useState('10:00 AM');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setFullName(currentUser.name);
    setEmail(userEmail);
    setPhone(userPhone);
    setRegFullName(currentUser.name);
    setRegEmail(userEmail);
    setRegPhone(userPhone);
    if (currentUser.role === 'doctor') setRegTargetRole('doctor');
    else if (currentUser.role === 'staff') setRegTargetRole('staff');
    else if (currentUser.role === 'patient') setRegTargetRole('patient');
  }, [currentUser.id, currentUser.name, currentUser.role, userEmail, userPhone]);

  useEffect(() => {
    if (!departmentId && departments.length > 0) {
      setDepartmentId(departments[0].id);
    }
  }, [departmentId, departments]);

  const [submittingReg, setSubmittingReg] = useState(false);
  const [formError, setFormError] = useState('');
  const [deptSearch, setDeptSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Daily activity form state
  const [activityCategory, setActivityCategory] = useState<DailyActivity['category']>('Note');
  const [activityTitle, setActivityTitle] = useState('');
  const [activityDetails, setActivityDetails] = useState('');
  const [submittingActivity, setSubmittingActivity] = useState(false);
  const [activityError, setActivityError] = useState('');
  const [activityDateFilter, setActivityDateFilter] = useState<'all' | 'today'>('all');
  const [activityCategoryFilter, setActivityCategoryFilter] = useState<'All' | DailyActivity['category']>('All');

  // Filter records belonging to current user (Admin sees all)
  const visibleRegistrations = useMemo(() => {
    const base =
      currentUser.role === 'admin'
        ? registrations
        : registrations.filter(
            (r) =>
              r.userId === currentUser.id ||
              r.email.toLowerCase() === userEmail.toLowerCase()
          );
    const q = deptSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.departmentName.toLowerCase().includes(q) ||
        r.fullName.toLowerCase().includes(q) ||
        r.purpose.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q)
    );
  }, [currentUser.id, currentUser.role, deptSearch, registrations, userEmail]);

  const userAppointments = useMemo(() => {
    if (currentUser.role === 'admin') return appointments;
    if (currentUser.patientId) return appointments.filter((a) => a.patientId === currentUser.patientId);
    if (currentUser.doctorId) return appointments.filter((a) => a.doctorId === currentUser.doctorId);
    return [];
  }, [appointments, currentUser.doctorId, currentUser.patientId, currentUser.role]);

  // Unified timeline of daily activities
  const combinedActivities = useMemo(() => {
    const items: DailyActivity[] = [];

    // Explicit logged daily activities
    for (const act of dailyActivities) {
      if (
        currentUser.role === 'admin' ||
        act.userId === currentUser.id ||
        act.userName.toLowerCase() === currentUser.name.toLowerCase()
      ) {
        items.push(act);
      }
    }

    // Department registrations not already represented by an explicit activity entry
    const loggedTitles = new Set(items.map((i) => `${i.category}:${i.title}:${i.timestamp.slice(0, 16)}`));
    for (const reg of registrations) {
      if (
        currentUser.role !== 'admin' &&
        reg.userId !== currentUser.id &&
        reg.email.toLowerCase() !== userEmail.toLowerCase()
      ) {
        continue;
      }
      const title = `Registered for ${reg.departmentName}`;
      const key = `Department:${title}:${reg.createdAt.slice(0, 16)}`;
      if (!loggedTitles.has(key)) {
        items.push({
          id: `reg-act-${reg.id}`,
          userId: reg.userId,
          userName: reg.fullName,
          category: 'Department',
          title,
          details: `${reg.purpose} — ${reg.preferredDate} at ${reg.preferredTime}${reg.notes ? ` (${reg.notes})` : ''}`,
          timestamp: reg.createdAt
        });
      }
    }

    // User's appointments
    for (const apt of userAppointments.slice(0, 12)) {
      items.push({
        id: `apt-act-${apt.id}`,
        userId: apt.patientId,
        userName: apt.patientName,
        category: 'Appointment',
        title: `${apt.department} Appointment (${apt.status})`,
        details: `${apt.doctorName} on ${apt.date} at ${apt.time} — ${apt.reason}`,
        timestamp: apt.requestTimestamp || `${apt.date}T09:00:00.000Z`
      });
    }

    // Matching audit logs
    const matchingLogs =
      currentUser.role === 'admin'
        ? auditLogs.slice(-15)
        : auditLogs.filter((l) => l.user.toLowerCase().includes(currentUser.name.toLowerCase())).slice(-10);

    for (const log of matchingLogs) {
      if (log.action === 'DEPARTMENT_REGISTRATION' || log.action === 'DAILY_ACTIVITY_LOG') continue;
      items.push({
        id: `log-act-${log.id}`,
        userId: currentUser.id,
        userName: log.user,
        category: 'Account',
        title: log.action.replace(/_/g, ' '),
        details: log.details,
        timestamp: log.timestamp
      });
    }

    items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    const today = new Date();
    return items.filter((item) => {
      if (activityCategoryFilter !== 'All' && item.category !== activityCategoryFilter) return false;
      if (activityDateFilter === 'today' && !isSameDay(item.timestamp, today)) return false;
      return true;
    });
  }, [
    activityCategoryFilter,
    activityDateFilter,
    auditLogs,
    currentUser.id,
    currentUser.name,
    currentUser.role,
    dailyActivities,
    registrations,
    userAppointments,
    userEmail
  ]);

  const todayActivityCount = useMemo(() => {
    const today = new Date();
    const explicitToday = dailyActivities.filter(
      (a) =>
        isSameDay(a.timestamp, today) &&
        (currentUser.role === 'admin' || a.userId === currentUser.id)
    ).length;
    const regsToday = registrations.filter(
      (r) =>
        isSameDay(r.createdAt, today) &&
        (currentUser.role === 'admin' || r.userId === currentUser.id)
    ).length;
    return explicitToday + regsToday;
  }, [currentUser.id, currentUser.role, dailyActivities, registrations]);

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const resolvedDept = departments.find((d) => d.id === departmentId) || departments[0];
    if (!fullName.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!resolvedDept) {
      setFormError('Please select a department.');
      return;
    }

    setSubmittingReg(true);
    try {
      const ok = await onAddDepartmentRegistration({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        departmentId: resolvedDept.id,
        departmentName: resolvedDept.name,
        purpose,
        preferredDate,
        preferredTime,
        notes: notes.trim()
      });
      if (ok) {
        setNotes('');
      }
    } finally {
      setSubmittingReg(false);
    }
  };

  const handleSubmitActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setActivityError('');
    if (!activityTitle.trim()) {
      setActivityError('Please enter an activity title.');
      return;
    }
    setSubmittingActivity(true);
    try {
      const ok = await onAddDailyActivity({
        category: activityCategory,
        title: activityTitle.trim(),
        details: activityDetails.trim()
      });
      if (ok) {
        setActivityTitle('');
        setActivityDetails('');
      }
    } finally {
      setSubmittingActivity(false);
    }
  };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    setUploadingPhoto(true);
    try {
      const dataUrl = await readAndResizeProfileImage(file, 256);
      await onUpdateUserProfile({ avatarUrl: dataUrl });
    } catch (err: any) {
      setPhotoError(err?.message || 'Could not upload photo.');
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoError('');
    setUploadingPhoto(true);
    try {
      await onUpdateUserProfile({ removeAvatar: true });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRoleRegistrationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoleFormError('');
    if (!regFullName.trim() || !regEmail.trim()) {
      setRoleFormError('Full name and email address are required.');
      return;
    }

    setSavingRoleProfile(true);
    try {
      if (isAdmin) {
        await onRegisterRoleRecord({
          role: regTargetRole,
          name: regFullName.trim(),
          email: regEmail.trim(),
          phone: regPhone.trim(),
          age: Number(regAge) || 30,
          gender: regGender,
          bloodType: regBloodType,
          allergies: regAllergies,
          department: regDepartment,
          specialization: regSpecialization,
          designation: regDesignation,
          shift: regShift,
          employeeId: regEmployeeId
        });
      } else {
        await onUpdateUserProfile({
          name: regFullName.trim(),
          email: regEmail.trim(),
          phone: regPhone.trim(),
          department: currentUser.role === 'patient' ? undefined : regDepartment,
          specialization: currentUser.role === 'doctor' ? regSpecialization : undefined,
          title:
            currentUser.role === 'doctor'
              ? regSpecialization
              : currentUser.role === 'staff'
              ? regDesignation
              : currentUser.title,
          patientDetails:
            currentUser.role === 'patient'
              ? {
                  age: Number(regAge) || 30,
                  gender: regGender,
                  bloodType: regBloodType,
                  allergies: regAllergies.split(',').map((a) => a.trim()).filter(Boolean)
                }
              : undefined,
          doctorDetails:
            currentUser.role === 'doctor'
              ? { availability: linkedDoctor?.availability || ['Monday', 'Wednesday', 'Friday'] }
              : undefined,
          staffDetails:
            currentUser.role === 'staff'
              ? {
                  designation: regDesignation,
                  shift: regShift,
                  employeeId: regEmployeeId || linkedStaff?.employeeId || `EMP-${Math.floor(100 + Math.random() * 900)}`
                }
              : undefined
        });
      }
    } finally {
      setSavingRoleProfile(false);
    }
  };

  const roleLabel =
    currentUser.role === 'admin'
      ? 'Administrator'
      : currentUser.role === 'director'
      ? 'Hospital Director'
      : currentUser.role === 'doctor'
      ? 'Doctor'
      : currentUser.role === 'staff'
      ? 'Staff Member'
      : 'Patient';

  return (
    <div id="view-profile" className="space-y-6">
      {/* Profile Summary Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  className="h-20 w-20 rounded-2xl object-cover border-2 border-indigo-100 shadow-sm"
                />
              ) : (
                <div className="h-20 w-20 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-2xl font-bold">
                  {getUserInitials(currentUser.name)}
                </div>
              )}
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={uploadingPhoto}
                aria-label="Upload profile photo"
                className="absolute -bottom-1.5 -right-1.5 h-8 w-8 rounded-full bg-white border border-slate-200 shadow-sm hover:bg-indigo-50 text-indigo-700 flex items-center justify-center cursor-pointer disabled:opacity-50"
                title="Upload profile photo"
              >
                <Camera aria-hidden="true" className="h-4 w-4" />
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handlePhotoSelected}
                className="hidden"
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900 truncate">{currentUser.name}</h2>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100">
                  {roleLabel}
                </span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Day {dayOnWebsite} on CareFlow
                </span>
              </div>
              <p className="text-sm text-slate-600">{currentUser.title}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  {userEmail}
                </span>
                {userPhone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {userPhone}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  Joined {joinedLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold cursor-pointer transition disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingPhoto ? 'Saving…' : currentUser.avatarUrl ? 'Change Photo' : 'Upload Photo'}
                </button>
                {currentUser.avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    disabled={uploadingPhoto}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 text-xs font-semibold cursor-pointer transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
                {photoError && <span className="text-xs font-medium text-rose-600">{photoError}</span>}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-3 text-center">
              <div className="text-lg font-bold text-indigo-700">Day {dayOnWebsite}</div>
              <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap">{activeDaysCount} active {activeDaysCount === 1 ? 'day' : 'days'}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-3 text-center">
              <div className="text-lg font-bold text-slate-900">{visibleRegistrations.length}</div>
              <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap">Dept. Regs</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-3 text-center">
              <div className="text-lg font-bold text-slate-900">{todayActivityCount}</div>
              <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap">Today Logged</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-3 text-center">
              <div className="text-lg font-bold text-slate-900">{userAppointments.length}</div>
              <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap">Appointments</div>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('register')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
              activeSubTab === 'register'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200'
            }`}
          >
            <UserPlus className="h-4 w-4" />
            {isAdmin ? 'Patient / Doctor / Staff Registration' : 'My Role Details'}
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('departments')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
              activeSubTab === 'departments'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200'
            }`}
          >
            <Building2 className="h-4 w-4" />
            Department Registration
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('activities')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
              activeSubTab === 'activities'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200'
            }`}
          >
            <Activity className="h-4 w-4" />
            Daily Activities
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('overview')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
              activeSubTab === 'overview'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200'
            }`}
          >
            <User className="h-4 w-4" />
            Profile Details
          </button>
        </div>
      </div>

      {/* TAB 0: Patient / Doctor / Staff Role Registration */}
      {activeSubTab === 'register' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleRoleRegistrationSubmit}
            className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {isAdmin ? 'Register Patient, Doctor, or Staff' : `Update Your ${roleLabel} Registration Details`}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAdmin
                  ? 'Add a new patient, doctor, or staff member record directly into the website registry.'
                  : 'Keep your own profile information accurate and up to date. Only you (and hospital administrators) can manage your profile.'}
              </p>
            </div>

            {isAdmin && (
              <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                {(['patient', 'doctor', 'staff'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRegTargetRole(r)}
                    className={`py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer transition ${
                      regTargetRole === r ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}

            {roleFormError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {roleFormError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Phone Number</label>
              <input
                type="tel"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            {(isAdmin ? regTargetRole : currentUser.role) === 'patient' && (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Age</label>
                    <input
                      type="number"
                      min="1"
                      max="125"
                      value={regAge}
                      onChange={(e) => setRegAge(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Gender</label>
                    <select
                      value={regGender}
                      onChange={(e) => setRegGender(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Blood Type</label>
                    <select
                      value={regBloodType}
                      onChange={(e) => setRegBloodType(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:border-indigo-500"
                    >
                      {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bt) => (
                        <option key={bt} value={bt}>{bt}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Allergies (comma-separated)</label>
                  <input
                    type="text"
                    value={regAllergies}
                    onChange={(e) => setRegAllergies(e.target.value)}
                    placeholder="Penicillin, Peanuts, None"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </>
            )}

            {(isAdmin ? regTargetRole : currentUser.role) === 'doctor' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Department</label>
                  <select
                    value={regDepartment}
                    onChange={(e) => setRegDepartment(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:border-indigo-500"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>{d.name}</option>
                    ))}
                    <option value="General Medicine">General Medicine</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Specialization</label>
                  <input
                    type="text"
                    value={regSpecialization}
                    onChange={(e) => setRegSpecialization(e.target.value)}
                    placeholder="Cardiology, Pediatrics..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            )}

            {(isAdmin ? regTargetRole : currentUser.role) === 'staff' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Department</label>
                  <select
                    value={regDepartment}
                    onChange={(e) => setRegDepartment(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:border-indigo-500"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>{d.name}</option>
                    ))}
                    <option value="General Medicine">General Medicine</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Designation</label>
                  <input
                    type="text"
                    value={regDesignation}
                    onChange={(e) => setRegDesignation(e.target.value)}
                    placeholder="Nurse, Lab Tech, Coordinator..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Shift</label>
                  <select
                    value={regShift}
                    onChange={(e) => setRegShift(e.target.value as StaffMember['shift'])}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:border-indigo-500"
                  >
                    {(['Morning', 'Afternoon', 'Night', 'Rotating'] as const).map((sh) => (
                      <option key={sh} value={sh}>{sh}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Employee ID</label>
                  <input
                    type="text"
                    value={regEmployeeId}
                    onChange={(e) => setRegEmployeeId(e.target.value)}
                    placeholder="EMP-204"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={savingRoleProfile}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {savingRoleProfile
                ? 'Saving…'
                : isAdmin
                ? `Register ${regTargetRole.charAt(0).toUpperCase() + regTargetRole.slice(1)}`
                : 'Save My Profile Details'}
            </button>
          </form>

          {/* Right Panel: Your Day on CareFlow + Staff/Role Directory (for Admin) */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">Your Days on CareFlow</h3>
                <span className="text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-lg">
                  Day {dayOnWebsite}
                </span>
              </div>
              <dl className="divide-y divide-slate-100 text-sm">
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Today</dt>
                  <dd className="font-semibold text-slate-900 text-right">{todayLabel}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Member Since</dt>
                  <dd className="font-semibold text-slate-900 text-right">{joinedLabel}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Days Active on Website</dt>
                  <dd className="font-semibold text-emerald-700 text-right">
                    {activeDaysCount} {activeDaysCount === 1 ? 'day' : 'days'}
                  </dd>
                </div>
              </dl>
              {Array.isArray(currentUser.activeDays) && currentUser.activeDays.length > 0 && (
                <div className="pt-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block mb-2">
                    Recent Active Days
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {currentUser.activeDays.slice(-7).reverse().map((day) => (
                      <span
                        key={day}
                        className="text-xs font-medium px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200"
                      >
                        {day}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {(isAdmin || currentUser.role === 'director') && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
                <h3 className="text-base font-bold text-slate-900">
                  Registered Staff Directory ({staffMembers.length})
                </h3>
                <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {staffMembers.map((member) => (
                    <div key={member.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{member.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {member.designation} · {member.department} · {member.shift} shift
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                        {member.employeeId}
                      </span>
                    </div>
                  ))}
                  {staffMembers.length === 0 && (
                    <p className="text-xs text-slate-600 py-4">No staff members registered yet.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: Department Registration */}
      {activeSubTab === 'departments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Registration Form */}
          <form
            onSubmit={handleSubmitRegistration}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-slate-900">Register in a Department</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter your details for any hospital department. Submissions are saved persistently in this website and added to your daily activity log.
              </p>
            </div>

            {formError && (
              <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 block">Department</label>
              <select
                value={departmentId || departments[0]?.id || ''}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name} ({dept.code}) — {dept.status}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Enter full name"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="+1 (555) 000-0000"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 block">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="name@example.com"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 block">Purpose</label>
              <select
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {PURPOSES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">Preferred Date</label>
                <input
                  type="date"
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">Preferred Time</label>
                <select
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 block">Details / Notes</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add symptoms, department requirements, shift notes, or request details..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submittingReg || departments.length === 0}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold py-2.5 px-4 rounded-lg transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {submittingReg ? 'Saving...' : 'Save Department Registration'}
            </button>
          </form>

          {/* Stored Department Registrations List */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Saved Department Registrations</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {currentUser.role === 'admin'
                    ? 'Showing all department entries stored in this website.'
                    : 'Your submitted department entries saved in this website.'}
                </p>
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={deptSearch}
                  onChange={(e) => setDeptSearch(e.target.value)}
                  placeholder="Search entries..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                />
              </div>
            </div>

            {visibleRegistrations.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-xl p-10 text-center space-y-1.5">
                <Building2 className="h-8 w-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">No department registrations yet</p>
                <p className="text-xs text-slate-500">
                  Fill out the form on the left to register details for any department.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {visibleRegistrations.map((reg) => (
                  <div
                    key={reg.id}
                    className="border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{reg.departmentName}</span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                            {reg.status}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-slate-600">
                          {reg.fullName} · {reg.purpose}
                        </p>
                      </div>

                      {confirmDeleteId === reg.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteDepartmentRegistration(reg.id);
                              setConfirmDeleteId(null);
                            }}
                            className="text-xs font-semibold px-2.5 py-1 rounded-md bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                          >
                            Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-xs font-semibold px-2 py-1 rounded-md bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(reg.id)}
                          aria-label={`Remove registration for ${reg.departmentName}`}
                          className="text-slate-600 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                          title="Remove registration"
                        >
                          <Trash2 aria-hidden="true" className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {reg.notes && (
                      <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                        {reg.notes}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {reg.preferredDate}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {reg.preferredTime}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        {reg.email}
                      </span>
                      {reg.phone && reg.phone !== 'Not provided' && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {reg.phone}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Daily Activities */}
      {activeSubTab === 'activities' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Quick Log Form */}
          <form
            onSubmit={handleSubmitActivity}
            className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-slate-900">Log Daily Activity</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Record your daily tasks, visits, check-ins, or notes directly to your profile timeline.
              </p>
            </div>

            {activityError && (
              <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {activityError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 block">Category</label>
              <select
                value={activityCategory}
                onChange={(e) => setActivityCategory(e.target.value as DailyActivity['category'])}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="Note">Personal Note</option>
                <option value="Department">Department Activity</option>
                <option value="Appointment">Appointment</option>
                <option value="Clinical">Clinical Task</option>
                <option value="Account">Account Action</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 block">Activity Title</label>
              <input
                type="text"
                value={activityTitle}
                onChange={(e) => setActivityTitle(e.target.value)}
                required
                placeholder="e.g., Completed morning rounds"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 block">Details</label>
              <textarea
                rows={3}
                value={activityDetails}
                onChange={(e) => setActivityDetails(e.target.value)}
                placeholder="Optional notes or outcomes..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submittingActivity}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold py-2.5 px-4 rounded-lg transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submittingActivity ? 'Saving...' : 'Save Daily Activity'}
            </button>
          </form>

          {/* Activity Timeline */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Daily Activity Timeline</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Department registrations, appointments, account actions, and logged notes.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={activityDateFilter}
                  onChange={(e) => setActivityDateFilter(e.target.value as 'all' | 'today')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="all">All Dates</option>
                  <option value="today">Today Only</option>
                </select>
                <select
                  value={activityCategoryFilter}
                  onChange={(e) =>
                    setActivityCategoryFilter(e.target.value as 'All' | DailyActivity['category'])
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="All">All Types</option>
                  <option value="Department">Department</option>
                  <option value="Appointment">Appointment</option>
                  <option value="Clinical">Clinical</option>
                  <option value="Note">Note</option>
                  <option value="Account">Account</option>
                </select>
              </div>
            </div>

            {combinedActivities.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-xl p-10 text-center space-y-1.5">
                <FileText className="h-8 w-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">No activities found</p>
                <p className="text-xs text-slate-500">
                  Log an activity on the left or register in a department to populate your timeline.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {combinedActivities.map((item) => (
                  <div key={item.id} className="py-3.5 flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          {item.category}
                        </span>
                      </div>
                      {item.details && <p className="text-xs text-slate-600">{item.details}</p>}
                    </div>
                    <span className="text-[11px] text-slate-600 whitespace-nowrap shrink-0">
                      {formatDateTime(item.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Profile Details */}
      {activeSubTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900">Account Information</h3>
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Full Name</dt>
                <dd className="font-semibold text-slate-900 text-right">{currentUser.name}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Username</dt>
                <dd className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                  {currentUser.username}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-medium text-slate-800 text-right">{userEmail}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Role</dt>
                <dd className="font-semibold text-slate-900 text-right">{roleLabel}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Title</dt>
                <dd className="font-medium text-slate-800 text-right">{currentUser.title}</dd>
              </div>
              {linkedDoctor && (
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Primary Department</dt>
                  <dd className="font-semibold text-slate-900 text-right">
                    {linkedDoctor.department}
                  </dd>
                </div>
              )}
              {linkedPatient && (
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Blood Type</dt>
                  <dd className="font-semibold text-slate-900 text-right">
                    {linkedPatient.bloodType}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900">Available Hospital Departments</h3>
            <div className="divide-y divide-slate-100">
              {departments.map((dept) => {
                const isRegistered = visibleRegistrations.some(
                  (r) => r.departmentId === dept.id || r.departmentName === dept.name
                );
                return (
                  <div key={dept.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {dept.name}{' '}
                        <span className="text-xs font-normal text-slate-600">({dept.code})</span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {dept.bedsOccupied}/{dept.bedsAllocated} beds · {dept.staffCount} staff
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDepartmentId(dept.id);
                        setActiveSubTab('departments');
                      }}
                      className={`text-xs font-semibold px-3 py-1.5 rounded-lg shrink-0 cursor-pointer transition ${
                        isRegistered
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100'
                      }`}
                    >
                      {isRegistered ? 'Registered' : 'Register'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
