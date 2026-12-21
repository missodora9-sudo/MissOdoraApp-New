// screens/DetailCommandeScreen.js - VERSION SANS LOGS
import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Dimensions,
  RefreshControl,
} from "react-native";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useCommandes } from "../context/CommandesContext";
import Icon from "react-native-vector-icons/MaterialIcons";
import TopToolbar from "../src/ui/TopToolbar";
import { useAppTranslation } from "../hooks/useAppTranslation";
import i18n from "../i18n";
import BrandButton from "../src/ui/BrandButton";
import { brandConfig } from "../src/ui/theme";

const { width, height } = Dimensions.get("window");
const SCALE = Math.min(width / 430, height / 900, 0.85);

export default function DetailCommandeScreen({ route }) {
  const { t } = useAppTranslation();

  const navigation = useNavigation();
  const consultationAdmin = route?.params?.commande?._adminView === true;
  const {
    getCommandeById,
    supprimerArticleDeCommande,
    annulerCommande,
    rechargerCommandes,
  } = useCommandes() || {};

  const [commande, setCommande] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [totaux, setTotaux] = useState({
    sousTotalHT: 0,
    tva: 0,
    reduction: 0,
    totalTTC: 0,
  });

  // ✅ Fonction pour rediriger vers MesCommandes
  const redirectToOrders = useCallback(() => {
    navigation.reset({
      index: 0,
      routes: [{ name: "MesCommandes" }],
    });
  }, [navigation]);

  // ✅ Fonction de chargement de la commande - CORRIGÉE
  const chargerCommande = useCallback(
    async (forceRefresh = false) => {
      const params = route?.params || {};
      const commandeId = params.commandeId || params.commande?.id;

      if (!commandeId && !params.commande) {
        setLoading(false);
        redirectToOrders();
        return;
      }

      try {
        setLoading(true);

        // Si on a l'objet commande complet et pas de force refresh, on l'utilise
        if (params.commande && !forceRefresh) {
          setCommande(params.commande);
          setLoading(false);
          return;
        }

        // Sinon on recharge depuis le contexte
        if (commandeId && getCommandeById) {
          const cmd = await getCommandeById(commandeId);

          if (cmd) {
            setCommande(cmd);
          } else {
            // La commande n'existe plus - redirection silencieuse
            redirectToOrders();
          }
        }
      } catch (error) {
        redirectToOrders();
      } finally {
        setLoading(false);
      }
    },
    [route?.params, getCommandeById, redirectToOrders],
  );

  // ✅ Charger la commande au montage
  useEffect(() => {
    chargerCommande();
  }, [chargerCommande]);

  // ✅ Recharger quand l'écran est focus - CORRIGÉ
  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadData = async () => {
        // Recharger toutes les commandes
        if (rechargerCommandes) {
          await rechargerCommandes();
        }

        // Attendre la mise à jour du contexte
        await new Promise((resolve) => setTimeout(resolve, 300));

        // Recharger la commande spécifique
        if (isActive) {
          await chargerCommande(true);
        }
      };

      loadData();

      return () => {
        isActive = false;
      };
    }, [rechargerCommandes, chargerCommande]),
  );

  // ✅ Fonction de rafraîchissement (pull-to-refresh) - CORRIGÉE
  const onRefresh = useCallback(async () => {
    setRefreshing(true);

    try {
      // Recharger toutes les commandes
      if (rechargerCommandes) {
        await rechargerCommandes();
      }

      // Attendre la mise à jour du contexte
      await new Promise((resolve) => setTimeout(resolve, 300));

      // Recharger la commande spécifique
      await chargerCommande(true);
    } catch (error) {
      // Silence is golden
    } finally {
      setRefreshing(false);
    }
  }, [rechargerCommandes, chargerCommande]);

  // ✅ Calculer les totaux - Franchise en base de TVA
  useEffect(() => {
    if (!commande?.articles?.length) {
      setTotaux({ sousTotalHT: 0, tva: 0, reduction: 0, totalTTC: 0 });
      return;
    }

    const sousTotalHT = commande.articles.reduce(
      (acc, a) =>
        acc + (a.prix || a.price || 0) * (a.quantite || a.quantity || 1),
      0,
    );

    const tva = 0;

    let reduction = 0;
    if (commande.montantReduction && commande.montantReduction > 0) {
      reduction = commande.montantReduction;
    } else if (commande.reductionAppliquee && commande.reductionAppliquee > 0) {
      reduction = sousTotalHT * (commande.reductionAppliquee / 100);
    }

    const totalTTC = sousTotalHT - reduction;

    setTotaux({ sousTotalHT, tva, reduction, totalTTC });
  }, [commande]);

  // ✅ Utilitaires

  const getStatusColor = useCallback((statut) => {
    const s = (statut || "").toLowerCase();
    if (s.includes("pay")) return "#20c997";
    if (s.includes("attente") || s.includes("pending")) return "#FFD700";
    if (s.includes("expédié") || s.includes("shipped")) return "#4a69bd";
    if (s.includes("livré") || s.includes("delivered")) return "#28a745";
    return "#6c757d";
  }, []);

  const getStatusText = useCallback(
    (statut) => {
      const s = (statut || "").toLowerCase();
      if (s.includes("pay")) return t("statusPaid");
      if (s.includes("attente") || s === "en_attente")
        return t("statusPending");
      if (s.includes("expédié") || s.includes("shipped"))
        return t("statusShipped");
      if (s.includes("livré") || s.includes("delivered"))
        return t("statusDelivered");
      return statut || t("statusUnknown");
    },
    [t],
  );

  const formatCurrency = useCallback((amount) => {
    return `${(amount || 0).toFixed(2)} €`;
  }, []);

  const formatDate = useCallback(
    (dateString) => {
      if (!dateString) return t("dateUnknown") || "Date inconnue";

      try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return t("dateUnknown") || "Date inconnue";

        const locale = i18n.language || "fr";
        const browserLocale = locale.replace("_", "-");

        return date.toLocaleDateString(browserLocale, {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
      } catch {
        return t("dateUnknown") || "Date inconnue";
      }
    },
    [t],
  );

  // ✅ Actions
  const handleSupprimerProduit = useCallback(
    (article) => {
      if (!commande || !supprimerArticleDeCommande) return;

      if (commande.articles.length <= 1) {
        Alert.alert(
          t("actionImpossible") || "Action impossible",
          t("cantDeleteOnlyProduct") ||
            "Impossible de supprimer le seul produit",
        );
        return;
      }

      const articleId = article.cartItemId || article.id || article.productId;
      const articleNom =
        article.nom || article.nomAffichage || article.name || t("product");

      Alert.alert(
        t("deleteProductTitle") || "Supprimer le produit",
        t("deleteProductMessage", { productName: articleNom }) ||
          `Supprimer ${articleNom} ?`,
        [
          { text: t("cancel"), style: "cancel" },
          {
            text: t("delete"),
            style: "destructive",
            onPress: async () => {
              const success = await supprimerArticleDeCommande(
                commande.id,
                articleId,
              );
              if (success) {
                await rechargerCommandes();
                await new Promise((resolve) => setTimeout(resolve, 200));
                await chargerCommande(true);
              }
            },
          },
        ],
      );
    },
    [
      commande,
      supprimerArticleDeCommande,
      rechargerCommandes,
      chargerCommande,
      t,
    ],
  );

  const handleAnnulerCommande = useCallback(() => {
    if (!commande || !annulerCommande || consultationAdmin) return;

    Alert.alert(
      t("cancelOrderTitle") || "Annuler la commande",
      t("cancelOrderMessage") || "Voulez-vous annuler cette commande ?",
      [
        { text: t("noKeep") || "Non, garder", style: "cancel" },
        {
          text: t("yesCancel") || "Oui, annuler",
          style: "destructive",
          onPress: async () => {
            const success = await annulerCommande(commande.id);
            if (success) {
              await rechargerCommandes();
              await new Promise((resolve) => setTimeout(resolve, 200));
              await chargerCommande(true);
              Alert.alert(
                t("orderCancelled") || "Commande annulée",
                t("orderCancelledSuccess") || "Commande annulée avec succès",
              );
            }
          },
        },
      ],
    );
  }, [commande, annulerCommande, rechargerCommandes, chargerCommande, t, consultationAdmin]);

  const handlePayer = useCallback(() => {
    if (!commande || consultationAdmin) return;

    navigation.navigate("Paiement", {
      commande: {
        ...commande,
        total: totaux.totalTTC,
        articles: commande.articles || [],
      },
    });
  }, [navigation, commande, totaux, consultationAdmin]);

  // ✅ Vérifier si la commande est en attente
  const isEnAttente = useCallback(() => {
    const statut = (commande?.statut || "").toLowerCase();
    return statut.includes("attente") || statut.includes("pending");
  }, [commande?.statut]);

  // ✅ Rendu article
  const renderArticle = useCallback(
    ({ item }) => {
      const prix = item.prix || item.price || 0;
      const quantite = item.quantite || item.quantity || 1;
      const sousTotal = prix * quantite;

      return (
        <View style={styles.articleCard}>
          <View style={styles.articleHeader}>
            <Text style={styles.articleNom} numberOfLines={2}>
              {item.nom || item.nomAffichage || item.name || t("product")}
            </Text>
            {isEnAttente() && commande?.articles?.length > 1 && (
              <TouchableOpacity onPress={() => handleSupprimerProduit(item)}>
                <Icon name="delete-outline" size={20 * SCALE} color="#ff6b6b" />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.articleInfo}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>{t("unitPrice")}:</Text>
              <Text style={styles.infoValue}>{formatCurrency(prix)}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>{t("quantity")}:</Text>
              <Text style={styles.quantity}>{quantite}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>{t("subtotal")}:</Text>
              <Text style={styles.sousTotal}>{formatCurrency(sousTotal)}</Text>
            </View>
          </View>

          {(item.contenance || item.collection) && (
            <View style={styles.badgesRow}>
              {item.contenance && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.contenance}</Text>
                </View>
              )}
              {item.collection?.includes("DUBAI") && (
                <View style={[styles.badge, styles.dubaiBadge]}>
                  <Icon name="star" size={10 * SCALE} color="#FFD700" />
                  <Text style={styles.badgeText}>{t("collectionDubai")}</Text>
                </View>
              )}
            </View>
          )}
        </View>
      );
    },
    [commande, isEnAttente, handleSupprimerProduit, t, formatCurrency],
  );

  // ✅ État chargement
  if (loading) {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={["#0c0f2e", "#1a1f4e"]}
          style={styles.background}
        />

        <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
          <TopToolbar navigation={navigation} />
          <View style={styles.header}>
            <TouchableOpacity
              onPress={redirectToOrders}
              style={styles.backButton}
            >
              <Icon name="arrow-back" size={24 * SCALE} color="#FFD700" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>{t("orderDetail")}</Text>
            <View style={{ width: 36 * SCALE }} />
          </View>

          <View style={styles.loadingContainer}>
            <Icon
              name="hourglass-empty"
              size={40 * SCALE}
              color="rgba(255, 215, 0, 0.3)"
            />
            <Text style={styles.loadingText}>
              {t("loadingOrder") || "Chargement..."}
            </Text>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  if (!commande) {
    return null; // Ne rien afficher, la redirection va avoir lieu
  }

  const articles = commande.articles || [];

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={["#0c0f2e", "#1a1f4e"]}
        style={styles.background}
      />

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <TopToolbar navigation={navigation} />
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Icon name="arrow-back" size={24 * SCALE} color="#FFD700" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t("orderDetail")}</Text>
          <View style={{ width: 36 * SCALE }} />
        </View>

        <FlatList
          data={[{ key: "content" }]}
          renderItem={() => (
            <View style={styles.content}>
              {/* Carte d'information */}
              <View style={styles.infoCard}>
                <View style={styles.infoHeader}>
                  <Text style={styles.orderId}>
                    #
                    {commande.id
                      ? commande.id.slice(-6).toUpperCase()
                      : "XXXXXX"}
                  </Text>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor: getStatusColor(commande.statut) + "20",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.status,
                        { color: getStatusColor(commande.statut) },
                      ]}
                    >
                      {getStatusText(commande.statut)}
                    </Text>
                  </View>
                </View>

                <View style={styles.infoDetails}>
                  <View style={styles.detailRow}>
                    <Icon
                      name="calendar-today"
                      size={14 * SCALE}
                      color="#666"
                    />
                    <Text style={styles.detailLabel}>{t("date")}:</Text>
                    <Text style={styles.detailValue}>
                      {formatDate(
                        commande.date ||
                          commande.dateCreation ||
                          commande.dateMaj,
                      )}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Section produits */}
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {t("products", { count: articles.length }) || "Produits"}
                </Text>
              </View>

              {articles.length > 0 ? (
                <FlatList
                  data={articles}
                  keyExtractor={(item, index) =>
                    `article_${item.cartItemId || item.id || "item"}_${item.contenance || "std"}_${index}`
                  }
                  renderItem={renderArticle}
                  scrollEnabled={false}
                  contentContainerStyle={styles.articlesList}
                />
              ) : (
                <View style={styles.emptyArticles}>
                  <Icon
                    name="remove-shopping-cart"
                    size={30 * SCALE}
                    color="#ccc"
                  />
                  <Text style={styles.emptyArticlesText}>
                    {t("noProductsInOrder") || "Aucun produit"}
                  </Text>
                </View>
              )}

              {/* Récapitulatif */}
              <View style={styles.totalCard}>
                <Text style={styles.totalTitle}>
                  {t("summary") || "Récapitulatif"}
                </Text>

                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>TVA</Text>
                  <Text style={styles.totalValue}>0,00 €</Text>
                </View>

                <Text style={styles.mentionTVA}>
                  TVA non applicable, article 293 B du CGI
                </Text>

                {totaux.reduction > 0 && (
                  <View style={styles.totalRow}>
                    <Text style={[styles.totalLabel, styles.discountLabel]}>
                      {commande.reductionAppliquee
                        ? t("discount", {
                            rate: commande.reductionAppliquee,
                          }) || `Réduction ${commande.reductionAppliquee}%`
                        : t("discountAmount") || "Réduction"}
                    </Text>
                    <Text style={[styles.totalValue, styles.discountValue]}>
                      -{formatCurrency(totaux.reduction)}
                    </Text>
                  </View>
                )}

                <View style={styles.separator} />

                <View style={styles.totalRow}>
                  <Text style={styles.finalLabel}>Total à payer</Text>
                  <Text style={styles.finalValue}>
                    {formatCurrency(totaux.totalTTC)}
                  </Text>
                </View>
              </View>

              {isEnAttente() && articles.length > 0 && !consultationAdmin && (
                <View style={styles.actions}>
                  {brandConfig.enabled ? (
                    <>
                      <BrandButton
                        title={t("payNow") || "Payer"}
                        variant="gold"
                        onPress={handlePayer}
                        style={styles.payButton}
                        left={
                          <Icon name="payment" size={18 * SCALE} color="#000" />
                        }
                        textStyle={{ color: "#000" }}
                      />
                      <BrandButton
                        title={t("cancelOrder") || "Annuler"}
                        variant="blue"
                        onPress={handleAnnulerCommande}
                        style={styles.cancelButton}
                        left={
                          <Icon
                            name="cancel"
                            size={18 * SCALE}
                            color="#FFD700"
                          />
                        }
                        textStyle={{ color: "#FFD700" }}
                      />
                    </>
                  ) : (
                    <>
                      <TouchableOpacity
                        style={styles.payButton}
                        onPress={handlePayer}
                      >
                        <LinearGradient
                          colors={["#28a745", "#20c997"]}
                          style={styles.buttonGradient}
                        >
                          <Icon name="payment" size={18 * SCALE} color="#fff" />
                          <Text style={styles.buttonText}>
                            {t("payNow") || "Payer"}
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.cancelButton}
                        onPress={handleAnnulerCommande}
                      >
                        <LinearGradient
                          colors={["#ff6b6b", "#ff8e8e"]}
                          style={styles.buttonGradient}
                        >
                          <Icon name="cancel" size={18 * SCALE} color="#fff" />
                          <Text style={styles.buttonText}>
                            {t("cancelOrder") || "Annuler"}
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              )}
            </View>
          )}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={["#FFD700"]}
              tintColor="#FFD700"
              title={t("refreshing") || "Rafraîchissement..."}
              titleColor="#FFD700"
            />
          }
        />
      </SafeAreaView>
    </View>
  );
}

/* ===================== STYLES ===================== */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0c0f2e",
  },

  safeArea: {
    flex: 1,
    backgroundColor: "transparent",
  },

  background: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 15 * SCALE,
    paddingHorizontal: 15 * SCALE,
    paddingBottom: 12 * SCALE,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 215, 0, 0.1)",
  },
  backButton: {
    width: 36 * SCALE,
    height: 36 * SCALE,
    alignItems: "center",
    justifyContent: "center",
  },
  headerRightSpacer: {
    width: 36 * SCALE,
  },
  headerTitle: {
    fontSize: 18 * SCALE,
    fontWeight: "800",
    color: "#FFD700",
    textAlign: "center",
    flex: 1,
    marginLeft: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontSize: 14 * SCALE,
    color: "#FFD700",
    fontWeight: "600",
    marginTop: 12 * SCALE,
  },
  listContainer: {
    paddingBottom: 20 * SCALE,
  },
  content: {
    paddingHorizontal: 12 * SCALE,
    paddingTop: 15 * SCALE,
  },
  infoCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 12 * SCALE,
    padding: 15 * SCALE,
    marginBottom: 15 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(12, 15, 46, 0.1)",
  },
  infoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12 * SCALE,
  },
  orderId: {
    fontSize: 16 * SCALE,
    fontWeight: "800",
    color: "#0c0f2e",
  },
  statusBadge: {
    paddingHorizontal: 10 * SCALE,
    paddingVertical: 5 * SCALE,
    borderRadius: 10 * SCALE,
  },
  status: {
    fontSize: 11 * SCALE,
    fontWeight: "700",
  },
  infoDetails: {
    gap: 8 * SCALE,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8 * SCALE,
  },
  detailLabel: {
    fontSize: 12 * SCALE,
    color: "#666",
    fontWeight: "600",
    minWidth: 40 * SCALE,
  },
  detailValue: {
    fontSize: 12 * SCALE,
    color: "#333",
    flex: 1,
  },
  sectionHeader: {
    marginBottom: 12 * SCALE,
  },
  sectionTitle: {
    fontSize: 16 * SCALE,
    fontWeight: "800",
    color: "#FFD700",
  },
  articlesList: {
    gap: 10 * SCALE,
    marginBottom: 15 * SCALE,
  },
  articleCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 12 * SCALE,
    padding: 12 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(12, 15, 46, 0.1)",
  },
  articleHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10 * SCALE,
  },
  articleNom: {
    fontSize: 14 * SCALE,
    fontWeight: "700",
    color: "#0c0f2e",
    flex: 1,
    marginRight: 10 * SCALE,
    lineHeight: 18 * SCALE,
  },
  articleInfo: {
    gap: 6 * SCALE,
    marginBottom: 10 * SCALE,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  infoLabel: {
    fontSize: 12 * SCALE,
    color: "#666",
  },
  infoValue: {
    fontSize: 12 * SCALE,
    fontWeight: "600",
    color: "#333",
  },
  quantity: {
    fontSize: 12 * SCALE,
    fontWeight: "700",
    color: "#0c0f2e",
  },
  sousTotal: {
    fontSize: 14 * SCALE,
    fontWeight: "800",
    color: "#28a745",
  },
  badgesRow: {
    flexDirection: "row",
    gap: 8 * SCALE,
    flexWrap: "wrap",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(12, 15, 46, 0.05)",
    paddingHorizontal: 8 * SCALE,
    paddingVertical: 4 * SCALE,
    borderRadius: 8 * SCALE,
    gap: 4 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(12, 15, 46, 0.1)",
  },
  dubaiBadge: {
    backgroundColor: "rgba(255, 215, 0, 0.1)",
    borderColor: "rgba(255, 215, 0, 0.2)",
  },
  badgeText: {
    fontSize: 9 * SCALE,
    fontWeight: "700",
    color: "#0c0f2e",
  },
  emptyArticles: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 12 * SCALE,
    padding: 25 * SCALE,
    alignItems: "center",
    marginBottom: 15 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(12, 15, 46, 0.1)",
  },
  emptyArticlesText: {
    fontSize: 13 * SCALE,
    color: "#999",
    fontWeight: "600",
    marginTop: 8 * SCALE,
    textAlign: "center",
  },
  totalCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 12 * SCALE,
    padding: 15 * SCALE,
    marginBottom: 15 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(12, 15, 46, 0.1)",
  },
  mentionTVA: {
    fontSize: 10 * SCALE,
    color: "#666",
    fontStyle: "italic",
    marginBottom: 10 * SCALE,
  },
  totalTitle: {
    fontSize: 15 * SCALE,
    fontWeight: "800",
    color: "#0c0f2e",
    marginBottom: 12 * SCALE,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8 * SCALE,
  },
  totalLabel: {
    fontSize: 12 * SCALE,
    color: "#666",
  },
  discountLabel: {
    color: "#28a745",
    fontWeight: "700",
  },
  totalValue: {
    fontSize: 12 * SCALE,
    fontWeight: "600",
    color: "#333",
  },
  discountValue: {
    color: "#28a745",
    fontWeight: "700",
  },
  separator: {
    height: 1,
    backgroundColor: "#eee",
    marginVertical: 10 * SCALE,
  },
  finalLabel: {
    fontSize: 14 * SCALE,
    fontWeight: "800",
    color: "#0c0f2e",
  },
  finalValue: {
    fontSize: 16 * SCALE,
    fontWeight: "800",
    color: "#28a745",
  },
  actions: {
    gap: 10 * SCALE,
  },
  payButton: {
    borderRadius: 12 * SCALE,
    overflow: "hidden",
  },
  cancelButton: {
    borderRadius: 12 * SCALE,
    overflow: "hidden",
  },
  buttonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8 * SCALE,
    paddingVertical: 14 * SCALE,
  },
  buttonText: {
    fontSize: 14 * SCALE,
    fontWeight: "800",
    color: "#fff",
    letterSpacing: 0.5,
  },
});
