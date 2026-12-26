// screens/admin/tabs/ProduitsTab.js
import React from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { styles } from "../styles";

export default function ProduitsTab({
  produitsAdmin,
  produitsAdminLoading,
  produitsAdminErreur,
  searchProduitsAdmin,
  onSearchChange,
  produitEnCours,
  onChangeDisponibilite,
  refreshing,
  onRefresh,
}) {
  const filtered = produitsAdmin.filter((produit) => {
    const q = searchProduitsAdmin.trim().toLowerCase();
    if (!q) return true;
    return (
      String(produit.nom || "").toLowerCase().includes(q) ||
      String(produit.productId || "").toLowerCase().includes(q)
    );
  });

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher un produit (nom ou ID)..."
          placeholderTextColor="#999"
          value={searchProduitsAdmin}
          onChangeText={onSearchChange}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>
      {!!produitsAdminErreur && (
        <Text style={styles.error}>{produitsAdminErreur}</Text>
      )}
      {produitsAdminLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#d4af37" />
          <Text style={styles.loadingText}>Chargement...</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.productId)}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#d4af37"
            />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>Aucun produit à afficher.</Text>
          }
          renderItem={({ item }) => {
            const enCours = produitEnCours === item.productId;
            return (
              <View style={styles.formCard}>
                <Text style={styles.detail}>
                  {item.nom || "Produit"} · {item.productId}
                </Text>
                <Text
                  style={{
                    color: item.disponible ? "#d4af37" : "#ffffff",
                    marginVertical: 6,
                    fontWeight: "700",
                  }}
                >
                  {item.disponible ? "Disponible" : "Indisponible"}
                </Text>
                <TouchableOpacity
                  style={[
                    styles.primaryButton,
                    !item.disponible && { backgroundColor: "#8b2525" },
                  ]}
                  disabled={!!produitEnCours}
                  onPress={() =>
                    onChangeDisponibilite(
                      item.productId,
                      item.disponible !== true,
                    )
                  }
                >
                  <Text style={styles.primaryButtonText}>
                    {enCours
                      ? "Enregistrement..."
                      : item.disponible
                        ? "Rendre indisponible"
                        : "Remettre disponible"}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}