/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { 
  Shield, Lock, Mail, ChevronRight, CheckCircle, AlertCircle, Info, Eye, EyeOff, 
  User, UserPlus, LogIn, Sparkles, Upload
} from 'lucide-react';
import { AppUser, Doctor, Patient, StaffMember } from '../types';
import { getTodayIsoDate, readAndResizeProfileImage } from '../utils/profileImage';
import { apiFetch } from '../utils/api';

export type AuthUser = AppUser;

interface LocalRegisteredAccount {
  user: AuthUser;
  email: string;
  passwordDigest: string;
  provider?: string;
}

interface LoginScreenProps {
  doctors: Doctor[];
  patients: Patient[];
  onLoginSuccess: (
    user: AuthUser,
    createdRecords?: { patient?: Patient | null; doctor?: Doctor | null; staffMember?: StaffMember | null }
  ) => void;
}

const LOCAL_USERS_KEY = 'careflow_local_users';
const LOCAL_PATIENTS_KEY = 'careflow_local_patients';
const LOCAL_DOCTORS_KEY = 'careflow_local_doctors';
const LOCAL_STAFF_KEY = 'careflow_local_staff';

const DEFAULT_SAMPLE_DOCTORS: Doctor[] = [
  { id: 'd-jenkins', name: 'Dr. Sarah Jenkins', email: 's.jenkins@careflow.org', department: 'Cardiology', specialization: 'Interventional Cardiology & Electrophysiology', availability: [], slots: [] },
  { id: 'd-chen', name: 'Dr. Marcus Chen', email: 'm.chen@careflow.org', department: 'Pediatrics', specialization: 'Pediatric Allergy & Immunology', availability: [], slots: [] },
  { id: 'd-rostova', name: 'Dr. Elena Rostova', email: 'e.rostova@careflow.org', department: 'Neurology', specialization: 'Cognitive Neurology & Epilepsy Care', availability: [], slots: [] },
];

const DEFAULT_SAMPLE_PATIENTS: Patient[] = [
  { id: 'p-101', name: 'Sarah Miller', email: 'sarah.m@example.com', phone: '', age: 34, gender: 'Female', bloodType: 'O+', allergies: [], medicalHistory: [], prescriptions: [] },
  { id: 'p-102', name: 'Michael Chang', email: 'm.chang@example.com', phone: '', age: 41, gender: 'Male', bloodType: 'A+', allergies: [], medicalHistory: [], prescriptions: [] },
  { id: 'p-103', name: 'Emily Watson', email: 'emily.w@example.com', phone: '', age: 29, gender: 'Female', bloodType: 'B+', allergies: [], medicalHistory: [], prescriptions: [] },
];

function readLocalList<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalList<T>(key: string, items: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota or privacy restrictions
  }
}

async function digestPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const bytes = new TextEncoder().encode(input);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return `fb_${Math.abs(hash).toString(16)}`;
}

async function postAuthJson(url: string, payload: Record<string, unknown>) {
  const response = await apiFetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Auth API returned non-JSON response');
  }
  const data = await response.json();
  return { response, data };
}

export default function LoginScreen({ doctors, patients, onLoginSuccess }: LoginScreenProps) {
  const [isSignUpMode, setIsSignUpMode] = useState(false);
  
  // Login Form States
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeRoleTab, setActiveRoleTab] = useState<'admin' | 'director' | 'doctor' | 'staff' | 'patient'>('admin');

  // Sign Up Form States
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regRole, setRegRole] = useState<'patient' | 'doctor' | 'staff'>('patient');
  const [regPassword, setRegPassword] = useState('');
  const [regDepartment, setRegDepartment] = useState('General Medicine');
  const [regSpecialization, setRegSpecialization] = useState('');
  const [regDesignation, setRegDesignation] = useState('');
  const [regShift, setRegShift] = useState<StaffMember['shift']>('Morning');
  const [regBloodType, setRegBloodType] = useState('O+');
  const [regAge, setRegAge] = useState('30');
  const [regAvatarUrl, setRegAvatarUrl] = useState<string | null>(null);
  const regPhotoInputRef = useRef<HTMLInputElement | null>(null);

  // OAuth Simulation Modal State
  const [activeOAuthProvider, setActiveOAuthProvider] = useState<'Google' | 'Facebook' | 'Instagram' | null>(null);
  const [oauthEmail, setOauthEmail] = useState('');
  const [oauthName, setOauthName] = useState('');
  const [oauthRole, setOauthRole] = useState<'patient' | 'doctor'>('patient');

  // Use passed lists or lightweight inline preview items so login never waits for db.json
  const effectiveDoctors = doctors.length > 0 ? doctors : DEFAULT_SAMPLE_DOCTORS;
  const effectivePatients = patients.length > 0 ? patients : DEFAULT_SAMPLE_PATIENTS;
  const sampleDoctor = effectiveDoctors.find(d => d.id === 'd-jenkins') || effectiveDoctors[0];
  const samplePatient = effectivePatients.find(p => p.id === 'p-101') || effectivePatients[0];

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameOrEmail.trim()) {
      setErrorMsg('Please enter your email ID or username');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const { response, data } = await postAuthJson('/api/auth/login', {
        username: usernameOrEmail.trim(),
        password: password,
      });

      if (response.ok && data.success) {
        setSuccessMsg('Authentication verified. Securing tunnel...');
        setTimeout(() => {
          onLoginSuccess(data.user);
        }, 500);
      } else {
        setErrorMsg(data.message || 'Invalid credentials. Please verify your email ID or username.');
      }
    } catch (err) {
      console.warn('Server auth unavailable, using local authentication:', err);

      const input = usernameOrEmail.trim().toLowerCase();
      let matchedUser: AuthUser | null = null;

      // 1. Check locally created accounts first
      const localAccounts = readLocalList<LocalRegisteredAccount>(LOCAL_USERS_KEY);
      const localMatch = localAccounts.find(
        (acc) =>
          acc.email.toLowerCase() === input ||
          acc.user.username.toLowerCase() === input
      );
      if (localMatch) {
        const expectedDigest = await digestPassword(password, localMatch.user.id);
        if (expectedDigest === localMatch.passwordDigest) {
          matchedUser = localMatch.user;
        } else {
          setErrorMsg('Incorrect password for this account. Please try again.');
          setLoading(false);
          return;
        }
      }

      // 2. Check built-in admin, director, and staff accounts
      if (!matchedUser && (input === 'admin' || input === 'admin@careflow.com' || input === 'admin@hospital.com')) {
        if (password === 'admin' || password === 'password123') {
          matchedUser = {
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
            activeDays: [getTodayIsoDate()]
          };
        }
      }

      if (!matchedUser && (input === 'director' || input === 'director@careflow.com')) {
        if (password === 'director' || password === 'password123' || password === 'admin') {
          matchedUser = {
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
            activeDays: [getTodayIsoDate()]
          };
        }
      }

      if (!matchedUser && (input === 'staff' || input === 'staff@careflow.com')) {
        if (password === 'staff' || password === 'password123' || password === 'admin') {
          matchedUser = {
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
            activeDays: [getTodayIsoDate()]
          };
        }
      }

      // 3. Check demo doctors & patients
      if (!matchedUser) {
        const validDemoPassword =
          password === 'password123' ||
          password === 'password' ||
          password === 'admin' ||
          password === 'patient1' ||
          password === 'drjenkins';

        let sourceDoctors = effectiveDoctors;
        let sourcePatients = effectivePatients;
        if (doctors.length === 0 && patients.length === 0) {
          try {
            const dbMod = await import('../../data/db.json');
            const staticDb: any = dbMod.default || dbMod;
            if (Array.isArray(staticDb.doctors) && staticDb.doctors.length > 0) sourceDoctors = staticDb.doctors;
            if (Array.isArray(staticDb.patients) && staticDb.patients.length > 0) sourcePatients = staticDb.patients;
          } catch {
            // Keep inline preview records if dynamic chunk is unavailable
          }
        }
        const allDoctors = [...sourceDoctors, ...readLocalList<Doctor>(LOCAL_DOCTORS_KEY)];
        const allPatients = [...sourcePatients, ...readLocalList<Patient>(LOCAL_PATIENTS_KEY)];

        const doc = allDoctors.find(
          (d) =>
            d.email?.toLowerCase() === input ||
            d.id.toLowerCase() === input ||
            d.email?.split('@')[0]?.toLowerCase() === input
        );
        if (doc && (validDemoPassword || password === doc.id)) {
          matchedUser = {
            id: `u-doc-${doc.id}`,
            username: `dr${doc.name.replace('Dr. ', '').split(' ').pop()?.toLowerCase() || 'doc'}`,
            role: 'doctor',
            name: doc.name,
            title: `${doc.specialization} (${doc.department})`,
            patientId: null,
            doctorId: doc.id
          };
        } else {
          const pat = allPatients.find(
            (p) =>
              p.email?.toLowerCase() === input ||
              p.id.toLowerCase() === input ||
              p.email?.split('@')[0]?.toLowerCase() === input
          );
          if (pat && (validDemoPassword || password === pat.id)) {
            matchedUser = {
              id: `u-pat-${pat.id}`,
              username: pat.email?.split('@')[0]?.toLowerCase() || pat.name.split(' ')[0]?.toLowerCase() || 'patient',
              role: 'patient',
              name: pat.name,
              title: 'Patient',
              patientId: pat.id,
              doctorId: null
            };
          }
        }
      }

      if (matchedUser) {
        setSuccessMsg('Session established. Redirecting...');
        setTimeout(() => {
          onLoginSuccess(matchedUser!);
        }, 400);
      } else {
        setErrorMsg('Authentication failed. Please verify your email ID/username and password.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim()) {
      setErrorMsg('Please enter your full name');
      return;
    }
    if (!regEmail.trim() || !regEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address');
      return;
    }
    if (!regPassword || regPassword.length < 4) {
      setErrorMsg('Password must be at least 4 characters long');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    const cleanName = regName.trim();
    const cleanEmail = regEmail.trim().toLowerCase();

    try {
      const { response, data } = await postAuthJson('/api/auth/register', {
        name: cleanName,
        email: cleanEmail,
        phone: regPhone.trim(),
        role: regRole,
        password: regPassword,
        provider: 'Email ID',
        age: Number(regAge) || 30,
        bloodType: regBloodType,
        department: regDepartment,
        specialization: regSpecialization.trim() || 'General Practice',
        designation: regDesignation.trim() || 'Clinical Support Staff',
        shift: regShift,
        avatarUrl: regAvatarUrl
      });

      if (response.ok && data.success) {
        setSuccessMsg(`Welcome, ${data.user.name}! Your account has been registered successfully.`);
        setTimeout(() => {
          onLoginSuccess(data.user, {
            patient: data.patient || null,
            doctor: data.doctor || null,
            staffMember: data.staffMember || null
          });
        }, 600);
      } else {
        setErrorMsg(data.message || 'Registration failed. This email ID might be in use.');
      }
    } catch (err) {
      console.warn('Server registration unavailable, creating local account:', err);

      const localAccounts = readLocalList<LocalRegisteredAccount>(LOCAL_USERS_KEY);
      const emailTaken =
        localAccounts.some((acc) => acc.email.toLowerCase() === cleanEmail) ||
        doctors.some((d) => d.email?.toLowerCase() === cleanEmail) ||
        patients.some((p) => p.email?.toLowerCase() === cleanEmail);

      if (emailTaken) {
        setErrorMsg('This email is already registered. Please log in instead.');
        setLoading(false);
        return;
      }

      const timestamp = Date.now();
      const userId = `u-local-${timestamp}`;
      const generatedUsername = cleanEmail.split('@')[0];
      let formattedName = cleanName;
      let createdPatient: Patient | null = null;
      let createdDoctor: Doctor | null = null;
      let createdStaff: StaffMember | null = null;
      let patientId: string | null = null;
      let doctorId: string | null = null;
      let staffId: string | null = null;
      const nowIso = new Date().toISOString();
      const today = getTodayIsoDate();

      if (regRole === 'patient') {
        patientId = `p-local-${timestamp}`;
        createdPatient = {
          id: patientId,
          name: formattedName,
          email: cleanEmail,
          phone: regPhone.trim() || 'Not provided',
          age: Number(regAge) || 30,
          gender: 'Other',
          bloodType: regBloodType || 'O+',
          allergies: [],
          medicalHistory: [
            {
              date: today,
              condition: 'CareFlow Online Registration',
              doctor: 'System Intake',
              notes: 'Signed up via Email ID. Initial profile created.',
              status: 'Active'
            }
          ],
          prescriptions: []
        };
        const existingPatients = readLocalList<Patient>(LOCAL_PATIENTS_KEY);
        writeLocalList(LOCAL_PATIENTS_KEY, [createdPatient, ...existingPatients]);
      } else if (regRole === 'doctor') {
        doctorId = `d-local-${timestamp}`;
        formattedName = formattedName.startsWith('Dr.') ? formattedName : `Dr. ${formattedName}`;
        createdDoctor = {
          id: doctorId,
          name: formattedName,
          department: regDepartment || 'General Medicine',
          specialization: regSpecialization.trim() || 'General Practice',
          email: cleanEmail,
          availability: ['Monday', 'Wednesday', 'Friday'],
          slots: ['09:00 AM', '10:00 AM', '11:00 AM', '02:00 PM', '03:00 PM']
        };
        const existingDoctors = readLocalList<Doctor>(LOCAL_DOCTORS_KEY);
        writeLocalList(LOCAL_DOCTORS_KEY, [createdDoctor, ...existingDoctors]);
      } else {
        staffId = `s-local-${timestamp}`;
        createdStaff = {
          id: staffId,
          name: formattedName,
          email: cleanEmail,
          phone: regPhone.trim() || 'Not provided',
          department: regDepartment || 'General Medicine',
          designation: regDesignation.trim() || 'Clinical Support Staff',
          shift: regShift,
          employeeId: `EMP-${Math.floor(100 + Math.random() * 900)}`,
          joinedAt: nowIso,
          status: 'Active'
        };
        const existingStaff = readLocalList<StaffMember>(LOCAL_STAFF_KEY);
        writeLocalList(LOCAL_STAFF_KEY, [createdStaff, ...existingStaff]);
      }

      const newUser: AuthUser = {
        id: userId,
        username: generatedUsername,
        email: cleanEmail,
        role: regRole,
        name: formattedName,
        title:
          regRole === 'doctor'
            ? regSpecialization.trim() || 'General Practice Specialist'
            : regRole === 'staff'
            ? createdStaff?.designation || 'Clinical Support Staff'
            : 'Patient',
        phone: regPhone.trim(),
        department: regRole === 'patient' ? '' : regDepartment,
        specialization: regRole === 'doctor' ? regSpecialization.trim() || 'General Practice' : '',
        patientId,
        doctorId,
        staffId,
        avatarUrl: regAvatarUrl,
        joinedAt: nowIso,
        lastActiveAt: nowIso,
        activeDays: [today]
      };

      const passwordDigest = await digestPassword(regPassword, userId);
      writeLocalList<LocalRegisteredAccount>(LOCAL_USERS_KEY, [
        ...localAccounts,
        { user: newUser, email: cleanEmail, passwordDigest, provider: 'Email ID' }
      ]);

      setSuccessMsg(`Welcome, ${newUser.name}! Your account has been created and authenticated.`);
      setTimeout(() => {
        onLoginSuccess(newUser, { patient: createdPatient, doctor: createdDoctor, staffMember: createdStaff });
      }, 600);
    } finally {
      setLoading(false);
    }
  };

  const handleOAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oauthName.trim()) {
      setErrorMsg('Please enter your profile name');
      return;
    }
    if (!oauthEmail.trim() || !oauthEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address for association');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    const provider = activeOAuthProvider || 'OAuth';
    const cleanName = oauthName.trim();
    const cleanEmail = oauthEmail.trim().toLowerCase();

    try {
      const { response, data } = await postAuthJson('/api/auth/oauth', {
        name: cleanName,
        email: cleanEmail,
        provider,
        role: oauthRole
      });

      if (response.ok && data.success) {
        setSuccessMsg(`Federated connection with ${provider} successful! Logged in as ${data.user.name}.`);
        setActiveOAuthProvider(null);
        setTimeout(() => {
          onLoginSuccess(data.user, { patient: data.patient || null, doctor: data.doctor || null });
        }, 600);
      } else {
        setErrorMsg(data.message || 'Federated OAuth handshake failed.');
      }
    } catch (err) {
      console.warn('Server OAuth unavailable, authenticating locally:', err);

      const localAccounts = readLocalList<LocalRegisteredAccount>(LOCAL_USERS_KEY);
      const existingLocal = localAccounts.find((acc) => acc.email.toLowerCase() === cleanEmail);
      if (existingLocal) {
        setSuccessMsg(`Federated connection with ${provider} successful! Logged in as ${existingLocal.user.name}.`);
        setActiveOAuthProvider(null);
        setTimeout(() => {
          onLoginSuccess(existingLocal.user);
        }, 500);
        return;
      }

      const timestamp = Date.now();
      const userId = `u-oauth-${timestamp}`;
      const generatedUsername = cleanEmail.split('@')[0];
      let formattedName = cleanName;
      let createdPatient: Patient | null = null;
      let createdDoctor: Doctor | null = null;
      let patientId: string | null = null;
      let doctorId: string | null = null;

      if (oauthRole === 'patient') {
        patientId = `p-local-${timestamp}`;
        createdPatient = {
          id: patientId,
          name: formattedName,
          email: cleanEmail,
          phone: 'Not provided',
          age: 28,
          gender: 'Other',
          bloodType: 'O+',
          allergies: [],
          medicalHistory: [
            {
              date: new Date().toISOString().split('T')[0],
              condition: `Authorized with ${provider}`,
              doctor: 'System Gatekeeper',
              notes: `Registered via ${provider} OAuth federation with email ${cleanEmail}.`,
              status: 'Active'
            }
          ],
          prescriptions: []
        };
        const existingPatients = readLocalList<Patient>(LOCAL_PATIENTS_KEY);
        writeLocalList(LOCAL_PATIENTS_KEY, [createdPatient, ...existingPatients]);
      } else {
        doctorId = `d-local-${timestamp}`;
        formattedName = formattedName.startsWith('Dr.') ? formattedName : `Dr. ${formattedName}`;
        createdDoctor = {
          id: doctorId,
          name: formattedName,
          department: 'General Medicine',
          specialization: 'General Practice',
          email: cleanEmail,
          availability: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
          slots: ['10:00 AM', '11:00 AM', '02:00 PM', '04:00 PM']
        };
        const existingDoctors = readLocalList<Doctor>(LOCAL_DOCTORS_KEY);
        writeLocalList(LOCAL_DOCTORS_KEY, [createdDoctor, ...existingDoctors]);
      }

      const newUser: AuthUser = {
        id: userId,
        username: generatedUsername,
        role: oauthRole,
        name: formattedName,
        title: oauthRole === 'doctor' ? 'General Practice Specialist' : 'Patient',
        patientId,
        doctorId
      };

      const passwordDigest = await digestPassword(`oauth_${provider}`, userId);
      writeLocalList<LocalRegisteredAccount>(LOCAL_USERS_KEY, [
        ...localAccounts,
        { user: newUser, email: cleanEmail, passwordDigest, provider }
      ]);

      setSuccessMsg(`Federated connection with ${provider} successful! Logged in as ${newUser.name}.`);
      setActiveOAuthProvider(null);
      setTimeout(() => {
        onLoginSuccess(newUser, { patient: createdPatient, doctor: createdDoctor });
      }, 500);
    } finally {
      setLoading(false);
    }
  };

  const startOAuthSimulation = (provider: 'Google' | 'Facebook' | 'Instagram') => {
    setActiveOAuthProvider(provider);
    setErrorMsg('');
    setSuccessMsg('');
    
    if (provider === 'Google') {
      setOauthName('Alex Mercer');
      setOauthEmail('alex.mercer@gmail.com');
    } else if (provider === 'Facebook') {
      setOauthName('Jordan Riley');
      setOauthEmail('jordan.riley@facebook.com');
    } else {
      setOauthName('Sasha Gray');
      setOauthEmail('sasha.gray@instagram.com');
    }
  };

  const handleQuickFill = (email: string, role: 'admin' | 'director' | 'doctor' | 'staff' | 'patient') => {
    setUsernameOrEmail(email);
    setPassword(role === 'admin' ? 'admin' : role === 'director' ? 'director' : role === 'staff' ? 'staff' : 'password123');
    setActiveRoleTab(role);
    setErrorMsg('');
    setSuccessMsg('');
    setIsSignUpMode(false);
  };

  return (
    <div id="login-container" className="w-full min-h-[100dvh] bg-slate-900 flex flex-col justify-center items-center px-3 sm:px-4 py-6 sm:py-8 relative overflow-x-clip overflow-y-auto font-sans select-none">
      {/* Immersive futuristic background effects */}
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/40 via-slate-950 to-slate-950 pointer-events-none z-0"></div>
      <div className="absolute top-[-10%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-indigo-500/5 blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-pink-500/5 blur-[120px] pointer-events-none"></div>

      <main className="w-full max-w-lg z-10 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto inline-flex items-center justify-center w-14 h-14 relative" aria-hidden="true">
            <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 rounded-2xl opacity-90 shadow-lg shadow-indigo-500/20 animate-pulse"></div>
            <div className="absolute inset-0.5 bg-slate-950 rounded-[14px] flex items-center justify-center">
              <svg aria-hidden="true" className="w-7 h-7 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" className="stroke-pink-500" strokeWidth="2" />
                <path d="M12 6v12M6 12h12" className="stroke-indigo-400" strokeWidth="3" />
              </svg>
            </div>
          </div>
          <div>
            <h1 className="text-3xl font-black text-white tracking-tight">CareFlow <span className="bg-gradient-to-r from-indigo-300 to-pink-300 bg-clip-text text-transparent">HMS</span></h1>
            <p className="text-xs text-slate-300 font-semibold tracking-wider uppercase mt-1">Secure Hospital Management & Core Federated Portals</p>
          </div>
        </div>

        {/* Global Notifications */}
        {errorMsg && (
          <div role="alert" className="bg-red-950/60 border border-red-800 text-red-200 p-3 rounded-xl text-xs font-semibold flex items-start gap-2.5 max-w-md mx-auto animate-fadeIn">
            <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5 text-red-300" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div role="status" className="bg-green-950/60 border border-green-800 text-green-200 p-3 rounded-xl text-xs font-semibold flex items-start gap-2.5 max-w-md mx-auto animate-fadeIn">
            <CheckCircle aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5 text-green-300" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Centered Secure Authentication Box */}
        <div className="bg-slate-950/80 border border-slate-800/80 p-6 md:p-8 rounded-2xl shadow-2xl backdrop-blur-md space-y-6">
          {activeOAuthProvider ? (
            /* --- OAUTH PROFILES SIMULATION Handshake dialog --- */
            <div className="space-y-5 animate-fadeIn relative flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <span className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${
                    activeOAuthProvider === 'Google' ? 'bg-red-500/20 text-red-300 border border-red-500/30' :
                    activeOAuthProvider === 'Facebook' ? 'bg-blue-600/20 text-blue-300 border border-blue-500/30' :
                    'bg-pink-600/20 text-pink-300 border border-pink-500/30'
                  }`}>
                    {activeOAuthProvider} Live Handshake
                  </span>
                  <button 
                    type="button" 
                    onClick={() => setActiveOAuthProvider(null)}
                    className="text-slate-300 hover:text-white text-xs font-bold bg-slate-900 border border-slate-800 px-2 py-0.5 rounded transition cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed font-medium">
                  We detected a secure federated profile from <span className="text-white font-extrabold">{activeOAuthProvider}</span>. Fill the form below to enter CareFlow:
                </p>

                <form onSubmit={handleOAuthSubmit} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-300 font-bold uppercase tracking-wider block">Profile Name</label>
                    <input
                      type="text"
                      required
                      value={oauthName}
                      onChange={(e) => setOauthName(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2 px-3 text-xs text-white font-medium focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-300 font-bold uppercase tracking-wider block">Linked Email Address</label>
                    <input
                      type="email"
                      required
                      value={oauthEmail}
                      onChange={(e) => setOauthEmail(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2 px-3 text-xs text-white font-mono focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] text-slate-300 font-bold uppercase tracking-wider block">CareFlow System Role</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setOauthRole('patient')}
                        className={`py-2 px-3 rounded-xl border text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                          oauthRole === 'patient' 
                            ? 'bg-indigo-600/25 border-indigo-500 text-white' 
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        Patient
                      </button>
                      <button
                        type="button"
                        onClick={() => setOauthRole('doctor')}
                        className={`py-2 px-3 rounded-xl border text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                          oauthRole === 'doctor' 
                            ? 'bg-indigo-600/25 border-indigo-500 text-white' 
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        Doctor (Staff)
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    aria-label={loading ? 'Authenticating' : undefined}
                    className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md hover:from-indigo-700 hover:to-purple-700 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <span aria-hidden="true" className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                    ) : (
                      'Authenticate and Enter'
                    )}
                  </button>
                </form>
              </div>
            </div>
          ) : (
            /* --- STANDARD LOGIN & REGISTRATION MODE --- */
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
                  <div className="flex items-center gap-2 text-indigo-300">
                    <Shield aria-hidden="true" className="h-5 w-5" />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                      {isSignUpMode ? 'Secure Account Sign Up' : 'Authentication Protection'}
                    </span>
                  </div>
                </div>

                {!isSignUpMode ? (
                  /* LOGIN FORM */
                  <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-300 font-bold uppercase tracking-wider block">Email ID or Username</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <Mail aria-hidden="true" className="h-4.5 w-4.5 text-slate-400" />
                        </div>
                        <input
                          type="text"
                          value={usernameOrEmail}
                          onChange={(e) => setUsernameOrEmail(e.target.value)}
                          placeholder="doctor@hospital.com or patient@gmail.com"
                          className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2.5 pl-10 pr-4 text-xs text-white font-medium placeholder-slate-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-300 font-bold uppercase tracking-wider block">Security Password</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <Lock aria-hidden="true" className="h-4.5 w-4.5 text-slate-400" />
                        </div>
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter secure password"
                          className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2.5 pl-10 pr-10 text-xs text-white font-medium placeholder-slate-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          aria-pressed={showPassword}
                          className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-300 hover:text-white focus:outline-none cursor-pointer"
                        >
                          {showPassword ? <EyeOff aria-hidden="true" className="h-4.5 w-4.5" /> : <Eye aria-hidden="true" className="h-4.5 w-4.5" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      aria-label={loading ? 'Verifying credentials' : undefined}
                      className="w-full bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white py-2.5 px-4 rounded-xl text-xs font-bold transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {loading ? (
                        <span aria-hidden="true" className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      ) : (
                        <>
                          Verify & Enter System <ChevronRight aria-hidden="true" className="h-4 w-4" />
                        </>
                      )}
                    </button>

                    <div className="text-center pt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsSignUpMode(true);
                          setErrorMsg('');
                        }}
                        className="text-indigo-300 hover:text-indigo-200 text-xs font-semibold flex items-center justify-center gap-1.5 mx-auto transition cursor-pointer"
                      >
                        <UserPlus aria-hidden="true" className="h-4 w-4" />
                        New user? Create account
                      </button>
                    </div>
                  </form>
                ) : (
                  /* SIGN UP / REGISTRATION FORM */
                  <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                    <div className="space-y-1">
                      <label className="text-xs text-slate-300 font-bold uppercase tracking-wider block">Full Name</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <User aria-hidden="true" className="h-4.5 w-4.5 text-slate-400" />
                        </div>
                        <input
                          type="text"
                          required
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Dr. Sarah Jenkins or Sarah Miller"
                          className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2 pl-10 pr-4 text-xs text-white font-medium placeholder-slate-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-slate-300 font-bold uppercase tracking-wider block">Email Address</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <Mail aria-hidden="true" className="h-4.5 w-4.5 text-slate-400" />
                        </div>
                        <input
                          type="email"
                          required
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="user@website.com"
                          className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2 pl-10 pr-4 text-xs text-white font-medium placeholder-slate-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-slate-300 font-bold uppercase tracking-wider block">System Role</label>
                      <div className="grid grid-cols-3 gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
                        {([
                          ['patient', 'Patient'],
                          ['doctor', 'Doctor'],
                          ['staff', 'Staff']
                        ] as const).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setRegRole(val)}
                            className={`py-1.5 px-2 rounded-lg text-xs font-extrabold transition flex items-center justify-center cursor-pointer ${
                              regRole === val
                                ? 'bg-indigo-600 text-white'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] text-slate-300 font-bold uppercase tracking-wider block">Phone</label>
                        <input
                          type="tel"
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="+1 555-0100"
                          className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2 px-3 text-xs text-white font-medium placeholder-slate-400 focus:outline-none"
                        />
                      </div>
                      {regRole === 'patient' ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          <div className="space-y-1">
                            <label className="text-[11px] text-slate-300 font-bold uppercase tracking-wider block">Age</label>
                            <input
                              type="number"
                              min="1"
                              max="125"
                              value={regAge}
                              onChange={(e) => setRegAge(e.target.value)}
                              className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2 px-2 text-xs text-white focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] text-slate-300 font-bold uppercase tracking-wider block">Blood</label>
                            <select
                              value={regBloodType}
                              onChange={(e) => setRegBloodType(e.target.value)}
                              className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2 px-1.5 text-xs text-white focus:outline-none"
                            >
                              {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bt) => (
                                <option key={bt} value={bt}>{bt}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <label className="text-[11px] text-slate-300 font-bold uppercase tracking-wider block">Department</label>
                          <select
                            value={regDepartment}
                            onChange={(e) => setRegDepartment(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2 px-2 text-xs text-white focus:outline-none"
                          >
                            {['General Medicine', 'Cardiology', 'Neurology', 'Emergency', 'Pediatrics', 'Orthopedics', 'Oncology'].map((d) => (
                              <option key={d} value={d}>{d}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {regRole === 'doctor' && (
                      <div className="space-y-1">
                        <label className="text-[11px] text-slate-300 font-bold uppercase tracking-wider block">Specialization</label>
                        <input
                          type="text"
                          value={regSpecialization}
                          onChange={(e) => setRegSpecialization(e.target.value)}
                          placeholder="Cardiologist, Pediatrician..."
                          className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2 px-3 text-xs text-white placeholder-slate-400 focus:outline-none"
                        />
                      </div>
                    )}

                    {regRole === 'staff' && (
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[11px] text-slate-300 font-bold uppercase tracking-wider block">Designation</label>
                          <input
                            type="text"
                            value={regDesignation}
                            onChange={(e) => setRegDesignation(e.target.value)}
                            placeholder="Nurse, Lab Tech..."
                            className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2 px-3 text-xs text-white placeholder-slate-400 focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] text-slate-300 font-bold uppercase tracking-wider block">Shift</label>
                          <select
                            value={regShift}
                            onChange={(e) => setRegShift(e.target.value as StaffMember['shift'])}
                            className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2 px-2 text-xs text-white focus:outline-none"
                          >
                            {(['Morning', 'Afternoon', 'Night', 'Rotating'] as const).map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-3 bg-slate-900/70 border border-slate-800 rounded-xl p-2.5">
                      {regAvatarUrl ? (
                        <img src={regAvatarUrl} alt="Profile photo preview" className="h-10 w-10 rounded-lg object-cover shrink-0 border border-slate-700" />
                      ) : (
                        <div className="h-10 w-10 rounded-lg bg-slate-800 text-slate-300 flex items-center justify-center shrink-0" aria-hidden="true">
                          <User aria-hidden="true" className="h-5 w-5" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <span className="text-[11px] text-slate-200 font-bold block">Profile Photo (Optional)</span>
                        <span className="text-[10px] text-slate-300 block">PNG, JPG, or WebP</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => regPhotoInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        <Upload aria-hidden="true" className="h-3.5 w-3.5" />
                        {regAvatarUrl ? 'Change' : 'Upload'}
                      </button>
                      <input
                        ref={regPhotoInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        aria-label="Upload profile photo"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const url = await readAndResizeProfileImage(file, 256);
                            setRegAvatarUrl(url);
                            setErrorMsg('');
                          } catch (err: any) {
                            setErrorMsg(err?.message || 'Could not load image.');
                          }
                        }}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-slate-300 font-bold uppercase tracking-wider block">Create Password</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <Lock aria-hidden="true" className="h-4.5 w-4.5 text-slate-400" />
                        </div>
                        <input
                          type="password"
                          required
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Minimum 4 characters"
                          className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl py-2 pl-10 pr-4 text-xs text-white font-medium placeholder-slate-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      aria-label={loading ? 'Creating account' : undefined}
                      className="w-full bg-gradient-to-r from-pink-700 to-indigo-700 hover:from-pink-600 hover:to-indigo-600 text-white py-2.5 px-4 rounded-xl text-xs font-extrabold uppercase tracking-widest transition shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {loading ? (
                        <span aria-hidden="true" className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      ) : (
                        <>
                          Sign Up & Log In <CheckCircle aria-hidden="true" className="h-4.5 w-4.5" />
                        </>
                      )}
                    </button>

                    <div className="text-center pt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsSignUpMode(false);
                          setErrorMsg('');
                        }}
                        className="text-slate-300 hover:text-indigo-200 text-xs font-semibold flex items-center justify-center gap-1.5 mx-auto transition cursor-pointer"
                      >
                        <LogIn aria-hidden="true" className="h-4 w-4" />
                        Have an account? Log In
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* --- REQUESTED SOCIAL WEBSITES HANDSHAKING (GOOGLE, FACEBOOK, INSTAGRAM) --- */}
              <div className="border-t border-slate-800/85 pt-4 space-y-3">
                <div className="flex items-center justify-between text-[10px] text-slate-300 font-extrabold uppercase tracking-widest">
                  <span>Or authorize via websites</span>
                  <span className="text-indigo-300 flex items-center gap-1">
                    <Sparkles aria-hidden="true" className="h-3 w-3" /> Secure Link
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => startOAuthSimulation('Google')}
                    className="bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-red-500/40 text-slate-200 py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-1.5 transition text-xs font-semibold cursor-pointer group"
                    title="Login via Google"
                  >
                    <svg aria-hidden="true" className="w-5 h-5 text-red-400 group-hover:scale-110 transition duration-200" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12.24 10.285V13.4h6.887c-.275 1.565-1.88 4.604-6.887 4.604-4.33 0-7.859-3.579-7.859-8s3.529-8 7.859-8c2.46 0 4.105 1.025 5.047 1.926l2.427-2.334C17.955 2.192 15.34 1 12.24 1 5.48 1 0 6.48 0 13s5.48 12 12.24 12c7.05 0 11.74-4.96 11.74-11.95 0-.805-.085-1.415-.2-1.765H12.24z" />
                    </svg>
                    <span className="text-[9px] text-slate-300 group-hover:text-white font-bold transition">Google</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => startOAuthSimulation('Facebook')}
                    className="bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-blue-500/40 text-slate-200 py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-1.5 transition text-xs font-semibold cursor-pointer group"
                    title="Login via Facebook"
                  >
                    <svg aria-hidden="true" className="w-5 h-5 text-blue-400 group-hover:scale-110 transition duration-200" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                    </svg>
                    <span className="text-[9px] text-slate-300 group-hover:text-white font-bold transition">Facebook</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => startOAuthSimulation('Instagram')}
                    className="bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-pink-500/40 text-slate-200 py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-1.5 transition text-xs font-semibold cursor-pointer group"
                    title="Login via Instagram"
                  >
                    <svg aria-hidden="true" className="w-5 h-5 text-pink-400 group-hover:scale-110 transition duration-200" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.051.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
                    </svg>
                    <span className="text-[9px] text-slate-300 group-hover:text-white font-bold transition">Instagram</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Quick Demo Accounts Hub */}
          <div className="border-t border-slate-800/80 pt-4 space-y-3">
            <span className="text-[10px] text-slate-300 font-bold uppercase tracking-widest block">Quick Demo Evaluation Accounts</span>
            
            {/* Role Tabs */}
            <div className="grid grid-cols-5 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800/60">
              {([
                ['admin', 'Admin'],
                ['director', 'Director'],
                ['doctor', 'Doctor'],
                ['staff', 'Staff'],
                ['patient', 'Patient']
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveRoleTab(key)}
                  className={`text-[10px] font-bold py-1 px-1 rounded transition uppercase tracking-wider cursor-pointer ${
                    activeRoleTab === key ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Quick Fill suggestions based on active tab */}
            {activeRoleTab === 'admin' && (
              <div className="bg-slate-900/40 p-2.5 rounded-xl border border-slate-800/40 text-xs space-y-2">
                <button
                  type="button"
                  onClick={() => handleQuickFill('admin@careflow.com', 'admin')}
                  className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-100 px-3 py-1.5 rounded-lg font-bold flex items-center justify-between transition group text-left cursor-pointer"
                >
                  <div className="space-y-0.5">
                    <div className="text-[9px] text-indigo-300 uppercase tracking-wider font-extrabold">Chief Administrator (All Access)</div>
                    <div className="font-mono text-xs">admin@careflow.com</div>
                  </div>
                  <span className="text-[9px] bg-indigo-950 text-indigo-200 font-extrabold px-2 py-0.5 rounded border border-indigo-800 group-hover:bg-indigo-600 group-hover:text-white transition">Fill</span>
                </button>
              </div>
            )}

            {activeRoleTab === 'director' && (
              <div className="bg-slate-900/40 p-2.5 rounded-xl border border-slate-800/40 text-xs space-y-2">
                <button
                  type="button"
                  onClick={() => handleQuickFill('director@careflow.com', 'director')}
                  className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-100 px-3 py-1.5 rounded-lg font-bold flex items-center justify-between transition group text-left cursor-pointer"
                >
                  <div className="space-y-0.5">
                    <div className="text-[9px] text-amber-300 uppercase tracking-wider font-extrabold">Hospital Director (Admissions & Finance)</div>
                    <div className="font-mono text-xs">director@careflow.com</div>
                  </div>
                  <span className="text-[9px] bg-indigo-950 text-indigo-200 font-extrabold px-2 py-0.5 rounded border border-indigo-800 group-hover:bg-indigo-600 group-hover:text-white transition">Fill</span>
                </button>
              </div>
            )}

            {activeRoleTab === 'staff' && (
              <div className="bg-slate-900/40 p-2.5 rounded-xl border border-slate-800/40 text-xs space-y-2">
                <button
                  type="button"
                  onClick={() => handleQuickFill('staff@careflow.com', 'staff')}
                  className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-100 px-3 py-1.5 rounded-lg font-bold flex items-center justify-between transition group text-left cursor-pointer"
                >
                  <div className="space-y-0.5">
                    <div className="text-[9px] text-emerald-300 uppercase tracking-wider font-extrabold">Priya Nair — Charge Nurse</div>
                    <div className="font-mono text-xs">staff@careflow.com</div>
                  </div>
                  <span className="text-[9px] bg-indigo-950 text-indigo-200 font-extrabold px-2 py-0.5 rounded border border-indigo-800 group-hover:bg-indigo-600 group-hover:text-white transition">Fill</span>
                </button>
              </div>
            )}

            {activeRoleTab === 'doctor' && (
              <div className="bg-slate-900/40 p-2.5 rounded-xl border border-slate-800/40 text-xs space-y-1.5">
                <div className="grid grid-cols-1 gap-2 max-h-32 overflow-y-auto scrollbar-thin">
                  {sampleDoctor && (
                    <button
                      type="button"
                      onClick={() => handleQuickFill(sampleDoctor.email, 'doctor')}
                      className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-100 px-2 py-1.5 rounded-lg font-bold flex items-center justify-between transition group text-left cursor-pointer"
                    >
                      <div className="space-y-0.5">
                        <div className="text-[9px] text-indigo-300 uppercase tracking-wider font-extrabold truncate max-w-[180px]">{sampleDoctor.name}</div>
                        <div className="font-mono text-[10px] text-slate-300 truncate max-w-[180px]">{sampleDoctor.email}</div>
                      </div>
                      <span className="text-[9px] bg-indigo-950 text-indigo-200 font-extrabold px-1.5 py-0.5 rounded border border-indigo-800 group-hover:bg-indigo-600 group-hover:text-white transition">Fill</span>
                    </button>
                  )}
                  {effectiveDoctors.slice(1, 3).map(doc => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => handleQuickFill(doc.email, 'doctor')}
                      className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-100 px-2 py-1.5 rounded-lg font-bold flex items-center justify-between transition group text-left cursor-pointer"
                    >
                      <div className="space-y-0.5">
                        <div className="text-[9px] text-indigo-300 uppercase tracking-wider font-extrabold truncate max-w-[180px]">{doc.name}</div>
                        <div className="font-mono text-[10px] text-slate-300 truncate max-w-[180px]">{doc.email}</div>
                      </div>
                      <span className="text-[9px] bg-indigo-950 text-indigo-200 font-extrabold px-1.5 py-0.5 rounded border border-indigo-800 group-hover:bg-indigo-600 group-hover:text-white transition">Fill</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeRoleTab === 'patient' && (
              <div className="bg-slate-900/40 p-2.5 rounded-xl border border-slate-800/40 text-xs space-y-1.5">
                <div className="grid grid-cols-1 gap-2 max-h-32 overflow-y-auto scrollbar-thin">
                  {samplePatient && (
                    <button
                      type="button"
                      onClick={() => handleQuickFill(samplePatient.email, 'patient')}
                      className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-100 px-2 py-1.5 rounded-lg font-bold flex items-center justify-between transition group text-left cursor-pointer"
                    >
                      <div className="space-y-0.5">
                        <div className="text-[9px] text-indigo-300 uppercase tracking-wider font-extrabold truncate max-w-[180px]">{samplePatient.name}</div>
                        <div className="font-mono text-[10px] text-slate-300 truncate max-w-[180px]">{samplePatient.email}</div>
                      </div>
                      <span className="text-[9px] bg-indigo-950 text-indigo-200 font-extrabold px-1.5 py-0.5 rounded border border-indigo-800 group-hover:bg-indigo-600 group-hover:text-white transition">Fill</span>
                    </button>
                  )}
                  {effectivePatients.slice(1, 3).map(pat => (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => handleQuickFill(pat.email, 'patient')}
                      className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-100 px-2 py-1.5 rounded-lg font-bold flex items-center justify-between transition group text-left cursor-pointer"
                    >
                      <div className="space-y-0.5">
                        <div className="text-[9px] text-indigo-300 uppercase tracking-wider font-extrabold truncate max-w-[180px]">{pat.name}</div>
                        <div className="font-mono text-[10px] text-slate-300 truncate max-w-[180px]">{pat.email}</div>
                      </div>
                      <span className="text-[9px] bg-indigo-950 text-indigo-200 font-extrabold px-1.5 py-0.5 rounded border border-indigo-800 group-hover:bg-indigo-600 group-hover:text-white transition">Fill</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Info Footnote */}
        <div className="text-center text-[11px] text-slate-300 font-semibold flex items-center justify-center gap-1.5 bg-slate-950/20 border border-slate-800/40 p-2.5 rounded-xl">
          <Info aria-hidden="true" className="h-4 w-4 text-indigo-300 shrink-0" />
          <span>CareFlow secure logins are matched in real time with our active PostgreSQL & Local SQLite databanks.</span>
        </div>
      </main>
    </div>
  );
}
