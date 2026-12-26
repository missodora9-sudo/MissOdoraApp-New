// screens/admin/tabs/PromosTab.js
import React from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
} from "react-native";
import { styles } from "../styles";

export default function PromosTab({
  promos,
  promosLoading,
  refreshing,
  onRefresh,
  newPromoCode,
  onNewPromoCodeChange,
  newPromoReduction,
  onNewPromoReductionChange,
  onCreatePromo,
  onDisablePromo,
  onDeletePromo,
}) {
  return (
    <ScrollView
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#d4af37"
        />
      }
    >
      <Text style={styles.sectionTitle}>Créer un code promo</Text>
      <View style={styles.formCard}>
        <TextInput
          style={styles.input}
          placeholder="Code (ex: PROMO10)"
          placeholderTextColor="#999"
          value={newPromoCode}
          onChangeText={onNewPromoCodeChange}
          autoCapitalize="characters"
        />
        <TextInput
          style={styles.input}
          placeholder="Réduction en % (1 à 99)"
          placeholderTextColor="#999"
          value={newPromoReduction}
          onChangeText={onNewPromoReductionChange}
          keyboardType="numeric"
        />
        <TouchableOpacity style={styles.primaryButton} onPress={onCreatePromo}>
          <Text style={styles.primaryButtonText}>Créer le code</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Codes existants</Text>
      {promosLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#d4af37" />
          <Text style={styles.loadingText}>Chargement...</Text>
        </View>
      ) : promos.length === 0 ? (
        <Text style={styles.empty}>Aucun code promo.</Text>
      ) : (
        promos.map((p) => {
          const estUtilise =
            p.status === "used" || !!p.usedAt || !!p.usedByUid;

          const estReserve =
            p.status === "reserved" ||
            !!p.reservedByUid ||
            !!p.reservedCommandeId ||
            !!p.reservedAttemptId ||
            !!p.reservedPaymentIntentId;

          const estDesactive = p.isActive === false || p.status === "disabled";

          const statut = estUtilise
            ? "Utilisé"
            : estReserve
              ? "Réservé"
              : estDesactive
                ? "Désactivé"
                : "Actif";

          const peutDesactiver = !estUtilise && !estReserve && !estDesactive;

          return (
            <View key={p.id} style={styles.promoCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.promoCode}>{p.code}</Text>
                <Text style={styles.detail}>{p.reduction}% de réduction</Text>
                <Text style={styles.detail}>Statut : {statut}</Text>
              </View>

              <View style={{ flexDirection: "row", gap: 8 }}>
                {peutDesactiver && (
                  <TouchableOpacity
                    style={[styles.actionButton, styles.blockButton]}
                    onPress={() => onDisablePromo(p)}
                  >
                    <Text style={styles.actionText}>Désactiver</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  disabled={estReserve}
                  style={[
                    styles.actionButton,
                    { backgroundColor: "#333" },
                    estReserve && { opacity: 0.4 },
                  ]}
                  onPress={() => onDeletePromo(p)}
                >
                  <Text style={styles.actionText}>Supprimer</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}