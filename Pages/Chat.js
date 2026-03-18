import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Image,
  Pressable,
} from "react-native";
import { Ionicons as Icon, AntDesign } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSQLiteContext } from "expo-sqlite";
import { useFocusEffect } from "@react-navigation/native";
import {
  MAJOR_MODEL,
  MINOR_MODEL,
  MEDICAL_PROMPT,
  SUMMARIZATION_TITLE_PROMPT,
  THERAPY_PROMPT,
  OPENROUTER_API_KEY,
} from "../Components/constants";
import {
  DEEP_ANALYSIS_PROMPT,
  ALL_TOOLS,
  executeDatabaseQuery,
  executeSemanticSearch,
} from "../Utils/tools";
import { semanticSearch } from "../Utils/embeddings";

export function Chat({ navigation, route }) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [chatID, setChatID] = useState(null);
  const [mode, setMode] = useState("medical");
  const [loading, setLoading] = useState(false);
  const [analysisMode, setAnalysisMode] = useState("standard");
  const [showConfig, setShowConfig] = useState(false);
  const scrollRef = useRef(null);

  const db = useSQLiteContext();

  const systemPrompt = mode === "therapy" ? THERAPY_PROMPT : MEDICAL_PROMPT;

  const generateChatTitle = async (msg, id) => {
    try {
      const response = await fetch(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: MINOR_MODEL,
            messages: [
              {
                role: "user",
                content: SUMMARIZATION_TITLE_PROMPT + "\n" + msg,
              },
            ],
          }),
        },
      );

      const data = await response.json();
      const title = data?.choices?.[0]?.message?.content?.trim() || "New Chat";

      await db.runAsync("UPDATE chat_history SET title = ? WHERE id = ?", [
        title,
        id,
      ]);
    } catch (error) {
      console.warn("Failed to generate chat title:", error);
    }
  };

  const loadChat = useCallback(
    async (id) => {
      if (!id) return;
      try {
        const chatRow = await db.getFirstAsync(
          "SELECT * FROM chat_history WHERE id = ?",
          [id],
        );
        if (chatRow?.type) {
          setMode(chatRow.type);
        }
        const rows = await db.getAllAsync(
          "SELECT * FROM messages WHERE parentId = ? ORDER BY timestamp ASC",
          [id],
        );
        setMessages(rows);
      } catch (error) {
        console.log("Error loading chat:", error);
      }
    },
    [db],
  );

  const buildModelMessagesFrom = useCallback(
    (source, semanticContext = null) => {
      const base = source.map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));
      let finalPrompt = systemPrompt?.trim() || "";
      if (analysisMode === "deep" && finalPrompt) {
        finalPrompt += "\n\n" + DEEP_ANALYSIS_PROMPT;
      }
      if (semanticContext) {
        finalPrompt +=
          "\n\nRelevant health records (from semantic search of user's message):\n" +
          semanticContext;
      }
      if (!finalPrompt) return base;
      return [{ role: "system", content: finalPrompt }, ...base];
    },
    [systemPrompt, analysisMode],
  );

  const generateResponseOnHistory = async (
    parentId,
    assistantTempId,
    modelMessages,
  ) => {
    setLoading(true);

    try {
      let currentMessages = [...modelMessages];
      let fullResponse = "";

      // We use a small loop to handle tool calls and prevent infinite recursion
      for (let i = 0; i < 3; i++) {
        const requestBody = {
          model: MAJOR_MODEL,
          messages: currentMessages,
        };

        if (analysisMode === "deep") {
          requestBody.tools = ALL_TOOLS;
          requestBody.reasoning = {
            effort: "high",
          };
        }

        const response = await fetch(
          "https://openrouter.ai/api/v1/chat/completions",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${OPENROUTER_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(requestBody),
          },
        );

        if (!response.ok) {
          throw new Error(`HTTP Error: ${response.status}`);
        }

        const data = await response.json();
        const responseMessage = data?.choices?.[0]?.message;

        if (!responseMessage) throw new Error("No response message returned");

        if (
          responseMessage.tool_calls &&
          responseMessage.tool_calls.length > 0
        ) {
          currentMessages.push(responseMessage);

          for (const toolCall of responseMessage.tool_calls) {
            let args = {};
            try {
              args = JSON.parse(toolCall.function.arguments);
            } catch (err) {
              console.warn("Failed to parse tool arguments", err);
            }

            let result;
            if (toolCall.function.name === "query_database") {
              result = await executeDatabaseQuery(db, args);
            } else if (toolCall.function.name === "semantic_search_ai") {
              result = await executeSemanticSearch(db, args);
            } else {
              result = { error: `Unknown tool: ${toolCall.function.name}` };
            }

            currentMessages.push({
              role: "tool",
              content: JSON.stringify(result),
              tool_call_id: toolCall.id,
              name: toolCall.function.name,
            });
          }
        } else {
          fullResponse = responseMessage.content || "";
          break;
        }
      }

      if (fullResponse.trim()) {
        const insertResult = await db.runAsync(
          "INSERT INTO messages (parentId, role, content) VALUES (?, ?, ?)",
          [parentId, "assistant", fullResponse],
        );

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantTempId
              ? {
                  ...msg,
                  id: insertResult.lastInsertRowId,
                  content: fullResponse,
                }
              : msg,
          ),
        );
      }
    } catch (error) {
      console.error("Fetch request failed:", error);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantTempId
            ? {
                ...msg,
                content: "Sorry, I ran into an issue generating a response.",
              }
            : msg,
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  const initializeNewChat = async (message) => {
    const result = await db.runAsync(
      "INSERT INTO chat_history (title, type) VALUES (?, ?)",
      ["New Chat", mode],
    );
    const newId = result.lastInsertRowId;
    setChatID(newId);
    await generateChatTitle(message, newId);
    return newId;
  };

  const handleSendMessage = async () => {
    const message = input.trim();
    if (!message || loading) return;

    setInput("");

    let activeChatId = chatID;
    if (!activeChatId) {
      activeChatId = await initializeNewChat(message);
    }

    const userInsert = await db.runAsync(
      "INSERT INTO messages (parentId, role, content) VALUES (?, ?, ?)",
      [activeChatId, "user", message],
    );

    const userMessage = {
      id: userInsert.lastInsertRowId,
      parentId: activeChatId,
      role: "user",
      content: message,
    };

    setMessages((prev) => [...prev, userMessage]);

    const assistantTempId = `stream-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: assistantTempId,
        parentId: activeChatId,
        role: "assistant",
        content: "...",
      },
    ]);

    let semanticContext = null;
    if (analysisMode === "standard") {
      try {
        const searchResults = await semanticSearch(db, message);
        if (searchResults) {
          semanticContext = JSON.stringify(searchResults, null, 2);
        }
      } catch (err) {
        console.warn("Pre-query semantic search failed:", err);
      }
    }

    const modelMessages = buildModelMessagesFrom(
      [...messages, userMessage],
      semanticContext,
    );

    generateResponseOnHistory(
      activeChatId,
      assistantTempId,
      modelMessages,
    ).catch(console.error);
  };

  useFocusEffect(
    useCallback(() => {
      const targetId = route?.params?.chatId ?? null;
      if (targetId && targetId !== chatID) {
        setChatID(targetId);
        setMessages([]);
      }
    }, [route?.params?.chatId, chatID]),
  );

  const handleNewChat = () => {
    setChatID(null);
    setMessages([]);
    setInput("");
    navigation.setParams({ chatId: null });
  };

  useEffect(() => {
    if (chatID) {
      loadChat(chatID);
    }
  }, [chatID, loadChat]);

  useEffect(() => {
    if (!chatID) return;
    db.runAsync("UPDATE chat_history SET type = ? WHERE id = ?", [
      mode,
      chatID,
    ]).catch((err) => console.warn(err));
  }, [chatID, mode, db]);

  const isSendDisabled = loading || !input.trim();

  return (
    <LinearGradient
      colors={["#043668", "#1f3c63"]}
      style={styles.gradientBackground}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <Pressable
              onPress={() => navigation.navigate("ChatHistory")}
              style={styles.historyButton}
            >
              <AntDesign name="bars" size={24} color="#1E293B" />
            </Pressable>
            <Image
              // source={require("../assets/Medina-avatar.png")}
              style={styles.headerAvatar}
            />
            <View style={styles.headerText}>
              <View>
                <Text style={styles.title}>Medina</Text>
                <Text style={styles.subtitle}>
                  {mode === "medical"
                    ? "Your Medical Assistant"
                    : "Your Therapy Companion"}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={handleNewChat}
              style={styles.newChatButton}
            >
              <Icon name="create-outline" size={24} color="#54B6B1" />
            </TouchableOpacity>
          </View>
          <View style={styles.modeToggle}>
            <TouchableOpacity
              style={[
                styles.modeButton,
                mode === "medical" && styles.modeButtonActive,
              ]}
              onPress={() => setMode("medical")}
            >
              <Icon
                name="medical"
                size={16}
                color={mode === "medical" ? "white" : "#54B6B1"}
              />
              <Text
                style={[
                  styles.modeButtonText,
                  mode === "medical" && styles.modeButtonTextActive,
                ]}
              >
                Medical
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.modeButton,
                mode === "therapy" && styles.modeButtonActive,
              ]}
              onPress={() => setMode("therapy")}
            >
              <Icon
                name="heart"
                size={16}
                color={mode === "therapy" ? "white" : "#54B6B1"}
              />
              <Text
                style={[
                  styles.modeButtonText,
                  mode === "therapy" && styles.modeButtonTextActive,
                ]}
              >
                Therapy
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.chatSection}>
          <ScrollView
            ref={scrollRef}
            style={styles.chatContainer}
            contentContainerStyle={styles.chatContent}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() =>
              scrollRef.current?.scrollToEnd({ animated: true })
            }
          >
            {messages.map((msg) => (
              <View
                key={String(msg.id)}
                style={[
                  styles.messageBubble,
                  msg.role === "user"
                    ? styles.userBubble
                    : styles.assistantBubble,
                ]}
              >
                <Text
                  style={[
                    styles.messageText,
                    msg.role === "user"
                      ? styles.userText
                      : styles.assistantText,
                  ]}
                >
                  {msg.content}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>

        {showConfig && (
          <View style={styles.configPanel}>
            <Text style={styles.configTitle}>Analysis Mode</Text>
            {["none", "standard", "deep"].map((modeOption) => (
              <TouchableOpacity
                key={modeOption}
                style={styles.configOption}
                onPress={() => {
                  setAnalysisMode(modeOption);
                  setShowConfig(false);
                }}
              >
                <Icon
                  name={
                    analysisMode === modeOption
                      ? "radio-button-on"
                      : "radio-button-off"
                  }
                  size={20}
                  color="#54B6B1"
                />
                <Text style={styles.configOptionText}>
                  {modeOption === "none"
                    ? "No Context"
                    : modeOption === "standard"
                      ? "Standard"
                      : "Deep Analysis"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        <View style={styles.inputContainer}>
          <TouchableOpacity
            style={styles.plusButton}
            onPress={() => setShowConfig(!showConfig)}
          >
            <Icon
              name={showConfig ? "close" : "add"}
              size={24}
              color="#54B6B1"
            />
          </TouchableOpacity>
          <TextInput
            style={styles.input}
            placeholder="Ask Medina anything..."
            placeholderTextColor="#64748B"
            value={input}
            onChangeText={setInput}
            multiline
          />
          <TouchableOpacity
            style={[
              styles.sendButton,
              isSendDisabled && styles.sendButtonDisabled,
            ]}
            onPress={handleSendMessage}
            disabled={isSendDisabled}
          >
            <Icon name="send" size={20} color="white" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  modeToggle: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 4,
    marginBottom: 8,
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 4,
  },
  modeButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 16,
    marginHorizontal: 4,
  },
  modeButtonActive: {
    backgroundColor: "#54B6B1",
  },
  modeButtonText: {
    marginLeft: 4,
    fontSize: 14,
    color: "#54B6B1",
    fontWeight: "600",
  },
  modeButtonTextActive: {
    color: "white",
  },
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    backgroundColor: "white",
    paddingTop: 48,
    paddingHorizontal: 16,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  historyButton: {
    marginRight: 12,
  },
  headerAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 8,
  },
  headerText: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1E293B",
  },
  subtitle: {
    fontSize: 12,
    color: "#64748B",
  },
  newChatButton: {
    padding: 8,
  },
  chatContainer: {
    flex: 1,
    padding: 16,
  },
  chatContent: {
    paddingBottom: 16,
  },
  inputContainer: {
    flexDirection: "row",
    padding: 16,
    backgroundColor: "white",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    alignItems: "flex-end",
  },
  plusButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  input: {
    flex: 1,
    backgroundColor: "#F1F5F9",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    paddingRight: 48,
    maxHeight: 100,
    fontSize: 16,
    color: "#1E293B",
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#54B6B1",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 12,
  },
  sendButtonDisabled: {
    opacity: 0.6,
  },
  gradientBackground: {
    flex: 1,
  },
  chatSection: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  messageBubble: {
    maxWidth: "80%",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    marginBottom: 10,
  },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: "#54B6B1",
  },
  assistantBubble: {
    alignSelf: "flex-start",
    backgroundColor: "#E2E8F0",
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
  },
  userText: {
    color: "#ffffff",
  },
  assistantText: {
    color: "#1E293B",
  },
  configPanel: {
    backgroundColor: "white",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  configTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
    marginBottom: 8,
    textTransform: "uppercase",
  },
  configOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
  },
  configOptionText: {
    marginLeft: 8,
    fontSize: 15,
    color: "#1E293B",
  },
});

export default Chat;
