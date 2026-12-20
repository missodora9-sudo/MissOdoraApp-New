import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  Dimensions,
  ActivityIndicator,
  Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { usePanier } from "../context/PanierContext";
import {
  identifiantProduitDisponibilite,
  useDisponibilite,
} from "../context/DisponibiliteContext";
import {
  cleStockFlash,
  lireQuantiteDisponible,
  quantiteFlashDansListe,
  useStockFlash,
} from "../context/StockFlashContext";
import { useFocusEffect } from "@react-navigation/native";
import { useAppTranslation } from "../hooks/useAppTranslation";
import Icon from "react-native-vector-icons/MaterialIcons";
import { SafeAreaView } from "react-native-safe-area-context";
import BrandButton from "../src/ui/BrandButton";
import { brandConfig } from "../src/ui/theme";
import { getPrixParContenance } from "../data/prixParContenance";

const { width } = Dimensions.get("window");

const getTranslatedDescription = (produitData, t, i18n) => {
  const nomKey = produitData.nomKey || produitData.nom;

  if (!nomKey) {
    return t("productDescription");
  }

  const upperCaseKey = nomKey
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .join("_")
    .toUpperCase();

  const normalizeKey = (s) =>
    (s || "")
      .toString()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9]+/g, "")
      .toUpperCase();

  const normalizedUpper = normalizeKey(upperCaseKey);

  const currentLang = i18n.language || "fr";
  const supportedLangs = [
    "fr",
    "en",
    "ar",
    "de",
    "ru",
    "it",
    "es",
    "pt",
    "tr",
    "fa",
    "zh",
  ];

  if (i18n.store?.data) {
    for (const lang of [
      currentLang,
      ...supportedLangs.filter((l) => l !== currentLang),
    ]) {
      const langData = i18n.store.data[lang]?.translation;
      if (!langData) continue;

      if (
        langData.productDescriptions &&
        langData.productDescriptions[upperCaseKey]
      ) {
        return langData.productDescriptions[upperCaseKey];
      }

      if (langData.productDescriptions) {
        const matchKey = Object.keys(langData.productDescriptions).find(
          (k) => normalizeKey(k) === normalizedUpper,
        );
        if (matchKey) {
          return langData.productDescriptions[matchKey];
        }
      }

      if (langData[upperCaseKey]) {
        return langData[upperCaseKey];
      }

      if (langData[nomKey]) {
        return langData[nomKey];
      }
    }
  }

  const variations = [
    `${nomKey}Description`,
    `${nomKey}Notes`,
    `${nomKey}_description`,
    `${nomKey}_notes`,
    nomKey,
  ];

  for (const key of variations) {
    const translation = t(key, { defaultValue: null });
    if (
      translation &&
      translation !== key &&
      !translation.includes("missing")
    ) {
      return translation;
    }
  }

  if (produitData.notesKey) {
    const notes = t(produitData.notesKey, { defaultValue: null });
    if (notes && notes !== produitData.notesKey && !notes.includes("missing")) {
      return notes;
    }
  }

  const fallbackDescriptions = {
    oudRoyal: {
      fr: "Un oud royal d'exception, vieilli en fût de chêne pendant 7 ans. Notes de safran, bois de santal et cuir vieilli. Tenue exceptionnelle de 12+ heures.",
      en: "An exceptional royal oud, aged in oak barrels for 7 years. Notes of saffron, sandalwood and aged leather. Exceptional hold of 12+ hours.",
      ar: "عود ملكي استثنائي، معتق في براميل البلوط لمدة 7 سنوات. نوتات الزعفران وخشب الصندل والجلد المعتق. ثبات استثنائي لأكثر من 12 ساعة.",
      de: "Ein außergewöhnliches königliches Oud, 7 Jahre in Eichenfässern gereift. Noten von Safran, Sandelholz und gereiftem Leder. Außergewöhnliche Haltbarkeit von 12+ Stunden.",
      ru: "Исключительный королевский уд, выдержанный в дубовых бочках в течение 7 лет. Ноты шафрана, сандалового дерева и выдержанной кожи. Исключительная стойкость 12+ часов.",
      it: "Un eccezionale oud reale, invecchiato in botti di rovere per 7 anni. Note di zafferano, legno di sandalo e cuoio invecchiato. Tenuta eccezionale di 12+ ore.",
      es: "Un excepcional oud real, envejecido en barricas de roble durante 7 años. Notas de azafrán, sándalo y cuero envejecido. Fijación excepcional de 12+ horas.",
      pt: "Um oud real excepcional, envelhecido em barris de carvalho por 7 anos. Notas de açafrão, sândalo e couro envelhecido. Fixação excepcional de 12+ horas.",
      tr: "7 yıl meşe fıçılarda olgunlaştırılmış istisnai bir kraliyet oudu. Safran, sandal ağacı ve eskitilmiş deri notaları. 12+ saat olağanüstü kalıcılık.",
      fa: "یک عود سلطنتی استثنایی، که به مدت ۷ سال در بشکه‌های بلوط کهنه شده است. نت‌های زعفران، چوب صندل و چرم کهنه شده. ماندگاری استثنایی بیش از ۱۲ ساعت.",
      zh: "卓越的皇家沉香，在橡木桶中陈化7年。藏红花、檀香和陈年皮革的香调。卓越的留香时间超过12小时。",
    },
    sultanGold: {
      fr: "Un parfum majestueux aux notes d'or, d'ambre et de musc. Inspiré par la richesse des sultans.",
      en: "A majestic perfume with notes of gold, amber and musk. Inspired by the richness of sultans.",
      ar: "عطر مهيب بنوتات الذهب والعنبر والمسك. مستوحى من ثراء السلاطين.",
      de: "Ein majestätischer Duft mit Noten von Gold, Amber und Moschus. Inspiriert vom Reichtum der Sultane.",
      ru: "Величественный аромат с нотами золота, амбры и мускуса. Вдохновлен богатством султанов.",
      it: "Una maestosa fragranza con note d'oro, ambra e muschio. Ispirata dalla ricchezza dei sultani.",
      es: "Una majestuosa fragancia con notas de oro, ámbar y almizcle. Inspirada en la riqueza de los sultanes.",
      pt: "Uma fragrância majestosa com notas de ouro, âmbar e almíscar. Inspirada na riqueza dos sultões.",
      tr: "Altın, amber ve misk notalarına sahip görkemli bir parfüm. Sultanların zenginliğinden ilham almıştır.",
      fa: "عطری با شکوه با نت‌های طلا، عنبر و مشک. برگرفته از ثروت سلاطین.",
      zh: "带有金色、琥珀和麝香香调的宏伟香水。灵感来自苏丹的财富。",
    },
    arabianNights: {
      fr: "Un voyage olfactif à travers les nuits arabes. Notes d'encens, de rose et d'oud.",
      en: "An olfactory journey through Arabian nights. Notes of incense, rose and oud.",
      ar: "رحلة عطرية عبر ليالي العرب. نوتات البخور والورد والعود.",
      de: "Eine olfaktorische Reise durch arabische Nächte. Noten von Weihrauch, Rose und Oud.",
      ru: "Ольфакторное путешествие по арабским ночам. Ноты ладана, розы и уда.",
      it: "Un viaggio olfattivo attraverso le notti arabe. Note di incenso, rosa e oud.",
      es: "Un viaje olfativo a través de las noches árabes. Notas de incienso, rosa y oud.",
      pt: "Uma viagem olfativa pelas noites árabes. Notas de incenso, rosa e oud.",
      tr: "Arap gecelerinde koku yolculuğu. Tütsü, gül ve oud notaları.",
      fa: "سفری بویایی در شب‌های عربی. نت‌های کندر، گل سرخ و عود.",
      zh: "穿越阿拉伯夜晚的嗅觉之旅。香、玫瑰和沉香的香调。",
    },
    desertRose: {
      fr: "La rose du désert capturée dans un flacon. Notes de rose, de safran et de bois de cèdre.",
      en: "Desert rose captured in a bottle. Notes of rose, saffron and cedarwood.",
      ar: "وردة الصحراء محصورة في قارورة. نوتات الورد والزعفران وخشب الأرز.",
      de: "Wüstenrose eingefangen in einer Flasche. Noten von Rose, Safran und Zedernholz.",
      ru: "Пустынная роза, заключенная в бутылку. Ноты розы, шафрана и кедрового дерева.",
      it: "Rosa del deserto catturata in una bottiglia. Note di rosa, zafferano e legno di cedro.",
      es: "Rosa del desierto capturada en una botella. Notas de rosa, azafrán y madera de cedro.",
      pt: "Rosa do deserto capturada em uma garrafa. Notas de rosa, açafrão e madeira de cedro.",
      tr: "Çölde gül bir şişede yakalandı. Gül, safran ve sedir ağacı notaları.",
      fa: "گل بیابانی در بطری اسیر شد. نت‌های گل سرخ، زعفران و چوب سدر.",
      zh: "沙漠玫瑰装瓶。玫瑰、藏红花和雪松的香调。",
    },
  };

  const searchStr = nomKey.toLowerCase().replace(/\s+/g, "");
  for (const [key, value] of Object.entries(fallbackDescriptions)) {
    if (
      searchStr.includes(key.toLowerCase()) ||
      key.toLowerCase().includes(searchStr)
    ) {
      const translation = value[currentLang] || value.en || value.fr;
      if (translation) {
        return translation;
      }
    }
  }

  return t("productDescription");
};

export default function ProduitScreen({ route, navigation }) {
  const { t, i18n } = useAppTranslation();
  const { ajouterAuPanier, panier } = usePanier();
  const { statutProduit, rafraichir } = useDisponibilite();
  const { resteLigne, rafraichir: rafraichirStockFlash, erreur: erreurStockFlash } =
    useStockFlash();

  useFocusEffect(
    useCallback(() => {
      rafraichir();
      rafraichirStockFlash();
    }, [rafraichir, rafraichirStockFlash]),
  );

  const produitBrut = route?.params?.produit ?? {};

  const produit = useMemo(() => {
    if (!produitBrut) return {};

    let nomTraduit = produitBrut.nom;
    let typeTraduit = produitBrut.type;
    let notesTraduites = produitBrut.notes;
    let collectionTraduit = produitBrut.collection;

    if (produitBrut.nomKey) {
      nomTraduit = t(produitBrut.nomKey);
    }

    if (produitBrut.typeKey) {
      typeTraduit = t(produitBrut.typeKey);
    }

    if (produitBrut.notesKey) {
      notesTraduites = t(produitBrut.notesKey);
    }

    if (produitBrut.collectionKey) {
      collectionTraduit = t(produitBrut.collectionKey);
    }

    return {
      ...produitBrut,
      nom: nomTraduit,
      type: typeTraduit,
      notes: notesTraduites,
      collection: collectionTraduit,
      description: getTranslatedDescription(produitBrut, t, i18n),
      nomKey: produitBrut.nomKey,
      typeKey: produitBrut.typeKey,
      notesKey: produitBrut.notesKey,
    };
  }, [produitBrut, t, i18n.language]);

  const contenances = useMemo(() => {
    // Vente Flash : seule la contenance configurée est autorisée.
    if (produitBrut.estVenteFlash === true) {
      const contenanceFlash = produitBrut.contenance;
      const prixFlash = Number(produitBrut.prixFlash);
      const prixNormal = Number(
        produitBrut.prixNormal ?? produitBrut.ancienPrix,
      );

      if (
        !contenanceFlash ||
        !Number.isFinite(prixFlash) ||
        prixFlash <= 0 ||
        !Number.isFinite(prixNormal) ||
        prixNormal <= prixFlash
      ) {
        return [];
      }

      return [
        {
          contenance: contenanceFlash,
          prix: prixFlash,
          ancienPrix: prixNormal,
        },
      ];
    }

    // Produits classiques : fonctionnement actuel inchangé.
    const prixOfficiels = getPrixParContenance(produitBrut.nom);

    const contenancesProduit =
      Array.isArray(produitBrut.contenances) &&
      produitBrut.contenances.length > 0
        ? produitBrut.contenances
        : Object.keys(prixOfficiels);

    return contenancesProduit
      .map((contenance) => ({
        contenance,
        prix: prixOfficiels[contenance] ?? 0,
      }))
      .filter((item) => item.prix > 0);
  }, [produitBrut]);

  const [contenanceSelectionnee, setContenanceSelectionnee] = useState(
    contenances[0]?.contenance ?? "50ml",
  );

  useEffect(() => {
    setContenanceSelectionnee(contenances[0]?.contenance ?? "");
  }, [produitBrut.id]);

  const contenanceActuelle = useMemo(
    () =>
      contenances.find((c) => c.contenance === contenanceSelectionnee) ??
      contenances[0],
    [contenances, contenanceSelectionnee],
  );

  const [quantite, setQuantite] = useState(1);
  const venteFlashProduit = produitBrut.estVenteFlash === true;
  const resteFlash = venteFlashProduit
    ? resteLigne({
        campaignId: produitBrut.campaignId,
        productId: produitBrut.productId || produitBrut.id,
        contenance: produitBrut.contenance,
      })
    : null;
  const quantiteDejaPanier = venteFlashProduit
    ? (panier || []).reduce((total, item) => {
        if (item?.estVenteFlash !== true) return total;
        const memeCampagne =
          String(item.campaignId || "").trim() ===
          String(produitBrut.campaignId || "").trim();
        const memeProduit =
          String(item.productId || item.id || "").replace(/-\d+ml$/i, "") ===
          String(produitBrut.productId || produitBrut.id || "").replace(/-\d+ml$/i, "");
        const memeContenance = item.contenance === produitBrut.contenance;
        if (!memeCampagne || !memeProduit || !memeContenance) return total;
        return total + Number(item.quantite || 1);
      }, 0)
    : 0;
  const plafondFlash =
    venteFlashProduit && Number.isSafeInteger(resteFlash)
      ? Math.max(0, resteFlash - quantiteDejaPanier)
      : null;
  const [imageError, setImageError] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);
  const [descriptionModalVisible, setDescriptionModalVisible] = useState(false);

  useEffect(() => {
    if (!venteFlashProduit || plafondFlash === null) return;
    if (plafondFlash <= 0) {
      setQuantite(1);
      return;
    }
    setQuantite((prev) => (prev > plafondFlash ? plafondFlash : prev));
  }, [venteFlashProduit, plafondFlash]);

  const getCollectionColors = () => {
    const collection = produit.collection || "";
    const colorMap = {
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

    return colorMap[collection] || ["#0c2461", "#FFD700"];
  };

  const colors = getCollectionColors();
  const headerColor = colors[0];

  const handleAddToCart = async () => {
    if (
      !contenanceActuelle ||
      !contenanceActuelle.prix ||
      contenanceActuelle.prix <= 0
    ) {
      Alert.alert(t("error"), "Le tarif de ce parfum n'est pas disponible.");
      return;
    }

    const venteFlash = produitBrut.estVenteFlash === true;
    const campaignId =
      venteFlash && typeof produitBrut.campaignId === "string"
        ? produitBrut.campaignId.trim()
        : "";
    if (venteFlash && !campaignId) {
      Alert.alert(
        t("error"),
        "Cette vente flash n'a pas d'identifiant de campagne.",
      );
      return;
    }
    if (venteFlash) {
      const fin = produitBrut.endTimestamp;
      if (
        typeof fin !== "number" ||
        !Number.isFinite(fin) ||
        fin <= Date.now()
      ) {
        Alert.alert(t("error"), t("flashSaleExpired"));
        return;
      }
      const lectureStock = await rafraichirStockFlash();
      if (!lectureStock?.ok) {
        Alert.alert(
          "Stock flash non confirmé",
          erreurStockFlash ||
            "Le stock restant de cette vente flash n'a pas pu être confirmé.",
        );
        return;
      }
      const articleStock = {
        campaignId,
        productId: produitBrut.productId || produitBrut.id,
        contenance: produitBrut.contenance,
      };
      const cle = cleStockFlash(articleStock);
      const resteLu = Object.prototype.hasOwnProperty.call(lectureStock.carte, cle)
        ? lectureStock.carte[cle]
        : 0;
      if (!cle || !Number.isSafeInteger(resteLu) || resteLu < 0) {
        Alert.alert(
          "Stock flash non confirmé",
          "Le stock restant de cette vente flash n'a pas pu être confirmé.",
        );
        return;
      }
      const dejaPanier = quantiteFlashDansListe(panier, articleStock);
      if (resteLu <= 0 || dejaPanier + quantite > resteLu) {
        Alert.alert(
          "Stock insuffisant",
          resteLu <= 0
            ? "ÉPUISÉ : ce produit n'a plus d'unité disponible en vente flash."
            : `Stock insuffisant : il ne reste que ${resteLu} exemplaire${
                resteLu > 1 ? "s" : ""
              } de ce produit en vente flash. Veuillez modifier votre quantité.`,
        );
        return;
      }
    }

    const articlePanier = {
      id: `${produit.id || Date.now().toString()}-${contenanceActuelle.contenance}`,
      productId: String(produitBrut.id || produit.id),
      nomKey: produit.nomKey,
      nom: produit.nom,
      nomComplet: `${produit.nom} - ${contenanceActuelle.contenance}`,
      nomAffichage: produit.nom,
      image: produit.image || produit.imageUrl,
      contenance: contenanceActuelle.contenance,
      prix: contenanceActuelle.prix,
      price: contenanceActuelle.prix,
      quantite,
      quantity: quantite,
      stockInfini: true,
      collection: produit.collection,
      typeKey: produit.typeKey,
      type: produit.type,
      origine: produit.origine,
      status: produit.status,
      description: produit.description || "",
      notesKey: produit.notesKey,
      notes: produit.notes || t("perfumeDubai"),
      prixParContenance: {},
      estVenteFlash: produitBrut.estVenteFlash === true,
      flashId: produitBrut.flashId || null,
      prixFlash: produitBrut.prixFlash ?? null,
      prixNormal: produitBrut.prixNormal ?? produitBrut.ancienPrix ?? null,
      ancienPrix:
        contenanceActuelle.ancienPrix ??
        produitBrut.prixNormal ??
        produitBrut.ancienPrix ??
        null,
    };
    if (venteFlash) articlePanier.campaignId = campaignId;

    if ((await ajouterAuPanier(articlePanier)) === false) return;

    const totalPrix = (contenanceActuelle.prix * quantite).toFixed(2);

    Alert.alert(
      t("addedToCart"),
      `${produit.nom} (${contenanceActuelle.contenance})\n${t("total")}: ${totalPrix} €`,
      [
        {
          text: t("continueShopping"),
          style: "cancel",
        },
        {
          text: t("viewCart"),
          onPress: () => navigation.navigate("Panier"),
        },
      ],
    );
  };

  React.useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  if (!produit || !produit.nom) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <LinearGradient
          colors={["#f8f9fa", "#ffffff"]}
          style={styles.container}
        >
          <View style={styles.emptyContainer}>
            <Icon name="error-outline" size={50} color="#6c757d" />
            <Text style={[styles.emptyText, { color: "#495057" }]}>
              {t("productNotFound")}
            </Text>
            <TouchableOpacity
              style={[styles.retourButton, { borderColor: headerColor }]}
              onPress={() => navigation.goBack()}
            >
              <Text style={[styles.retourButtonText, { color: headerColor }]}>
                {t("returnToCatalogue")}
              </Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </SafeAreaView>
    );
  }

  const imageSource = {
    uri: imageError
      ? "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/default.png"
      : produit.image ||
        produit.imageUrl ||
        "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/default.png",
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <LinearGradient colors={["#f8f9fa", "#ffffff"]} style={styles.container}>
        <View style={styles.inlineHeader}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.inlineBack}
            hitSlop={{ top: 12, left: 12, bottom: 12, right: 12 }}
          >
            <Icon name="arrow-back" size={22} color="#212529" />
          </TouchableOpacity>
          <Text style={styles.inlineTitle}>{t("productDetails")}</Text>
          <View style={{ width: 44 }} />
        </View>

        <LinearGradient
          colors={colors}
          style={styles.collectionBanner}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text style={[styles.bannerTitle, { color: "#fff" }]}>
            {produit.collection || t("collection")}
          </Text>
          {produit.type && (
            <Text
              style={[
                styles.bannerSubtitle,
                { color: "rgba(255, 255, 255, 0.9)" },
              ]}
            >
              {produit.type}
            </Text>
          )}
        </LinearGradient>

        <ScrollView
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.imageContainer}>
            {imageLoading && !imageError && (
              <ActivityIndicator size="large" color={headerColor} />
            )}

            <View style={styles.imageWrapper}>
              <Image
                source={imageSource}
                style={[styles.image, { opacity: imageLoading ? 0 : 1 }]}
                resizeMode="contain"
                onLoadStart={() => setImageLoading(true)}
                onLoadEnd={() => setImageLoading(false)}
                onError={() => {
                  setImageError(true);
                  setImageLoading(false);
                }}
              />
            </View>

            {imageError && (
              <View style={styles.imagePlaceholder}>
                <Icon name="spa" size={50} color="#adb5bd" />
                <Text style={styles.imagePlaceholderText}>{produit.nom}</Text>
              </View>
            )}

            {produit.status && (
              <View
                style={[styles.statusBadge, { backgroundColor: headerColor }]}
              >
                <Text style={[styles.statusText, { color: "#fff" }]}>
                  {produit.status}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.productInfo}>
            <Text style={[styles.nom, { color: "#212529" }]}>
              {produit.nom}
            </Text>

            {/* --- DÉBUT DU BLOC GENRE --- */}
            {produit.type && (
              <View style={styles.genreContainer}>
                {/* On garde le type complet en petit */}
                <Text style={styles.typeComplet}>{produit.type}</Text>

                {/* On isole le genre pour faire une pastille */}
                {(produit.type.toLowerCase().includes("homme") ||
                  produit.type.toLowerCase().includes("femme") ||
                  produit.type.toLowerCase().includes("unisexe")) && (
                  <View
                    style={[
                      styles.genreBadge,
                      {
                        backgroundColor: produit.type
                          .toLowerCase()
                          .includes("homme")
                          ? "#2C5282"
                          : produit.type.toLowerCase().includes("femme")
                            ? "#B5739C"
                            : "#4A5568",
                      },
                    ]}
                  >
                    <Icon
                      name={
                        produit.type.toLowerCase().includes("homme")
                          ? "man"
                          : produit.type.toLowerCase().includes("femme")
                            ? "woman"
                            : "people"
                      }
                      size={14}
                      color="#fff"
                    />
                    <Text style={styles.genreBadgeText}>
                      {produit.type.toLowerCase().includes("homme")
                        ? "Homme"
                        : produit.type.toLowerCase().includes("femme")
                          ? "Femme"
                          : "Unisexe"}
                    </Text>
                  </View>
                )}
              </View>
            )}
            {/* --- FIN DU BLOC GENRE --- */}

            <View style={styles.productMeta}>
              {produit.origine && (
                <View
                  style={[
                    styles.origineBadge,
                    { backgroundColor: "rgba(40, 167, 69, 0.1)" },
                  ]}
                >
                  <Icon name="place" size={12} color="#28a745" />
                  <Text style={[styles.origine, { color: "#28a745" }]}>
                    {produit.origine}
                  </Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              style={[
                styles.descriptionContainer,
                { backgroundColor: "#f1f3f5" },
              ]}
              onPress={() => setDescriptionModalVisible(true)}
            >
              <Icon
                name="description"
                size={14}
                color={headerColor}
                style={styles.descriptionIcon}
              />
              <View style={styles.descriptionTextBlock}>
                <Text
                  style={[styles.description, { color: "#495057" }]}
                  numberOfLines={4}
                >
                  {produit.description}
                </Text>
                <Text style={[styles.readMoreText, { color: headerColor }]}>
                  {t("readMore")}
                </Text>
              </View>
            </TouchableOpacity>

            {produit.notes && produit.notes !== t("perfumeDubai") && (
              <View
                style={[styles.notesContainer, { backgroundColor: "#f1f3f5" }]}
              >
                <Icon name="spa" size={14} color={headerColor} />
                <Text style={[styles.notes, { color: "#495057" }]}>
                  {produit.notes}
                </Text>
              </View>
            )}
          </View>

          {contenanceActuelle?.prix > 0 && (
            <View style={styles.priceContainer}>
              {contenanceActuelle.ancienPrix > contenanceActuelle.prix && (
                <Text
                  style={{
                    fontSize: 16,
                    color: "#888888",
                    textDecorationLine: "line-through",
                    marginBottom: 3,
                  }}
                >
                  {contenanceActuelle.ancienPrix.toFixed(2)} €
                </Text>
              )}

              <Text style={[styles.price, { color: headerColor }]}>
                {contenanceActuelle.prix.toFixed(2)} €
              </Text>

              <View
                style={[styles.priceGradient, { backgroundColor: colors[0] }]}
              />

              <Text style={[styles.priceLabel, { color: "#6c757d" }]}>
                {t("unitPrice")} - {contenanceActuelle.contenance}
              </Text>
            </View>
          )}

          {contenanceActuelle?.prix > 0 && (
            <View
              style={[
                styles.totalPriceContainer,
                {
                  backgroundColor: `${headerColor}10`,
                  borderColor: `${headerColor}20`,
                },
              ]}
            >
              <Text style={[styles.totalPriceLabel, { color: "#495057" }]}>
                {t("total")}:
              </Text>
              <Text style={[styles.totalPrice, { color: headerColor }]}>
                {(contenanceActuelle.prix * quantite).toFixed(2)} €
              </Text>
            </View>
          )}

          {contenances.length > 0 && (
            <View style={styles.contenancesContainer}>
              <Text style={[styles.contenancesTitle, { color: "#212529" }]}>
                <Icon name="straighten" size={16} color={headerColor} />{" "}
                {t("availableSizes")}
              </Text>
              <View style={styles.contenancesGrid}>
                {contenances.map((item) => {
                  const selected = item.contenance === contenanceSelectionnee;
                  return (
                    <TouchableOpacity
                      key={item.contenance}
                      onPress={() => setContenanceSelectionnee(item.contenance)}
                      style={[
                        styles.contenanceButton,
                        selected && {
                          backgroundColor: headerColor,
                          borderColor: headerColor,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.contenanceText,
                          selected
                            ? styles.contenanceTextSelected
                            : { color: headerColor },
                        ]}
                      >
                        {item.contenance}
                      </Text>
                      <Text
                        style={[
                          styles.contenancePrice,
                          selected
                            ? styles.contenancePriceSelected
                            : { color: "#6c757d" },
                        ]}
                      >
                        {item.prix.toFixed(2)} €
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          <View style={styles.quantityContainer}>
            <Text style={[styles.quantityTitle, { color: "#212529" }]}>
              <Icon name="shopping-bag" size={16} color={headerColor} />{" "}
              {t("quantity")}
            </Text>
            <View style={styles.quantityControls}>
              <TouchableOpacity
                style={[
                  styles.quantityButton,
                  { backgroundColor: headerColor },
                ]}
                onPress={() => setQuantite((prev) => Math.max(1, prev - 1))}
              >
                <Text style={[styles.quantityButtonText, { color: "#fff" }]}>
                  -
                </Text>
              </TouchableOpacity>

              <View style={styles.quantityValueContainer}>
                <Text style={[styles.quantityValue, { color: "#212529" }]}>
                  {quantite}
                </Text>
                <Text style={[styles.quantityUnit, { color: "#6c757d" }]}>
                  {t("units")}
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.quantityButton,
                  { backgroundColor: headerColor },
                ]}
                onPress={() =>
                  setQuantite((prev) => {
                    if (venteFlashProduit && plafondFlash !== null) {
                      return Math.min(plafondFlash, prev + 1);
                    }
                    if (venteFlashProduit) return prev;
                    return prev + 1;
                  })
                }
                disabled={
                  venteFlashProduit &&
                  (plafondFlash === null || quantite >= plafondFlash)
                }
              >
                <Text style={[styles.quantityButtonText, { color: "#fff" }]}>
                  +
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {statutProduit(
            identifiantProduitDisponibilite({
              productId: produitBrut.id || produit.id,
              id: produitBrut.id || produit.id,
            }),
          ) !== "disponible" && (
            <Text style={{ color: "#d4af37", marginBottom: 8 }}>
              {statutProduit(
                identifiantProduitDisponibilite({
                  productId: produitBrut.id || produit.id,
                  id: produitBrut.id || produit.id,
                }),
              ) === "indisponible"
                ? "Ce produit est actuellement indisponible."
                : "La disponibilité de ce produit n'a pas pu être confirmée."}
            </Text>
          )}

          {venteFlashProduit ? (
            <Text style={{ color: "#d4af37", marginBottom: 8 }}>
              {plafondFlash === null
                ? "Stock flash non confirmé"
                : resteFlash === 0
                  ? "ÉPUISÉ"
                  : `${resteFlash} restant${resteFlash > 1 ? "s" : ""}`}
            </Text>
          ) : null}

          {brandConfig.enabled ? (
            <BrandButton
              title={t("addToCart")}
              variant="gold"
              noShadow
              size="sm"
              left={<Icon name="shopping-cart" size={15} color="#000" />}
              onPress={handleAddToCart}
              disabled={
                statutProduit(
                  identifiantProduitDisponibilite({
                    productId: produitBrut.id || produit.id,
                    id: produitBrut.id || produit.id,
                  }),
                ) !== "disponible" ||
                (venteFlashProduit && (plafondFlash === null || plafondFlash <= 0))
              }
              style={styles.buyButton}
              textStyle={styles.buyButtonBrandText}
            />
          ) : (
            <TouchableOpacity
              style={[
                styles.buyButton,
                statutProduit(
                  identifiantProduitDisponibilite({
                    productId: produitBrut.id || produit.id,
                    id: produitBrut.id || produit.id,
                  }),
                ) !== "disponible" && { opacity: 0.45 },
              ]}
              onPress={handleAddToCart}
              disabled={
                statutProduit(
                  identifiantProduitDisponibilite({
                    productId: produitBrut.id || produit.id,
                    id: produitBrut.id || produit.id,
                  }),
                ) !== "disponible" ||
                (venteFlashProduit && (plafondFlash === null || plafondFlash <= 0))
              }
              activeOpacity={0.9}
            >
              <LinearGradient
                colors={colors}
                style={styles.buyButtonGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <Icon
                  name="shopping-cart"
                  size={15}
                  color="#fff"
                  style={styles.buyButtonIcon}
                />
                <Text style={[styles.buyText, { color: "#fff" }]}>
                  {t("addToCart")}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          )}

          <View
            style={[
              styles.detailsContainer,
              { backgroundColor: "#f8f9fa", borderColor: "#dee2e6" },
            ]}
          >
            <View style={styles.detailRow}>
              <Icon name="inventory" size={14} color={headerColor} />
              <Text style={[styles.detailLabel, { color: "#6c757d" }]}>
                {t("availability")}:{" "}
              </Text>
              <Text style={[styles.detailValue, { color: "#28a745" }]}>
                {t("inStock")} ✓
              </Text>
            </View>

            {produit.collection && (
              <View style={styles.detailRow}>
                <Icon name="collections" size={14} color={headerColor} />
                <Text style={[styles.detailLabel, { color: "#6c757d" }]}>
                  {t("collection")}:{" "}
                </Text>
                <Text style={[styles.detailValue, { color: "#212529" }]}>
                  {produit.collection}
                </Text>
              </View>
            )}

            {produit.origine && (
              <View style={styles.detailRow}>
                <Icon name="place" size={14} color={headerColor} />
                <Text style={[styles.detailLabel, { color: "#6c757d" }]}>
                  {t("origin")}:{" "}
                </Text>
                <Text style={[styles.detailValue, { color: "#212529" }]}>
                  {produit.origine}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>

        <Modal
          visible={descriptionModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setDescriptionModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View
                style={[styles.modalHeader, { backgroundColor: headerColor }]}
              >
                <View style={styles.modalTitleRow}>
                  <Icon name="description" size={18} color="#fff" />
                  <Text style={styles.modalTitle} numberOfLines={2}>
                    {produit.nom}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => setDescriptionModalVisible(false)}
                  style={styles.modalCloseButton}
                >
                  <Icon name="close" size={20} color="#fff" />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.modalScroll}
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.modalDescription}>
                  {produit.description}
                </Text>
              </ScrollView>

              <TouchableOpacity
                style={[
                  styles.modalActionButton,
                  { backgroundColor: headerColor },
                ]}
                onPress={() => setDescriptionModalVisible(false)}
              >
                <Text style={styles.modalActionButtonText}>{t("close")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </LinearGradient>
    </SafeAreaView>
  );
}

/* ===================== STYLES ===================== */
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  container: {
    flex: 1,
  },
  genreContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 8,
    flexWrap: "wrap",
  },
  typeComplet: {
    fontSize: 12,
    color: "#6c757d",
    fontStyle: "italic",
  },
  genreBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  genreBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#fff",
    letterSpacing: 0.5,
  },

  headerButton: {
    marginLeft: 8,
    padding: 4,
    marginTop: 6,
  },
  inlineHeader: {
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  inlineBack: {
    padding: 6,
  },
  inlineTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#212529",
    textAlign: "center",
  },

  collectionBanner: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginHorizontal: 12,
    marginVertical: 8,
    borderRadius: 10,
    alignItems: "center",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  bannerTitle: {
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 3,
    textAlign: "center",
  },
  bannerSubtitle: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },

  contentContainer: {
    flexGrow: 1,
    paddingHorizontal: 12,
    paddingBottom: 20,
  },

  imageContainer: {
    position: "relative",
    alignItems: "center",
    marginBottom: 14,
    minHeight: 190,
    justifyContent: "center",
  },
  imageWrapper: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 4,
    width: width * 0.55,
    height: width * 0.55,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e9ecef",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  imagePlaceholder: {
    position: "absolute",
    top: 16,
    left: 16,
    right: 16,
    bottom: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8f9fa",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#dee2e6",
    borderStyle: "dashed",
  },
  imagePlaceholderText: {
    color: "#adb5bd",
    fontSize: 12,
    marginTop: 8,
    textAlign: "center",
  },
  statusBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "700",
  },

  productInfo: {
    alignItems: "center",
    marginBottom: 14,
  },
  nom: {
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 8,
    lineHeight: 24,
  },
  productMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
    gap: 6,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  type: {
    fontSize: 11,
    fontWeight: "600",
  },
  origineBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    gap: 3,
  },
  origine: {
    fontSize: 11,
    fontWeight: "600",
  },

  descriptionContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
    width: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  descriptionIcon: {
    marginTop: 1,
    marginRight: 6,
  },
  descriptionTextBlock: {
    flex: 1,
  },
  description: {
    fontSize: 12.5,
    flex: 1,
    lineHeight: 18,
    textAlign: "center",
  },
  readMoreText: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
  },

  notesContainer: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 10,
    gap: 6,
    maxWidth: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  notes: {
    fontSize: 12,
    fontStyle: "italic",
    flex: 1,
  },

  priceContainer: {
    alignItems: "center",
    marginBottom: 14,
    position: "relative",
  },
  priceGradient: {
    position: "absolute",
    bottom: 0,
    left: "28%",
    right: "28%",
    height: 2,
    borderRadius: 1,
    opacity: 0.3,
  },
  price: {
    fontSize: 28,
    fontWeight: "800",
    marginBottom: 4,
  },
  priceLabel: {
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },

  totalPriceContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  totalPriceLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginRight: 6,
  },
  totalPrice: {
    fontSize: 18,
    fontWeight: "800",
  },

  contenancesContainer: {
    marginBottom: 18,
  },
  contenancesTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 10,
    textAlign: "center",
  },
  contenancesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  contenanceButton: {
    borderWidth: 1.2,
    borderColor: "#dee2e6",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    minWidth: 88,
    alignItems: "center",
    backgroundColor: "#ffffff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  contenanceText: {
    fontWeight: "700",
    fontSize: 12,
    marginBottom: 3,
  },
  contenanceTextSelected: {
    color: "#ffffff",
  },
  contenancePrice: {
    fontWeight: "600",
    fontSize: 11,
  },
  contenancePriceSelected: {
    color: "#ffffff",
  },

  quantityContainer: {
    marginBottom: 18,
    alignItems: "center",
  },
  quantityTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 10,
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  quantityButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  quantityButtonText: {
    fontSize: 18,
    fontWeight: "700",
  },
  quantityValueContainer: {
    alignItems: "center",
    minWidth: 44,
  },
  quantityValue: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 1,
  },
  quantityUnit: {
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },

  buyButton: {
    borderRadius: 10,
    overflow: "hidden",
    marginBottom: 18,
    alignSelf: "center",
    minWidth: 150,
    shadowColor: "transparent",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  buyButtonGradient: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  buyButtonIcon: {
    marginRight: 6,
  },
  buyText: {
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },
  buyButtonBrandText: {
    fontSize: 13,
    fontWeight: "800",
  },

  detailsContainer: {
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    gap: 6,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  detailValue: {
    fontSize: 12,
    fontWeight: "600",
    flexShrink: 1,
  },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 25,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: "600",
    marginTop: 12,
    marginBottom: 8,
    textAlign: "center",
  },
  retourButton: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 18,
    backgroundColor: "#ffffff",
  },
  retourButtonText: {
    fontWeight: "600",
    fontSize: 13,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  modalCard: {
    width: "100%",
    maxHeight: "72%",
    backgroundColor: "#fff",
    borderRadius: 14,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  modalTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 6,
    paddingRight: 8,
  },
  modalTitle: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
    flexShrink: 1,
  },
  modalCloseButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  modalScroll: {
    maxHeight: 280,
  },
  modalScrollContent: {
    padding: 14,
  },
  modalDescription: {
    fontSize: 13,
    color: "#212529",
    lineHeight: 20,
    textAlign: "left",
  },
  modalActionButton: {
    margin: 12,
    marginTop: 0,
    borderRadius: 9,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  modalActionButtonText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },
});
