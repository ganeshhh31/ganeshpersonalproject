import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/src/auth/authContext";
import {
  serviceService,
  workerService,
  transactionService,
  expenseService,
  reportService,
  settlementService,
  initializationService,
} from "@/src/services/firestoreService";
import { Timestamp } from "firebase/firestore";
import type { Service, Worker, Transaction, Expense, DailyReport, Settlement } from "@/src/types/salon";

export function useFirestoreData() {
  const { user } = useAuth();
  const salonId = user?.uid;

  // State managed by the hook
  const [services, setServices] = useState<Service[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load all data
  const loadAllData = useCallback(async () => {
    if (!salonId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const [
        servicesData,
        workersData,
        transactionsData,
        expensesData,
        reportsData,
        settlementsData,
      ] = await Promise.all([
        serviceService.list(salonId),
        workerService.list(salonId),
        transactionService.list(salonId),
        expenseService.list(salonId),
        reportService.list(salonId),
        settlementService.list(salonId),
      ]);

      setServices(servicesData);
      setWorkers(workersData);
      setTransactions(transactionsData);
      setExpenses(expensesData);
      setReports(reportsData);
      setSettlements(settlementsData);
    } catch (err) {
      console.error("Error loading Firestore data:", err);
      setError("Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [salonId]);

  // Load on mount and when user changes
  useEffect(() => {
    if (salonId) {
      loadAllData();
    } else {
      setServices([]);
      setWorkers([]);
      setTransactions([]);
      setExpenses([]);
      setReports([]);
      setSettlements([]);
      setLoading(false);
    }
  }, [salonId, loadAllData]);

  // Service operations
  const addService = async (name: string, price: number): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    const serviceId = `svc-${Date.now()}`;
    await serviceService.create(salonId, serviceId, {
      name,
      price,
      active: true,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    const newService: Service = { id: serviceId, name, price, active: true, createdAt: Timestamp.now(), updatedAt: Timestamp.now() };
    setServices((prev) => [...prev, newService]);
  };

  const updateService = async (serviceId: string, name: string, price: number): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    await serviceService.update(salonId, serviceId, { name, price, updatedAt: Timestamp.now() });
    setServices((prev) => prev.map((s) => (s.id === serviceId ? { ...s, name, price } : s)));
  };

  const deleteService = async (serviceId: string): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    await serviceService.delete(salonId, serviceId);
    setServices((prev) => prev.filter((s) => s.id !== serviceId));
  };

  const toggleServiceActive = async (serviceId: string, active: boolean): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    await serviceService.setActive(salonId, serviceId, active);
    setServices((prev) => prev.map((s) => (s.id === serviceId ? { ...s, active } : s)));
  };

  // Worker operations
  const addWorker = async (name: string): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    const workerId = `worker-${Date.now()}`;
    await workerService.create(salonId, workerId, {
      name,
      active: true,
      role: "worker",
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    const newWorker: Worker = { id: workerId, name, active: true, role: "worker", createdAt: Timestamp.now(), updatedAt: Timestamp.now() };
    setWorkers((prev) => [...prev, newWorker]);
  };

  const updateWorker = async (workerId: string, name: string): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    await workerService.update(salonId, workerId, { name, updatedAt: Timestamp.now() });
    setWorkers((prev) => prev.map((w) => (w.id === workerId ? { ...w, name } : w)));
  };

  const toggleWorkerActive = async (workerId: string, active: boolean): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    await workerService.setActive(salonId, workerId, active);
    setWorkers((prev) => prev.map((w) => (w.id === workerId ? { ...w, active } : w)));
  };

  const deleteWorker = async (workerId: string): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    await workerService.delete(salonId, workerId);
    setWorkers((prev) => prev.filter((w) => w.id !== workerId));
  };

  // Transaction operations
  const addTransaction = async (data: Omit<Transaction, "id">): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    const transactionId = await transactionService.create(salonId, data);
    const newTransaction: Transaction = { ...data, id: transactionId };
    setTransactions((prev) => [newTransaction, ...prev]);
  };

  const getWorkerTotal = (workerName: string): number => {
    return transactions
      .filter((t) => t.workerName === workerName)
      .reduce((sum, t) => sum + t.amount, 0);
  };

  // Expense operations
  const addExpense = async (data: Omit<Expense, "id">): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    const expenseId = await expenseService.create(salonId, data);
    const newExpense: Expense = { ...data, id: expenseId };
    setExpenses((prev) => [newExpense, ...prev]);
  };

  const deleteExpense = async (expenseId: string): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    await expenseService.delete(salonId, expenseId);
    setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
  };

  const getTodayExpenses = (): Expense[] => {
    const todayKey = new Date().toISOString().split("T")[0];
    return expenses.filter((e) => e.dateISO === todayKey);
  };

  // Report operations
  const closeDay = async (
    totalCollection: number,
    cashTotal: number,
    upiTotal: number,
    todayExpenseTotal: number,
    todayProfit: number,
    getWorkerTotal: (name: string) => number
  ): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    // Implementation in component
  };

  const startNewDay = async (): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    setSettlements([]);
  };

  // Settlement operations
  const settleWorker = async (workerName: string, share: number): Promise<void> => {
    if (!salonId) throw new Error("No salon");
    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });
    const dateISO = now.toISOString().split("T")[0];

    const worker = workers.find((w) => w.name === workerName);
    if (!worker) throw new Error("Worker not found");

    const settlementId = await settlementService.create(salonId, {
      workerId: worker.id,
      workerName,
      amount: share,
      settledAt: time,
      dateISO,
      createdAt: Timestamp.now(),
    });
    const newSettlement: Settlement = {
      id: `settlement-${Date.now()}`,
      workerId: worker.id,
      workerName,
      amount: share,
      settledAt: time,
      dateISO,
      createdAt: Timestamp.now(),
    };
    setSettlements((prev) => [newSettlement, ...prev]);
  };

  const isWorkerSettledToday = async (workerName: string): Promise<boolean> => {
    if (!salonId) return false;
    return settlementService.isWorkerSettledToday(salonId, workerName);
  };

  // Dashboard calculations
  const getTodayCollection = (): number => {
    return transactions.reduce((sum, t) => sum + t.amount, 0);
  };

  const getCashTotal = (): number => {
    return transactions.filter((t) => t.paymentMode === "Cash").reduce((sum, t) => sum + t.amount, 0);
  };

  const getUpiTotal = (): number => {
    return transactions.filter((t) => t.paymentMode === "UPI").reduce((sum, t) => sum + t.amount, 0);
  };

  const getTodayProfit = (): number => {
    return getTodayCollection() - getTodayExpenseTotal();
  };

  const getTodayExpenseTotal = (): number => {
    const todayKey = new Date().toISOString().split("T")[0];
    return expenses.filter((e) => e.dateISO === todayKey).reduce((sum, e) => sum + e.amount, 0);
  };

  const getMonthlyProfit = async (): Promise<number> => {
    if (!salonId) return 0;
    const monthlyRevenue = await reportService.getMonthlyRevenue(salonId);
    const monthlyExpenses = await expenseService.getMonthlyTotal(salonId);
    return monthlyRevenue - monthlyExpenses;
  };

  // Initialize defaults
  const initializeDefaults = async (ownerName: string, language: "en" | "mr"): Promise<void> => {
    if (!salonId) return;
    await initializationService.initializeSalon(salonId, ownerName, language);
    await loadAllData();
  };

  return {
    // State
    services,
    workers,
    transactions,
    expenses,
    reports,
    settlements,
    loading,
    error,

    // Service operations
    addService,
    updateService,
    deleteService,
    toggleServiceActive,

    // Worker operations
    addWorker,
    updateWorker,
    toggleWorkerActive,
    deleteWorker,

    // Transaction operations
    addTransaction,
    getWorkerTotal,

    // Expense operations
    addExpense,
    deleteExpense,
    getTodayExpenses,
    getTodayExpenseTotal,

    // Report operations
    closeDay,
    startNewDay,

    // Settlement operations
    settleWorker,
    isWorkerSettledToday,

    // Dashboard calculations
    getTodayCollection,
    getCashTotal,
    getUpiTotal,
    getTodayProfit,
    getMonthlyProfit,

    // Initialization
    initializeDefaults,
    loadAllData,
  };
}