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
  promosDejaChargees,
  erreurListePromos,
  refreshing,
  onRefresh,
  onRetry,
  newPromoCode,
  onNewPromoCodeChange,
  newPromoReduction,
  onNewPromoReductionChange,
  onCreatePromo,
  promoCreationEnCours,
  onDisablePromo,
  onDeletePromo,
  promoMutationCode,
  promoMutationType,
}) {
  const mutationEnCours = !!promoMutationCode;
  const listeVideSansErreur =
    !promosLoading && !erreurListePromos && promos.length === 0;

  const renduListe = () => {
    if (!promosDejaChargees) {
      if (erreurListePromos && !promosLoading) {
        return (
          <View style={styles.center}>
            <Text style={styles.error}>{erreurListePromos}</Text>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                { marginTop: 16, paddingHorizontal: 24 },
              ]}
              disabled={promosLoading}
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
        {promosLoading && !refreshing ? (
          <View style={{ alignItems: "center", paddingVertical: 8 }}>
            <ActivityIndicator size="small" color="#d4af37" />
            <Text style={styles.loadingText}>Mise à jour...</Text>
          </View>
        ) : null}
        {erreurListePromos && !promosLoading ? (
          <View style={{ alignItems: "center", marginBottom: 8 }}>
            <Text style={styles.error}>{erreurListePromos}</Text>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                { marginTop: 12, paddingHorizontal: 24 },
              ]}
              disabled={promosLoading}
              onPress={onRetry}
            >
              <Text style={styles.primaryButtonText}>Réessayer</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        {listeVideSansErreur ? (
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
            const actionSurCettePromo = promoMutationCode === p.code;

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
                      disabled={mutationEnCours}
                      onPress={() => onDisablePromo(p)}
                    >
                      <Text style={styles.actionText}>
                        {actionSurCettePromo && promoMutationType === "disable"
                          ? "Désactivation..."
                          : "Désactiver"}
                      </Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    disabled={estReserve || mutationEnCours}
                    style={[
                      styles.actionButton,
                      { backgroundColor: "#333" },
                      estReserve && { opacity: 0.4 },
                    ]}
                    onPress={() => onDeletePromo(p)}
                  >
                    <Text style={styles.actionText}>
                      {actionSurCettePromo && promoMutationType === "delete"
                        ? "Suppression..."
                        : "Supprimer"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </>
    );
  };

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
        <TouchableOpacity
          style={styles.primaryButton}
          disabled={promoCreationEnCours}
          onPress={onCreatePromo}
        >
          <Text style={styles.primaryButtonText}>
            {promoCreationEnCours ? "Création..." : "Créer le code"}
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Codes existants</Text>
      {renduListe()}
    </ScrollView>
  );
}
