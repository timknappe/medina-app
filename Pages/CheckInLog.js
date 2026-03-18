import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Platform,
  TouchableOpacity,
} from "react-native";
import React, { useMemo, useState, useCallback } from "react";
import { useSQLiteContext } from "expo-sqlite";
import { useFocusEffect } from "@react-navigation/native";
import { moodEmojis } from "../Components/constants";
import { Ionicons } from "@expo/vector-icons";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import CustomDialog from "../Components/modalDialogStyled";

export default function CheckInLog({ navigation }) {
  const db = useSQLiteContext();
  const [data, setData] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [errorDialogVisible, setErrorDialogVisible] = useState(false);
  const RECENT_CHECKINS_FOR_SLEEP_SCORE = 7;

  const fetchData = useCallback(async () => {
    try {
      const result = await db.getAllAsync(
        "SELECT * FROM CheckIn ORDER BY timestamp DESC",
      );
      setData(result);
    } catch (error) {
      console.error("Error fetching data:", error);
    }
  }, [db]);

  const todayDone = useMemo(() => {
    const today = new Date();
    return data.some((entry) => {
      const d = new Date(entry.timestamp);
      return (
        d.getFullYear() === today.getFullYear() &&
        d.getMonth() === today.getMonth() &&
        d.getDate() === today.getDate()
      );
    });
  }, [data]);

  const sleepSummary = useMemo(() => {
    const clamp01 = (n) => Math.max(0, Math.min(1, n));

    const calculateSleepScore = (hoursOfSleep, qualityOfSleep) => {
      const hours = Number(hoursOfSleep);
      const quality = Number(qualityOfSleep);
      if (!Number.isFinite(hours) || !Number.isFinite(quality)) return null;

      let hoursScore = 0;
      if (hours >= 4 && hours <= 12) {
        if (hours >= 7 && hours <= 9) {
          hoursScore = 100;
        } else if (hours < 7) {
          hoursScore = ((hours - 4) / 3) * 100;
        } else {
          hoursScore = ((12 - hours) / 3) * 100;
        }
      }

      const qualityScore = clamp01((quality - 1) / 4) * 100;
      return Math.round(hoursScore * 0.7 + qualityScore * 0.3);
    };

    const recent = data.slice(0, RECENT_CHECKINS_FOR_SLEEP_SCORE);
    const scores = recent
      .map((entry) =>
        calculateSleepScore(entry.hoursOfSleep, entry.qualityOfSleep),
      )
      .filter((s) => s != null);

    if (scores.length === 0) return null;
    const average = Math.round(
      scores.reduce((sum, s) => sum + s, 0) / scores.length,
    );

    let color = "#64748B";
    if (average >= 80) color = "#16A34A";
    else if (average >= 60) color = "#D97706";
    else color = "#DC2626";

    return { average, count: scores.length, color };
  }, [data]);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData]),
  );

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString(undefined, {
      weekday: "short",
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

  const deleteCheckIn = async (item) => {
    if (!item?.id) return;
    try {
      await db.runAsync("DELETE FROM CheckIn WHERE id = ?", [item.id]);
      fetchData();
    } catch (error) {
      console.error("Error deleting check-in:", error);
      setErrorDialogVisible(true);
    }
  };

  const confirmDelete = (item) => {
    setDeleteTarget(item);
  };

  const closeDeleteDialog = () => {
    setDeleteTarget(null);
  };

  const renderRightActions = (item) => (
    <View style={styles.swipeActionContainer}>
      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => confirmDelete(item)}
        activeOpacity={0.85}
      >
        <Ionicons name="trash-outline" size={20} color="#ffffff" />
      </TouchableOpacity>
    </View>
  );

  const renderItem = ({ item }) => (
    <ReanimatedSwipeable
      renderRightActions={() => renderRightActions(item)}
      rightThreshold={30}
      overshootRight={false}
    >
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.dateContainer}>
            <Text style={styles.dateText}>{formatDate(item.timestamp)}</Text>
            <Text style={styles.timeText}>{formatTime(item.timestamp)}</Text>
          </View>
          <Ionicons name={moodEmojis[item.mood]} size={32} color="#54B6B1" />
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Ionicons name="moon" size={16} color="#64748B" />
            <Text style={styles.statText}>{item.hoursOfSleep} hrs sleep</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="star" size={16} color="#FFD700" />
            <Text style={styles.statText}>{item.qualityOfSleep}/5 quality</Text>
          </View>
        </View>

        {item.notes ? (
          <View style={styles.notesContainer}>
            <Text style={styles.notesLabel}>Notes:</Text>
            <Text style={styles.notesText}>{item.notes}</Text>
          </View>
        ) : null}
      </View>
    </ReanimatedSwipeable>
  );

  return (
    <GestureHandlerRootView style={styles.container}>
      <Text style={styles.headerTitle}>Check-In Log</Text>
      {sleepSummary ? (
        <View style={styles.sleepScoreCard}>
          <View style={styles.sleepScoreHeader}>
            <Ionicons name="moon" size={18} color={sleepSummary.color} />
            <Text style={styles.sleepScoreLabel}>
              Sleep Score (last {RECENT_CHECKINS_FOR_SLEEP_SCORE})
            </Text>
          </View>
          <Text style={[styles.sleepScoreValue, { color: sleepSummary.color }]}>
            {sleepSummary.average}
          </Text>
          <Text style={styles.sleepScoreSubtext}>
            Based on {sleepSummary.count} check-ins
          </Text>
        </View>
      ) : null}
      <FlatList
        data={data}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      {!todayDone && (
        <TouchableOpacity
          style={styles.checkInBanner}
          onPress={() => navigation.navigate("DailyCheckIn")}
          activeOpacity={0.85}
        >
          <Ionicons name="clipboard-outline" size={20} color="#fff" />
          <Text style={styles.checkInBannerText}>Do your daily check-in</Text>
        </TouchableOpacity>
      )}

      <CustomDialog
        visible={!!deleteTarget}
        title="Delete check-in"
        message="This will permanently remove this check-in."
        onCancel={closeDeleteDialog}
        onConfirm={() => {
          if (deleteTarget) {
            deleteCheckIn(deleteTarget);
          }
          closeDeleteDialog();
        }}
        cancelText="Cancel"
        confirmText="Delete"
      />

      <CustomDialog
        visible={errorDialogVisible}
        title="Error"
        message="Failed to delete check-in."
        onConfirm={() => setErrorDialogVisible(false)}
      />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    padding: 20,
    paddingTop: 50,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1E293B",
    marginBottom: 20,
  },
  sleepScoreCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  sleepScoreHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  sleepScoreLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#334155",
  },
  sleepScoreValue: {
    fontSize: 36,
    fontWeight: "bold",
    lineHeight: 42,
  },
  sleepScoreSubtext: {
    marginTop: 4,
    fontSize: 12,
    color: "#64748B",
  },
  listContent: {
    paddingBottom: 20,
  },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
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
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  dateContainer: {
    flexDirection: "column",
  },
  dateText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#1E293B",
  },
  timeText: {
    fontSize: 12,
    color: "#64748B",
  },
  statsContainer: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 8,
    backgroundColor: "#F1F5F9",
    padding: 8,
    borderRadius: 8,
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
  statItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statText: {
    fontSize: 14,
    color: "#475569",
  },
  notesContainer: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingTop: 8,
  },
  notesLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
    marginBottom: 2,
  },
  notesText: {
    fontSize: 14,
    color: "#334155",
    lineHeight: 20,
  },
  checkInBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#54B6B1",
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 8,
    marginBottom: 12,
  },
  checkInBannerText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
});
