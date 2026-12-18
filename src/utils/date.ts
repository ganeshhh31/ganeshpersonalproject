export const formatLocalDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;

export const isSameLocalCalendarDate = (
  candidate: Date,
  reference = new Date(),
) =>
  candidate.getFullYear() === reference.getFullYear() &&
  candidate.getMonth() === reference.getMonth() &&
  candidate.getDate() === reference.getDate();

export const parseStoredLocalDate = (
  value: string | undefined,
): Date | null => {
  if (!value) return null;

  const isoDate = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (isoDate) {
    const year = Number(isoDate[1]);
    const month = Number(isoDate[2]);
    const day = Number(isoDate[3]);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
      ? date
      : null;
  }

  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const year = Number(match[3]);
  const first = Number(match[1]);
  const second = Number(match[2]);

  const tryDate = (month: number, day: number) => {
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
      ? date
      : null;
  };

  if (first > 12) return tryDate(second, first);
  const monthFirst = tryDate(first, second);
  if (monthFirst) return monthFirst;
  return tryDate(second, first);
};
