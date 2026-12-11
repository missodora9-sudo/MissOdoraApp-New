import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  RefreshControl,
  ScrollView,
} from "react-native";

import { auth } from "../src/firebaseConfig";

const API_URL = "https://missodora-backend-server.onrender.com";

const STATUTS_FILTRES = [
  { key: "all", label: "Toutes" },
  { key: "en_attente", label: "En attente" },
  { key: "payée", label: "Payées" },
  { key: "expédiée", label: "Expédiées" },
  { key: "livrée", label: "Livrées" },
  { key: "annulée", label: "Annulées" },
];

const STATUTS_DISPONIBLES = [
  { key: "payée", label: "Payée" },
  { key: "expédiée", label: "Expédiée" },
  { key: "livrée", label: "Livrée" },
  { key: "annulée", label: "Annulée" },
];

export default function AdminScreen({ navigation }) {
  const [tab, setTab] = useState("clients");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [error, setError] = useState("");

  const [users, setUsers] = useState([]);
  const [searchUsers, setSearchUsers] = useState("");

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [searchOrders, setSearchOrders] = useState("");
  const [statutFilter, setStatutFilter] = useState("all");

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const [promos, setPromos] = useState([]);
  const [promosLoading, setPromosLoading] = useState(false);
  const [newPromoCode, setNewPromoCode] = useState("");
  const [newPromoReduction, setNewPromoReduction] = useState("");

  const [flashSale, setFlashSale] = useState(null);
  const [flashSaleLoading, setFlashSaleLoading] = useState(false);
  const [flashDuree, setFlashDuree] = useState("24");
  const [flashProductId, setFlashProductId] = useState("");
  const [flashPrixNormal, setFlashPrixNormal] = useState("");
  const [flashPrixFlash, setFlashPrixFlash] = useState("");
  const [flashStock, setFlashStock] = useState("");
  const [flashProduits, setFlashProduits] = useState([]);

  const getAdminToken = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error("Aucun compte Firebase connecté.");
    const tokenResult = await currentUser.getIdTokenResult(true);
    if (tokenResult.claims.admin !== true) {
      setAuthorized(false);
      throw new Error("Accès refusé : compte non administrateur.");
    }
    setAuthorized(true);
    return tokenResult.token;
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      setError("");
      const token = await getAdminToken();
      const response = await fetch(`${API_URL}/admin/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible de charger les clients.");
      setUsers(data.users || []);
    } catch (err) {
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [getAdminToken]);

  const loadOrders = useCallback(async () => {
    try {
      setError("");
      setOrdersLoading(true);
      const token = await getAdminToken();

      const params = new URLSearchParams();
      params.set("limit", "100");
      if (statutFilter !== "all") params.set("statut", statutFilter);
      if (searchOrders.trim()) params.set("search", searchOrders.trim());

      const response = await fetch(
        `${API_URL}/admin/orders?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible de charger les commandes.");
      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setOrdersLoading(false);
      setRefreshing(false);
    }
  }, [getAdminToken, statutFilter, searchOrders]);

  const loadStats = useCallback(async () => {
    try {
      setError("");
      setStatsLoading(true);
      const token = await getAdminToken();
      const response = await fetch(`${API_URL}/admin/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible de charger les statistiques.");
      setStats(data.stats || null);
    } catch (err) {
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setStatsLoading(false);
      setRefreshing(false);
    }
  }, [getAdminToken]);

  const loadPromos = useCallback(async () => {
    try {
      setError("");
      setPromosLoading(true);
      const token = await getAdminToken();
      const response = await fetch(`${API_URL}/admin/promos`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible de charger les codes promo.");
      setPromos(data.promos || []);
    } catch (err) {
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setPromosLoading(false);
      setRefreshing(false);
    }
  }, [getAdminToken]);

  const loadFlashSale = useCallback(async () => {
    try {
      setError("");
      setFlashSaleLoading(true);
      const token = await getAdminToken();
      const response = await fetch(`${API_URL}/admin/flash-sale`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible de charger la vente flash.");
      setFlashSale(data.flashSale || null);
    } catch (err) {
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setFlashSaleLoading(false);
      setRefreshing(false);
    }
  }, [getAdminToken]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (tab === "orders") loadOrders();
  }, [tab, statutFilter]);

  useEffect(() => {
    if (tab === "stats") loadStats();
  }, [tab, loadStats]);

  useEffect(() => {
    if (tab === "promos") loadPromos();
  }, [tab, loadPromos]);

  useEffect(() => {
    if (tab === "flash") loadFlashSale();
  }, [tab, loadFlashSale]);

  const filteredUsers = users.filter((item) => {
    const q = searchUsers.trim().toLowerCase();
    if (!q) return true;
    return (
      (item.displayName || "").toLowerCase().includes(q) ||
      (item.email || "").toLowerCase().includes(q) ||
      (item.uid || "").toLowerCase().includes(q)
    );
  });

  const formatDate = (iso) => {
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
  };

  const statutCouleur = (statut) => {
    const s = String(statut || "").toLowerCase();
    if (s.includes("pay") || s.includes("paid")) return "#246b45";
    if (s.includes("attente") || s.includes("pending")) return "#8b6b25";
    if (s.includes("expédi")) return "#2a5b8b";
    if (s.includes("livr")) return "#246b45";
    if (s.includes("annul")) return "#8b2525";
    return "#4b4329";
  };

  const changeUserStatus = async (item) => {
    if (item.isAdmin) {
      Alert.alert("Protection", "Un compte administrateur ne peut pas être bloqué ici.");
      return;
    }
    const action = item.disabled ? "unblock" : "block";
    const message = item.disabled
      ? "Voulez-vous réactiver ce compte ?"
      : "Voulez-vous bloquer ce client ?";

    Alert.alert(item.disabled ? "Débloquer" : "Bloquer", message, [
      { text: "Annuler", style: "cancel" },
      {
        text: item.disabled ? "Débloquer" : "Bloquer",
        style: item.disabled ? "default" : "destructive",
        onPress: async () => {
          try {
            const token = await getAdminToken();
            const response = await fetch(
              `${API_URL}/admin/users/${encodeURIComponent(item.uid)}/${action}`,
              { method: "POST", headers: { Authorization: `Bearer ${token}` } }
            );
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Opération impossible.");
            Alert.alert("MissOdora", data.message || "Modification effectuée.");
            await loadUsers();
          } catch (err) {
            Alert.alert("Erreur", err.message);
          }
        },
      },
    ]);
  };

  const changeOrderStatus = (item) => {
    const options = STATUTS_DISPONIBLES.map((s) => ({
      text: s.label,
      onPress: async () => {
        try {
          const token = await getAdminToken();
          const response = await fetch(
            `${API_URL}/admin/orders/${encodeURIComponent(item.id)}/status`,
            {
              method: "PUT",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ statut: s.key }),
            }
          );
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || "Opération impossible.");
          Alert.alert("MissOdora", `Statut mis à jour : ${s.label}`);
          await loadOrders();
        } catch (err) {
          Alert.alert("Erreur", err.message);
        }
      },
    }));

    options.push({ text: "Annuler", style: "cancel" });

    Alert.alert(
      "Changer le statut",
      `Commande #${item.id.slice(-8).toUpperCase()}\nStatut actuel : ${item.statut}`,
      options
    );
  };

  const createPromo = async () => {
    const code = newPromoCode.trim().toUpperCase();
    const reduction = Number(newPromoReduction);

    if (!code || code.length < 3) {
      Alert.alert("Erreur", "Le code doit contenir au moins 3 caractères.");
      return;
    }
    if (!Number.isFinite(reduction) || reduction <= 0 || reduction >= 100) {
      Alert.alert("Erreur", "La réduction doit être entre 1 et 99.");
      return;
    }

    try {
      const token = await getAdminToken();
      const response = await fetch(`${API_URL}/admin/promos`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code, reduction }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Opération impossible.");
      Alert.alert("MissOdora", `Code ${code} créé (${reduction}%)`);
      setNewPromoCode("");
      setNewPromoReduction("");
      await loadPromos();
    } catch (err) {
      Alert.alert("Erreur", err.message);
    }
  };

  const disablePromo = (promo) => {
    Alert.alert(
      "Désactiver",
      `Désactiver le code ${promo.code} ?`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Désactiver",
          style: "destructive",
          onPress: async () => {
            try {
              const token = await getAdminToken();
              const response = await fetch(
                `${API_URL}/admin/promos/${encodeURIComponent(promo.code)}`,
                { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
              );
              const data = await response.json();
              if (!response.ok) throw new Error(data.error || "Opération impossible.");
              Alert.alert("MissOdora", `Code ${promo.code} désactivé`);
              await loadPromos();
            } catch (err) {
              Alert.alert("Erreur", err.message);
            }
          },
        },
      ]
    );
  };

  const addFlashProduct = () => {
    const productId = flashProductId.trim();
    const prixNormal = Number(flashPrixNormal);
    const prixFlash = Number(flashPrixFlash);
    const stock = Number(flashStock || 0);

    if (!productId) {
      Alert.alert("Erreur", "L'ID du produit est requis.");
      return;
    }
    if (!Number.isFinite(prixNormal) || prixNormal <= 0) {
      Alert.alert("Erreur", "Prix normal invalide.");
      return;
    }
    if (!Number.isFinite(prixFlash) || prixFlash <= 0 || prixFlash >= prixNormal) {
      Alert.alert("Erreur", "Le prix flash doit être inférieur au prix normal.");
      return;
    }

    setFlashProduits([
      ...flashProduits,
      { productId, prixNormal, prixFlash, stockLeft: stock },
    ]);
    setFlashProductId("");
    setFlashPrixNormal("");
    setFlashPrixFlash("");
    setFlashStock("");
  };

const createFlashSale = async () => {
  const duree = Number(flashDuree);

  if (flashProduits.length === 0) {
    Alert.alert("Erreur", "Ajoutez au moins un produit.");
    return;
  }
  if (!Number.isFinite(duree) || duree <= 0 || duree > 168) {
    Alert.alert("Erreur", "La durée doit être entre 1 et 168 heures.");
    return;
  }

  try {
    const token = await getAdminToken();
    const response = await fetch(`${API_URL}/admin/flash-sale`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ produitsDetail: flashProduits, dureeHeures: duree }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Opération impossible.");

    setFlashSale({
      produitsDetail: flashProduits,
      endTimestamp: data.endTimestamp,
      stockLeft: flashProduits.reduce((sum, p) => sum + Number(p.stockLeft || 0), 0),
      isActive: true,
      timeLeft: Math.floor((data.endTimestamp - Date.now()) / 1000),
    });

    Alert.alert("MissOdora", `Vente flash créée (${flashProduits.length} produits, ${duree}h)`);
    setFlashProduits([]);
  } catch (err) {
    Alert.alert("Erreur", err.message);
  }
};

  const stopFlashSale = () => {
    Alert.alert(
      "Arrêter",
      "Arrêter la vente flash en cours ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Arrêter",
          style: "destructive",
          onPress: async () => {
            try {
              const token = await getAdminToken();
              const response = await fetch(`${API_URL}/admin/flash-sale`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
              });
              const data = await response.json();
              if (!response.ok) throw new Error(data.error || "Opération impossible.");
              Alert.alert("MissOdora", "Vente flash arrêtée");
              await loadFlashSale();
            } catch (err) {
              Alert.alert("Erreur", err.message);
            }
          },
        },
      ]
    );
  };

  const renderUser = ({ item }) => (
    <View style={styles.userCard}>
      <View style={styles.userInfo}>
        <Text style={styles.userName}>{item.displayName || "Client MissOdora"}</Text>
        <Text style={styles.email}>{item.email || "E-mail non renseigné"}</Text>
        <Text style={styles.detail}>Compte : {item.disabled ? "Bloqué" : "Actif"}</Text>
        <Text style={styles.detail}>E-mail Firebase : {item.emailVerified ? "Oui" : "Non"}</Text>
        <Text style={styles.detail}>E-mail contact : {item.emailContactVerified ? "Oui" : "Non"}</Text>
        {item.contactEmail ? <Text style={styles.detail}>Adresse : {item.contactEmail}</Text> : null}
        {item.isAdmin && <Text style={styles.adminLabel}>ADMINISTRATEUR</Text>}
      </View>
      {!item.isAdmin && (
        <TouchableOpacity
          style={[styles.actionButton, item.disabled ? styles.unblockButton : styles.blockButton]}
          onPress={() => changeUserStatus(item)}
        >
          <Text style={styles.actionText}>{item.disabled ? "Débloquer" : "Bloquer"}</Text>
        </TouchableOpacity>
      )}
    </View>
  );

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
          <View style={[styles.statutBadge, { backgroundColor: statutCouleur(item.statut) }]}>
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
          {item.reductionAppliquee > 0 ? `  (−${item.reductionAppliquee}%)` : ""}
        </Text>
        <Text style={styles.detail}>
          {item.articlesCount} article(s) • {formatDate(item.createdAt)}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.changeStatutButton}
        onPress={() => changeOrderStatus(item)}
      >
        <Text style={styles.changeStatutText}>Changer le statut</Text>
      </TouchableOpacity>
    </View>
  );

  const renderStatCard = (label, value, color) => (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, color ? { color } : null]}>{value}</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#d4af37" />
        <Text style={styles.loadingText}>Vérification administrateur...</Text>
      </View>
    );
  }

  if (!authorized) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Accès refusé</Text>
        <Text style={styles.error}>{error}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
        <Text style={styles.backButtonText}>‹  Retour</Text>
      </TouchableOpacity>

      <Text style={styles.title}>MISSODORA</Text>
      <Text style={styles.subtitle}>ESPACE ADMINISTRATEUR</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={[styles.tabButton, tab === "clients" && styles.tabButtonActive]}
            onPress={() => setTab("clients")}
          >
            <Text style={[styles.tabText, tab === "clients" && styles.tabTextActive]}>Clients</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, tab === "orders" && styles.tabButtonActive]}
            onPress={() => setTab("orders")}
          >
            <Text style={[styles.tabText, tab === "orders" && styles.tabTextActive]}>Commandes</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, tab === "stats" && styles.tabButtonActive]}
            onPress={() => setTab("stats")}
          >
            <Text style={[styles.tabText, tab === "stats" && styles.tabTextActive]}>Stats</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, tab === "promos" && styles.tabButtonActive]}
            onPress={() => setTab("promos")}
          >
            <Text style={[styles.tabText, tab === "promos" && styles.tabTextActive]}>Promos</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, tab === "flash" && styles.tabButtonActive]}
            onPress={() => setTab("flash")}
          >
            <Text style={[styles.tabText, tab === "flash" && styles.tabTextActive]}>Vente Flash</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {tab === "clients" && (
        <>
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Rechercher un client, un e-mail ou un UID..."
              placeholderTextColor="#999"
              value={searchUsers}
              onChangeText={setSearchUsers}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchUsers.length > 0 && (
              <TouchableOpacity onPress={() => setSearchUsers("")}>
                <Text style={styles.clearSearch}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.searchCounter}>{filteredUsers.length} résultat(s)</Text>
          <FlatList
            data={filteredUsers}
            keyExtractor={(item) => item.uid}
            renderItem={renderUser}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  loadUsers();
                }}
                tintColor="#d4af37"
              />
            }
            ListEmptyComponent={<Text style={styles.empty}>Aucun client trouvé.</Text>}
          />
        </>
      )}

      {tab === "orders" && (
        <>
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Rechercher (email, nom, n° commande)..."
              placeholderTextColor="#999"
              value={searchOrders}
              onChangeText={setSearchOrders}
              onSubmitEditing={loadOrders}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchOrders.length > 0 && (
              <TouchableOpacity onPress={() => setSearchOrders("")}>
                <Text style={styles.clearSearch}>✕</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.filtresWrapper}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtresContent}>
              {STATUTS_FILTRES.map((f) => (
                <TouchableOpacity
                  key={f.key}
                  style={[styles.filtreChip, statutFilter === f.key && styles.filtreChipActive]}
                  onPress={() => setStatutFilter(f.key)}
                >
                  <Text style={[styles.filtreText, statutFilter === f.key && styles.filtreTextActive]}>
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
                  onRefresh={() => {
                    setRefreshing(true);
                    loadOrders();
                  }}
                  tintColor="#d4af37"
                />
              }
              ListEmptyComponent={<Text style={styles.empty}>Aucune commande trouvée.</Text>}
            />
          )}
        </>
      )}

      {tab === "stats" && (
        <ScrollView
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadStats();
              }}
              tintColor="#d4af37"
            />
          }
        >
          {statsLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#d4af37" />
              <Text style={styles.loadingText}>Chargement des statistiques...</Text>
            </View>
          ) : stats ? (
            <>
              <Text style={styles.sectionTitle}>Chiffre d'affaires</Text>
              {renderStatCard("Total encaissé", `${stats.chiffreAffaires.toFixed(2)} €`, "#d4af37")}
              <Text style={styles.sectionTitle}>Commandes</Text>
              {renderStatCard("Total", stats.totalCommandes)}
              {renderStatCard("Payées", stats.commandesPayees, "#246b45")}
              {renderStatCard("Expédiées", stats.commandesExpediees, "#2a5b8b")}
              {renderStatCard("Livrées", stats.commandesLivrees, "#246b45")}
              {renderStatCard("En attente", stats.commandesEnAttente, "#8b6b25")}
              {renderStatCard("Annulées", stats.commandesAnnulees, "#8b2525")}
              <Text style={styles.sectionTitle}>Utilisateurs</Text>
              {renderStatCard("Total inscrits", stats.totalUtilisateurs)}
            </>
          ) : (
            <Text style={styles.empty}>Aucune statistique disponible.</Text>
          )}
        </ScrollView>
      )}

      {tab === "promos" && (
        <ScrollView
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadPromos();
              }}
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
              onChangeText={setNewPromoCode}
              autoCapitalize="characters"
            />
            <TextInput
              style={styles.input}
              placeholder="Réduction en % (1 à 99)"
              placeholderTextColor="#999"
              value={newPromoReduction}
              onChangeText={setNewPromoReduction}
              keyboardType="numeric"
            />
            <TouchableOpacity style={styles.primaryButton} onPress={createPromo}>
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
            promos.map((p) => (
              <View key={p.id} style={styles.promoCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.promoCode}>{p.code}</Text>
                  <Text style={styles.detail}>{p.reduction}% de réduction</Text>
                  <Text style={styles.detail}>
                    Statut : {p.isActive === false ? "Désactivé" : "Actif"}
                  </Text>
                </View>
                {p.isActive !== false && (
                  <TouchableOpacity
                    style={[styles.actionButton, styles.blockButton]}
                    onPress={() => disablePromo(p)}
                  >
                    <Text style={styles.actionText}>Désactiver</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}

      {tab === "flash" && (
        <ScrollView
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadFlashSale();
              }}
              tintColor="#d4af37"
            />
          }
        >
          {flashSaleLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#d4af37" />
              <Text style={styles.loadingText}>Chargement...</Text>
            </View>
          ) : flashSale ? (
            <>
              <Text style={styles.sectionTitle}>Vente flash en cours</Text>
              <View style={styles.formCard}>
                <Text style={styles.detail}>
                  Statut : {flashSale.isActive ? "Active" : "Terminée"}
                </Text>
                {flashSale.isActive && (
                  <Text style={styles.detail}>
                    Temps restant : {Math.floor(flashSale.timeLeft / 3600)}h{" "}
                    {Math.floor((flashSale.timeLeft % 3600) / 60)}min
                  </Text>
                )}
                <Text style={styles.detail}>
                  {Array.isArray(flashSale.produitsDetail) ? flashSale.produitsDetail.length : 0} produit(s)
                </Text>
                {flashSale.isActive && (
                  <TouchableOpacity style={[styles.primaryButton, { backgroundColor: "#8b2525", marginTop: 12 }]} onPress={stopFlashSale}>
                    <Text style={styles.primaryButtonText}>Arrêter la vente flash</Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          ) : (
            <Text style={styles.empty}>Aucune vente flash en cours.</Text>
          )}

          <Text style={styles.sectionTitle}>Créer une vente flash</Text>
          <View style={styles.formCard}>
            <TextInput
              style={styles.input}
              placeholder="ID produit (ex: 301)"
              placeholderTextColor="#999"
              value={flashProductId}
              onChangeText={setFlashProductId}
              keyboardType="numeric"
            />
            <TextInput
              style={styles.input}
              placeholder="Prix normal (€)"
              placeholderTextColor="#999"
              value={flashPrixNormal}
              onChangeText={setFlashPrixNormal}
              keyboardType="numeric"
            />
            <TextInput
              style={styles.input}
              placeholder="Prix flash (€)"
              placeholderTextColor="#999"
              value={flashPrixFlash}
              onChangeText={setFlashPrixFlash}
              keyboardType="numeric"
            />
            <TextInput
              style={styles.input}
              placeholder="Stock (optionnel)"
              placeholderTextColor="#999"
              value={flashStock}
              onChangeText={setFlashStock}
              keyboardType="numeric"
            />
            <TouchableOpacity style={styles.primaryButton} onPress={addFlashProduct}>
              <Text style={styles.primaryButtonText}>Ajouter ce produit</Text>
            </TouchableOpacity>

            {flashProduits.length > 0 && (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.detail}>{flashProduits.length} produit(s) ajouté(s) :</Text>
                {flashProduits.map((p, i) => (
                  <Text key={i} style={styles.detail}>
                    • Produit {p.productId} : {p.prixNormal}€ → {p.prixFlash}€
                  </Text>
                ))}
              </View>
            )}

            <TextInput
              style={styles.input}
              placeholder="Durée en heures (1 à 168)"
              placeholderTextColor="#999"
              value={flashDuree}
              onChangeText={setFlashDuree}
              keyboardType="numeric"
            />
            <TouchableOpacity style={styles.primaryButton} onPress={createFlashSale}>
              <Text style={styles.primaryButtonText}>Créer la vente flash</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0c0f2e", padding: 16 },
  backButton: {
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginTop: 45,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#d4af37",
    borderRadius: 8,
  },
  backButtonText: { color: "#d4af37", fontSize: 14, fontWeight: "bold" },
  center: {
    flex: 1,
    backgroundColor: "#0c0f2e",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  title: { color: "#d4af37", fontSize: 22, fontWeight: "bold", textAlign: "center" },
  subtitle: {
    color: "#ffffff",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 10,
    letterSpacing: 2,
  },
  tabsRow: { flexDirection: "row", marginBottom: 14, gap: 8 },
  tabButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: "#191d40",
    marginRight: 6,
  },
  tabButtonActive: { borderColor: "#d4af37", backgroundColor: "#2a2550" },
  tabText: { color: "#ffffff", fontWeight: "600", fontSize: 12 },
  tabTextActive: { color: "#d4af37", fontWeight: "bold" },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#191d40",
    borderWidth: 1,
    borderColor: "#d4af37",
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  searchInput: { flex: 1, color: "#ffffff", paddingVertical: 13, fontSize: 14 },
  clearSearch: { color: "#d4af37", fontSize: 20, paddingHorizontal: 8 },
  searchCounter: { color: "#cccccc", fontSize: 12, marginBottom: 12 },
  userCard: {
    backgroundColor: "#191d40",
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  userInfo: { marginBottom: 12 },
  userName: { color: "#ffffff", fontSize: 17, fontWeight: "bold" },
  email: { color: "#d4af37", marginTop: 5 },
  detail: { color: "#cccccc", marginTop: 5, fontSize: 12 },
  adminLabel: { color: "#d4af37", fontWeight: "bold", marginTop: 8 },
  actionButton: { padding: 11, borderRadius: 8, alignItems: "center" },
  blockButton: { backgroundColor: "#8b2525" },
  unblockButton: { backgroundColor: "#246b45" },
  actionText: { color: "#ffffff", fontWeight: "bold" },
  loadingText: { color: "#ffffff", marginTop: 12 },
  error: { color: "#ff7777", textAlign: "center", marginTop: 10 },
  empty: { color: "#ffffff", textAlign: "center", marginTop: 30 },
  filtresWrapper: { height: 50, marginBottom: 12 },
  filtresContent: { paddingHorizontal: 2, alignItems: "center" },
  filtreChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 20,
    marginRight: 8,
    backgroundColor: "#191d40",
  },
  filtreChipActive: { borderColor: "#d4af37", backgroundColor: "#2a2550" },
  filtreText: { color: "#cccccc", fontSize: 12 },
  filtreTextActive: { color: "#d4af37", fontWeight: "bold" },
  orderCard: {
    backgroundColor: "#191d40",
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    marginTop: 4,
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  orderId: { color: "#ffffff", fontSize: 16, fontWeight: "bold" },
  statutBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statutText: { color: "#fff", fontSize: 11, fontWeight: "bold" },
  orderClient: { color: "#d4af37", fontSize: 14, marginTop: 4 },
  orderTotal: { color: "#ffffff", fontSize: 15, fontWeight: "bold", marginTop: 6 },
  changeStatutButton: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: "#2a5b8b",
    alignItems: "center",
  },
  changeStatutText: { color: "#ffffff", fontWeight: "bold", fontSize: 13 },
  sectionTitle: {
    color: "#d4af37",
    fontSize: 16,
    fontWeight: "bold",
    marginTop: 18,
    marginBottom: 10,
  },
  statCard: {
    backgroundColor: "#191d40",
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statLabel: { color: "#cccccc", fontSize: 13, flex: 1 },
  statValue: { color: "#ffffff", fontSize: 20, fontWeight: "bold" },
  formCard: {
    backgroundColor: "#191d40",
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  input: {
    backgroundColor: "#0c0f2e",
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 8,
    padding: 12,
    color: "#ffffff",
    marginBottom: 10,
    fontSize: 14,
  },
  primaryButton: {
    backgroundColor: "#2a5b8b",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  primaryButtonText: { color: "#ffffff", fontWeight: "bold", fontSize: 14 },
  promoCard: {
    backgroundColor: "#191d40",
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  promoCode: { color: "#d4af37", fontSize: 16, fontWeight: "bold" },
});