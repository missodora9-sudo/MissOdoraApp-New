// screens/FemmeScreen.js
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
import { LinearGradient } from "expo-linear-gradient";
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
  "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/MissOdora_3_Femme.png";
const BACKGROUND_SRC = BACKGROUND_URL;

export default function FemmeScreen({ navigation }) {
  const { t, i18n } = useAppTranslation();
  const [backgroundError, setBackgroundError] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // ✅ Filtre Femme : type contient "Femme" OU "Unisexe"
  const produitsFemme = getAllProduits().filter((p) => {
    const type = (p.type || "").toLowerCase();
    return type.includes("femme") || type.includes("unisexe");
  });

  const [filteredProduits, setFilteredProduits] = useState(produitsFemme);

  useEffect(() => {
    setRefreshKey((prev) => prev + 1);
  }, [i18n.language]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredProduits(produitsFemme);
      return;
    }
    const searchLower = searchQuery.toLowerCase();
    const filtered = produitsFemme.filter((p) => {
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
      >
        <LinearGradient
          colors={["rgba(255,255,255,0.08)", "rgba(255,255,255,0.08)"]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.overlayScrim}
          pointerEvents="none"
        />
      </ImageBackground>

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <View style={styles.container}>
          <TopToolbar navigation={navigation} theme="awan" />

          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
            >
              <Icon name="arrow-back" size={20 * SCALE} color="#FFF0D0" />
            </TouchableOpacity>

            <View style={styles.headerContent}>
              <Icon name="woman" size={18 * SCALE} color="#FFD700" />
              <View style={styles.headerTexts}>
                <Text style={styles.headerTitle}>
                  {t("womenCatalog") || "Femme"}
                </Text>
                <Text style={styles.headerSubtitle}>
                  {t("womenCollection") || "Parfums & soins"}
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
                placeholderTextColor="#FFFFFF"
                value={searchQuery}
                onChangeText={handleSearch}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setSearchQuery("");
                    setFilteredProduits(produitsFemme);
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
            key={`femme-grid-${refreshKey}`}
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
    backgroundColor: "#FFF0F3",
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

  header: {
    paddingTop: 15 * SCALE,
    paddingBottom: 15 * SCALE,
    paddingHorizontal: 15 * SCALE,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,240,243,0.97)",
    borderBottomWidth: 1,
    borderBottomColor: "#E8B9C5",
  },
  backButton: {
    position: "absolute",
    left: 12 * SCALE,
    width: 38 * SCALE,
    height: 38 * SCALE,
    borderRadius: 19 * SCALE,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#765334",
    borderWidth: 1.5,
    borderColor: "#E8CC96",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 5,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8 * SCALE,
  },
  headerTexts: {
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 19 * SCALE,
    fontWeight: "800",
    color: "#B76E87",
    textAlign: "center",
  },
  headerSubtitle: {
    fontSize: 11 * SCALE,
    color: "#8D6474",
    marginTop: 3 * SCALE,
    textAlign: "center",
  },

  searchContainer: {
    padding: 12 * SCALE,
    paddingBottom: 8 * SCALE,
  },

  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#C6A16B",
    borderRadius: 15 * SCALE,
    paddingHorizontal: 14 * SCALE,
    paddingVertical: 11 * SCALE,
    marginBottom: 8 * SCALE,
    borderWidth: 1,
    borderColor: "#E5C995",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 4,
  },

  searchInput: {
    flex: 1,
    marginLeft: 8 * SCALE,
    fontSize: 13 * SCALE,
    color: "#FFFFFF",
    textAlign: "left",
  },
  productCount: {
    fontSize: 11 * SCALE,
    color: "#B76E87",
    textAlign: "center",
    fontWeight: "700",
  },

  gridContainer: {
    paddingHorizontal: 12 * SCALE,
    paddingBottom: 110 * SCALE,
  },
  productCard: {
    width: ITEM_WIDTH,
    margin: ITEM_MARGIN,
    backgroundColor: "#FFFAFB",
    borderRadius: 15 * SCALE,
    overflow: "hidden",
    marginBottom: 12 * SCALE,
    shadowColor: "#B76E87",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 5 * SCALE,
    elevation: 3,
    borderWidth: 1,
    borderColor: "#E8C4CF",
  },
  originBadge: {
    position: "absolute",
    top: 8 * SCALE,
    left: 8 * SCALE,
    paddingHorizontal: 7 * SCALE,
    paddingVertical: 4 * SCALE,
    borderRadius: 8 * SCALE,
    zIndex: 1,
  },
  dubaiBadge: {
    backgroundColor: "#C6A16B",
  },
  franceBadge: {
    backgroundColor: "#C78398",
  },
  originBadgeText: {
    fontSize: 9 * SCALE,
    color: "#FFFFFF",
    fontWeight: "bold",
    textAlign: "center",
  },
  imageContainer: {
    height: 105 * SCALE,
    backgroundColor: "#FFF0F3",
    justifyContent: "center",
    alignItems: "center",
  },
  image: {
    width: "76%",
    height: "78%",
    resizeMode: "contain",
  },
  productContent: {
    padding: 10 * SCALE,
    alignItems: "center",
    backgroundColor: "#FFFAFB",
  },
  productName: {
    fontSize: 13 * SCALE,
    fontWeight: "800",
    color: "#583B49",
    marginBottom: 4 * SCALE,
    lineHeight: 16 * SCALE,
    minHeight: 32 * SCALE,
    textAlign: "center",
    width: "100%",
  },
  productType: {
    fontSize: 10 * SCALE,
    color: "#B76E87",
    marginBottom: 4 * SCALE,
    fontStyle: "italic",
    textAlign: "center",
    width: "100%",
  },
  contenancesRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 3 * SCALE,
    gap: 3 * SCALE,
    width: "100%",
    justifyContent: "center",
  },
  contenancesText: {
    fontSize: 9 * SCALE,
    color: "#806A73",
    textAlign: "center",
  },
  origineRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8 * SCALE,
    gap: 3 * SCALE,
    width: "100%",
    justifyContent: "center",
  },
  origineText: {
    fontSize: 9 * SCALE,
    color: "#92717E",
    fontStyle: "italic",
    textAlign: "center",
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 4 * SCALE,
    justifyContent: "center",
    backgroundColor: "#F6DCE3",
    paddingHorizontal: 10 * SCALE,
    paddingVertical: 5 * SCALE,
    borderRadius: 9 * SCALE,
    borderWidth: 1,
    borderColor: "#E8B9C5",
  },
  price: {
    fontSize: 16 * SCALE,
    fontWeight: "800",
    color: "#B76E87",
    marginRight: 3 * SCALE,
    textAlign: "center",
  },
  priceUnit: {
    fontSize: 10 * SCALE,
    color: "#806A73",
    textAlign: "center",
  },

  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 50 * SCALE,
    backgroundColor: "rgba(255,250,251,0.96)",
    borderRadius: 15 * SCALE,
    marginHorizontal: 20 * SCALE,
    marginTop: 20 * SCALE,
    borderWidth: 1,
    borderColor: "#E8B9C5",
  },
  emptyText: {
    fontSize: 14 * SCALE,
    color: "#B76E87",
    fontWeight: "700",
    marginTop: 8 * SCALE,
    textAlign: "center",
  },
});
