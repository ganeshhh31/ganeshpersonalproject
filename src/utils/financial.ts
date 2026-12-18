const MAJOR_UNIT_SCALE = 100;

export const parseCurrencyAmount = (value: string): number | null => {
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }

  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  return amount;
};

export const toMinorUnits = (value: number | string): number => {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * MAJOR_UNIT_SCALE);
};

export const fromMinorUnits = (value: number): number =>
  value / MAJOR_UNIT_SCALE;

export const sumMoney = (values: (number | string)[]): number =>
  fromMinorUnits(
    values.reduce(
      (total: number, value: number | string) =>
        total + toMinorUnits(value),
      0,
    ),
  );

export const sumRecordsMoney = <T>(
  records: T[],
  getValue: (record: T) => number | string,
) => sumMoney(records.map(getValue));

export const calculateWorkerShare = (
  workerName: string,
  pankajWorkerName: string,
  workDone: number | string,
) => {
  const workDoneMinor = toMinorUnits(workDone);
  return fromMinorUnits(
    workerName === pankajWorkerName
      ? workDoneMinor
      : Math.floor(workDoneMinor / 2),
  );
};
