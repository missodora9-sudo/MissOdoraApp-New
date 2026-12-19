import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Image,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { getAllProduits } from "../data/produitsData";

const { width } = Dimensions.get("window");

const CONTAINER_HORIZONTAL = 20;
const ITEM_SPACING = 24;
const BANNER_WIDTH = width - CONTAINER_HORIZONTAL * 2;
const SNAP_INTERVAL = BANNER_WIDTH + ITEM_SPACING;
const AUTO_SCROLL_DELAY = 4000;

const serviceBanners = [
  {
    id: "service-1",
    type: "service",
    title: "Vente Flash",
    subtitle: "Offres limitées à ne pas manquer",
    route: "VenteFlash",
    image:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/fond7.png",
    colors: ["rgba(255,99,71,0.93)", "rgba(255,140,0,0.92)"],
    badge: "FLASH",
  },
  {
    id: "service-2",
    type: "service",
    title: "Nouveautés",
    subtitle: "Découvrez les tendances du moment",
    route: "Nouveautes",
    image:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/fond6.png",
    colors: ["rgba(155,89,182,0.92)", "rgba(142,68,173,0.92)"],
    badge: "2026",
  },
];

const getProductBadge = (product) => {
  if (product.status) return product.status;
  if (product.prix >= 100) return "LUXE";
  if (product.prix <= 15) return "PETIT PRIX";
  return "CATALOGUE";
};

const getProductColors = (product) => {
  const collection = (product.collection || "").toLowerCase();

  if (collection.includes("oud")) {
    return ["rgba(45,55,72,0.94)", "rgba(90,62,43,0.92)"];
  }

  if (collection.includes("gold")) {
    return ["rgba(212,175,55,0.94)", "rgba(184,134,11,0.92)"];
  }

  if (collection.includes("musk")) {
    return ["rgba(106,137,204,0.92)", "rgba(91,124,138,0.92)"];
  }

  if (collection.includes("yara") || collection.includes("ameerat")) {
    return ["rgba(214,51,132,0.92)", "rgba(255,133,162,0.90)"];
  }

  if (collection.includes("gulf orchid")) {
    return ["rgba(142,68,173,0.92)", "rgba(155,89,182,0.92)"];
  }

  return ["rgba(58,80,107,0.92)", "rgba(74,100,145,0.92)"];
};

const formatPrice = (price) => `${Number(price).toFixed(2).replace(".", ",")}€`;

export default function PromoCarousel({ navigation }) {
  const scrollRef = useRef(null);
  const intervalRef = useRef(null);
  const activeIndexRef = useRef(0);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isInteracting, setIsInteracting] = useState(false);

  const banners = useMemo(() => {
    const allProducts = getAllProduits();

    const selectedProducts = [
      allProducts.find((p) => p.id === "101"),
      allProducts.find((p) => p.id === "201"),
      allProducts.find((p) => p.id === "401"),
      allProducts.find((p) => p.id === "501"),
      allProducts.find((p) => p.id === "1001"),
      allProducts.find((p) => p.id === "1304"),
    ].filter(Boolean);

    const productBanners = selectedProducts.map((product) => ({
      id: `product-${product.id}`,
      type: "product",
      title: product.nom,
      subtitle: product.type,
      price: formatPrice(product.prix),
      route: "Produit",
      image: product.image,
      colors: getProductColors(product),
      badge: getProductBadge(product),
      product,
      collection: product.collection,
    }));

    return [...productBanners, ...serviceBanners];
  }, []);

  const scrollToIndex = useCallback((index) => {
    scrollRef.current?.scrollTo({
      x: index * SNAP_INTERVAL,
      animated: true,
    });
  }, []);

  const updateActiveIndex = useCallback((index) => {
    activeIndexRef.current = index;
    setActiveIndex(index);
  }, []);

  const startAutoScroll = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    intervalRef.current = setInterval(() => {
      if (isInteracting || banners.length === 0) return;

      const nextIndex = (activeIndexRef.current + 1) % banners.length;
      scrollToIndex(nextIndex);
      updateActiveIndex(nextIndex);
    }, AUTO_SCROLL_DELAY);
  }, [banners.length, isInteracting, scrollToIndex, updateActiveIndex]);

  const stopAutoScroll = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    startAutoScroll();
    return stopAutoScroll;
  }, [startAutoScroll, stopAutoScroll]);

  const handleScrollEnd = useCallback(
    (event) => {
      const x = event.nativeEvent.contentOffset.x;
      const index = Math.round(x / SNAP_INTERVAL);
      updateActiveIndex(index);
      setIsInteracting(false);
    },
    [updateActiveIndex],
  );

  const handleTouchStart = useCallback(() => {
    setIsInteracting(true);
  }, []);

  const handleTouchEnd = useCallback(() => {
    setTimeout(() => {
      setIsInteracting(false);
    }, 500);
  }, []);

  const handlePress = useCallback(
    (item) => {
      if (!navigation?.navigate) return;

      if (item.type === "product" && item.product) {
        navigation.navigate("Produit", { produit: item.product });
        return;
      }

      if (item.route) {
        navigation.navigate(item.route);
      }
    },
    [navigation],
  );

  if (!banners.length) return null;

  return (
    <View style={styles.outer}>
      <View style={styles.viewport}>
        <ScrollView
          ref={scrollRef}
          horizontal
          snapToInterval={SNAP_INTERVAL}
          snapToAlignment="start"
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleScrollEnd}
          onScrollBeginDrag={handleTouchStart}
          onScrollEndDrag={handleTouchEnd}
          contentContainerStyle={styles.scrollContent}
          style={styles.scrollView}
        >
          {banners.map((item, index) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.92}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, ${item.subtitle}`}
              style={[
                styles.slide,
                {
                  marginRight: index === banners.length - 1 ? 0 : ITEM_SPACING,
                },
              ]}
              onPress={() => handlePress(item)}
            >
              <LinearGradient
                colors={item.colors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.banner}
              >
                <View style={styles.textBlock}>
                  <Text style={styles.badge}>{item.badge}</Text>

                  <Text style={styles.title} numberOfLines={1}>
                    {item.title}
                  </Text>

                  <Text style={styles.subtitle} numberOfLines={2}>
                    {item.subtitle}
                  </Text>

                  {item.type === "product" ? (
                    <>
                      <Text style={styles.collection} numberOfLines={1}>
                        {item.collection}
                      </Text>
                      <View style={styles.priceRow}>
                        <Text style={styles.price}>{item.price}</Text>
                      </View>
                    </>
                  ) : (
                    <Text style={styles.discoverText}>Découvrir</Text>
                  )}
                </View>

                <View style={styles.imageContainer}>
                  <Image
                    source={{ uri: item.image }}
                    style={styles.productImage}
                    resizeMode="cover"
                  />
                </View>
              </LinearGradient>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={styles.dotsContainer}>
        {banners.map((item, index) => (
          <View
            key={item.id}
            style={[styles.dot, activeIndex === index && styles.activeDot]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    width: "100%",
    alignItems: "center",
    overflow: "hidden",
  },
  viewport: {
    width,
    overflow: "hidden",
  },
  scrollView: {
    overflow: "hidden",
  },
  scrollContent: {
    paddingLeft: CONTAINER_HORIZONTAL,
    paddingRight: CONTAINER_HORIZONTAL,
  },
  slide: {
    width: BANNER_WIDTH,
  },
  banner: {
    width: "100%",
    height: 140,
    borderRadius: 28,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 18,
    paddingRight: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 6,
  },
  textBlock: {
    flex: 1,
    paddingRight: 10,
  },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.22)",
    color: "#fff",
    fontSize: 10,
    fontWeight: "800",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginBottom: 8,
    letterSpacing: 0.8,
  },
  title: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 4,
  },
  subtitle: {
    color: "rgba(255,255,255,0.92)",
    fontSize: 13,
    marginBottom: 6,
  },
  collection: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 12,
    marginBottom: 8,
    fontWeight: "600",
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  price: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "800",
  },
  discoverText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
    opacity: 0.95,
  },
  imageContainer: {
    width: 100,
    height: 100,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.14)",
    justifyContent: "center",
    alignItems: "center",
  },
  productImage: {
    width: "100%",
    height: "100%",
  },
  dotsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 10,
    flexWrap: "wrap",
    paddingHorizontal: 20,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.45)",
    marginHorizontal: 4,
    marginVertical: 2,
  },
  activeDot: {
    backgroundColor: "#FFD700",
    width: 18,
  },
});
