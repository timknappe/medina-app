import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Platform,
} from "react-native";
import { Ionicons as Icon, Feather } from "@expo/vector-icons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { useSQLiteContext } from "expo-sqlite";
import DefaultAvatar from "../Components/avatar";

export function Dashboard() {
  const [streak, setStreak] = useState(0);
  const [hasCheckedIn, setHasCheckedIn] = useState(false);
  const [recentActivities, setRecentActivities] = useState([]);
  const db = useSQLiteContext();
  const navigator = useNavigation();

  const timeSince = (timestamp) => {
    if (!timestamp) return "Just now";
    const now = new Date();
    const date = new Date(timestamp);
    if (isNaN(date)) return "Some time ago";
    const seconds = Math.floor((now - date) / 1000);

    if (seconds < 60) return `Just now`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hours ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return `1 day ago`;
    if (days < 30) return `${days} days ago`;
    const months = Math.floor(days / 30);
    if (months === 1) return `1 month ago`;
    if (months < 12) return `${months} months ago`;
    const years = Math.floor(days / 365);
    if (years === 1) return `1 year ago`;
    return `${years} years ago`;
  };

  const getActivityIcon = (type) => {
    switch (type) {
      case "medication":
        return "medical";
      case "checkin":
        return "checkmark-circle";
      case "symptom":
        return "thermometer";
      case "disease":
        return "bug";
      case "measurement":
        return "pulse";
      case "allergy":
        return "leaf";
      case "other":
        return "information-circle";
      default:
        return "time";
    }
  };

  const getActivityColor = (type) => {
    switch (type) {
      case "medication":
      case "measurement":
      case "checkin":
        return "#54B6B1";
      case "symptom":
      case "disease":
      case "allergy":
        return "#EF4444";
      case "other":
        return "#F59E0B";
      default:
        return "#9E9E9E";
    }
  };

  useFocusEffect(
    useCallback(() => {
      async function fetchData() {
        try {
          const result = await db.getAllAsync(
            "SELECT * FROM CheckIn WHERE date(timestamp / 1000, 'unixepoch', 'localtime') = date('now', 'localtime')",
          );
          setHasCheckedIn(result.length > 0);

          const streakLen = await db.getAllAsync(
            `WITH UniqueDays AS (
              SELECT DISTINCT date(timestamp / 1000, 'unixepoch') AS entry_date
                    FROM CheckIn),
                    GroupedStreaks AS (
              SELECT 
                  entry_date,
                  julianday(entry_date) - row_number() OVER (ORDER BY entry_date) AS streak_group
              FROM UniqueDays
            ),
            StreakCounts AS (
              SELECT 
                  MAX(entry_date) AS last_date,
                  COUNT(*) AS duration
              FROM GroupedStreaks
              GROUP BY streak_group
            )
              SELECT COALESCE(duration, 0) AS currentStreak
            FROM StreakCounts
            WHERE last_date >= date('now', '-1 day')
            ORDER BY last_date DESC
            LIMIT 1;`,
          );

          if (streakLen.length > 0) {
            setStreak(streakLen[0].currentStreak);
          }

          const recentActivitiesQuery = `
            SELECT 'checkin' as type, 'Daily Check-In' as title, 
              CASE WHEN typeof(timestamp) = 'text' THEN CAST(strftime('%s', timestamp) AS REAL) * 1000 ELSE timestamp END as ts 
            FROM CheckIn
            UNION ALL
            SELECT 'medication' as type, name as title, 
              CASE WHEN typeof(timestamp) = 'text' THEN CAST(strftime('%s', timestamp) AS REAL) * 1000 ELSE timestamp END as ts 
            FROM medication
            UNION ALL
            SELECT 'symptom' as type, text as title, 
              CASE WHEN typeof(timestamp) = 'text' THEN CAST(strftime('%s', timestamp) AS REAL) * 1000 ELSE timestamp END as ts 
            FROM symptom
            UNION ALL
            SELECT 'disease' as type, search as title, 
              CASE WHEN typeof(timestamp) = 'text' THEN CAST(strftime('%s', timestamp) AS REAL) * 1000 ELSE timestamp END as ts 
            FROM disease
            UNION ALL
            SELECT 'measurement' as type, name as title, 
              CASE WHEN typeof(timestamp) = 'text' THEN CAST(strftime('%s', timestamp) AS REAL) * 1000 ELSE timestamp END as ts 
            FROM measurement
            UNION ALL
            SELECT 'allergy' as type, text as title, 
              CASE WHEN typeof(timestamp) = 'text' THEN CAST(strftime('%s', timestamp) AS REAL) * 1000 ELSE timestamp END as ts 
            FROM allergy
            UNION ALL
            SELECT 'other' as type, title, 
              CASE WHEN typeof(timestamp) = 'text' THEN CAST(strftime('%s', timestamp) AS REAL) * 1000 ELSE timestamp END as ts 
            FROM other
            ORDER BY ts DESC
            LIMIT 3;
          `;

          const activitiesResult = await db.getAllAsync(recentActivitiesQuery);
          const formattedActivities = activitiesResult.map((act) => ({
            type: act.type,
            title: act.title || "Entry",
            time: timeSince(act.ts),
            icon: getActivityIcon(act.type),
          }));

          setRecentActivities(formattedActivities);
        } catch (error) {
          console.error("Error fetching data:", error);
        }
      }
      fetchData();
    }, [db]),
  );

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.stat}>
          <View style={styles.statHeader}>
            <Icon
              name="flame"
              size={24}
              color={hasCheckedIn ? "#e09407" : "#7ca88b"}
            />
            <Text style={styles.statTitle}>Streak</Text>
          </View>
          <Text style={styles.statValue}>
            {streak} {streak === 1 ? "day" : "days"}
          </Text>
        </View>
        <Pressable onPress={() => navigator.navigate("Profile")}>
          <DefaultAvatar size={48} style={styles.avatar} />
        </Pressable>
      </View>

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionButtonsAbove}>
          <Pressable
            style={[
              styles.dailyCheckInButton,
              hasCheckedIn
                ? { backgroundColor: "#E2E8F0" }
                : { backgroundColor: "#54B6B1" },
            ]}
            disabled={hasCheckedIn}
            onPress={() => navigator.navigate("DailyCheckIn")}
          >
            {hasCheckedIn ? (
              <Feather name="check-circle" size={24} color="#54B6B1" />
            ) : (
              <Icon name="add-circle" size={24} color="white" />
            )}
            <Text
              style={[
                styles.actionButtonText,
                !hasCheckedIn && { color: "white" },
              ]}
            >
              {hasCheckedIn ? "Checked In Today" : "Daily Check-In"}
            </Text>
          </Pressable>
        </View>

        <View style={styles.actionButtons}>
          <Pressable
            style={styles.actionButton}
            onPress={() => navigator.navigate("AddEntry")}
          >
            <Icon name="add-circle" size={24} color="#54B6B1" />
            <Text style={styles.actionButtonText}>New Entry</Text>
          </Pressable>
          <Pressable
            style={styles.actionButton}
            onPress={() => navigator.navigate("Appointments")}
          >
            <Icon name="calendar" size={24} color="#54B6B1" />
            <Text style={styles.actionButtonText}>Appointments</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.recentActivity}>
        <Text style={styles.sectionTitle}>Recent Activity</Text>
        {recentActivities.length > 0 ? (
          recentActivities.map((activity, index) => (
            <View key={index} style={styles.activityItem}>
              <View
                style={[
                  styles.activityIcon,
                  { backgroundColor: getActivityColor(activity.type) },
                ]}
              >
                <Icon name={activity.icon} size={20} color="white" />
              </View>
              <View style={styles.activityContent}>
                <Text style={styles.activityTitle}>{activity.title}</Text>
                <Text style={styles.activityTime}>{activity.time}</Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={{ color: "#64748B", marginTop: 8 }}>
            No recent activity.
          </Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 52,
    paddingBottom: 20,
    paddingHorizontal: 20,
    backgroundColor: "#fff",
  },
  stat: {
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    minWidth: 120,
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
  statHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: "#54B6B1",
  },
  statValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1E293B",
    marginTop: 8,
  },
  statTitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 4,
  },
  recentActivity: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1E293B",
    marginBottom: 16,
  },
  activityItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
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
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  activityContent: {
    flex: 1,
    marginLeft: 12,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E293B",
  },
  activityTime: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  quickActions: {
    padding: 20,
  },
  actionButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    padding: 16,
    borderRadius: 12,
    width: "48%",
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
  actionButtonText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: "600",
    color: "#1E293B",
  },
  actionButtonsAbove: {
    marginBottom: 10,
  },
  dailyCheckInButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    padding: 16,
    borderRadius: 12,
    width: "100%",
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
});

export default Dashboard;
