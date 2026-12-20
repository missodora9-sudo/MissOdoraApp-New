// screens/CatalogueScreen.js - VERSION SIMPLIFIÉE (sans description)
import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Dimensions,
  Alert,
  TextInput,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "react-native-vector-icons/MaterialIcons";
import { usePanier } from "../context/PanierContext";
import { useDisponibilite } from "../context/DisponibiliteContext";
import { useFocusEffect } from "@react-navigation/native";
import { useAppTranslation } from "../hooks/useAppTranslation";
import {
  getPrixByProduitEtContenance,
  getPrixMinimum,
} from "../data/prixParContenance";
import { produitsParMarque } from "../data/produitsData";
import BrandButton from "../src/ui/BrandButton";
import { brandConfig } from "../src/ui/theme";

const { width } = Dimensions.get("window");
const NUM_COLUMNS = 2;
const ITEM_MARGIN = 8;
const ITEM_WIDTH = (width - ITEM_MARGIN * (NUM_COLUMNS + 1) - 24) / NUM_COLUMNS;

/* ===================== UTILS ===================== */

const getCollectionColors = (marque) => {
  const map = {
    "OUD DE DUBAI": ["#8B7355", "#D4AF37"],
    "GOLD DE DUBAI": ["#FFD700", "#DAA520"],
    "DESERT DE DUBAI": ["#8B4513", "#D2691E"],
    "ROYAL DE DUBAI": ["#4B0082", "#8A2BE2"],
    "LATTAFA PRIDE": ["#800000", "#FF0000"],
    "MUSK COLLECTION": ["#6A5ACD", "#9370DB"],
    "KHAIR COLLECTION": ["#228B22", "#32CD32"],
    "GULF ORCHID": ["#FF69B4", "#FF1493"],
    "YARA COLLECTION": ["#FFB6C1", "#FF69B4"],
    "AMEERAT COLLECTION": ["#9932CC", "#BA55D3"],
    "OUD & ORIENTAL": ["#8B4513", "#A0522D"],
    "FAKHAR COLLECTION": ["#000080", "#4169E1"],
    "PHILOS COLLECTION": ["#B22222", "#DC143C"],
    "ITHRA COLLECTION": ["#FF6347", "#FF4500"],
    "CRÈME & SOINS": ["#FFE4E1", "#FFB6C1"],
    "COLLECTION DIVERS": ["#2F4F4F", "#696969"],
    "EAU DE MILKY": ["#F0E68C", "#FFFACD"],
    COFFRETS: ["#DAA520", "#FFD700"],
    BRUMES: ["#87CEEB", "#ADD8E6"],
    "AIR FRESHENERS": ["#20B2AA", "#40E0D0"],
  };
  return map[marque] || ["#0c2461", "#FFD700"];
};

const prepareProductData = (produit) => {
  if (!produit) return produit;

  return {
    ...produit,
    description: produit.description || "Product description",
  };
};

const getProduitPrix = (produit) => {
  return getPrixMinimum(produit.nom) || produit.prix || 0;
};

const getProduitImage = (produit) => {
  if (produit.image) return produit.image;
  return "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/default.png";
};

const formatDataForGrid = (data, numColumns) => {
  const fullRows = Math.floor(data.length / numColumns);
  let elementsLastRow = data.length - fullRows * numColumns;
  const result = [...data];

  while (elementsLastRow !== 0 && elementsLastRow !== numColumns) {
    result.push({ id: `blank-${elementsLastRow}`, empty: true });
    elementsLastRow++;
  }
  return result;
};

/* ===================== SCREEN ===================== */

export default function CatalogueScreen({ route, navigation }) {
  const { t } = useAppTranslation();
  const { ajouterAuPanier } = usePanier();
  const { statutProduit, rafraichir } = useDisponibilite();
  const { marque, titre, couleur1, couleur2 } = route.params || {};

  useFocusEffect(
    useCallback(() => {
      rafraichir();
    }, [rafraichir]),
  );

  const [imageErrors, setImageErrors] = useState({});
  const [searchQuery, setSearchQuery] = useState("");

  const addButtonLabel = t("add") && t("add") !== "add" ? t("add") : "Ajouter";

  const produits = useMemo(() => {
    const rawProduits = produitsParMarque[marque] || [];
    return rawProduits.map(prepareProductData);
  }, [marque]);

  const filteredProduits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return produits;
    return produits.filter((p) => (p.nom || "").toLowerCase().includes(q));
  }, [produits, searchQuery]);

  const formattedProducts = formatDataForGrid(filteredProduits, NUM_COLUMNS);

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
      contenance,
      prix: prixProduit,
      price: prixProduit,
      quantite: 1,
      quantity: 1,
      stockInfini: true,
      collection: produit.collection,
      type: produit.type,
      origine: produit.origine,
      status: produit.status,
      notes:
        produit.notes && produit.notes.trim() !== ""
          ? produit.notes
          : t("perfumeDubai"),
      prixParContenance: {},
      estVenteFlash: false,
      ancienPrix: null,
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
        description: item.description,
        notes:
          item.notes && item.notes.trim() !== ""
            ? item.notes
            : t("perfumeDubai"),
        stockInfini: true,
        estVenteFlash: false,
        contenances: item.contenances || ["50ml", "100ml"],
        prixParContenance: {},
        collection: item.collection,
      },
    });
  };

  const renderItem = ({ item }) => {
    const achatBloque = !item.empty && statutProduit(item.id) !== "disponible";
    if (item.empty) return <View style={styles.emptyItem} />;

    const imageFailed = imageErrors[item.id];
    const prixProduit = getProduitPrix(item);
    const imageUri = getProduitImage(item);
    const colors = getCollectionColors(marque);
    const currentColors = couleur1 && couleur2 ? [couleur1, couleur2] : colors;

    let backgroundColor = "#0c0f2e";
    let imageBackground = "#FFFFFF";

    if (marque === "OUD DE DUBAI") {
      backgroundColor = "#1a0f0a";
      imageBackground = "#F5F5DC";
    } else if (marque === "GOLD DE DUBAI") {
      backgroundColor = "#1a1500";
      imageBackground = "#FFF8DC";
    } else if (marque === "DESERT DE DUBAI") {
      backgroundColor = "#2c1a0a";
      imageBackground = "#F5DEB3";
    } else if (marque.includes("MUSK")) {
      backgroundColor = "#0a0a2c";
      imageBackground = "#E6E6FA";
    } else if (marque.includes("ROYAL")) {
      backgroundColor = "#1a0a2c";
      imageBackground = "#E6E6FA";
    }

    return (
      <View style={[styles.productCard, { backgroundColor }]}>
        <TouchableOpacity
          style={styles.imageContainer}
          onPress={() => handleVoirProduit(item)}
          activeOpacity={0.9}
        >
          {imageFailed ? (
            <View style={styles.imageWrapper}>
              <View
                style={[
                  styles.imageBackground,
                  { backgroundColor: imageBackground },
                ]}
              >
                <Image
                  source={{
                    uri: "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/default.png",
                  }}
                  style={styles.productImage}
                  resizeMode="contain"
                />
              </View>
            </View>
          ) : (
            <View style={styles.imageWrapper}>
              <View
                style={[
                  styles.imageBackground,
                  { backgroundColor: imageBackground },
                ]}
              >
                <Image
                  source={{ uri: imageUri }}
                  style={styles.productImage}
                  resizeMode="contain"
                  onError={() => handleImageError(item.id)}
                />
              </View>
            </View>
          )}

          {item.status && (
            <View style={styles.statusBadge}>
              <Text style={styles.statusText}>
                {item.status === "LIMITÉ"
                  ? t("limited")
                  : item.status === "EXCLUSIF"
                    ? t("exclusive")
                    : item.status === "NOUVEAU"
                      ? t("new")
                      : item.status === "POPULAIRE"
                        ? t("popular")
                        : item.status}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <View style={styles.productContent}>
          <TouchableOpacity
            onPress={() => handleVoirProduit(item)}
            style={styles.productNameTouchable}
          >
            <Text style={styles.productName} numberOfLines={2}>
              {item.nom}
            </Text>
          </TouchableOpacity>

          {item.type && (
            <Text style={styles.productType} numberOfLines={1}>
              {item.typeKey ? t(item.typeKey) : item.type}
            </Text>
          )}

          {item.notes && item.notes !== t("perfumeDubai") && (
            <Text style={styles.productNotes} numberOfLines={1}>
              ⭐ {item.notes}
            </Text>
          )}

          {item.contenances && item.contenances.length > 0 && (
            <View style={styles.contenancesRow}>
              <Icon
                name="straighten"
                size={12}
                color="rgba(255, 255, 255, 0.6)"
              />
              <Text style={styles.contenancesText}>
                {item.contenances.join(" • ")}
              </Text>
            </View>
          )}

          <View style={styles.priceRow}>
            <Text style={styles.productPrice}>{prixProduit.toFixed(2)} €</Text>
            <Text style={styles.priceUnit}>{t("unitPrice")}</Text>
          </View>

          {statutProduit(item.id) !== "disponible" && (
            <Text style={{ color: "#d4af37", fontSize: 11, marginBottom: 4 }}>
              {statutProduit(item.id) === "indisponible"
                ? "Indisponible"
                : "Disponibilité non confirmée"}
            </Text>
          )}

          <View style={styles.actionsRow}>
            {brandConfig.enabled ? (
              <BrandButton
                title={addButtonLabel}
                variant="gold"
                noShadow
                size="sm"
                left={<Icon name="shopping-cart" size={15} color="#000" />}
                onPress={() => handleAddToCart(item)}
                disabled={achatBloque}
                style={styles.addButton}
                textStyle={styles.addButtonBrandText}
              />
            ) : (
              <TouchableOpacity
                style={[
                  styles.addButton,
                  { backgroundColor: currentColors[1] },
                  achatBloque && { opacity: 0.45 },
                ]}
                onPress={() => handleAddToCart(item)}
                disabled={achatBloque}
                activeOpacity={0.8}
              >
                <Icon
                  name="shopping-cart"
                  size={15}
                  color="#000"
                  style={styles.addButtonIcon}
                />
                <Text style={styles.addButtonText} numberOfLines={1}>
                  {addButtonLabel}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  };

  if (produits.length === 0) {
    return (
      <View style={[styles.container, styles.emptyContainer]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {titre || marque || t("collection")}
          </Text>
        </View>

        <View style={styles.emptyContent}>
          <Icon name="inventory" size={48} color="rgba(255, 215, 0, 0.4)" />
          <Text style={styles.emptyText}>{t("noProductsCollection")}</Text>
          <TouchableOpacity
            style={styles.retourButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.retourButtonText}>
              {t("common.view_all_collections")}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <StatusBar barStyle="light-content" backgroundColor="#0c0f2e" />
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.8}
          >
            <Icon name="arrow-back" size={18} color="#FFD700" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {titre || marque || t("collection")}
          </Text>
        </View>

        <View style={styles.searchContainer}>
          <View style={styles.searchWrapper}>
            <Icon name="search" size={16} color="#FFD700" />
            <TextInput
              style={styles.searchInput}
              placeholder={t("search")}
              placeholderTextColor="rgba(255, 255, 255, 0.7)"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <Icon name="close" size={14} color="#FFD700" />
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.productCount}>
            {filteredProduits.length} {t("products")}
          </Text>
        </View>

        <LinearGradient
          colors={
            couleur1 && couleur2
              ? [couleur1, couleur2]
              : getCollectionColors(marque)
          }
          style={styles.collectionBanner}
        >
          <Text style={styles.bannerTitle}>{marque} 🏺</Text>
          <Text style={styles.bannerSubtitle}>
            {produits.length} {t("exclusivePerfumes")}
          </Text>
        </LinearGradient>

        <FlatList
          data={formattedProducts}
          renderItem={renderItem}
          keyExtractor={(item) => (item.empty ? item.id : item.id.toString())}
          numColumns={NUM_COLUMNS}
          contentContainerStyle={styles.productsGrid}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={<View style={styles.footer} />}
        />
      </View>
    </SafeAreaView>
  );
}

/* ===================== STYLES ===================== */

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#0c0f2e",
  },
  container: {
    flex: 1,
    backgroundColor: "#0c0f2e",
  },

  header: {
    paddingTop: 15,
    paddingBottom: 15,
    backgroundColor: "rgba(12, 15, 46, 0.9)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 215, 0, 0.1)",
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
    backgroundColor: "rgba(255, 215, 0, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.3)",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FFD700",
    marginBottom: 4,
    textAlign: "center",
  },
  headerSubtitle: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.7)",
    textAlign: "center",
  },

  searchContainer: {
    paddingHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(12, 15, 46, 0.85)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.2)",
  },
  searchInput: {
    flex: 1,
    color: "#fff",
    fontSize: 14,
  },
  productCount: {
    alignSelf: "flex-end",
    marginTop: 6,
    marginRight: 8,
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.8)",
  },

  collectionBanner: {
    padding: 20,
    marginHorizontal: 16,
    marginVertical: 16,
    borderRadius: 15,
    alignItems: "center",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  bannerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#000",
    marginBottom: 8,
    textAlign: "center",
  },
  bannerSubtitle: {
    fontSize: 14,
    color: "#000",
    fontWeight: "600",
    textAlign: "center",
  },

  productsGrid: {
    paddingHorizontal: 12,
    paddingBottom: 20,
    minHeight: 200,
  },

  productCard: {
    width: ITEM_WIDTH,
    margin: ITEM_MARGIN,
    marginBottom: 16,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    position: "relative",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },

  emptyItem: {
    backgroundColor: "transparent",
  },

  imageContainer: {
    position: "relative",
    height: 140,
    justifyContent: "center",
    alignItems: "center",
    padding: 8,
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
    borderRadius: 8,
  },
  statusBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "#FFD700",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#000",
  },

  productContent: {
    padding: 12,
    flex: 1,
    backgroundColor: "rgba(12, 15, 46, 0.7)",
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.1)",
  },
  productNameTouchable: {
    marginBottom: 8,
  },
  productName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
    textAlign: "center",
    lineHeight: 18,
    minHeight: 36,
  },
  productType: {
    fontSize: 11,
    color: "#FFD700",
    marginBottom: 6,
    fontStyle: "italic",
    textAlign: "center",
  },
  productNotes: {
    fontSize: 10,
    color: "rgba(255, 215, 0, 0.8)",
    marginBottom: 8,
    textAlign: "center",
    fontStyle: "italic",
  },
  contenancesRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    gap: 4,
  },
  contenancesText: {
    fontSize: 10,
    color: "rgba(255, 255, 255, 0.6)",
    textAlign: "center",
  },

  priceRow: {
    marginBottom: 12,
    alignItems: "center",
  },
  productPrice: {
    fontSize: 18,
    fontWeight: "800",
    color: "#FFD700",
    textAlign: "center",
  },
  priceUnit: {
    fontSize: 10,
    color: "rgba(255, 255, 255, 0.7)",
    marginTop: 2,
    textAlign: "center",
  },

  actionsRow: {
    justifyContent: "center",
    alignItems: "center",
  },
  addButton: {
    minWidth: 118,
    maxWidth: "100%",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    flexDirection: "row",
  },
  addButtonIcon: {
    marginRight: 6,
  },
  addButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#000",
    textAlign: "center",
    flexShrink: 1,
  },
  addButtonBrandText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#000",
  },

  emptyContainer: {
    flex: 1,
  },
  emptyContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 25,
  },
  emptyText: {
    fontSize: 18,
    color: "#FFD700",
    fontWeight: "600",
    marginTop: 15,
    marginBottom: 20,
    textAlign: "center",
  },
  retourButton: {
    backgroundColor: "rgba(255, 215, 0, 0.15)",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.3)",
  },
  retourButtonText: {
    color: "#FFD700",
    fontWeight: "600",
    fontSize: 14,
  },

  footer: {
    height: 20,
  },
});
