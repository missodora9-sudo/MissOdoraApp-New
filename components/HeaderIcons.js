// components/HeaderIcons.js
import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { usePanier } from "../context/PanierContext";
import { useCommandes } from "../context/CommandesContext";

export default function HeaderIcons({ navigation, showProfileIcon = false }) {
  const { getCommandesEnAttente } = useCommandes();
  const { panier } = usePanier();

  const commandesEnAttente = getCommandesEnAttente();
  const totalArticlesPanier = panier.reduce(
    (total, item) => total + (item.quantite || 1),
    0,
  );

  return (
    <View style={styles.headerIconsContainer}>
      <TouchableOpacity
        style={styles.iconWrapper}
        onPress={() => navigation.navigate("VenteFlash")}
      >
        <Ionicons name="flash" size={20} color="#FFD700" />
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.iconWrapper}
        onPress={() => navigation.navigate("MesCommandes")}
      >
        <Ionicons name="document-text" size={20} color="#FFD700" />
        {commandesEnAttente.length > 0 && (
          <View style={[styles.badge, styles.badgeCommandes]}>
            <Text style={styles.badgeText}>{commandesEnAttente.length}</Text>
          </View>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.iconWrapper}
        onPress={() => navigation.navigate("Panier")}
      >
        <Ionicons name="cart" size={20} color="#FFD700" />
        {totalArticlesPanier > 0 && (
          <View style={[styles.badge, styles.badgePanier]}>
            <Text style={styles.badgeText}>
              {totalArticlesPanier > 99 ? "99+" : totalArticlesPanier}
            </Text>
          </View>
        )}
      </TouchableOpacity>

      {showProfileIcon && (
        <TouchableOpacity
          style={styles.iconWrapper}
          onPress={() => navigation.navigate("Profil")}
        >
          <Ionicons name="settings" size={20} color="#FFD700" />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  headerIconsContainer: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  iconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,215,0,0.1)",
    marginLeft: 6,
  },
  badge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
  },
  badgeCommandes: { backgroundColor: "#FFD700" },
  badgePanier: { backgroundColor: "#ff3b30" },
  badgeText: {
    fontSize: 9,
    fontWeight: "bold",
    color: "#000",
  },
});
