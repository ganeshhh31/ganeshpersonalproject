export const SALON_BACKUP_KEYS = [
  "workers",
  "services",
  "transactions",
  "expenses",
  "reports",
  "settlements",
  "dayClosed",
  "appLanguage",
  "appTheme",
] as const;

export type SalonBackup = {
  format: "pankaj-os-salon-backup";
  version: 1;
  createdAt: string;
  data: Partial<Record<(typeof SALON_BACKUP_KEYS)[number], unknown>>;
};

const ARRAY_KEYS = new Set([
  "workers",
  "services",
  "transactions",
  "expenses",
  "reports",
  "settlements",
]);

export const validateSalonBackup = (value: unknown): value is SalonBackup => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const backup = value as Partial<SalonBackup>;
  if (
    backup.format !== "pankaj-os-salon-backup" ||
    backup.version !== 1 ||
    typeof backup.createdAt !== "string" ||
    !backup.data ||
    typeof backup.data !== "object" ||
    Array.isArray(backup.data)
  ) {
    return false;
  }

  const data = backup.data as Record<string, unknown>;
  const requiredArrayKeys = [
    "workers",
    "services",
    "transactions",
    "expenses",
    "reports",
    "settlements",
  ] as const;
  if (
    requiredArrayKeys.some(
      (key) => !Object.prototype.hasOwnProperty.call(data, key),
    )
  ) {
    return false;
  }

  return Object.entries(data).every(([key, item]) => {
    if (!SALON_BACKUP_KEYS.some((allowedKey) => allowedKey === key)) {
      return false;
    }
    if (ARRAY_KEYS.has(key)) return Array.isArray(item);
    return typeof item === "string";
  });
};
