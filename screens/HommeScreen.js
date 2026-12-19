// screens/HommeScreen.js
import React, { useState, useEffect } from "react";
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
import Icon from "react-native-vector-icons/MaterialIcons";
import { useAppTranslation } from "../hooks/useAppTranslation";
import { SafeAreaView } from "react-native-safe-area-context";
import { getAllProduits } from "../data/produitsData";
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
  brandConfig && brandConfig.backgrounds && brandConfig.backgrounds.hommeScreen
    ? brandConfig.backgrounds.hommeScreen
    : BACKGROUND_URL;

export default function HommeScreen({ navigation }) {
  const { t, i18n } = useAppTranslation();
  const [backgroundError, setBackgroundError] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // âœ… Filtre Homme : type contient "Homme" OU "Unisexe"
  const produitsHomme = getAllProduits().filter((p) => {
    const type = (p.type || "").toLowerCase();
    return type.includes("homme") || type.includes("unisexe");
  });

  const [filteredProduits, setFilteredProduits] = useState(produitsHomme);

  useEffect(() => {
    setRefreshKey((prev) => prev + 1);
  }, [i18n.language]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredProduits(produitsHomme);
      return;
    }
    const searchLower = searchQuery.toLowerCase();
    const filtered = produitsHomme.filter((p) => {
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
  }, [searchQuery]);

  const handleVoirProduit = (produit) => {
    navigation.navigate("Produit", { produit });
  };

  const handleSearch = (query) => {
    setSearchQuery(query);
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
                {item.contenances.join(" â€¢ ")}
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
        blurRadius={0}
        pointerEvents="none"
      />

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
              <Icon name="man" size={18 * SCALE} color="#FFD700" />
              <View style={styles.headerTexts}>
                <Text style={styles.headerTitle}>
                  {t("menCatalog") || "Homme"}
                </Text>
                <Text style={styles.headerSubtitle}>
                  {t("menCollection") || "Parfums & accessoires"}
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
                    setFilteredProduits(produitsHomme);
                  }}
                >
                  <Icon name="close" size={14 * SCALE} color="#FFD700" />
                </TouchableOpacity>
              )}
            </View>

            <Text style={styles.productCount}>
              {filteredProduits.length} {t("products") || "produits"}
            </Text>
          </View>

          <FlatList
            key={`homme-grid-${refreshKey}`}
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
  // FOND PRINCIPAL
  mainContainer: {
    flex: 1,
    backgroundColor: "#0B1020",
  },

  backgroundImage: {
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

  // EN-TÃŠTE LUXE
  header: {
    paddingTop: 17 * SCALE,
    paddingBottom: 17 * SCALE,
    paddingHorizontal: 18 * SCALE,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(8, 13, 27, 0.94)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(198, 166, 107, 0.55)",
    shadowColor: "#C6A66B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },

  backButton: {
    position: "absolute",
    left: 14 * SCALE,
    width: 38 * SCALE,
    height: 38 * SCALE,
    borderRadius: 19 * SCALE,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(198, 166, 107, 0.13)",
    borderWidth: 1,
    borderColor: "#C6A66B",
  },

  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10 * SCALE,
  },

  headerTexts: {
    alignItems: "center",
  },

  headerTitle: {
    fontSize: 21 * SCALE,
    fontWeight: "800",
    color: "#E8CC96",
    textAlign: "center",
    letterSpacing: 1.5,
    textShadowColor: "rgba(198, 166, 107, 0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },

  headerSubtitle: {
    fontSize: 10 * SCALE,
    color: "#F5EBDD",
    marginTop: 4 * SCALE,
    textAlign: "center",
    letterSpacing: 1.2,
  },

  // RECHERCHE
  searchContainer: {
    paddingHorizontal: 15 * SCALE,
    paddingTop: 15 * SCALE,
    paddingBottom: 10 * SCALE,
  },

  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(12, 18, 34, 0.92)",
    borderRadius: 16 * SCALE,
    paddingHorizontal: 14 * SCALE,
    paddingVertical: 11 * SCALE,
    marginBottom: 9 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(198, 166, 107, 0.65)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },

  searchInput: {
    flex: 1,
    marginLeft: 10 * SCALE,
    fontSize: 13 * SCALE,
    color: "#FFFFFF",
    textAlign: "left",
  },

  productCount: {
    fontSize: 11 * SCALE,
    color: "#E8CC96",
    textAlign: "center",
    fontWeight: "700",
    letterSpacing: 1,
  },

  // GRILLE DES PARFUMS
  gridContainer: {
    paddingHorizontal: 12 * SCALE,
    paddingTop: 5 * SCALE,
    paddingBottom: 110 * SCALE,
  },

  // CARTE PRODUIT
  productCard: {
    width: ITEM_WIDTH,
    margin: ITEM_MARGIN,
    marginBottom: 14 * SCALE,
    backgroundColor: "rgba(13, 19, 34, 0.97)",
    borderRadius: 17 * SCALE,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(198, 166, 107, 0.75)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.35,
    shadowRadius: 7,
    elevation: 6,
  },

  // BADGE ORIGINE
  originBadge: {
    position: "absolute",
    top: 9 * SCALE,
    left: 9 * SCALE,
    paddingHorizontal: 8 * SCALE,
    paddingVertical: 5 * SCALE,
    borderRadius: 9 * SCALE,
    zIndex: 2,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },

  dubaiBadge: {
    backgroundColor: "#B38A45",
  },

  franceBadge: {
    backgroundColor: "#263B64",
  },

  originBadgeText: {
    fontSize: 9 * SCALE,
    color: "#FFFFFF",
    fontWeight: "800",
    textAlign: "center",
  },

  // IMAGE DU PARFUM
  imageContainer: {
    height: 112 * SCALE,
    backgroundColor: "#F5EBDD",
    justifyContent: "center",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(198, 166, 107, 0.7)",
  },

  image: {
    width: "82%",
    height: "88%",
    resizeMode: "contain",
  },

  // INFORMATIONS PRODUIT
  productContent: {
    paddingHorizontal: 9 * SCALE,
    paddingTop: 11 * SCALE,
    paddingBottom: 12 * SCALE,
    alignItems: "center",
    backgroundColor: "rgba(13, 19, 34, 0.98)",
  },

  productName: {
    fontSize: 13 * SCALE,
    fontWeight: "800",
    color: "#E8CC96",
    marginBottom: 5 * SCALE,
    lineHeight: 17 * SCALE,
    minHeight: 34 * SCALE,
    textAlign: "center",
    width: "100%",
  },

  productType: {
    fontSize: 10 * SCALE,
    color: "#F5EBDD",
    marginBottom: 7 * SCALE,
    fontStyle: "italic",
    textAlign: "center",
    width: "100%",
  },

  // CONTENANCES
  contenancesRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 5 * SCALE,
    gap: 4 * SCALE,
    width: "100%",
    justifyContent: "center",
  },

  contenancesText: {
    fontSize: 9 * SCALE,
    color: "#E7DCC9",
    textAlign: "center",
  },

  // ORIGINE
  origineRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10 * SCALE,
    gap: 4 * SCALE,
    width: "100%",
    justifyContent: "center",
  },

  origineText: {
    fontSize: 9 * SCALE,
    color: "#C6A66B",
    fontStyle: "italic",
    textAlign: "center",
  },

  // PRIX
  priceContainer: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    backgroundColor: "rgba(198, 166, 107, 0.13)",
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 7 * SCALE,
    borderRadius: 11 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(198, 166, 107, 0.65)",
    minWidth: "75%",
  },

  price: {
    fontSize: 17 * SCALE,
    fontWeight: "900",
    color: "#E8CC96",
    marginRight: 4 * SCALE,
    textAlign: "center",
  },

  priceUnit: {
    fontSize: 9 * SCALE,
    color: "#F5EBDD",
    textAlign: "center",
  },

  // AUCUN PRODUIT TROUVÃ‰
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 50 * SCALE,
    backgroundColor: "rgba(13, 19, 34, 0.95)",
    borderRadius: 18 * SCALE,
    borderWidth: 1,
    borderColor: "#C6A66B",
    marginHorizontal: 20 * SCALE,
    marginTop: 20 * SCALE,
  },

  emptyText: {
    fontSize: 14 * SCALE,
    color: "#E8CC96",
    fontWeight: "700",
    marginTop: 10 * SCALE,
    textAlign: "center",
  },
});
