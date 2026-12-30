// screens/admin/tabs/StatsTab.js
import React from "react";
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { styles } from "../styles";

function formaterMontant(valeur) {
  if (!Number.isFinite(valeur)) return "—";
  return `${valeur.toFixed(2)} €`;
}

function formaterEntier(valeur) {
  if (!Number.isFinite(valeur)) return "—";
  return String(valeur);
}

function KpiCard({ label, value, color, large }) {
  return (
    <View style={[kpiStyles.card, large && kpiStyles.cardLarge]}>
      <Text style={kpiStyles.label}>{label}</Text>
      <Text
        style={[kpiStyles.value, large && kpiStyles.valueLarge, color ? { color } : null]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {value}
      </Text>
    </View>
  );
}

function BlocErreurStats({ message, loading, onRetry }) {
  if (!message) return null;
  return (
    <View style={{ alignItems: "center", marginBottom: 8 }}>
      <Text style={styles.error}>{message}</Text>
      <TouchableOpacity
        style={[
          styles.primaryButton,
          { marginTop: 12, paddingHorizontal: 24 },
        ]}
        disabled={loading}
        onPress={onRetry}
      >
        <Text style={styles.primaryButtonText}>Réessayer</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function StatsTab({
  stats,
  statsLoading,
  statsErreur,
  refreshing,
  onRefresh,
  onRetry,
}) {
  const afficherChargement = statsLoading && !stats && !refreshing;
  const messageErreur =
    typeof statsErreur === "string" ? statsErreur.trim() : "";

  return (
    <ScrollView
      contentContainerStyle={kpiStyles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#d4af37"
        />
      }
    >
      <Text style={kpiStyles.title}>Dashboard</Text>
      <Text style={kpiStyles.subtitle}>Vue d'ensemble de l'activité</Text>

      {afficherChargement ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#d4af37" />
          <Text style={styles.loadingText}>
            Chargement du dashboard...
          </Text>
        </View>
      ) : stats ? (
        <>
          {statsLoading && !refreshing ? (
            <View style={{ alignItems: "center", paddingVertical: 8 }}>
              <ActivityIndicator size="small" color="#d4af37" />
              <Text style={styles.loadingText}>Mise à jour...</Text>
            </View>
          ) : null}
          <BlocErreurStats
            message={messageErreur}
            loading={statsLoading}
            onRetry={onRetry}
          />

          <Text style={styles.sectionTitle}>Chiffre d'affaires</Text>
          <KpiCard
            large
            label="Total encaissé"
            value={formaterMontant(stats.chiffreAffaires)}
            color="#d4af37"
          />

          <Text style={styles.sectionTitle}>Commandes</Text>
          <View style={kpiStyles.grid}>
            <KpiCard
              label="Total"
              value={formaterEntier(stats.totalCommandes)}
            />
            <KpiCard
              label="Payées"
              value={formaterEntier(stats.commandesPayees)}
              color="#246b45"
            />
            <KpiCard
              label="Expédiées"
              value={formaterEntier(stats.commandesExpediees)}
              color="#2a5b8b"
            />
            <KpiCard
              label="Livrées"
              value={formaterEntier(stats.commandesLivrees)}
              color="#246b45"
            />
            <KpiCard
              label="En attente"
              value={formaterEntier(stats.commandesEnAttente)}
              color="#8b6b25"
            />
            <KpiCard
              label="Annulées"
              value={formaterEntier(stats.commandesAnnulees)}
              color="#8b2525"
            />
          </View>

          <Text style={styles.sectionTitle}>Utilisateurs</Text>
          <KpiCard
            large
            label="Total inscrits"
            value={formaterEntier(stats.totalUtilisateurs)}
          />
        </>
      ) : messageErreur ? (
        <View style={styles.center}>
          <Text style={styles.error}>{messageErreur}</Text>
          <TouchableOpacity
            style={[
              styles.primaryButton,
              { marginTop: 16, paddingHorizontal: 24 },
            ]}
            disabled={statsLoading}
            onPress={onRetry}
          >
            <Text style={styles.primaryButtonText}>Réessayer</Text>
          </TouchableOpacity>
        </View>
      ) : refreshing ? null : (
        <Text style={styles.empty}>Aucune statistique disponible.</Text>
      )}
    </ScrollView>
  );
}

const kpiStyles = StyleSheet.create({
  content: {
    paddingBottom: 24,
  },
  title: {
    color: "#d4af37",
    fontSize: 20,
    fontWeight: "bold",
    marginTop: 4,
  },
  subtitle: {
    color: "#cccccc",
    fontSize: 13,
    marginTop: 4,
    marginBottom: 4,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  card: {
    width: "48.5%",
    backgroundColor: "#191d40",
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  cardLarge: {
    width: "100%",
  },
  label: {
    color: "#cccccc",
    fontSize: 12,
    marginBottom: 8,
  },
  value: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "bold",
  },
  valueLarge: {
    fontSize: 26,
  },
});
