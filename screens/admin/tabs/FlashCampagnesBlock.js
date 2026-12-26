// screens/admin/tabs/FlashCampagnesBlock.js
import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { styles } from "../styles";
import { quantiteDisponibleFlash } from "../utils";

export default function FlashCampagnesBlock({
  campagnesEnCours,
  flashPublicationId,
  flashPublicationPhase,
  flashFermetureId,
  flashFermeturePhase,
  onPublish,
  onClose,
}) {
  if (!campagnesEnCours || campagnesEnCours.length === 0) {
    return (
      <Text style={styles.empty}>Aucune campagne en cours.</Text>
    );
  }

  return (
    <>
      <Text style={styles.sectionTitle}>Campagnes en cours</Text>
      {campagnesEnCours.map((campagne) => {
        const brouillon =
          campagne.status === "draft" && campagne.published === false;
        const fermee =
          campagne.status === "closed" && campagne.published === false;
        const libelle = brouillon
          ? "Brouillon"
          : fermee
            ? "Fermée"
            : campagne.status || "Inconnu";
        return (
          <View
            key={campagne.campaignId || libelle}
            style={styles.formCard}
          >
            <Text style={styles.detail}>Statut : {libelle}</Text>
            <Text style={styles.detail}>
              Publication : {campagne.published === false ? "Non" : "Oui"}
            </Text>
            <Text style={styles.detail}>
              Identifiant : {campagne.campaignId || "—"}
            </Text>
            <Text style={styles.detail}>
              Durée prévue : {campagne.dureeHeures ?? "—"} h
            </Text>
            {Array.isArray(campagne.produitsDetail) &&
              campagne.produitsDetail.map((ligne, index) => (
                <Text
                  key={`${campagne.campaignId}-${index}`}
                  style={styles.detail}
                >
                  • {ligne.nom || ligne.productId} {ligne.contenance} :{" "}
                  {ligne.prixNormal}€ → {ligne.prixFlash}€{"\n"}Quota initial :{" "}
                  {ligne.quotaInitial ?? "—"}
                  {"\n"}Réservées : {ligne.quantiteReservee ?? 0}
                  {"\n"}Consommées : {ligne.quantiteConsommee ?? 0}
                  {"\n"}Disponibles : {quantiteDisponibleFlash(ligne)}
                </Text>
              ))}
            {brouillon && (
              <TouchableOpacity
                style={[styles.primaryButton, { marginTop: 12 }]}
                onPress={() => onPublish(campagne)}
                disabled={
                  flashPublicationId !== "" || flashFermetureId !== ""
                }
              >
                <Text style={styles.primaryButtonText}>
                  {flashPublicationId === campagne.campaignId
                    ? flashPublicationPhase === "requete"
                      ? "Publication..."
                      : "Confirmation..."
                    : "Publier la campagne"}
                </Text>
              </TouchableOpacity>
            )}
            {brouillon && (
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  { backgroundColor: "#8b2525", marginTop: 12 },
                ]}
                onPress={() => onClose(campagne)}
                disabled={
                  flashPublicationId !== "" || flashFermetureId !== ""
                }
              >
                <Text style={styles.primaryButtonText}>
                  {flashFermetureId === campagne.campaignId
                    ? flashFermeturePhase === "requete"
                      ? "Fermeture..."
                      : "Confirmation..."
                    : "Fermer le brouillon"}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        );
      })}
    </>
  );
}