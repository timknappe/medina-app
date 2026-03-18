import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Platform,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons as Icon } from "@expo/vector-icons";
import { useSQLiteContext } from "expo-sqlite";
import { useFocusEffect } from "@react-navigation/native";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import CustomDialog from "../Components/modalDialogStyled";
export function Appointments({ navigation }) {
  const db = useSQLiteContext();
  const [appointments, setAppointments] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState(new Date());
  const [time, setTime] = useState(new Date());
  const [category, setCategory] = useState("checkup");
  const [reason, setReason] = useState("");
  const [doctorType, setDoctorType] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const categories = [
    { id: "checkup", label: "Check-up" },
    { id: "specialist", label: "Specialist" },
    { id: "therapy", label: "Therapy" },
    { id: "other", label: "Other" },
  ];

  const fetchAppointments = useCallback(async () => {
    try {
      const result = await db.getAllAsync(
        "SELECT * FROM appointments ORDER BY date ASC, time ASC",
      );
      const mapped = result.map((row) => ({
        id: row.id,
        name: row.title,
        doctorType: row.doctorType ?? "",
        reason: row.reason ?? "",
        category: row.appointmentType ?? "checkup",
        date: row.date ? new Date(row.date) : new Date(),
        time: row.time ? new Date(row.time) : new Date(),
      }));
      setAppointments(mapped);
    } catch (error) {
      console.error("Error fetching appointments:", error);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      fetchAppointments();
    }, [fetchAppointments]),
  );

  const handleAddAppointment = async () => {
    try {
      await db.runAsync(
        "INSERT INTO appointments (title, date, time, reason, appointmentType, doctorType) VALUES (?, ?, ?, ?, ?, ?)",
        [
          name,
          date.toISOString(),
          time.toISOString(),
          reason,
          category,
          doctorType,
        ],
      );
      await fetchAppointments();
      setShowForm(false);
      resetForm();
    } catch (error) {
      console.error("Error adding appointment:", error);
    }
  };

  const deleteAppointment = async (id) => {
    try {
      await db.runAsync("DELETE FROM appointments WHERE id = ?", [id]);
      await fetchAppointments();
    } catch (error) {
      console.error("Error deleting appointment:", error);
    }
  };

  const confirmDelete = (appointment) => {
    setDeleteTarget(appointment);
  };

  const closeDeleteDialog = () => {
    setDeleteTarget(null);
  };

  const renderRightActions = (appointment) => (
    <View style={styles.swipeActionContainer}>
      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => confirmDelete(appointment)}
        activeOpacity={0.85}
      >
        <Icon name="trash-outline" size={20} color="#ffffff" />
      </TouchableOpacity>
    </View>
  );

  const resetForm = () => {
    setName("");
    setDoctorType("");
    setReason("");
    setDate(new Date());
    setTime(new Date());
    setCategory("checkup");
  };

  const onDateChange = (event, selectedDate) => {
    setShowDatePicker(false);
    if (selectedDate) {
      setDate(selectedDate);
    }
  };

  const onTimeChange = (event, selectedTime) => {
    setShowTimePicker(false);
    if (selectedTime) {
      setTime(selectedTime);
    }
  };

  const renderForm = () => (
    <View style={styles.form}>
      <TextInput
        style={styles.input}
        placeholder="Appointment Name"
        value={name}
        onChangeText={setName}
      />
      <TextInput
        style={styles.input}
        placeholder="Doctor Type"
        value={doctorType}
        onChangeText={setDoctorType}
      />
      <TextInput
        style={styles.input}
        placeholder="Reason for appointment"
        value={reason}
        onChangeText={setReason}
      />

      <TouchableOpacity
        style={styles.dateButton}
        onPress={() => setShowDatePicker(true)}
      >
        <Text style={styles.dateButtonText}>
          Date: {date.toLocaleDateString()}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.dateButton}
        onPress={() => setShowTimePicker(true)}
      >
        <Text style={styles.dateButtonText}>
          Time:{" "}
          {time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </Text>
      </TouchableOpacity>

      {showDatePicker && (
        <DateTimePicker value={date} mode="date" onChange={onDateChange} />
      )}

      {showTimePicker && (
        <DateTimePicker value={time} mode="time" onChange={onTimeChange} />
      )}

      <View style={styles.categoryContainer}>
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat.id}
            style={[
              styles.categoryButton,
              category === cat.id && styles.selectedCategory,
            ]}
            onPress={() => setCategory(cat.id)}
          >
            <Text
              style={[
                styles.categoryText,
                category === cat.id && styles.selectedCategoryText,
              ]}
            >
              {cat.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={styles.submitButton}
        onPress={handleAddAppointment}
      >
        <Text style={styles.submitButtonText}>Add Appointment</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <GestureHandlerRootView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="chevron-back" size={24} color="#1E293B" />
        </TouchableOpacity>
        <Text style={styles.title}>Appointments</Text>
        {showForm && (
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => setShowForm(false)}
          >
            <Icon name="close" size={24} color="#54B6B1" />
          </TouchableOpacity>
        )}
        {!showForm && <View style={styles.headerSpacer} />}
      </View>

      {showForm ? (
        renderForm()
      ) : (
        <ScrollView style={styles.appointmentsList}>
          {appointments.map((appointment) => (
            <ReanimatedSwipeable
              key={appointment.id}
              renderRightActions={() => renderRightActions(appointment)}
              rightThreshold={30}
              overshootRight={false}
            >
              <View style={styles.appointmentCard}>
                <View style={styles.appointmentHeader}>
                  <Text style={styles.appointmentName}>{appointment.name}</Text>
                  <Text style={styles.appointmentCategory}>
                    {
                      categories.find((cat) => cat.id === appointment.category)
                        ?.label
                    }
                  </Text>
                </View>
                <View style={styles.appointmentDetails}>
                  <Text style={styles.appointmentInfo}>
                    <Icon name="person" size={16} color="#666" />{" "}
                    {appointment.doctorType}
                  </Text>
                  <Text style={styles.appointmentInfo}>
                    <Icon name="calendar" size={16} color="#666" />{" "}
                    {appointment.date.toLocaleDateString()}
                  </Text>
                  <Text style={styles.appointmentInfo}>
                    <Icon name="time" size={16} color="#666" />{" "}
                    {appointment.time.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                  <Text style={styles.appointmentInfo}>
                    <Icon name="information-circle" size={16} color="#666" />{" "}
                    {appointment.reason}
                  </Text>
                </View>
              </View>
            </ReanimatedSwipeable>
          ))}
        </ScrollView>
      )}
      {!showForm && (
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowForm(true)}
        >
          <Icon name="add" size={30} color="#fff" />
        </TouchableOpacity>
      )}

      <CustomDialog
        visible={!!deleteTarget}
        title="Delete appointment"
        message="This will permanently remove this appointment."
        onCancel={closeDeleteDialog}
        onConfirm={() => {
          if (deleteTarget) {
            deleteAppointment(deleteTarget.id);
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
    backgroundColor: "#fff",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#fff",
  },
  backButton: {
    padding: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1E293B",
    flex: 1,
    textAlign: "center",
  },
  headerButton: {
    padding: 8,
  },
  headerSpacer: {
    width: 32,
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
  form: {
    padding: 20,
    backgroundColor: "#fff",
  },
  input: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    fontSize: 16,
  },
  dateButton: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  dateButtonText: {
    fontSize: 16,
    color: "#1E293B",
  },
  categoryContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  categoryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F1F5F9",
  },
  selectedCategory: {
    backgroundColor: "#54B6B1",
  },
  categoryText: {
    color: "#64748B",
  },
  selectedCategoryText: {
    color: "#fff",
  },
  reminderContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  reminderText: {
    fontSize: 16,
    color: "#1E293B",
  },
  submitButton: {
    backgroundColor: "#54B6B1",
    padding: 16,
    borderRadius: 8,
    alignItems: "center",
  },
  submitButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  appointmentsList: {
    padding: 20,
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
  appointmentCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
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
  appointmentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  appointmentName: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1E293B",
  },
  appointmentCategory: {
    fontSize: 14,
    color: "#54B6B1",
  },
  appointmentDetails: {
    gap: 4,
  },
  appointmentInfo: {
    fontSize: 14,
    color: "#64748B",
  },
  reminderBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#54B6B1",
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 8,
    gap: 4,
  },
  reminderBadgeText: {
    color: "#fff",
    fontSize: 12,
  },
});
