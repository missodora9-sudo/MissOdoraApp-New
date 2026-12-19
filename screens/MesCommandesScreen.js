import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Dimensions,
  ImageBackground,
  TextInput,
} from "react-native";
import { useCommandes } from "../context/CommandesContext";
import { useAuth } from "../context/AuthContext";
import { useNavigation, useIsFocused } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "react-native-vector-icons/MaterialIcons";
import BrandButton from "../src/ui/BrandButton";
import { brandConfig } from "../src/ui/theme";
import { useAppTranslation } from "../hooks/useAppTranslation";
import HeaderIcons from "../components/HeaderIcons";
import { SafeAreaView } from "react-native-safe-area-context";
import TopToolbar from "../src/ui/TopToolbar";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import { auth } from "../src/firebaseConfig";
import { API_BASE_URL } from "../src/runtimeConfig";

const { width, height } = Dimensions.get("window");
const SCALE = Math.min(width / 430, height / 900, 0.75);

const BACKGROUND_URL =
  "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/fond10.png";

export default function MesCommandesScreen() {
  const { t, language, i18n } = useAppTranslation();
  const {
    commandes,
    supprimerCommande,
    rechargerCommandes,
    getStatistiquesCommandes,
  } = useCommandes();
  const { user } = useAuth();
  const navigation = useNavigation();
  const isFocused = useIsFocused();

  const [selected, setSelected] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [bgError, setBgError] = useState(false);
  const stats = getStatistiquesCommandes();
  const [searchQuery, setSearchQuery] = useState("");

  const localeMap = {
    fr: "fr-FR",
    en: "en-GB",
    ar: "ar-SA",
    de: "de-DE",
    es: "es-ES",
    it: "it-IT",
    pt: "pt-PT",
    ru: "ru-RU",
    tr: "tr-TR",
    fa: "fa-IR",
    zh: "zh-CN",
  };

  const currentLocale = localeMap[language] || "fr-FR";

  useEffect(() => {
    if (isFocused) handleRechargement();
  }, [isFocused]);

  const handleRechargement = async () => {
    try {
      setRefreshing(true);
      await rechargerCommandes();
    } catch (error) {
      Alert.alert(t("error"), t("reloadOrdersError"));
    } finally {
      setRefreshing(false);
    }
  };

  const getStatusColor = (statut) => {
    const s = (statut || "").toLowerCase();
    if (s.includes("pay")) return "#20c997";
    if (s.includes("attente") || s.includes("pending")) return "#FFD700";
    if (s.includes("expédié") || s.includes("shipped")) return "#4a69bd";
    if (s.includes("livré") || s.includes("delivered")) return "#28a745";
    return "#6c757d";
  };

  const getStatusText = (statut) => {
    const s = (statut || "").toLowerCase();
    if (s.includes("pay")) return t("statusPaid");
    if (s.includes("attente") || s === "en_attente") return t("statusPending");
    if (s.includes("expédié") || s.includes("shipped"))
      return t("statusShipped");
    if (s.includes("livré") || s.includes("delivered"))
      return t("statusDelivered");
    return statut || t("statusUnknown");
  };

  const commandesTriees = (() => {
    const list = Array.isArray(commandes)
      ? commandes.filter((c) => c && c.id)
      : [];

    const guestIdsMigrated = new Set(
      list.map((c) => c.guestOrderId).filter(Boolean),
    );

    const deduped = list.filter((c) => {
      if (guestIdsMigrated.has(c.id)) return false;
      return true;
    });

    return deduped.sort(
      (a, b) => new Date(b.date || 0) - new Date(a.date || 0),
    );
  })();

  const toggleSelect = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleAll = () => {
    if (selected.length === commandesTriees.length) setSelected([]);
    else setSelected(commandesTriees.map((c) => c.id));
  };

  const handleSupprimer = async (id) => {
    const cmd = commandesTriees.find((c) => c.id === id);
    if (!cmd) return;

    Alert.alert(t("deleteOrderTitle"), t("deleteOrderMessage"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("delete"),
        style: "destructive",
        onPress: async () => {
          const success = await supprimerCommande(id);
          if (success) {
            setSelected((prev) => prev.filter((x) => x !== id));
            Alert.alert(t("success"), t("orderDeleted"));
          }
        },
      },
    ]);
  };

  const handleDeleteSelected = async () => {
    if (selected.length === 0) return;

    const commandesSupp = selected
      .map((id) => commandesTriees.find((c) => c.id === id))
      .filter((c) => c !== undefined);

    Alert.alert(
      t("deleteMultipleTitle"),
      t("deleteMultipleMessage", { count: commandesSupp.length }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("deleteAll"),
          style: "destructive",
          onPress: async () => {
            let supprimees = 0;
            let echecs = 0;

            for (const cmd of commandesSupp) {
              const success = await supprimerCommande(cmd.id);

              if (success) {
                supprimees++;
              } else {
                echecs++;
              }
            }

            setSelected([]);

            if (echecs === 0) {
              Alert.alert(
                t("success"),
                t("ordersDeleted", { count: supprimees }),
              );
            } else {
              Alert.alert(
                "Suppression partielle",
                `${supprimees} commande(s) supprimée(s). ${echecs} commande(s) n'ont pas pu être supprimée(s).`,
              );
            }
          },
        },
      ],
    );
  };

  const handlePayerCommande = (commande) => {
    if (!commande || !commande.id) {
      Alert.alert(t("error"), t("invalidOrder"));
      return;
    }

    navigation.navigate("Paiement", {
      commande: {
        ...commande,
        total: commande.total || 0,
        statut: commande.statut || "en_attente",
        articles: commande.articles || [],
      },
    });
  };

  const handleViewOrderDetail = (commande) => {
    navigation.navigate("DetailCommande", {
      commandeId: commande.id,
      commande: commande,
    });
  };

  const handleTelechargerFacture = async (commande) => {
    try {
      if (!commande?.id) {
        Alert.alert(t("error"), t("invalidOrder"));
        return;
      }

      const utilisateur = auth.currentUser;

      if (!utilisateur) {
        Alert.alert(
          t("error"),
          "Vous devez être connecté pour télécharger cette facture.",
        );
        return;
      }

      const token = await utilisateur.getIdToken();

      const url = `${API_BASE_URL}/factures/${encodeURIComponent(commande.id)}/telecharger`;

      const nomCommande = String(commande.id).replace(/[^a-zA-Z0-9_-]/g, "_");

      // La facture peut ne pas être encore prête juste après le paiement
      // (webhook Stripe en cours de traitement, génération Drive en cours).
      // On retente uniquement les statuts HTTP transitoires 409 / 404 / 503.
      const STATUTS_A_REESSAYER = [409, 404, 503];
      const MAX_TENTATIVES = 5;
      const DELAI_MS = 2000;

      let factureUri = null;

      for (let tentative = 1; tentative <= MAX_TENTATIVES; tentative += 1) {
        const uriTentative = `${FileSystem.cacheDirectory}MissOdora-Facture-${nomCommande}-${Date.now()}.pdf`;

        const telechargement = await FileSystem.downloadAsync(
          url,
          uriTentative,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/pdf",
            },
          },
        );

        if (telechargement.status === 200) {
          const informations = await FileSystem.getInfoAsync(
            telechargement.uri,
          );

          if (!informations.exists || informations.size === 0) {
            throw new Error("Le fichier PDF téléchargé est vide.");
          }

          factureUri = telechargement.uri;
          break;
        }

        // Aucune nouvelle tentative pour les erreurs non transitoires.
        if (!STATUTS_A_REESSAYER.includes(telechargement.status)) {
          throw new Error(
            `Téléchargement impossible (${telechargement.status})`,
          );
        }

        if (tentative < MAX_TENTATIVES) {
          await new Promise((resolve) => setTimeout(resolve, DELAI_MS));
        }
      }

      if (!factureUri) {
        throw new Error(
          "La facture officielle n'est pas encore disponible après plusieurs tentatives. Réessayez dans quelques instants.",
        );
      }

      const partageDisponible = await Sharing.isAvailableAsync();

      if (partageDisponible) {
        await Sharing.shareAsync(factureUri, {
          mimeType: "application/pdf",
          dialogTitle: t("invoiceTitle"),
          UTI: "com.adobe.pdf",
        });
      } else {
        Alert.alert(t("success"), t("invoiceGenerated"));
      }
    } catch (error) {
      console.error("[FACTURE MOBILE]", error);
      Alert.alert(t("error"), t("invoiceDownloadError"));
    }
  };

  const renderCommande = ({ item }) => {
    if (!item) return null;
    const isSelectedItem = selected.includes(item.id);
    const payee = (item.statut || "").toLowerCase().includes("pay");
    const enAttente =
      (item.statut || "").toLowerCase().includes("attente") ||
      (item.statut || "").toLowerCase().includes("pending") ||
      (item.statut || "").toLowerCase() === "en_attente";

    return (
      <TouchableOpacity
        style={[styles.commandeItem, isSelectedItem && styles.commandeSelected]}
        activeOpacity={0.9}
        onPress={() => handleViewOrderDetail(item)}
      >
        <TouchableOpacity
          style={styles.checkbox}
          onPress={(e) => {
            e.stopPropagation();
            toggleSelect(item.id);
          }}
        >
          <View
            style={[
              styles.checkboxBox,
              isSelectedItem && styles.checkboxBoxSelected,
            ]}
          >
            {isSelectedItem && (
              <Icon name="check" size={14 * SCALE} color="#0c0f2e" />
            )}
          </View>
        </TouchableOpacity>

        <View style={styles.commandeContent}>
          <View style={styles.commandeHeader}>
            <View>
              <Text style={styles.commandeId}>
                #{item.id ? item.id.slice(-6).toUpperCase() : "N/A"}
              </Text>
              <Text style={styles.commandeDate}>
                {item.date
                  ? new Date(item.date).toLocaleDateString(currentLocale)
                  : t("dateUnknown")}
              </Text>
            </View>
            <View
              style={[
                styles.statutBadge,
                { backgroundColor: getStatusColor(item.statut) + "20" },
              ]}
            >
              <Text
                style={[styles.statut, { color: getStatusColor(item.statut) }]}
              >
                {getStatusText(item.statut)}
              </Text>
            </View>
          </View>

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>{t("total")}:</Text>
            <Text style={styles.commandeTotal}>
              {Number(item.totalTTC ?? item.total ?? 0).toFixed(2)} €
            </Text>
          </View>

          {payee && (
            <View style={styles.paiementInfo}>
              <Icon name="check-circle" size={12 * SCALE} color="#20c997" />
              <Text style={styles.paiementText}>{t("paymentConfirmed")}</Text>
            </View>
          )}

          <View style={styles.boutonsContainer}>
            {enAttente && !payee && (
              <TouchableOpacity
                style={styles.boutonPayer}
                onPress={(e) => {
                  e.stopPropagation();
                  handlePayerCommande(item);
                }}
              >
                <Icon name="payment" size={14 * SCALE} color="#fff" />
                <Text style={styles.boutonPayerTexte}>{t("pay")}</Text>
              </TouchableOpacity>
            )}

            {payee && (
              <TouchableOpacity
                style={styles.boutonFacture}
                onPress={(e) => {
                  e.stopPropagation();
                  handleTelechargerFacture(item);
                }}
              >
                <Icon name="picture-as-pdf" size={14 * SCALE} color="#fff" />
                <Text style={styles.boutonFactureTexte}>
                  {t("invoiceTitle")}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.boutonSupprimer}
              onPress={(e) => {
                e.stopPropagation();
                handleSupprimer(item.id);
              }}
            >
              <Icon name="delete-outline" size={14 * SCALE} color="#fff" />
              <Text style={styles.boutonTexte}>{t("delete")}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.boutonDetail}
              onPress={(e) => {
                e.stopPropagation();
                handleViewOrderDetail(item);
              }}
            >
              <Icon name="visibility" size={14 * SCALE} color="#0c0f2e" />
              <Text style={styles.boutonDetailTexte}>{t("details")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const filteredBySearch = commandesTriees.filter((c) =>
    (c.id || "").toLowerCase().includes(searchQuery.trim().toLowerCase()),
  );

  return (
    <View style={styles.mainContainer}>
      <ImageBackground
        source={{ uri: BACKGROUND_URL }}
        style={styles.backgroundImage}
        resizeMode="cover"
        onError={() => setBgError(true)}
      >
        <LinearGradient
          colors={[
            "rgba(0, 0, 0, 0.08)",
            "rgba(0, 0, 0, 0.12)",
            "rgba(0, 0, 0, 0.18)",
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.gradientOverlay}
        />

        <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
          <TopToolbar navigation={navigation} />

          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
            >
              <Icon name="arrow-back" size={16 * SCALE} color="#FFD700" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>{t("myOrders")}</Text>
            <TouchableOpacity
              style={styles.refreshButton}
              onPress={handleRechargement}
              disabled={refreshing}
            >
              <Icon
                name={refreshing ? "hourglass-empty" : "refresh"}
                size={18 * SCALE}
                color={refreshing ? "#999" : "#FFD700"}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.searchContainer}>
            <View style={styles.searchWrapper}>
              <Icon name="search" size={16 * SCALE} color="#FFD700" />
              <TextInput
                style={styles.searchInput}
                placeholder={t("search")}
                placeholderTextColor="rgba(255, 255, 255, 0.7)"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery("")}>
                  <Icon name="close" size={14 * SCALE} color="#FFD700" />
                </TouchableOpacity>
              )}
            </View>
            <Text style={styles.productCount}>
              {filteredBySearch.length} {t("total")}
            </Text>
          </View>

          {commandesTriees.length > 0 && (
            <>
              <View style={styles.statsContainer}>
                <View style={styles.statCard}>
                  <Text style={styles.statNumber}>{stats.total || 0}</Text>
                  <Text style={styles.statLabel}>{t("total")}</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={[styles.statNumber, { color: "#20c997" }]}>
                    {stats.payees || 0}
                  </Text>
                  <Text style={styles.statLabel}>{t("paid")}</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={[styles.statNumber, { color: "#FFD700" }]}>
                    {stats.enAttente || 0}
                  </Text>
                  <Text style={styles.statLabel}>{t("pending")}</Text>
                </View>
              </View>

              <View style={styles.selectionBar}>
                <TouchableOpacity
                  style={styles.selectAllBtn}
                  onPress={toggleAll}
                >
                  <Icon
                    name={
                      selected.length === commandesTriees.length
                        ? "check-box"
                        : "check-box-outline-blank"
                    }
                    size={18 * SCALE}
                    color="#FFD700"
                  />
                  <Text style={styles.selectAllText}>
                    {selected.length === commandesTriees.length
                      ? t("deselectAll")
                      : t("selectAll")}
                  </Text>
                  {selected.length > 0 && (
                    <Text style={styles.selectedCount}>
                      ({selected.length})
                    </Text>
                  )}
                </TouchableOpacity>

                {selected.length > 0 && (
                  <TouchableOpacity
                    style={styles.deleteSelectedInline}
                    onPress={handleDeleteSelected}
                  >
                    <Icon name="delete" size={17 * SCALE} color="#fff" />
                    <Text style={styles.deleteSelectedInlineText}>
                      {t("delete")} ({selected.length})
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              <FlatList
                data={filteredBySearch}
                keyExtractor={(item) => item.id}
                renderItem={renderCommande}
                contentContainerStyle={styles.listContainer}
                showsVerticalScrollIndicator={false}
                refreshing={refreshing}
                onRefresh={handleRechargement}
                ListFooterComponent={<View style={styles.listFooter} />}
              />
            </>
          )}

          {commandesTriees.length === 0 && (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconContainer}>
                <Icon
                  name="receipt-long"
                  size={40 * SCALE}
                  color="rgba(255, 215, 0, 0.3)"
                />
              </View>
              <Text style={styles.emptyTitle}>{t("noOrders")}</Text>
              <Text style={styles.emptyText}>{t("noOrdersMessage")}</Text>
              {brandConfig.enabled ? (
                <BrandButton
                  title={t("exploreShop")}
                  variant="gold"
                  onPress={() => navigation.navigate("Accueil")}
                  style={styles.explorerButton}
                  left={
                    <Icon name="shopping-cart" size={16 * SCALE} color="#000" />
                  }
                  textStyle={{ color: "#000" }}
                />
              ) : (
                <TouchableOpacity
                  style={styles.explorerButton}
                  onPress={() => navigation.navigate("Accueil")}
                >
                  <LinearGradient
                    colors={["#FFD700", "#DAA520"]}
                    style={styles.explorerButtonGradient}
                  >
                    <Icon name="shopping-cart" size={16 * SCALE} color="#000" />
                    <Text style={styles.explorerButtonText}>
                      {t("exploreShop")}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}
            </View>
          )}
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: "#000000",
  },

  backgroundImage: {
    flex: 1,
    width: "100%",
    height: "100%",
  },

  gradientOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "transparent",
  },

  safeArea: {
    flex: 1,
    backgroundColor: "transparent",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 15 * SCALE,
    paddingHorizontal: 15 * SCALE,
    paddingBottom: 12 * SCALE,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 215, 0, 0.2)",
    backgroundColor: "transparent",
  },
  headerLeftSpacer: {
    width: 36 * SCALE,
  },
  headerTitle: {
    fontSize: 18 * SCALE,
    fontWeight: "800",
    color: "#FFD700",
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
    flex: 1,
    marginLeft: 8,
  },
  headerRightContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6 * SCALE,
  },
  backButton: {
    backgroundColor: "rgba(0, 0, 0, 0.95)",
    borderWidth: 1.5,
    borderColor: "#D4AF37",
    borderRadius: 14,
    minWidth: 22,
    minHeight: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: "center",
    alignItems: "center",
  },

  refreshButton: {
    backgroundColor: "rgba(0, 0, 0, 0.95)",
    borderWidth: 1.5,
    borderColor: "#D4AF37",
    borderRadius: 14,
    minWidth: 22,
    minHeight: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  searchContainer: {
    paddingHorizontal: 15 * SCALE,
    marginTop: 10 * SCALE,
    marginBottom: 8 * SCALE,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8 * SCALE,
    backgroundColor: "rgba(0, 0, 0, 0.35)",
    borderRadius: 12 * SCALE,
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 8 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.2)",
  },
  searchInput: {
    flex: 1,
    color: "#fff",
    fontSize: 14 * SCALE,
  },
  productCount: {
    alignSelf: "flex-end",
    marginTop: 6 * SCALE,
    marginRight: 8 * SCALE,
    fontSize: 12 * SCALE,
    color: "rgba(255, 255, 255, 0.8)",
  },
  statsContainer: {
    flexDirection: "row",
    paddingHorizontal: 15 * SCALE,
    paddingTop: 15 * SCALE,
    paddingBottom: 10 * SCALE,
    gap: 8 * SCALE,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    padding: 12 * SCALE,
    borderRadius: 12 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.2)",
    backdropFilter: "blur(5px)",
  },
  statNumber: {
    fontSize: 20 * SCALE,
    fontWeight: "800",
    color: "#FFD700",
    marginBottom: 4 * SCALE,
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  statLabel: {
    fontSize: 10 * SCALE,
    color: "rgba(255, 255, 255, 0.9)",
    fontWeight: "600",
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  selectionBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 15 * SCALE,
    marginBottom: 8 * SCALE,
    gap: 8 * SCALE,
  },

  selectAllBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8 * SCALE,
    paddingHorizontal: 10 * SCALE,
    paddingVertical: 10 * SCALE,
    backgroundColor: "rgba(255, 215, 0, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.2)",
    borderRadius: 8 * SCALE,
  },

  deleteSelectedInline: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5 * SCALE,
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 11 * SCALE,
    backgroundColor: "#e74c3c",
    borderRadius: 8 * SCALE,
  },

  deleteSelectedInlineText: {
    color: "#fff",
    fontSize: 12 * SCALE,
    fontWeight: "700",
  },
  selectedCount: {
    fontSize: 12 * SCALE,
    color: "#FFD700",
    fontWeight: "600",
    marginLeft: 4 * SCALE,
  },
  listContainer: {
    paddingHorizontal: 12 * SCALE,
    paddingTop: 5 * SCALE,
    paddingBottom: 100 * SCALE,
  },
  listFooter: {
    height: 20 * SCALE,
  },
  commandeItem: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 12 * SCALE,
    padding: 12 * SCALE,
    marginBottom: 10 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.2)",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  commandeSelected: {
    borderWidth: 2,
    borderColor: "#FFD700",
  },
  checkbox: {
    marginRight: 10 * SCALE,
    marginTop: 2 * SCALE,
  },
  checkboxBox: {
    width: 22 * SCALE,
    height: 22 * SCALE,
    borderRadius: 6 * SCALE,
    borderWidth: 2,
    borderColor: "#ccc",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.5)",
  },
  checkboxBoxSelected: {
    backgroundColor: "#FFD700",
    borderColor: "#FFD700",
  },
  commandeContent: {
    flex: 1,
  },
  commandeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8 * SCALE,
  },
  commandeId: {
    fontSize: 14 * SCALE,
    fontWeight: "800",
    color: "#0c0f2e",
    marginBottom: 2 * SCALE,
  },
  commandeDate: {
    fontSize: 11 * SCALE,
    color: "#666",
  },
  statutBadge: {
    paddingHorizontal: 8 * SCALE,
    paddingVertical: 4 * SCALE,
    borderRadius: 8 * SCALE,
  },
  statut: {
    fontSize: 10 * SCALE,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8 * SCALE,
  },
  totalLabel: {
    fontSize: 12 * SCALE,
    color: "#666",
  },
  commandeTotal: {
    fontSize: 16 * SCALE,
    fontWeight: "800",
    color: "#0c0f2e",
  },
  paiementInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6 * SCALE,
    marginBottom: 10 * SCALE,
  },
  paiementText: {
    fontSize: 11 * SCALE,
    color: "#20c997",
    fontWeight: "600",
  },
  boutonsContainer: {
    flexDirection: "row",
    gap: 8 * SCALE,
  },
  boutonPayer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#20c997",
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 8 * SCALE,
    borderRadius: 8 * SCALE,
    flex: 1,
    gap: 6 * SCALE,
  },
  boutonPayerTexte: {
    fontSize: 12 * SCALE,
    color: "#fff",
    fontWeight: "700",
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  boutonFacture: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#e74c3c",
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 8 * SCALE,
    borderRadius: 8 * SCALE,
    flex: 1,
    gap: 6 * SCALE,
  },
  boutonFactureTexte: {
    fontSize: 12 * SCALE,
    color: "#fff",
    fontWeight: "700",
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  boutonSupprimer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ff6b6b",
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 8 * SCALE,
    borderRadius: 8 * SCALE,
    flex: 1,
    gap: 6 * SCALE,
  },
  boutonTexte: {
    fontSize: 12 * SCALE,
    color: "#fff",
    fontWeight: "700",
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  boutonDetail: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 8 * SCALE,
    borderRadius: 8 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.3)",
    flex: 1,
    gap: 6 * SCALE,
  },
  boutonDetailTexte: {
    fontSize: 12 * SCALE,
    color: "#0c0f2e",
    fontWeight: "700",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 30 * SCALE,
  },
  emptyIconContainer: {
    width: 80 * SCALE,
    height: 80 * SCALE,
    borderRadius: 40 * SCALE,
    backgroundColor: "rgba(255, 215, 0, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.3)",
  },
  emptyTitle: {
    fontSize: 18 * SCALE,
    fontWeight: "800",
    color: "#FFD700",
    marginBottom: 8 * SCALE,
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  emptyText: {
    fontSize: 13 * SCALE,
    color: "rgba(255, 255, 255, 0.9)",
    textAlign: "center",
    lineHeight: 18 * SCALE,
    marginBottom: 25 * SCALE,
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  explorerButton: {
    width: "100%",
    borderRadius: 15 * SCALE,
    overflow: "hidden",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  explorerButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12 * SCALE,
    gap: 8 * SCALE,
  },
  explorerButtonText: {
    color: "#0c0f2e",
    fontSize: 13 * SCALE,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
});
