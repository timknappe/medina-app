import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from "react-native";
import { useState, useEffect } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSQLiteContext } from "expo-sqlite";
import { moodEmojis } from "../Components/constants";
import { generateEmbedding, storeEmbedding, buildEmbeddingText } from "../Utils/embeddings";
import CustomDialog from "../Components/modalDialogStyled";

export default function DailyCheckIn({ navigation }) {
  const db = useSQLiteContext();
  const [mood, setMood] = useState(3);
  const [sleepHours, setSleepHours] = useState(8);
  const [sleepQuality, setSleepQuality] = useState(3);
  const [checkInData, setCheckInData] = useState({
    date: new Date(),
    symptoms: [],
    notes: "",
  });
  const [medications, setMedications] = useState([]);
  const [medicationsTaken, setMedicationsTaken] = useState({});
  const [dialogVisible, setDialogVisible] = useState(false);
  const [dialogTitle, setDialogTitle] = useState("");
  const [dialogMessage, setDialogMessage] = useState("");
  const [dialogOnConfirm, setDialogOnConfirm] = useState(null);

  useEffect(() => {
    db.getAllAsync("SELECT id, name, amount, unit FROM medication ORDER BY name ASC")
      .then(setMedications)
      .catch((err) => console.warn("Failed to load medications:", err));
  }, []);

  const toggleMedication = (id) => {
    setMedicationsTaken((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetForm = () => {
    setMood(3);
    setSleepHours(8);
    setSleepQuality(3);
    setCheckInData({
      date: new Date(),
      symptoms: [],
      notes: "",
    });
    setMedicationsTaken({});
  };

  const handleContinue = async () => {
    try {
      const result = await db.getAllAsync(
        "SELECT * FROM CheckIn WHERE date(timestamp / 1000, 'unixepoch', 'localtime') = date('now', 'localtime')",
      );

      if (result.length > 0) {
        setDialogTitle("Already Checked In");
        setDialogMessage("You have already submitted a check-in for today.");
        setDialogOnConfirm(() => () => setDialogVisible(false));
        setDialogVisible(true);
        return;
      }

      // Save daily check-in data
      const insertResult = await db.runAsync(
        "INSERT INTO CheckIn (mood, hoursOfSleep, qualityOfSleep, notes, timestamp) VALUES (?, ?, ?, ?, ?)",
        [mood, sleepHours, sleepQuality, checkInData.notes, Date.now()],
      );

      // Save medication log
      for (const med of medications) {
        await db.runAsync(
          "INSERT INTO medication_log (checkin_id, medication_id, medication_name, taken) VALUES (?, ?, ?, ?)",
          [insertResult.lastInsertRowId, med.id, med.name, medicationsTaken[med.id] ? 1 : 0]
        );
      }

      // Fire-and-forget embedding creation
      const checkinData = { mood, hoursOfSleep: sleepHours, qualityOfSleep: sleepQuality, notes: checkInData.notes };
      const embText = buildEmbeddingText("CheckIn", checkinData);
      generateEmbedding(embText)
        .then((emb) => storeEmbedding(db, "CheckIn", insertResult.lastInsertRowId, emb))
        .catch((err) => console.warn("CheckIn embedding failed:", err));

      // Reset form and navigate to next screen
      resetForm();
      navigation.navigate("Main");
    } catch (error) {
      console.error("Error saving daily check-in:", error);
      setDialogTitle("Error");
      setDialogMessage("Failed to save check-in. Please try again.");
      setDialogOnConfirm(() => () => setDialogVisible(false));
      setDialogVisible(true);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Daily Check-In</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Mood Check-In</Text>
        <View style={styles.moodContainer}>
          {Object.keys(moodEmojis).map((level) => (
            <TouchableOpacity
              key={level}
              onPress={() => setMood(Number(level))}
              style={[
                styles.moodButton,
                mood === Number(level) && styles.selectedMood,
              ]}
            >
              <Ionicons
                name={moodEmojis[level]}
                size={30}
                color={mood === Number(level) ? "#2196F3" : "#666"}
              />
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Sleep Check-In</Text>
        <View style={styles.sleepContainer}>
          <View style={styles.sleepHours}>
            <Text>Hours of Sleep</Text>
            <View style={styles.hoursAdjust}>
              <TouchableOpacity
                onPress={() => setSleepHours((h) => Math.max(0, h - 0.5))}
              >
                <Ionicons name="remove-circle" size={24} color="#666" />
              </TouchableOpacity>
              <Text style={styles.hoursText}>{sleepHours}</Text>
              <TouchableOpacity
                onPress={() => setSleepHours((h) => Math.min(24, h + 0.5))}
              >
                <Ionicons name="add-circle" size={24} color="#666" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.sleepQuality}>
            <Text style={styles.sleepQualityTitle}>Sleep Quality</Text>
            <View style={styles.qualityRating}>
              {[1, 2, 3, 4, 5].map((rating) => (
                <TouchableOpacity
                  key={rating}
                  onPress={() => setSleepQuality(rating)}
                  style={[
                    styles.qualityButton,
                    sleepQuality === rating && styles.selectedQuality,
                  ]}
                >
                  <Ionicons
                    name={sleepQuality >= rating ? "star" : "star-outline"}
                    size={24}
                    color={sleepQuality >= rating ? "#FFD700" : "#666"}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </View>

      {medications.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Medications Taken</Text>
          {medications.map((med) => (
            <TouchableOpacity
              key={med.id}
              style={styles.medicationRow}
              onPress={() => toggleMedication(med.id)}
            >
              <Ionicons
                name={medicationsTaken[med.id] ? "checkbox" : "square-outline"}
                size={24}
                color={medicationsTaken[med.id] ? "#54B6B1" : "#94A3B8"}
              />
              <Text style={styles.medicationLabel}>
                {med.name}
                {med.amount ? `  ${med.amount} ${med.unit}` : ""}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Additional Notes</Text>
        <TextInput
          style={styles.notesInput}
          placeholder="Anything else to add? (e.g. feelings, events, worries)"
          value={checkInData.notes}
          onChangeText={(text) =>
            setCheckInData((prev) => ({ ...prev, notes: text }))
          }
          multiline
          numberOfLines={4}
          placeholderTextColor="#94A3B8"
        />
      </View>

      <TouchableOpacity style={styles.continueButton} onPress={handleContinue}>
        <Text style={styles.continueButtonText}>CONTINUE</Text>
      </TouchableOpacity>

      <CustomDialog
        visible={dialogVisible}
        title={dialogTitle}
        message={dialogMessage}
        onConfirm={dialogOnConfirm}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    paddingTop: 48,
    backgroundColor: "#fff",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 20,
    color: "#333",
  },
  section: {
    marginBottom: 20,
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 10,
    color: "#444",
  },
  moodContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: 10,
  },
  moodButton: {
    padding: 10,
    borderRadius: 25,
  },
  selectedMood: {
    backgroundColor: "#E3F2FD",
  },
  sleepContainer: {
    marginTop: 10,
  },
  sleepHours: {
    alignItems: "center",
    marginBottom: 20,
  },
  hoursAdjust: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
  },
  hoursText: {
    fontSize: 20,
    marginHorizontal: 15,
    fontWeight: "600",
  },
  sleepQuality: {
    alignItems: "center",
  },
  sleepQualityTitle: {
    marginBottom: 10,
    fontSize: 16,
  },
  qualityRating: {
    flexDirection: "row",
    justifyContent: "center",
  },
  qualityButton: {
    padding: 5,
    marginHorizontal: 5,
  },
  selectedQuality: {
    transform: [{ scale: 1.2 }],
  },
  continueButton: {
    backgroundColor: "#94D9AB",
    padding: 15,
    borderRadius: 30,
    marginVertical: 20,
    marginHorizontal: 10,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  continueButtonText: {
    color: "white",
    textAlign: "center",
    fontSize: 18,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  medicationRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  medicationLabel: {
    marginLeft: 12,
    fontSize: 15,
    color: "#334155",
  },
  notesInput: {
    height: 120,
    textAlignVertical: "top",
    backgroundColor: "#F8FAFC",
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    color: "#334155",
  },
});
