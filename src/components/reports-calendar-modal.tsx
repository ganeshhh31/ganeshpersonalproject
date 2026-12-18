import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";

import { ThemedText } from "@/components/themed-text";

const formatKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;

const parseKey = (key: string) => {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
};

const monthName = (date: Date, locale: string) =>
  new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(
    date,
  );

type Props = {
  visible: boolean;
  initialStart: string;
  initialEnd: string;
  locale: "en-IN" | "mr-IN" | "hi-IN";
  colors: {
    background: string;
    card: string;
    border: string;
    text: string;
    tint: string;
    icon: string;
  };
  onCancel: () => void;
  onApply: (start: string, end: string) => void;
  labels: {
    title: string;
    singleDate: string;
    dateRange: string;
    cancel: string;
    apply: string;
    invalidRange: string;
  };
};

export default function ReportsCalendarModal({
  visible,
  initialStart,
  initialEnd,
  locale,
  colors,
  onCancel,
  onApply,
  labels,
}: Props) {
  const now = useMemo(() => new Date(), []);
  const [mode, setMode] = useState<"single" | "range">("range");
  const [start, setStart] = useState(initialStart || formatKey(now));
  const [end, setEnd] = useState(initialEnd || formatKey(now));
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(now.getFullYear(), now.getMonth(), 1),
  );
  const { width } = useWindowDimensions();

  useEffect(() => {
    if (!visible) return;
    const selected = initialStart ? parseKey(initialStart) : now;
    setStart(initialStart || formatKey(now));
    setEnd(initialEnd || formatKey(now));
    setMode(initialStart && initialEnd && initialStart !== initialEnd ? "range" : "single");
    setVisibleMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
  }, [visible, initialStart, initialEnd, now]);

  const days = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7;
    const count = new Date(year, month + 1, 0).getDate();
    return [
      ...Array.from({ length: offset }, () => null),
      ...Array.from({ length: count }, (_, index) => new Date(year, month, index + 1)),
    ];
  }, [visibleMonth]);

  const invalid =
    mode === "range" &&
    start &&
    end &&
    parseKey(end).getTime() < parseKey(start).getTime();

  const selectDate = (date: Date) => {
    const key = formatKey(date);
    if (mode === "single") {
      setStart(key);
      setEnd(key);
      return;
    }
    if (!start || (start && end && parseKey(start).getTime() <= parseKey(end).getTime())) {
      setStart(key);
      setEnd("");
      return;
    }
    setEnd(key);
  };

  const moveMonth = (amount: number) => {
    setVisibleMonth(
      (month) => new Date(month.getFullYear(), month.getMonth() + amount, 1),
    );
  };

  const apply = () => {
    if (invalid) return;
    onApply(start, mode === "single" ? start : end || start);
  };

  const isSelected = (date: Date) => {
    const key = formatKey(date);
    if (mode === "single") return key === start;
    if (!start) return false;
    if (!end) return key === start;
    return key >= start && key <= end;
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.background, borderColor: colors.border, width: Math.min(width - 24, 430) },
          ]}
        >
          <ThemedText style={[styles.title, { color: colors.text }]}>{labels.title}</ThemedText>
          <View style={styles.modeRow}>
            {(["single", "range"] as const).map((item) => (
              <Pressable
                key={item}
                onPress={() => {
                  setMode(item);
                  if (item === "single") setEnd(start);
                }}
                style={[
                  styles.modeButton,
                  { borderColor: colors.border, backgroundColor: mode === item ? colors.tint : colors.card },
                ]}
              >
                <ThemedText style={{ color: mode === item ? (colors.tint === "#fff" ? "#111" : "#fff") : colors.text }}>
                  {item === "single" ? labels.singleDate : labels.dateRange}
                </ThemedText>
              </Pressable>
            ))}
          </View>
          <View style={styles.monthRow}>
            <Pressable onPress={() => moveMonth(-1)} style={styles.monthButton}><ThemedText style={{ color: colors.text }}>‹</ThemedText></Pressable>
            <ThemedText style={[styles.monthTitle, { color: colors.text }]}>{monthName(visibleMonth, locale)}</ThemedText>
            <Pressable onPress={() => moveMonth(1)} style={styles.monthButton}><ThemedText style={{ color: colors.text }}>›</ThemedText></Pressable>
          </View>
          <View style={styles.weekRow}>
            {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
              <ThemedText key={`${day}-${index}`} style={[styles.weekDay, { color: colors.icon }]}>{day}</ThemedText>
            ))}
          </View>
          <View style={styles.days}>
            {days.map((date, index) =>
              date ? (
                <Pressable
                  key={formatKey(date)}
                  onPress={() => selectDate(date)}
                  style={[
                    styles.day,
                    isSelected(date) && { backgroundColor: colors.tint },
                  ]}
                >
                  <ThemedText style={{ color: isSelected(date) ? (colors.tint === "#fff" ? "#111" : "#fff") : colors.text, lineHeight: 20 }}>
                    {date.getDate()}
                  </ThemedText>
                </Pressable>
              ) : (
                <View key={`blank-${index}`} style={styles.day} />
              ),
            )}
          </View>
          {invalid ? <ThemedText style={styles.error}>{labels.invalidRange}</ThemedText> : null}
          <ThemedText style={[styles.selection, { color: colors.icon }]}>
            {mode === "single" ? start : `${start || "—"} → ${end || "—"}`}
          </ThemedText>
          <View style={styles.actions}>
            <Pressable onPress={onCancel} style={[styles.action, { borderColor: colors.border }]}><ThemedText style={{ color: colors.text }}>{labels.cancel}</ThemedText></Pressable>
            <Pressable onPress={apply} disabled={!!invalid} style={[styles.action, { backgroundColor: colors.tint, opacity: invalid ? 0.5 : 1 }]}><ThemedText style={{ color: colors.tint === "#fff" ? "#111" : "#fff" }}>{labels.apply}</ThemedText></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", padding: 12 },
  card: { maxHeight: "92%", borderWidth: 1, borderRadius: 18, padding: 16 },
  title: { fontSize: 18, fontWeight: "700", lineHeight: 24, textAlign: "center" },
  modeRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  modeButton: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  monthButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  monthTitle: { fontSize: 16, fontWeight: "700", lineHeight: 22 },
  weekRow: { flexDirection: "row", marginTop: 8 },
  weekDay: { flex: 1, textAlign: "center", lineHeight: 20 },
  days: { flexDirection: "row", flexWrap: "wrap" },
  day: { width: "14.285%", height: 42, alignItems: "center", justifyContent: "center", borderRadius: 21 },
  error: { color: "#d9534f", lineHeight: 20, marginTop: 4 },
  selection: { lineHeight: 20, textAlign: "center", marginTop: 8 },
  actions: { flexDirection: "row", gap: 10, marginTop: 12 },
  action: { flex: 1, minHeight: 46, borderWidth: 1, borderRadius: 10, alignItems: "center", justifyContent: "center" },
});
