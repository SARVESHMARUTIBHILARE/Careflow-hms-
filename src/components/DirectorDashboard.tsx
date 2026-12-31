/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  BedDouble,
  DollarSign,
  Plus,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  Wallet
} from 'lucide-react';
import {
  AdmissionRecord,
  Department,
  Doctor,
  FinancialEntry,
  Patient,
  ResignationRecord,
  StaffMember
} from '../types';

interface DirectorDashboardProps {
  departments: Department[];
  patients: Patient[];
  doctors: Doctor[];
  staffMembers: StaffMember[];
  admissions: AdmissionRecord[];
  resignations: ResignationRecord[];
  financialEntries: FinancialEntry[];
  onAddAdmission: (payload: {
    patientName: string;
    department: string;
    room: string;
    admittedDate: string;
    reason: string;
    attendingDoctor: string;
  }) => Promise<boolean>;
  onToggleAdmissionStatus: (id: string, nextStatus: 'Admitted' | 'Discharged') => Promise<void>;
  onAddResignation: (payload: {
    personName: string;
    role: 'Doctor' | 'Staff' | 'Other';
    department: string;
    resignationDate: string;
    reason: string;
    status: 'Resigned' | 'Notice Period';
  }) => Promise<boolean>;
  onAddFinancialEntry: (payload: {
    date: string;
    type: 'Revenue' | 'Expense';
    category: string;
    department: string;
    description: string;
    amount: number;
    status: 'Cleared' | 'Pending';
  }) => Promise<boolean>;
  onDeleteFinancialEntry: (id: string) => Promise<void>;
}

const CHART_COLORS = ['#4338ca', '#047857', '#b45309', '#be123c', '#0369a1', '#6d28d9'];

function formatCurrency(value: number): string {
  return `$${Math.round(value).toLocaleString()}`;
}

export default function DirectorDashboard({
  departments,
  patients,
  doctors,
  staffMembers,
  admissions,
  resignations,
  financialEntries,
  onAddAdmission,
  onToggleAdmissionStatus,
  onAddResignation,
  onAddFinancialEntry,
  onDeleteFinancialEntry
}: DirectorDashboardProps) {
  const [subTab, setSubTab] = useState<'overview' | 'admissions' | 'resignations' | 'financials'>('overview');
  const todayIso = new Date().toISOString().split('T')[0];

  // Admission form
  const [admName, setAdmName] = useState('');
  const [admDept, setAdmDept] = useState(departments[0]?.name || 'Cardiology');
  const [admRoom, setAdmRoom] = useState('');
  const [admDate, setAdmDate] = useState(todayIso);
  const [admDoctor, setAdmDoctor] = useState(doctors[0]?.name || '');
  const [admReason, setAdmReason] = useState('');
  const [admSubmitting, setAdmSubmitting] = useState(false);

  // Resignation form
  const [resName, setResName] = useState('');
  const [resRole, setResRole] = useState<'Doctor' | 'Staff' | 'Other'>('Staff');
  const [resDept, setResDept] = useState(departments[0]?.name || 'Emergency');
  const [resDate, setResDate] = useState(todayIso);
  const [resReason, setResReason] = useState('');
  const [resStatus, setResStatus] = useState<'Resigned' | 'Notice Period'>('Resigned');
  const [resSubmitting, setResSubmitting] = useState(false);

  // Financial form
  const [finDate, setFinDate] = useState(todayIso);
  const [finType, setFinType] = useState<'Revenue' | 'Expense'>('Revenue');
  const [finCategory, setFinCategory] = useState('Patient Billing');
  const [finDept, setFinDept] = useState('Hospital-Wide');
  const [finDesc, setFinDesc] = useState('');
  const [finAmount, setFinAmount] = useState('');
  const [finStatus, setFinStatus] = useState<'Cleared' | 'Pending'>('Cleared');
  const [finSubmitting, setFinSubmitting] = useState(false);
  const [finFilter, setFinFilter] = useState<'All' | 'Revenue' | 'Expense'>('All');

  const summary = useMemo(() => {
    const currentlyAdmitted = admissions.filter((a) => a.status === 'Admitted').length;
    const totalDischarged = admissions.filter((a) => a.status === 'Discharged').length;
    const totalResigned = resignations.filter((r) => r.status === 'Resigned').length;
    const noticePeriodCount = resignations.filter((r) => r.status === 'Notice Period').length;
    const totalRevenue = financialEntries
      .filter((f) => f.type === 'Revenue')
      .reduce((sum, f) => sum + Number(f.amount || 0), 0);
    const totalExpense = financialEntries
      .filter((f) => f.type === 'Expense')
      .reduce((sum, f) => sum + Number(f.amount || 0), 0);
    const pendingAmount = financialEntries
      .filter((f) => f.status === 'Pending')
      .reduce((sum, f) => sum + Number(f.amount || 0), 0);
    const departmentBudgets = departments.reduce((sum, d) => sum + Number(d.budget || 0), 0);

    return {
      currentlyAdmitted,
      totalDischarged,
      totalResigned,
      noticePeriodCount,
      totalRevenue,
      totalExpense,
      netBalance: totalRevenue - totalExpense,
      pendingAmount,
      departmentBudgets,
      activeStaffTotal: doctors.length + staffMembers.filter((s) => s.status !== 'Resigned').length
    };
  }, [admissions, departments, doctors.length, financialEntries, resignations, staffMembers]);

  const deptFinanceChart = useMemo(() => {
    const map = new Map<string, { department: string; Revenue: number; Expense: number; Budget: number }>();
    for (const d of departments) {
      map.set(d.name, { department: d.name, Revenue: 0, Expense: 0, Budget: Math.round((d.budget || 0) / 1000) });
    }
    for (const f of financialEntries) {
      const existing = map.get(f.department) || { department: f.department, Revenue: 0, Expense: 0, Budget: 0 };
      if (f.type === 'Revenue') existing.Revenue += f.amount;
      else existing.Expense += f.amount;
      map.set(f.department, existing);
    }
    return Array.from(map.values())
      .slice(0, 8)
      .map((item) => ({
        department: item.department.length > 12 ? `${item.department.slice(0, 12)}…` : item.department,
        Revenue: Math.round(item.Revenue),
        Expense: Math.round(item.Expense)
      }));
  }, [departments, financialEntries]);

  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    for (const f of financialEntries) {
      const label = `${f.type}: ${f.category}`;
      totals.set(label, (totals.get(label) || 0) + Number(f.amount || 0));
    }
    return Array.from(totals.entries()).map(([name, value]) => ({ name, value: Math.round(value) }));
  }, [financialEntries]);

  const filteredFinancials = useMemo(
    () => (finFilter === 'All' ? financialEntries : financialEntries.filter((f) => f.type === finFilter)),
    [finFilter, financialEntries]
  );

  const handleAdmissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!admName.trim() || !admDept.trim()) return;
    setAdmSubmitting(true);
    const ok = await onAddAdmission({
      patientName: admName.trim(),
      department: admDept,
      room: admRoom.trim() || 'TBD',
      admittedDate: admDate,
      reason: admReason.trim() || 'Inpatient observation',
      attendingDoctor: admDoctor
    });
    setAdmSubmitting(false);
    if (ok) {
      setAdmName('');
      setAdmRoom('');
      setAdmReason('');
    }
  };

  const handleResignationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resName.trim() || !resDept.trim()) return;
    setResSubmitting(true);
    const ok = await onAddResignation({
      personName: resName.trim(),
      role: resRole,
      department: resDept,
      resignationDate: resDate,
      reason: resReason.trim() || 'Personal reasons',
      status: resStatus
    });
    setResSubmitting(false);
    if (ok) {
      setResName('');
      setResReason('');
    }
  };

  const handleFinancialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(finAmount);
    if (!finDesc.trim() || !Number.isFinite(numeric) || numeric <= 0) return;
    setFinSubmitting(true);
    const ok = await onAddFinancialEntry({
      date: finDate,
      type: finType,
      category: finCategory,
      department: finDept,
      description: finDesc.trim(),
      amount: numeric,
      status: finStatus
    });
    setFinSubmitting(false);
    if (ok) {
      setFinDesc('');
      setFinAmount('');
    }
  };

  return (
    <div id="view-director" className="space-y-6 animate-fadeIn">
      {/* Executive Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Director Executive Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Track hospital admissions, staff resignations, headcount, and complete financial performance.
          </p>
        </div>

        <div className="inline-flex items-center flex-wrap gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
          {([
            ['overview', 'Executive Summary'],
            ['admissions', `Admitted (${summary.currentlyAdmitted})`],
            ['resignations', `Resigned (${summary.totalResigned})`],
            ['financials', 'Financial Ledger']
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                subTab === key
                  ? 'bg-white text-indigo-700 shadow-sm border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-start justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">People Admitted</span>
            <span className="text-3xl font-extrabold text-slate-900 block mt-1">{summary.currentlyAdmitted}</span>
            <span className="text-xs text-slate-500 mt-1 block">{summary.totalDischarged} discharged · {patients.length} registered</span>
          </div>
          <div className="p-3 rounded-xl bg-sky-50 text-sky-700">
            <BedDouble aria-hidden="true" className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-start justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">People Resigned</span>
            <span className="text-3xl font-extrabold text-slate-900 block mt-1">{summary.totalResigned}</span>
            <span className="text-xs text-amber-700 font-medium mt-1 block">{summary.noticePeriodCount} serving notice period</span>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 text-rose-700">
            <UserMinus aria-hidden="true" className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-start justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Active Workforce</span>
            <span className="text-3xl font-extrabold text-slate-900 block mt-1">{summary.activeStaffTotal}</span>
            <span className="text-xs text-slate-500 mt-1 block">{doctors.length} doctors · {staffMembers.length} staff</span>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600">
            <Users className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-start justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Net Financial Balance</span>
            <span className={`text-3xl font-extrabold block mt-1 ${summary.netBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
              {formatCurrency(summary.netBalance)}
            </span>
            <span className="text-xs text-slate-500 mt-1 block">Pending: {formatCurrency(summary.pendingAmount)}</span>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700">
            <Wallet aria-hidden="true" className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Overview Charts + Financial Snapshot */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-emerald-50/70 border border-emerald-200/70 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">Total Revenue</span>
                <span className="text-2xl font-extrabold text-emerald-900 block mt-1">{formatCurrency(summary.totalRevenue)}</span>
              </div>
              <ArrowUpRight aria-hidden="true" className="h-6 w-6 text-emerald-700" />
            </div>
            <div className="bg-rose-50/70 border border-rose-200/70 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-rose-700">Total Expenses</span>
                <span className="text-2xl font-extrabold text-rose-900 block mt-1">{formatCurrency(summary.totalExpense)}</span>
              </div>
              <ArrowDownRight className="h-6 w-6 text-rose-600" />
            </div>
            <div className="bg-indigo-50/70 border border-indigo-200/70 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">Department Budgets</span>
                <span className="text-2xl font-extrabold text-indigo-900 block mt-1">{formatCurrency(summary.departmentBudgets)}</span>
              </div>
              <DollarSign className="h-6 w-6 text-indigo-600" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <h3 className="text-sm font-bold text-slate-900 mb-4">Revenue vs. Expenses by Department</h3>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptFinanceChart} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} />
                    <Tooltip formatter={(val: any) => formatCurrency(Number(val))} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Revenue" fill="#047857" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Expense" fill="#be123c" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <h3 className="text-sm font-bold text-slate-900 mb-4">Financial Breakdown by Category</h3>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={92}
                      paddingAngle={2}
                    >
                      {categoryBreakdown.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: any) => formatCurrency(Number(val))} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Recent Admissions</h3>
                <button
                  type="button"
                  onClick={() => setSubTab('admissions')}
                  className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                >
                  Manage all
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {admissions.slice(0, 4).map((adm) => (
                  <div key={adm.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{adm.patientName}</p>
                      <p className="text-xs text-slate-500">{adm.department} · Room {adm.room} · {adm.admittedDate}</p>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      adm.status === 'Admitted' ? 'bg-sky-50 text-sky-700 border border-sky-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}>
                      {adm.status}
                    </span>
                  </div>
                ))}
                {admissions.length === 0 && <p className="text-xs text-slate-600 py-4">No admission records yet.</p>}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Recent Resignations</h3>
                <button
                  type="button"
                  onClick={() => setSubTab('resignations')}
                  className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                >
                  Manage all
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {resignations.slice(0, 4).map((rec) => (
                  <div key={rec.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{rec.personName}</p>
                      <p className="text-xs text-slate-500">{rec.role} · {rec.department} · {rec.resignationDate}</p>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      rec.status === 'Resigned' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}>
                      {rec.status}
                    </span>
                  </div>
                ))}
                {resignations.length === 0 && <p className="text-xs text-slate-600 py-4">No resignation records yet.</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admissions Management */}
      {subTab === 'admissions' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleAdmissionSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <UserPlus className="h-4 w-4 text-sky-600" />
              Record Patient Admission
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Patient Name *</label>
                <input
                  type="text"
                  required
                  value={admName}
                  onChange={(e) => setAdmName(e.target.value)}
                  placeholder="Full patient name"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Department *</label>
                <select
                  value={admDept}
                  onChange={(e) => setAdmDept(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:border-indigo-500"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>{d.name}</option>
                  ))}
                  {departments.length === 0 && <option value="Cardiology">Cardiology</option>}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Room</label>
                  <input
                    type="text"
                    value={admRoom}
                    onChange={(e) => setAdmRoom(e.target.value)}
                    placeholder="C-204"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Date</label>
                  <input
                    type="date"
                    value={admDate}
                    onChange={(e) => setAdmDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Attending Doctor</label>
                <input
                  type="text"
                  value={admDoctor}
                  onChange={(e) => setAdmDoctor(e.target.value)}
                  placeholder="Dr. Name"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Reason for Admission</label>
                <textarea
                  rows={2}
                  value={admReason}
                  onChange={(e) => setAdmReason(e.target.value)}
                  placeholder="Observation, surgery recovery, monitoring..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={admSubmitting}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {admSubmitting ? 'Saving…' : 'Save Admission'}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Admissions Registry ({admissions.length})</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2.5 pr-3 font-bold">Patient</th>
                    <th className="py-2.5 px-3 font-bold">Department & Room</th>
                    <th className="py-2.5 px-3 font-bold">Date</th>
                    <th className="py-2.5 px-3 font-bold">Status</th>
                    <th className="py-2.5 pl-3 text-right font-bold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {admissions.map((adm) => (
                    <tr key={adm.id}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900">{adm.patientName}</p>
                        <p className="text-xs text-slate-500">{adm.reason}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-slate-800">{adm.department}</p>
                        <p className="text-xs text-slate-500">Room {adm.room}</p>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">{adm.admittedDate}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          adm.status === 'Admitted' ? 'bg-sky-50 text-sky-700 border border-sky-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}>
                          {adm.status}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => onToggleAdmissionStatus(adm.id, adm.status === 'Admitted' ? 'Discharged' : 'Admitted')}
                          className="text-xs font-semibold px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                        >
                          {adm.status === 'Admitted' ? 'Discharge' : 'Re-admit'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {admissions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-600">No admissions recorded yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Resignations Management */}
      {subTab === 'resignations' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleResignationSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <UserMinus className="h-4 w-4 text-rose-600" />
              Record Resignation
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={resName}
                  onChange={(e) => setResName(e.target.value)}
                  placeholder="Doctor or staff member name"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Role</label>
                  <select
                    value={resRole}
                    onChange={(e) => setResRole(e.target.value as 'Doctor' | 'Staff' | 'Other')}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Doctor">Doctor</option>
                    <option value="Staff">Staff</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Status</label>
                  <select
                    value={resStatus}
                    onChange={(e) => setResStatus(e.target.value as 'Resigned' | 'Notice Period')}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Resigned">Resigned</option>
                    <option value="Notice Period">Notice Period</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Department</label>
                  <select
                    value={resDept}
                    onChange={(e) => setResDept(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:border-indigo-500"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>{d.name}</option>
                    ))}
                    <option value="Administration">Administration</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Effective Date</label>
                  <input
                    type="date"
                    value={resDate}
                    onChange={(e) => setResDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Reason</label>
                <textarea
                  rows={2}
                  value={resReason}
                  onChange={(e) => setResReason(e.target.value)}
                  placeholder="Relocation, higher studies, retirement..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={resSubmitting}
              className="w-full bg-rose-600 hover:bg-rose-700 text-white py-2.5 rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {resSubmitting ? 'Saving…' : 'Record Resignation'}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Resignations & Notice List ({resignations.length})</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2.5 pr-3 font-bold">Name</th>
                    <th className="py-2.5 px-3 font-bold">Role & Dept</th>
                    <th className="py-2.5 px-3 font-bold">Date</th>
                    <th className="py-2.5 px-3 font-bold">Status</th>
                    <th className="py-2.5 pl-3 font-bold">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {resignations.map((rec) => (
                    <tr key={rec.id}>
                      <td className="py-3 pr-3 font-semibold text-slate-900">{rec.personName}</td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-slate-800">{rec.role}</p>
                        <p className="text-xs text-slate-500">{rec.department}</p>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">{rec.resignationDate}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          rec.status === 'Resigned' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {rec.status}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-xs text-slate-600">{rec.reason}</td>
                    </tr>
                  ))}
                  {resignations.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-600">No resignations recorded.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Financial Ledger */}
      {subTab === 'financials' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleFinancialSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <DollarSign className="h-4 w-4 text-emerald-600" />
              Add Financial Entry
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setFinType('Revenue');
                    setFinCategory('Patient Billing');
                  }}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${finType === 'Revenue' ? 'bg-emerald-700 text-white' : 'text-slate-600'}`}
                >
                  Revenue
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFinType('Expense');
                    setFinCategory('Payroll');
                  }}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${finType === 'Expense' ? 'bg-rose-600 text-white' : 'text-slate-600'}`}
                >
                  Expense
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Amount ($) *</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={finAmount}
                    onChange={(e) => setFinAmount(e.target.value)}
                    placeholder="5000"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Date</label>
                  <input
                    type="date"
                    value={finDate}
                    onChange={(e) => setFinDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Category</label>
                <select
                  value={finCategory}
                  onChange={(e) => setFinCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:border-indigo-500"
                >
                  {finType === 'Revenue' ? (
                    <>
                      <option value="Patient Billing">Patient Billing</option>
                      <option value="Insurance Claims">Insurance Claims</option>
                      <option value="Outpatient Clinics">Outpatient Clinics</option>
                      <option value="Grants & Funding">Grants & Funding</option>
                    </>
                  ) : (
                    <>
                      <option value="Payroll">Payroll</option>
                      <option value="Medical Supplies">Medical Supplies</option>
                      <option value="Equipment Maintenance">Equipment Maintenance</option>
                      <option value="Facilities & Utilities">Facilities & Utilities</option>
                    </>
                  )}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Department</label>
                  <select
                    value={finDept}
                    onChange={(e) => setFinDept(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Hospital-Wide">Hospital-Wide</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Status</label>
                  <select
                    value={finStatus}
                    onChange={(e) => setFinStatus(e.target.value as 'Cleared' | 'Pending')}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Cleared">Cleared</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Description *</label>
                <input
                  type="text"
                  required
                  value={finDesc}
                  onChange={(e) => setFinDesc(e.target.value)}
                  placeholder="Billing summary or vendor payment"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={finSubmitting}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {finSubmitting ? 'Saving…' : 'Save Entry'}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900">Financial Ledger ({filteredFinancials.length})</h3>
              <div className="inline-flex gap-1 bg-slate-100 p-1 rounded-lg">
                {(['All', 'Revenue', 'Expense'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFinFilter(f)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      finFilter === f ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2.5 pr-3 font-bold">Date & Description</th>
                    <th className="py-2.5 px-3 font-bold">Category</th>
                    <th className="py-2.5 px-3 font-bold">Status</th>
                    <th className="py-2.5 px-3 text-right font-bold">Amount</th>
                    <th className="py-2.5 pl-2 text-right font-bold"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredFinancials.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900">{item.description}</p>
                        <p className="text-xs text-slate-500">{item.date} · {item.department}</p>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">{item.category}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          item.status === 'Cleared' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}>
                          {item.status}
                        </span>
                      </td>
                      <td className={`py-3 px-3 text-right font-bold whitespace-nowrap ${
                        item.type === 'Revenue' ? 'text-emerald-700' : 'text-rose-700'
                      }`}>
                        {item.type === 'Revenue' ? '+' : '-'}{formatCurrency(item.amount)}
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteFinancialEntry(item.id)}
                          aria-label={`Delete financial entry ${item.category}`}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                          title="Delete entry"
                        >
                          <Trash2 aria-hidden="true" className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredFinancials.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-600">No financial entries found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
