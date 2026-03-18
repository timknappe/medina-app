import React, { useState, useCallback, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { Ionicons as Icon } from "@expo/vector-icons";
import { useSQLiteContext } from "expo-sqlite";
import { useFocusEffect } from "@react-navigation/native";
import { LineChart } from "react-native-gifted-charts";
import Reanimated, {
  useAnimatedStyle,
  interpolate,
} from "react-native-reanimated";
// Correct location for Swipeable:
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
// Don't forget the RootView wrapper somewhere in your App.js or Track.js!
import { GestureHandlerRootView } from "react-native-gesture-handler";
import CustomDialog from "../Components/modalDialogStyled";
export function Track({ navigation }) {
  const db = useSQLiteContext();
  const [data, setData] = useState({});
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [history, setHistory] = useState([]);
  const [isSheetVisible, setIsSheetVisible] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const { width } = useWindowDimensions();

  const categoriesConfig = [
    { id: "medication", label: "Medication", icon: "medical-outline" },
    { id: "symptom", label: "Symptom", icon: "thermometer-outline" },
    { id: "disease", label: "Disease", icon: "bug-outline" },
    { id: "measurement", label: "Measurement", icon: "pulse-outline" },
    { id: "allergy", label: "Allergy", icon: "leaf-outline" },
    { id: "other", label: "Other", icon: "information-circle-outline" },
  ];

  const fetchData = async () => {
    try {
      const newData = {};
      for (const cat of categoriesConfig) {
        if (cat.id === "measurement") {
          const result = await db.getAllAsync(
            "SELECT * FROM measurement ORDER BY timestamp DESC",
          );
          const seen = new Set();
          const unique = [];
          for (const row of result) {
            const nameKey = String(row.name ?? "")
              .trim()
              .toLowerCase();
            const unitKey = String(row.unit ?? "")
              .trim()
              .toLowerCase();
            const key = `${nameKey}||${unitKey}`;
            if (!seen.has(key)) {
              seen.add(key);
              unique.push(row);
            }
          }
          newData[cat.id] = unique;
        } else {
          const result = await db.getAllAsync(
            `SELECT * FROM ${cat.id} ORDER BY timestamp DESC LIMIT 3`,
          );
          newData[cat.id] = result;
        }
      }
      setData(newData);
    } catch (error) {
      console.log("Error fetching track data:", error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, []),
  );

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getItemTitle = (category, item) => {
    switch (category) {
      case "medication":
        return item.name;
      case "symptom":
        return item.text;
      case "disease":
        return item.search;
      case "measurement":
        return item.name;
      case "allergy":
        return item.text;
      case "other":
        return item.title;
      default:
        return "Entry";
    }
  };

  const getItemDetails = (category, item) => {
    if (category === "medication") return `${item.amount} ${item.unit}`;
    if (category === "symptom") return `Severity: ${item.severity}`;
    if (category === "measurement") return `${item.value} ${item.unit}`;
    if (category === "allergy") return `Severity: ${item.severity}`;
    if (category === "disease" && item.details) return item.details;
    if (category === "other" && item.details) return item.details;
    return null;
  };

  const getCategoryMeta = (categoryId) =>
    categoriesConfig.find((cat) => cat.id === categoryId);

  const getEntryIdentity = (category, item) => {
    switch (category) {
      case "medication": {
        const params = item.unit ? [item.name, item.unit] : [item.name];
        const whereClause = item.unit
          ? "lower(trim(name)) = lower(trim(?)) AND unit = ?"
          : "lower(trim(name)) = lower(trim(?))";
        return { title: item.name, whereClause, params, unit: item.unit };
      }
      case "symptom":
        return {
          title: item.text,
          whereClause: "lower(trim(text)) = lower(trim(?))",
          params: [item.text],
        };
      case "disease":
        return {
          title: item.search,
          whereClause: "lower(trim(search)) = lower(trim(?))",
          params: [item.search],
        };
      case "measurement": {
        const params = item.unit ? [item.name, item.unit] : [item.name];
        const whereClause = item.unit
          ? "lower(trim(name)) = lower(trim(?)) AND unit = ?"
          : "lower(trim(name)) = lower(trim(?))";
        return { title: item.name, whereClause, params, unit: item.unit };
      }
      case "allergy":
        return {
          title: item.text,
          whereClause: "lower(trim(text)) = lower(trim(?))",
          params: [item.text],
        };
      case "other":
        return {
          title: item.title,
          whereClause: "lower(trim(title)) = lower(trim(?))",
          params: [item.title],
        };
      default:
        return {
          title: "Entry",
          whereClause: "id = ?",
          params: [item.id],
        };
    }
  };

  const getNumericValue = (category, item) => {
    if (category === "measurement") return Number(item.value);
    if (category === "symptom") return Number(item.severity);
    if (category === "allergy") return Number(item.severity);
    if (category === "medication") return Number(item.amount);
    return null;
  };

  const getHistoryValueLabel = (category, item) => {
    if (category === "measurement")
      return `${item.value} ${item.unit ?? ""}`.trim();
    if (category === "symptom") return `Severity ${item.severity}`;
    if (category === "allergy") return `Severity ${item.severity}`;
    if (category === "medication")
      return `${item.amount} ${item.unit ?? ""}`.trim();
    if (category === "disease") return item.details || "No details";
    if (category === "other") return item.details || "No details";
    return "Entry";
  };

  const formatShortDate = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  };

  const openSheet = (category, item) => {
    setSelectedEntry({ category, item });
    setIsSheetVisible(true);
  };

  const closeSheet = () => {
    setIsSheetVisible(false);
    setSelectedEntry(null);
    setHistory([]);
  };

  const closeDeleteDialog = () => {
    setDeleteTarget(null);
  };

  const fetchHistory = async (category, item) => {
    if (!category || !item) return;
    const identity = getEntryIdentity(category, item);
    setIsHistoryLoading(true);
    try {
      const result = await db.getAllAsync(
        `SELECT * FROM ${category} WHERE ${identity.whereClause} ORDER BY timestamp ASC`,
        identity.params,
      );
      setHistory(result);
    } catch (error) {
      console.log("Error fetching history:", error);
      setHistory([]);
    } finally {
      setIsHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (selectedEntry) {
      fetchHistory(selectedEntry.category, selectedEntry.item);
    }
  }, [selectedEntry]);

  const chartData = useMemo(() => {
    if (!selectedEntry) return [];
    const numericHistory = history
      .map((entry) => {
        const value = getNumericValue(selectedEntry.category, entry);
        if (!Number.isFinite(value)) return null;
        return { entry, value };
      })
      .filter(Boolean);

    if (numericHistory.length === 0) return [];
    const labelEvery = Math.max(1, Math.round(numericHistory.length / 4));

    return numericHistory.map((point, index) => ({
      value: point.value,
      label:
        index % labelEvery === 0 || index === numericHistory.length - 1
          ? formatShortDate(point.entry.timestamp)
          : "",
    }));
  }, [history, selectedEntry]);

  const handleEditPress = () => {
    if (!selectedEntry) return;
    const { category, item } = selectedEntry;
    closeSheet();
    navigation.navigate("TrackEntryUpdate", { category, item });
  };

  const deleteEntry = async (category, item) => {
    if (!category || !item?.id) return;
    try {
      await db.runAsync(`DELETE FROM ${category} WHERE id = ?`, [item.id]);
      if (
        selectedEntry?.category === category &&
        selectedEntry?.item?.id === item.id
      ) {
        closeSheet();
      }
      fetchData();
    } catch (error) {
      console.log("Error deleting entry:", error);
    }
  };

  const confirmDelete = (category, item) => {
    setDeleteTarget({ category, item });
  };

  const renderRightActions = (category, item) => (
    <View style={styles.swipeActionContainer}>
      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => confirmDelete(category, item)}
        activeOpacity={0.85}
      >
        <Icon name="trash-outline" size={20} color="#ffffff" />
      </TouchableOpacity>
    </View>
  );

  return (
    <GestureHandlerRootView style={styles.container}>
      <Text style={styles.headerTitle}>Track</Text>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {categoriesConfig.map((cat) => {
          const items = data[cat.id];
          if (!items || items.length === 0) return null;

          return (
            <Reanimated.View key={cat.id} style={styles.section}>
              <View style={styles.sectionHeader}>
                <Icon name={cat.icon} size={20} color="#54B6B1" />
                <Text style={styles.sectionTitle}>{cat.label}</Text>
              </View>
              {items.map((item) => (
                <ReanimatedSwipeable
                  key={`${cat.id}-${item.id}`}
                  renderRightActions={() => renderRightActions(cat.id, item)}
                  rightThreshold={30}
                  overshootRight={false}
                >
                  <TouchableOpacity
                    style={styles.card}
                    activeOpacity={0.85}
                    onPress={() => openSheet(cat.id, item)}
                  >
                    <View style={styles.cardContent}>
                      <Text style={styles.cardTitle}>
                        {getItemTitle(cat.id, item)}
                      </Text>
                      {getItemDetails(cat.id, item) ? (
                        <Text style={styles.cardSubtitle}>
                          {getItemDetails(cat.id, item)}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.dateContainer}>
                      <Text style={styles.dateText}>
                        {formatDate(item.timestamp)}
                      </Text>
                      <Text style={styles.timeText}>
                        {formatTime(item.timestamp)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                </ReanimatedSwipeable>
              ))}
            </Reanimated.View>
          );
        })}
      </ScrollView>

      <TouchableOpacity
        style={styles.addButton}
        onPress={() => navigation.navigate("AddEntry")}
      >
        <Icon name="add" size={30} color="#fff" />
      </TouchableOpacity>
      <CustomDialog
        visible={isSheetVisible}
        variant="sheet"
        onCancel={closeSheet}
        showHandle
      >
        {selectedEntry ? (
          <ScrollView
            contentContainerStyle={styles.sheetContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleRow}>
                <Icon
                  name={
                    getCategoryMeta(selectedEntry.category)?.icon ??
                    "analytics-outline"
                  }
                  size={20}
                  color="#54B6B1"
                />
                <Text style={styles.sheetTitle}>
                  {getEntryIdentity(
                    selectedEntry.category,
                    selectedEntry.item,
                  ).title ?? "Entry"}
                </Text>
              </View>
              <Text style={styles.sheetSubtitle}>
                {getCategoryMeta(selectedEntry.category)?.label ?? "Track"}
              </Text>
            </View>

            {isHistoryLoading ? (
              <View style={styles.sheetLoading}>
                <ActivityIndicator size="small" color="#54B6B1" />
              </View>
            ) : (
              <View style={styles.chartCard}>
                {chartData.length >= 2 ? (
                  <LineChart
                    data={chartData}
                    curved
                    color="#54B6B1"
                    thickness={3}
                    hideDataPoints
                    yAxisTextStyle={styles.chartAxisText}
                    xAxisLabelTextStyle={styles.chartAxisText}
                    spacing={28}
                    initialSpacing={8}
                    height={180}
                    width={Math.max(240, width - 64)}
                    noOfSections={4}
                    yAxisColor="#E2E8F0"
                    xAxisColor="#E2E8F0"
                  />
                ) : (
                  <Text style={styles.sheetEmptyText}>
                    Add at least two numeric entries to see a trend.
                  </Text>
                )}
              </View>
            )}

            <Text style={styles.historyHeader}>History</Text>
            {history.length === 0 ? (
              <Text style={styles.sheetEmptyText}>
                No history recorded yet.
              </Text>
            ) : (
              history
                .slice()
                .reverse()
                .slice(0, 8)
                .map((entry) => (
                  <View key={entry.id} style={styles.historyItem}>
                    <View style={styles.historyText}>
                      <Text style={styles.historyValue}>
                        {getHistoryValueLabel(selectedEntry.category, entry)}
                      </Text>
                      <Text style={styles.historyDate}>
                        {formatDate(entry.timestamp)} ·{" "}
                        {formatTime(entry.timestamp)}
                      </Text>
                    </View>
                  </View>
                ))
            )}

            <TouchableOpacity
              style={styles.sheetActionButton}
              onPress={handleEditPress}
            >
              <Text style={styles.sheetActionButtonText}>Edit Entry</Text>
            </TouchableOpacity>
          </ScrollView>
        ) : null}
      </CustomDialog>

      <CustomDialog
        visible={!!deleteTarget}
        title="Delete entry"
        message="This will permanently remove this entry."
        onCancel={closeDeleteDialog}
        onConfirm={() => {
          if (deleteTarget) {
            deleteEntry(deleteTarget.category, deleteTarget.item);
          }
          closeDeleteDialog();
        }}
        cancelText="Cancel"
        confirmText="Delete"
      />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#ffffff",
    padding: 20,
    paddingTop: 50,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1E293B",
    marginBottom: 20,
  },
  addButton: {
    position: "absolute",
    bottom: 30,
    right: 30,
    backgroundColor: "#54B6B1",
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    zIndex: 10,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#334155",
  },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  cardContent: {
    flex: 1,
    marginRight: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1E293B",
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
    color: "#64748B",
  },
  swipeActionContainer: {
    width: 72,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  deleteButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#EF4444",
    justifyContent: "center",
    alignItems: "center",
  },
  dateContainer: {
    alignItems: "flex-end",
  },
  dateText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#54B6B1",
  },
  timeText: {
    fontSize: 12,
    color: "#94A3B8",
  },
  sheetContent: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  sheetHeader: {
    marginBottom: 12,
  },
  sheetTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1E293B",
  },
  sheetSubtitle: {
    marginTop: 4,
    fontSize: 14,
    color: "#64748B",
  },
  sheetLoading: {
    paddingVertical: 24,
    alignItems: "center",
  },
  chartCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  chartAxisText: {
    color: "#94A3B8",
    fontSize: 10,
  },
  sheetEmptyText: {
    color: "#94A3B8",
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 12,
  },
  historyHeader: {
    marginTop: 16,
    marginBottom: 8,
    fontSize: 16,
    fontWeight: "600",
    color: "#334155",
  },
  historyItem: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  historyText: {
    flexDirection: "column",
    gap: 2,
  },
  historyValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E293B",
  },
  historyDate: {
    fontSize: 12,
    color: "#94A3B8",
  },
  sheetActionButton: {
    marginTop: 16,
    backgroundColor: "#54B6B1",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  sheetActionButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
});



