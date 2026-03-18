import React from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export function DefaultAvatar({
  size = 48,
  backgroundColor = "#E11D48",
  iconName = "person-sharp",
  iconColor = "#fff",
  iconSize,
  borderColor,
  borderWidth = 0,
  style,
}) {
  const resolvedIconSize = iconSize ?? Math.round(size * 0.5);

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
          justifyContent: "center",
          alignItems: "center",
          borderColor,
          borderWidth,
        },
        style,
      ]}
      accessibilityRole="image"
      accessibilityLabel="Default avatar"
    >
      <Ionicons name={iconName} size={resolvedIconSize} color={iconColor} />
    </View>
  );
}

export default DefaultAvatar;
