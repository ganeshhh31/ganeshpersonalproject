import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
  writeBatch,
  deleteDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { getFirestoreDb } from "@/config/firebase";
import type {
  Salon,
  Worker,
  Service,
  Transaction,
  Expense,
  DailyReport,
  Settlement,
  SalonSettings,
  WorkingHours,
} from "@/types/salon";

// ============================================
// SALON SERVICE
// ============================================

export const salonService = {
  async create(salonId: string, data: Omit<Salon, "id">): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await setDoc(doc(db, "salons", salonId), {
      ...data,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
  },

  async get(salonId: string): Promise<Salon | null> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const docSnap = await getDoc(doc(db, "salons", salonId));
    if (!docSnap.exists()) return null;
    return { id: docSnap.id, ...docSnap.data() } as Salon;
  },

  async update(salonId: string, data: Partial<Salon>): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await updateDoc(doc(db, "salons", salonId), {
      ...data,
      updatedAt: Timestamp.now(),
    });
  },

  async getSettings(salonId: string): Promise<SalonSettings | null> {
    const salon = await this.get(salonId);
    return salon?.settings ?? null;
  },

  async updateSettings(salonId: string, settings: Partial<SalonSettings>): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await updateDoc(doc(db, "salons", salonId), {
      settings: settings as any,
      updatedAt: Timestamp.now(),
    });
  },
};

// ============================================
// WORKER SERVICE
// ============================================

export const workerService = {
  async list(salonId: string): Promise<Worker[]> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const colRef = collection(db, "salons", salonId, "workers");
    const q = query(colRef, orderBy("name", "asc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Worker));
  },

  async get(salonId: string, workerId: string): Promise<Worker | null> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const docSnap = await getDoc(doc(db, "salons", salonId, "workers", workerId));
    if (!docSnap.exists()) return null;
    return { id: docSnap.id, ...docSnap.data() } as Worker;
  },

  async create(salonId: string, workerId: string, data: Omit<Worker, "id">): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await setDoc(doc(db, "salons", salonId, "workers", workerId), {
      ...data,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
  },

  async update(salonId: string, workerId: string, data: Partial<Worker>): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await updateDoc(doc(db, "salons", salonId, "workers", workerId), {
      ...data,
      updatedAt: Timestamp.now(),
    });
  },

  async delete(salonId: string, workerId: string): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await deleteDoc(doc(db, "salons", salonId, "workers", workerId));
  },

  async setActive(salonId: string, workerId: string, active: boolean): Promise<void> {
    await this.update(salonId, workerId, { active });
  },
};

// ============================================
// SERVICE SERVICE
// ============================================

export const serviceService = {
  async list(salonId: string): Promise<Service[]> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const colRef = collection(db, "salons", salonId, "services");
    const q = query(colRef, orderBy("name", "asc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Service));
  },

  async get(salonId: string, serviceId: string): Promise<Service | null> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const docSnap = await getDoc(doc(db, "salons", salonId, "services", serviceId));
    if (!docSnap.exists()) return null;
    return { id: docSnap.id, ...docSnap.data() } as Service;
  },

  async create(salonId: string, serviceId: string, data: Omit<Service, "id">): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await setDoc(doc(db, "salons", salonId, "services", serviceId), {
      ...data,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
  },

  async update(salonId: string, serviceId: string, data: Partial<Service>): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await updateDoc(doc(db, "salons", salonId, "services", serviceId), {
      ...data,
      updatedAt: Timestamp.now(),
    });
  },

  async delete(salonId: string, serviceId: string): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await deleteDoc(doc(db, "salons", salonId, "services", serviceId));
  },

  async setActive(salonId: string, serviceId: string, active: boolean): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await updateDoc(doc(db, "salons", salonId, "services", serviceId), {
      active,
      updatedAt: Timestamp.now(),
    });
  },
};

// ============================================
// TRANSACTION SERVICE
// ============================================

export const transactionService = {
  async list(salonId: string, options?: {
    dateISO?: string;
    workerId?: string;
    limit?: number;
    orderBy?: "dateISO" | "time";
    orderDirection?: "asc" | "desc";
  }): Promise<Transaction[]> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const colRef = collection(db, "salons", salonId, "transactions");
    const constraints: any[] = [];

    if (options?.dateISO) {
      constraints.push(where("dateISO", "==", options.dateISO));
    }
    if (options?.workerId) {
      constraints.push(where("workerId", "==", options.workerId));
    }
    if (options?.orderBy) {
      constraints.push(orderBy(options.orderBy, options.orderDirection ?? "desc"));
    } else {
      constraints.push(orderBy("dateISO", "desc"));
      constraints.push(orderBy("time", "desc"));
    }
    if (options?.limit) {
      constraints.push(limit(options.limit));
    }

    const q = query(colRef, ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Transaction));
  },

  async get(salonId: string, transactionId: string): Promise<Transaction | null> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const docSnap = await getDoc(doc(db, "salons", salonId, "transactions", transactionId));
    if (!docSnap.exists()) return null;
    return { id: docSnap.id, ...docSnap.data() } as Transaction;
  },

  async create(salonId: string, data: Omit<Transaction, "id">): Promise<string> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const transactionId = doc(collection(db, "salons", salonId, "transactions")).id;
    await setDoc(doc(db, "salons", salonId, "transactions", transactionId), {
      ...data,
      createdAt: Timestamp.now(),
    });
    return transactionId;
  },

  async update(salonId: string, transactionId: string, data: Partial<Transaction>): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await updateDoc(doc(db, "salons", salonId, "transactions", transactionId), {
      ...data,
      updatedAt: Timestamp.now(),
    });
  },

  async delete(salonId: string, transactionId: string): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await deleteDoc(doc(db, "salons", salonId, "transactions", transactionId));
  },

  async getTodayTotal(salonId: string): Promise<{ total: number; cash: number; upi: number }> {
    const today = new Date();
    const dateISO = today.toISOString().split("T")[0];
    const transactions = await this.list(salonId, { dateISO });
    const total = transactions.reduce((sum, t) => sum + t.amount, 0);
    const cash = transactions.filter(t => t.paymentMode === "Cash").reduce((sum, t) => sum + t.amount, 0);
    const upi = transactions.filter(t => t.paymentMode === "UPI").reduce((sum, t) => sum + t.amount, 0);
    return { total, cash, upi };
  },

  async getWorkerTotal(salonId: string, workerName: string): Promise<number> {
    const transactions = await this.list(salonId);
    return transactions
      .filter(t => t.workerName === workerName)
      .reduce((sum, t) => sum + t.amount, 0);
  },
};

// ============================================
// EXPENSE SERVICE
// ============================================

export const expenseService = {
  async list(salonId: string, options?: {
    dateISO?: string;
    category?: string;
    limit?: number;
  }): Promise<Expense[]> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const colRef = collection(db, "salons", salonId, "expenses");
    const constraints: any[] = [orderBy("dateISO", "desc")];

    if (options?.dateISO) {
      constraints.unshift(where("dateISO", "==", options.dateISO));
    }
    if (options?.category) {
      constraints.unshift(where("category", "==", options.category));
    }
    if (options?.limit) {
      constraints.push(limit(options.limit));
    }

    const q = query(colRef, ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Expense));
  },

  async get(salonId: string, expenseId: string): Promise<Expense | null> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const docSnap = await getDoc(doc(db, "salons", salonId, "expenses", expenseId));
    if (!docSnap.exists()) return null;
    return { id: docSnap.id, ...docSnap.data() } as Expense;
  },

  async create(salonId: string, data: Omit<Expense, "id">): Promise<string> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const expenseId = doc(collection(db, "salons", salonId, "expenses")).id;
    await setDoc(doc(db, "salons", salonId, "expenses", expenseId), {
      ...data,
      createdAt: Timestamp.now(),
    });
    return expenseId;
  },

  async update(salonId: string, expenseId: string, data: Partial<Expense>): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await updateDoc(doc(db, "salons", salonId, "expenses", expenseId), {
      ...data,
      updatedAt: Timestamp.now(),
    });
  },

  async delete(salonId: string, expenseId: string): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    await deleteDoc(doc(db, "salons", salonId, "expenses", expenseId));
  },

  async getTodayTotal(salonId: string): Promise<number> {
    const today = new Date();
    const dateISO = today.toISOString().split("T")[0];
    const expenses = await this.list(salonId, { dateISO });
    return expenses.reduce((sum, e) => sum + e.amount, 0);
  },

  async getMonthlyTotal(salonId: string): Promise<number> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const colRef = collection(db, "salons", salonId, "expenses");
    const q = query(
      colRef,
      where("dateISO", ">=", startOfMonth.toISOString().split("T")[0]),
      where("dateISO", "<=", endOfMonth.toISOString().split("T")[0]),
      orderBy("dateISO", "desc")
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.reduce((sum, doc) => sum + (doc.data().amount as number), 0);
  },
};

// ============================================
// REPORT SERVICE
// ============================================

export const reportService = {
  async list(salonId: string, options?: {
    limit?: number;
    orderBy?: "dateISO";
    orderDirection?: "asc" | "desc";
    fromDate?: string;
    toDate?: string;
  }): Promise<DailyReport[]> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const colRef = collection(db, "salons", salonId, "reports");
    const constraints: any[] = [orderBy("dateISO", "desc")];

    if (options?.fromDate) {
      constraints.unshift(where("dateISO", ">=", options.fromDate));
    }
    if (options?.toDate) {
      constraints.unshift(where("dateISO", "<=", options.toDate));
    }
    if (options?.limit) {
      constraints.push(limit(options.limit));
    }

    const q = query(colRef, ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as DailyReport));
  },

  async get(salonId: string, reportId: string): Promise<DailyReport | null> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const docSnap = await getDoc(doc(db, "salons", salonId, "reports", reportId));
    if (!docSnap.exists()) return null;
    return { id: docSnap.id, ...docSnap.data() } as DailyReport;
  },

  async create(salonId: string, data: Omit<DailyReport, "id">): Promise<string> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const reportId = doc(collection(db, "salons", salonId, "reports")).id;
    await setDoc(doc(db, "salons", salonId, "reports", reportId), {
      ...data,
      createdAt: Timestamp.now(),
    });
    return reportId;
  },

  async getMonthlyRevenue(salonId: string): Promise<number> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const colRef = collection(db, "salons", salonId, "reports");
    const q = query(
      colRef,
      where("dateISO", ">=", startOfMonth.toISOString().split("T")[0]),
      where("dateISO", "<=", endOfMonth.toISOString().split("T")[0]),
      orderBy("dateISO", "desc")
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.reduce((sum, doc) => sum + (doc.data().totalCollection as number), 0);
  },

  async getTotalRevenue(salonId: string): Promise<number> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const colRef = collection(db, "salons", salonId, "reports");
    const q = query(colRef);
    const snapshot = await getDocs(q);
    return snapshot.docs.reduce((sum, doc) => sum + (doc.data().totalCollection as number), 0);
  },
};

// ============================================
// SETTLEMENT SERVICE
// ============================================

export const settlementService = {
  async list(salonId: string): Promise<Settlement[]> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const colRef = collection(db, "salons", salonId, "settlements");
    const q = query(colRef, orderBy("settledAt", "desc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Settlement));
  },

  async get(salonId: string, settlementId: string): Promise<Settlement | null> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const docSnap = await getDoc(doc(db, "salons", salonId, "settlements", settlementId));
    if (!docSnap.exists()) return null;
    return { id: docSnap.id, ...docSnap.data() } as Settlement;
  },

  async create(salonId: string, data: Omit<Settlement, "id">): Promise<string> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const settlementId = doc(collection(db, "salons", salonId, "settlements")).id;
    await setDoc(doc(db, "salons", salonId, "settlements", settlementId), {
      ...data,
      createdAt: Timestamp.now(),
    });
    return settlementId;
  },

  async isWorkerSettledToday(salonId: string, workerName: string): Promise<boolean> {
    const today = new Date().toISOString().split("T")[0];
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");
    const colRef = collection(db, "salons", salonId, "settlements");
    const q = query(
      colRef,
      where("workerName", "==", workerName),
      where("settledAt", ">=", `${today} 00:00`),
      where("settledAt", "<=", `${today} 23:59`)
    );
    const snapshot = await getDocs(q);
    return !snapshot.empty;
  },
};

// ============================================
// INITIALIZATION SERVICE
// ============================================

const DEFAULT_SERVICES = [
  { name: "Hair Cut", price: 150 },
  { name: "Beard", price: 80 },
  { name: "Facial", price: 500 },
  { name: "Bleach", price: 300 },
  { name: "Hair Treatment", price: 700 },
  { name: "Hair Color", price: 600 },
  { name: "Head Massage", price: 200 },
];

const DEFAULT_WORKERS = [
  { name: "Pankaj", role: "owner" as const, active: true },
  { name: "Ajit", role: "worker" as const, active: true },
  { name: "Abhijit", role: "worker" as const, active: true },
];

export const initializationService = {
  async initializeSalon(salonId: string, ownerName: string, language: "en" | "mr"): Promise<void> {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firestore not available");

    const batch = writeBatch(db);
    const salonRef = doc(db, "salons", salonId);

    // Check if already initialized
    const salonSnap = await getDoc(salonRef);
    if (salonSnap.exists()) return;

    const defaultSettings: SalonSettings = {
      theme: "system",
      language: "en",
      workingHours: { open: "09:00", close: "20:00", days: [1, 2, 3, 4, 5, 6] },
      ownerName,
    };

    // Create salon
    batch.set(doc(db, "salons", salonId), {
      name: `${ownerName}'s Salon`,
      email: "", // Will be set from auth
      currency: "INR",
      timezone: "Asia/Kolkata",
      ownerId: salonId,
      settings: { ...defaultSettings, language },
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    // Create default workers
    for (let i = 0; i < DEFAULT_WORKERS.length; i++) {
      const worker = DEFAULT_WORKERS[i];
      const workerRef = doc(db, "salons", salonId, "workers", `worker-${i + 1}`);
      batch.set(workerRef, {
        ...worker,
        id: `worker-${i + 1}`,
        name: worker.name,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    }

    // Create default services
    for (let i = 0; i < DEFAULT_SERVICES.length; i++) {
      const service = DEFAULT_SERVICES[i];
      const serviceRef = doc(db, "salons", salonId, "services", `svc-${i + 1}`);
      batch.set(serviceRef, {
        ...service,
        id: `svc-${i + 1}`,
        name: service.name,
        price: service.price,
        active: true,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    }

    await batch.commit();
  },
};