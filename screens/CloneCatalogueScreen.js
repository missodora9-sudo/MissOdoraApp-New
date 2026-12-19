import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useAppTranslation } from "../hooks/useAppTranslation"; // ⬅️ AJOUTÉ

const CloneCatalogueScreen = ({ navigation }) => {
  const { t } = useAppTranslation(); // ⬅️ AJOUTÉ

  return (
    <View style={styles.container}>
      <Text style={styles.text}>{t("cloneCatalogueTest")}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0c2461",
  },
  text: {
    fontSize: 18,
    color: "#FFD700",
    fontWeight: "600",
  },
});

export default CloneCatalogueScreen;
