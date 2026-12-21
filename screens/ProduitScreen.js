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
  StatusBar,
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

const IVORY = "#F5EBDD";
const NAVY = "#0C0F2E";
const NAVY_DEEP = "#0C2461";
const GOLD_SOFT = "#C9A86A";
const GOLD = "#D4AF37";
const WHITE = "#FFFFFF";
const FLACON_SIZE =
  width >= 768
    ? Math.min(width * 0.34, 260)
    : Math.min(width * 0.56, 220);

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
        <StatusBar barStyle="light-content" backgroundColor={NAVY} />
        <LinearGradient
          colors={[IVORY, "#F8F1E6", IVORY]}
          style={styles.container}
        >
          <View pointerEvents="none" style={styles.decorLayer}>
            <View style={styles.decorCircleLeft} />
            <View style={styles.decorCircleRight} />
            <View style={styles.decorArchTop} />
          </View>
          <View style={styles.emptyContainer}>
            <Icon name="error-outline" size={50} color={GOLD_SOFT} />
            <Text style={[styles.emptyText, { color: NAVY_DEEP }]}>
              {t("productNotFound")}
            </Text>
            <TouchableOpacity
              style={[styles.retourButton, { borderColor: GOLD_SOFT }]}
              onPress={() => navigation.goBack()}
            >
              <Text style={[styles.retourButtonText, { color: NAVY_DEEP }]}>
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
      <StatusBar barStyle="light-content" backgroundColor={NAVY} />
      <LinearGradient
        colors={[IVORY, "#F8F1E6", IVORY]}
        style={styles.container}
      >
        <View pointerEvents="none" style={styles.decorLayer}>
          <View style={styles.decorArchTop} />
          <View style={styles.decorCircleLeft} />
          <View style={styles.decorCircleRight} />
          <View style={styles.decorRing} />
          <View style={styles.decorHairline} />
        </View>

        <View style={styles.inlineHeader}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.inlineBack}
            hitSlop={{ top: 12, left: 12, bottom: 12, right: 12 }}
          >
            <Icon name="arrow-back" size={20} color={GOLD} />
          </TouchableOpacity>
          <View style={styles.headerTitleBlock}>
            <Text style={styles.inlineTitle}>{t("productDetails")}</Text>
            <View style={styles.headerOrnamentRow}>
              <View style={styles.headerGoldLine} />
              <View style={styles.headerDiamond} />
              <View style={styles.headerGoldLine} />
            </View>
          </View>
          <View style={{ width: 34 }} />
        </View>

        <LinearGradient
          colors={[NAVY, "#12183A", NAVY_DEEP]}
          style={styles.collectionBanner}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.bannerOrnamentRow}>
            <View style={styles.bannerGoldLine} />
            <View style={styles.bannerDiamond} />
            <View style={styles.bannerGoldLine} />
          </View>
          <Text style={styles.bannerTitle}>
            {produit.collection || t("collection")}
          </Text>
          {produit.type && (
            <Text style={styles.bannerSubtitle}>{produit.type}</Text>
          )}
          <View style={styles.bannerOrnamentRow}>
            <View style={styles.bannerGoldLine} />
            <View style={styles.bannerDiamond} />
            <View style={styles.bannerGoldLine} />
          </View>
        </LinearGradient>

        <ScrollView
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.imageContainer}>
            <View pointerEvents="none" style={styles.flaconHaloOuter} />
            <View pointerEvents="none" style={styles.flaconHalo} />
            <View pointerEvents="none" style={styles.flaconArc} />

            {imageLoading && !imageError && (
              <ActivityIndicator
                size="large"
                color={GOLD}
                style={styles.imageLoader}
              />
            )}

            <View style={styles.imageStage}>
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
                  <Icon name="spa" size={42} color={GOLD_SOFT} />
                  <Text style={styles.imagePlaceholderText}>{produit.nom}</Text>
                </View>
              )}

              {produit.status && (
                <View style={styles.statusBadge}>
                  <Text style={styles.statusText}>{produit.status}</Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.productInfo}>
            {produit.collection ? (
              <Text style={styles.collectionSurtitre}>{produit.collection}</Text>
            ) : null}
            <Text style={[styles.nom, { color: NAVY_DEEP }]}>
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
                  <View style={styles.genreBadge}>
                    <Icon
                      name={
                        produit.type.toLowerCase().includes("homme")
                          ? "man"
                          : produit.type.toLowerCase().includes("femme")
                            ? "woman"
                            : "people"
                      }
                      size={14}
                      color={NAVY_DEEP}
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
                <View style={styles.origineBadge}>
                  <Icon name="place" size={13} color={GOLD_SOFT} />
                  <Text style={[styles.origine, { color: NAVY_DEEP }]}>
                    {produit.origine}
                  </Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.descriptionContainer}
              onPress={() => setDescriptionModalVisible(true)}
            >
              <Icon
                name="description"
                size={14}
                color={GOLD_SOFT}
                style={styles.descriptionIcon}
              />
              <View style={styles.descriptionTextBlock}>
                <Text
                  style={[styles.description, { color: NAVY_DEEP }]}
                  numberOfLines={3}
                >
                  {produit.description}
                </Text>
                <Text style={[styles.readMoreText, { color: GOLD_SOFT }]}>
                  {t("readMore")}
                </Text>
              </View>
            </TouchableOpacity>

            {produit.notes && produit.notes !== t("perfumeDubai") && (
              <View style={styles.notesContainer}>
                <Icon name="spa" size={14} color={GOLD_SOFT} />
                <Text style={[styles.notes, { color: NAVY_DEEP }]}>
                  {produit.notes}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.purchasePanel}>
            {contenanceActuelle?.prix > 0 && (
              <View style={styles.priceContainer}>
                <Text style={[styles.price, { color: NAVY_DEEP }]}>
                  {contenanceActuelle.prix.toFixed(2)} €
                </Text>

                {contenanceActuelle.ancienPrix > contenanceActuelle.prix && (
                  <Text style={styles.ancienPrix}>
                    {contenanceActuelle.ancienPrix.toFixed(2)} €
                  </Text>
                )}

                <View
                  style={[styles.priceGradient, { backgroundColor: GOLD_SOFT }]}
                />

                <Text style={[styles.priceLabel, { color: GOLD_SOFT }]}>
                  {t("unitPrice")} - {contenanceActuelle.contenance}
                </Text>
              </View>
            )}

            {contenanceActuelle?.prix > 0 && (
              <View style={styles.totalPriceContainer}>
                <Text style={[styles.totalPriceLabel, { color: NAVY_DEEP }]}>
                  {t("total")}:
                </Text>
                <Text style={[styles.totalPrice, { color: NAVY_DEEP }]}>
                  {(contenanceActuelle.prix * quantite).toFixed(2)} €
                </Text>
              </View>
            )}

            {contenances.length > 0 && (
              <View style={styles.contenancesContainer}>
                <Text style={[styles.contenancesTitle, { color: GOLD_SOFT }]}>
                  <Icon name="straighten" size={15} color={GOLD_SOFT} />{" "}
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
                          selected && styles.contenanceButtonSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.contenanceText,
                            selected
                              ? styles.contenanceTextSelected
                              : { color: NAVY_DEEP },
                          ]}
                        >
                          {item.contenance}
                        </Text>
                        <Text
                          style={[
                            styles.contenancePrice,
                            selected
                              ? styles.contenancePriceSelected
                              : { color: GOLD_SOFT },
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
              <Text style={[styles.quantityTitle, { color: GOLD_SOFT }]}>
                <Icon name="shopping-bag" size={15} color={GOLD_SOFT} />{" "}
                {t("quantity")}
              </Text>
              <View style={styles.quantityControls}>
                <TouchableOpacity
                  style={styles.quantityButton}
                  onPress={() => setQuantite((prev) => Math.max(1, prev - 1))}
                >
                  <Text style={[styles.quantityButtonText, { color: GOLD }]}>
                    -
                  </Text>
                </TouchableOpacity>

                <View style={styles.quantityValueContainer}>
                  <Text style={[styles.quantityValue, { color: NAVY_DEEP }]}>
                    {quantite}
                  </Text>
                  <Text style={[styles.quantityUnit, { color: GOLD_SOFT }]}>
                    {t("units")}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.quantityButton}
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
                  <Text style={[styles.quantityButtonText, { color: GOLD }]}>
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
              <Text style={styles.unavailableText}>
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

            {brandConfig.enabled ? (
              <BrandButton
                title={t("addToCart")}
                variant="gold"
                size="md"
                left={<Icon name="shopping-cart" size={18} color={NAVY_DEEP} />}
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
                  colors={[GOLD, GOLD_SOFT]}
                  style={styles.buyButtonGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Icon
                    name="shopping-cart"
                    size={18}
                    color={NAVY_DEEP}
                    style={styles.buyButtonIcon}
                  />
                  <Text style={[styles.buyText, { color: NAVY_DEEP }]}>
                    {t("addToCart")}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.detailsContainer}>
            <View style={styles.detailCol}>
              <Icon
                name="check-circle"
                size={16}
                color={GOLD_SOFT}
                style={styles.detailIcon}
              />
              <Text style={styles.detailLabel} numberOfLines={2}>
                {t("availability")}
              </Text>
              <Text style={styles.detailValue} numberOfLines={2}>
                {t("inStock")} ✓
              </Text>
            </View>

            {produit.collection && (
              <>
                <View style={styles.detailSeparator} />
                <View style={styles.detailCol}>
                  <View style={styles.detailDiamond} />
                  <Text style={styles.detailLabel} numberOfLines={2}>
                    {t("collection")}
                  </Text>
                  <Text style={styles.detailValue} numberOfLines={2}>
                    {produit.collection}
                  </Text>
                </View>
              </>
            )}

            {produit.origine && (
              <>
                <View style={styles.detailSeparator} />
                <View style={styles.detailCol}>
                  <Icon
                    name="public"
                    size={16}
                    color={GOLD_SOFT}
                    style={styles.detailIcon}
                  />
                  <Text style={styles.detailLabel} numberOfLines={2}>
                    {t("origin")}
                  </Text>
                  <Text style={styles.detailValue} numberOfLines={2}>
                    {produit.origine}
                  </Text>
                </View>
              </>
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
                style={[styles.modalHeader, { backgroundColor: NAVY }]}
              >
                <View style={styles.modalTitleRow}>
                  <Icon name="description" size={18} color={GOLD} />
                  <Text style={styles.modalTitle} numberOfLines={2}>
                    {produit.nom}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => setDescriptionModalVisible(false)}
                  style={styles.modalCloseButton}
                >
                  <Icon name="close" size={20} color={GOLD} />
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
                  { backgroundColor: NAVY },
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
    backgroundColor: NAVY,
  },
  container: {
    flex: 1,
    backgroundColor: IVORY,
    overflow: "hidden",
  },
  decorLayer: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  decorArchTop: {
    position: "absolute",
    top: 118,
    alignSelf: "center",
    width: width * 0.92,
    height: width * 0.92,
    borderRadius: width * 0.46,
    borderWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.18)",
    backgroundColor: "transparent",
  },
  decorCircleLeft: {
    position: "absolute",
    top: 168,
    left: -width * 0.28,
    width: width * 0.62,
    height: width * 0.62,
    borderRadius: width * 0.31,
    backgroundColor: "rgba(201, 168, 106, 0.10)",
  },
  decorCircleRight: {
    position: "absolute",
    top: 250,
    right: -width * 0.30,
    width: width * 0.70,
    height: width * 0.70,
    borderRadius: width * 0.35,
    backgroundColor: "rgba(12, 36, 97, 0.05)",
  },
  decorRing: {
    position: "absolute",
    top: 210,
    alignSelf: "center",
    width: FLACON_SIZE + 54,
    height: FLACON_SIZE + 54,
    borderRadius: (FLACON_SIZE + 54) / 2,
    borderWidth: 1,
    borderColor: "rgba(212, 175, 55, 0.16)",
  },
  decorHairline: {
    position: "absolute",
    top: 132,
    left: 28,
    right: 28,
    height: 1,
    backgroundColor: "rgba(201, 168, 106, 0.16)",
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
    fontSize: 13,
    color: NAVY_DEEP,
    textAlign: "center",
  },
  genreBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    gap: 4,
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: GOLD_SOFT,
  },
  genreBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: NAVY_DEEP,
  },

  headerButton: {
    marginLeft: 8,
    padding: 4,
    marginTop: 6,
  },
  inlineHeader: {
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: NAVY,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(212, 175, 55, 0.42)",
  },
  inlineBack: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: GOLD_SOFT,
    backgroundColor: "rgba(245, 235, 221, 0.08)",
  },
  headerTitleBlock: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 8,
  },
  inlineTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: GOLD,
    textAlign: "center",
    flexShrink: 1,
  },
  headerOrnamentRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    gap: 6,
  },
  headerGoldLine: {
    width: 28,
    height: 1,
    backgroundColor: "rgba(212, 175, 55, 0.7)",
  },
  headerDiamond: {
    width: 6,
    height: 6,
    backgroundColor: GOLD,
    transform: [{ rotate: "45deg" }],
  },

  collectionBanner: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginHorizontal: 0,
    marginTop: 0,
    marginBottom: 0,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(212, 175, 55, 0.38)",
  },
  bannerOrnamentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginVertical: 3,
  },
  bannerGoldLine: {
    width: 42,
    height: 1,
    backgroundColor: "rgba(212, 175, 55, 0.75)",
  },
  bannerDiamond: {
    width: 6,
    height: 6,
    backgroundColor: GOLD,
    transform: [{ rotate: "45deg" }],
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: GOLD,
    marginBottom: 2,
    textAlign: "center",
    paddingHorizontal: 12,
  },
  bannerSubtitle: {
    fontSize: 11,
    fontWeight: "500",
    color: "rgba(245, 235, 221, 0.88)",
    textAlign: "center",
    paddingHorizontal: 12,
  },

  contentContainer: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingBottom: 20,
  },

  imageContainer: {
    position: "relative",
    alignItems: "center",
    marginTop: 10,
    marginBottom: 10,
    minHeight: FLACON_SIZE + 28,
    justifyContent: "center",
  },
  flaconHaloOuter: {
    position: "absolute",
    width: FLACON_SIZE + 46,
    height: FLACON_SIZE + 46,
    borderRadius: (FLACON_SIZE + 46) / 2,
    backgroundColor: "rgba(255, 255, 255, 0.38)",
  },
  flaconHalo: {
    position: "absolute",
    width: FLACON_SIZE + 22,
    height: FLACON_SIZE + 22,
    borderRadius: (FLACON_SIZE + 22) / 2,
    backgroundColor: "rgba(245, 235, 221, 0.95)",
    borderWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.28)",
  },
  flaconArc: {
    position: "absolute",
    width: FLACON_SIZE + 68,
    height: FLACON_SIZE + 68,
    borderRadius: (FLACON_SIZE + 68) / 2,
    borderWidth: 1,
    borderColor: "rgba(212, 175, 55, 0.22)",
  },
  imageLoader: {
    position: "absolute",
    zIndex: 2,
  },
  imageStage: {
    width: FLACON_SIZE,
    height: FLACON_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  imageWrapper: {
    backgroundColor: WHITE,
    borderRadius: 18,
    padding: 12,
    shadowColor: NAVY,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.10,
    shadowRadius: 12,
    elevation: 4,
    width: FLACON_SIZE,
    height: FLACON_SIZE,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.50)",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  imagePlaceholder: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    bottom: 10,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: IVORY,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: GOLD_SOFT,
    borderStyle: "dashed",
  },
  imagePlaceholderText: {
    color: NAVY_DEEP,
    fontSize: 12,
    marginTop: 8,
    textAlign: "center",
    paddingHorizontal: 12,
  },
  statusBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: GOLD_SOFT,
    backgroundColor: NAVY,
    shadowColor: NAVY,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "700",
    color: GOLD,
  },

  productInfo: {
    alignItems: "center",
    marginBottom: 10,
  },
  collectionSurtitre: {
    fontSize: 11,
    fontWeight: "600",
    color: GOLD_SOFT,
    textAlign: "center",
    marginBottom: 4,
    paddingHorizontal: 8,
  },
  nom: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 6,
    lineHeight: 28,
    paddingHorizontal: 6,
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
    paddingHorizontal: 4,
    paddingVertical: 2,
    gap: 5,
  },
  origine: {
    fontSize: 12,
    fontWeight: "500",
  },

  descriptionContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 2,
    paddingHorizontal: 2,
    marginBottom: 8,
    width: "100%",
    backgroundColor: "transparent",
  },
  descriptionIcon: {
    marginTop: 3,
    marginRight: 8,
  },
  descriptionTextBlock: {
    flex: 1,
  },
  description: {
    fontSize: 14,
    flex: 1,
    lineHeight: 20,
    textAlign: "auto",
  },
  readMoreText: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "auto",
  },

  notesContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 2,
    gap: 8,
    maxWidth: "100%",
    borderTopWidth: 1,
    borderTopColor: "rgba(201, 168, 106, 0.28)",
  },
  notes: {
    fontSize: 13,
    fontStyle: "italic",
    flex: 1,
    lineHeight: 20,
  },

  purchasePanel: {
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.38)",
    backgroundColor: "rgba(255, 255, 255, 0.42)",
  },
  priceContainer: {
    alignItems: "center",
    marginBottom: 8,
    paddingBottom: 4,
    position: "relative",
  },
  ancienPrix: {
    fontSize: 13,
    color: "rgba(12, 36, 97, 0.55)",
    textDecorationLine: "line-through",
    marginTop: 2,
    marginBottom: 2,
  },
  priceGradient: {
    width: 40,
    height: 1,
    borderRadius: 1,
    opacity: 0.9,
    marginTop: 6,
    marginBottom: 6,
  },
  price: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 2,
  },
  priceLabel: {
    fontSize: 12,
    color: GOLD_SOFT,
  },

  totalPriceContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.28)",
    backgroundColor: "transparent",
  },
  totalPriceLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginRight: 6,
  },
  totalPrice: {
    fontSize: 18,
    fontWeight: "700",
  },

  contenancesContainer: {
    marginBottom: 10,
  },
  contenancesTitle: {
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 8,
    textAlign: "center",
  },
  contenancesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  contenanceButton: {
    borderWidth: 1,
    borderColor: GOLD_SOFT,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    minWidth: 84,
    alignItems: "center",
    backgroundColor: IVORY,
  },
  contenanceButtonSelected: {
    backgroundColor: NAVY,
    borderColor: NAVY,
  },
  contenanceText: {
    fontWeight: "700",
    fontSize: 13,
    marginBottom: 3,
  },
  contenanceTextSelected: {
    color: IVORY,
  },
  contenancePrice: {
    fontWeight: "600",
    fontSize: 11,
  },
  contenancePriceSelected: {
    color: GOLD,
  },

  quantityContainer: {
    marginBottom: 10,
    alignItems: "center",
  },
  quantityTitle: {
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 8,
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  quantityButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: NAVY,
    borderWidth: 1,
    borderColor: GOLD_SOFT,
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
    fontWeight: "700",
    marginBottom: 1,
  },
  quantityUnit: {
    fontSize: 10,
  },

  buyButton: {
    borderRadius: 24,
    overflow: "hidden",
    marginBottom: 0,
    marginTop: 2,
    alignSelf: "stretch",
    width: "100%",
    minHeight: 47,
    height: 47,
  },
  buyButtonGradient: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    minHeight: 47,
    height: 47,
  },
  buyButtonIcon: {
    marginRight: 8,
  },
  buyText: {
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  buyButtonBrandText: {
    fontSize: 15,
    fontWeight: "700",
    color: NAVY_DEEP,
  },

  unavailableText: {
    color: GOLD,
    marginBottom: 8,
    textAlign: "center",
    paddingHorizontal: 8,
  },

  detailsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 4,
    backgroundColor: IVORY,
    borderTopWidth: 1,
    borderTopColor: "rgba(201, 168, 106, 0.28)",
  },
  detailCol: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    minWidth: 0,
  },
  detailSeparator: {
    width: 1,
    height: 42,
    backgroundColor: "rgba(201, 168, 106, 0.55)",
    alignSelf: "center",
  },
  detailIcon: {
    marginBottom: 2,
  },
  detailDiamond: {
    width: 9,
    height: 9,
    marginTop: 3,
    marginBottom: 5,
    backgroundColor: GOLD_SOFT,
    transform: [{ rotate: "45deg" }],
  },
  detailLabel: {
    marginTop: 2,
    fontSize: 10,
    fontWeight: "500",
    color: GOLD_SOFT,
    textAlign: "center",
  },
  detailValue: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: "600",
    color: NAVY_DEEP,
    textAlign: "center",
  },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 25,
    backgroundColor: "transparent",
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
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 18,
    backgroundColor: WHITE,
  },
  retourButtonText: {
    fontWeight: "600",
    fontSize: 13,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(12, 15, 46, 0.62)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  modalCard: {
    width: "100%",
    maxHeight: "72%",
    backgroundColor: IVORY,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.4)",
    shadowColor: NAVY,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  modalTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 6,
    paddingRight: 8,
  },
  modalTitle: {
    color: GOLD,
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
    backgroundColor: "rgba(201, 168, 106, 0.16)",
  },
  modalScroll: {
    maxHeight: 280,
  },
  modalScrollContent: {
    padding: 16,
  },
  modalDescription: {
    fontSize: 14,
    color: NAVY_DEEP,
    lineHeight: 22,
    textAlign: "auto",
  },
  modalActionButton: {
    margin: 12,
    marginTop: 0,
    borderRadius: 16,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  modalActionButtonText: {
    color: GOLD,
    fontSize: 13,
    fontWeight: "700",
  },
});
