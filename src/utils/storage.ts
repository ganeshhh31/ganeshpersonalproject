export const parseJsonArray = (value: string | null): unknown[] | null => {
  if (value === null) return null;

  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch (error) {
    console.error("Stored JSON array could not be parsed", error);
    return null;
  }
};

export const deduplicateById = <T extends { id: unknown }>(items: T[]) =>
  items.filter(
    (item, index, all) =>
      all.findIndex((candidate) => candidate.id === item.id) === index,
  );

export interface KeyValueStore {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}

const restoreValue = async (
  store: KeyValueStore,
  key: string,
  value: string | null,
) => {
  if (value === null) await store.removeItem(key);
  else await store.setItem(key, value);
};

export const safelyCloseDay = async (
  store: KeyValueStore,
  updatedReportsJson: string,
) => {
  const previousReports = await store.getItem("reports");
  const previousTransactions = await store.getItem("transactions");
  const previousDayClosed = await store.getItem("dayClosed");

  try {
    await store.setItem("reports", updatedReportsJson);
    await store.setItem("dayClosed", "true");
    await store.removeItem("transactions");
  } catch (error) {
    await restoreValue(store, "reports", previousReports);
    await restoreValue(store, "transactions", previousTransactions);
    await restoreValue(store, "dayClosed", previousDayClosed);
    throw error;
  }
};

export const safelyStartNewDay = async (store: KeyValueStore) => {
  const previousDayClosed = await store.getItem("dayClosed");
  const previousSettlements = await store.getItem("settlements");

  try {
    await store.removeItem("dayClosed");
    await store.removeItem("settlements");
  } catch (error) {
    await restoreValue(store, "dayClosed", previousDayClosed);
    await restoreValue(store, "settlements", previousSettlements);
    throw error;
  }
};
