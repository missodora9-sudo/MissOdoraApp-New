// screens/admin/tabs/HistoriqueTab.js
import React from "react";
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { styles } from "../styles";
import {
  brouillonFerme,
  formaterDateCampagne,
  libelleMotifCloture,
  quantiteDisponibleFlash,
} from "../utils";

export default function HistoriqueTab({
  campagnesHistorique,
  flashCampagnesLoading,
  flashDejaChargees,
  erreurListeFlash,
  refreshing,
  onRefresh,
  onRetry,
  flashArchiveHistoriqueId,
  onSupprimer,
}) {
  const renduCampagneHistorique = (campagne, index) => {
    const lignes = Array.isArray(campagne?.produitsDetail)
      ? campagne.produitsDetail
      : [];
    const cle = String(campagne?.campaignId || `historique-${index}`);
    const libelle = brouillonFerme(campagne)
      ? "Brouillon fermé"
      : typeof campagne?.presentation?.libelle === "string"
        ? campagne.presentation.libelle.trim()
        : "";
    const motif =
      typeof campagne?.saleCloseReason === "string"
        ? campagne.saleCloseReason.trim()
        : "";
    const clotureVente = campagne?.saleClosedAt;
    const clotureVentePresente =
      clotureVente !== undefined &&
      clotureVente !== null &&
      clotureVente !== "";
    return (
      <View key={cle} style={styles.formCard}>
        <Text style={styles.detail}>
          Identifiant : {campagne?.campaignId || "—"}
        </Text>
        {libelle ? (
          <Text style={styles.detail}>Libellé : {libelle}</Text>
        ) : null}
        <Text style={styles.detail}>
          Création : {formaterDateCampagne(campagne?.createdAt)}
        </Text>
        <Text style={styles.detail}>
          Publication : {formaterDateCampagne(campagne?.publishedAt)}
        </Text>
        <Text style={styles.detail}>
          Fin : {formaterDateCampagne(campagne?.endTimestamp)}
        </Text>
        <Text style={styles.detail}>
          Clôture : {formaterDateCampagne(campagne?.closedAt)}
        </Text>
        {clotureVentePresente ? (
          <Text style={styles.detail}>
            Clôture de la vente : {formaterDateCampagne(clotureVente)}
          </Text>
        ) : null}
        {motif ? (
          <Text style={styles.detail}>
            Motif : {libelleMotifCloture(motif)}
          </Text>
        ) : null}
        {lignes.length === 0 ? (
          <Text style={styles.detail}>Aucun produit enregistré.</Text>
        ) : (
          lignes.map((ligne, ligneIndex) => (
            <Text key={`${cle}-${ligneIndex}`} style={styles.detail}>
              • {ligne?.nom || ligne?.productId || "Produit"}{" "}
              {ligne?.contenance || "—"}
              {"\n"}Prix normal : {ligne?.prixNormal ?? "—"} €{"\n"}Prix flash :{" "}
              {ligne?.prixFlash ?? "—"} €{"\n"}Quota initial :{" "}
              {ligne?.quotaInitial ?? "—"}
              {"\n"}Réservées : {ligne?.quantiteReservee ?? 0}
              {"\n"}Consommées : {ligne?.quantiteConsommee ?? 0}
              {"\n"}Disponibles : {quantiteDisponibleFlash(ligne)}
            </Text>
          ))
        )}
        <TouchableOpacity
          style={[
            styles.primaryButton,
            { backgroundColor: "#8b2525", marginTop: 12 },
          ]}
          onPress={() => onSupprimer(campagne)}
          disabled={flashArchiveHistoriqueId !== ""}
        >
          <Text style={styles.primaryButtonText}>
            {flashArchiveHistoriqueId === campagne?.campaignId
              ? "Suppression..."
              : "Supprimer"}
          </Text>
        </TouchableOpacity>
      </View>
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
      <Text style={styles.sectionTitle}>Historique des ventes flash</Text>
      <Text style={styles.detail}>
        Les campagnes terminées peuvent être retirées de cette liste. Les
        données de commande, paiement, facture et réservation sont conservées.
      </Text>
      {!flashDejaChargees ? (
        erreurListeFlash && !flashCampagnesLoading ? (
          <View style={styles.center}>
            <Text style={styles.error}>{erreurListeFlash}</Text>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                { marginTop: 16, paddingHorizontal: 24 },
              ]}
              disabled={flashCampagnesLoading}
              onPress={onRetry}
            >
              <Text style={styles.primaryButtonText}>Réessayer</Text>
            </TouchableOpacity>
          </View>
        ) : refreshing ? null : (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#d4af37" />
            <Text style={styles.loadingText}>Chargement...</Text>
          </View>
        )
      ) : (
        <>
          {flashCampagnesLoading && !refreshing ? (
            <View style={{ alignItems: "center", paddingVertical: 8 }}>
              <ActivityIndicator size="small" color="#d4af37" />
              <Text style={styles.loadingText}>Mise à jour...</Text>
            </View>
          ) : null}
          {erreurListeFlash && !flashCampagnesLoading ? (
            <View style={{ alignItems: "center", marginBottom: 8 }}>
              <Text style={styles.error}>{erreurListeFlash}</Text>
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  { marginTop: 12, paddingHorizontal: 24 },
                ]}
                disabled={flashCampagnesLoading}
                onPress={onRetry}
              >
                <Text style={styles.primaryButtonText}>Réessayer</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {!flashCampagnesLoading &&
          !erreurListeFlash &&
          campagnesHistorique.length === 0 ? (
            <Text style={styles.empty}>Aucune campagne dans l'historique.</Text>
          ) : (
            campagnesHistorique.map((campagne, index) =>
              renduCampagneHistorique(campagne, index),
            )
          )}
        </>
      )}
    </ScrollView>
  );
}