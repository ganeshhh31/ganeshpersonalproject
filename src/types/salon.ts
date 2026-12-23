import { Timestamp } from "firebase/firestore";

export type Language = "en" | "mr";
export type Theme = "light" | "dark" | "system";
export type PaymentMode = "Cash" | "UPI" | "Card";
export type WorkerRole = "owner" | "worker";

export interface WorkingHours {
  open: string; // HH:mm
  close: string; // HH:mm
  days: number[]; // 0-6 (Sun-Sat)
}

export interface SalonSettings {
  theme: Theme;
  language: Language;
  workingHours: WorkingHours;
  ownerName: string;
}

export interface Salon {
  id: string; // Firestore document ID = owner's Firebase Auth UID
  name: string;
  email: string;
  currency: "INR";
  timezone: string; // e.g., "Asia/Kolkata"
  ownerId: string; // Firebase Auth UID (immutable after creation)
  settings: SalonSettings;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Worker {
  id: string; // Document ID = Firebase Auth UID (for workers with accounts) or generated ID
  name: string;
  active: boolean;
  role: WorkerRole;
  userId?: string; // Firebase Auth UID if worker has account
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

export interface Service {
  id: string;
  name: string;
  price: number; // Minor units (paise)
  active: boolean;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

export interface Transaction {
  id: string;
  workerId: string;
  workerName: string; // Denormalized for reports
  serviceId: string;
  serviceName: string; // Denormalized for reports
  amount: number; // Minor units (paise)
  paymentMode: PaymentMode;
  dateISO: string; // ISO 8601
  time: string; // HH:mm
  createdAt: Timestamp;
}

export interface Expense {
  id: string;
  amount: number; // Minor units (paise)
  category: ExpenseCategory;
  note?: string;
  dateISO: string; // ISO 8601
  time: string; // HH:mm
  createdAt: Timestamp;
}

export type ExpenseCategory =
  | "Rent"
  | "Electricity"
  | "Products"
  | "Salary"
  | "Maintenance"
  | "Water"
  | "Internet"
  | "Tea & Snacks"
  | "Other";

export interface DailyReport {
  id: string;
  dateISO: string; // ISO 8601
  closedAt: string; // HH:mm
  totalCollection: number; // Minor units
  cashTotal: number;
  upiTotal: number;
  totalExpenses: number;
  profit: number;
  workerReport: WorkerReportEntry[];
  serviceReport: ServiceReportEntry[];
  expenses: Expense[];
  createdAt: Timestamp;
}

export interface WorkerReportEntry {
  workerId: string;
  workerName: string;
  workDone: number; // Minor units
  share: number; // Minor units
}

export interface ServiceReportEntry {
  serviceId: string;
  serviceName: string;
  count: number;
}

export interface Settlement {
  id: string;
  workerId: string;
  workerName: string;
  amount: number; // Minor units
  settledAt: string; // HH:mm
  dateISO: string; // ISO 8601 date
  createdAt: Timestamp;
}

// Backup format (v2 with salonId)
export interface SalonBackupV2 {
  format: "pankaj-os-salon-backup";
  version: 2;
  createdAt: string; // ISO 8601
  salonId: string;
  ownerId: string;
  data: {
    workers?: Worker[];
    services?: Service[];
    transactions?: Transaction[];
    expenses?: Expense[];
    reports?: DailyReport[];
    settlements?: Settlement[];
    dayClosed?: string;
    appLanguage?: Language;
    appTheme?: Theme;
  };
}