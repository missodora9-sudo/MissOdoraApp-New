// screens/VenteFlashScreen.js
import React, {
  useEffect,
  useState,
  useMemo,
  useCallback,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Dimensions,
  TextInput,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "react-native-vector-icons/MaterialIcons";
import { usePanier } from "../context/PanierContext";
import {
  identifiantProduitDisponibilite,
  useDisponibilite,
} from "../context/DisponibiliteContext";
import {
  lireQuantiteDisponible,
  useStockFlash,
} from "../context/StockFlashContext";
import { useFocusEffect } from "@react-navigation/native";
import { useAppTranslation } from "../hooks/useAppTranslation";
import { SafeAreaView } from "react-native-safe-area-context";
import TopToolbar from "../src/ui/TopToolbar";
import { db } from "../src/firebaseConfig";
import { collection, onSnapshot } from "firebase/firestore";
import { getAllProduits } from "../data/produitsData";
import { getPrixParContenance } from "../data/prixParContenance";

function lireCampaignId(documentFlash) {
  if (!documentFlash || typeof documentFlash.campaignId !== "string")
    return null;
  const campaignId = documentFlash.campaignId.trim();
  return campaignId === "" ? null : campaignId;
}

function prixOfficielContenance(grille, contenance) {
  if (typeof contenance !== "string" || !grille || typeof grille !== "object")
    return null;
  const cle = contenance.trim();
  if (!cle || !Object.prototype.hasOwnProperty.call(grille, cle)) return null;
  const prixNormal = Number(grille[cle]);
  if (!Number.isFinite(prixNormal) || prixNormal <= 0) return null;
  return { contenance: cle, prixNormal };
}

function preparerProduitsFlash(documentFlash, catalogue, grillePourNom) {
  const campaignId = lireCampaignId(documentFlash);
  const details = Array.isArray(documentFlash?.produitsDetail)
    ? documentFlash.produitsDetail
    : [];
  const produits = [];
  const lignesRefusees = [];

  if (!campaignId) {
    if (details.length > 0) {
      lignesRefusees.push({
        raison: "campagne",
        message:
          "Cette vente flash n'a pas d'identifiant de campagne. Aucun produit n'est proposé.",
      });
    }
    return { campaignId: null, produits, lignesRefusees };
  }

  details.forEach((detail) => {
    const produitCatalogue = (catalogue || []).find(
      (produit) => String(produit.id) === String(detail?.productId),
    );

    if (!produitCatalogue) {
      lignesRefusees.push({
        raison: "produit",
        productId: String(detail?.productId ?? ""),
        message:
          "Un produit de cette vente est introuvable dans le catalogue. Il n'est pas proposé.",
      });
      return;
    }

    const officiel = prixOfficielContenance(
      grillePourNom(produitCatalogue.nom),
      detail?.contenance,
    );
    if (!officiel) {
      lignesRefusees.push({
        raison: "contenance",
        productId: String(produitCatalogue.id),
        nom: produitCatalogue.nom,
        contenance:
          typeof detail?.contenance === "string" ? detail.contenance : "",
        message: `${produitCatalogue.nom} : contenance absente ou non tarifée. Cette ligne n'est pas proposée.`,
      });
      return;
    }

    const prixFlash = Number(detail?.prixFlash);
    if (
      !Number.isFinite(prixFlash) ||
      prixFlash <= 0 ||
      prixFlash >= officiel.prixNormal
    ) {
      lignesRefusees.push({
        raison: "prix",
        productId: String(produitCatalogue.id),
        nom: produitCatalogue.nom,
        contenance: officiel.contenance,
        message: `${produitCatalogue.nom} (${officiel.contenance}) : prix flash invalide. Cette ligne n'est pas proposée.`,
      });
      return;
    }

    const flashId =
      typeof detail?.flashId === "string" && detail.flashId.trim() !== ""
        ? detail.flashId.trim()
        : null;

    produits.push({
      ...produitCatalogue,
      id: String(produitCatalogue.id),
      productId: String(produitCatalogue.id),
      campaignId,
      flashId,
      contenance: officiel.contenance,
      prix: prixFlash,
      prixFlash,
      ancienPrix: officiel.prixNormal,
      prixNormal: officiel.prixNormal,
      image: produitCatalogue.image || produitCatalogue.imageUrl,
      quantiteDisponible: lireQuantiteDisponible(detail?.quantiteDisponible),
    });
  });

  return { campaignId, produits, lignesRefusees };
}

function finCampagne(documentFlash) {
  const fin = documentFlash?.endTimestamp;
  return typeof fin === "number" && Number.isFinite(fin) ? fin : null;
}

function selectionnerCampagnesFlash(documents, maintenant) {
  const parId = new Map();
  for (const documentFlash of documents) {
    const campaignId = lireCampaignId(documentFlash);
    const fin = finCampagne(documentFlash);
    if (!campaignId || fin === null || fin <= maintenant) continue;
    const actuel = parId.get(campaignId);
    const individuelle = documentFlash?.__docId === campaignId;
    if (!actuel || (individuelle && actuel.__docId !== campaignId)) {
      parId.set(campaignId, documentFlash);
    }
  }
  return [...parId.values()].sort((a, b) => finCampagne(a) - finCampagne(b));
}

function tempsRestant(fin, maintenant) {
  return Math.max(0, Math.floor((fin - maintenant) / 1000));
}

const { width, height } = Dimensions.get("window");
const SCALE = Math.min(width / 430, height / 900, 0.75);
const NUM_COLUMNS = 2;
const ITEM_MARGIN = 12 * SCALE;
const ITEM_WIDTH =
  (width - ITEM_MARGIN * (NUM_COLUMNS + 1) - 24 * SCALE) / NUM_COLUMNS;

const IMAGES = {
  FOND: "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/fond7.png",
  OVERLAY_GRADIENT: [
    "rgba(12, 36, 97, 0.3)",
    "rgba(30, 55, 153, 0.2)",
    "transparent",
  ],
  FALLBACK_GRADIENT: ["#0c0f2e", "#1a1f4e"],
};

export default function VenteFlashScreen({ navigation }) {
  const { t, i18n } = useAppTranslation();
  const { ajouterAuPanier } = usePanier();
  const { statutProduit, rafraichir } = useDisponibilite();
  const { rafraichir: rafraichirStockFlash } = useStockFlash();

  useFocusEffect(
    useCallback(() => {
      rafraichir();
    }, [rafraichir]),
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [campagnesBrutes, setCampagnesBrutes] = useState([]);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [imageError, setImageError] = useState(false);

  const campagnesPreparees = useMemo(() => {
    return campagnesBrutes
      .filter((documentFlash) => {
        const fin = finCampagne(documentFlash);
        return fin !== null && fin > maintenant;
      })
      .map((documentFlash) => {
        const fin = finCampagne(documentFlash);
        const preparation = preparerProduitsFlash(
          documentFlash,
          getAllProduits(),
          getPrixParContenance,
        );
        return {
          campaignId: preparation.campaignId,
          endTimestamp: fin,
          lignesRefusees: preparation.lignesRefusees,
          produits: preparation.produits.map((produit) => ({
            ...produit,
            endTimestamp: fin,
          })),
        };
      })
      .filter((campagne) => campagne.campaignId);
  }, [campagnesBrutes, maintenant]);

  const traduireProduit = useCallback(
    (produit) => ({
      ...produit,
      nom: produit.nomKey
        ? t(produit.nomKey, { defaultValue: produit.nom })
        : produit.nom,
      type: produit.typeKey
        ? t(produit.typeKey, { defaultValue: produit.type || "" })
        : produit.type || "",
      notes: produit.notesKey
        ? t(produit.notesKey, { defaultValue: produit.notes || "" })
        : produit.notes || "",
      collection: produit.collectionKey
        ? t(produit.collectionKey, { defaultValue: produit.collection || "" })
        : produit.collection || "",
    }),
    [t],
  );

  const campagnesAffichees = useMemo(() => {
    const requete = searchQuery.trim().toLowerCase();
    return campagnesPreparees
      .map((campagne) => ({
        ...campagne,
        produits: campagne.produits.map(traduireProduit).filter((produit) => {
          if (!requete) return true;
          return (
            String(produit.nom || "")
              .toLowerCase()
              .includes(requete) ||
            String(produit.type || "")
              .toLowerCase()
              .includes(requete) ||
            String(produit.collection || "")
              .toLowerCase()
              .includes(requete) ||
            String(produit.notes || "")
              .toLowerCase()
              .includes(requete)
          );
        }),
      }))
      .filter(
        (campagne) =>
          campagne.produits.length > 0 || campagne.lignesRefusees.length > 0,
      );
  }, [campagnesPreparees, searchQuery, traduireProduit]);

  const nombreProduits = campagnesAffichees.reduce(
    (total, campagne) => total + campagne.produits.length,
    0,
  );

  const appliquerDocumentsFlash = useCallback((documents) => {
    const selection = selectionnerCampagnesFlash(documents, Date.now()).map(
      ({ __docId, ...campagne }) => campagne,
    );
    setCampagnesBrutes(selection);
    setMaintenant(Date.now());
  }, []);

  useEffect(() => {
    setLoading(true);
    const arreter = onSnapshot(
      collection(db, "flash_sales"),
      (snapshot) => {
        const documents = snapshot.docs.map((documentFlash) => ({
          ...documentFlash.data(),
          __docId: documentFlash.id,
        }));
        appliquerDocumentsFlash(documents);
        rafraichirStockFlash();
        setLoading(false);
      },
      (error) => {
        console.error("❌ Erreur récupération Firebase:", error);
        setCampagnesBrutes([]);
        setLoading(false);
      },
    );
    return () => arreter();
  }, [appliquerDocumentsFlash, rafraichirStockFlash]);

  useEffect(() => {
    const horloge = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(horloge);
  }, []);

  const formatTime = useCallback((seconds) => {
    if (seconds <= 0) return "00:00:00";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  }, []);

  const handleAjouterPanier = useCallback(
    async (produit) => {
      const fin = finCampagne(produit);
      if (fin === null || fin <= Date.now()) {
        alert(t("flashSaleExpired"));
        return;
      }

      const campaignId =
        typeof produit.campaignId === "string" ? produit.campaignId.trim() : "";
      if (!campaignId) {
        alert("Cette vente flash n'a pas d'identifiant de campagne.");
        return;
      }

      const reste = lireQuantiteDisponible(produit.quantiteDisponible);
      if (reste === null) {
        alert(
          "Le stock restant de cette vente flash n'a pas pu être confirmé. Aucun ajout n'a été fait.",
        );
        return;
      }
      if (reste <= 0) {
        alert("ÉPUISÉ : ce produit n'a plus d'unité disponible en vente flash.");
        return;
      }

      await ajouterAuPanier({
        id: String(produit.id),
        productId: String(produit.productId || produit.id),
        campaignId,
        flashId:
          typeof produit.flashId === "string" && produit.flashId.trim() !== ""
            ? produit.flashId.trim()
            : null,

        nom: produit.nom,
        nomKey: produit.nomKey,
        type: produit.type,
        notes: produit.notes,
        collection: produit.collection || "",

        prix: produit.prix,
        prixFlash: produit.prixFlash ?? produit.prix,
        prixNormal: produit.prixNormal ?? produit.ancienPrix,
        ancienPrix: produit.ancienPrix,

        image: produit.image,
        contenance: produit.contenance,
        nomComplet: `${produit.nom} - ${produit.contenance}`,

        estVenteFlash: true,
        quantite: 1,
      });
    },
    [ajouterAuPanier, t],
  );

  const handleVoirProduit = useCallback(
    (produit) => {
      const campaignId =
        typeof produit.campaignId === "string" ? produit.campaignId.trim() : "";
      if (!campaignId) return;

      if (__DEV__)
        console.log("📤 Navigation vers détail vente flash:", {
          id: produit.id,
          productId: produit.productId,
          campaignId,
          flashId: produit.flashId,
          contenance: produit.contenance,
          prixFlash: produit.prixFlash,
          prixNormal: produit.prixNormal,
          langue: i18n.language,
        });

      navigation.navigate("Produit", {
        produit: {
          ...produit,
          id: String(produit.id),
          productId: String(produit.productId || produit.id),
          campaignId,
          flashId:
            typeof produit.flashId === "string" && produit.flashId.trim() !== ""
              ? produit.flashId.trim()
              : null,
          contenance: produit.contenance,
          prixFlash: produit.prixFlash,
          endTimestamp: produit.endTimestamp,
          quantiteDisponible: produit.quantiteDisponible,
          estVenteFlash: true,
        },
      });
    },
    [navigation, i18n.language],
  );

  const handleClearSearch = useCallback(() => {
    setSearchQuery("");
  }, []);

  const calculateDiscount = useCallback((ancienPrix, prix) => {
    return Math.round(((ancienPrix - prix) / ancienPrix) * 100);
  }, []);

  const renderProductItem = useCallback(
    (item) => {
      const discountPercentage = calculateDiscount(item.ancienPrix, item.prix);
      const fin = finCampagne(item);
      const isExpired = fin === null || fin <= Date.now();
      const reste = lireQuantiteDisponible(item.quantiteDisponible);
      const stockEpuise = reste === 0;
      const stockInconnu = reste === null;
      const achatBloque =
        isExpired ||
        stockEpuise ||
        stockInconnu ||
        statutProduit(identifiantProduitDisponibilite(item)) !== "disponible";

      return (
        <TouchableOpacity
          style={[
            styles.productCard,
            isExpired && styles.productCardExpired,
            stockEpuise && !isExpired && styles.productCardEpuise,
          ]}
          onPress={() => handleVoirProduit(item)}
          activeOpacity={0.9}
          disabled={isExpired}
        >
          {!isExpired && (
            <View style={styles.discountBadge}>
              <Text style={styles.discountText}>-{discountPercentage}%</Text>
            </View>
          )}

          {isExpired && (
            <View style={styles.expiredBadge}>
              <Text style={styles.expiredText}>{t("expired")}</Text>
            </View>
          )}

          <View style={styles.imageContainer}>
            <Image
              source={{ uri: item.image }}
              style={[
                styles.image,
                isExpired && styles.imageExpired,
                stockEpuise && !isExpired && styles.imageEpuise,
              ]}
              resizeMode="contain"
              onError={() => {
                if (__DEV__) console.log(`⚠️ Erreur image: ${item.nom}`);
              }}
            />
          </View>

          <Text
            style={[
              styles.productName,
              (isExpired || stockEpuise) && styles.textExpired,
            ]}
            numberOfLines={2}
          >
            {item.nom}
          </Text>

          <Text
            style={[
              styles.collectionText,
              (isExpired || stockEpuise) && styles.textExpired,
            ]}
            numberOfLines={1}
          >
            {item.collection}
          </Text>

          <Text
            style={[
              styles.productType,
              (isExpired || stockEpuise) && styles.textExpired,
            ]}
            numberOfLines={1}
          >
            {item.type}
          </Text>

          <View
            style={[
              styles.timerContainer,
              { alignSelf: "flex-start", marginBottom: 8 * SCALE },
            ]}
          >
            <Text style={styles.timerText}>
              {`⏱️ ${formatTime(tempsRestant(item.endTimestamp, maintenant))}`}
            </Text>
          </View>

          <View style={styles.priceContainer}>
            <Text
              style={[
                styles.oldPrice,
                (isExpired || stockEpuise) && styles.textExpired,
              ]}
            >
              {item.ancienPrix.toFixed(2)} €
            </Text>
            <Text
              style={[
                styles.currentPrice,
                (isExpired || stockEpuise) && styles.textExpired,
              ]}
            >
              {item.prix.toFixed(2)} €
            </Text>
          </View>

          {!isExpired ? (
            <View
              style={[
                styles.stockBadge,
                stockEpuise && styles.stockBadgeEpuise,
                reste === 1 && styles.stockBadgeDerniere,
                stockInconnu && styles.stockBadgeInconnu,
              ]}
            >
              <Text
                style={[
                  styles.stockBadgeText,
                  stockEpuise && styles.stockBadgeTextEpuise,
                  reste === 1 && styles.stockBadgeTextDerniere,
                ]}
              >
                {stockInconnu
                  ? "Stock non confirmé"
                  : stockEpuise
                    ? "ÉPUISÉ"
                    : reste === 1
                      ? "Dernière unité"
                      : `${reste} unités restantes`}
              </Text>
            </View>
          ) : null}

          {/* Bouton Ajouter plus petit avec icône + texte */}
          {statutProduit(identifiantProduitDisponibilite(item)) !== "disponible" && (
            <Text style={{ color: "#d4af37", fontSize: 11, marginBottom: 4 }}>
              {statutProduit(identifiantProduitDisponibilite(item)) === "indisponible"
                ? "Indisponible"
                : "Disponibilité non confirmée"}
            </Text>
          )}
          <TouchableOpacity
            style={[
              styles.addButton,
              isExpired && styles.addButtonExpired,
              stockEpuise && !isExpired && styles.addButtonExpired,
              achatBloque && !isExpired && { opacity: 0.45 },
            ]}
            onPress={(e) => {
              e.stopPropagation();
              if (!achatBloque) handleAjouterPanier(item);
            }}
            disabled={achatBloque}
            activeOpacity={0.8}
          >
            <Icon
              name={isExpired ? "block" : "shopping-cart"}
              size={13 * SCALE}
              color="#fff"
              style={styles.addButtonIcon}
            />
            <Text style={styles.addButtonText}>
              {isExpired
                ? t("expired")
                : stockEpuise
                  ? "ÉPUISÉ"
                  : t("addToCart")}
            </Text>
          </TouchableOpacity>
        </TouchableOpacity>
      );
    },
    [
      handleVoirProduit,
      handleAjouterPanier,
      statutProduit,
      t,
      calculateDiscount,
      formatTime,
      maintenant,
    ],
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <Image
          source={{ uri: IMAGES.FOND }}
          style={styles.backgroundImage}
          resizeMode="cover"
        />
        <LinearGradient
          colors={IMAGES.OVERLAY_GRADIENT}
          style={styles.lightOverlay}
        />
        <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
          <TopToolbar navigation={navigation} />
          <View style={styles.loadingContainer}>
            <Icon name="hourglass-empty" size={40 * SCALE} color="#FFD700" />
            <Text style={styles.loadingText}>{t("loading")}</Text>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {imageError ? (
        <LinearGradient
          colors={IMAGES.FALLBACK_GRADIENT}
          style={styles.backgroundImage}
        />
      ) : (
        <>
          <Image
            source={{ uri: IMAGES.FOND }}
            style={styles.backgroundImage}
            resizeMode="cover"
            onError={() => setImageError(true)}
          />
          <LinearGradient
            colors={IMAGES.OVERLAY_GRADIENT}
            style={styles.lightOverlay}
          />
        </>
      )}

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
          <View style={styles.headerContent}>
            <Icon name="flash-on" size={18 * SCALE} color="#FFD700" />
            <Text style={styles.headerTitle}>{t("flashSales")}</Text>
          </View>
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
              <TouchableOpacity onPress={handleClearSearch}>
                <Icon name="close" size={14 * SCALE} color="#FFD700" />
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.productCount}>
            {nombreProduits} {t("products")}
          </Text>
          <Text style={styles.productCount}>
            Une commande ne peut contenir que les articles d'une seule campagne
            flash.
          </Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.gridContainer}
          showsVerticalScrollIndicator={false}
        >
          {campagnesAffichees.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Icon
                name="search-off"
                size={35 * SCALE}
                color="rgba(255, 215, 0, 0.5)"
              />
              <Text style={styles.emptyText}>
                {searchQuery.trim() ? t("noProductsFound") : t("saleEnded")}
              </Text>
            </View>
          ) : (
            <>
              {campagnesAffichees.map((campagne) =>
                campagne.lignesRefusees.length > 0 ? (
                  <View
                    key={`avertissement-${campagne.campaignId}`}
                    style={styles.avertissementBloc}
                  >
                    {campagne.produits.length === 0 && (
                      <View
                        style={[
                          styles.timerContainer,
                          { alignSelf: "flex-start", marginBottom: 12 * SCALE },
                        ]}
                      >
                        <Text style={styles.timerText}>
                          {`⏱️ ${formatTime(tempsRestant(campagne.endTimestamp, maintenant))}`}
                        </Text>
                      </View>
                    )}
                    <View style={styles.avertissementFlash}>
                      {campagne.lignesRefusees.map((ligne, index) => (
                        <Text
                          key={`${campagne.campaignId}-${ligne.raison}-${ligne.productId || index}`}
                          style={styles.avertissementTexte}
                        >
                          {ligne.message}
                        </Text>
                      ))}
                    </View>
                  </View>
                ) : null,
              )}
              <View style={styles.grilleProduits}>
                {campagnesAffichees
                  .flatMap((campagne) => campagne.produits)
                  .map((item) => (
                    <React.Fragment
                      key={`${item.campaignId}-${item.productId}-${item.contenance}-${item.flashId || "sans-flash"}-${i18n.language}`}
                    >
                      {renderProductItem(item)}
                    </React.Fragment>
                  ))}
              </View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  safeArea: {
    flex: 1,
    backgroundColor: "transparent",
  },
  backgroundImage: {
    position: "absolute",
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  lightOverlay: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },
  header: {
    paddingTop: 15 * SCALE,
    paddingBottom: 15 * SCALE,
    paddingHorizontal: 16 * SCALE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10 * SCALE,
    marginHorizontal: 12 * SCALE,
    backgroundColor: "transparent",
    borderRadius: 15 * SCALE,
    borderWidth: 0,
    borderColor: "transparent",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  backButton: {
    position: "relative",
    minWidth: 52 * SCALE,
    minHeight: 52 * SCALE,
    paddingHorizontal: 16 * SCALE,
    paddingVertical: 12 * SCALE,
    borderRadius: 14 * SCALE,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.95)",
    borderWidth: 0,
    borderColor: "transparent",
    marginRight: 12 * SCALE,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8 * SCALE,
    flex: 1,
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18 * SCALE,
    fontWeight: "700",
    color: "#FFD700",
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  timerContainer: {
    backgroundColor: "rgba(255, 59, 48, 0.9)",
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 6 * SCALE,
    borderRadius: 12 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  timerText: {
    color: "#fff",
    fontSize: 12 * SCALE,
    fontWeight: "600",
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  searchContainer: {
    padding: 16 * SCALE,
    paddingBottom: 8 * SCALE,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 12 * SCALE,
    paddingHorizontal: 16 * SCALE,
    paddingVertical: 10 * SCALE,
    marginBottom: 8 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.3)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8 * SCALE,
    fontSize: 14 * SCALE,
    color: "#fff",
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
    padding: 0,
  },
  productCount: {
    fontSize: 12 * SCALE,
    color: "#FFD700",
    textAlign: "center",
    fontWeight: "600",
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  gridContainer: {
    paddingHorizontal: 16 * SCALE,
    paddingBottom: 20 * SCALE,
  },
  avertissementBloc: {
    width: "100%",
  },
  grilleProduits: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
  },
  productCard: {
    width: ITEM_WIDTH,
    margin: ITEM_MARGIN / 2,
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 16 * SCALE,
    padding: 12 * SCALE,
    marginBottom: 16 * SCALE,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8 * SCALE,
    elevation: 5,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.2)",
  },
  discountBadge: {
    position: "absolute",
    top: -8 * SCALE,
    right: -8 * SCALE,
    backgroundColor: "#FF3B30",
    paddingHorizontal: 10 * SCALE,
    paddingVertical: 4 * SCALE,
    borderRadius: 12 * SCALE,
    zIndex: 1,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 3,
  },
  discountText: {
    color: "#fff",
    fontSize: 10 * SCALE,
    fontWeight: "bold",
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  imageContainer: {
    height: 80 * SCALE,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8 * SCALE,
    backgroundColor: "#f8f9fa",
    borderRadius: 8 * SCALE,
  },
  image: {
    width: "70%",
    height: "70%",
    resizeMode: "contain",
  },
  productName: {
    fontSize: 13 * SCALE,
    fontWeight: "600",
    color: "#0c2461",
    textAlign: "center",
    marginBottom: 2 * SCALE,
    lineHeight: 16 * SCALE,
    minHeight: 32 * SCALE,
  },
  collectionText: {
    fontSize: 11 * SCALE,
    color: "#B8860B",
    textAlign: "center",
    fontWeight: "600",
    marginBottom: 4 * SCALE,
  },
  productType: {
    fontSize: 11 * SCALE,
    color: "#666",
    textAlign: "center",
    fontStyle: "italic",
    marginBottom: 8 * SCALE,
  },
  stockBadge: {
    alignSelf: "center",
    backgroundColor: "rgba(12, 36, 97, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(184, 134, 11, 0.55)",
    borderRadius: 10 * SCALE,
    paddingHorizontal: 8 * SCALE,
    paddingVertical: 4 * SCALE,
    marginBottom: 8 * SCALE,
  },
  stockBadgeDerniere: {
    backgroundColor: "rgba(255, 59, 48, 0.1)",
    borderColor: "#FF3B30",
  },
  stockBadgeEpuise: {
    backgroundColor: "rgba(139, 37, 37, 0.12)",
    borderColor: "#8b2525",
  },
  stockBadgeInconnu: {
    backgroundColor: "rgba(212, 175, 55, 0.16)",
    borderColor: "#d4af37",
  },
  stockBadgeText: {
    color: "#0c2461",
    fontSize: 11 * SCALE,
    fontWeight: "800",
    textAlign: "center",
  },
  stockBadgeTextDerniere: {
    color: "#FF3B30",
  },
  stockBadgeTextEpuise: {
    color: "#8b2525",
  },
  priceContainer: {
    alignItems: "center",
    marginBottom: 10 * SCALE,
  },
  oldPrice: {
    fontSize: 11 * SCALE,
    color: "#999",
    textDecorationLine: "line-through",
    marginBottom: 2 * SCALE,
  },
  currentPrice: {
    fontSize: 16 * SCALE,
    fontWeight: "800",
    color: "#FF3B30",
  },

  // Bouton ajouter plus petit avec icône + texte
  addButton: {
    backgroundColor: "#FF3B30",
    borderRadius: 8 * SCALE,
    paddingHorizontal: 10 * SCALE,
    paddingVertical: 7 * SCALE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    minWidth: 95 * SCALE,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  addButtonIcon: {
    marginRight: 5 * SCALE,
  },
  addButtonText: {
    color: "#fff",
    fontSize: 11.5 * SCALE,
    fontWeight: "700",
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },

  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 50 * SCALE,
  },
  avertissementFlash: {
    marginHorizontal: 16 * SCALE,
    marginBottom: 8 * SCALE,
    padding: 10 * SCALE,
    borderRadius: 8,
    backgroundColor: "rgba(139, 37, 37, 0.85)",
  },
  avertissementTexte: {
    color: "#ffffff",
    fontSize: 12 * SCALE,
    lineHeight: 16 * SCALE,
    marginBottom: 4 * SCALE,
  },
  emptyText: {
    fontSize: 15 * SCALE,
    color: "#FFD700",
    fontWeight: "600",
    marginTop: 10 * SCALE,
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontSize: 16 * SCALE,
    color: "#FFD700",
    marginTop: 10 * SCALE,
  },
  headerExpired: {
    backgroundColor: "rgba(60, 60, 60, 0.85)",
    borderColor: "rgba(150, 150, 150, 0.2)",
  },
  timerExpired: {
    backgroundColor: "rgba(100, 100, 100, 0.9)",
  },
  expiredBadge: {
    position: "absolute",
    top: -8 * SCALE,
    right: -8 * SCALE,
    backgroundColor: "#666",
    paddingHorizontal: 10 * SCALE,
    paddingVertical: 4 * SCALE,
    borderRadius: 12 * SCALE,
    zIndex: 1,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 3,
  },
  expiredText: {
    color: "#fff",
    fontSize: 10 * SCALE,
    fontWeight: "bold",
  },
  productCardExpired: {
    opacity: 0.7,
    backgroundColor: "rgba(200, 200, 200, 0.95)",
  },
  productCardEpuise: {
    opacity: 0.72,
    backgroundColor: "rgba(210, 210, 210, 0.95)",
  },
  imageEpuise: {
    opacity: 0.45,
  },
  imageExpired: {
    opacity: 0.5,
  },
  textExpired: {
    color: "#999",
    textShadowColor: "transparent",
  },
  addButtonExpired: {
    backgroundColor: "#ccc",
  },
});
