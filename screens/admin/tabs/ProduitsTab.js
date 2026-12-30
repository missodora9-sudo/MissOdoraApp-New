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
  produitsDejaCharges,
  searchProduitsAdmin,
  onSearchChange,
  produitEnCours,
  onChangeDisponibilite,
  refreshing,
  onRefresh,
  onRetry,
}) {
  const filtered = produitsAdmin.filter((produit) => {
    const q = searchProduitsAdmin.trim().toLowerCase();
    if (!q) return true;
    return (
      String(produit.nom || "").toLowerCase().includes(q) ||
      String(produit.productId || "").toLowerCase().includes(q)
    );
  });

  const messageErreur =
    typeof produitsAdminErreur === "string" ? produitsAdminErreur.trim() : "";
  const listeVideSansErreur =
    !produitsAdminLoading && !messageErreur && filtered.length === 0;

  const renderItem = ({ item }) => {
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
  };

  const renduListe = () => {
    if (!produitsDejaCharges) {
      if (messageErreur && !produitsAdminLoading) {
        return (
          <View style={styles.center}>
            <Text style={styles.error}>{messageErreur}</Text>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                { marginTop: 16, paddingHorizontal: 24 },
              ]}
              disabled={produitsAdminLoading}
              onPress={onRetry}
            >
              <Text style={styles.primaryButtonText}>Réessayer</Text>
            </TouchableOpacity>
          </View>
        );
      }
      if (refreshing) {
        return null;
      }
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#d4af37" />
          <Text style={styles.loadingText}>Chargement...</Text>
        </View>
      );
    }

    return (
      <>
        {produitsAdminLoading && !refreshing ? (
          <View style={{ alignItems: "center", paddingVertical: 8 }}>
            <ActivityIndicator size="small" color="#d4af37" />
            <Text style={styles.loadingText}>Mise à jour...</Text>
          </View>
        ) : null}
        {messageErreur && !produitsAdminLoading ? (
          <View style={{ alignItems: "center", marginBottom: 8 }}>
            <Text style={styles.error}>{messageErreur}</Text>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                { marginTop: 12, paddingHorizontal: 24 },
              ]}
              disabled={produitsAdminLoading}
              onPress={onRetry}
            >
              <Text style={styles.primaryButtonText}>Réessayer</Text>
            </TouchableOpacity>
          </View>
        ) : null}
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
            listeVideSansErreur ? (
              <Text style={styles.empty}>
                {searchProduitsAdmin.trim()
                  ? "Aucun résultat pour cette recherche."
                  : "Aucun produit à afficher."}
              </Text>
            ) : null
          }
          renderItem={renderItem}
        />
      </>
    );
  };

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
        {searchProduitsAdmin.length > 0 && (
          <TouchableOpacity onPress={() => onSearchChange("")}>
            <Text style={styles.clearSearch}>✕</Text>
          </TouchableOpacity>
        )}
      </View>
      {renduListe()}
    </View>
  );
}
