import React from "react";
import { TouchableOpacity, View, Text, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { palette, gradient, radius, spacing, shadow } from "./theme";

export default function BrandButton({
  title,
  onPress,
  variant = "gold",
  disabled = false,
  left,
  right,
  style,
  textStyle,
  size = "md",
  noShadow = false,
}) {
  const isSmall = size === "sm";
  const isLarge = size === "lg";

  const gradientStyle = [
    styles.gradient,
    isSmall && styles.gradientSm,
    isLarge && styles.gradientLg,
  ];

  const textBase = [
    styles.text,
    isSmall && styles.textSm,
    isLarge && styles.textLg,
    variant === "blue" && styles.textGold,
    disabled && styles.textDisabled,
    textStyle,
  ];

  const content = (
    <View style={styles.content}>
      {left ? <View style={styles.iconLeft}>{left}</View> : null}

      {title ? (
        <Text style={textBase} numberOfLines={1} ellipsizeMode="tail">
          {title}
        </Text>
      ) : null}

      {right ? <View style={styles.iconRight}>{right}</View> : null}
    </View>
  );

  if (variant === "gold") {
    return (
      <TouchableOpacity
        style={[
          styles.wrapper,
          !noShadow && shadow.strong,
          disabled && styles.disabledWrapper,
          style,
        ]}
        onPress={onPress}
        disabled={disabled}
        activeOpacity={0.9}
      >
        <LinearGradient
          colors={disabled ? ["#d6d6d6", "#bdbdbd"] : gradient.primaryGold}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={gradientStyle}
        >
          {content}
        </LinearGradient>
      </TouchableOpacity>
    );
  }

  if (variant === "blue") {
    return (
      <TouchableOpacity
        style={[
          styles.wrapper,
          !noShadow && shadow.strong,
          disabled && styles.disabledWrapper,
          style,
        ]}
        onPress={onPress}
        disabled={disabled}
        activeOpacity={0.9}
      >
        <LinearGradient
          colors={disabled ? ["#d6d6d6", "#bdbdbd"] : gradient.primaryBlue}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={gradientStyle}
        >
          {content}
        </LinearGradient>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      style={[
        styles.wrapper,
        !noShadow && shadow.strong,
        styles.defaultButton,
        disabled && styles.disabledWrapper,
        style,
      ]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.9}
    >
      <View
        style={[
          styles.gradient,
          isSmall && styles.gradientSm,
          isLarge && styles.gradientLg,
        ]}
      >
        {content}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: radius.xl,
    overflow: "hidden",
    alignSelf: "center",
    maxWidth: "100%",
  },

  gradient: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    borderRadius: radius.xl,
    minHeight: 44,
    maxWidth: "100%",
  },

  gradientSm: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    minHeight: 36,
  },

  gradientLg: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    minHeight: 50,
  },

  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    maxWidth: "100%",
    flexShrink: 1,
  },

  text: {
    color: palette.white,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.3,
    textAlign: "center",
    flexShrink: 1,
  },

  textSm: {
    fontSize: 12.5,
  },

  textLg: {
    fontSize: 16,
  },

  textGold: {
    color: palette.gold,
  },

  textDisabled: {
    color: "#666",
  },

  iconLeft: {
    marginRight: 6,
    alignItems: "center",
    justifyContent: "center",
  },

  iconRight: {
    marginLeft: 6,
    alignItems: "center",
    justifyContent: "center",
  },

  defaultButton: {
    backgroundColor: "rgba(255,255,255,0.95)",
    borderWidth: 1,
    borderColor: "rgba(201,168,106,0.3)",
  },

  disabledWrapper: {
    opacity: 0.75,
  },
});
