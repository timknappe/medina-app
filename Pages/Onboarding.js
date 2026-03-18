import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from "react-native";
import { Ionicons as Icon } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { useSQLiteContext } from "expo-sqlite";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import CustomDialog from "../Components/modalDialogStyled";

export function Onboarding({ navigation }) {
  const db = useSQLiteContext();
  const [currentStep, setCurrentStep] = useState(1);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [purpose, setPurpose] = useState("");
  const [customPurpose, setCustomPurpose] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [dialogTitle, setDialogTitle] = useState("");
  const [dialogMessage, setDialogMessage] = useState("");
  const [dialogOnConfirm, setDialogOnConfirm] = useState(null);

  const handleNext = () => {
    if (currentStep < 3) {
      setCurrentStep(currentStep + 1);
    } else {
      handleSubmit();
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;

    const finalPurpose = purpose === "custom" ? customPurpose : purpose;
    const userData = {
      name,
      age: parseInt(age, 10),
      gender,
      height: parseFloat(height),
      weight: parseFloat(weight),
      purpose: finalPurpose,
    };

    if (!name || !age || !gender || !height || !weight || !finalPurpose) {
      setDialogTitle("Incomplete Information");
      setDialogMessage("Please fill out all fields to continue.");
      setDialogOnConfirm(() => () => setDialogVisible(false));
      setDialogVisible(true);
      return;
    }

    setIsSubmitting(true);
    try {
      await db.withTransactionAsync(async () => {
        await db.runAsync("DELETE FROM user_profile;");
        const result = await db.runAsync(
          "INSERT INTO user_profile (name, age, gender, purpose) VALUES (?, ?, ?, ?)",
          [
            userData.name,
            userData.age,
            userData.gender,
            userData.purpose,
          ],
        );
        console.log("User profile saved with ID:", result.lastInsertRowId);

        await db.runAsync(
          "INSERT INTO measurement (name, value, unit) VALUES (?, ?, ?)",
          ["Height", userData.height, "cm"],
        );
        await db.runAsync(
          "INSERT INTO measurement (name, value, unit) VALUES (?, ?, ?)",
          ["Weight", userData.weight, "kg"],
        );
      });
      await AsyncStorage.setItem("hasDoneOnboarding", JSON.stringify(true));
      navigation.reset({
        index: 0,
        routes: [{ name: "Main" }],
      });
    } catch (error) {
      console.error("Error saving user profile:", error);
      setDialogTitle("Database Error");
      setDialogMessage("Could not save your profile. Please try again.");
      setDialogOnConfirm(() => () => {
        setDialogVisible(false);
        setIsSubmitting(false);
      });
      setDialogVisible(true);
    }
  };

  useEffect(() => {
    const checkOnboarding = async () => {
      try {
        const value = await AsyncStorage.getItem("hasDoneOnboarding");
        if (value !== null) {
          const hasDone = JSON.parse(value);
          if (hasDone) {
            navigation.replace("Main");
          }
        }
      } catch (e) {
        console.warn("Error checking onboarding status:", e);
      }
    };
    checkOnboarding();
  }, []);

  const renderStep1 = () => (
    <View style={styles.cardContainer}>
      <View style={styles.inputWrapper}>
        <View style={styles.inputGroup}>
          <Icon name="person-outline" size={24} color="#666" />
          <TextInput
            style={styles.input}
            placeholder="What should we call you?"
            value={name}
            onChangeText={setName}
            placeholderTextColor="#666"
          />
        </View>

        <View style={styles.inputGroup}>
          <Icon name="calendar-outline" size={24} color="#666" />
          <TextInput
            style={styles.input}
            placeholder="Age"
            value={age}
            onChangeText={setAge}
            keyboardType="numeric"
            placeholderTextColor="#666"
          />
        </View>

        <View style={styles.inputGroup}>
          <Icon name="person-outline" size={24} color="#666" />
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={gender}
              onValueChange={(itemValue) => setGender(itemValue)}
              style={styles.picker}
            >
              <Picker.Item label="Select Gender" value="" />
              <Picker.Item label="Male" value="male" />
              <Picker.Item label="Female" value="female" />
              <Picker.Item label="Diverse" value="diverse" />
              <Picker.Item label="Prefer not to say" value="not_specified" />
            </Picker>
          </View>
        </View>
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.submitButton,
          pressed && styles.submitButtonPressed,
        ]}
        onPress={handleNext}
      >
        <Text style={styles.submitButtonText}>Next</Text>
        <Icon name="arrow-forward" size={20} color="white" />
      </Pressable>
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.cardContainer}>
      <View style={styles.inputWrapper}>
        <View style={styles.inputGroup}>
          <Icon name="body-outline" size={24} color="#666" />
          <TextInput
            style={styles.input}
            placeholder="Height (cm)"
            value={height}
            onChangeText={setHeight}
            keyboardType="numeric"
            placeholderTextColor="#666"
          />
        </View>

        <View style={styles.inputGroup}>
          <Icon name="fitness-outline" size={24} color="#666" />
          <TextInput
            style={styles.input}
            placeholder="Weight (kg)"
            value={weight}
            onChangeText={setWeight}
            keyboardType="numeric"
            placeholderTextColor="#666"
          />
        </View>
      </View>

      <View style={styles.buttonContainer}>
        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.backButtonPressed,
          ]}
          onPress={handleBack}
        >
          <Icon name="arrow-back" size={20} color="#54B6B1" />
          <Text style={styles.backButtonText}>Back</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.submitButton,
            pressed && styles.submitButtonPressed,
          ]}
          onPress={handleNext}
        >
          <Text style={styles.submitButtonText}>Next</Text>
          <Icon name="arrow-forward" size={20} color="white" />
        </Pressable>
      </View>
    </View>
  );

  const renderStep3 = () => (
    <View style={styles.cardContainer}>
      <Text style={styles.purposeTitle}>Why are you using this app?</Text>

      <View style={styles.presetContainer}>
        <TouchableOpacity
          style={[
            styles.presetButton,
            purpose === "track_health" && styles.selectedPreset,
          ]}
          onPress={() => setPurpose("track_health")}
        >
          <Text
            style={[
              styles.presetText,
              purpose === "track_health" && styles.selectedPresetText,
            ]}
          >
            Track My Health
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.presetButton,
            purpose === "monitor_condition" && styles.selectedPreset,
          ]}
          onPress={() => setPurpose("monitor_condition")}
        >
          <Text
            style={[
              styles.presetText,
              purpose === "monitor_condition" && styles.selectedPresetText,
            ]}
          >
            Monitor Medical Condition
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.presetButton,
            purpose === "custom" && styles.selectedPreset,
          ]}
          onPress={() => setPurpose("custom")}
        >
          <Text
            style={[
              styles.presetText,
              purpose === "custom" && styles.selectedPresetText,
            ]}
          >
            Custom Purpose
          </Text>
        </TouchableOpacity>
      </View>

      {purpose === "custom" && (
        <View style={styles.inputGroup}>
          <TextInput
            style={styles.input}
            placeholder="Tell us your purpose"
            value={customPurpose}
            onChangeText={setCustomPurpose}
            placeholderTextColor="#666"
            multiline
          />
        </View>
      )}

      <View style={styles.buttonContainer}>
        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.backButtonPressed,
          ]}
          onPress={handleBack}
        >
          <Icon name="arrow-back" size={20} color="#54B6B1" />
          <Text style={styles.backButtonText}>Back</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.submitButton,
            pressed && styles.submitButtonPressed,
          ]}
          onPress={handleNext}
        >
          <Text style={styles.submitButtonText}>Finish</Text>
          <Icon name="checkmark" size={20} color="white" />
        </Pressable>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Let's Get Started</Text>
        <Text style={styles.subtitle}>
          Step {currentStep} of 3:{" "}
          {currentStep === 1
            ? "About You"
            : currentStep === 2
              ? "Basic Measurements"
              : "Purpose"}
        </Text>
      </View>

      {currentStep === 1
        ? renderStep1()
        : currentStep === 2
          ? renderStep2()
          : renderStep3()}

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
    backgroundColor: "#f5f5f5",
  },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    borderRadius: 12,
  },
  backButtonPressed: {
    opacity: 0.7,
  },
  backButtonText: {
    color: "#54B6B1",
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 10,
  },
  header: {
    padding: 20,
    paddingTop: 60,
    backgroundColor: "#fff",
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: "#666",
  },
  cardContainer: {
    margin: 20,
    padding: 20,
    backgroundColor: "#fff",
    borderRadius: 15,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  inputWrapper: {
    marginBottom: 20,
  },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    paddingHorizontal: 15,
    marginBottom: 15,
    height: 50,
  },
  input: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: "#333",
  },
  submitButton: {
    backgroundColor: "#54B6B1",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  submitButtonPressed: {
    backgroundColor: "#94D9AB",
  },
  submitButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
    marginRight: 10,
  },
  pickerContainer: {
    flex: 1,
    height: 50,
  },
  picker: {
    flex: 1,
    marginLeft: -10,
    height: 50,
    color: "#333",
  },
  purposeTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#333",
    marginBottom: 20,
    textAlign: "center",
  },
  presetContainer: {
    marginBottom: 20,
  },
  presetButton: {
    backgroundColor: "#f5f5f5",
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#ddd",
  },
  selectedPreset: {
    backgroundColor: "#54B6B1",
    borderColor: "#54B6B1",
  },
  presetText: {
    fontSize: 16,
    color: "#333",
    textAlign: "center",
  },
  selectedPresetText: {
    color: "#fff",
  },
});
