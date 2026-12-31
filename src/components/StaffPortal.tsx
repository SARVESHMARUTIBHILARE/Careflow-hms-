/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  BedDouble,
  Building2,
  ClipboardList,
  Clock,
  Download,
  Mail,
  Phone,
  Search,
  Shield,
  UserPlus,
  Users
} from 'lucide-react';
import { AdmissionRecord, Department, Patient, StaffMember } from '../types';
import { getDayOnWebsite, getUserInitials } from '../utils/profileImage';

interface StaffPortalProps {
  staffMembers: StaffMember[];
  departments: Department[];
  patients: Patient[];
  admissions: AdmissionRecord[];
  canViewPatientDetails: boolean;
  onRegisterStaff: (payload: {
    role: 'patient' | 'doctor' | 'staff';
    name: string;
    email: string;
    phone: string;
    department?: string;
    designation?: string;
    shift?: StaffMember['shift'];
    employeeId?: string;
  }) => Promise<boolean>;
}

const SHIFTS: StaffMember['shift'][] = ['Morning', 'Afternoon', 'Night', 'Rotating'];

export default function StaffPortal({
  staffMembers,
  departments,
  patients,
  admissions,
  canViewPatientDetails,
  onRegisterStaff
}: StaffPortalProps) {
  const [subTab, setSubTab] = useState<'roster' | 'register' | 'patients'>('roster');
  const [searchTerm, setSearchTerm] = useState('');
  const [shiftFilter, setShiftFilter] = useState<'All' | StaffMember['shift']>('All');
  const [deptFilter, setDeptFilter] = useState<string>('All');
  const [patientSearch, setPatientSearch] = useState('');

  // Registration form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState(departments[0]?.name || 'Emergency');
  const [designation, setDesignation] = useState('Registered Nurse');
  const [shift, setShift] = useState<StaffMember['shift']>('Morning');
  const [employeeId, setEmployeeId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const deptNames = useMemo(() => {
    const names = new Set<string>(departments.map((d) => d.name));
    staffMembers.forEach((s) => {
      if (s.department) names.add(s.department);
    });
    return Array.from(names);
  }, [departments, staffMembers]);

  const filteredStaff = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return staffMembers.filter((member) => {
      if (shiftFilter !== 'All' && member.shift !== shiftFilter) return false;
      if (deptFilter !== 'All' && member.department !== deptFilter) return false;
      if (!q) return true;
      return (
        member.name.toLowerCase().includes(q) ||
        member.email.toLowerCase().includes(q) ||
        member.department.toLowerCase().includes(q) ||
        member.designation.toLowerCase().includes(q) ||
        member.employeeId.toLowerCase().includes(q)
      );
    });
  }, [staffMembers, shiftFilter, deptFilter, searchTerm]);

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    return patients.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.bloodType.toLowerCase().includes(q)
      );
    });
  }, [patients, patientSearch]);

  const activeAdmissions = useMemo(
    () => admissions.filter((a) => a.status === 'Admitted'),
    [admissions]
  );

  const morningCount = staffMembers.filter((s) => s.shift === 'Morning').length;
  const nightCount = staffMembers.filter((s) => s.shift === 'Night').length;

  const handleSubmitStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setSubmitting(true);
    try {
      const ok = await onRegisterStaff({
        role: 'staff',
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || 'Not provided',
        department: department || 'General Medicine',
        designation: designation.trim() || 'Clinical Support Staff',
        shift,
        employeeId: employeeId.trim() || undefined
      });
      if (ok) {
        setName('');
        setEmail('');
        setPhone('');
        setDesignation('Registered Nurse');
        setEmployeeId('');
        setSubTab('roster');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportStaffCsv = () => {
    const headers = ['Employee ID', 'Name', 'Designation', 'Department', 'Shift', 'Email', 'Phone', 'Status', 'Joined Date'];
    const rows = filteredStaff.map((s) => [
      s.employeeId,
      s.name,
      s.designation,
      s.department,
      s.shift,
      s.email,
      s.phone,
      s.status,
      s.joinedAt ? s.joinedAt.slice(0, 10) : ''
    ]);
    const csv = [
      headers.join(','),
      ...rows.map((r) => r.map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `careflow_staff_roster_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div id="view-staff-portal" className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-teal-50 text-teal-700 border border-teal-100">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">Hospital Staff Portal</h2>
              <p className="text-xs text-slate-500 font-medium">
                Manage nursing & support staff rosters, shift coverage, department onboarding, and ward patient care.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('roster')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              subTab === 'roster'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Staff Roster ({staffMembers.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('register')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'register'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Register Staff
          </button>
          <button
            type="button"
            onClick={() => setSubTab('patients')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'patients'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <BedDouble className="h-3.5 w-3.5" />
            Patient Care ({activeAdmissions.length})
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center gap-3.5">
          <div className="p-3 rounded-xl bg-teal-50 text-teal-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Total Staff</span>
            <span className="text-2xl font-black text-slate-900">{staffMembers.length}</span>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center gap-3.5">
          <div className="p-3 rounded-xl bg-amber-50 text-amber-700">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Morning / Night</span>
            <span className="text-2xl font-black text-slate-900">
              {morningCount} / {nightCount}
            </span>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center gap-3.5">
          <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Departments</span>
            <span className="text-2xl font-black text-slate-900">{deptNames.length}</span>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center gap-3.5">
          <div className="p-3 rounded-xl bg-rose-50 text-rose-600">
            <BedDouble className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Active Admissions</span>
            <span className="text-2xl font-black text-slate-900">{activeAdmissions.length}</span>
          </div>
        </div>
      </div>

      {/* Sub-tab 1: Staff Roster */}
      {subTab === 'roster' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search aria-hidden="true" className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search staff by name, role, ID, email..."
                className="w-full pl-9 pr-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2 items-center">
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none"
              >
                <option value="All">All Departments</option>
                {deptNames.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <select
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value as 'All' | StaffMember['shift'])}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none"
              >
                <option value="All">All Shifts</option>
                {SHIFTS.map((s) => (
                  <option key={s} value={s}>{s} Shift</option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleExportStaffCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-700 text-teal-800 hover:text-white border border-teal-200 text-xs font-bold transition cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {filteredStaff.length === 0 ? (
            <div className="text-center py-10 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs font-semibold text-slate-500">
              No staff members match the current filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStaff.map((member) => (
                <div
                  key={member.id}
                  className="border border-slate-200 rounded-xl p-4 bg-white hover:border-teal-300 transition shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {getUserInitials(member.name)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 truncate">{member.name}</h3>
                        <p className="text-xs text-slate-500 font-medium truncate">{member.designation}</p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                        member.status === 'Active'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {member.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                    <div>
                      <span className="text-[10px] text-slate-600 font-bold uppercase block">Department</span>
                      <span className="font-semibold text-slate-800">{member.department}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-600 font-bold uppercase block">Shift</span>
                      <span className="font-semibold text-teal-700">{member.shift}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-600 font-bold uppercase block">Employee ID</span>
                      <span className="font-mono font-bold text-slate-700">{member.employeeId}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-600 font-bold uppercase block">Tenure</span>
                      <span className="font-semibold text-slate-700">Day {getDayOnWebsite(member.joinedAt)}</span>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs text-slate-600">
                    <div className="flex items-center gap-2 truncate">
                      <Mail className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                      <span className="truncate">{member.email}</span>
                    </div>
                    <div className="flex items-center gap-2 truncate">
                      <Phone className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                      <span>{member.phone}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 2: Register Staff Member */}
      {subTab === 'register' && (
        <form
          onSubmit={handleSubmitStaff}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm max-w-2xl space-y-4"
        >
          <div>
            <h3 className="text-base font-bold text-slate-900">Register New Hospital Staff Member</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Staff details are saved to the CareFlow database and immediately appear in the Staff Roster and Database Portal.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Anita Sharma"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="anita.sharma@careflow.com"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 123-4567"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Employee ID (Optional)</label>
              <input
                type="text"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                placeholder="Auto-generated if blank"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-teal-500 focus:outline-none font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:border-teal-500 focus:outline-none"
              >
                {deptNames.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Designation / Role</label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="Nurse, Lab Technician, Ward Coordinator..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-bold text-slate-700">Assigned Shift</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SHIFTS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setShift(s)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      shift === s
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            <UserPlus aria-hidden="true" className="h-4 w-4" />
            {submitting ? 'Saving Staff Member...' : 'Save Staff Member'}
          </button>
        </form>
      )}

      {/* Sub-tab 3: Patient Care & Admissions */}
      {subTab === 'patients' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          {!canViewPatientDetails ? (
            <div className="p-8 rounded-xl bg-amber-50 border border-amber-200 text-center space-y-2">
              <Shield aria-hidden="true" className="h-7 w-7 text-amber-700 mx-auto" />
              <h3 className="text-sm font-bold text-amber-900">Patient Details Restricted</h3>
              <p className="text-xs text-amber-800 max-w-md mx-auto">
                Detailed patient records and inpatient admissions are restricted to Doctor, Staff, and Administrator accounts.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Active Inpatient Admissions</h3>
                  <p className="text-xs text-slate-500">Current ward assignments and attending physicians.</p>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-lg bg-teal-50 text-teal-700 border border-teal-100">
                  {activeAdmissions.length} Admitted
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="p-3">Patient</th>
                      <th className="p-3">Department</th>
                      <th className="p-3">Room</th>
                      <th className="p-3">Attending Doctor</th>
                      <th className="p-3">Admitted</th>
                      <th className="p-3">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeAdmissions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-slate-500 font-medium">
                          No active inpatient admissions right now.
                        </td>
                      </tr>
                    ) : (
                      activeAdmissions.map((adm) => (
                        <tr key={adm.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-900">{adm.patientName}</td>
                          <td className="p-3 text-slate-700">{adm.department}</td>
                          <td className="p-3 font-mono font-bold text-teal-700">{adm.room}</td>
                          <td className="p-3 text-slate-700">{adm.attendingDoctor}</td>
                          <td className="p-3 font-mono text-slate-500">{adm.admittedDate}</td>
                          <td className="p-3 text-slate-600">{adm.reason}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="pt-2 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">Enrolled Patients ({filteredPatients.length})</h3>
                  <div className="relative w-full sm:w-64">
                    <Search aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={patientSearch}
                      onChange={(e) => setPatientSearch(e.target.value)}
                      placeholder="Filter patients..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-72 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="p-3">ID</th>
                        <th className="p-3">Name</th>
                        <th className="p-3">Age / Gender</th>
                        <th className="p-3">Blood Type</th>
                        <th className="p-3">Phone</th>
                        <th className="p-3">Email</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPatients.slice(0, 50).map((pat) => (
                        <tr key={pat.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                          <td className="p-3 font-mono text-slate-500">{pat.id}</td>
                          <td className="p-3 font-bold text-slate-900">{pat.name}</td>
                          <td className="p-3 text-slate-700">{pat.age} · {pat.gender}</td>
                          <td className="p-3 font-bold text-rose-600">{pat.bloodType}</td>
                          <td className="p-3 text-slate-600">{pat.phone}</td>
                          <td className="p-3 text-slate-600">{pat.email}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
