import { useLocalization } from "@/src/localization/languageContext";
import {
  localizeBuiltInExpenseCategory,
  localizeBuiltInServiceName,
} from "@/src/localization";
import {
  getDailyReportPdfLabels,
  type DailyReportPdfLanguage,
} from "@/src/localization/pdf";
import { useAuth } from "@/src/auth/authContext";
import { useAppTheme } from "@/src/theme/themeContext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Picker } from "@react-native-picker/picker";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  DeviceEventEmitter,
  Modal,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { ThemedText as Text } from "@/components/themed-text";
import { downloadDailyReportPdf } from "@/src/utils/daily-report-pdf";
import { tryResolveReportDate } from "@/src/utils/daily-report-pdf-content";
import ReportsCalendarModal from "@/src/components/reports-calendar-modal";
import { downloadRangeReportPdf } from "@/src/utils/range-report-pdf";
import { useRouter } from "expo-router";
import {
  calculateWorkerShare,
  parseCurrencyAmount,
  sumRecordsMoney,
} from "@/src/utils/financial";
import { parseStoredLocalDate } from "@/src/utils/date";
import {
  deduplicateById,
  parseJsonArray,
  safelyCloseDay,
  safelyStartNewDay,
  type KeyValueStore,
} from "@/src/utils/storage";
import {
  DEFAULT_SERVICES,
  normalizeStoredServices,
  type ServiceRecord as Service,
} from "@/src/utils/service-storage";

// Worker type definition
interface Worker {
  id: string;
  name: string;
  active: boolean;
}

const PDF_LANGUAGE_OPTIONS: {
  language: DailyReportPdfLanguage;
  label: string;
}[] = [
  { language: "en", label: "English" },
  { language: "mr", label: "मराठी" },
];

const isValidDateRangeValue = (value: string) => {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1000) return false;

  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
};

const formatLocalDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const parsePositiveAmount = parseCurrencyAmount;

const getProfitPalette = (profit: number, isDark: boolean) =>
  profit >= 0
    ? {
        background: isDark ? "#183b27" : "#e8f5e9",
        amount: isDark ? "#81c784" : "#2e7d32",
      }
    : {
        background: isDark ? "#4a2022" : "#fdecea",
        amount: isDark ? "#ff8a80" : "#c62828",
      };

// Service Modal Component - MOVED OUTSIDE to prevent re-renders
const ServiceModalComponent = ({
  visible,
  onClose,
  onSave,
  editingService,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (name: string, price: number) => void;
  editingService: Service | null;
}) => {
  const { t, language } = useLocalization();
  const { colors } = useAppTheme();
  const [serviceFormName, setServiceFormName] = useState("");
  const [serviceFormPrice, setServiceFormPrice] = useState("");

  // Reset form when modal opens or editing service changes
  React.useEffect(() => {
    if (visible) {
      if (editingService) {
        setServiceFormName(
          localizeBuiltInServiceName(editingService.name, language),
        );
        setServiceFormPrice(editingService.price.toString());
      } else {
        setServiceFormName("");
        setServiceFormPrice("");
      }
    }
  }, [visible, editingService, language]);

  const handleSave = () => {
    const price = parsePositiveAmount(serviceFormPrice);
    if (!serviceFormName.trim()) {
      Alert.alert(t("error"), t("serviceNameCannotBeEmpty"));
      return;
    }
    if (price === null) {
      Alert.alert(t("error"), t("priceMustBeValid"));
      return;
    }
    const enteredName = serviceFormName.trim();
    const originalName =
      editingService &&
      enteredName ===
        localizeBuiltInServiceName(editingService.name, language)
        ? editingService.name
        : enteredName;
    onSave(originalName, price);
    setServiceFormName("");
    setServiceFormPrice("");
  };

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View
          style={[
            styles.modalContent,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              borderWidth: 1,
            },
          ]}
        >
          <Text style={[styles.modalTitle, { color: colors.text }]}>
            {editingService ? t("editService") : t("addNewService")}
          </Text>

          <Text style={[styles.label, { color: colors.text }]}>
            {t("serviceName")}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder={t("placeholderServiceName")}
            value={serviceFormName}
            onChangeText={setServiceFormName}
            placeholderTextColor={colors.icon}
            autoFocus={true}
          />

          <Text style={[styles.label, { color: colors.text }]}>
            {t("price")}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder={t("placeholderPrice")}
            value={serviceFormPrice}
            onChangeText={setServiceFormPrice}
            keyboardType="numeric"
            placeholderTextColor={colors.icon}
          />

          <View style={styles.modalButtons}>
            <TouchableOpacity
              style={[styles.modalButton, styles.cancelButton]}
              onPress={onClose}
            >
              <Text style={styles.buttonText}>{t("cancel")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalButton, styles.saveButton]}
              onPress={handleSave}
            >
              <Text style={styles.buttonText}>
                {editingService ? t("update") : t("saveLabel")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

interface Transaction {
  id: number;
  worker: string;
  service: string;
  amount: number;
  paymentMode: string;
  date: string;
  dateISO?: string;
  time: string;
}

const isTodayTransaction = (transaction: Transaction) => {
  const localDate =
    parseStoredLocalDate(transaction.dateISO) ??
    parseStoredLocalDate(transaction.date);
  return (
    formatLocalDateKey(localDate ?? new Date(0)) ===
    formatLocalDateKey(new Date())
  );
};

const normalizeTransaction = (item: any): Transaction => ({
  id: typeof item.id === "number" ? item.id : Number(item.id) || Date.now(),
  worker: item.worker ?? "",
  service: item.service ?? "",
  amount: Number(item.amount) || 0,
  paymentMode: item.paymentMode ?? "Cash",
  date: item.date ?? new Date().toLocaleDateString(),
  dateISO: item.dateISO,
  time:
    item.time ??
    new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }),
});

const SummaryCard = React.memo(
  ({
    totalCollection,
    cashTotal,
    upiTotal,
    showCollection,
    toggleCollectionVisibility,
  }: {
    totalCollection: number;
    cashTotal: number;
    upiTotal: number;
    showCollection: boolean;
    toggleCollectionVisibility: () => void;
  }) => {
    const { t } = useLocalization();
    const { colors } = useAppTheme();
    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderWidth: 1,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            {t("todaysCollection")}
          </Text>
          <TouchableOpacity onPress={toggleCollectionVisibility}>
            <Text style={styles.eyeIcon}>{showCollection ? "🙈" : "👁"}</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.dashboardAmount}>
          {showCollection ? `₹${totalCollection}` : "*****"}
        </Text>
        <View style={styles.collectionRow}>
          <View
            style={[
              styles.collectionPill,
              { backgroundColor: colors.background },
            ]}
          >
            <Text style={[styles.collectionPillLabel, { color: colors.icon }]}>
              {t("cash")}
            </Text>
            <Text style={[styles.collectionPillAmount, { color: colors.text }]}>
              {showCollection ? `₹${cashTotal}` : "***"}
            </Text>
          </View>
          <View
            style={[
              styles.collectionPill,
              { backgroundColor: colors.background },
            ]}
          >
            <Text style={[styles.collectionPillLabel, { color: colors.icon }]}>
              {t("upi")}
            </Text>
            <Text style={[styles.collectionPillAmount, { color: colors.text }]}>
              {showCollection ? `₹${upiTotal}` : "***"}
            </Text>
          </View>
        </View>
      </View>
    );
  },
);
SummaryCard.displayName = "SummaryCard";

const WorkerEarningsSection = React.memo(
  ({
    activeWorkers,
    getWorkerTotal,
    settlements,
  }: {
    activeWorkers: Worker[];
    getWorkerTotal: (workerName: string) => number;
    settlements: any[];
  }) => {
    const { t } = useLocalization();
    const { colors } = useAppTheme();
    return (
      <View>
        <Text style={[styles.sectionHeading, { color: colors.text }]}>
          {t("workerEarnings")}
        </Text>
        {activeWorkers.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.icon }]}>
            {t("noActiveWorkersYet")}
          </Text>
        ) : (
          activeWorkers.map((worker) => {
            const isSettled = settlements.some((s) => s.worker === worker.name);
            return (
              <View
                key={worker.id}
                style={[
                  styles.workerCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <View>
                  <Text style={styles.workerName}>
                    {worker.name}
                    {isSettled ? "  ✅" : ""}
                  </Text>
                </View>
                <View>
                  <Text style={styles.workerAmount}>
                    ₹{getWorkerTotal(worker.name)}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </View>
    );
  },
);
WorkerEarningsSection.displayName = "WorkerEarningsSection";

const TransactionCard = React.memo(
  ({ transaction }: { transaction: Transaction }) => {
    const { colors } = useAppTheme();
    const { language, t } = useLocalization();
    return (
      <View
        style={[
          styles.transactionCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderWidth: 1,
          },
        ]}
      >
        <Text style={[styles.transactionTime, { color: colors.icon }]}>
          {transaction.time}
        </Text>
        <Text style={[styles.workerName, { color: colors.text }]}>
          {transaction.worker}
        </Text>
        <Text style={[styles.transactionService, { color: colors.text }]}>
          {localizeBuiltInServiceName(transaction.service, language)}
        </Text>
        <View style={styles.transactionMetaRow}>
          <Text style={[styles.transactionAmount, { color: colors.tint }]}>
            ₹{transaction.amount}
          </Text>
          <Text style={[styles.transactionMode, { color: colors.icon }]}>
            {transaction.paymentMode === "Cash"
              ? t("cashLabel")
              : transaction.paymentMode === "UPI"
                ? t("upiLabel")
                : transaction.paymentMode}
          </Text>
        </View>
      </View>
    );
  },
);
TransactionCard.displayName = "TransactionCard";

const RecentTransactionsSection = React.memo(
  ({
    transactions,
    onViewAll,
    showViewAll,
  }: {
    transactions: Transaction[];
    onViewAll: () => void;
    showViewAll: boolean;
  }) => {
    const { t } = useLocalization();
    const { colors } = useAppTheme();
    return (
      <View>
        <Text style={[styles.sectionHeading, { color: colors.text }]}>
          {t("recentTransactions")}
        </Text>
        {transactions.length === 0 ? (
          <Text style={[styles.emptyStateText, { color: colors.icon }]}>
            {t("noTransactionsYetToday")}
          </Text>
        ) : (
          <>
            {transactions.map((transaction) => (
              <TransactionCard key={transaction.id} transaction={transaction} />
            ))}
            {showViewAll ? (
              <TouchableOpacity
                style={styles.viewAllButton}
                onPress={onViewAll}
              >
                <Text style={[styles.viewAllText, { color: colors.text }]}>
                  {t("viewAllTransactions")}
                </Text>
              </TouchableOpacity>
            ) : null}
          </>
        )}
      </View>
    );
  },
);
RecentTransactionsSection.displayName = "RecentTransactionsSection";

export default function HomeScreen() {
  const router = useRouter();
  const { status: authStatus } = useAuth();

  // V8.6 - Dynamic services
  const [services, setServices] = useState<Service[]>([]);
  const [selectedService, setSelectedService] = useState("");
  const [amount, setAmount] = useState("");

  // V8.6 - Service Management Modal state
  const [serviceModalVisible, setServiceModalVisible] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);

  const { t, language } = useLocalization();
  const { colors, isDark } = useAppTheme();

  const expenseCategoryKeys = [
    "expenseCategoryRent",
    "expenseCategoryElectricity",
    "expenseCategoryProducts",
    "expenseCategorySalary",
    "expenseCategoryMaintenance",
    "expenseCategoryWater",
    "expenseCategoryInternet",
    "expenseCategoryTeaSnacks",
    "expenseCategoryOther",
  ] as const;

  const expenseCategories = expenseCategoryKeys.map((key) => t(key));

  // screen values: 'home' | 'workers' | 'reports' | 'analytics' | 'expenses' | 'transaction' | 'services'
  const [screen, setScreen] = useState("home");
  const [activeTab, setActiveTab] = useState("home");

  const [selectedWorker, setSelectedWorker] = useState("");
  const [paymentMode, setPaymentMode] = useState("Cash");

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [totalCollection, setTotalCollection] = useState(0);
  const [cashTotal, setCashTotal] = useState(0);
  const [upiTotal, setUpiTotal] = useState(0);
  const [showCollection, setShowCollection] = useState(false);
  const [dayClosed, setDayClosed] = useState(false);
  const [reports, setReports] = useState<any[]>([]);
  const [selectedReport, setSelectedReport] = useState<any>(null);
  const [reportDateFrom, setReportDateFrom] = useState("");
  const [reportDateTo, setReportDateTo] = useState("");
  const [isReportsCalendarVisible, setIsReportsCalendarVisible] = useState(false);
  const [reportSort, setReportSort] = useState<"newest" | "oldest">("newest");
  const [isExportingReport, setIsExportingReport] = useState(false);
  const [isPdfLanguageDialogVisible, setIsPdfLanguageDialogVisible] =
    useState(false);
  const [isExportingRangePdf, setIsExportingRangePdf] = useState(false);
  const [isSavingTransaction, setIsSavingTransaction] = useState(false);
  const [isSavingExpense, setIsSavingExpense] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  // V8.5 - Dynamic workers
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [newWorkerName, setNewWorkerName] = useState("");
  const [settlements, setSettlements] = useState<any[]>([]);

  // V8 — Expenses
  const [expenses, setExpenses] = useState<any[]>([]);
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseCategory, setExpenseCategory] = useState("Rent");
  const [expenseNote, setExpenseNote] = useState("");

  // V8.6 - Initialize default services if none exist
  const initializeDefaultServices = useCallback(async () => {
    const defaultServices = DEFAULT_SERVICES.map((service) => ({ ...service }));

    await AsyncStorage.setItem("services", JSON.stringify(defaultServices));
    return defaultServices;
  }, []);

  // V8.6 - Add new service
  const addService = async (name: string, price: number) => {
    // Check for duplicates
    const nameExists = services.some(
      (s) => s.name.toLowerCase() === name.toLowerCase(),
    );

    if (nameExists) {
      Alert.alert(t("error"), t("duplicateServiceError"));
      return;
    }

    const newService: Service = {
      id: Date.now().toString(),
      name: name,
      price: price,
    };

    const updatedServices = [...services, newService];
    setServices(updatedServices);
    await AsyncStorage.setItem("services", JSON.stringify(updatedServices));
    Alert.alert(
      t("success"),
      t("serviceAddedSuccess", {
        serviceName: localizeBuiltInServiceName(newService.name, language),
      }),
    );
  };

  // V8.6 - Edit service
  const editService = async (name: string, price: number) => {
    if (!editingService) return;

    // Check for duplicates (excluding current service)
    const nameExists = services.some(
      (s) =>
        s.id !== editingService.id &&
        s.name.toLowerCase() === name.toLowerCase(),
    );

    if (nameExists) {
      Alert.alert(t("error"), t("duplicateServiceError"));
      return;
    }

    const updatedServices = services.map((s) =>
      s.id === editingService.id ? { ...s, name: name, price: price } : s,
    );

    setServices(updatedServices);
    await AsyncStorage.setItem("services", JSON.stringify(updatedServices));

    // Update selected service if it was edited
    if (selectedService === editingService.name) {
      setSelectedService(name);
      setAmount(price.toString());
    }

    Alert.alert(
      t("success"),
      t("serviceUpdatedSuccess", {
        serviceName: localizeBuiltInServiceName(name, language),
      }),
    );
  };

  // V8.6 - Delete service with last service protection
  const deleteService = async (serviceId: string, serviceName: string) => {
    // Prevent deleting last service
    if (services.length === 1) {
      Alert.alert(
        t("cannotDeleteTitle"),
        t("cannotDeleteLastService"),
      );
      return;
    }

    // Check if service appears in any historical report
    const serviceInReports = reports.some((report) =>
      report.serviceReport?.some((s: any) => s.service === serviceName),
    );

    const localizedServiceName = localizeBuiltInServiceName(
      serviceName,
      language,
    );
    let warningMessage = t("deleteServiceWarning", {
      serviceName: localizedServiceName,
    });
    if (serviceInReports) {
      warningMessage += `\n\n⚠️ ${t("deleteServiceHistoricalWarning")}`;
    }

    Alert.alert(t("deleteService"), warningMessage, [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("deleteLabel"),
        style: "destructive",
        onPress: async () => {
          const updatedServices = services.filter((s) => s.id !== serviceId);
          setServices(updatedServices);
          await AsyncStorage.setItem(
            "services",
            JSON.stringify(updatedServices),
          );

          // If deleted service was selected, reset selection
          if (selectedService === serviceName) {
            if (updatedServices.length > 0) {
              handleServiceChange(
                updatedServices[0].name,
                updatedServices[0].price,
              );
            } else {
              setSelectedService("");
              setAmount("");
            }
          }

          Alert.alert(
            t("success"),
            t("serviceDeletedSuccess", { serviceName: localizedServiceName }),
          );
        },
      },
    ]);
  };

  // V8.6 - Open service modal for add/edit
  const openServiceModal = (service?: Service) => {
    setEditingService(service || null);
    setServiceModalVisible(true);
  };

  // V8.6 - Handle service save from modal
  const handleServiceSave = (name: string, price: number) => {
    if (editingService) {
      editService(name, price);
    } else {
      addService(name, price);
    }
    setServiceModalVisible(false);
    setEditingService(null);
  };

  // V8.6 - Handle service selection with price autofill
  const handleServiceChange = (serviceName: string, servicePrice?: number) => {
    setSelectedService(serviceName);
    if (servicePrice !== undefined) {
      setAmount(servicePrice.toString());
    } else {
      const service = services.find((item) => item.name === serviceName);
      if (service) setAmount(service.price.toString());
    }
  };

  // V8.5 - Initialize default workers if none exist
  const initializeDefaultWorkers = useCallback(async () => {
    const defaultWorkers: Worker[] = [
      { id: "1", name: "Pankaj", active: true },
      { id: "2", name: "Ajit", active: true },
      { id: "3", name: "Abhijit", active: true },
    ];

    await AsyncStorage.setItem("workers", JSON.stringify(defaultWorkers));
    return defaultWorkers;
  }, []);

  // V8.5 - Add new worker
  const addWorker = async () => {
    if (!newWorkerName.trim()) {
      Alert.alert(t("error"), t("workerNameCannotBeEmpty"));
      return;
    }

    const nameExists = workers.some(
      (w) => w.name.toLowerCase() === newWorkerName.trim().toLowerCase(),
    );

    if (nameExists) {
      Alert.alert(t("error"), t("duplicateWorkerError"));
      return;
    }

    const newWorker: Worker = {
      id: Date.now().toString(),
      name: newWorkerName.trim(),
      active: true,
    };

    const updatedWorkers = [...workers, newWorker];
    setWorkers(updatedWorkers);
    await AsyncStorage.setItem("workers", JSON.stringify(updatedWorkers));

    setNewWorkerName("");
    Alert.alert(
      t("success"),
      t("workerAddedSuccess", { workerName: newWorker.name }),
    );
  };

  // V8.5 - Deactivate worker
  const deactivateWorker = async (workerId: string, workerName: string) => {
    const activeCount = workers.filter((w) => w.active).length;

    if (activeCount === 1 && workers.find((w) => w.id === workerId)?.active) {
      Alert.alert(
        t("cannotDeactivateTitle"),
        t("cannotDeactivateLastWorker"),
      );
      return;
    }

    const hasTransactions = transactions.some((t) => t.worker === workerName);
    if (hasTransactions) {
      Alert.alert(
        t("cannotDeactivateTitle"),
        t("workerHasTransactionsToday", { workerName }),
      );
      return;
    }

    Alert.alert(
      t("deactivateWorkerTitle"),
      t("deactivateWorkerConfirm", { workerName }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("deactivate"),
          style: "destructive",
          onPress: async () => {
            const updatedWorkers = workers.map((w) =>
              w.id === workerId ? { ...w, active: false } : w,
            );
            setWorkers(updatedWorkers);
            await AsyncStorage.setItem(
              "workers",
              JSON.stringify(updatedWorkers),
            );

            if (selectedWorker === workerName) {
              const activeWorkersList = updatedWorkers.filter((w) => w.active);
              setSelectedWorker(
                activeWorkersList.length > 0 ? activeWorkersList[0].name : "",
              );
            }

            Alert.alert(
              t("success"),
              t("workerDeactivated", { workerName }),
            );
          },
        },
      ],
    );
  };

  // V8.5 - Reactivate worker
  const reactivateWorker = async (workerId: string, workerName: string) => {
    Alert.alert(
      t("reactivateWorkerTitle"),
      t("reactivateWorkerConfirm", { workerName }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("reactivate"),
          onPress: async () => {
            const updatedWorkers = workers.map((w) =>
              w.id === workerId ? { ...w, active: true } : w,
            );
            setWorkers(updatedWorkers);
            await AsyncStorage.setItem(
              "workers",
              JSON.stringify(updatedWorkers),
            );
            Alert.alert(
              t("success"),
              t("workerReactivated", { workerName }),
            );
          },
        },
      ],
    );
  };

  const loadAllData = useCallback(async () => {
    try {
      // V8.6 - Load services with proper migration
      let savedServices = await AsyncStorage.getItem("services");
      let loadedServices: Service[] = [];

      if (!savedServices) {
        loadedServices = await initializeDefaultServices();
      } else {
        const parsedServices = parseJsonArray(savedServices);
        if (parsedServices === null) {
          console.error(
            "Stored services JSON is invalid or not an array; leaving stored data untouched.",
          );
        } else {
          try {
            loadedServices = normalizeStoredServices(parsedServices);
            await AsyncStorage.setItem(
              "services",
              JSON.stringify(loadedServices),
            );
            setServices(loadedServices);
          } catch (error) {
            console.error("Stored services data could not be normalized", error);
          }
        }
      }

      if (!savedServices) setServices(loadedServices);

      // Set default selected service
      // V8.5 - Load workers
      let savedWorkers = await AsyncStorage.getItem("workers");
      let loadedWorkers: Worker[] = [];

      if (!savedWorkers) {
        loadedWorkers = await initializeDefaultWorkers();
      } else {
        const parsedWorkers = parseJsonArray(savedWorkers);
        if (parsedWorkers === null) {
          console.error(
            "Stored workers JSON is invalid or not an array; leaving stored data untouched.",
          );
        } else {
          loadedWorkers = parsedWorkers.map((w: any) => ({
            id: w.id || Date.now().toString() + Math.random(),
            name: w.name || w,
            active: w.active ?? true,
          }));
          await AsyncStorage.setItem("workers", JSON.stringify(loadedWorkers));
          setWorkers(loadedWorkers);
        }
      }

      if (!savedWorkers) setWorkers(loadedWorkers);

      // Load transactions
      const saved = await AsyncStorage.getItem("transactions");
      if (saved === null) {
        setTransactions([]);
        setTotalCollection(0);
        setCashTotal(0);
        setUpiTotal(0);
      } else {
        const parsed = parseJsonArray(saved);
        if (parsed === null) {
          console.error(
            "Stored transactions JSON is invalid or not an array; leaving stored data untouched.",
          );
        } else {
          const normalized = deduplicateById(
            parsed.map(normalizeTransaction),
          );
          setTransactions(normalized);
          setTotalCollection(
            sumRecordsMoney(normalized, (item) => item.amount),
          );
          setCashTotal(
            sumRecordsMoney(
              normalized.filter((item) => item.paymentMode === "Cash"),
              (item) => item.amount,
            ),
          );
          setUpiTotal(
            sumRecordsMoney(
              normalized.filter((item) => item.paymentMode === "UPI"),
              (item) => item.amount,
            ),
          );
        }
      }

      const savedReports = await AsyncStorage.getItem("reports");
      if (savedReports !== null) {
        const parsedReports = parseJsonArray(savedReports);
        if (parsedReports === null) {
          console.error(
            "Stored reports JSON is invalid or not an array; leaving stored data untouched.",
          );
        } else {
          setReports(parsedReports);
        }
      } else {
        setReports([]);
      }

      const savedDayClosed = await AsyncStorage.getItem("dayClosed");
      setDayClosed(savedDayClosed === "true");

      const savedSettlements = await AsyncStorage.getItem("settlements");
      if (savedSettlements !== null) {
        const parsedSettlements = parseJsonArray(savedSettlements);
        if (parsedSettlements === null) {
          console.error(
            "Stored settlements JSON is invalid or not an array; leaving stored data untouched.",
          );
        } else {
          setSettlements(parsedSettlements);
        }
      } else {
        setSettlements([]);
      }

      const savedExpenses = await AsyncStorage.getItem("expenses");
      if (savedExpenses !== null) {
        const parsedExpenses = parseJsonArray(savedExpenses);
        if (parsedExpenses === null) {
          console.error(
            "Stored expenses JSON is invalid or not an array; leaving stored data untouched.",
          );
        } else {
          setExpenses(parsedExpenses);
        }
      } else {
        setExpenses([]);
      }
    } catch (error) {
      console.log(error);
    }
    setIsLoaded(true);
  }, [initializeDefaultServices, initializeDefaultWorkers]);

  useEffect(() => {
    if (services.length > 0 && !selectedService) {
      setSelectedService(services[0].name);
      setAmount(services[0].price.toString());
    }
  }, [services, selectedService]);

  useEffect(() => {
    const firstActiveWorker = workers.find((worker) => worker.active);
    if (firstActiveWorker && !selectedWorker) {
      setSelectedWorker(firstActiveWorker.name);
    }
  }, [workers, selectedWorker]);

  useEffect(() => {
    if (authStatus !== "authenticated") {
      return;
    }

    void loadAllData();

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void loadAllData();
      }
    });
    const restoreSubscription = DeviceEventEmitter.addListener(
      "pankaj:salon-data-restored",
      () => void loadAllData(),
    );

    return () => {
      subscription.remove();
      restoreSubscription.remove();
    };
  }, [authStatus, loadAllData]);

  const saveTransaction = async () => {
    if (isSavingTransaction) return;
    setIsSavingTransaction(true);
    const transactionAmount = parsePositiveAmount(amount);
    if (transactionAmount === null) {
      Alert.alert(
        t("invalidAmountTitle"),
        t("invalidAmountMessage"),
      );
      setIsSavingTransaction(false);
      return;
    }

    const now = new Date();
    let transactionId = now.getTime();
    while (transactions.some((transaction) => transaction.id === transactionId)) {
      transactionId += 1;
    }
    const newTransaction: Transaction = {
      id: transactionId,
      worker: selectedWorker,
      service: selectedService,
      amount: transactionAmount,
      paymentMode,
      date: now.toLocaleDateString(),
      dateISO: now.toISOString(),
      time: now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }),
    };

    const updatedTransactions = [newTransaction, ...transactions];
    try {
      await AsyncStorage.setItem(
        "transactions",
        JSON.stringify(updatedTransactions),
      );
    } catch (error) {
      console.error("Failed to save transaction", error);
      Alert.alert(t("error"), t("saveFailed"));
      setIsSavingTransaction(false);
      return;
    }

    setTransactions(updatedTransactions);
    const updatedTotal = totalCollection + transactionAmount;
    setTotalCollection(updatedTotal);
    if (paymentMode === "Cash") setCashTotal(cashTotal + transactionAmount);
    if (paymentMode === "UPI") setUpiTotal(upiTotal + transactionAmount);

    const activeWorkersList = workers.filter((w) => w.active);
    setSelectedWorker(
      activeWorkersList.length > 0 ? activeWorkersList[0].name : "",
    );
    if (services.length > 0) {
      setSelectedService(services[0].name);
      setAmount(services[0].price.toString());
    }
    setPaymentMode("Cash");
    navigateTo("home");
    setIsSavingTransaction(false);
  };

  // V8 — Save Expense
  const saveExpense = async () => {
    if (isSavingExpense) return;
    setIsSavingExpense(true);
    const numericAmount = parsePositiveAmount(expenseAmount);
    if (numericAmount === null) {
      Alert.alert(t("invalidAmountTitle"), t("invalidExpenseAmount"));
      setIsSavingExpense(false);
      return;
    }

    const now = new Date();
    const newExpense = {
      id: Date.now(),
      amount: numericAmount,
      category: expenseCategory,
      note: expenseNote.trim(),
      date: now.toLocaleDateString(),
      dateISO: now.toISOString(),
      time: now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }),
    };

    const updatedExpenses = [newExpense, ...expenses];
    try {
      await AsyncStorage.setItem("expenses", JSON.stringify(updatedExpenses));
    } catch (error) {
      console.error("Failed to save expense", error);
      Alert.alert(t("error"), t("saveFailed"));
      setIsSavingExpense(false);
      return;
    }

    setExpenses(updatedExpenses);
    setExpenseAmount("");
    setExpenseCategory("Rent");
    setExpenseNote("");

    Alert.alert(
      t("saved"),
      t("expenseSavedSuccess", {
        amount: newExpense.amount,
        category: localizeBuiltInExpenseCategory(newExpense.category, language),
      }),
    );
    setIsSavingExpense(false);
  };

  // V8 — Delete Expense
  const deleteExpense = async (id: number) => {
    Alert.alert(
      t("deleteExpense"),
      t("deleteExpenseConfirm"),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("deleteLabel"),
          style: "destructive",
          onPress: async () => {
            const updated = expenses.filter((e) => e.id !== id);
            try {
              await AsyncStorage.setItem("expenses", JSON.stringify(updated));
            } catch (error) {
              console.error("Failed to delete expense", error);
              Alert.alert(t("error"), t("saveFailed"));
              return;
            }
            setExpenses(updated);
          },
        },
      ],
    );
  };

  // V8 — Expense helpers
  const getTodayExpenses = () => {
    const todayKey = formatLocalDateKey(new Date());
    return expenses.filter((expense) => {
      const storedDate =
        parseStoredLocalDate(expense.dateISO) ??
        parseStoredLocalDate(expense.date);
      return storedDate
        ? formatLocalDateKey(storedDate) === todayKey
        : expense.date === new Date().toLocaleDateString();
    });
  };

  const getTodayExpenseTotal = () =>
    sumRecordsMoney(getTodayExpenses(), (expense) => expense.amount);

  const getMonthlyExpenseTotal = () => {
    const now = new Date();
    const monthlyExpenses = expenses.filter((e) => {
        const d = e.dateISO ? new Date(e.dateISO) : new Date(e.date);
        return (
          d.getMonth() === now.getMonth() &&
          d.getFullYear() === now.getFullYear()
        );
      });
    return sumRecordsMoney(monthlyExpenses, (expense) => expense.amount);
  };

  const getMonthlyRevenueTotal = () => {
    const now = new Date();
    return sumRecordsMoney(
      reports.filter((r) => {
        const d = r.dateISO ? new Date(r.dateISO) : new Date(r.date);
        return (
          d.getMonth() === now.getMonth() &&
          d.getFullYear() === now.getFullYear()
        );
      }),
      (report) => report.totalCollection,
    );
  };

  const closeDay = () => {
    if (totalCollection === 0) {
      Alert.alert(
        t("noTransactions"),
        t("noTransactionsBeforeClosing"),
      );
      return;
    }

    const todayExpenseTotal = getTodayExpenseTotal();
    const todayProfit = totalCollection - todayExpenseTotal;

    Alert.alert(
      t("closeDay"),
      t("closeDayConfirm", {
        totalCollection,
        todayExpenseTotal,
        todayProfit,
        cashTotal,
        upiTotal,
      }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("closeDay"),
          onPress: async () => {
            // FIX: Only include active workers in reports
            const workerReport = workers
              .filter((w) => w.active)
              .map((worker) => {
                const workDone = getWorkerTotal(worker.name);
                return {
                  worker: worker.name,
                  workDone,
                  share: calculateWorkerShare(worker.name, "Pankaj", workDone),
                };
              });

            const now = new Date();
            const serviceReport = services.map((service) => ({
              service: service.name,
              count: transactions.filter((t) => t.service === service.name)
                .length,
            }));

            const report = {
              date: now.toLocaleDateString(),
              dateISO: now.toISOString(),
              closedAt: now.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                hour12: true,
              }),
              totalCollection,
              cashTotal,
              upiTotal,
              workerReport,
              serviceReport,
              expenses: getTodayExpenses(),
              totalExpenses: todayExpenseTotal,
              profit: todayProfit,
            };

            const updatedReports = [report, ...reports];
            try {
              await safelyCloseDay(
                AsyncStorage as unknown as KeyValueStore,
                JSON.stringify(updatedReports),
              );
              setReports(updatedReports);
              setTransactions([]);
              setTotalCollection(0);
              setCashTotal(0);
              setUpiTotal(0);
              setDayClosed(true);
            } catch (error) {
              console.error("Could not close day safely", error);
              Alert.alert(t("error"), t("saveFailed"));
            }
          },
        },
      ],
    );
  };

  const startNewDay = async () => {
    try {
      await safelyStartNewDay(AsyncStorage as unknown as KeyValueStore);
      setSettlements([]);
      setDayClosed(false);
    } catch (error) {
      console.error("Could not start new day safely", error);
      Alert.alert(t("error"), t("saveFailed"));
    }
  };

  const downloadSelectedReport = async (language: DailyReportPdfLanguage) => {
    if (!selectedReport || isExportingReport) return;

    setIsPdfLanguageDialogVisible(false);
    setIsExportingReport(true);
    try {
      const reportForPdf = {
        ...selectedReport,
        serviceReport: selectedReport.serviceReport?.map((item: any) => ({
          ...item,
          service: localizeBuiltInServiceName(item.service, language),
        })),
        expenses: selectedReport.expenses?.map((expense: any) => ({
          ...expense,
          category: localizeBuiltInExpenseCategory(
            expense.category,
            language,
          ),
        })),
      };
      await downloadDailyReportPdf(
        reportForPdf,
        getDailyReportPdfLabels(language),
      );
    } catch (error) {
      console.error("Failed to generate or save the selected daily report", error);
      Alert.alert(
        t("error"),
        error instanceof Error && error.name === "DailyReportPdfOpenError"
          ? t("pdfOpenFailed")
          : t("pdfGenerationFailed"),
      );
    } finally {
      setIsExportingReport(false);
    }
  };

  const choosePdfLanguage = () => {
    if (!selectedReport || isExportingReport) return;
    setIsPdfLanguageDialogVisible(true);
  };

  const activeWorkerObjects = useMemo(
    () => workers.filter((w) => w.active),
    [workers],
  );
  const activeWorkerNames = useMemo(
    () => activeWorkerObjects.map((w) => w.name),
    [activeWorkerObjects],
  );
  const isReportDateRangeInvalid =
    (reportDateFrom !== "" && !isValidDateRangeValue(reportDateFrom)) ||
    (reportDateTo !== "" && !isValidDateRangeValue(reportDateTo)) ||
    (reportDateFrom !== "" &&
      reportDateTo !== "" &&
      reportDateFrom > reportDateTo);
  const filteredReports = useMemo(() => {
    const filtered = reports
      .map((report, index) => ({ report, index }))
      .filter(({ report }) => {
          if (isReportDateRangeInvalid) return false;
          if (!reportDateFrom && !reportDateTo) return true;

          const reportDate = tryResolveReportDate(report);
          if (!reportDate) return false;
          const reportDateKey = formatLocalDateKey(reportDate);

          return (
            (!reportDateFrom || reportDateKey >= reportDateFrom) &&
            (!reportDateTo || reportDateKey <= reportDateTo)
          );
        });
    return [...filtered].sort((a, b) => {
      const aDate = tryResolveReportDate(a.report)?.getTime() ?? 0;
      const bDate = tryResolveReportDate(b.report)?.getTime() ?? 0;
      return reportSort === "newest" ? bDate - aDate : aDate - bDate;
    });
  }, [reports, reportDateFrom, reportDateTo, isReportDateRangeInvalid, reportSort]);

  const todayTransactions = useMemo(
    () => transactions.filter(isTodayTransaction).sort((a, b) => b.id - a.id),
    [transactions],
  );
  const visibleTransactions = useMemo(
    () => todayTransactions.slice(0, 10),
    [todayTransactions],
  );
  const showViewAllTransactions = todayTransactions.length > 10;

  const getWorkerTotal = (workerName: string) => {
    return sumRecordsMoney(
      transactions.filter((item) => item.worker === workerName),
      (item) => item.amount,
    );
  };

  const navigateTo = (s: string) => {
    setScreen(s);
    if (
      [
        "home",
        "workers",
        "reports",
        "analytics",
        "expenses",
        "services",
      ].includes(s)
    ) {
      setActiveTab(s);
    }
  };

  const navigateToTransactionHistory = () => {
    setScreen("transactionHistory");
  };

  if (!isLoaded) {
    return (
      <View
        style={[
          styles.loadingContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <Text style={{ color: colors.text }}>{t("loading")}</Text>
      </View>
    );
  }

  // ── Bottom Navigation Bar ────────────────────────
  const BottomNav = () => (
    <View
      style={[
        styles.bottomNav,
        { backgroundColor: colors.background, borderTopColor: colors.border },
      ]}
    >
      {[
        { key: "home", icon: "🏠", label: t("homeTab") },
        { key: "workers", icon: "👨", label: t("featureWorkers") },
        { key: "services", icon: "✂️", label: t("featureServices") },
        { key: "reports", icon: "📁", label: t("featureReports") },
        { key: "analytics", icon: "📊", label: t("featureAnalytics") },
        { key: "expenses", icon: "💰", label: t("featureExpenses") },
        { key: "more", icon: "⚙️", label: t("moreTab") },
      ].map((tab) => (
        <TouchableOpacity
          key={tab.key}
          accessibilityRole="button"
          accessibilityLabel={tab.label}
          accessibilityState={{ selected: activeTab === tab.key }}
          style={[
            styles.navTab,
            activeTab === tab.key && { borderTopColor: colors.tint },
          ]}
          onPress={() =>
            tab.key === "more"
              ? router.push("/(tabs)/settings")
              : navigateTo(tab.key)
          }
        >
          <View style={styles.navTabContent}>
            <Text style={styles.navTabIcon}>{tab.icon}</Text>
            <Text
              style={[
                styles.navTabText,
                { color: activeTab === tab.key ? colors.text : colors.icon },
              ]}
            >
              {tab.label}
            </Text>
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );

  // ── Services Screen ──────────────────────────────
  if (screen === "services") {
    return (
      <View
        style={[styles.screenWrapper, { backgroundColor: colors.background }]}
      >
        <ScrollView
          style={[styles.container, { backgroundColor: colors.background }]}
        >
          <Text style={[styles.title, { color: colors.text }]}>
            {t("serviceManagement")}
          </Text>

          {/* Add Service Button */}
          <TouchableOpacity
            style={styles.addServiceButton}
            onPress={() => openServiceModal()}
          >
            <Text style={styles.addServiceButtonText}>
              {t("addServiceButton")}
            </Text>
          </TouchableOpacity>

          {/* Services List */}
          <Text style={[styles.sectionHeading, { color: colors.text }]}>
            {t("servicesList")}
          </Text>

          {services.length === 0 ? (
            <View
              style={[
                styles.emptyStateCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              <Text style={[styles.emptyStateText, { color: colors.text }]}>
                {t("noServicesFound")}
              </Text>
              <Text style={[styles.emptyStateSubText, { color: colors.icon }]}>
                {t("addServiceToContinue")}
              </Text>
            </View>
          ) : (
            services.map((service) => (
              <View
                key={service.id}
                style={[
                  styles.serviceCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <View style={styles.serviceInfo}>
                  <Text style={[styles.serviceName, { color: colors.text }]}>
                    {localizeBuiltInServiceName(service.name, language)}
                  </Text>
                  <Text style={styles.servicePrice}>₹{service.price}</Text>
                </View>
                <View style={styles.serviceActions}>
                  <TouchableOpacity
                    style={styles.editServiceButton}
                    onPress={() => openServiceModal(service)}
                  >
                    <Text style={styles.actionButtonText}>{t("edit")}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.deleteServiceButton}
                    onPress={() => deleteService(service.id, service.name)}
                  >
                    <Text style={styles.actionButtonText}>
                      {t("deleteIconLabel")}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}

          {/* Info Note */}
          {services.length > 0 && (
            <View style={styles.infoNote}>
              <Text style={styles.infoNoteText}>
                {t("infoNote")}
              </Text>
            </View>
          )}
        </ScrollView>
        <BottomNav />
        <ServiceModalComponent
          visible={serviceModalVisible}
          onClose={() => {
            setServiceModalVisible(false);
            setEditingService(null);
          }}
          onSave={handleServiceSave}
          editingService={editingService}
        />
      </View>
    );
  }

  // ── Add Transaction Screen ───────────────────────
  if (screen === "transaction") {
    if (activeWorkerNames.length === 0) {
      return (
        <View
          style={[styles.screenWrapper, { backgroundColor: colors.background }]}
        >
          <ScrollView
            style={[styles.container, { backgroundColor: colors.background }]}
          >
            <Text style={[styles.title, { color: colors.text }]}>
              {t("addTransaction")}
            </Text>
            <View
              style={[
                styles.emptyStateCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              <Text style={[styles.emptyStateText, { color: colors.text }]}>
                {t("noActiveWorkersFound")}
              </Text>
              <Text style={[styles.emptyStateSubText, { color: colors.icon }]}>
                {t("pleaseAddWorkersFirst")}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigateTo("workers")}
            >
              <Text style={styles.buttonText}>{t("goToWorkers")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigateTo("home")}
            >
              <Text style={styles.buttonText}>{t("goBack")}</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      );
    }

    if (services.length === 0) {
      return (
        <View
          style={[styles.screenWrapper, { backgroundColor: colors.background }]}
        >
          <ScrollView
            style={[styles.container, { backgroundColor: colors.background }]}
          >
            <Text style={[styles.title, { color: colors.text }]}>
              {t("addTransaction")}
            </Text>
            <View
              style={[
                styles.emptyStateCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              <Text style={[styles.emptyStateText, { color: colors.text }]}>
                {t("noServicesAvailableTitle")}
              </Text>
              <Text style={[styles.emptyStateSubText, { color: colors.icon }]}>
                {t("pleaseAddServicesFirst")}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigateTo("services")}
            >
              <Text style={styles.buttonText}>{t("goToServices")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigateTo("home")}
            >
              <Text style={styles.buttonText}>{t("goBack")}</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      );
    }

    return (
      <View
        style={[styles.screenWrapper, { backgroundColor: colors.background }]}
      >
        <ScrollView
          style={[styles.container, { backgroundColor: colors.background }]}
        >
          <Text style={[styles.title, { color: colors.text }]}>
            {t("addTransaction")}
          </Text>

          <Text style={[styles.label, { color: colors.text }]}>
            {t("worker")}
          </Text>
          <Picker
            style={{
              color: colors.text,
              backgroundColor: colors.card,
              height: 52,
              fontSize: 16,
            }}
            dropdownIconColor={colors.icon}
            selectedValue={selectedWorker}
            onValueChange={(value) => setSelectedWorker(value)}
          >
            {activeWorkerNames.map((worker) => (
              <Picker.Item
                key={worker}
                label={worker}
                value={worker}
                color={colors.text}
                style={{ backgroundColor: colors.card, fontSize: 16 }}
              />
            ))}
          </Picker>

          <Text style={[styles.label, { color: colors.text }]}>
            {t("service")}
          </Text>
          <Picker
            style={{
              color: colors.text,
              backgroundColor: colors.card,
              height: 48,
            }}
            dropdownIconColor={colors.icon}
            selectedValue={selectedService}
            onValueChange={(value) => {
              const service = services.find((s) => s.name === value);
              if (service) {
                handleServiceChange(value, service.price);
              }
            }}
          >
            {services.map((service) => (
              <Picker.Item
                key={service.id}
                label={`${localizeBuiltInServiceName(service.name, language)} (₹${service.price})`}
                value={service.name}
                color={colors.text}
                style={{ backgroundColor: colors.card }}
              />
            ))}
          </Picker>

          <Text style={[styles.label, { color: colors.text }]}>
            {t("amount")}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
            placeholder={t("enterAmount")}
            placeholderTextColor={colors.icon}
          />

          <Text style={[styles.label, { color: colors.text }]}>
            {t("paymentMode")}
          </Text>
          <Picker
            style={{
              color: colors.text,
              backgroundColor: colors.card,
              height: 48,
            }}
            dropdownIconColor={colors.icon}
            selectedValue={paymentMode}
            onValueChange={(value) => setPaymentMode(value)}
          >
            <Picker.Item
              label={t("cashLabel")}
              value="Cash"
              color={colors.text}
              style={{ backgroundColor: colors.card }}
            />
            <Picker.Item
              label={t("upiLabel")}
              value="UPI"
              color={colors.text}
              style={{ backgroundColor: colors.card }}
            />
          </Picker>

          <TouchableOpacity
            disabled={isSavingTransaction}
            style={[styles.saveButton, isSavingTransaction && { opacity: 0.65 }]}
            onPress={saveTransaction}
          >
            <Text style={styles.buttonText}>{t("saveTransaction")}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigateTo("home")}
          >
            <Text style={styles.buttonText}>{t("back")}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ── Transaction History Screen ───────────────────
  if (screen === "transactionHistory") {
    return (
      <View
        style={[styles.screenWrapper, { backgroundColor: colors.background }]}
      >
        <ScrollView
          style={[styles.container, { backgroundColor: colors.background }]}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => setScreen("home")}
          >
            <Text style={styles.buttonText}>{t("goBackToDashboard")}</Text>
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.text }]}>
            {t("transactionsTitle")}
          </Text>
          {todayTransactions.length === 0 ? (
            <Text style={[styles.emptyStateText, { color: colors.icon }]}>
              {t("noTransactionsYetToday")}
            </Text>
          ) : (
            todayTransactions.map((transaction) => (
              <TransactionCard key={transaction.id} transaction={transaction} />
            ))
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
        <BottomNav />
      </View>
    );
  }

  // ── Expenses Screen ──────────────────────────────
  if (screen === "expenses") {
    const todayExpenseTotal = getTodayExpenseTotal();
    const monthlyExpenseTotal = getMonthlyExpenseTotal();
    const monthlyRevenue = getMonthlyRevenueTotal() + totalCollection;
    const todayProfit = totalCollection - todayExpenseTotal;
    const monthlyProfit = monthlyRevenue - monthlyExpenseTotal;
    const todayProfitPalette = getProfitPalette(todayProfit, isDark);
    const monthlyProfitPalette = getProfitPalette(monthlyProfit, isDark);

    return (
      <View
        style={[styles.screenWrapper, { backgroundColor: colors.background }]}
      >
        <ScrollView
          style={[styles.container, { backgroundColor: colors.background }]}
        >
          <Text style={[styles.title, { color: colors.text }]}>
            {t("expensesTitle")}
          </Text>

          <View
            style={[
              styles.card,
              {
                backgroundColor: todayProfitPalette.background,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {t("todaysProfit")}
            </Text>
            <Text
              style={[
                styles.dashboardAmount,
                { color: todayProfitPalette.amount },
              ]}
            >
              ₹{todayProfit}
            </Text>
            <Text style={styles.dashboardInfo}>
              {t("revenue")} : ₹{totalCollection}
            </Text>
            <Text style={styles.dashboardInfo}>
              {t("expenses")} : ₹{todayExpenseTotal}
            </Text>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: monthlyProfitPalette.background },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {t("monthlyProfit")}
            </Text>
            <Text
              style={[
                styles.dashboardAmount,
                { color: monthlyProfitPalette.amount },
              ]}
            >
              ₹{monthlyProfit}
            </Text>
            <Text style={styles.dashboardInfo}>
              {t("revenue")} : ₹{monthlyRevenue}
            </Text>
            <Text style={styles.dashboardInfo}>
              {t("expenses")} : ₹{monthlyExpenseTotal}
            </Text>
          </View>

          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {t("expenseSummary")}
            </Text>
            <Text style={[styles.dashboardInfo, { color: colors.text }]}>
              {t("todayLabel")} : ₹{todayExpenseTotal}
            </Text>
            <Text style={[styles.dashboardInfo, { color: colors.icon }]}>
              {t("month")} : ₹{monthlyExpenseTotal}
            </Text>
          </View>

          <Text style={[styles.sectionHeading, { color: colors.text }]}>
            {t("addExpense")}
          </Text>

          <Text style={[styles.label, { color: colors.text }]}>
            {t("amount")}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            value={expenseAmount}
            onChangeText={setExpenseAmount}
            keyboardType="numeric"
            placeholder={t("placeholderExpenseAmount")}
            placeholderTextColor={colors.icon}
          />

          <Text style={[styles.label, { color: colors.text }]}>
            {t("category")}
          </Text>
          <View
            style={[
              styles.pickerWrapper,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Picker
              selectedValue={localizeBuiltInExpenseCategory(
                expenseCategory,
                language,
              )}
              style={{
                color: colors.text,
                backgroundColor: colors.card,
                height: 48,
              }}
              dropdownIconColor={colors.icon}
              onValueChange={(value) => setExpenseCategory(value)}
            >
              {expenseCategories.map((cat) => (
                <Picker.Item
                  key={cat}
                  label={cat}
                  value={cat}
                  color={colors.text}
                  style={{ backgroundColor: colors.card }}
                />
              ))}
            </Picker>
          </View>

          <Text style={[styles.label, { color: colors.text }]}>
            {t("noteOptional")}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            value={expenseNote}
            onChangeText={setExpenseNote}
            placeholder={t("placeholderExpenseNote")}
            placeholderTextColor="#aaa"
          />

          <TouchableOpacity
            disabled={isSavingExpense}
            style={[styles.saveButton, isSavingExpense && { opacity: 0.65 }]}
            onPress={saveExpense}
          >
            <Text style={styles.buttonText}>{t("saveExpense")}</Text>
          </TouchableOpacity>

          <Text style={[styles.sectionHeading, { color: colors.text }]}>
            {t("expenseSummary")}
          </Text>

          {expenses.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.icon }]}>
              {t("expenseRecordNone")}
            </Text>
          ) : (
            expenses.map((e) => (
              <View
                key={e.id}
                style={[
                  styles.expenseCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <View style={styles.expenseLeft}>
                  <Text style={styles.expenseCategory}>                  {localizeBuiltInExpenseCategory(
                    e.category,
                    language,
                  )}</Text>
                  {e.note ? (
                    <Text style={[styles.expenseNote, { color: colors.icon }]}>
                      {e.note}
                    </Text>
                  ) : null}
                  <Text style={[styles.expenseDate, { color: colors.icon }]}>
                    {e.date} • {e.time}
                  </Text>
                </View>
                <View style={styles.expenseRight}>
                  <Text style={styles.expenseAmount}>₹{e.amount}</Text>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => deleteExpense(e.id)}
                  >
                    <Text style={styles.deleteText}>🗑</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
        <BottomNav />
      </View>
    );
  }

  // ── Workers Screen ───────────────────────────────
  if (screen === "workers") {
    const settleWorker = (name: string) => {
      const alreadySettled = settlements.find((s) => s.worker === name);
      if (alreadySettled) {
        Alert.alert(
          t("alreadySettled"),
          t("alreadySettledMessage", {
            name,
            amount: alreadySettled.amount,
            time: alreadySettled.settledAt,
          }),
        );
        return;
      }

      const workerTransactions = transactions.filter((t) => t.worker === name);
      if (workerTransactions.length === 0) {
        Alert.alert(
          t("noTransactions"),
          t("workerNoTransactionsToday", { workerName: name }),
        );
        return;
      }

      const breakdown = workerTransactions
        .map(
          (t) =>
            `${localizeBuiltInServiceName(t.service, language)}  ₹${t.amount}`,
        )
        .join("\n");
      const total = workerTransactions.reduce((s, t) => s + t.amount, 0);
      const share = calculateWorkerShare(name, "Pankaj", total);

      Alert.alert(
        t("settleWorkerTitle", { workerName: name }),
        t("settleWorkerDetails", { breakdown, total, share }),
        [
          { text: t("cancel"), style: "cancel" },
          {
            text: t("payShare", { amount: share }),
            onPress: async () => {
              const now = new Date();
              const newSettlement = {
                worker: name,
                amount: share,
                settledAt: now.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                }),
              };
              const updated = [...settlements, newSettlement];
              setSettlements(updated);
              await AsyncStorage.setItem(
                "settlements",
                JSON.stringify(updated),
              );
              Alert.alert(
                t("settled"),
                t("settledSuccessfully", { name, amount: share }),
              );
            },
          },
        ],
      );
    };

    const activeCount = workers.filter((w) => w.active).length;
    const inactiveCount = workers.filter((w) => !w.active).length;

    const sortedWorkers = [...workers].sort((a, b) => {
      if (a.active === b.active) return a.name.localeCompare(b.name);
      return a.active ? -1 : 1;
    });

    return (
      <View
        style={[styles.screenWrapper, { backgroundColor: colors.background }]}
      >
        <ScrollView
          style={[styles.container, { backgroundColor: colors.background }]}
        >
          <Text style={[styles.title, { color: colors.text }]}>
            {t("workerManagement")}
          </Text>

          <View
            style={[
              styles.statsCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{activeCount}</Text>
              <Text style={[styles.statLabel, { color: colors.icon }]}>
                {t("activeWorkers")}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{inactiveCount}</Text>
              <Text style={[styles.statLabel, { color: colors.icon }]}>
                {t("inactiveWorkers")}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.addWorkerCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {t("addNewWorker")}
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              placeholder={t("enterWorkerName")}
              value={newWorkerName}
              onChangeText={setNewWorkerName}
              placeholderTextColor={colors.icon}
            />
            <TouchableOpacity style={styles.saveButton} onPress={addWorker}>
              <Text style={styles.buttonText}>{t("saveWorker")}</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.sectionHeading, { color: colors.text }]}>
            {t("workersList")}
          </Text>

          {workers.length === 0 ? (
            <View
              style={[
                styles.emptyStateCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              <Text style={[styles.emptyStateText, { color: colors.text }]}>
                {t("noWorkersFound")}
              </Text>
              <Text style={[styles.emptyStateSubText, { color: colors.icon }]}>
                {t("addWorkerContinue")}
              </Text>
            </View>
          ) : (
            sortedWorkers.map((worker, index) => {
              const isSettled = settlements.some(
                (s) => s.worker === worker.name,
              );
              const isActive = worker.active;

              const showSeparator =
                !isActive && index > 0 && sortedWorkers[index - 1].active;

              return (
                <React.Fragment key={worker.id}>
                  {showSeparator && (
                    <View style={styles.separator}>
                      <Text style={[styles.separatorText, { color: colors.icon }]}>
                        {t("inactiveWorkers")}
                      </Text>
                    </View>
                  )}
                  <View
                    style={[
                      styles.workerManagementCard,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <View style={styles.workerInfo}>
                      <Text style={[styles.workerName, { color: colors.text }]}>
                        {worker.name}
                        {!isActive && (
                          <Text
                            style={[
                              styles.inactiveBadge,
                              { color: colors.icon },
                            ]}
                          >
                            {" "}
                            ({t("inactiveLabel")})
                          </Text>
                        )}
                      </Text>
                      <Text
                        style={[styles.workerSubText, { color: colors.icon }]}
                      >
                        {isSettled
                          ? t("settledToday")
                          : t("pendingSettlement")}
                      </Text>
                    </View>
                    <View style={styles.workerActionsRow}>
                      {isActive && worker.name !== "Pankaj" && (
                        <TouchableOpacity
                          style={[
                            styles.settleButton,
                            isSettled && { backgroundColor: "#999" },
                          ]}
                          disabled={isSettled}
                          onPress={() => settleWorker(worker.name)}
                        >
                          <Text style={styles.actionButtonText}>
                            {isSettled ? t("paid") : t("settle")}
                          </Text>
                        </TouchableOpacity>
                      )}
                      {isActive ? (
                        <TouchableOpacity
                          style={styles.deactivateButton}
                          onPress={() =>
                            deactivateWorker(worker.id, worker.name)
                          }
                        >
                          <Text style={styles.actionButtonText}>
                            {t("deactivate")}
                          </Text>
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          style={styles.reactivateButton}
                          onPress={() =>
                            reactivateWorker(worker.id, worker.name)
                          }
                        >
                          <Text style={styles.actionButtonText}>
                            {t("reactivate")}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </React.Fragment>
              );
            })
          )}

          <Text style={[styles.sectionHeading, { color: colors.text }]}>
            {t("todaySettlements")}
          </Text>
          {settlements.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.icon }]}>
              {t("noSettlementsYet")}
            </Text>
          ) : (
            settlements.map((s, i) => (
              <View
                key={i}
                style={[
                  styles.settlementCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <View>
                  <Text style={styles.workerName}>{s.worker}</Text>
                  <Text style={[styles.workerSubText, { color: colors.icon }]}>
                    {s.settledAt}
                  </Text>
                </View>
                <Text style={styles.reportAmount}>₹{s.amount}</Text>
              </View>
            ))
          )}
        </ScrollView>
        <BottomNav />
      </View>
    );
  }

  // ── Analytics Screen ─────────────────────────────
  if (screen === "analytics") {
    const now = new Date();

    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const weekReports = reports.filter((r) => {
      const d = r.dateISO ? new Date(r.dateISO) : new Date(r.date);
      return d >= startOfWeek;
    });
    const weekRevenue =
      sumRecordsMoney(
        weekReports,
        (report) => report.totalCollection,
      ) + totalCollection;
    const weekCash =
      sumRecordsMoney(weekReports, (report) => report.cashTotal) + cashTotal;
    const weekUPI =
      sumRecordsMoney(weekReports, (report) => report.upiTotal) + upiTotal;

    const monthReports = reports.filter((r) => {
      const d = r.dateISO ? new Date(r.dateISO) : new Date(r.date);
      return (
        d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
      );
    });
    const monthRevenue =
      sumRecordsMoney(monthReports, (report) => report.totalCollection) +
      totalCollection;
    const monthCash =
      sumRecordsMoney(monthReports, (report) => report.cashTotal) + cashTotal;
    const monthUPI =
      sumRecordsMoney(monthReports, (report) => report.upiTotal) + upiTotal;

    const weekExpenses = sumRecordsMoney(
      expenses.filter((e) => {
        const d = e.dateISO ? new Date(e.dateISO) : new Date(e.date);
        return d >= startOfWeek;
      }),
      (expense) => expense.amount,
    );

    const monthExpenses = sumRecordsMoney(
      expenses.filter((e) => {
        const d = e.dateISO ? new Date(e.dateISO) : new Date(e.date);
        return (
          d.getMonth() === now.getMonth() &&
          d.getFullYear() === now.getFullYear()
        );
      }),
      (expense) => expense.amount,
    );

    const monthProfit = monthRevenue - monthExpenses;
    const monthProfitPalette = getProfitPalette(monthProfit, isDark);

    const workerTotals: { [key: string]: number } = {};
    reports.forEach((r) => {
      r.workerReport.forEach((w: any) => {
        workerTotals[w.worker] = (workerTotals[w.worker] || 0) + w.workDone;
      });
    });
    const topWorkerName = Object.keys(workerTotals).sort(
      (a, b) => workerTotals[b] - workerTotals[a],
    )[0];
    const topWorkerAmount = topWorkerName ? workerTotals[topWorkerName] : 0;

    const serviceCounts: { [key: string]: number } = {};
    reports.forEach((r) => {
      if (r.serviceReport) {
        r.serviceReport.forEach((s: any) => {
          serviceCounts[s.service] = (serviceCounts[s.service] || 0) + s.count;
        });
      }
    });
    transactions.forEach((t) => {
      serviceCounts[t.service] = (serviceCounts[t.service] || 0) + 1;
    });
    const topServiceName = Object.keys(serviceCounts).sort(
      (a, b) => serviceCounts[b] - serviceCounts[a],
    )[0];
    const topServiceCount = topServiceName ? serviceCounts[topServiceName] : 0;

    const avgDaily =
      reports.length > 0
        ? Math.round(
            reports.reduce((s, r) => s + r.totalCollection, 0) / reports.length,
          )
        : 0;

    const dayFormatter = new Intl.DateTimeFormat(
      language === "mr" ? "mr-IN" : "en-IN",
      { weekday: "short" },
    );
    const last7: { label: string; amount: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const nextDay = new Date(d);
      nextDay.setDate(d.getDate() + 1);
      const dayTotal = reports
        .filter((r) => {
          const rd = r.dateISO ? new Date(r.dateISO) : new Date(r.date);
          return rd >= d && rd < nextDay;
        })
        .reduce((s, r) => s + r.totalCollection, 0);
      last7.push({ label: dayFormatter.format(d), amount: dayTotal });
    }
    const maxTrend = Math.max(...last7.map((d) => d.amount), 1);

    return (
      <View
        style={[styles.screenWrapper, { backgroundColor: colors.background }]}
      >
        <ScrollView
          style={[styles.container, { backgroundColor: colors.background }]}
        >
          <Text style={[styles.title, { color: colors.text }]}>
            {t("analyticsTitle")}
          </Text>

          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {t("thisWeekRevenue")}
            </Text>
            <Text style={styles.dashboardAmount}>₹{weekRevenue}</Text>
            <Text style={styles.dashboardInfo}>
              {t("cashLabel")} : ₹{weekCash}
            </Text>
            <Text style={styles.dashboardInfo}>
              {t("upiLabel")} : ₹{weekUPI}
            </Text>
            <Text
              style={[
                styles.dashboardInfo,
                { color: isDark ? "#ff8a80" : "#d9534f" },
              ]}
            >
              {t("expenses")} : ₹{weekExpenses}
            </Text>
          </View>

          <View
            style={[
              styles.card,
              {
                backgroundColor: monthProfitPalette.background,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {t("month")}
            </Text>
            <Text style={styles.dashboardAmount}>₹{monthRevenue}</Text>
            <Text style={styles.dashboardInfo}>
              {t("cashLabel")} : ₹{monthCash}
            </Text>
            <Text style={styles.dashboardInfo}>
              {t("upiLabel")} : ₹{monthUPI}
            </Text>
            <Text
              style={[
                styles.dashboardInfo,
                { color: isDark ? "#ff8a80" : "#d9534f" },
              ]}
            >
              {t("expenses")} : ₹{monthExpenses}
            </Text>
            <Text
              style={[
                styles.dashboardInfo,
                {
                  color: monthProfitPalette.amount,
                  fontWeight: "700",
                },
              ]}
            >
              {t("profit")} : ₹{monthProfit}
            </Text>
          </View>

          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {t("avgPerDay")}
            </Text>
            <Text style={styles.dashboardAmount}>₹{avgDaily}</Text>
            <Text style={styles.dashboardInfo}>
              {t("overClosedDays", { days: reports.length })}
            </Text>
          </View>

          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {t("topWorker")}
            </Text>
            {topWorkerName ? (
              <>
                <Text style={styles.dashboardAmount}>{topWorkerName}</Text>
                <Text style={styles.dashboardInfo}>
                  {t("earnedAmount", { amount: topWorkerAmount })}
                </Text>
              </>
            ) : (
              <Text style={styles.emptyText}>{t("noDataYet")}</Text>
            )}
          </View>

          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {t("topService")}
            </Text>
            {topServiceName ? (
              <>
                <Text style={styles.dashboardAmount}>
                  {localizeBuiltInServiceName(topServiceName, language)}
                </Text>
                <Text style={styles.dashboardInfo}>
                  {topServiceCount} {t("serviceCount")}
                </Text>
              </>
            ) : (
              <Text style={styles.emptyText}>{t("noDataYet")}</Text>
            )}
          </View>

          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {t("last7Days")}
            </Text>
            {last7.map((day, i) => (
              <View key={i} style={styles.trendRow}>
                <Text style={[styles.trendLabel, { color: colors.icon }]}>
                  {day.label}
                </Text>
                <View style={styles.trendBarBg}>
                  <View
                    style={[
                      styles.trendBarFill,
                      {
                        width: `${Math.round((day.amount / maxTrend) * 100)}%`,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.trendAmount}>
                  {day.amount > 0 ? `₹${day.amount}` : "-"}
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>
        <BottomNav />
      </View>
    );
  }

  // ── Reports Screen ───────────────────────────────
  if (screen === "reports") {
    if (selectedReport) {
      const reportProfitPalette = getProfitPalette(
        selectedReport.profit ?? 0,
        isDark,
      );

      return (
        <View
          style={[styles.screenWrapper, { backgroundColor: colors.background }]}
        >
          <ScrollView
            style={[styles.container, { backgroundColor: colors.background }]}
          >
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => setSelectedReport(null)}
            >
              <Text style={styles.buttonText}>{t("backToReports")}</Text>
            </TouchableOpacity>

            <Text style={[styles.title, { color: colors.text }]}>
              📋 {selectedReport.date}
              {selectedReport.closedAt ? `\n${selectedReport.closedAt}` : ""}
            </Text>

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ disabled: isExportingReport }}
              disabled={isExportingReport}
              style={[
                styles.pdfDownloadButton,
                { backgroundColor: isDark ? "#2563eb" : colors.tint },
                isExportingReport && styles.pdfDownloadButtonDisabled,
              ]}
              onPress={choosePdfLanguage}
            >
              {isExportingReport ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <MaterialIcons
                  name="picture-as-pdf"
                  size={21}
                  color="#fff"
                />
              )}
              <Text style={styles.buttonText}>
                {isExportingReport
                  ? t("generatingPdf")
                  : t("downloadReportPdf")}
              </Text>
            </TouchableOpacity>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {t("revenue")}
              </Text>
              <Text style={[styles.dashboardAmount, { color: colors.text }]}>
                ₹{selectedReport.totalCollection}
              </Text>
              <Text style={[styles.dashboardInfo, { color: colors.icon }]}>
                {t("cashLabel")} : ₹{selectedReport.cashTotal}
              </Text>
              <Text style={[styles.dashboardInfo, { color: colors.icon }]}>
                {t("upiLabel")} : ₹{selectedReport.upiTotal}
              </Text>
            </View>

            {selectedReport.totalExpenses !== undefined && (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: reportProfitPalette.background,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  {t("expenseAndProfit")}
                </Text>
                <Text
                  style={[
                    styles.dashboardInfo,
                    { color: isDark ? "#ff8a80" : "#d9534f" },
                  ]}
                >
                  {t("expenses")} : ₹{selectedReport.totalExpenses}
                </Text>
                <Text
                  style={[
                    styles.dashboardAmount,
                    { color: reportProfitPalette.amount },
                  ]}
                >
                  {t("profit")} : ₹{selectedReport.profit}
                </Text>
                {selectedReport.expenses &&
                  selectedReport.expenses.length > 0 && (
                    <>
                      <Text
                        style={[
                          styles.workerSubText,
                          { color: colors.icon, marginTop: 10 },
                        ]}
                      >
                        {t("expenseBreakdown")}
                      </Text>
                      {selectedReport.expenses.map((e: any, i: number) => (
                        <View key={i} style={styles.reportExpenseRow}>
                          <Text style={styles.reportExpenseCategory}>
                            {localizeBuiltInExpenseCategory(e.category, language)}
                            {e.note ? ` — ${e.note}` : ""}
                          </Text>
                          <Text style={styles.reportExpenseAmount}>
                            ₹{e.amount}
                          </Text>
                        </View>
                      ))}
                    </>
                  )}
              </View>
            )}

            <Text style={[styles.sectionHeading, { color: colors.text }]}>
              {t("workerEarnings")}
            </Text>
            {selectedReport.workerReport.map((item: any) => (
              <View
                key={item.worker}
                style={[
                  styles.workerCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text style={[styles.workerName, { color: colors.text }]}>
                  {item.worker}
                </Text>
                <View>
                  <Text style={[styles.workerAmount, { color: colors.tint }]}>
                    {t("workDone")}: ₹{item.workDone}
                  </Text>
                  <Text style={[styles.workerSubText, { color: colors.icon }]}>
                    {t("shareLabel")}: ₹{item.share}
                  </Text>
                </View>
              </View>
            ))}

            {/* Service Breakdown */}
            {selectedReport.serviceReport &&
              selectedReport.serviceReport.length > 0 && (
                <>
                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    {t("serviceBreakdown")}
                  </Text>
                  {selectedReport.serviceReport.map(
                    (item: any, idx: number) => (
                      <View
                        key={idx}
                        style={[
                          styles.serviceBreakdownCard,
                          {
                            backgroundColor: colors.card,
                            borderColor: colors.border,
                            borderWidth: 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.serviceBreakdownName,
                            { color: colors.text },
                          ]}
                        >
                          {localizeBuiltInServiceName(item.service, language)}
                        </Text>
                        <Text
                          style={[
                            styles.serviceBreakdownCount,
                            { color: colors.tint },
                          ]}
                        >
                          {item.count} {t("serviceCount")}
                        </Text>
                      </View>
                    ),
                  )}
                </>
              )}
          </ScrollView>
          <BottomNav />
          <Modal
            animationType="fade"
            transparent
            visible={isPdfLanguageDialogVisible}
            onRequestClose={() => setIsPdfLanguageDialogVisible(false)}
          >
            <View style={styles.modalOverlay}>
              <View
                style={[
                  styles.modalContent,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {t("selectPdfLanguage")}
                </Text>
                <View style={styles.pdfLanguageOptions}>
                  {PDF_LANGUAGE_OPTIONS.map(({ language, label }) => (
                    <TouchableOpacity
                      key={language}
                      accessibilityRole="button"
                      style={[
                        styles.pdfLanguageOption,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.border,
                        },
                      ]}
                      onPress={() => void downloadSelectedReport(language)}
                    >
                      <Text
                        style={[
                          styles.pdfLanguageOptionText,
                          { color: colors.text },
                        ]}
                      >
                        {label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => setIsPdfLanguageDialogVisible(false)}
                >
                  <Text style={styles.buttonText}>{t("cancel")}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        </View>
      );
    }

    return (
      <View
        style={[styles.screenWrapper, { backgroundColor: colors.background }]}
      >
        <ScrollView
          style={[styles.container, { backgroundColor: colors.background }]}
        >
          <Text style={[styles.title, { color: colors.text }]}>
            {t("reportsTitle")}
          </Text>

          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {t("totalClosedDays")}
            </Text>
            <Text style={[styles.dashboardAmount, { color: colors.text }]}>
              {filteredReports.length}
            </Text>
            <Text style={[styles.dashboardInfo, { color: colors.icon }]}>
              {t("totalRevenue")} : ₹
              {filteredReports.reduce(
                (sum, { report }) => sum + report.totalCollection,
                0,
              )}
            </Text>
            <Text
              style={[
                styles.dashboardInfo,
                { color: isDark ? "#ff8a80" : "#d9534f" },
              ]}
            >
              {t("totalExpenses")} : ₹
              {filteredReports.reduce(
                (sum, { report }) => sum + (report.totalExpenses || 0),
                0,
              )}
            </Text>
          </View>

          <View style={[styles.reportDateFilter, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{t("filterReportsByDate")}</Text>
            <Text style={[styles.dashboardInfo, { color: colors.icon }]}>
              {reportDateFrom
                ? reportDateTo && reportDateTo !== reportDateFrom
                  ? `${reportDateFrom} → ${reportDateTo}`
                  : reportDateFrom
                : t("clearDateFilter")}
            </Text>
            <View style={styles.reportFilterActions}>
              <TouchableOpacity accessibilityRole="button" onPress={() => setIsReportsCalendarVisible(true)} style={[styles.reportCalendarButton, { backgroundColor: isDark ? "#2563eb" : colors.tint }]}>
                <Text style={styles.buttonText}>{t("calendar")}</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" onPress={() => { setReportDateFrom(""); setReportDateTo(""); }} style={[styles.reportCalendarButton, { borderColor: colors.border, borderWidth: 1 }]}>
                <Text style={{ color: colors.text }}>{t("clearDateFilter")}</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.reportSortRow}>
              {(["newest", "oldest"] as const).map((sort) => (
                <TouchableOpacity key={sort} onPress={() => setReportSort(sort)} style={[styles.reportSortButton, { borderColor: colors.border, backgroundColor: reportSort === sort ? (isDark ? "#2563eb" : colors.tint) : "transparent" }]}>
                  <Text style={{ color: reportSort === sort ? "#fff" : colors.text }}>{sort === "newest" ? t("newest") : t("oldest")}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              disabled={isExportingRangePdf || isReportDateRangeInvalid || filteredReports.length === 0}
              onPress={async () => {
                setIsExportingRangePdf(true);
                try {
                  const mr = language === "mr";
                  const hi = language === "hi";
                  await downloadRangeReportPdf(
                    filteredReports.map(({ report }) => report),
                    mr
                      ? { title: "अहवाल", period: "कालावधी", overallSummary: "एकूण सारांश", revenue: "महसूल", cash: "रोख", upi: "UPI", expenses: "खर्च", profit: "नफा", workerEarnings: "कामगार कमाई", worker: "कामगार", earnings: "कमाई", share: "हिस्सा", dateDetails: "दैनिक तपशील", services: "सेवा", noEntries: "नोंदी नाहीत" }
                      : hi
                        ? { title: "रिपोर्ट", period: "अवधि", overallSummary: "कुल सारांश", revenue: "आय", cash: "नकद", upi: "UPI", expenses: "खर्च", profit: "लाभ", workerEarnings: "कर्मचारी कमाई", worker: "कर्मचारी", earnings: "कमाई", share: "हिस्सा", dateDetails: "तिथि-वार विवरण", services: "सेवाएँ", noEntries: "कोई प्रविष्टि नहीं" }
                        : { title: "Reports", period: "Period", overallSummary: "Overall summary", revenue: "Revenue", cash: "Cash", upi: "UPI", expenses: "Expenses", profit: "Profit", workerEarnings: "Worker earnings", worker: "Worker", earnings: "Earnings", share: "Share", dateDetails: "Date-wise details", services: "Services", noEntries: "No entries" },
                    reportDateFrom || formatLocalDateKey(new Date()),
                    reportDateTo || reportDateFrom || formatLocalDateKey(new Date()),
                  );
                } catch (error) {
                  console.error("Could not generate range PDF", error);
                  Alert.alert(t("error"), t("pdfGenerationFailed"));
                } finally {
                  setIsExportingRangePdf(false);
                }
              }}
              style={[styles.reportCalendarButton, { backgroundColor: isDark ? "#2563eb" : colors.tint, marginTop: 8, opacity: isExportingRangePdf ? 0.7 : 1 }]}
            >
              <Text style={styles.buttonText}>{isExportingRangePdf ? t("generatingPdf") : t("downloadPdf")}</Text>
            </TouchableOpacity>
          </View>
          <ReportsCalendarModal
            visible={isReportsCalendarVisible}
            initialStart={reportDateFrom}
            initialEnd={reportDateTo}
            locale={
              language === "mr"
                ? "mr-IN"
                : language === "hi"
                  ? "hi-IN"
                  : "en-IN"
            }
            colors={colors}
            labels={{
              title: t("filterReportsByDate"),
              singleDate: t("singleDate"),
              dateRange: t("dateRange"),
              cancel: t("cancel"),
              apply: t("apply"),
              invalidRange: t("invalidDateRange"),
            }}
            onCancel={() => setIsReportsCalendarVisible(false)}
            onApply={(start, end) => {
              setReportDateFrom(start);
              setReportDateTo(end);
              setIsReportsCalendarVisible(false);
            }}
          />

          {isReportDateRangeInvalid ? null : filteredReports.length === 0 ? (
            <Text style={styles.emptyText}>
              {reports.length === 0 && !reportDateFrom && !reportDateTo
                ? t("noReportsYet")
                : t("noReportsInDateRange")}
            </Text>
          ) : (
            filteredReports.map(({ report, index }) => (
              <TouchableOpacity
                key={`${report.dateISO ?? report.date}-${index}`}
                style={[
                  styles.reportCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
                ]}
                onPress={() => setSelectedReport(report)}
              >
                <View>
                  <Text style={styles.reportDate}>{report.date}</Text>
                  <Text style={[styles.workerSubText, { color: colors.icon }]}>
                    {report.closedAt
                      ? `${t("closedAt")} ${report.closedAt}`
                      : ""}
                  </Text>
                  <Text style={[styles.workerSubText, { color: colors.icon }]}>
                    {t("cashLabel")} ₹{report.cashTotal} • {t("upiLabel")} ₹
                    {report.upiTotal}
                  </Text>
                  {report.totalExpenses !== undefined && (
                    <Text style={[styles.workerSubText, { color: colors.icon }]}>
                      {t("expenses")} ₹{report.totalExpenses} • {t("profit")} ₹
                      {report.profit}
                    </Text>
                  )}
                </View>
                <View style={styles.reportRight}>
                  <Text style={styles.reportAmount}>
                    ₹{report.totalCollection}
                  </Text>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => {
                      Alert.alert(
                        t("deleteReportTitle"),
                        t("deleteReportConfirm", { date: report.date }),
                        [
                          { text: t("cancel"), style: "cancel" },
                          {
                            text: t("deleteLabel"),
                            style: "destructive",
                            onPress: async () => {
                              const updated = reports.filter(
                                (_, i) => i !== index,
                              );
                              setReports(updated);
                              await AsyncStorage.setItem(
                                "reports",
                                JSON.stringify(updated),
                              );
                            },
                          },
                        ],
                      );
                    }}
                  >
                    <Text style={styles.deleteText}>🗑</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
        <BottomNav />
      </View>
    );
  }

  // ── Home Screen (Dashboard) ──────────────────────
  return (
    <View
      style={[styles.screenWrapper, { backgroundColor: colors.background }]}
    >
      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <Text style={[styles.title, { color: colors.text }]}>
          {t("salonTitle")}
        </Text>

        <SummaryCard
          totalCollection={totalCollection}
          cashTotal={cashTotal}
          upiTotal={upiTotal}
          showCollection={showCollection}
          toggleCollectionVisibility={() => setShowCollection((prev) => !prev)}
        />

        <TouchableOpacity
          style={[
            styles.addTransactionButton,
            {
              backgroundColor: isDark ? colors.card : "#000",
              borderColor: isDark ? colors.border : "transparent",
              borderWidth: 1,
            },
            (dayClosed ||
              activeWorkerObjects.length === 0 ||
              services.length === 0) && { backgroundColor: "#999" },
          ]}
          disabled={
            dayClosed ||
            activeWorkerObjects.length === 0 ||
            services.length === 0
          }
          onPress={() => setScreen("transaction")}
        >
          <Text
            style={[
              styles.addTransactionText,
              { color: isDark ? colors.text : "#fff" },
            ]}
          >
            {services.length === 0
              ? t("noServicesAvailable")
              : activeWorkerObjects.length === 0
                ? t("noWorkersAvailable")
                : t("addTransaction")}
          </Text>
        </TouchableOpacity>

        <WorkerEarningsSection
          activeWorkers={activeWorkerObjects}
          getWorkerTotal={getWorkerTotal}
          settlements={settlements}
        />

        <RecentTransactionsSection
          transactions={visibleTransactions}
          onViewAll={navigateToTransactionHistory}
          showViewAll={showViewAllTransactions}
        />

        <View style={styles.actionRow}>
          {!dayClosed ? (
            <TouchableOpacity style={styles.closeDayButton} onPress={closeDay}>
              <Text style={styles.buttonText}>{t("closeDay")}</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.startDayButton}
              onPress={startNewDay}
            >
              <Text style={styles.buttonText}>{t("startNewDay")}</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  container: {
    flex: 1,
    padding: 20,
    paddingTop: 60,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  // ── Bottom Nav ───────────────────────────────────
  bottomNav: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
    paddingBottom: 4,
    paddingTop: 4,
  },
  navTab: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    alignItems: "center",
    borderTopWidth: 2,
    borderTopColor: "transparent",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  navTabContent: {
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
    width: "100%",
  },
  navTabIcon: {
    fontSize: 14,
    lineHeight: 18,
  },
  navTabText: {
    fontSize: 10,
    fontWeight: "500",
    textAlign: "center",
    lineHeight: 14,
    width: "100%",
  },

  // ── Typography ───────────────────────────────────
  title: {
    fontSize: 26,
    fontWeight: "bold",
    marginBottom: 20,
  },
  sectionHeading: {
    fontSize: 20,
    fontWeight: "bold",
    marginTop: 24,
    marginBottom: 12,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    marginTop: 10,
    marginBottom: 5,
  },
  emptyText: {
    textAlign: "center",
    fontSize: 15,
    marginTop: 40,
  },

  // ── Cards ────────────────────────────────────────
  card: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  eyeIcon: {
    fontSize: 22,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "bold",
  },
  dashboardAmount: {
    fontSize: 32,
    fontWeight: "bold",
    marginTop: 8,
  },
  dashboardInfo: {
    fontSize: 16,
    fontWeight: "600",
    marginTop: 8,
  },

  // ── Collection Pills ─────────────────────────────
  collectionRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 14,
  },
  collectionPill: {
    flex: 1,
    backgroundColor: "#f0f0f0",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
  },
  collectionPillLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  collectionPillAmount: {
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 4,
  },

  // ── Buttons ──────────────────────────────────────
  addTransactionButton: {
    backgroundColor: "#000",
    padding: 22,
    borderRadius: 16,
    marginBottom: 24,
    alignItems: "center",
  },
  addTransactionText: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "700",
  },
  saveButton: {
    backgroundColor: "#28a745",
    padding: 16,
    borderRadius: 10,
    marginTop: 20,
    alignItems: "center",
  },
  backButton: {
    backgroundColor: "#555",
    padding: 14,
    borderRadius: 10,
    marginTop: 10,
    marginBottom: 20,
    alignItems: "center",
  },
  pdfDownloadButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 14,
    marginBottom: 18,
    borderRadius: 10,
  },
  pdfDownloadButtonDisabled: {
    opacity: 0.65,
  },
  buttonText: {
    color: "#fff",
    textAlign: "center",
    fontSize: 16,
    fontWeight: "600",
  },
  actionRow: {
    marginTop: 24,
    marginBottom: 40,
  },
  closeDayButton: {
    backgroundColor: "#d9534f",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  startDayButton: {
    backgroundColor: "#28a745",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },

  // ── Service Management Styles ───────────────────
  addServiceButton: {
    backgroundColor: "#6f42c1",
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    alignItems: "center",
  },
  addServiceButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
  },
  serviceCard: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  serviceInfo: {
    flex: 1,
  },
  serviceName: {
    fontSize: 16,
    fontWeight: "600",
  },
  servicePrice: {
    fontSize: 14,
    color: "#28a745",
    fontWeight: "600",
    marginTop: 4,
  },
  serviceActions: {
    flexDirection: "row",
    gap: 10,
  },
  editServiceButton: {
    backgroundColor: "#17a2b8",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  deleteServiceButton: {
    backgroundColor: "#d9534f",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  infoNote: {
    backgroundColor: "#e7f3ff",
    padding: 12,
    borderRadius: 8,
    marginTop: 20,
    marginBottom: 20,
  },
  infoNoteText: {
    fontSize: 13,
    color: "#0066cc",
    textAlign: "center",
  },
  serviceBreakdownCard: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  serviceBreakdownName: {
    fontSize: 15,
    fontWeight: "600",
  },
  serviceBreakdownCount: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#6f42c1",
  },

  // ── Modal Styles ────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 20,
    width: "90%",
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 20,
    textAlign: "center",
  },
  modalButtons: {
    flexDirection: "row",
    gap: 10,
    marginTop: 20,
  },
  modalButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: "#6c757d",
  },
  pdfLanguageOptions: {
    width: "100%",
    gap: 8,
  },
  pdfLanguageOption: {
    width: "100%",
    minHeight: 52,
    padding: 12,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  pdfLanguageOptionText: {
    width: "100%",
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "600",
    textAlign: "center",
    flexShrink: 0,
  },

  // ── Worker Cards ─────────────────────────────────
  workerCard: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  workerName: {
    fontSize: 15,
    fontWeight: "600",
  },
  inactiveBadge: {
    fontStyle: "italic",
  },
  workerSubText: {
    fontSize: 12,
    marginTop: 3,
  },
  workerAmount: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#28a745",
  },

  // ── Worker Management Styles ───────────────────
  statsCard: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  statBox: {
    alignItems: "center",
    flex: 1,
  },
  statNumber: {
    fontSize: 28,
    fontWeight: "bold",
  },
  statLabel: {
    fontSize: 14,
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: "#e0e0e0",
  },
  addWorkerCard: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
  },
  workerManagementCard: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
  },
  workerInfo: {
    marginBottom: 10,
  },
  workerActionsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  settleButton: {
    backgroundColor: "#e67e22",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    flex: 1,
  },
  deactivateButton: {
    backgroundColor: "#d9534f",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    flex: 1,
  },
  reactivateButton: {
    backgroundColor: "#28a745",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    flex: 1,
  },
  actionButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 13,
    textAlign: "center",
  },
  separator: {
    marginTop: 16,
    marginBottom: 8,
    paddingHorizontal: 8,
  },
  separatorText: {
    fontSize: 14,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  emptyStateCard: {
    backgroundColor: "#fff",
    padding: 40,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 20,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 8,
  },
  emptyStateSubText: {
    fontSize: 14,
  },
  viewAllButton: {
    marginTop: 10,
    alignItems: "center",
    paddingVertical: 12,
  },
  viewAllText: {
    fontSize: 15,
    fontWeight: "600",
  },
  latestTransactionBlock: {
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#eee",
  },
  sectionSubText: {
    fontSize: 13,
    marginBottom: 8,
  },
  latestTransactionRow: {
    gap: 6,
  },
  latestTransactionText: {
    fontSize: 15,
  },
  transactionCard: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#eee",
  },
  transactionTime: {
    fontSize: 13,
    marginBottom: 6,
  },
  transactionService: {
    fontSize: 15,
    marginTop: 4,
    marginBottom: 8,
  },
  transactionMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: "700",
    color: "#28a745",
  },
  transactionMode: {
    fontSize: 14,
    fontWeight: "600",
  },
  settlementCard: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  // ── Expense Cards ────────────────────────────────
  expenseCard: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  expenseLeft: {
    flex: 1,
    marginRight: 10,
  },
  expenseCategory: {
    fontSize: 15,
    fontWeight: "700",
  },
  expenseNote: {
    fontSize: 13,
    marginTop: 2,
  },
  expenseDate: {
    fontSize: 11,
    marginTop: 3,
  },
  expenseRight: {
    alignItems: "flex-end",
  },
  expenseAmount: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#d9534f",
  },
  pickerWrapper: {
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ccc",
    marginBottom: 4,
  },

  // ── Reports ──────────────────────────────────────
  reportDateFilter: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  reportFilterActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  reportCalendarButton: {
    minHeight: 44,
    minWidth: 120,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  reportSortRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },
  reportSortButton: {
    flex: 1,
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  reportDateRangeFields: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 10,
  },
  reportDateRangeField: {
    flex: 1,
    flexBasis: 130,
    gap: 6,
  },
  reportDateRangeLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  reportDateRangeInput: {
    height: 46,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 14,
  },
  reportDateRangeClear: {
    alignSelf: "flex-end",
    paddingTop: 10,
  },
  reportDateRangeError: {
    marginTop: 8,
    color: "#b42318",
    fontSize: 13,
  },
  reportCard: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  reportRight: {
    alignItems: "flex-end",
    marginLeft: "auto",
  },
  reportDate: {
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 22,
    flexShrink: 1,
  },
  reportAmount: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#28a745",
  },
  reportExpenseRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
    paddingHorizontal: 4,
  },
  reportExpenseCategory: {
    fontSize: 13,
    flex: 1,
  },
  reportExpenseAmount: {
    fontSize: 13,
    fontWeight: "600",
    color: "#d9534f",
  },
  deleteButton: {
    marginTop: 6,
    padding: 4,
  },
  deleteText: {
    fontSize: 18,
  },

  // ── Input ────────────────────────────────────────
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 10,
    backgroundColor: "#fff",
    fontSize: 16,
    marginBottom: 12,
  },

  // ── Trend Chart ──────────────────────────────────
  trendRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
  },
  trendLabel: {
    width: 36,
    fontSize: 13,
    fontWeight: "600",
  },
  trendBarBg: {
    flex: 1,
    height: 14,
    backgroundColor: "#eee",
    borderRadius: 7,
    marginHorizontal: 8,
    overflow: "hidden",
  },
  trendBarFill: {
    height: 14,
    backgroundColor: "#6f42c1",
    borderRadius: 7,
  },
  trendAmount: {
    width: 64,
    fontSize: 13,
    fontWeight: "600",
    textAlign: "right",
  },
});
