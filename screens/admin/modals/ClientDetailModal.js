// screens/admin/modals/ClientDetailModal.js
import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { styles } from "../styles";

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function valeurRenseignee(valeur) {
  return valeur !== undefined && valeur !== null && valeur !== "";
}

function formaterEuros(valeurEuros) {
  if (!Number.isFinite(valeurEuros)) return "—";
  const signe = valeurEuros < 0 ? "-" : "";
  const [entier, decimales] = Math.abs(valeurEuros).toFixed(2).split(".");
  const entierFormate = entier.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${signe}${entierFormate},${decimales} €`;
}

function formaterMontantCommande(montantRecalcule, total) {
  if (valeurRenseignee(montantRecalcule)) {
    return formaterEuros(Number(montantRecalcule) / 100);
  }
  if (valeurRenseignee(total)) {
    return formaterEuros(Number(total));
  }
  return "—";
}

export default function ClientDetailModal({
  visible,
  client,
  commandesClient,
  commandesClientLoading,
  chargementPageCommandes,
  curseurCommandesClient,
  erreurCommandesClient,
  erreurPageCommandes,
  resumeCommercial,
  resumeCommercialLoading,
  erreurResumeCommercial,
  onRetryResume,
  onRetryCommandes,
  onClose,
  onChangeStatus,
  userMutationUid,
  userConfirmationUid,
  onChargerPlus,
  onOuvrirCommande,
  estFacturePdfEligible,
  idsFacturesEnCours,
  onTelechargerFacture,
  children,
}) {
  if (!client) return null;

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.7)",
          justifyContent: "center",
          padding: 16,
        }}
      >
        <View
          style={{
            backgroundColor: "#191d40",
            borderRadius: 16,
            padding: 18,
            borderWidth: 1,
            borderColor: "#d4af37",
            maxHeight: "88%",
          }}
        >
          <ScrollView>
            <Text style={styles.userName}>
              {client.displayName || "Client MissOdora"}
            </Text>
            <Text style={styles.email}>
              {client.email || "E-mail non renseigné"}
            </Text>
            <Text style={styles.detail}>Identifiant : {client.uid}</Text>
            <Text style={styles.detail}>
              Création : {formatDate(client.creationTime)}
            </Text>
            <Text style={styles.detail}>
              Dernière connexion : {formatDate(client.lastSignInTime)}
            </Text>
            <Text style={styles.detail}>
              Compte : {client.disabled ? "Bloqué" : "Actif"}
            </Text>
            <Text style={styles.detail}>
              E-mail Firebase : {client.emailVerified ? "Vérifié" : "Non vérifié"}
            </Text>
            <Text style={styles.detail}>
              E-mail contact :{" "}
              {client.emailContactVerified ? "Vérifié" : "Non vérifié"}
            </Text>
            {!client.isAdmin ? (
              <TouchableOpacity
                style={[
                  styles.actionButton,
                  client.disabled ? styles.unblockButton : styles.blockButton,
                  { marginTop: 14 },
                ]}
                disabled={!!userMutationUid || !!userConfirmationUid}
                onPress={() => onChangeStatus(client)}
              >
                <Text style={styles.actionText}>
                  {userMutationUid === client.uid
                    ? "Enregistrement..."
                    : client.disabled
                      ? "Débloquer"
                      : "Bloquer"}
                </Text>
              </TouchableOpacity>
            ) : null}
            <Text style={[styles.userName, { marginTop: 18, fontSize: 16 }]}>
              Résumé commercial
            </Text>
            {resumeCommercialLoading ? (
              <ActivityIndicator color="#d4af37" style={{ marginTop: 16 }} />
            ) : erreurResumeCommercial ? (
              <>
                <Text style={styles.error}>{erreurResumeCommercial}</Text>
                <TouchableOpacity
                  style={[styles.primaryButton, { marginTop: 12 }]}
                  disabled={resumeCommercialLoading}
                  onPress={onRetryResume}
                >
                  <Text style={styles.primaryButtonText}>Réessayer</Text>
                </TouchableOpacity>
              </>
            ) : resumeCommercial ? (
              <>
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    alignItems: "baseline",
                    marginTop: 5,
                  }}
                >
                  <Text
                    style={[
                      styles.detail,
                      { marginTop: 0, flexShrink: 1, marginRight: 4 },
                    ]}
                  >
                    Chiffre d'affaires (payées, expédiées, livrées) :
                  </Text>
                  <Text
                    style={[styles.detail, { marginTop: 0, flexShrink: 0 }]}
                    numberOfLines={1}
                  >
                    {formaterEuros(resumeCommercial.chiffreAffaires)}
                  </Text>
                </View>
                <Text style={styles.detail}>
                  Total commandes : {resumeCommercial.totalCommandes}
                </Text>
                <Text style={styles.detail}>
                  Payées : {resumeCommercial.commandesPayees}
                </Text>
                <Text style={styles.detail}>
                  Expédiées : {resumeCommercial.commandesExpediees}
                </Text>
                <Text style={styles.detail}>
                  Livrées : {resumeCommercial.commandesLivrees}
                </Text>
                <Text style={styles.detail}>
                  En attente : {resumeCommercial.commandesEnAttente}
                </Text>
                <Text style={styles.detail}>
                  Annulées : {resumeCommercial.commandesAnnulees}
                </Text>
              </>
            ) : null}
            <Text style={[styles.userName, { marginTop: 18, fontSize: 16 }]}>
              Commandes
            </Text>
            {commandesClientLoading ? (
              <ActivityIndicator color="#d4af37" style={{ marginTop: 16 }} />
            ) : erreurCommandesClient ? (
              <>
                <Text style={styles.error}>{erreurCommandesClient}</Text>
                <TouchableOpacity
                  style={[styles.primaryButton, { marginTop: 12 }]}
                  disabled={commandesClientLoading}
                  onPress={onRetryCommandes}
                >
                  <Text style={styles.primaryButtonText}>Réessayer</Text>
                </TouchableOpacity>
              </>
            ) : commandesClient.length === 0 ? (
              <Text style={styles.empty}>
                Ce client n'a aucune commande enregistrée.
              </Text>
            ) : (
              commandesClient.map((commande) => {
                const pdfEligible =
                  typeof estFacturePdfEligible === "function" &&
                  estFacturePdfEligible(commande);
                const telechargementEnCours =
                  typeof idsFacturesEnCours?.has === "function" &&
                  idsFacturesEnCours.has(commande.id);
                return (
                  <TouchableOpacity
                    key={commande.id}
                    style={[styles.orderCard, { marginTop: 10 }]}
                    onPress={() => onOuvrirCommande(commande)}
                  >
                    <Text style={styles.orderId}>
                      #{String(commande.id).slice(-8).toUpperCase()}
                    </Text>
                    <Text style={styles.detail}>
                      {commande.statut} • {formatDate(commande.createdAt)}
                    </Text>
                    <Text style={styles.orderTotal}>
                      {formaterMontantCommande(
                        commande.montantRecalcule,
                        commande.total
                      )}
                    </Text>
                    {pdfEligible ? (
                      <TouchableOpacity
                        style={[
                          styles.changeStatutButton,
                          telechargementEnCours ? { opacity: 0.65 } : null,
                        ]}
                        disabled={telechargementEnCours}
                        onPress={(e) => {
                          e.stopPropagation();
                          if (typeof onTelechargerFacture === "function") {
                            onTelechargerFacture(commande);
                          }
                        }}
                      >
                        {telechargementEnCours ? (
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <ActivityIndicator
                              color="#ffffff"
                              size="small"
                            />
                            <Text
                              style={[
                                styles.changeStatutText,
                                { marginLeft: 8 },
                              ]}
                            >
                              Téléchargement...
                            </Text>
                          </View>
                        ) : (
                          <Text style={styles.changeStatutText}>
                            Facture PDF
                          </Text>
                        )}
                      </TouchableOpacity>
                    ) : null}
                  </TouchableOpacity>
                );
              })
            )}
            {erreurPageCommandes ? (
              <Text style={styles.error}>{erreurPageCommandes}</Text>
            ) : null}
            {curseurCommandesClient ? (
              <TouchableOpacity
                style={[styles.primaryButton, { marginTop: 12 }]}
                disabled={chargementPageCommandes}
                onPress={onChargerPlus}
              >
                <Text style={styles.primaryButtonText}>
                  {chargementPageCommandes
                    ? "Chargement..."
                    : "Voir les commandes plus anciennes"}
                </Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={{ paddingVertical: 14, alignItems: "center" }}
              onPress={onClose}
            >
              <Text style={{ color: "#cccccc", fontSize: 14 }}>Fermer</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
        {children}
      </View>
    </Modal>
  );
}