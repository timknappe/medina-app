import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons as Icon } from "@expo/vector-icons";
import { useSQLiteContext } from "expo-sqlite";
import Slider from "@react-native-community/slider";
import CustomDialog from "../Components/modalDialogStyled";

const categoriesConfig = [
  { id: "medication", label: "Medication", icon: "medical-outline" },
  { id: "symptom", label: "Symptom", icon: "thermometer-outline" },
  { id: "disease", label: "Disease", icon: "bug-outline" },
  { id: "measurement", label: "Measurement", icon: "pulse-outline" },
  { id: "allergy", label: "Allergy", icon: "leaf-outline" },
  { id: "other", label: "Other", icon: "information-circle-outline" },
];

const getEntryTitle = (category, item) => {
  if (!item) return "Entry";
  if (category === "medication" || category === "measurement") return item.name;
  if (category === "symptom" || category === "allergy") return item.text;
  if (category === "disease") return item.search;
  if (category === "other") return item.title;
  return "Entry";
};

const getLastValueLabel = (category, item) => {
  if (!item) return null;
  if (category === "measurement")
    return `${item.value ?? ""} ${item.unit ?? ""}`.trim();
  if (category === "symptom") return `Severity ${item.severity}`;
  if (category === "allergy") return `Severity ${item.severity}`;
  if (category === "medication")
    return `${item.amount ?? ""} ${item.unit ?? ""}`.trim();
  if (category === "disease") return item.details || null;
  if (category === "other") return item.details || null;
  return null;
};

const formatDateTime = (timestamp) => {
  const date = new Date(timestamp);
  const datePart = date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const timePart = date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${datePart} · ${timePart}`;
};

export default function TrackEntryUpdate({ route, navigation }) {
  const db = useSQLiteContext();
  const { category, item } = route.params ?? {};
  const categoryMeta = useMemo(
    () => categoriesConfig.find((cat) => cat.id === category),
    [category],
  );

  const [value, setValue] = useState(
    item?.value != null ? String(item.value) : "",
  );
  const [amount, setAmount] = useState(
    item?.amount != null ? String(item.amount) : "",
  );
  const [severity, setSeverity] = useState(
    Number.isFinite(Number(item?.severity)) ? Number(item.severity) : 5,
  );
  const [details, setDetails] = useState(item?.details ?? "");
  const [dialogVisible, setDialogVisible] = useState(false);
  const [dialogTitle, setDialogTitle] = useState("");
  const [dialogMessage, setDialogMessage] = useState("");
  const [dialogOnConfirm, setDialogOnConfirm] = useState(null);

  const scheduleText = useMemo(() => {
    if (category !== "medication" || !item) return null;
    if (item.scheduleType === "interval" && item.intervalDays) {
      return `Every ${item.intervalDays} days`;
    }
    if (item.scheduleType === "weekdays" && item.weekdays) {
      try {
        const days =
          typeof item.weekdays === "string"
            ? JSON.parse(item.weekdays)
            : item.weekdays;
        if (Array.isArray(days) && days.length > 0) {
          return days.join(", ");
        }
      } catch (error) {
        return null;
      }
    }
    return null;
  }, [category, item]);

  const handleSave = async () => {
    if (!category || !item) {
      setDialogTitle("Error");
      setDialogMessage("Missing entry data.");
      setDialogOnConfirm(() => () => setDialogVisible(false));
      setDialogVisible(true);
      return;
    }

    let dataToSave = null;

    switch (category) {
      case "measurement": {
        const numericValue = Number(value);
        if (!Number.isFinite(numericValue)) {
          setDialogTitle("Invalid value");
          setDialogMessage("Please enter a numeric value.");
          setDialogOnConfirm(() => () => setDialogVisible(false));
          setDialogVisible(true);
          return;
        }
        dataToSave = {
          name: item.name,
          value: numericValue,
          unit: item.unit,
        };
        break;
      }
      case "symptom":
        dataToSave = { text: item.text, severity };
        break;
      case "allergy":
        dataToSave = { text: item.text, severity };
        break;
      case "medication":
        if (!String(amount).trim()) {
          setDialogTitle("Missing amount");
          setDialogMessage("Please enter an amount.");
          setDialogOnConfirm(() => () => setDialogVisible(false));
          setDialogVisible(true);
          return;
        }
        dataToSave = {
          name: item.name,
          amount: String(amount).trim(),
          unit: item.unit,
          scheduleType: item.scheduleType ?? null,
          intervalDays: item.intervalDays ?? null,
          weekdays: item.weekdays ?? null,
        };
        break;
      case "disease":
        dataToSave = { search: item.search, details };
        break;
      case "other":
        dataToSave = { title: item.title, details };
        break;
      default:
        setDialogTitle("Unsupported");
        setDialogMessage("This entry type cannot be updated yet.");
        setDialogOnConfirm(() => () => setDialogVisible(false));
        setDialogVisible(true);
        return;
    }

    const keys = Object.keys(dataToSave).join(", ");
    const placeholders = Object.keys(dataToSave)
      .map((key) => `$${key}`)
      .join(", ");
    const params = {};
    Object.keys(dataToSave).forEach((key) => {
      params[`$${key}`] = dataToSave[key];
    });

    try {
      await db.runAsync(
        `INSERT INTO ${category} (${keys}) VALUES (${placeholders})`,
        params,
      );
      setDialogTitle("Success");
      setDialogMessage("New value logged.");
      setDialogOnConfirm(() => () => navigation.goBack());
      setDialogVisible(true);
    } catch (error) {
      console.error("Error adding entry:", error);
      setDialogTitle("Error");
      setDialogMessage("Failed to log new value.");
      setDialogOnConfirm(() => () => setDialogVisible(false));
      setDialogVisible(true);
    }
  };

  if (!category || !item) {
    return (
      <View style={styles.container}>
        <Text style={styles.headerTitle}>Update Entry</Text>
        <Text style={styles.emptyText}>Missing entry data.</Text>
        <TouchableOpacity
          style={styles.saveButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.saveButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const entryTitle = getEntryTitle(category, item);
  const lastValueLabel = getLastValueLabel(category, item);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <Icon
              name={categoryMeta?.icon ?? "create-outline"}
              size={20}
              color="#54B6B1"
            />
            <Text style={styles.headerTitle}>Update Entry</Text>
          </View>
          <Text style={styles.headerSubtitle}>
            {categoryMeta?.label ?? "Track"}
          </Text>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{entryTitle}</Text>
          {lastValueLabel ? (
            <Text style={styles.summaryValue}>Last: {lastValueLabel}</Text>
          ) : null}
          {item.timestamp ? (
            <Text style={styles.summaryMeta}>
              Logged {formatDateTime(item.timestamp)}
            </Text>
          ) : null}
        </View>

        <View style={styles.formCard}>
          {category === "measurement" ? (
            <>
              <Text style={styles.label}>
                Value {item.unit ? `(${item.unit})` : ""}
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Enter new value"
                keyboardType="numeric"
                value={value}
                onChangeText={setValue}
              />
            </>
          ) : null}

          {category === "symptom" ? (
            <>
              <Text style={styles.label}>Severity (1-10): {severity}</Text>
              <Slider
                style={{ width: "100%", height: 40 }}
                value={severity}
                onValueChange={setSeverity}
                minimumValue={1}
                maximumValue={10}
                step={1}
                minimumTrackTintColor="#54B6B1"
                maximumTrackTintColor="#94D9AB"
                thumbTintColor="#54B6B1"
              />
            </>
          ) : null}

          {category === "allergy" ? (
            <>
              <Text style={styles.label}>Severity (1-10): {severity}</Text>
              <Slider
                style={{ width: "100%", height: 40 }}
                value={severity}
                onValueChange={setSeverity}
                minimumValue={1}
                maximumValue={10}
                step={1}
                minimumTrackTintColor="#54B6B1"
                maximumTrackTintColor="#94D9AB"
                thumbTintColor="#54B6B1"
              />
            </>
          ) : null}

          {category === "medication" ? (
            <>
              <Text style={styles.label}>
                Amount {item.unit ? `(${item.unit})` : ""}
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Enter new amount"
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
              />
              {scheduleText ? (
                <Text style={styles.helperText}>Schedule: {scheduleText}</Text>
              ) : null}
            </>
          ) : null}

          {category === "disease" || category === "other" ? (
            <>
              <Text style={styles.label}>Details</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Add details"
                multiline
                numberOfLines={4}
                value={details}
                onChangeText={setDetails}
              />
            </>
          ) : null}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
          <Text style={styles.saveButtonText}>Log New Value</Text>
        </TouchableOpacity>
      </View>

      <CustomDialog
        visible={dialogVisible}
        title={dialogTitle}
        message={dialogMessage}
        onConfirm={dialogOnConfirm}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  scrollContent: {
    padding: 20,
    paddingTop: 40,
    paddingBottom: 30,
  },
  header: {
    marginBottom: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1E293B",
  },
  headerSubtitle: {
    marginTop: 4,
    fontSize: 14,
    color: "#64748B",
  },
  summaryCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E293B",
  },
  summaryValue: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: "600",
    color: "#475569",
  },
  summaryMeta: {
    marginTop: 4,
    fontSize: 12,
    color: "#94A3B8",
  },
  formCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#F8FAFC",
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 12,
  },
  textArea: {
    height: 110,
    textAlignVertical: "top",
  },
  helperText: {
    marginTop: 4,
    fontSize: 12,
    color: "#64748B",
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#ffffff",
  },
  saveButton: {
    backgroundColor: "#54B6B1",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  saveButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  emptyText: {
    marginTop: 12,
    marginBottom: 16,
    color: "#64748B",
  },
});
