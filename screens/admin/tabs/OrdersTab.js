// screens/admin/tabs/OrdersTab.js
import React from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
} from "react-native";
import { styles } from "../styles";

const STATUTS_FILTRES = [
  { key: "all", label: "Toutes" },
  { key: "en_attente", label: "En attente" },
  { key: "payée", label: "Payées" },
  { key: "expédiée", label: "Expédiées" },
  { key: "livrée", label: "Livrées" },
  { key: "annulée", label: "Annulées" },
];

function statutCouleur(statut) {
  const s = String(statut || "").toLowerCase();
  if (s.includes("pay") || s.includes("paid")) return "#246b45";
  if (s.includes("attente") || s.includes("pending")) return "#8b6b25";
  if (s.includes("expédi")) return "#2a5b8b";
  if (s.includes("livr")) return "#246b45";
  if (s.includes("annul")) return "#8b2525";
  return "#4b4329";
}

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

export default function OrdersTab({
  orders,
  ordersLoading,
  searchOrders,
  onSearchChange,
  onSubmitSearch,
  statutFilter,
  onFilterChange,
  refreshing,
  onRefresh,
  onChangeStatus,
  navigation,
  curseurOrders,
  chargementPageOrders,
  onLoadMore,
}) {
  const renderOrder = ({ item }) => (
    <View style={styles.orderCard}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() =>
          navigation.navigate("DetailCommande", {
            commande: { ...item, _adminView: true },
          })
        }
      >
        <View style={styles.orderHeader}>
          <Text style={styles.orderId}>#{item.id.slice(-8).toUpperCase()}</Text>
          <View
            style={[
              styles.statutBadge,
              { backgroundColor: statutCouleur(item.statut) },
            ]}
          >
            <Text style={styles.statutText}>{item.statut}</Text>
          </View>
        </View>
        <Text style={styles.orderClient}>
          {item.clientName || item.clientEmail || "Client inconnu"}
        </Text>
        {item.clientEmail && item.clientName ? (
          <Text style={styles.detail}>{item.clientEmail}</Text>
        ) : null}
        <Text style={styles.orderTotal}>
          {(item.montantRecalcule || item.total || 0).toFixed(2)} €
          {item.reductionAppliquee > 0
            ? `  (−${item.reductionAppliquee}%)`
            : ""}
        </Text>
        <Text style={styles.detail}>
          {item.articlesCount} article(s) • {formatDate(item.createdAt)}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.changeStatutButton}
        onPress={() => onChangeStatus(item)}
      >
        <Text style={styles.changeStatutText}>Changer le statut</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher (email, nom, n° commande)..."
          placeholderTextColor="#999"
          value={searchOrders}
          onChangeText={onSearchChange}
          onSubmitEditing={onSubmitSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchOrders.length > 0 && (
          <TouchableOpacity onPress={() => onSearchChange("")}>
            <Text style={styles.clearSearch}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.filtresWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtresContent}
        >
          {STATUTS_FILTRES.map((f) => (
            <TouchableOpacity
              key={f.key}
              style={[
                styles.filtreChip,
                statutFilter === f.key && styles.filtreChipActive,
              ]}
              onPress={() => onFilterChange(f.key)}
            >
              <Text
                style={[
                  styles.filtreText,
                  statutFilter === f.key && styles.filtreTextActive,
                ]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {ordersLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#d4af37" />
          <Text style={styles.loadingText}>Chargement des commandes...</Text>
        </View>
      ) : (
                <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          renderItem={renderOrder}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#d4af37"
            />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>Aucune commande trouvée.</Text>
          }
          ListFooterComponent={
            curseurOrders ? (
              <TouchableOpacity
                style={[styles.primaryButton, { marginTop: 12, marginBottom: 12 }]}
                disabled={chargementPageOrders}
                onPress={onLoadMore}
              >
                <Text style={styles.primaryButtonText}>
                  {chargementPageOrders ? "Chargement..." : "Voir plus de commandes"}
                </Text>
              </TouchableOpacity>
            ) : null
          }
        />
      )}
    </>
  );
}