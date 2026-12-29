// screens/admin/tabs/FlashCreateForm.js
import React from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
} from "react-native";
import { styles } from "../styles";

export default function FlashCreateForm({
  flashProductId,
  onFlashProductIdChange,
  flashContenance,
  onFlashContenanceChange,
  flashPrixFlash,
  onFlashPrixFlashChange,
  flashQuota,
  onFlashQuotaChange,
  flashDuree,
  onFlashDureeChange,
  flashProduits,
  contenancesFlash,
  produitFlashSelectionne,
  prixNormalOfficiel,
  flashCreationEnCours,
  onAddFlashProduct,
  onCreateFlashCampaign,
}) {
  return (
    <>
      <Text style={styles.sectionTitle}>Créer un brouillon</Text>
      <View style={styles.formCard}>
        <Text style={styles.detail}>
          La campagne reste en brouillon et n'est pas publiée.
        </Text>
        <TextInput
          style={styles.input}
          placeholder="ID produit (ex: 301)"
          placeholderTextColor="#999"
          value={flashProductId}
          onChangeText={onFlashProductIdChange}
          keyboardType="numeric"
        />
        <Text style={styles.detail}>Contenance</Text>
        {contenancesFlash.length === 0 ? (
          <Text style={styles.detail}>
            {produitFlashSelectionne
              ? "Aucune contenance tarifée pour ce produit."
              : "Choisissez d'abord un produit."}
          </Text>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {contenancesFlash.map((contenance) => (
              <TouchableOpacity
                key={contenance}
                style={{
                  backgroundColor:
                    flashContenance === contenance ? "#d4af37" : "#0c0f2e",
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: "#d4af37",
                }}
                onPress={() => onFlashContenanceChange(contenance)}
              >
                <Text
                  style={{
                    color:
                      flashContenance === contenance ? "#0c0f2e" : "#ffffff",
                  }}
                >
                  {contenance}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        <Text style={styles.detail}>
          {prixNormalOfficiel === null
            ? "Prix normal officiel : —"
            : `Prix normal officiel : ${prixNormalOfficiel} €`}
        </Text>
        <TextInput
          style={styles.input}
          placeholder="Prix flash (€)"
          placeholderTextColor="#999"
          value={flashPrixFlash}
          onChangeText={onFlashPrixFlashChange}
          keyboardType="decimal-pad"
        />
        <TextInput
          style={styles.input}
          placeholder="Quota commercial (entier)"
          placeholderTextColor="#999"
          value={flashQuota}
          onChangeText={onFlashQuotaChange}
          keyboardType="number-pad"
        />
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={onAddFlashProduct}
          disabled={flashCreationEnCours}
        >
          <Text style={styles.primaryButtonText}>Ajouter ce produit</Text>
        </TouchableOpacity>

        {flashProduits.length > 0 && (
          <View style={{ marginTop: 12 }}>
            <Text style={styles.detail}>
              {flashProduits.length} produit(s) ajouté(s) :
            </Text>
            {flashProduits.map((p, i) => (
              <Text
                key={`${p.productId}-${p.contenance}-${i}`}
                style={styles.detail}
              >
                • {p.nom} ({p.productId}, {p.contenance}) : {p.prixNormal}€ →{" "}
                {p.prixFlash}€, quota {p.quota}
              </Text>
            ))}
          </View>
        )}

        <TextInput
          style={styles.input}
          placeholder="Durée en heures (1 à 168)"
          placeholderTextColor="#999"
          value={flashDuree}
          onChangeText={onFlashDureeChange}
          keyboardType="number-pad"
        />
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={onCreateFlashCampaign}
          disabled={flashCreationEnCours}
        >
          <Text style={styles.primaryButtonText}>
            {flashCreationEnCours ? "Création..." : "Créer le brouillon"}
          </Text>
        </TouchableOpacity>
      </View>
    </>
  );
}