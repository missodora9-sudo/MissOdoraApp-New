// screens/DiversScreen.js
import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  Image,
  ImageBackground,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Dimensions,
} from "react-native";
import { usePanier } from "../context/PanierContext";
import { useDisponibilite } from "../context/DisponibiliteContext";
import { useFocusEffect } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "react-native-vector-icons/MaterialIcons";
import { useAppTranslation } from "../hooks/useAppTranslation";
import { SafeAreaView } from "react-native-safe-area-context";
import { produitsParMarque } from "../data/produitsData";
import { brandConfig } from "../src/ui/theme";
import TopToolbar from "../src/ui/TopToolbar";

const { width, height } = Dimensions.get("window");
const SCALE = Math.min(width / 430, height / 900, 0.75);
const NUM_COLUMNS = 2;
const ITEM_MARGIN = 4 * SCALE;
const ITEM_WIDTH =
  (width - ITEM_MARGIN * (NUM_COLUMNS + 1) - 30 * SCALE) / NUM_COLUMNS;

const BACKGROUND_URL =
  "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/fond8.png";
const BACKGROUND_SRC =
  brandConfig && brandConfig.backgrounds && brandConfig.backgrounds.diversScreen
    ? brandConfig.backgrounds.diversScreen
    : BACKGROUND_URL;

export default function DiversScreen({ navigation }) {
  const { t, i18n } = useAppTranslation();
  const { ajouterAuPanier } = usePanier();
  const { statutProduit, rafraichir } = useDisponibilite();
  const [backgroundError, setBackgroundError] = useState(false);

  useFocusEffect(
    useCallback(() => {
      rafraichir();
    }, [rafraichir]),
  );

  const produitsInitiaux = produitsParMarque["COLLECTION DIVERS"] || [];

  const [produits] = useState(produitsInitiaux);
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredProduits, setFilteredProduits] = useState(produitsInitiaux);
  const [activeFilter, setActiveFilter] = useState("all");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setRefreshKey((prev) => prev + 1);
  }, [i18n.language]);

  const handleAjouterPanier = async (produit) => {
    await ajouterAuPanier({
      ...produit,
      nomComplet: `${produit.nom} - 100ml`,
      contenance: "100ml",
      disponible: true,
      estVenteFlash: false,
    });
  };

  const handleVoirProduit = (produit) => {
    navigation.navigate("Produit", {
      produit: {
        ...produit,
        contenances: ["50ml", "100ml"],
        prixParContenance: {
          "50ml": produit.prix,
          "100ml": produit.prix * 1.8,
        },
        disponible: true,
      },
    });
  };

  const handleSearch = (query) => {
    setSearchQuery(query);
    setActiveFilter("search");

    if (!query.trim()) {
      setFilteredProduits(produits);
      setActiveFilter("all");
      return;
    }

    const searchLower = query.toLowerCase();
    const filtered = produits.filter((p) => {
      const nom = p.nom || "";
      const type = p.type || "";
      const origine = p.origine || "";
      const collection = p.collection || "";

      return (
        nom.toLowerCase().includes(searchLower) ||
        type.toLowerCase().includes(searchLower) ||
        origine.toLowerCase().includes(searchLower) ||
        collection.toLowerCase().includes(searchLower)
      );
    });
    setFilteredProduits(filtered);
  };

  const handleFilterByOrigin = (origin) => {
    setActiveFilter(origin);
    setSearchQuery("");

    if (origin === "all") {
      setFilteredProduits(produits);
      return;
    }

    const originLower = origin.toLowerCase();
    const filtered = produits.filter((p) => {
      const origine = p.origine || "";
      return origine.toLowerCase().includes(originLower);
    });
    setFilteredProduits(filtered);
  };

  const renderProductItem = ({ item }) => {
    const isDubai = (item.origine || "").toLowerCase().includes("dubai");

    return (
      <TouchableOpacity
        style={styles.productCard}
        onPress={() => handleVoirProduit(item)}
        activeOpacity={0.9}
      >
        <View
          style={[
            styles.originBadge,
            isDubai ? styles.dubaiBadge : styles.franceBadge,
          ]}
        >
          <Text style={styles.originBadgeText}>
            {isDubai ? t("dubaiFlag") : t("franceFlag")}
          </Text>
        </View>

        <View style={styles.imageContainer}>
          <Image
            source={{ uri: item.image }}
            style={styles.image}
            resizeMode="contain"
          />
        </View>

        <View style={styles.productContent}>
          <Text style={styles.productName} numberOfLines={2}>
            {item.nom}
          </Text>

          {item.type && (
            <Text style={styles.productType} numberOfLines={1}>
              {item.typeKey ? t(item.typeKey) : item.type}
            </Text>
          )}

          {item.contenances && item.contenances.length > 0 && (
            <View style={styles.contenancesRow}>
              <Icon
                name="straighten"
                size={10 * SCALE}
                color="rgba(85, 85, 85, 0.7)"
              />
              <Text style={styles.contenancesText}>
                {item.contenances.join(" • ")}
              </Text>
            </View>
          )}

          {item.origine && (
            <View style={styles.origineRow}>
              <Icon
                name="place"
                size={10 * SCALE}
                color="rgba(85, 85, 85, 0.7)"
              />
              <Text style={styles.origineText}>{item.origine}</Text>
            </View>
          )}

          <View style={styles.priceContainer}>
            <Text style={styles.price}>{item.prix.toFixed(2)} €</Text>
            <Text style={styles.priceUnit}>{t("unitPrice")}</Text>
          </View>

          {statutProduit(item.id) !== "disponible" && (
            <Text style={{ color: "#d4af37", fontSize: 11, marginBottom: 4 }}>
              {statutProduit(item.id) === "indisponible"
                ? "Indisponible"
                : "Disponibilité non confirmée"}
            </Text>
          )}
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[
                styles.addButton,
                statutProduit(item.id) !== "disponible" && { opacity: 0.45 },
              ]}
              onPress={(e) => {
                e.stopPropagation();
                handleAjouterPanier(item);
              }}
              disabled={statutProduit(item.id) !== "disponible"}
              activeOpacity={0.8}
            >
              <Icon
                name="shopping-cart"
                size={13 * SCALE}
                color="#fff"
                style={styles.addButtonIcon}
              />
              <Text style={styles.addButtonText}>{t("addToCart")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.mainContainer}>
      <ImageBackground
        source={{ uri: BACKGROUND_SRC }}
        style={styles.backgroundImage}
        resizeMode="cover"
        onError={() => setBackgroundError(true)}
        blurRadius={backgroundError ? 0 : 6}
        pointerEvents="none"
      >
        <LinearGradient
          colors={[
            "rgba(16,19,29,0.95)",
            "rgba(16,19,29,0.78)",
            "rgba(32,38,56,0.72)",
          ]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.overlayScrim}
          pointerEvents="none"
        />
      </ImageBackground>

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <View style={styles.container}>
          <TopToolbar navigation={navigation} />

          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
            >
              <Icon name="arrow-back" size={16 * SCALE} color="#FFD700" />
            </TouchableOpacity>

            <View style={styles.headerContent}>
              <Icon name="category" size={18 * SCALE} color="#FFD700" />
              <View style={styles.headerTexts}>
                <Text style={styles.headerTitle}>{t("diversCollection")}</Text>
                <Text style={styles.headerSubtitle}>
                  {t("exceptionalPerfumes")}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.searchContainer}>
            <View style={styles.searchWrapper}>
              <Icon name="search" size={16 * SCALE} color="#FFD700" />
              <TextInput
                style={styles.searchInput}
                placeholder={
                  t("common.search_placeholder") || t("searchPerfume")
                }
                placeholderTextColor="rgba(255, 255, 255, 0.7)"
                value={searchQuery}
                onChangeText={handleSearch}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setSearchQuery("");
                    setActiveFilter("all");
                    setFilteredProduits(produits);
                  }}
                >
                  <Icon name="close" size={14 * SCALE} color="#FFD700" />
                </TouchableOpacity>
              )}
            </View>

            <Text style={styles.productCount}>
              {t("productsCount", { count: filteredProduits.length })}
            </Text>
          </View>

          <View style={styles.filtersContainer}>
            <TouchableOpacity
              style={[
                styles.filterButton,
                activeFilter === "all" && styles.filterButtonActive,
              ]}
              onPress={() => handleFilterByOrigin("all")}
            >
              <Text style={styles.filterButtonText}>{t("all")}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.filterButton,
                activeFilter === "dubai" && styles.filterButtonActive,
              ]}
              onPress={() => handleFilterByOrigin("dubai")}
            >
              <Text style={styles.filterButtonText}>{t("dubaiFlag")}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.filterButton,
                activeFilter === "france" && styles.filterButtonActive,
              ]}
              onPress={() => handleFilterByOrigin("france")}
            >
              <Text style={styles.filterButtonText}>{t("franceFlag")}</Text>
            </TouchableOpacity>
          </View>

          <FlatList
            key={`divers-grid-${refreshKey}`}
            data={filteredProduits}
            keyExtractor={(item) => item.id}
            numColumns={NUM_COLUMNS}
            contentContainerStyle={styles.gridContainer}
            showsVerticalScrollIndicator={false}
            renderItem={renderProductItem}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Icon
                  name="search-off"
                  size={35 * SCALE}
                  color="rgba(255, 215, 0, 0.5)"
                />
                <Text style={styles.emptyText}>{t("noProductsFound")}</Text>
              </View>
            }
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: "#10131D",
  },

  gradientBackground: {
    position: "absolute",
    width: "100%",
    height: "100%",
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

  safeArea: {
    flex: 1,
  },

  container: {
    flex: 1,
  },

  // HEADER LUXE

  header: {
    paddingTop: 15 * SCALE,
    paddingBottom: 15 * SCALE,
    paddingHorizontal: 15 * SCALE,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(16,19,29,0.94)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(231,201,143,0.45)",
  },

  backButton: {
    position: "absolute",
    left: 12 * SCALE,
    width: 36 * SCALE,
    height: 36 * SCALE,
    borderRadius: 18 * SCALE,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(231,201,143,0.12)",
    borderWidth: 1,
    borderColor: "#C6A66B",
  },

  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9 * SCALE,
  },

  headerTexts: {
    alignItems: "center",
  },

  headerTitle: {
    fontSize: 19 * SCALE,
    fontWeight: "800",
    color: "#E7C98F",
    textAlign: "center",
    letterSpacing: 1 * SCALE,
    textShadowColor: "rgba(231,201,143,0.25)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },

  headerSubtitle: {
    fontSize: 11 * SCALE,
    color: "#F6F1E8",
    marginTop: 3 * SCALE,
    textAlign: "center",
    letterSpacing: 0.7 * SCALE,
  },

  // RECHERCHE

  searchContainer: {
    paddingHorizontal: 13 * SCALE,
    paddingTop: 13 * SCALE,
    paddingBottom: 9 * SCALE,
  },

  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(16,19,29,0.88)",
    borderRadius: 14 * SCALE,
    paddingHorizontal: 13 * SCALE,
    paddingVertical: 9 * SCALE,
    marginBottom: 9 * SCALE,
    borderWidth: 1,
    borderColor: "#C6A66B",
    minHeight: 42 * SCALE,
  },

  searchInput: {
    flex: 1,
    marginLeft: 9 * SCALE,
    fontSize: 13 * SCALE,
    color: "#FBF8F1",
    textAlign: "left",
  },

  productCount: {
    fontSize: 11 * SCALE,
    color: "#E7C98F",
    textAlign: "center",
    fontWeight: "700",
    letterSpacing: 0.5 * SCALE,
  },

  // FILTRES

  filtersContainer: {
    flexDirection: "row",
    paddingHorizontal: 12 * SCALE,
    marginBottom: 12 * SCALE,
    gap: 8 * SCALE,
    justifyContent: "center",
  },

  filterButton: {
    paddingHorizontal: 16 * SCALE,
    paddingVertical: 7 * SCALE,
    borderRadius: 20 * SCALE,
    backgroundColor: "rgba(16,19,29,0.88)",
    borderWidth: 1,
    borderColor: "rgba(231,201,143,0.55)",
    alignItems: "center",
  },

  filterButtonActive: {
    backgroundColor: "#E7C98F",
    borderColor: "#E7C98F",
  },

  filterButtonText: {
    fontSize: 11 * SCALE,
    color: "#FBF8F1",
    fontWeight: "700",
    textAlign: "center",
  },

  // GRILLE PRODUITS

  gridContainer: {
    paddingHorizontal: 12 * SCALE,
    paddingBottom: 20 * SCALE,
  },

  productCard: {
    width: ITEM_WIDTH,
    margin: ITEM_MARGIN,
    marginBottom: 13 * SCALE,
    backgroundColor: "#FBF8F1",
    borderRadius: 15 * SCALE,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#C6A66B",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 6 * SCALE,
    elevation: 5,
  },

  // BADGES ORIGINE

  originBadge: {
    position: "absolute",
    top: 8 * SCALE,
    left: 8 * SCALE,
    paddingHorizontal: 8 * SCALE,
    paddingVertical: 4 * SCALE,
    borderRadius: 8 * SCALE,
    zIndex: 1,
    borderWidth: 1,
    borderColor: "rgba(231,201,143,0.8)",
  },

  dubaiBadge: {
    backgroundColor: "#8B6B35",
  },

  franceBadge: {
    backgroundColor: "#202638",
  },

  originBadgeText: {
    fontSize: 9 * SCALE,
    color: "#FFF8E9",
    fontWeight: "800",
    textAlign: "center",
  },

  // IMAGES

  imageContainer: {
    height: 105 * SCALE,
    backgroundColor: "#F6F1E8",
    justifyContent: "center",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(198,166,107,0.35)",
  },

  image: {
    width: "76%",
    height: "80%",
    resizeMode: "contain",
  },

  // INFORMATIONS PRODUIT

  productContent: {
    padding: 10 * SCALE,
    alignItems: "center",
    backgroundColor: "#FBF8F1",
  },

  productName: {
    fontSize: 13 * SCALE,
    fontWeight: "800",
    color: "#202638",
    marginBottom: 5 * SCALE,
    lineHeight: 16 * SCALE,
    minHeight: 32 * SCALE,
    textAlign: "center",
    width: "100%",
  },

  productType: {
    fontSize: 10 * SCALE,
    color: "#8B7047",
    marginBottom: 5 * SCALE,
    fontStyle: "italic",
    textAlign: "center",
    width: "100%",
  },

  contenancesRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4 * SCALE,
    gap: 4 * SCALE,
    width: "100%",
    justifyContent: "center",
  },

  contenancesText: {
    fontSize: 9 * SCALE,
    color: "#55504A",
    textAlign: "center",
  },

  origineRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 9 * SCALE,
    gap: 4 * SCALE,
    width: "100%",
    justifyContent: "center",
  },

  origineText: {
    fontSize: 9 * SCALE,
    color: "#8B7047",
    fontStyle: "italic",
    textAlign: "center",
  },

  // PRIX

  priceContainer: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 10 * SCALE,
    justifyContent: "center",
    backgroundColor: "#202638",
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 6 * SCALE,
    borderRadius: 10 * SCALE,
    borderWidth: 1,
    borderColor: "#C6A66B",
  },

  price: {
    fontSize: 16 * SCALE,
    fontWeight: "900",
    color: "#E7C98F",
    marginRight: 4 * SCALE,
    textAlign: "center",
  },

  priceUnit: {
    fontSize: 9 * SCALE,
    color: "#F6F1E8",
    textAlign: "center",
  },

  buttonRow: {
    flexDirection: "row",
    gap: 6 * SCALE,
    width: "100%",
    justifyContent: "center",
  },

  // BOUTON PANIER

  addButton: {
    backgroundColor: "#C6A66B",
    borderRadius: 10 * SCALE,
    paddingHorizontal: 10 * SCALE,
    paddingVertical: 8 * SCALE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    minWidth: 105 * SCALE,
    borderWidth: 1,
    borderColor: "#E7C98F",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 3,
    elevation: 3,
  },

  addButtonIcon: {
    marginRight: 5 * SCALE,
  },

  addButtonText: {
    color: "#10131D",
    fontSize: 11 * SCALE,
    fontWeight: "900",
    textAlign: "center",
  },

  // AUCUN PRODUIT

  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 50 * SCALE,
    backgroundColor: "rgba(16,19,29,0.88)",
    borderRadius: 16 * SCALE,
    marginHorizontal: 20 * SCALE,
    marginTop: 20 * SCALE,
    borderWidth: 1,
    borderColor: "#C6A66B",
  },

  emptyText: {
    fontSize: 14 * SCALE,
    color: "#E7C98F",
    fontWeight: "700",
    marginTop: 10 * SCALE,
    textAlign: "center",
  },
});
