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
