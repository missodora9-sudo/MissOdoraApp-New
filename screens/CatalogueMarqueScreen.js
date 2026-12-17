import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "react-native-vector-icons/MaterialIcons";
import { getProduitsByMarque } from "../data/produitsData";
import { getPrixByProduitEtContenance, getContenancesDisponibles } from "../data/prixParContenance";
import { SafeAreaView } from "react-native-safe-area-context"; // AJOUTÉ ICI
import { useAppTranslation } from "../hooks/useAppTranslation";
import BrandButton from "../src/ui/BrandButton";
import { brandConfig } from "../src/ui/theme";

const { width, height } = Dimensions.get("window");
const SCALE = Math.min(width / 430, height / 900, 0.75);

const NUM_COLUMNS = 2;
const ITEM_MARGIN = 6 * SCALE;
const ITEM_WIDTH = (width - ITEM_MARGIN * (NUM_COLUMNS + 1)) / NUM_COLUMNS;

/* ===================== UTILS RAPIDES ===================== */

const getCollectionColors = (marque) => {
  const map = {
    "OUD DE DUBAI": ["#8B7355", "#D4AF37"],
    "GOLD DE DUBAI": ["#FFD700", "#DAA520"],
    "DESERT DE DUBAI": ["#8B4513", "#D2691E"],
    "ROYAL DE DUBAI": ["#4B0082", "#8A2BE2"],
    "MODERN DE DUBAI": ["#1E90FF", "#00BFFF"],
    "HERITAGE DE DUBAI": ["#2F4F4F", "#696969"],
    "EXCLUSIVE DE DUBAI": ["#000000", "#363636"],
  };
  return map[marque] || ["#0c2461", "#1e3799"];
};

const DEFAULT_IMAGE = "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/default-image.png";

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

/* ===================== COMPONENT ===================== */

export default function CatalogueMarqueScreen({ route, navigation }) {
  const { marque, couleur1, couleur2 } = route.params || {};
  const [imageErrors, setImageErrors] = useState({});
  const { t } = useAppTranslation();

  const produits = getProduitsByMarque(marque) || [];
  const formattedProducts = formatDataForGrid(produits, NUM_COLUMNS);
  const colors = couleur1 && couleur2 ? [couleur1, couleur2] : getCollectionColors(marque);

  const handleImageError = (productId) => {
    setImageErrors(prev => ({ ...prev, [productId]: true }));
  };

  const calculateMinPrice = (productName) => {
    const contenances = getContenancesDisponibles(productName);
    if (!contenances.length) return 0;

    const prix = contenances
      .map((c) => getPrixByProduitEtContenance(productName, c) || Infinity)
      .filter(p => p !== Infinity);

    return prix.length ? Math.min(...prix) : 0;
  };

  const renderHeader = () => (
    <LinearGradient
      colors={colors}
      style={styles.headerGradient}
    >
      <SafeAreaView style={styles.headerSafeArea} edges={['top', 'left', 'right']}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={22 * SCALE} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {marque || t('collection')}
          </Text>
          <Text style={styles.productCount}>
            {t('productsCount', { count: produits.length })}
          </Text>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );

  const renderProductCard = ({ item }) => {
    if (item.empty) return <View style={[styles.productCard, styles.emptyCard]} />;

    const hasImageError = imageErrors[item.id];
    const minPrice = calculateMinPrice(item.nom);
    const imageSource = item.image && !hasImageError
      ? { uri: item.image }
      : { uri: DEFAULT_IMAGE };

    return (
      <TouchableOpacity
        style={styles.productCard}
        activeOpacity={0.9}
        onPress={() => navigation.navigate("Produit", { produit: item })}
      >
        <LinearGradient
          colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)']}
          style={styles.productCardInner}
        >
          {/* Image du produit */}
          <View style={styles.imageContainer}>
            <Image
              source={imageSource}
              style={styles.productImage}
              resizeMode="contain"
              onError={() => handleImageError(item.id)}
            />
            <LinearGradient
              colors={['transparent', 'rgba(0,0,0,0.3)']}
              style={styles.imageOverlay}
            />
          </View>

          {/* Contenu texte - TOUT CENTRÉ */}
          <View style={styles.textContainer}>
            <Text style={styles.productName} numberOfLines={2}>
              {item.nom}
            </Text>

            <View style={styles.priceContainer}>
              <Text style={styles.priceLabel}>{t('startingFrom')}</Text>
              <Text style={styles.productPrice}>
                {minPrice.toFixed(2)} €
              </Text>
            </View>

            {brandConfig.enabled ? (
              <BrandButton
                title={t('seeMore')}
                variant="gold"
                onPress={() => navigation.navigate('Produit', { produit: item })}
                style={styles.actionButton}
                right={<Icon name="arrow-forward" size={12 * SCALE} color="#000" />}
                textStyle={{ color: '#000' }}
              />
            ) : (
              <View style={styles.actionButton}>
                <Text style={styles.actionButtonText}>{t('seeMore')}</Text>
                <Icon name="arrow-forward" size={12 * SCALE} color="#000" />
              </View>
            )}
          </View>
        </LinearGradient>
      </TouchableOpacity>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Icon name="spa" size={50 * SCALE} color="rgba(255,255,255,0.3)" />
      <Text style={styles.emptyTitle}>{t('noProductsFound')}</Text>
      <Text style={styles.emptyText}>
        {t('noProductsCollection')}
      </Text>
      <TouchableOpacity
        style={styles.backHomeButton}
        onPress={() => navigation.goBack()}
      >
        <Text style={styles.backHomeText}>{t('common.view_all_collections')}</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      {renderHeader()}

      {produits.length > 0 ? (
        <FlatList
          data={formattedProducts}
          renderItem={renderProductCard}
          keyExtractor={(item) => item.id.toString()}
          numColumns={NUM_COLUMNS}
          contentContainerStyle={styles.productsGrid}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={<View style={styles.listHeader} />}
          ListFooterComponent={<View style={styles.listFooter} />}
        />
      ) : (
        renderEmptyState()
      )}
    </View>
  );
}

/* ===================== STYLES OPTIMISÉS ET CENTRÉS ===================== */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c0f2e',
  },

  // Header centré
  headerGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    borderBottomLeftRadius: 20 * SCALE,
    borderBottomRightRadius: 20 * SCALE,
    overflow: 'hidden',
  },
  headerSafeArea: {
    paddingTop: 10 * SCALE,
    paddingBottom: 15 * SCALE,
    paddingHorizontal: 15 * SCALE,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 36 * SCALE,
    height: 36 * SCALE,
    borderRadius: 18 * SCALE,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12 * SCALE,
  },
  headerContent: {
    flex: 1,
    alignItems: 'center', // Centre le contenu
    marginLeft: -48 * SCALE, // Compense le bouton retour
  },
  headerTitle: {
    fontSize: 20 * SCALE,
    fontWeight: '800',
    color: '#fff',
    marginBottom: 2 * SCALE,
    textAlign: 'center', // Texte centré
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  productCount: {
    fontSize: 12 * SCALE,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '500',
    textAlign: 'center', // Texte centré
  },

  // Grid optimisée
  listHeader: {
    height: 100 * SCALE,
  },
  listFooter: {
    height: 20 * SCALE,
  },
  productsGrid: {
    paddingHorizontal: ITEM_MARGIN,
    paddingTop: 10 * SCALE,
  },

  // Product card ultra-compacte
  productCard: {
    width: ITEM_WIDTH,
    marginHorizontal: ITEM_MARGIN / 2,
    marginBottom: 12 * SCALE,
  },
  emptyCard: {
    backgroundColor: 'transparent',
  },
  productCardInner: {
    borderRadius: 16 * SCALE,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },

  // Image container compact
  imageContainer: {
    height: 120 * SCALE,
    width: '100%',
    position: 'relative',
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  imageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 30 * SCALE,
  },

  // Text container compact - TOUT CENTRÉ
  textContainer: {
    padding: 12 * SCALE,
    alignItems: 'center', // Centre horizontalement
  },
  productName: {
    fontSize: 13 * SCALE,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 8 * SCALE,
    lineHeight: 16 * SCALE,
    minHeight: 32 * SCALE,
    textAlign: 'center', // Texte centré
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  priceContainer: {
    marginBottom: 10 * SCALE,
    alignItems: 'center', // Centre horizontalement
  },
  priceLabel: {
    fontSize: 9 * SCALE,
    color: 'rgba(255,255,255,0.7)',
    marginBottom: 2 * SCALE,
    textAlign: 'center', // Texte centré
  },
  productPrice: {
    fontSize: 16 * SCALE,
    fontWeight: '800',
    color: '#FFD700',
    textAlign: 'center', // Texte centré
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFD700',
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 6 * SCALE,
    borderRadius: 12 * SCALE,
    gap: 4 * SCALE,
    width: '100%',
  },
  actionButtonText: {
    fontSize: 11 * SCALE,
    fontWeight: '800',
    color: '#000',
    textAlign: 'center', // Texte centré
  },

  // Empty state - TOUT CENTRÉ
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40 * SCALE,
    marginTop: 100 * SCALE,
  },
  emptyTitle: {
    fontSize: 18 * SCALE,
    fontWeight: '700',
    color: '#FFD700',
    marginTop: 15 * SCALE,
    marginBottom: 8 * SCALE,
    textAlign: 'center', // Texte centré
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  emptyText: {
    fontSize: 13 * SCALE,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center', // Texte centré
    lineHeight: 18 * SCALE,
    marginBottom: 25 * SCALE,
  },
  backHomeButton: {
    backgroundColor: 'rgba(255,215,0,0.15)',
    paddingHorizontal: 20 * SCALE,
    paddingVertical: 10 * SCALE,
    borderRadius: 15 * SCALE,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.3)',
    alignItems: 'center', // Centre le contenu du bouton
  },
  backHomeText: {
    color: '#FFD700',
    fontWeight: '600',
    fontSize: 12 * SCALE,
    textAlign: 'center', // Texte centré
  },
});
