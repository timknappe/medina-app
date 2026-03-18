import React, { Suspense, useState, useEffect } from "react";
import { SafeAreaView, View, ActivityIndicator, Text } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SQLiteProvider } from "expo-sqlite";
import { Ionicons as Icon } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Entypo from "@expo/vector-icons/Entypo";
import * as SQLite from "expo-sqlite";
// Import your pages
import { Dashboard } from "./Pages/Dashboard";
import { Chat } from "./Pages/Chat";
import { Appointments } from "./Pages/Appointments";
import { Onboarding } from "./Pages/Onboarding";
import { Profile } from "./Pages/Profile";
import { Track } from "./Pages/Track";
import DailyCheckIn from "./Pages/DailyCheckIn";
import AddEntry from "./Pages/addEntry";
import CheckInLog from "./Pages/CheckInLog";
import TrackEntryUpdate from "./Pages/TrackEntryUpdate";
import ChatHistory from "./Pages/ChatHistory";
import { EMBED_SIZE } from "./Components/constants";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

/**
 * Migrates the database and initializes vector extensions.
 * Ensure you have 'withSQLiteVecExtension': true in your app.json
 * and have rebuilt your development client.
 */
async function migrateDbIfNeeded(db) {
  try {
    const extension = SQLite.bundledExtensions["sqlite-vec"];

    if (!extension) {
      throw new Error("sqlite-vec extension configuration missing.");
    }

    // THE FIX: Pass the specific strings, not the object.
    await db.loadExtensionAsync(extension.libPath, extension.entryPoint);

    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      
      CREATE TABLE IF NOT EXISTS CheckIn (
        id INTEGER PRIMARY KEY NOT NULL,
        mood INTEGER,
        hoursOfSleep INTEGER,
        qualityOfSleep INTEGER,
        notes TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS appointments (
        id INTEGER PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        date TEXT NOT NULL,
        time TEXT NOT NULL,
        reason TEXT NOT NULL,
        appointmentType TEXT,
        doctorType TEXT
      );

      CREATE TABLE IF NOT EXISTS user_profile (
        id INTEGER PRIMARY KEY NOT NULL,
        name TEXT,
        age INTEGER,
        gender TEXT,
        purpose TEXT
      );

      CREATE TABLE IF NOT EXISTS medication (
        id INTEGER PRIMARY KEY NOT NULL,
        name TEXT,
        amount TEXT,
        unit TEXT,
        takenFor TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS medication_log (
        id INTEGER PRIMARY KEY NOT NULL,
        checkin_id INTEGER,
        medication_id INTEGER,
        medication_name TEXT,
        taken INTEGER DEFAULT 0,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS symptom (
        id INTEGER PRIMARY KEY NOT NULL,
        text TEXT,
        severity INTEGER,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS disease (
        id INTEGER PRIMARY KEY NOT NULL,
        search TEXT,
        details TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS measurement (
        id INTEGER PRIMARY KEY NOT NULL,
        name TEXT,
        value REAL,
        unit TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS allergy (
        id INTEGER PRIMARY KEY NOT NULL,
        text TEXT,
        severity INTEGER,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS other (
        id INTEGER PRIMARY KEY NOT NULL,
        title TEXT,
        details TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS therapy (
        id INTEGER PRIMARY KEY NOT NULL,
        therapyType TEXT,
        therapistName TEXT,
        sessionDuration INTEGER,
        scheduleType TEXT,
        intervalDays INTEGER,
        weekdays TEXT,
        notes TEXT,
        forDisease TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS chat_history (
        id INTEGER PRIMARY KEY NOT NULL,
        title TEXT,
        type TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY NOT NULL,
        parentId TEXT,
        role TEXT,
        content TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE VIRTUAL TABLE IF NOT EXISTS vec_medication USING vec0(
        embedding float[${EMBED_SIZE}]
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS vec_symptom USING vec0(
        embedding float[${EMBED_SIZE}]
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS vec_disease USING vec0(
        embedding float[${EMBED_SIZE}]
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS vec_allergy USING vec0(
        embedding float[${EMBED_SIZE}]
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS vec_other USING vec0(
        embedding float[${EMBED_SIZE}]
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS vec_checkin USING vec0(
        embedding float[${EMBED_SIZE}]
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS vec_therapy USING vec0(
        embedding float[${EMBED_SIZE}]
      );
    `);

    console.log("Database migration and vector initialization complete.");

    // Safe column migrations (ignored if already exist)
    try { await db.runAsync("ALTER TABLE medication ADD COLUMN takenFor TEXT"); } catch {}
    try { await db.runAsync("ALTER TABLE disease ADD COLUMN status TEXT"); } catch {}
  } catch (error) {
    console.error("Failed to migrate database:", error);
    throw error;
  }
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#05c7bd",
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={Dashboard}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Icon name="clipboard" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Track"
        component={Track}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Icon name="flag" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Medina"
        component={Chat}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Icon name="fitness" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Check-In Log"
        component={CheckInLog}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Entypo name="open-book" color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  const [isReady, setIsReady] = useState(false);
  const [initialRoute, setInitialRoute] = useState("Onboarding");

  useEffect(() => {
    async function checkOnboarding() {
      try {
        const value = await AsyncStorage.getItem("hasDoneOnboarding");
        if (value !== null) {
          const hasDone = JSON.parse(value);
          if (hasDone) {
            setInitialRoute("Main");
          }
        }
      } catch (e) {
        console.warn("Error checking onboarding status:", e);
      } finally {
        setIsReady(true);
      }
    }
    checkOnboarding();
  }, []);

  if (!isReady) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#0000ff" />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
      <Suspense
        fallback={
          <View
            style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
          >
            <ActivityIndicator size="large" color="#0000ff" />
            <Text style={{ marginTop: 10 }}>Setting up database...</Text>
          </View>
        }
      >
        <SQLiteProvider
          databaseName="HealthData.db"
          onInit={migrateDbIfNeeded}
          useSuspense
        >
          <NavigationContainer>
            <Stack.Navigator
              initialRouteName={initialRoute}
              screenOptions={{ headerShown: false }}
            >
              <Stack.Screen name="Main" component={MainTabs} />
              <Stack.Screen name="Profile" component={Profile} />
              <Stack.Screen name="Onboarding" component={Onboarding} />
              <Stack.Screen name="DailyCheckIn" component={DailyCheckIn} />
              <Stack.Screen name="Appointments" component={Appointments} />
              <Stack.Screen name="Track" component={Track} />
              <Stack.Screen name="AddEntry" component={AddEntry} />
              <Stack.Screen
                name="TrackEntryUpdate"
                component={TrackEntryUpdate}
              />
              <Stack.Screen name="CheckInLog" component={CheckInLog} />
              <Stack.Screen
                name="ChatHistory"
                component={ChatHistory}
                options={{ animation: "slide_from_left" }}
              />
            </Stack.Navigator>
          </NavigationContainer>
        </SQLiteProvider>
      </Suspense>
    </SafeAreaView>
  );
}
