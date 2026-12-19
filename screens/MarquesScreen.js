import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Animated,
  Dimensions,
  ImageBackground,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "react-native-vector-icons/MaterialIcons";
import { useAppTranslation } from "../hooks/useAppTranslation";
import { SafeAreaView } from "react-native-safe-area-context";
import { toutesLesMarques, produitsParMarque } from "../data/produitsData";
import TopToolbar from "../src/ui/TopToolbar";

const { width, height } = Dimensions.get("window");
const SCALE = Math.min(width / 430, height / 900, 0.85);

const ITEM_WIDTH = (width - 30 * SCALE) / 2;
const ITEM_HEIGHT = ITEM_WIDTH * 1.2;

const IMAGE_BASE_URL =
  "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/";

const BACKGROUND_IMAGE = `${IMAGE_BASE_URL}fond4.png`;

const COLLECTION_IMAGES = {
  "OUD DE DUBAI": `${IMAGE_BASE_URL}dubai-oudd.png`,
  "GOLD DE DUBAI": `${IMAGE_BASE_URL}dubai-goldd.png`,
  "DESERT DE DUBAI": `${IMAGE_BASE_URL}dubai-desert.png`,
  "ROYAL DE DUBAI": `${IMAGE_BASE_URL}dubai-royal.png`,
  "LATTAFA PRIDE": `${IMAGE_BASE_URL}dubai-lattafa.png`,
  "MUSK COLLECTION": `${IMAGE_BASE_URL}dubai-musk.png`,
  "KHAIR COLLECTION": `${IMAGE_BASE_URL}dubai-khair.png`,
  "GULF ORCHID": `${IMAGE_BASE_URL}dubai-gulf-orchid.png`,
  "YARA COLLECTION": `${IMAGE_BASE_URL}dubai-yaraa.png`,
  "AMEERAT COLLECTION": `${IMAGE_BASE_URL}dubai-ameerat.png`,
  "OUD & ORIENTAL": `${IMAGE_BASE_URL}dubai-oud.png`,
  "FAKHAR COLLECTION": `${IMAGE_BASE_URL}dubai-fakhar.png`,
  "PHILOS COLLECTION": `${IMAGE_BASE_URL}dubai-philos.png`,
  "ITHRA COLLECTION": `${IMAGE_BASE_URL}dubai-ithra.png`,
  "CRÈME & SOINS": `${IMAGE_BASE_URL}dubai-soins.png`,
  "COLLECTION DIVERS": `${IMAGE_BASE_URL}dubai-divers.png`,
  "EAU DE MILKY": `${IMAGE_BASE_URL}dubai-milky.png`,
  COFFRETS: `${IMAGE_BASE_URL}dubai-coffrets.png`,
  BRUMES: `${IMAGE_BASE_URL}dubai-brumes.png`,
  "AIR FRESHENERS": `${IMAGE_BASE_URL}dubai-air-fresh.png`,
};

const COLLECTION_THEMES = {
  "OUD DE DUBAI": { couleur1: "#8B7355", couleur2: "#D4AF37" },
  "GOLD DE DUBAI": { couleur1: "#FFD700", couleur2: "#DAA520" },
  "DESERT DE DUBAI": { couleur1: "#8B4513", couleur2: "#D2691E" },
  "ROYAL DE DUBAI": { couleur1: "#4B0082", couleur2: "#8A2BE2" },
  "LATTAFA PRIDE": { couleur1: "#800000", couleur2: "#FF0000" },
  "MUSK COLLECTION": { couleur1: "#6A5ACD", couleur2: "#9370DB" },
  "KHAIR COLLECTION": { couleur1: "#228B22", couleur2: "#32CD32" },
  "GULF ORCHID": { couleur1: "#FF69B4", couleur2: "#FF1493" },
  "YARA COLLECTION": { couleur1: "#FFB6C1", couleur2: "#FF69B4" },
  "AMEERAT COLLECTION": { couleur1: "#9932CC", couleur2: "#BA55D3" },
  "OUD & ORIENTAL": { couleur1: "#8B4513", couleur2: "#A0522D" },
  "FAKHAR COLLECTION": { couleur1: "#000080", couleur2: "#4169E1" },
  "PHILOS COLLECTION": { couleur1: "#B22222", couleur2: "#DC143C" },
  "ITHRA COLLECTION": { couleur1: "#FF6347", couleur2: "#FF4500" },
  "CRÈME & SOINS": { couleur1: "#FFE4E1", couleur2: "#FFB6C1" },
  "COLLECTION DIVERS": { couleur1: "#2F4F4F", couleur2: "#696969" },
  "EAU DE MILKY": { couleur1: "#F0E68C", couleur2: "#FFFACD" },
  COFFRETS: { couleur1: "#DAA520", couleur2: "#FFD700" },
  BRUMES: { couleur1: "#87CEEB", couleur2: "#ADD8E6" },
  "AIR FRESHENERS": { couleur1: "#20B2AA", couleur2: "#40E0D0" },
};

export default function MarquesScreen({ navigation }) {
  const { t, i18n } = useAppTranslation();
  const [recherche, setRecherche] = useState("");
  const [debouncedRecherche, setDebouncedRecherche] = useState("");
  const [imageErrors, setImageErrors] = useState({});
  const [rechercheParProduit, setRechercheParProduit] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const [refreshKey, setRefreshKey] = useState(0);
  const debounceRef = useRef(null);

  useEffect(() => {
    setRefreshKey((prev) => prev + 1);
  }, [i18n.language]);

  const getCollectionDescription = (marque) => {
    const translations = {
      "OUD DE DUBAI":
        t("collections.oud_de_dubai") ||
        t("collection_descriptions.OUD DE DUBAI"),
      "GOLD DE DUBAI":
        t("collections.gold_de_dubai") ||
        t("collection_descriptions.GOLD DE DUBAI"),
      "DESERT DE DUBAI":
        t("collections.desert_de_dubai") ||
        t("collection_descriptions.DESERT DE DUBAI"),
      "ROYAL DE DUBAI":
        t("collections.royal_de_dubai") ||
        t("collection_descriptions.ROYAL DE DUBAI"),
      "LATTAFA PRIDE":
        t("collections.lattafa_pride") ||
        t("collection_descriptions.LATTAFA PRIDE"),
      "MUSK COLLECTION":
        t("collections.musk_collection") ||
        t("collection_descriptions.MUSK COLLECTION"),
      "KHAIR COLLECTION":
        t("collections.khair_collection") ||
        t("collection_descriptions.KHAIR COLLECTION"),
      "GULF ORCHID":
        t("collections.gulf_orchid") ||
        t("collection_descriptions.GULF ORCHID"),
      "YARA COLLECTION":
        t("collections.yara_collection") ||
        t("collection_descriptions.YARA COLLECTION"),
      "AMEERAT COLLECTION":
        t("collections.ameerat_collection") ||
        t("collection_descriptions.AMEERAT COLLECTION"),
      "OUD & ORIENTAL":
        t("collections.oud_oriental") ||
        t("collection_descriptions.OUD & ORIENTAL"),
      "FAKHAR COLLECTION":
        t("collections.fakhar_collection") ||
        t("collection_descriptions.FAKHAR COLLECTION"),
      "PHILOS COLLECTION":
        t("collections.philos_collection") ||
        t("collection_descriptions.PHILOS COLLECTION"),
      "ITHRA COLLECTION":
        t("collections.ithra_collection") ||
        t("collection_descriptions.ITHRA COLLECTION"),
      "CRÈME & SOINS":
        t("collections.creme_soins") ||
        t("collection_descriptions.CRÈME & SOINS"),
      "COLLECTION DIVERS":
        t("collections.collection_divers") ||
        t("collection_descriptions.COLLECTION DIVERS"),
      "EAU DE MILKY":
        t("collections.eau_de_milky") ||
        t("collection_descriptions.EAU DE MILKY"),
      COFFRETS:
        t("collections.coffrets") || t("collection_descriptions.COFFRETS"),
      BRUMES: t("collections.brumes") || t("collection_descriptions.BRUMES"),
      "AIR FRESHENERS":
        t("collections.air_fresheners") ||
        t("collection_descriptions.AIR FRESHENERS"),
    };

    return (
      translations[marque] || t("collections.default_description", { marque })
    );
  };

  const COLLECTION_KEY_MAP = {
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

  const allCollections = toutesLesMarques.map((marque) => {
    const nomTraduit = COLLECTION_KEY_MAP[marque]
      ? t(COLLECTION_KEY_MAP[marque])
      : marque;
    return {
      id: marque,
      nom: nomTraduit,
      description: getCollectionDescription(marque),
      couleur1: COLLECTION_THEMES[marque]?.couleur1 || "#0c2461",
      couleur2: COLLECTION_THEMES[marque]?.couleur2 || "#FFD700",
      note:
        t("collections.product_count", {
          count: produitsParMarque[marque]?.length || 0,
        }) || `${produitsParMarque[marque]?.length || 0} ${t("products")}`,
      imageUrl:
        COLLECTION_IMAGES[marque] || `${IMAGE_BASE_URL}dubai-collection.png`,
      produitsCount: produitsParMarque[marque]?.length || 0,
    };
  });

  const collectionsFiltrees = allCollections.filter((collection) => {
    if (
      collection.nom.toLowerCase().includes(debouncedRecherche.toLowerCase()) ||
      collection.description
        .toLowerCase()
        .includes(debouncedRecherche.toLowerCase())
    ) {
      return true;
    }

    if (debouncedRecherche.trim() !== "") {
      const produitsCollection = produitsParMarque[collection.id] || [];
      return produitsCollection.some((produit) =>
        produit.nom?.toLowerCase().includes(debouncedRecherche.toLowerCase()),
      );
    }

    return false;
  });

  const groupedCollections = [];
  for (let i = 0; i < collectionsFiltrees.length; i += 2) {
    groupedCollections.push({
      id: `row-${i}-${refreshKey}`,
      left: collectionsFiltrees[i],
      right: collectionsFiltrees[i + 1],
    });
  }

  const handleSearchChange = (text) => {
    setRecherche(text);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 120 * SCALE,
        useNativeDriver: true,
      }).start(() => {
        setDebouncedRecherche(text);

        if (text.trim()) {
          let trouve = false;
          const searchLower = text.toLowerCase();

          for (const produits of Object.values(produitsParMarque)) {
            if (
              produits.some((p) => p.nom?.toLowerCase().includes(searchLower))
            ) {
              trouve = true;
              break;
            }
          }
          setRechercheParProduit(trouve);
        } else {
          setRechercheParProduit(false);
        }

        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200 * SCALE,
          useNativeDriver: true,
        }).start();
      });
    }, 180);
  };

  const handleImageError = (collectionId) => {
    setImageErrors((prev) => ({ ...prev, [collectionId]: true }));
  };

  const navigateToCollection = (collection) => {
    navigation.navigate("Catalogue", {
      marque: collection.id,
      titre:
        t("screens.catalogue_title", { collection: collection.nom }) ||
        `${t("collection")} ${collection.nom}`,
      couleur1: collection.couleur1,
      couleur2: collection.couleur2,
    });
  };

  const renderCollectionImage = (collection) => {
    const hasError = imageErrors[collection.id];

    if (hasError) {
      return (
        <View
          style={[
            styles.imagePlaceholder,
            { backgroundColor: collection.couleur1 + "40" },
          ]}
        >
          <Icon name="image" size={28 * SCALE} color={collection.couleur2} />
        </View>
      );
    }

    return (
      <Image
        source={{ uri: collection.imageUrl }}
        style={styles.collectionImage}
        resizeMode="cover"
        onError={() => handleImageError(collection.id)}
      />
    );
  };

  const renderCollectionCard = (collection) => {
    if (!collection)
      return <View style={[styles.collectionCard, styles.emptyCard]} />;

    return (
      <TouchableOpacity
        key={`${collection.id}-${refreshKey}`}
        activeOpacity={0.9}
        onPress={() => navigateToCollection(collection)}
        style={styles.collectionCard}
      >
        <View style={styles.imageContainer}>
          {renderCollectionImage(collection)}

          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.5)"]}
            style={styles.imageOverlay}
          />

          <View style={styles.imageTitleContainer}>
            <Text style={styles.imageTitle}>{collection.nom}</Text>
          </View>

          <View style={styles.countBadge}>
            <Icon name="spa" size={10 * SCALE} color="#FFD700" />
            <Text style={styles.countText}>{collection.produitsCount}</Text>
          </View>
        </View>

        <View style={styles.descriptionContainer}>
          <Text style={styles.collectionDescription} numberOfLines={2}>
            {collection.description}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.mainContainer}>
      <ImageBackground
        source={{ uri: BACKGROUND_IMAGE }}
        style={styles.backgroundImage}
        resizeMode="cover"
      >
        <LinearGradient
          colors={["rgba(12,36,97,0.95)", "rgba(12,36,97,0.65)"]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.overlayScrim}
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
              <Icon name="spa" size={18 * SCALE} color="#FFD700" />
              <View style={styles.headerTexts}>
                <Text style={styles.headerTitle}>
                  {t("app.name") || "MISS ODORA"}
                </Text>
                <Text style={styles.headerSubtitle}>
                  {t("app.subtitle") || "LUXE PARFUMÉ DE DUBAÏ"}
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
                  t("common.search_placeholder") || t("searchCollection")
                }
                placeholderTextColor="rgba(255, 255, 255, 0.7)"
                value={recherche}
                onChangeText={handleSearchChange}
              />
              {recherche.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setRecherche("");
                    setDebouncedRecherche("");
                    setRechercheParProduit(false);
                  }}
                >
                  <Icon name="close" size={14 * SCALE} color="#FFD700" />
                </TouchableOpacity>
              )}
            </View>
            <Text style={styles.collectionCount}>
              {t("collections.available", {
                count: collectionsFiltrees.length,
              }) || `${collectionsFiltrees.length} ${t("collections")}`}
            </Text>
          </View>

          {debouncedRecherche.trim() !== "" && rechercheParProduit && (
            <View style={styles.productSearchIndicator}>
              <Icon name="info" size={14 * SCALE} color="#FFD700" />
              <Text style={styles.productSearchText}>
                {t("search.by_product", { product: debouncedRecherche }) ||
                  `Collection contenant "${debouncedRecherche}"`}
              </Text>
            </View>
          )}

          <FlatList
            key={`collections-grid-${refreshKey}`}
            data={groupedCollections}
            keyExtractor={(item) => item.id}
            numColumns={1}
            contentContainerStyle={styles.gridContainer}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <Animated.View
                style={[
                  styles.rowContainer,
                  {
                    opacity: fadeAnim,
                    transform: [
                      {
                        translateY: fadeAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [20, 0],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View style={styles.column}>
                  {renderCollectionCard(item.left)}
                </View>
                <View style={styles.columnSpacing} />
                <View style={styles.column}>
                  {renderCollectionCard(item.right)}
                </View>
              </Animated.View>
            )}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Icon
                  name="search-off"
                  size={35 * SCALE}
                  color="rgba(255, 215, 0, 0.5)"
                />
                <Text style={styles.emptyText}>
                  {t("common.no_results") || t("noCollectionFound")}
                </Text>
                <Text style={styles.emptySubtext}>
                  {t("common.try_another_search") || t("tryAnotherSearch")}
                </Text>
                <TouchableOpacity
                  style={styles.resetButton}
                  onPress={() => {
                    setRecherche("");
                    setDebouncedRecherche("");
                    setRechercheParProduit(false);
                  }}
                >
                  <Text style={styles.resetButtonText}>
                    {t("common.view_all_collections") ||
                      t("viewAllCollections")}
                  </Text>
                </TouchableOpacity>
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
    backgroundColor: "#0c2461",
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
    backgroundColor: "rgba(12, 36, 97, 0.9)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 215, 0, 0.1)",
  },
  backButton: {
    position: "absolute",
    left: 12 * SCALE,
    width: 36 * SCALE,
    height: 36 * SCALE,
    borderRadius: 18 * SCALE,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255, 215, 0, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.3)",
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
    fontSize: 18 * SCALE,
    fontWeight: "700",
    color: "#FFD700",
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.8)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  headerSubtitle: {
    fontSize: 11 * SCALE,
    color: "#FFFFFF",
    marginTop: 2 * SCALE,
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.8)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },

  searchContainer: {
    padding: 12 * SCALE,
    paddingBottom: 8 * SCALE,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(12, 36, 97, 0.2)",
    borderRadius: 12 * SCALE,
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 8 * SCALE,
    marginBottom: 8 * SCALE,
    borderWidth: 1.5,
    borderColor: "rgba(255, 215, 0, 0.4)",
  },
  searchInput: {
    flex: 1,
    marginLeft: 8 * SCALE,
    fontSize: 13 * SCALE,
    color: "#fff",
    textAlign: "left",
  },
  collectionCount: {
    fontSize: 11 * SCALE,
    color: "#FFD700",
    textAlign: "center",
    fontWeight: "600",
    textShadowColor: "rgba(0, 0, 0, 0.4)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },

  productSearchIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6 * SCALE,
    marginTop: -4 * SCALE,
    marginBottom: 12 * SCALE,
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 6 * SCALE,
    backgroundColor: "rgba(255, 215, 0, 0.15)",
    borderRadius: 20 * SCALE,
    borderWidth: 1,
    borderColor: "#FFD700",
    alignSelf: "center",
  },
  productSearchText: {
    fontSize: 10 * SCALE,
    color: "#FFD700",
    fontWeight: "600",
    textAlign: "center",
  },

  gridContainer: {
    paddingHorizontal: 12 * SCALE,
    paddingBottom: 15 * SCALE,
  },
  rowContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10 * SCALE,
  },
  column: {
    flex: 1,
  },
  columnSpacing: {
    width: 10 * SCALE,
  },

  collectionCard: {
    width: ITEM_WIDTH,
    height: ITEM_HEIGHT,
    borderRadius: 16 * SCALE,
    overflow: "hidden",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
    position: "relative",
  },
  emptyCard: {
    backgroundColor: "transparent",
    borderWidth: 0,
  },

  imageContainer: {
    width: "100%",
    height: ITEM_WIDTH,
    position: "relative",
  },
  collectionImage: {
    width: "100%",
    height: "100%",
  },
  imagePlaceholder: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.1)",
  },
  imageOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 50 * SCALE,
  },
  imageTitleContainer: {
    position: "absolute",
    bottom: 10 * SCALE,
    left: 10 * SCALE,
    right: 10 * SCALE,
    alignItems: "center",
  },
  imageTitle: {
    fontSize: 13 * SCALE,
    fontWeight: "700",
    color: "#FFD700",
    textShadowColor: "rgba(0, 0, 0, 0.8)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
    textAlign: "center",
  },
  countBadge: {
    position: "absolute",
    top: 8 * SCALE,
    right: 8 * SCALE,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    paddingHorizontal: 8 * SCALE,
    paddingVertical: 4 * SCALE,
    borderRadius: 10 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.3)",
    gap: 4 * SCALE,
  },
  countText: {
    fontSize: 10 * SCALE,
    color: "#FFD700",
    fontWeight: "700",
    textAlign: "center",
  },

  descriptionContainer: {
    paddingHorizontal: 10 * SCALE,
    paddingVertical: 8 * SCALE,
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  collectionDescription: {
    fontSize: 11 * SCALE,
    color: "rgba(255, 255, 255, 0.95)",
    lineHeight: 14 * SCALE,
    fontWeight: "500",
    textAlign: "center",
  },

  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40 * SCALE,
    paddingHorizontal: 25 * SCALE,
    backgroundColor: "rgba(12, 36, 97, 0.5)",
    borderRadius: 20 * SCALE,
    marginTop: 20 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.1)",
  },
  emptyText: {
    fontSize: 16 * SCALE,
    color: "#FFD700",
    fontWeight: "600",
    marginTop: 12 * SCALE,
    marginBottom: 6 * SCALE,
    textAlign: "center",
  },
  emptySubtext: {
    fontSize: 12 * SCALE,
    color: "rgba(255, 255, 255, 0.8)",
    textAlign: "center",
    marginBottom: 20 * SCALE,
    fontWeight: "500",
  },
  resetButton: {
    backgroundColor: "rgba(255, 215, 0, 0.15)",
    paddingHorizontal: 20 * SCALE,
    paddingVertical: 8 * SCALE,
    borderRadius: 12 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.3)",
    alignItems: "center",
  },
  resetButtonText: {
    color: "#FFD700",
    fontWeight: "600",
    fontSize: 11 * SCALE,
    textAlign: "center",
  },
});
