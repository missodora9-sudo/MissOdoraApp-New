// screens/admin/tabs/StatsTab.js
import React from "react";
import { View, Text, ScrollView, RefreshControl, ActivityIndicator } from "react-native";
import { styles } from "../styles";

export default function StatsTab({ stats, statsLoading, refreshing, onRefresh }) {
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
      {statsLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#d4af37" />
          <Text style={styles.loadingText}>
            Chargement des statistiques...
          </Text>
        </View>
      ) : stats ? (
        <>
          <Text style={styles.sectionTitle}>Chiffre d'affaires</Text>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total encaissé</Text>
            <Text style={[styles.statValue, { color: "#d4af37" }]}>
              {stats.chiffreAffaires.toFixed(2)} €
            </Text>
          </View>
          <Text style={styles.sectionTitle}>Commandes</Text>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total</Text>
            <Text style={styles.statValue}>{stats.totalCommandes}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Payées</Text>
            <Text style={[styles.statValue, { color: "#246b45" }]}>
              {stats.commandesPayees}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Expédiées</Text>
            <Text style={[styles.statValue, { color: "#2a5b8b" }]}>
              {stats.commandesExpediees}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Livrées</Text>
            <Text style={[styles.statValue, { color: "#246b45" }]}>
              {stats.commandesLivrees}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>En attente</Text>
            <Text style={[styles.statValue, { color: "#8b6b25" }]}>
              {stats.commandesEnAttente}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Annulées</Text>
            <Text style={[styles.statValue, { color: "#8b2525" }]}>
              {stats.commandesAnnulees}
            </Text>
          </View>
          <Text style={styles.sectionTitle}>Utilisateurs</Text>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total inscrits</Text>
            <Text style={styles.statValue}>{stats.totalUtilisateurs}</Text>
          </View>
        </>
      ) : (
        <Text style={styles.empty}>Aucune statistique disponible.</Text>
      )}
    </ScrollView>
  );
}