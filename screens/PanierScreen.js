import React from "react";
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
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { usePanier } from "../context/PanierContext";
import {
  identifiantProduitDisponibilite,
  useDisponibilite,
} from "../context/DisponibiliteContext";
import {
  cleStockFlash,
  messageStockInsuffisant,
  quantiteFlashDansListe,
  useStockFlash,
} from "../context/StockFlashContext";
import { useCommandes } from "../context/CommandesContext";
import { decisionCommanderCommandeExistante } from "../context/reservationCommandeFlash";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useAuth } from "../context/AuthContext";
import { useAppTranslation } from "../hooks/useAppTranslation";
import Icon from "react-native-vector-icons/MaterialIcons";
import BrandButton from "../src/ui/BrandButton";
import TopToolbar from "../src/ui/TopToolbar";
import { brandConfig } from "../src/ui/theme";

const { width, height } = Dimensions.get("window");
const SCALE = Math.min(width / 430, height / 900, 0.75);

function genererCleUniqueArticle(article) {
  const productId = article.productId || article.id || "";
  const contenance = article.contenance || "std";
  const collection = article.collection || "";
  const estVenteFlash = article.estVenteFlash ? "flash" : "normal";
  const flashId = article.estVenteFlash
    ? article.flashId || "flash-sans-id"
    : "";
  const reductionAppliquee = article.reductionAppliquee || 0;
  const base = `${productId}_${contenance}_${collection}_${estVenteFlash}_${flashId}_${reductionAppliquee}`;
  if (article.estVenteFlash !== true) return base;
  const campaignId =
    typeof article.campaignId === "string" && article.campaignId.trim() !== ""
      ? article.campaignId.trim()
      : "flash-sans-campagne";
  return `${base}_${campaignId}`;
}

function controlerQuotaListe(articles, carte) {
  const messages = [];
  const vus = new Set();
  for (const item of articles || []) {
    if (item?.estVenteFlash !== true) continue;
    const cle = cleStockFlash(item);
    if (!cle) return { ok: false, inconnu: true };
    if (vus.has(cle)) continue;
    vus.add(cle);
    const reste = Object.prototype.hasOwnProperty.call(carte || {}, cle)
      ? carte[cle]
      : 0;
    if (!Number.isSafeInteger(reste) || reste < 0) {
      return { ok: false, inconnu: true };
    }
    const demande = quantiteFlashDansListe(articles, item);
    if (demande > reste) {
      messages.push(messageStockInsuffisant(item, reste));
    }
  }
  if (messages.length > 0) return { ok: false, messages };
  return { ok: true };
}

function messageErreurEnregistrementCommande(error) {
  const code = error?.code;
  const message =
    typeof error?.message === "string" ? error.message.trim() : "";
  if (
    (code === "CAMPAGNE_FLASH_REQUISE" ||
      code === "CAMPAGNES_FLASH_MULTIPLES") &&
    message &&
    !message.startsWith("{") &&
    !message.startsWith("[")
  ) {
    return message;
  }
  return "Une erreur est survenue pendant l'enregistrement. Ton panier est conservé. Tu peux réessayer.";
}

const BACKGROUND_URL =
  "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/fond1a.png";

export default function PanierScreen() {
  const { t } = useAppTranslation();
  const {
    panier,
    total,
    viderPanier,
    incrementQuantity,
    decrementQuantity,
    supprimerDuPanier,
  } = usePanier();
  const { rafraichir, statutProduit, messageBlocage } = useDisponibilite();
  const {
    rafraichir: rafraichirStockFlash,
    resteLigne,
    erreur: erreurStockFlash,
  } = useStockFlash();
  const {
    ajouterCommande,
    mettreAJourCommande,
    getCommandesEnAttente,
    lireCommandeCanonique,
  } = useCommandes();
  const navigation = useNavigation();

  const { user, isGuest } = useAuth();

  const [searchQuery, setSearchQuery] = React.useState("");

  useFocusEffect(
    React.useCallback(() => {
      rafraichir();
      rafraichirStockFlash();
    }, [rafraichir, rafraichirStockFlash]),
  );

  const fusionnerArticles = (articlesExistants, nouveauxArticles) => {
    let articlesFusionnes = [...articlesExistants];

    for (const nouvelArticle of nouveauxArticles) {
      const cleNouvelArticle = genererCleUniqueArticle(nouvelArticle);

      const indexExistant = articlesFusionnes.findIndex((a) => {
        const cleExistante = genererCleUniqueArticle(a);
        return cleExistante === cleNouvelArticle;
      });

      if (indexExistant !== -1) {
        articlesFusionnes[indexExistant] = {
          ...articlesFusionnes[indexExistant],
          quantite:
            (articlesFusionnes[indexExistant].quantite || 1) +
            (nouvelArticle.quantite || 1),
          cartItemId: articlesFusionnes[indexExistant].cartItemId,
        };
      } else {
        articlesFusionnes.push({
          ...nouvelArticle,
          cartItemId: cleNouvelArticle,
          quantite: nouvelArticle.quantite || 1,
        });
      }
    }

    return articlesFusionnes;
  };

  const handleCommander = async () => {
    if (!panier || panier.length === 0) {
      Alert.alert(t("emptyCart"), t("emptyCartMessage"), [
        {
          text: t("exploreCollections"),
          onPress: () => navigation.navigate("Marques"),
        },
      ]);
      return;
    }

    let commandeActive = null;

    try {
      const commandesEnAttente = getCommandesEnAttente() || [];

      commandeActive = commandesEnAttente.find((c) => {
        // Invité : reprendre uniquement ses commandes temporaires.
        if (isGuest || !user?.uid) {
          return c.temp === true && !c.userId;
        }

        // Client connecté : reprendre uniquement ses propres commandes.
        return c.userId === user.uid && c.temp !== true;
      });

      if (commandeActive) {
        const lectureCanonique = await lireCommandeCanonique(commandeActive.id);
        if (!lectureCanonique?.ok) {
          Alert.alert(
            "Réservation flash non confirmée",
            "Le statut réel de la commande en attente n'a pas pu être vérifié. La commande n'a pas été modifiée et le panier est conservé.",
          );
          return;
        }
        commandeActive = {
          ...commandeActive,
          ...lectureCanonique.commande,
          articles: Array.isArray(lectureCanonique.commande?.articles)
            ? lectureCanonique.commande.articles
            : commandeActive.articles,
        };
        const decisionCommande = decisionCommanderCommandeExistante(commandeActive);
        if (decisionCommande === "echec_sur") {
          Alert.alert(
            "Réservation flash non confirmée",
            "Le statut de réservation de la commande en attente est incomplet. La commande n'a pas été modifiée et le panier est conservé.",
          );
          return;
        }
        if (decisionCommande === "reprendre_sans_fusion") {
          Alert.alert(
            "Paiement déjà engagé",
            "Cette commande a déjà réservé son quota. Elle n'a pas été modifiée et le panier est conservé. Tu peux reprendre le paiement existant.",
            [
              {
                text: t("continueShopping"),
                style: "cancel",
              },
              {
                text: t("payNow"),
                onPress: () => {
                  navigation.navigate("Paiement", {
                    commande: commandeActive,
                  });
                },
              },
            ],
          );
          return;
        }
      }
    } catch (error) {
      console.error("Erreur lors de la vérification de la commande en attente :", error);
      Alert.alert(
        "Réservation flash non confirmée",
        "Le statut réel de la commande en attente n'a pas pu être vérifié. La commande n'a pas été modifiée et le panier est conservé.",
      );
      return;
    }

    const disponibiliteConfirmee = await rafraichir();
    if (!disponibiliteConfirmee?.ok) {
      Alert.alert(
        "Disponibilité non confirmée",
        "La disponibilité des produits n'a pas pu être vérifiée. La commande n'a pas été créée.",
      );
      return;
    }
    const articleBloque = (panier || []).find((item) => {
      const productId = identifiantProduitDisponibilite(item);
      return disponibiliteConfirmee.carte[productId] !== true;
    });
    if (articleBloque) {
      const productId = identifiantProduitDisponibilite(articleBloque);
      Alert.alert(
        "Produit indisponible",
        `${articleBloque.nom || "Un article"} : ${
          disponibiliteConfirmee.carte[productId] === false
            ? "ce produit est actuellement indisponible."
            : messageBlocage(productId)
        } La ligne reste dans le panier.`,
      );
      return;
    }

    try {
      const articlesPanier = panier.map((item) => ({
        ...item,
        productId: item.productId || String(item.id).replace(/-\d+ml$/i, ""),
        prix: item.prix ?? 0,
        quantite: item.quantite ?? 1,
        cartItemId: item.cartItemId || genererCleUniqueArticle(item),
      }));

      // Vérifier uniquement les nouveaux articles du panier.
      const articleSansContenance = articlesPanier.find(
        (item) =>
          typeof item.contenance !== "string" || item.contenance.trim() === "",
      );

      if (articleSansContenance) {
        const nomArticle =
          articleSansContenance.nom ||
          articleSansContenance.name ||
          articleSansContenance.productId ||
          articleSansContenance.id ||
          "Un article";

        Alert.alert(
          "Contenance manquante",
          `La contenance de "${nomArticle}" est manquante. Retire cet article du panier ou corrige sa fiche avant de continuer.`,
        );
        return;
      }

      const articlesAControler = commandeActive
        ? fusionnerArticles(commandeActive.articles || [], articlesPanier)
        : articlesPanier;
      const articlesFlash = articlesAControler.filter(
        (item) => item?.estVenteFlash === true,
      );
      if (articlesFlash.length > 0) {
        const stockFlashConfirme = await rafraichirStockFlash();
        if (!stockFlashConfirme?.ok) {
          Alert.alert(
            "Stock flash non confirmé",
            erreurStockFlash ||
              "Le stock des ventes flash n'a pas pu être vérifié. La commande n'a pas été créée.",
          );
          return;
        }
        const controleQuota = controlerQuotaListe(
          articlesAControler,
          stockFlashConfirme.carte,
        );
        if (!controleQuota.ok) {
          Alert.alert(
            controleQuota.inconnu ? "Stock flash non confirmé" : "Stock insuffisant",
            controleQuota.inconnu
              ? "Le stock restant d'une vente flash n'a pas pu être confirmé. La commande n'a pas été créée et le panier est conservé."
              : `${controleQuota.messages.join("\n\n")} Le panier est conservé.`,
          );
          return;
        }
      }

      if (commandeActive) {
        const articlesCommande = Array.isArray(commandeActive.articles)
          ? commandeActive.articles
          : [];
        const produitsBloquants = [];
        const idsVus = new Set();
        for (const item of [...articlesPanier, ...articlesCommande]) {
          const productId = identifiantProduitDisponibilite(item);
          if (!productId || idsVus.has(productId)) continue;
          idsVus.add(productId);
          if (disponibiliteConfirmee.carte[productId] !== true) {
            produitsBloquants.push(item.nom || productId);
          }
        }
        if (produitsBloquants.length > 0) {
          Alert.alert(
            "Produit indisponible",
            `${produitsBloquants.join(", ")} : achat impossible pour le moment. La commande en attente n'a pas été modifiée et le panier est conservé.`,
          );
          return;
        }

        const articlesFusionnes = fusionnerArticles(
          commandeActive.articles || [],
          articlesPanier,
        );

        const nouveauTotal = articlesFusionnes.reduce(
          (sum, item) => sum + (item.prix ?? 0) * (item.quantite ?? 1),
          0,
        );

        const miseAJourReussie = await mettreAJourCommande(commandeActive.id, {
          articles: articlesFusionnes,
          total: nouveauTotal,
        });

        if (miseAJourReussie !== true) {
          Alert.alert(
            "Commande non enregistrée",
            "La mise à jour de ta commande a échoué. Ton panier est conservé.",
          );
          return;
        }

        commandeActive = {
          ...commandeActive,
          articles: articlesFusionnes,
          total: nouveauTotal,
        };
      } else {
        const articlesFusionnes = fusionnerArticles([], articlesPanier);

        const nouvelleCommande = {
          id: `DUBAI-CMD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          date: new Date().toISOString(),
          articles: articlesFusionnes,
          total: articlesFusionnes.reduce(
            (sum, item) => sum + (item.prix ?? 0) * (item.quantite ?? 1),
            0,
          ),
          statut: "en_attente",
          adresseLivraison: {
            adresse: t("notSpecified"),
            codePostal: "",
            ville: "",
          },
          provenance: t("appName"),
        };

        const commandeEnregistree = await ajouterCommande(nouvelleCommande);

        if (!commandeEnregistree) {
          Alert.alert(
            "Commande non enregistrée",
            "La création de ta commande a échoué. Ton panier est conservé.",
          );
          return;
        }

        commandeActive = commandeEnregistree;
      }
    } catch (error) {
      console.error("Erreur lors de l'enregistrement de la commande :", error);

      Alert.alert(
        "Commande non enregistrée",
        messageErreurEnregistrementCommande(error),
      );
      return;
    }

    // Le panier est vidé uniquement après confirmation de l'enregistrement.
    viderPanier();

    Alert.alert(
      t("orderRegistered"),
      t("orderRegisteredMessage"),
      [
        {
          text: t("continueShopping"),
          onPress: () => navigation.navigate("Accueil"),
          style: "cancel",
        },
        {
          text: t("payNow"),
          onPress: () => {
            navigation.navigate("Paiement", {
              commande: commandeActive,
            });
          },
        },
      ],
      { cancelable: false },
    );
  };

  const handleIncrement = (item) => {
    if (!item?.id || !item?.contenance) return;
    incrementQuantity(
      item.id,
      item.contenance,
      item.collection,
      item.estVenteFlash,
      item.flashId,
      item.campaignId,
    );
  };

  const incrementFlashBloque = (item) => {
    if (item?.estVenteFlash !== true) return false;
    const reste = resteLigne(item);
    if (!Number.isSafeInteger(reste)) return true;
    return quantiteFlashDansListe(panier, item) >= reste;
  };

  const handleDecrement = (item) => {
    if (!item?.id || !item?.contenance) return;
    decrementQuantity(
      item.id,
      item.contenance,
      item.collection,
      item.estVenteFlash,
      item.flashId,
      item.campaignId,
    );
  };

  const handleSupprimerArticle = (item) => {
    Alert.alert(
      t("removeFromCart") || "🗑️ Supprimer du panier",
      t("removeFromCartMessage") ||
        `Voulez-vous supprimer "${getNomAffichage(item)}" du panier ?`,
      [
        { text: t("cancel") || "Annuler", style: "cancel" },
        {
          text: t("delete") || "Supprimer",
          style: "destructive",
          onPress: () => {
            supprimerDuPanier(
              item.id,
              item.contenance,
              item.collection,
              item.estVenteFlash,
              item.flashId,
              item.campaignId,
            );
          },
        },
      ],
    );
  };

  const getNomAffichage = (item) =>
    item.nomComplet ??
    (item.contenance ? `${item.nom} - ${item.contenance}` : item.nom);

  const filteredPanier = panier.filter((p) =>
    (p.nom || "").toLowerCase().includes(searchQuery.trim().toLowerCase()),
  );

  const hasItems = panier && panier.length > 0;

  const renderItem = ({ item }) => {
    const contenance =
      typeof item.contenance === "string" && item.contenance.trim() !== ""
        ? item.contenance.trim()
        : "Non renseignée";
    const sousTotal = ((item.prix ?? 0) * (item.quantite ?? 0)).toFixed(2);

    return (
      <View style={styles.itemCard}>
        <View style={styles.itemTopRow}>
          <View style={styles.itemMainInfos}>
            <Text style={styles.nomProduit} numberOfLines={2}>
              {getNomAffichage(item)}
            </Text>

            <View style={styles.metaRow}>
              <View style={styles.contenanceBadge}>
                <Text style={styles.contenanceText}>{contenance}</Text>
              </View>

              <View style={styles.collectionBadge}>
                <Text style={styles.collectionText}>
                  {item.collection
                    ? item.collection.replace("DE DUBAI", "").trim()
                    : "DUBAI"}
                </Text>
              </View>
            </View>

            <Text style={styles.typeProduit}>
              {item.type || t("perfumeDubai")}
            </Text>
            {statutProduit(identifiantProduitDisponibilite(item)) !==
              "disponible" && (
              <Text style={{ color: "#FFD700", fontSize: 12, marginTop: 4 }}>
                {statutProduit(identifiantProduitDisponibilite(item)) ===
                "indisponible"
                  ? "Indisponible — cet article ne peut pas être acheté."
                  : "Disponibilité non confirmée — achat bloqué."}
              </Text>
            )}
          </View>

          <View style={styles.priceBox}>
            <Text style={styles.prixUnitaire}>
              {(item.prix ?? 0).toFixed(2)} €
            </Text>
            <Text style={styles.priceMiniLabel}>{t("unitPrice")}</Text>
          </View>
        </View>

        <View style={styles.itemBottomRow}>
          <View style={styles.quantityControls}>
            <TouchableOpacity
              style={[
                styles.qtyButton,
                item.quantite <= 1 && styles.qtyButtonDisabled,
              ]}
              onPress={() => handleDecrement(item)}
              disabled={item.quantite <= 1}
            >
              <Text style={styles.qtyText}>−</Text>
            </TouchableOpacity>

            <View style={styles.qtyDisplay}>
              <Text style={styles.qtyValue}>{item.quantite}</Text>
            </View>

            <TouchableOpacity
              style={[
                styles.qtyButton,
                (statutProduit(identifiantProduitDisponibilite(item)) !==
                  "disponible" ||
                  incrementFlashBloque(item)) &&
                  styles.qtyButtonDisabled,
              ]}
              onPress={() => handleIncrement(item)}
              disabled={
                statutProduit(identifiantProduitDisponibilite(item)) !==
                  "disponible" || incrementFlashBloque(item)
              }
            >
              <Text style={styles.qtyText}>+</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.rightActions}>
            <Text style={styles.sousTotal}>{sousTotal} €</Text>

            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => handleSupprimerArticle(item)}
            >
              <Icon name="delete-outline" size={16 * SCALE} color="#ff6b6b" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.stockRow}>
          <Text style={styles.stockDisponible}>✅ {t("unlimitedStock")}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.mainContainer}>
      <ImageBackground
        source={{ uri: BACKGROUND_URL }}
        style={styles.backgroundImage}
        resizeMode="cover"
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
              <Icon name="arrow-back" size={26 * SCALE} color="#FFD700" />
            </TouchableOpacity>

            <Text style={styles.titre}>
              <Text style={{ color: "#FFD700" }}>🛒 </Text>
              {t("myCart")}
            </Text>
          </View>

          {!hasItems ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>🏺</Text>
              <Text style={styles.emptyTitle}>{t("emptyCart")}</Text>
              <Text style={styles.emptyText}>{t("emptyCartMessage")}</Text>
              <BrandButton
                title={t("exploreCollections")}
                variant="gold"
                onPress={() => navigation.navigate("Marques")}
                style={styles.explorerButton}
              />
            </View>
          ) : (
            <View style={styles.contentArea}>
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
                  {filteredPanier.length} {t("items", { count: panier.length })}
                </Text>
              </View>

              <FlatList
                data={filteredPanier}
                renderItem={renderItem}
                keyExtractor={(item) => genererCleUniqueArticle(item)}
                style={styles.list}
                contentContainerStyle={styles.listContainer}
                showsVerticalScrollIndicator={false}
                ListFooterComponent={<View style={{ height: 12 * SCALE }} />}
              />

              <View style={styles.summaryPanel}>
                <LinearGradient
                  colors={[
                    "rgba(12, 15, 46, 0.90)",
                    "rgba(12, 36, 97, 0.88)",
                  ]}
                  style={styles.summaryCard}
                >
                  <View style={styles.summaryHeaderRow}>
                    <Text style={styles.summaryTitle}>{t("orderSummary")}</Text>
                  </View>

                  <View style={styles.summaryLine}>
                    <Text style={styles.summaryLabel}>
                      {t("items", { count: panier.length })}
                    </Text>
                    <Text style={styles.summaryValue}>
                      {filteredPanier.length}
                    </Text>
                  </View>

                  <View style={styles.summaryLine}>
                    <Text style={styles.summaryLabel}>{t("delivery")}</Text>
                    <Text style={styles.summaryValueGreen}>
                      {t("freeDelivery")}
                    </Text>
                  </View>

                  <View style={styles.separator} />

                  <View style={styles.summaryTotalRow}>
                    <Text style={styles.summaryTotalLabel}>{t("total")}</Text>
                    <Text style={styles.summaryTotal}>
                      {total.toFixed(2)} €
                    </Text>
                  </View>

                  <View style={styles.actionButtons}>
                    {brandConfig.enabled ? (
                      <>
                        <BrandButton
                          title={t("validateOrder")}
                          variant="gold"
                          onPress={handleCommander}
                          left={
                            <Icon
                              name="lock"
                              size={16 * SCALE}
                              color="#0C0F2E"
                            />
                          }
                          style={styles.commanderButton}
                          textStyle={styles.commanderButtonBrandText}
                        />

                        <TouchableOpacity
                          style={styles.continueButton}
                          onPress={() => navigation.navigate("Marques")}
                          activeOpacity={0.9}
                        >
                          <LinearGradient
                            colors={["#080808", "#292929"]}
                            style={styles.continueButtonGradient}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                          >
                            <Text style={styles.continueButtonText}>
                              ↻ {t("continueShopping")}
                            </Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      </>
                    ) : (
                      <>
                        <TouchableOpacity
                          style={styles.commanderButton}
                          onPress={handleCommander}
                        >
                          <LinearGradient
                            colors={["#FFD700", "#D4AF37"]}
                            style={styles.commanderButtonGradient}
                          >
                            <Icon
                              name="lock"
                              size={16 * SCALE}
                              color="#0C0F2E"
                              style={styles.commanderButtonIcon}
                            />
                            <Text style={styles.commanderButtonText}>
                              {t("validateOrder")}
                            </Text>
                          </LinearGradient>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.continueButton}
                          onPress={() => navigation.navigate("Marques")}
                          activeOpacity={0.9}
                        >
                          <LinearGradient
                            colors={["#080808", "#292929"]}
                            style={styles.continueButtonGradient}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                          >
                            <Text style={styles.continueButtonText}>
                              ↻ {t("continueShopping")}
                            </Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </LinearGradient>
              </View>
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
    backgroundColor: "#0c2461",
  },
  safeArea: {
    flex: 1,
    backgroundColor: "transparent",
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
  },

  header: {
    paddingTop: 14 * SCALE,
    paddingBottom: 14 * SCALE,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.05)",
    borderBottomWidth: 0,
    borderBottomColor: "transparent",
    borderBottomColor: "#D4AF37",
  },
  backButton: {
    position: "absolute",
    left: 12 * SCALE,
    minWidth: 52 * SCALE,
    minHeight: 52 * SCALE,
    paddingHorizontal: 16 * SCALE,
    paddingVertical: 12 * SCALE,
    borderRadius: 14 * SCALE,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.95)",
    borderWidth: 1.5,
    borderColor: "#D4AF37",
  },
  titre: {
    fontSize: 18 * SCALE,
    fontWeight: "800",
    color: "#FFD700",
    textAlign: "center",
    letterSpacing: 0.8,
    textShadowColor: "rgba(0,0,0,0.3)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },

  contentArea: { flex: 1 },

  searchContainer: {
    paddingHorizontal: 14 * SCALE,
    paddingTop: 10 * SCALE,
    paddingBottom: 8 * SCALE,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.88)",
    borderRadius: 12 * SCALE,
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 8 * SCALE,
    borderWidth: 1.5,
    borderColor: "#D4AF37",
  },
  searchInput: {
    flex: 1,
    color: "#fff",
    fontSize: 13 * SCALE,
    marginLeft: 8 * SCALE,
  },
  productCount: {
    alignSelf: "flex-end",
    marginTop: 6 * SCALE,
    marginRight: 6 * SCALE,
    fontSize: 11 * SCALE,
    color: "rgba(255,255,255,0.85)",
    fontWeight: "600",
  },

  list: {
    flex: 1,
  },
  listContainer: {
    paddingHorizontal: 14 * SCALE,
    paddingBottom: 10 * SCALE,
  },

  itemCard: {
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 18 * SCALE,
    padding: 14 * SCALE,
    marginBottom: 12 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.12)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6 * SCALE,
    elevation: 3,
  },

  itemTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10 * SCALE,
  },
  itemMainInfos: { flex: 1, marginRight: 10 * SCALE },
  nomProduit: {
    fontSize: 15 * SCALE,
    fontWeight: "800",
    color: "#0c2461",
    lineHeight: 19 * SCALE,
    marginBottom: 8 * SCALE,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6 * SCALE,
    marginBottom: 6 * SCALE,
    flexWrap: "wrap",
  },
  contenanceBadge: {
    backgroundColor: "#0c2461",
    paddingHorizontal: 10 * SCALE,
    paddingVertical: 5 * SCALE,
    borderRadius: 999,
  },
  contenanceText: { color: "#fff", fontSize: 10.5 * SCALE, fontWeight: "700" },
  collectionBadge: {
    backgroundColor: "rgba(12, 36, 97, 0.08)",
    paddingHorizontal: 10 * SCALE,
    paddingVertical: 5 * SCALE,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(12, 36, 97, 0.12)",
  },
  collectionText: { fontSize: 10 * SCALE, color: "#0c2461", fontWeight: "700" },
  typeProduit: {
    fontSize: 11.5 * SCALE,
    color: "#6c757d",
    fontStyle: "italic",
  },

  priceBox: { alignItems: "flex-end", minWidth: 72 * SCALE },
  prixUnitaire: { fontSize: 16 * SCALE, fontWeight: "800", color: "#28a745" },
  priceMiniLabel: {
    fontSize: 9.5 * SCALE,
    color: "#7a7a7a",
    marginTop: 2 * SCALE,
  },

  itemBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8 * SCALE,
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8f9fa",
    borderRadius: 14 * SCALE,
    padding: 3 * SCALE,
    borderWidth: 1,
    borderColor: "#e9ecef",
  },
  qtyButton: {
    width: 32 * SCALE,
    height: 32 * SCALE,
    borderRadius: 16 * SCALE,
    backgroundColor: "#0c2461",
    alignItems: "center",
    justifyContent: "center",
  },
  qtyButtonDisabled: { backgroundColor: "#c9c9c9", opacity: 0.7 },
  qtyText: { color: "#fff", fontSize: 18 * SCALE, fontWeight: "700" },
  qtyDisplay: { width: 36 * SCALE, alignItems: "center" },
  qtyValue: { fontSize: 15 * SCALE, fontWeight: "800", color: "#0c2461" },

  rightActions: { flexDirection: "row", alignItems: "center", gap: 8 * SCALE },
  sousTotal: { fontSize: 15 * SCALE, fontWeight: "800", color: "#0c2461" },
  deleteButton: {
    width: 34 * SCALE,
    height: 34 * SCALE,
    borderRadius: 17 * SCALE,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255, 107, 107, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(255, 107, 107, 0.25)",
  },

  stockRow: {
    borderTopWidth: 1,
    borderTopColor: "#eeeeee",
    paddingTop: 8 * SCALE,
  },
  stockDisponible: {
    fontSize: 11 * SCALE,
    fontWeight: "600",
    color: "#28a745",
  },

  summaryPanel: {
    paddingHorizontal: 14 * SCALE,
    paddingTop: 6 * SCALE,
    paddingBottom: 86 * SCALE,
    backgroundColor: "transparent",
  },
  summaryCard: {
    borderRadius: 20 * SCALE,
    paddingHorizontal: 16 * SCALE,
    paddingTop: 14 * SCALE,
    paddingBottom: 14 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(212, 175, 55, 0.55)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10 * SCALE,
    elevation: 6,
  },
  summaryHeaderRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12 * SCALE,
  },
  summaryTitle: {
    fontSize: 15 * SCALE,
    fontWeight: "800",
    color: "#F5EBDD",
    textAlign: "center",
  },
  summaryTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12 * SCALE,
  },
  summaryTotalLabel: {
    fontSize: 13 * SCALE,
    fontWeight: "700",
    color: "#F5EBDD",
  },
  summaryTotal: {
    fontSize: 22 * SCALE,
    fontWeight: "900",
    color: "#D4AF37",
  },
  summaryLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8 * SCALE,
  },
  summaryLabel: {
    fontSize: 12 * SCALE,
    color: "rgba(245, 235, 221, 0.82)",
    fontWeight: "600",
  },
  summaryValue: {
    fontSize: 13 * SCALE,
    color: "#F5EBDD",
    fontWeight: "700",
  },
  summaryValueGreen: {
    fontSize: 12 * SCALE,
    color: "#D4AF37",
    fontWeight: "700",
  },
  separator: {
    height: 1,
    backgroundColor: "rgba(212, 175, 55, 0.35)",
    marginVertical: 10 * SCALE,
  },

  actionButtons: { gap: 8 * SCALE },
  commanderButton: {
    width: "100%",
    alignSelf: "stretch",
    borderRadius: 24 * SCALE,
    overflow: "hidden",
    minHeight: 48 * SCALE,
  },
  commanderButtonGradient: {
    minHeight: 48 * SCALE,
    paddingVertical: 13 * SCALE,
    paddingHorizontal: 16 * SCALE,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  commanderButtonIcon: {
    marginRight: 8 * SCALE,
  },
  commanderButtonText: {
    color: "#0C0F2E",
    fontSize: 14 * SCALE,
    fontWeight: "800",
  },
  commanderButtonBrandText: {
    color: "#0C0F2E",
    fontSize: 14 * SCALE,
    fontWeight: "800",
  },

  continueButton: { borderRadius: 14 * SCALE, overflow: "hidden" },
  continueButtonGradient: {
    paddingVertical: 13 * SCALE,
    alignItems: "center",
    justifyContent: "center",
  },
  continueButtonText: {
    color: "#FFD700",
    fontSize: 14 * SCALE,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28 * SCALE,
  },
  emptyIcon: { fontSize: 56 * SCALE, marginBottom: 16 * SCALE },
  emptyTitle: {
    fontSize: 22 * SCALE,
    fontWeight: "800",
    color: "#FFD700",
    marginBottom: 8 * SCALE,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 15 * SCALE,
    color: "rgba(255,255,255,0.92)",
    textAlign: "center",
    marginBottom: 24 * SCALE,
    lineHeight: 20 * SCALE,
  },
  explorerButton: {
    width: "100%",
    borderRadius: 18 * SCALE,
    overflow: "hidden",
  },
});
