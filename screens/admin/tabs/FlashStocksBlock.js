// screens/admin/tabs/FlashStocksBlock.js
import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { styles } from "../styles";

export default function FlashStocksBlock({
  flashSyncProjectionsEnCours,
  flashSyncProjectionsPhase,
  flashSyncProjectionsResultat,
  onSynchroniser,
}) {
  return (
    <View style={styles.formCard}>
      <Text style={styles.sectionTitle}>Stocks flash</Text>
      <Text style={styles.detail}>
        Action temporaire : synchronise les projections publiques à partir du
        stock canonique. Les réservations, commandes et paiements ne sont pas
        modifiés.
      </Text>
      <TouchableOpacity
        style={styles.primaryButton}
        onPress={onSynchroniser}
        disabled={flashSyncProjectionsEnCours}
      >
        <Text style={styles.primaryButtonText}>
          {flashSyncProjectionsPhase === "requete"
            ? "Synchronisation..."
            : flashSyncProjectionsPhase === "confirmation"
              ? "Confirmation..."
              : "Synchroniser les stocks flash"}
        </Text>
      </TouchableOpacity>
      {flashSyncProjectionsPhase === "requete" && (
        <ActivityIndicator color="#d4af37" style={{ marginTop: 12 }} />
      )}
      {!!flashSyncProjectionsResultat && (
        <Text style={styles.detail}>{flashSyncProjectionsResultat}</Text>
      )}
    </View>
  );
}