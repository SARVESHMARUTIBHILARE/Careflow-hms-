/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface MedicalHistoryItem {
  date: string;
  condition: string;
  doctor: string;
  notes: string;
  status: string;
}

export interface Prescription {
  id: string;
  date: string;
  medication: string;
  dosage: string;
  doctor: string;
  status: string;
  refills: number;
}

export interface DischargeSummary {
  id: string;
  date: string;
  diagnoses: string;
  medications: string;
  recoveryNotes: string;
  doctorName: string;
  signedAt: string;
  signature: string;
  status: 'Draft' | 'Signed';
}

export interface Patient {
  id: string;
  name: string;
  email: string;
  phone: string;
  age: number;
  gender: string;
  bloodType: string;
  allergies: string[];
  medicalHistory: MedicalHistoryItem[];
  prescriptions: Prescription[];
  dischargeSummaries?: DischargeSummary[];
}

export interface Doctor {
  id: string;
  name: string;
  department: string;
  specialization: string;
  email: string;
  availability: string[];
  slots: string[];
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  department: string;
  date: string;
  time: string;
  status: string;
  reason: string;
  urgency?: 'Routine' | 'Urgent' | 'Emergency';
  requestTimestamp?: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  bedsAllocated: number;
  bedsOccupied: number;
  staffCount: number;
  budget: number;
  status: string;
}

export interface Resource {
  id: string;
  name: string;
  category: string;
  quantity: number;
  allocated: number;
  maintenanceStatus: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  user: string;
  action: string;
  status: string;
  ipAddress: string;
  details: string;
  hash: string;
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export interface AIOptimizationPlan {
  analysis: string;
  departmentOptimizations: Array<{
    deptCode: string;
    suggestedBeds: number;
    suggestedStaff: number;
    suggestedBudgetDelta: number;
    reasoning: string;
  }>;
  resourceRecommendations: Array<{
    resourceName: string;
    actionRequired: string;
    priority: 'High' | 'Medium' | 'Low';
  }>;
  strategicAdvice: string[];
}

export interface DepartmentRegistration {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  departmentId: string;
  departmentName: string;
  purpose: string;
  preferredDate: string;
  preferredTime: string;
  notes: string;
  status: 'Registered' | 'In Review' | 'Completed';
  createdAt: string;
}

export interface DailyActivity {
  id: string;
  userId: string;
  userName: string;
  category: 'Department' | 'Appointment' | 'Clinical' | 'Account' | 'Note';
  title: string;
  details: string;
  timestamp: string;
}

export type UserRole = 'admin' | 'director' | 'doctor' | 'staff' | 'patient';

export interface AppUser {
  id: string;
  username: string;
  email?: string;
  role: UserRole;
  name: string;
  title: string;
  patientId: string | null;
  doctorId: string | null;
  staffId?: string | null;
  phone?: string;
  department?: string;
  specialization?: string;
  avatarUrl?: string | null;
  joinedAt?: string;
  lastActiveAt?: string;
  activeDays?: string[];
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  shift: 'Morning' | 'Afternoon' | 'Night' | 'Rotating';
  employeeId: string;
  joinedAt: string;
  status: 'Active' | 'Resigned';
}

export interface AdmissionRecord {
  id: string;
  patientId?: string;
  patientName: string;
  department: string;
  room: string;
  admittedDate: string;
  dischargedDate?: string;
  status: 'Admitted' | 'Discharged';
  reason: string;
  attendingDoctor?: string;
}

export interface ResignationRecord {
  id: string;
  personName: string;
  role: 'Doctor' | 'Staff' | 'Other';
  department: string;
  resignationDate: string;
  reason: string;
  status: 'Resigned' | 'Notice Period';
}

export interface FinancialEntry {
  id: string;
  date: string;
  type: 'Revenue' | 'Expense';
  category: string;
  department: string;
  description: string;
  amount: number;
  status: 'Cleared' | 'Pending';
}

