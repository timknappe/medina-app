import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from "react-native";
import { Ionicons as Icon } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { useSQLiteContext } from "expo-sqlite";
import DefaultAvatar from "../Components/avatar";
import CustomDialog from "../Components/modalDialogStyled";
export function Profile({ navigation }) {
  const db = useSQLiteContext();
  const [profileId, setProfileId] = useState(null);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [initialHeight, setInitialHeight] = useState("");
  const [initialWeight, setInitialWeight] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [dialogTitle, setDialogTitle] = useState("");
  const [dialogMessage, setDialogMessage] = useState("");
  const [dialogOnConfirm, setDialogOnConfirm] = useState(null);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);

  const getLatestMeasurement = async (measurementName) => {
    const row = await db.getFirstAsync(
      `SELECT value, unit, timestamp
       FROM measurement
       WHERE lower(trim(name)) = lower(trim(?))
       ORDER BY datetime(timestamp) DESC, id DESC
       LIMIT 1`,
      [measurementName],
    );
    return row ?? null;
  };

  const loadProfile = async () => {
    try {
      const profile = await db.getFirstAsync(
        "SELECT * FROM user_profile ORDER BY id DESC LIMIT 1",
      );

      setProfileId(profile?.id ?? null);
      setName(profile?.name ?? "");
      setAge(profile?.age != null ? String(profile.age) : "");
      setGender(profile?.gender ?? "");

      const latestHeight = await getLatestMeasurement("Height");
      const latestWeight = await getLatestMeasurement("Weight");

      const heightStr =
        latestHeight?.value != null ? String(latestHeight.value) : "";
      const weightStr =
        latestWeight?.value != null ? String(latestWeight.value) : "";

      setHeight(heightStr);
      setWeight(weightStr);
      setInitialHeight(heightStr);
      setInitialWeight(weightStr);
    } catch (error) {
      console.error("Error loading profile:", error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [db]),
  );

  const handleSave = async () => {
    const ageTrimmed = age.trim();
    const heightTrimmed = height.trim();
    const weightTrimmed = weight.trim();

    const parsedAge = parseInt(ageTrimmed, 10);
    const parsedHeight = parseFloat(heightTrimmed);
    const parsedWeight = parseFloat(weightTrimmed);

    const nextAge =
      ageTrimmed === "" ? null : Number.isFinite(parsedAge) ? parsedAge : null;
    const nextHeight =
      heightTrimmed === ""
        ? null
        : Number.isFinite(parsedHeight)
          ? parsedHeight
          : null;
    const nextWeight =
      weightTrimmed === ""
        ? null
        : Number.isFinite(parsedWeight)
          ? parsedWeight
          : null;

    if (ageTrimmed !== "" && nextAge == null) {
      setDialogTitle("Invalid Age");
      setDialogMessage("Please enter a valid age.");
      setDialogOnConfirm(() => () => setDialogVisible(false));
      setDialogVisible(true);
      return;
    }
    if (heightTrimmed !== "" && nextHeight == null) {
      setDialogTitle("Invalid Height");
      setDialogMessage("Please enter a valid height in cm.");
      setDialogOnConfirm(() => () => setDialogVisible(false));
      setDialogVisible(true);
      return;
    }
    if (weightTrimmed !== "" && nextWeight == null) {
      setDialogTitle("Invalid Weight");
      setDialogMessage("Please enter a valid weight in kg.");
      setDialogOnConfirm(() => () => setDialogVisible(false));
      setDialogVisible(true);
      return;
    }

    try {
      await db.withTransactionAsync(async () => {
        if (profileId != null) {
          await db.runAsync(
            "UPDATE user_profile SET name = ?, age = ?, gender = ? WHERE id = ?",
            [name, nextAge, gender, profileId],
          );
        } else {
          const res = await db.runAsync(
            "INSERT INTO user_profile (name, age, gender) VALUES (?, ?, ?)",
            [name, nextAge, gender],
          );
          setProfileId(res.lastInsertRowId ?? null);
        }

        if (nextHeight != null && height !== initialHeight) {
          await db.runAsync(
            "INSERT INTO measurement (name, value, unit) VALUES (?, ?, ?)",
            ["Height", nextHeight, "cm"],
          );
        }
        if (nextWeight != null && weight !== initialWeight) {
          await db.runAsync(
            "INSERT INTO measurement (name, value, unit) VALUES (?, ?, ?)",
            ["Weight", nextWeight, "kg"],
          );
        }
      });

      setDialogTitle("Success");
      setDialogMessage("Profile updated successfully");
      setDialogOnConfirm(() => () => {
        setDialogVisible(false);
        setIsEditing(false);
        loadProfile();
      });
      setDialogVisible(true);
    } catch (error) {
      console.error("Error saving profile:", error);
      setDialogTitle("Error");
      setDialogMessage("Failed to update profile. Please try again.");
      setDialogOnConfirm(() => () => setDialogVisible(false));
      setDialogVisible(true);
    }
  };

  const handleDeleteData = () => {
    setDeleteConfirmVisible(true);
  };

  const handleConfirmDelete = async () => {
    setDeleteConfirmVisible(false);
    await AsyncStorage.removeItem("hasDoneOnboarding");
    setDialogTitle("Data Deleted");
    setDialogMessage("All your data has been successfully deleted.");
    setDialogOnConfirm(() => () =>
      navigation.reset({
        index: 0,
        routes: [{ name: "Onboarding" }],
      })
    );
    setDialogVisible(true);
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="chevron-back" size={24} color="#1E293B" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile</Text>
        <TouchableOpacity onPress={() => setIsEditing(!isEditing)}>
          <Icon
            name={isEditing ? "close-circle-outline" : "create-outline"}
            size={28}
            color="#54B6B1"
          />
        </TouchableOpacity>
      </View>

      <View style={styles.profileHeader}>
        <View style={styles.avatarContainer}>
          <DefaultAvatar size={120} style={styles.avatar} />
          <TouchableOpacity style={styles.avatarEditButton}>
            <Icon name="camera-outline" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
        <Text style={styles.nameText}>{name}</Text>
      </View>

      <View style={styles.infoSection}>
        <Text style={styles.sectionTitle}>Personal Information</Text>

        <View style={styles.infoItem}>
          <Icon
            name="person-outline"
            size={24}
            color="#666"
            style={styles.infoIcon}
          />
          <Text style={styles.infoLabel}>Name</Text>
          <TextInput
            style={[styles.infoValue, !isEditing && styles.readOnlyInput]}
            value={name}
            onChangeText={setName}
            editable={isEditing}
            placeholder="Your Name"
          />
        </View>

        <View style={styles.infoItem}>
          <Icon
            name="calendar-outline"
            size={24}
            color="#666"
            style={styles.infoIcon}
          />
          <Text style={styles.infoLabel}>Age</Text>
          <TextInput
            style={[styles.infoValue, !isEditing && styles.readOnlyInput]}
            value={age}
            onChangeText={setAge}
            editable={isEditing}
            keyboardType="numeric"
            placeholder="Your Age"
          />
        </View>

        <View style={styles.infoItem}>
          <Icon
            name="body-outline"
            size={24}
            color="#666"
            style={styles.infoIcon}
          />
          <Text style={styles.infoLabel}>Gender</Text>
          <TextInput
            style={[styles.infoValue, !isEditing && styles.readOnlyInput]}
            value={gender}
            onChangeText={setGender}
            editable={isEditing}
            placeholder="Your Gender"
          />
        </View>

        <View style={styles.infoItem}>
          <Icon
            name="resize-outline"
            size={24}
            color="#666"
            style={styles.infoIcon}
          />
          <Text style={styles.infoLabel}>Height (cm)</Text>
          <TextInput
            style={[styles.infoValue, !isEditing && styles.readOnlyInput]}
            value={height}
            onChangeText={setHeight}
            editable={isEditing}
            keyboardType="numeric"
            placeholder="e.g., 180"
          />
        </View>

        <View style={styles.infoItem}>
          <Icon
            name="scale-outline"
            size={24}
            color="#666"
            style={styles.infoIcon}
          />
          <Text style={styles.infoLabel}>Weight (kg)</Text>
          <TextInput
            style={[styles.infoValue, !isEditing && styles.readOnlyInput]}
            value={weight}
            onChangeText={setWeight}
            editable={isEditing}
            keyboardType="numeric"
            placeholder="e.g., 75"
          />
        </View>
      </View>

      {isEditing && (
        <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
          <Text style={styles.saveButtonText}>Save Changes</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteData}>
        <Text style={styles.deleteButtonText}>Delete All Data</Text>
      </TouchableOpacity>

      <CustomDialog
        visible={dialogVisible}
        title={dialogTitle}
        message={dialogMessage}
        onConfirm={dialogOnConfirm}
      />

      <CustomDialog
        visible={deleteConfirmVisible}
        title="Delete All Data"
        message="Are you sure you want to delete all your data? This action cannot be undone."
        onCancel={() => setDeleteConfirmVisible(false)}
        onConfirm={handleConfirmDelete}
        cancelText="Cancel"
        confirmText="Delete"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    paddingTop: 40,
    backgroundColor: "#fff",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1E293B",
    flex: 1,
    textAlign: "center",
  },
  backButton: {
    padding: 4,
  },
  profileHeader: {
    alignItems: "center",
    paddingVertical: 20,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  avatarContainer: {
    position: "relative",
    marginBottom: 10,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: "#54B6B1",
  },
  avatarEditButton: {
    position: "absolute",
    bottom: 5,
    right: 5,
    backgroundColor: "#54B6B1",
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
  },
  nameText: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#1E293B",
    marginTop: 8,
  },
  infoSection: {
    marginTop: 20,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 15,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  infoIcon: {
    marginRight: 15,
  },
  infoLabel: {
    fontSize: 16,
    color: "#64748B",
    width: 100,
  },
  infoValue: {
    flex: 1,
    fontSize: 16,
    color: "#1E293B",
    fontWeight: "500",
  },
  readOnlyInput: {
    color: "#64748B",
  },
  saveButton: {
    backgroundColor: "#54B6B1",
    margin: 20,
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  saveButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  deleteButton: {
    marginHorizontal: 20,
    marginBottom: 40,
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#FF6B6B",
  },
  deleteButtonText: {
    color: "#FF6B6B",
    fontSize: 16,
    fontWeight: "bold",
  },
});
