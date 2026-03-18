import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { useFocusEffect } from "@react-navigation/native";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Ionicons as Icon } from "@expo/vector-icons";
import CustomDialog from "../Components/modalDialogStyled";

export default function ChatHistory({ navigation }) {
  const db = useSQLiteContext();
  const [chats, setChats] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchChats = useCallback(async () => {
    try {
      const rows = await db.getAllAsync(
        "SELECT * FROM chat_history ORDER BY timestamp DESC",
      );
      setChats(rows);
    } catch (error) {
      console.log("Error loading chat history:", error);
      setChats([]);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      fetchChats();
    }, [fetchChats]),
  );

  const openChat = (id) => {
    navigation.navigate("Main", {
      screen: "Medina",
      params: { chatId: id },
    });
  };

  const deleteChat = async (id) => {
    if (!id) return;
    try {
      await db.withTransactionAsync(async () => {
        await db.runAsync("DELETE FROM messages WHERE parentId = ?", [id]);
        await db.runAsync("DELETE FROM chat_history WHERE id = ?", [id]);
      });
      fetchChats();
    } catch (error) {
      console.log("Error deleting chat:", error);
    }
  };

  const confirmDelete = (id) => {
    setDeleteTarget(id);
  };

  const closeDeleteDialog = () => {
    setDeleteTarget(null);
  };

  const renderRightActions = (id) => (
    <View style={styles.swipeActionContainer}>
      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => confirmDelete(id)}
        activeOpacity={0.85}
      >
        <Icon name="trash-outline" size={20} color="#ffffff" />
      </TouchableOpacity>
    </View>
  );

  return (
    <GestureHandlerRootView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Chat History</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="chevron-forward" size={24} color="#1E293B" />
        </TouchableOpacity>
      </View>
      {chats.length === 0 ? (
        <Text style={styles.emptyText}>No chats yet.</Text>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {chats.map((chat) => (
            <ReanimatedSwipeable
              key={String(chat.id)}
              renderRightActions={() => renderRightActions(chat.id)}
              rightThreshold={30}
              overshootRight={false}
            >
              <TouchableOpacity
                style={styles.card}
                onPress={() => openChat(chat.id)}
                activeOpacity={0.85}
              >
                <Text style={styles.cardTitle}>{chat.title || "New Chat"}</Text>
                <Text style={styles.cardSubtitle}>
                  {chat.type === "therapy" ? "Therapy" : "Medical"}
                </Text>
              </TouchableOpacity>
            </ReanimatedSwipeable>
          ))}
        </ScrollView>
      )}
      <CustomDialog
        visible={!!deleteTarget}
        title="Delete Chat"
        message="This will permanently remove this chat and all its messages."
        onCancel={closeDeleteDialog}
        onConfirm={() => {
          if (deleteTarget) {
            deleteChat(deleteTarget);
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
    backgroundColor: "#F8FAFC",
    paddingTop: 50,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  backButton: {
    marginLeft: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1E293B",
  },
  emptyText: {
    color: "#94A3B8",
    fontSize: 14,
  },
  list: {
    paddingBottom: 20,
  },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1E293B",
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 12,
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
});
