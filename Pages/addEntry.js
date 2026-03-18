import {
  Pressable,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import React, { useState, useEffect, useCallback } from "react";
import { Ionicons as Icon } from "@expo/vector-icons";
import getICD10Description from "@lowlysre/icd-10-cm";
import { Picker } from "@react-native-picker/picker";
import { useSQLiteContext } from "expo-sqlite";
import Slider from "@react-native-community/slider";
import { WEEKDAYS } from "../Components/constants";
import { generateEmbedding, storeEmbedding, buildEmbeddingText } from "../Utils/embeddings";
import CustomDialog from "../Components/modalDialogStyled";
import { useFocusEffect } from "@react-navigation/native";

const categories = [
  { id: "medication", label: "Treatment", icon: "medical-outline" },
  { id: "symptom", label: "Symptom", icon: "thermometer-outline" },
  { id: "disease", label: "Disease", icon: "bug-outline" },
  { id: "measurement", label: "Measurement", icon: "pulse-outline" },
  { id: "allergy", label: "Allergy", icon: "leaf-outline" },
  { id: "other", label: "Other", icon: "information-circle-outline" },
];

const MED_UNITS = [
  "mg",
  "mcg",
  "g",
  "mg/dL",
  "mmol/L",
  "ng/mL",
  "mL",
  "mEq",
  "IU",
  "dL",
  "kg",
  "mcg/kg/min",
  "tablet",
  "capsule",
  "puff",
  "drop",
  "unit",
  "tsp",
  "tbsp",
];

export default function AddEntry({ navigation }) {
  const db = useSQLiteContext();
  const [category, setCategory] = useState("medication");
  const [dialogVisible, setDialogVisible] = useState(false);
  const [dialogTitle, setDialogTitle] = useState("");
  const [dialogMessage, setDialogMessage] = useState("");
  const [dialogOnConfirm, setDialogOnConfirm] = useState(null);

  // --- Form State ---
  // Medication
  const [medName, setMedName] = useState("");
  const [medAmount, setMedAmount] = useState("");
  const [medUnit, setMedUnit] = useState("mg");

  // Symptom
  const [symptomText, setSymptomText] = useState("");
  const [symptomSeverity, setSymptomSeverity] = useState(5);

  // Disease
  const [diseaseSearch, setDiseaseSearch] = useState("");
  const [diseaseIcdDescription, setDiseaseIcdDescription] = useState(null);
  const [diseaseDetails, setDiseaseDetails] = useState("");
  const [diseaseStatus, setDiseaseStatus] = useState("active");

  const handleDiseaseSearchChange = (text) => {
    setDiseaseSearch(text);
    const desc = getICD10Description(text.trim());
    setDiseaseIcdDescription(desc || null);
  };

  // Measurement
  const [measName, setMeasName] = useState("");
  const [measValue, setMeasValue] = useState("");
  const [measUnit, setMeasUnit] = useState("kg");
  const [measCustomUnit, setMeasCustomUnit] = useState("");

  // Treatment sub-type
  const [treatmentSubType, setTreatmentSubType] = useState("medication");

  // Therapy
  const [therapyType, setTherapyType] = useState("CBT");
  const [therapistName, setTherapistName] = useState("");
  const [sessionDuration, setSessionDuration] = useState("");
  const [therapyScheduleType, setTherapyScheduleType] = useState("interval");
  const [therapyIntervalDays, setTherapyIntervalDays] = useState("");
  const [therapySelectedWeekdays, setTherapySelectedWeekdays] = useState([]);
  const [therapyNotes, setTherapyNotes] = useState("");
  const [therapyForDisease, setTherapyForDisease] = useState(null);

  // Medication - disease link
  const [diseases, setDiseases] = useState([]);
  const [medForDisease, setMedForDisease] = useState(null);

  // Allergy
  const [allergyText, setAllergyText] = useState("");
  const [allergySeverity, setAllergySeverity] = useState(5);

  // Other
  const [otherTitle, setOtherTitle] = useState("");
  const [otherDetails, setOtherDetails] = useState("");

  useEffect(() => {
    db.getAllAsync("SELECT id, search FROM disease ORDER BY timestamp DESC")
      .then(setDiseases)
      .catch((err) => console.warn("Failed to load diseases:", err));
  }, []);

  const dateStr = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const handleSave = async () => {
    // Collect data based on active category
    let dataToSave = {};

    switch (category) {
      case "medication":
        if (treatmentSubType === "therapy") {
          dataToSave = {
            therapyType,
            therapistName,
            sessionDuration: sessionDuration ? parseInt(sessionDuration) : null,
            scheduleType: therapyScheduleType,
            intervalDays: therapyIntervalDays ? parseInt(therapyIntervalDays) : null,
            weekdays: JSON.stringify(therapySelectedWeekdays),
            notes: therapyNotes,
            forDisease: therapyForDisease,
          };
          const therapyKeys = Object.keys(dataToSave).join(", ");
          const therapyPlaceholders = Object.keys(dataToSave).map((k) => `$${k}`).join(", ");
          const therapyParams = {};
          Object.keys(dataToSave).forEach((k) => { therapyParams[`$${k}`] = dataToSave[k]; });
          try {
            const result = await db.runAsync(
              `INSERT INTO therapy (${therapyKeys}) VALUES (${therapyPlaceholders})`,
              therapyParams
            );
            const embText = buildEmbeddingText("therapy", dataToSave);
            generateEmbedding(embText)
              .then((emb) => storeEmbedding(db, "therapy", result.lastInsertRowId, emb))
              .catch((err) => console.warn("therapy embedding failed:", err));
            setDialogTitle("Success");
            setDialogMessage("Entry added successfully");
            setDialogOnConfirm(() => () => {
              resetForm();
              navigation.navigate("Track");
            });
            setDialogVisible(true);
          } catch (error) {
            console.error("Error adding entry:", error);
            setDialogTitle("Error");
            setDialogMessage("Failed to add entry");
            setDialogOnConfirm(() => () => setDialogVisible(false));
            setDialogVisible(true);
          }
          return;
        }
        dataToSave = {
          name: medName,
          amount: medAmount,
          unit: medUnit,
          takenFor: medForDisease,
        };
        break;
      case "symptom":
        dataToSave = { text: symptomText, severity: symptomSeverity };
        break;
      case "disease":
        dataToSave = {
          search: diseaseIcdDescription || diseaseSearch,
          details: diseaseDetails,
          status: diseaseStatus,
        };
        break;
      case "measurement":
        const resolvedUnit =
          measUnit === "other" ? measCustomUnit.trim() || "other" : measUnit;
        dataToSave = { name: measName, value: measValue, unit: resolvedUnit };
        break;
      case "allergy":
        dataToSave = { text: allergyText, severity: allergySeverity };
        break;
      case "other":
        dataToSave = { title: otherTitle, details: otherDetails };
        break;
    }

    // Dynamic SQLite Insert
    const keys = Object.keys(dataToSave).join(", ");
    const placeholders = Object.keys(dataToSave)
      .map((key) => `$${key}`)
      .join(", ");

    const params = {};
    Object.keys(dataToSave).forEach((key) => {
      params[`$${key}`] = dataToSave[key];
    });

    const query = `INSERT INTO ${category} (${keys}) VALUES (${placeholders})`;

    try {
      const result = await db.runAsync(query, params);
      console.log("Entry added:", result.lastInsertRowId, result.changes);

      // Fire-and-forget embedding creation
      const embText = buildEmbeddingText(category, dataToSave);
      generateEmbedding(embText)
        .then((emb) => storeEmbedding(db, category, result.lastInsertRowId, emb))
        .catch((err) => console.warn(`${category} embedding failed:`, err));

      setDialogTitle("Success");
      setDialogMessage("Entry added successfully");
      setDialogOnConfirm(() => () => {
        resetForm();
        navigation.navigate("Track");
      });
      setDialogVisible(true);
    } catch (error) {
      console.error("Error adding entry:", error);
      setDialogTitle("Error");
      setDialogMessage("Failed to add entry");
      setDialogOnConfirm(() => () => setDialogVisible(false));
      setDialogVisible(true);
    }
  };

  const toggleTherapyWeekday = (day) => {
    if (therapySelectedWeekdays.includes(day)) {
      setTherapySelectedWeekdays(therapySelectedWeekdays.filter((d) => d !== day));
    } else {
      setTherapySelectedWeekdays([...therapySelectedWeekdays, day]);
    }
  };

  const resetForm = () => {
    // Reset medication
    setMedName("");
    setMedAmount("");
    setMedUnit("mg");
    // Reset symptom
    setSymptomText("");
    setSymptomSeverity(5);
    // Reset disease
    setDiseaseSearch("");
    setDiseaseIcdDescription(null);
    setDiseaseDetails("");
    setDiseaseStatus("active");
    // Reset measurement
    setMeasName("");
    setMeasValue("");
    setMeasUnit("kg");
    setMeasCustomUnit("");
    // Reset treatment sub-type
    setTreatmentSubType("medication");
    // Reset therapy
    setTherapyType("CBT");
    setTherapistName("");
    setSessionDuration("");
    setTherapyScheduleType("interval");
    setTherapyIntervalDays("");
    setTherapySelectedWeekdays([]);
    setTherapyNotes("");
    setTherapyForDisease(null);
    // Reset allergy
    setAllergyText("");
    setAllergySeverity(5);
    // Reset other
    setOtherTitle("");
    setOtherDetails("");
    // Reset to medication category
    setCategory("medication");
  };

  useFocusEffect(
    useCallback(() => {
      resetForm();
    }, [])
  );

  const THERAPY_TYPES = ["CBT", "DBT", "Psychotherapy", "Physical", "Occupational", "Speech", "Other"];

  const renderTherapyLayout = () => (
    <View style={styles.formSection}>
      <Text style={styles.label}>Therapy Type</Text>
      <View style={[styles.pillContainer, { marginBottom: 12 }]}>
        {THERAPY_TYPES.map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.pill, therapyType === t && styles.activePill]}
            onPress={() => setTherapyType(t)}
          >
            <Text style={[styles.pillText, therapyType === t && styles.activePillText]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TextInput
        style={styles.input}
        placeholder="Therapist Name"
        value={therapistName}
        onChangeText={setTherapistName}
      />

      <TextInput
        style={styles.input}
        placeholder="Session Duration (minutes)"
        keyboardType="numeric"
        value={sessionDuration}
        onChangeText={setSessionDuration}
      />

      <Text style={styles.label}>Schedule</Text>
      <View style={[styles.pillContainer, { marginBottom: 12 }]}>
        <TouchableOpacity
          style={[styles.pill, therapyScheduleType === "interval" && styles.activePill]}
          onPress={() => setTherapyScheduleType("interval")}
        >
          <Text style={[styles.pillText, therapyScheduleType === "interval" && styles.activePillText]}>Every N Days</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.pill, therapyScheduleType === "weekdays" && styles.activePill]}
          onPress={() => setTherapyScheduleType("weekdays")}
        >
          <Text style={[styles.pillText, therapyScheduleType === "weekdays" && styles.activePillText]}>Specific Weekdays</Text>
        </TouchableOpacity>
      </View>

      {therapyScheduleType === "interval" ? (
        <TextInput
          style={styles.input}
          placeholder="e.g. 7 (Every 7 days)"
          keyboardType="numeric"
          value={therapyIntervalDays}
          onChangeText={setTherapyIntervalDays}
        />
      ) : (
        <View style={styles.pillContainer}>
          {WEEKDAYS.map((day) => (
            <TouchableOpacity
              key={day}
              style={[styles.pill, therapySelectedWeekdays.includes(day) && styles.activePill]}
              onPress={() => toggleTherapyWeekday(day)}
            >
              <Text style={[styles.pillText, therapySelectedWeekdays.includes(day) && styles.activePillText]}>{day}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <TextInput
        style={[styles.input, styles.textArea, { marginTop: 12 }]}
        placeholder="Session notes..."
        multiline
        numberOfLines={3}
        value={therapyNotes}
        onChangeText={setTherapyNotes}
      />

      <Text style={[styles.label, { marginTop: 4 }]}>For Condition</Text>
      {diseases.length > 0 ? (
        <View style={styles.pickerWrapper}>
          <Picker
            selectedValue={therapyForDisease}
            onValueChange={(val) => setTherapyForDisease(val)}
            style={styles.picker}
          >
            <Picker.Item label="— None —" value={null} />
            {diseases.map((d) => (
              <Picker.Item key={d.id} label={d.search} value={d.search} />
            ))}
          </Picker>
        </View>
      ) : (
        <Text style={styles.emptyHint}>No diseases recorded yet</Text>
      )}
    </View>
  );

  // --- Dynamic Render Functions ---
  const renderMedicationLayout = () => (
    <View style={styles.formSection}>
      <View style={[styles.pillContainer, { marginBottom: 16 }]}>
        <TouchableOpacity
          style={[styles.pill, treatmentSubType === "medication" && styles.activePill]}
          onPress={() => setTreatmentSubType("medication")}
        >
          <Text style={[styles.pillText, treatmentSubType === "medication" && styles.activePillText]}>Medication</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.pill, treatmentSubType === "therapy" && styles.activePill]}
          onPress={() => setTreatmentSubType("therapy")}
        >
          <Text style={[styles.pillText, treatmentSubType === "therapy" && styles.activePillText]}>Therapy</Text>
        </TouchableOpacity>
      </View>

      {treatmentSubType === "therapy" ? renderTherapyLayout() : (
        <View>
          <TextInput
            style={styles.input}
            placeholder="Medication Name"
            value={medName}
            onChangeText={setMedName}
          />

          <View style={styles.row}>
            <TextInput
              style={[styles.input, { flex: 1, marginRight: 8, marginBottom: 0 }]}
              placeholder="Amount"
              keyboardType="numeric"
              value={medAmount}
              onChangeText={setMedAmount}
            />
            <View style={styles.pickerWrapper}>
              <Picker
                selectedValue={medUnit}
                onValueChange={(itemValue) => setMedUnit(itemValue)}
                style={styles.picker}
              >
                {MED_UNITS.map((unit) => (
                  <Picker.Item key={unit} label={unit} value={unit} />
                ))}
              </Picker>
            </View>
          </View>

          <Text style={[styles.label, { marginTop: 12 }]}>Taken For</Text>
          {diseases.length > 0 ? (
            <View style={styles.pickerWrapper}>
              <Picker
                selectedValue={medForDisease}
                onValueChange={(val) => setMedForDisease(val)}
                style={styles.picker}
              >
                <Picker.Item label="— None —" value={null} />
                {diseases.map((d) => (
                  <Picker.Item key={d.id} label={d.search} value={d.search} />
                ))}
              </Picker>
            </View>
          ) : (
            <Text style={styles.emptyHint}>No diseases recorded yet</Text>
          )}
        </View>
      )}
    </View>
  );

  const renderSymptomLayout = () => (
    <View style={styles.formSection}>
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Describe your symptom..."
        multiline
        numberOfLines={4}
        value={symptomText}
        onChangeText={setSymptomText}
      />
      <Text style={styles.label}>Severity (1-10): {symptomSeverity}</Text>
      <Slider
        style={{ width: "100%", height: 40 }}
        value={symptomSeverity}
        onValueChange={setSymptomSeverity}
        minimumValue={1}
        maximumValue={10}
        step={1}
        minimumTrackTintColor="#54B6B1"
        maximumTrackTintColor="#94D9AB"
        thumbTintColor="#54B6B1"
      />
    </View>
  );

  const renderDiseaseLayout = () => (
    <View style={styles.formSection}>
      <TextInput
        style={styles.input}
        placeholder="Enter ICD or name..."
        value={diseaseSearch}
        onChangeText={handleDiseaseSearchChange}
      />
      {diseaseIcdDescription && (
        <Text style={styles.icdResolved}>ICD: {diseaseIcdDescription}</Text>
      )}
      <TextInput
        style={[styles.input, styles.textArea, { marginTop: 12 }]}
        placeholder="Further details..."
        multiline
        numberOfLines={4}
        value={diseaseDetails}
        onChangeText={setDiseaseDetails}
      />
      <Text style={[styles.label, { marginTop: 12 }]}>Status</Text>
      <View style={styles.pillContainer}>
        {["active", "alleviated", "cured"].map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.pill, diseaseStatus === s && styles.activePill]}
            onPress={() => setDiseaseStatus(s)}
          >
            <Text style={[styles.pillText, diseaseStatus === s && styles.activePillText]}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderMeasurementLayout = () => (
    <View style={styles.formSection}>
      <TextInput
        style={styles.input}
        placeholder="Measurement Name (e.g. Weight)"
        value={measName}
        onChangeText={setMeasName}
      />
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { flex: 1, marginRight: 8 }]}
          placeholder="Value"
          keyboardType="numeric"
          value={measValue}
          onChangeText={setMeasValue}
        />
      </View>
      <Text style={styles.label}>Unit</Text>
      <View style={styles.pillContainer}>
        {["kg", "lbs", "cm", "ft"].map((unit) => (
          <TouchableOpacity
            key={unit}
            style={[styles.pill, measUnit === unit && styles.activePill]}
            onPress={() => {
              setMeasUnit(unit);
              setMeasCustomUnit("");
            }}
          >
            <Text
              style={[
                styles.pillText,
                measUnit === unit && styles.activePillText,
              ]}
            >
              {unit}
            </Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={[styles.pill, measUnit === "other" && styles.activePill]}
          onPress={() => setMeasUnit("other")}
        >
          <Text
            style={[
              styles.pillText,
              measUnit === "other" && styles.activePillText,
            ]}
          >
            Other
          </Text>
        </TouchableOpacity>
      </View>
      {measUnit === "other" && (
        <TextInput
          style={styles.input}
          placeholder="Describe unit (e.g. bpm)"
          value={measCustomUnit}
          onChangeText={setMeasCustomUnit}
        />
      )}
    </View>
  );

  const renderAllergyLayout = () => (
    <View style={styles.formSection}>
      <TextInput
        style={styles.input}
        placeholder="Allergy Name"
        value={allergyText}
        onChangeText={setAllergyText}
      />
      <Text style={styles.label}>Felt Severity (1-10): {allergySeverity}</Text>
      <Slider
        style={{ width: "100%", height: 40 }}
        value={allergySeverity}
        onValueChange={setAllergySeverity}
        minimumValue={1}
        maximumValue={10}
        step={1}
        minimumTrackTintColor="#54B6B1"
        maximumTrackTintColor="#94D9AB"
        thumbTintColor="#54B6B1"
      />
    </View>
  );

  const renderOtherLayout = () => (
    <View style={styles.formSection}>
      <TextInput
        style={styles.input}
        placeholder="Title"
        value={otherTitle}
        onChangeText={setOtherTitle}
      />
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Free text description..."
        multiline
        numberOfLines={4}
        value={otherDetails}
        onChangeText={setOtherDetails}
      />
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* SCROLLABLE CONTENT AREA */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <Icon name="chevron-back" size={24} color="#1E293B" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>New Entry</Text>
          </View>
          <Text style={styles.headerDate}>{dateStr}</Text>
        </View>

        {/* Categories */}
        <View style={styles.categoryContainer}>
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.categoryButton,
                category === cat.id && styles.activeCategoryButton,
              ]}
              onPress={() => setCategory(cat.id)}
            >
              <Icon
                name={cat.icon}
                size={20}
                color={category === cat.id ? "#fff" : "#54B6B1"}
              />
              <Text
                style={[
                  styles.categoryButtonText,
                  category === cat.id && styles.activeCategoryButtonText,
                ]}
              >
                {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Dynamic Form Layouts */}
        <View style={styles.form}>
          {category === "medication" && renderMedicationLayout()}
          {category === "symptom" && renderSymptomLayout()}
          {category === "disease" && renderDiseaseLayout()}
          {category === "measurement" && renderMeasurementLayout()}
          {category === "allergy" && renderAllergyLayout()}
          {category === "other" && renderOtherLayout()}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable style={styles.submitButton} onPress={handleSave}>
          <Text style={styles.submitButtonText}>Add Entry</Text>
        </Pressable>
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
    backgroundColor: "#fff",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    marginTop: 40,
    marginBottom: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#1E293B",
  },
  headerDate: {
    fontSize: 16,
    color: "#64748B",
    marginTop: 4,
  },
  categoryContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  categoryButton: {
    flexDirection: "row",
    alignItems: "center",
    padding: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#54B6B1",
    marginRight: 8,
  },
  activeCategoryButton: {
    backgroundColor: "#54B6B1",
  },
  categoryButtonText: {
    marginLeft: 4,
    color: "#54B6B1",
  },
  activeCategoryButtonText: {
    color: "#fff",
  },
  form: {
    backgroundColor: "#F8F9FA",
    padding: 16,
    borderRadius: 12,
  },
  pickerWrapper: {
    flex: 1,
    height: 55,
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E9ECEF",
    justifyContent: "center",
  },
  picker: {
    height: 55,
    color: "#333",
  },
  formSection: {
    flex: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  input: {
    backgroundColor: "#fff",
    height: 55,
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
    marginTop: 4,
  },
  pillContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  pill: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E9ECEF",
    backgroundColor: "#fff",
    marginBottom: 8,
  },
  activePill: {
    backgroundColor: "#54B6B1",
    borderColor: "#54B6B1",
  },
  pillText: {
    color: "#666",
    fontSize: 14,
  },
  activePillText: {
    color: "#fff",
    fontWeight: "bold",
  },
  footer: {
    padding: 20,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderColor: "#E9ECEF",
  },
  submitButton: {
    backgroundColor: "#54B6B1",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  submitButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
  emptyHint: {
    color: "#94A3B8",
    fontSize: 13,
    fontStyle: "italic",
    marginBottom: 12,
  },
  icdResolved: {
    color: "#54B6B1",
    fontSize: 13,
    fontStyle: "italic",
    marginTop: -8,
    marginBottom: 12,
  },
});
