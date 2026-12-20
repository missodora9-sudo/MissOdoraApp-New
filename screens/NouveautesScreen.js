// screens/NouveautesScreen.js - VERSION SIMPLIFIÉE (sans description)
import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ImageBackground,
  Dimensions,
  Alert,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "react-native-vector-icons/MaterialIcons";
import { usePanier } from "../context/PanierContext";
import { useDisponibilite } from "../context/DisponibiliteContext";
import { useFocusEffect } from "@react-navigation/native";
import { useAppTranslation } from "../hooks/useAppTranslation";
import { produitsParMarque } from "../data/produitsData";
import { getPrixByProduitEtContenance } from "../data/prixParContenance";
import { brandConfig } from "../src/ui/theme";
import TopToolbar from "../src/ui/TopToolbar";

const { width } = Dimensions.get("window");
const ITEM_WIDTH = (width - 48) / 2;
const NEWS_BG =
  brandConfig?.backgrounds?.nouveautesScreen ||
  "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/fond3.png";

export default function NouveautesScreen({ navigation }) {
  const { t, i18n } = useAppTranslation();
  const { ajouterAuPanier } = usePanier();
  const { statutProduit, rafraichir } = useDisponibilite();
  const [imageErrors, setImageErrors] = useState({});

  useFocusEffect(
    useCallback(() => {
      rafraichir();
    }, [rafraichir]),
  );
  const [searchQuery, setSearchQuery] = useState("");

  // Filtrer les nouveaux produits
  const nouveauxProduits = useMemo(() => {
    const tousLesProduits = Object.values(produitsParMarque).flat();

    const recents = tousLesProduits.filter((produit) => {
      // 1. Produits avec statut "NOUVEAU", "LIMITÉ", "EXCLUSIF"
      if (
        produit.status &&
        ["NOUVEAU", "LIMITÉ", "EXCLUSIF", "POPULAIRE"].includes(produit.status)
      ) {
        return true;
      }

      // 2. Produits récents (IDs élevés)
      const idNum = parseInt(produit.id);
      if (idNum >= 1000 && idNum < 2000) {
        return true;
      }

      // 3. Collections spécifiques récentes
      const collectionsRecentes = [
        "ITHRA COLLECTION",
        "FAKHAR COLLECTION",
        "PHILOS COLLECTION",
      ];
      if (collectionsRecentes.includes(produit.collection)) {
        return true;
      }

      return false;
    });

    const collectionKeyMap = {
      "OUD DE DUBAI": "collections.oud_de_dubai",
      "GOLD DE DUBAI": "collections.gold_de_dubai",
      "DESERT DE DUBAI": "collections.desert_de_dubai",
      "ROYAL DE DUBAI": "collections.royal_de_dubai",
      "LATTAFA PRIDE": "collections.lattafa_pride",
      "MUSK COLLECTION": "collections.musk_collection",
      "KHAIR COLLECTION": "collections.khair_collection",
      "GULF ORCHID": "collections.gulf_orchid",
      "YARA COLLECTION": "collections.yara_collection",
      "AMEERAT COLLECTION": "collections.ameerat_collection",
      "OUD & ORIENTAL": "collections.oud_oriental",
      "FAKHAR COLLECTION": "collections.fakhar_collection",
      "PHILOS COLLECTION": "collections.philos_collection",
      "ITHRA COLLECTION": "collections.ithra_collection",
      "CRÈME & SOINS": "collections.creme_soins",
      "COLLECTION DIVERS": "collections.collection_divers",
      "EAU DE MILKY": "collections.eau_de_milky",
      COFFRETS: "collections.coffrets",
      BRUMES: "collections.brumes",
      "AIR FRESHENERS": "collections.air_fresheners",
    };

    const translateCollection = (label) => {
      const key = collectionKeyMap[label];
      return key ? t(key) : label;
    };

    const translateType = (type) => {
      if (!type) return type;
      const lower = type.toLowerCase();
      if (lower.includes("eau de parfum")) return t("eauDeParfum");
      if (lower.includes("eau de toilette")) return t("eauDeToilette");
      if (lower.includes("extrait") || lower.includes("extract"))
        return t("extract");
      return type;
    };

    return recents.map((p) => ({
      ...p,
      collection: translateCollection(p.collection),
      type: translateType(p.type),
      notes: p.notes || t("newPerfumeNotes"),
    }));
  }, [t, i18n.language]);

  const filteredNouveauxProduits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return nouveauxProduits;
    return nouveauxProduits.filter((p) =>
      (p.nom || "").toLowerCase().includes(q),
    );
  }, [nouveauxProduits, searchQuery]);

  const handleAddToCart = async (produit) => {
    const contenance = produit.contenances?.[0] || "100ml";

    const prixOfficiel = getPrixByProduitEtContenance(produit.nom, contenance);

    const prixProduit =
      Number(prixOfficiel) > 0
        ? Number(prixOfficiel)
        : contenance === "100ml"
          ? Number(produit.prix) || 0
          : 0;

    if (prixProduit <= 0) {
      Alert.alert(
        "Prix indisponible",
        `Le prix de ${produit.nom} en ${contenance} n'est pas renseigné.`,
      );
      return;
    }

    const articlePanier = {
      id: `${produit.id}-${contenance}`,
      productId: String(produit.id),
      nom: produit.nom,
      nomComplet: `${produit.nom} - ${contenance}`,
      nomAffichage: produit.nom,
      image: produit.image,
      contenance: contenance,
      prix: prixProduit,
      price: prixProduit,
      quantite: 1,
      quantity: 1,
      stockInfini: true,
      collection: produit.collection,
      type: produit.type,
      origine: produit.origine,
      status: produit.status,
      prixParContenance: {},
      estVenteFlash: false,
      ancienPrix: null,
      notes: produit.notes || t("newPerfumeNotes"),
    };

    if ((await ajouterAuPanier(articlePanier)) === false) return;

    Alert.alert(
      t("addedToCart"),
      `${produit.nom} (${contenance})\n${prixProduit.toFixed(2)} €`,
      [
        { text: t("continueShopping"), style: "cancel" },
        { text: t("viewCart"), onPress: () => navigation.navigate("Panier") },
      ],
    );
  };

  const handleImageError = (id) => {
    setImageErrors((prev) => ({ ...prev, [id]: true }));
  };

  const handleVoirProduit = (item) => {
    navigation.navigate("Produit", {
      produit: {
        ...item,
        imageUrl: item.image,
        description:
          item.description ||
          t("productDescription", {
            type: item.type,
            collection: item.collection,
          }),
        notes: t("newPerfumeNotes"),
        stockInfini: true,
        estVenteFlash: false,
        contenances: item.contenances || ["50ml", "100ml"],
        prixParContenance: {},
        collection: item.collection,
      },
    });
  };

  const renderProductCard = ({ item }) => {
    const imageFailed = imageErrors[item.id];

    return (
      <View style={styles.productCard}>
        {/* Image produit */}
        <TouchableOpacity
          style={styles.imageContainer}
          onPress={() => handleVoirProduit(item)}
          activeOpacity={0.9}
        >
          {imageFailed ? (
            <View style={styles.imagePlaceholder}>
              <Icon
                name="new-releases"
                size={32}
                color="rgba(255, 107, 107, 0.3)"
              />
            </View>
          ) : (
            <View style={styles.imageWrapper}>
              <View style={styles.imageBackground}>
                <Image
                  source={{ uri: item.image }}
                  style={styles.productImage}
                  resizeMode="contain"
                  onError={() => handleImageError(item.id)}
                />
              </View>
            </View>
          )}

          {/* Badge NOUVEAU */}
          <View style={styles.newBadge}>
            <Text style={styles.newBadgeText}>
              {item.status === "LIMITÉ"
                ? t("limited")
                : item.status === "EXCLUSIF"
                  ? t("exclusive")
                  : item.status === "POPULAIRE"
                    ? t("popular")
                    : t("new")}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Contenu produit */}
        <View style={styles.productContent}>
          {/* Nom du produit */}
          <TouchableOpacity
            onPress={() => handleVoirProduit(item)}
            style={styles.productNameTouchable}
          >
            <Text style={styles.productName} numberOfLines={2}>
              {item.nom}
            </Text>
          </TouchableOpacity>

          {/* Collection */}
          <Text style={styles.productCollection} numberOfLines={1}>
            {item.collection}
          </Text>

          {/* Type de produit (optionnel) */}
          {item.type && (
            <Text style={styles.productType} numberOfLines={1}>
              {item.type}
            </Text>
          )}

          {/* Contenances (optionnel) */}
          {item.contenances && item.contenances.length > 0 && (
            <View style={styles.contenancesRow}>
              <Icon
                name="straighten"
                size={12}
                color="rgba(102, 102, 102, 0.6)"
              />
              <Text style={styles.contenancesText}>
                {item.contenances.join(" • ")}
              </Text>
            </View>
          )}

          {/* Prix */}
          <View style={styles.priceRow}>
            <Text style={styles.productPrice}>{item.prix.toFixed(2)} €</Text>
            <Text style={styles.priceUnit}>{t("unitPrice")}</Text>
          </View>

          {/* Bouton ajouter plus petit avec icône chariot */}
          {statutProduit(item.id) !== "disponible" && (
            <Text style={{ color: "#d4af37", fontSize: 11, marginBottom: 4 }}>
              {statutProduit(item.id) === "indisponible"
                ? "Indisponible"
                : "Disponibilité non confirmée"}
            </Text>
          )}
          <TouchableOpacity
            style={[
              styles.addButton,
              statutProduit(item.id) !== "disponible" && { opacity: 0.45 },
            ]}
            onPress={() => handleAddToCart(item)}
            disabled={statutProduit(item.id) !== "disponible"}
            activeOpacity={0.8}
          >
            <Icon
              name="shopping-cart"
              size={14}
              color="#FFF"
              style={styles.addButtonIcon}
            />
            <Text style={styles.addButtonText}>{t("addToCart")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (nouveauxProduits.length === 0) {
    return (
      <View style={styles.container}>
        {/* Header SIMPLIFIÉ (juste le titre) */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>✨ {t("news")}</Text>
        </View>

        {/* État vide */}
        <View style={styles.emptyContainer}>
          <Icon
            name="new-releases"
            size={64}
            color="rgba(255, 107, 107, 0.3)"
          />
          <Text style={styles.emptyTitle}>{t("noNewProducts")}</Text>
          <Text style={styles.emptyText}>{t("newCollectionsComingSoon")}</Text>
          <TouchableOpacity
            style={styles.browseButton}
            onPress={() => navigation.navigate("Marques")}
          >
            <Text style={styles.browseButtonText}>
              {t("browseAllPerfumes")}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.mainContainer}>
      <ImageBackground
        source={{ uri: NEWS_BG }}
        style={styles.backgroundImage}
        resizeMode="cover"
        blurRadius={6}
        pointerEvents="none"
      >
        <LinearGradient
          colors={["rgba(255,255,255,0.92)", "rgba(255,255,255,0.70)"]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.overlayScrim}
          pointerEvents="none"
        />
      </ImageBackground>
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <View style={styles.container}>
          <TopToolbar navigation={navigation} theme="nouveautes" />
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
            >
              <Icon name="arrow-back" size={18} color="#FF6B6B" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>✨ {t("news")}</Text>
            <Text style={styles.headerSubtitle}>
              {nouveauxProduits.length} {t("newDiscoveries")}
            </Text>
          </View>

          {/* Barre de recherche */}
          <View style={styles.searchContainer}>
            <View style={styles.searchWrapper}>
              <Icon name="search" size={16} color="#FF6B6B" />
              <TextInput
                style={styles.searchInput}
                placeholder={t("search")}
                placeholderTextColor="rgba(0, 0, 0, 0.4)"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery("")}>
                  <Icon name="close" size={14} color="#FF6B6B" />
                </TouchableOpacity>
              )}
            </View>
            <Text style={styles.productCount}>
              {filteredNouveauxProduits.length} {t("products")}
            </Text>
          </View>

          {/* Bannière nouveautés */}
          <LinearGradient colors={["#FF6B6B", "#FF8E53"]} style={styles.banner}>
            <Text style={styles.bannerTitle}>{t("discover2026New")} 🎉</Text>
            <Text style={styles.bannerSubtitle}>
              {t("exclusiveCollections")}
            </Text>
          </LinearGradient>

          {/* Liste des produits */}
          <FlatList
            key={`news-${i18n.language}`}
            data={filteredNouveauxProduits}
            renderItem={renderProductCard}
            keyExtractor={(item) => item.id.toString()}
            numColumns={2}
            contentContainerStyle={styles.productsGrid}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{t("dontMissNew")}</Text>
                <Text style={styles.sectionSubtitle}>
                  {t("recentlyAddedPerfumes")}
                </Text>
              </View>
            }
            ListFooterComponent={<View style={styles.footer} />}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: "transparent",
  },
  backgroundImage: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },
  overlayScrim: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },

  // Header SIMPLIFIÉ (juste le titre)
  header: {
    paddingTop: 15,
    paddingBottom: 15,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 107, 107, 0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  backButton: {
    position: "absolute",
    left: 12,
    top: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255, 107, 107, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(255, 107, 107, 0.3)",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#FF6B6B",
    marginBottom: 4,
    textAlign: "center",
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },

  // Recherche
  searchContainer: {
    paddingHorizontal: 14,
    marginTop: 8,
    marginBottom: 6,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 107, 107, 0.2)",
  },
  searchInput: {
    flex: 1,
    color: "#222",
    fontSize: 13.5,
  },
  productCount: {
    alignSelf: "flex-end",
    marginTop: 4,
    marginRight: 6,
    fontSize: 11.5,
    color: "#666",
  },

  // Bannière
  banner: {
    padding: 12,
    marginHorizontal: 12,
    marginVertical: 10,
    borderRadius: 12,
    elevation: 3,
    shadowColor: "#FF6B6B",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 5,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#FFF",
    marginBottom: 4,
    textAlign: "center",
  },
  bannerSubtitle: {
    fontSize: 12.5,
    color: "rgba(255, 255, 255, 0.9)",
    fontWeight: "600",
    textAlign: "center",
  },

  // Section header
  sectionHeader: {
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginBottom: 4,
    textAlign: "center",
  },
  sectionSubtitle: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },

  // Grille produits
  productsGrid: {
    paddingHorizontal: 12,
    paddingBottom: 30,
  },

  // Carte produit
  productCard: {
    width: ITEM_WIDTH,
    margin: 8,
    marginBottom: 16,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "rgba(255, 107, 107, 0.1)",
    elevation: 3,
    shadowColor: "#FF6B6B",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },

  // Image
  imageContainer: {
    position: "relative",
    height: 150,
    justifyContent: "center",
    alignItems: "center",
    padding: 8,
    backgroundColor: "rgba(255, 107, 107, 0.05)",
  },
  imageWrapper: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  imageBackground: {
    width: "100%",
    height: "100%",
    backgroundColor: "#FFF",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    elevation: 1,
  },
  productImage: {
    width: "85%",
    height: "85%",
    resizeMode: "contain",
  },
  imagePlaceholder: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255, 107, 107, 0.1)",
    borderRadius: 8,
  },

  // Badge NOUVEAU
  newBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "#FF6B6B",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    elevation: 2,
  },
  newBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#FFF",
  },

  // Contenu produit
  productContent: {
    padding: 12,
  },
  productNameTouchable: {
    marginBottom: 6,
  },
  productName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#333",
    textAlign: "center",
    lineHeight: 18,
    minHeight: 36,
  },
  productCollection: {
    fontSize: 11,
    color: "#FF6B6B",
    marginBottom: 4,
    fontStyle: "italic",
    textAlign: "center",
  },
  productType: {
    fontSize: 10,
    color: "#666",
    marginBottom: 4,
    textAlign: "center",
    fontStyle: "italic",
  },
  contenancesRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    gap: 4,
  },
  contenancesText: {
    fontSize: 10,
    color: "#666",
    textAlign: "center",
  },

  // Prix
  priceRow: {
    marginBottom: 10,
    alignItems: "center",
  },
  productPrice: {
    fontSize: 18,
    fontWeight: "800",
    color: "#FF6B6B",
    textAlign: "center",
  },
  priceUnit: {
    fontSize: 10,
    color: "#999",
    marginTop: 2,
    textAlign: "center",
  },

  // Bouton ajouter plus petit avec icône
  addButton: {
    backgroundColor: "#FF6B6B",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    minWidth: 110,
  },
  addButtonIcon: {
    marginRight: 6,
  },
  addButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFF",
    textAlign: "center",
  },

  // État vide
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
  },
  emptyTitle: {
    fontSize: 20,
    color: "#FF6B6B",
    fontWeight: "600",
    marginTop: 20,
    marginBottom: 10,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    marginBottom: 30,
    lineHeight: 20,
  },
  browseButton: {
    backgroundColor: "rgba(255, 107, 107, 0.1)",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 107, 107, 0.3)",
  },
  browseButtonText: {
    color: "#FF6B6B",
    fontWeight: "600",
    fontSize: 14,
  },

  // Footer
  footer: {
    height: 30,
  },
});
