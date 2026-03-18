import React from "react";
import { Modal, StyleSheet, Text, Pressable, View } from "react-native";

export default function CustomDialog({
  visible,
  title,
  message,
  children,
  onCancel,
  onConfirm,
  cancelText = "Cancel",
  confirmText = "OK",
  variant = "dialog",
  showHandle = false,
  contentStyle,
  overlayStyle,
  actionContainerStyle,
}) {
  const isSheet = variant === "sheet";
  const showActions = !isSheet && (onCancel || onConfirm);

  return (
    <Modal
      animationType={isSheet ? "slide" : "fade"}
      transparent={true}
      visible={visible}
      onRequestClose={onCancel}
    >
      <View
        style={[
          styles.overlay,
          isSheet ? styles.overlaySheet : null,
          overlayStyle,
        ]}
      >
        {onCancel ? (
          <Pressable style={styles.backdrop} onPress={onCancel} />
        ) : (
          <View style={styles.backdrop} />
        )}

        <View
          style={[
            styles.modalBox,
            isSheet ? styles.sheetBox : null,
            contentStyle,
          ]}
        >
          {isSheet && showHandle ? <View style={styles.sheetHandle} /> : null}

          {children ? (
            children
          ) : (
            <>
              {title && <Text style={styles.modalTitle}>{title}</Text>}
              {message && <Text style={styles.modalText}>{message}</Text>}
            </>
          )}

          {showActions ? (
            <View style={[styles.buttonContainer, actionContainerStyle]}>
              {onCancel && (
                <Pressable
                  style={[styles.button, styles.buttonCancel]}
                  onPress={onCancel}
                >
                  <Text style={styles.textStyleCancel}>{cancelText}</Text>
                </Pressable>
              )}

              {onConfirm && (
                <Pressable
                  style={[styles.button, styles.buttonConfirm]}
                  onPress={onConfirm}
                >
                  <Text style={styles.textStyleConfirm}>{confirmText}</Text>
                </Pressable>
              )}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(15, 23, 42, 0.45)",
  },
  overlaySheet: {
    justifyContent: "flex-end",
    alignItems: "stretch",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  modalBox: {
    marginHorizontal: 20,
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    width: "84%",
  },
  sheetBox: {
    marginHorizontal: 0,
    width: "100%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    paddingTop: 12,
    paddingBottom: 24,
    maxHeight: "82%",
    alignItems: "stretch",
  },
  sheetHandle: {
    width: 48,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#E2E8F0",
    alignSelf: "center",
    marginBottom: 12,
  },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "center",
    width: "100%",
    marginTop: 20,
    gap: 6,
  },
  button: {
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 22,
    elevation: 2,
    minWidth: 110,
    alignItems: "center",
  },
  buttonCancel: {
    backgroundColor: "#E2E8F0",
  },
  buttonConfirm: {
    backgroundColor: "#54B6B1",
  },
  textStyleCancel: {
    color: "#1E293B",
    fontWeight: "600",
    textAlign: "center",
  },
  textStyleConfirm: {
    color: "white",
    fontWeight: "700",
    textAlign: "center",
  },
  modalTitle: {
    marginBottom: 8,
    textAlign: "center",
    fontSize: 22,
    fontWeight: "700",
    color: "#1E293B",
  },
  modalText: {
    marginBottom: 20,
    textAlign: "center",
    fontSize: 16,
    color: "#64748B",
    lineHeight: 24,
  },
});
