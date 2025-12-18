import React, { useState, useEffect } from "react";
import { View, Text, Image, StyleSheet, TouchableOpacity, Alert, ScrollView, Dimensions } from "react-native";
import { usePanier } from "../context/PanierContext";
import { useStock } from "../context/StockContext";

const { width } = Dimensions.get("window");
const SCALE = width / 390;

// ==================== FONCTIONS UTILITAIRES ====================

// 🔥 FONCTION POUR OBTENIR L'URL GITHUB - VERSION COMPLÉTÉE
const getImageUrl = (nomProduit) => {
  const GITHUB_BASE_URL = "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/";
  
  const fichiersImages = {
    // 🔥 PRODUITS DIVERS (AJOUTÉS)
    "Bleu de Chanel": "bleu_chanel.png",
    "Lacoste Essential": "lacoste.png",
    "Versace Eros": "Eros.jpg",
    "Dior J'adore": "jadore.png",
    "Azzaro Wanted": "Wanted.png",
    
    // Chanel
    "Chanel N°5": "chanel_no5.png",
    "Coco Mademoiselle": "coco_mademoiselle.png",
    
    // Dior
    "Sauvage": "parfum_b.png",
    "Miss Dior": "miss_dior.jpg",
    
    // Versace
    "Bright Crystal": "parfum_h.png",
    
    // Parfum Dubai
    "Dubai Oud": "dubai.png",
    
    // Hugo Boss
    "Boss Bottled": "parfum_f.png",
    
    // Giorgio Armani
    "Acqua di Gio": "armani.png",
    
    // Yves Saint Laurent
    "Black Opium": "ysl.png",
    
    // AZZARO
    "Pour Elle": "pour_elle.png",
    "Wanted Forever Elixir": "azzaro-wanted-forever-elixir.png",
    "Chrome Azure": "Chrome%20Azure.png",
    "The Most Wanted Intense": "The_Most_Wanted_Intense.png",
    "Chrome Legend Edition 2023": "Chrome-Legend.png",
    "Chrome Parfum": "Chrome_Parfum.png",
    "Azzaro Sport": "Azzaro_Sport.png",
    "Azzaro Pour Homme Cologne Intense": "azzaro-cologne-intense_.png",
    "Azzaro Wanted Girl by Night": "Azzaro_Wanted_girl_by_Night.png",
    
    // Balenciaga
    "Balenciaga Paris": "ysl.png",
  };
  
  const nomFichier = fichiersImages[nomProduit];
  
  // 🔥 DEBUG: Affiche dans la console quel produit cherche quelle image
  console.log(`🖼️ Image pour "${nomProduit}":`, nomFichier || "❌ NON TROUVÉ");
  
  return nomFichier ? GITHUB_BASE_URL + nomFichier : null;
};

// 🔥 FONCTION POUR OBTENIR LA DESCRIPTION COMPLÈTE - VERSION COMPLÉTÉE
const getDescriptionComplete = (nomProduit) => {
  const descriptionsCompletes = {
    // 🔥 PRODUITS DIVERS (AJOUTÉS)
    "Bleu de Chanel": `Un parfum masculin audacieux et raffiné aux notes boisées et aromatiques. Une fragrance moderne qui incarne la masculinité contemporaine.`,
    "Lacoste Essential": `Fraîcheur et élégance sportive dans un flacon emblématique. Idéal pour un usage quotidien, ce parfum allie légèreté et caractère.`,
    "Versace Eros": `Un parfum vibrant et séduisant aux notes de menthe, vert pomme et vanille. Une ode à la passion et à la sensualité, inspirée par le dieu grec de l'amour.`,
    "Dior J'adore": `Parfum lumineux et radiant, J'adore célèbre la féminité absolue. Une cascade florale ensoleillée qui magnifie chaque femme.`,
    "Azzaro Wanted": `Le parfum de l'adrénaline, pour les hommes audacieux qui osent prendre des risques. Une fragrance intense et captivante aux notes épicées.`,
    
    "Chanel N°5": `Parfum emblématique et intemporel, Chanel N°5 incarne l'élégance et la sophistication. Créé en 1921, ce chef-d'œuvre olfactif allie la fraîcheur des hespérides aux richesses florales aux notes boisées chaleureuses.`,
    "Azzaro Pour Homme Cologne Intense": `La séduction naturelle à l'état pur. Une Eau de Toilette intemporelle et puissante, qui offre à l'homme une allure élégante et charismatique.`,
    "Coco Mademoiselle": `Une fragrance audacieuse et moderne, Coco Mademoiselle réinvente le chypré avec une touche contemporaine. Élégante et sensuelle, elle séduit par son caractère affirmé.`,
    "Azzaro Wanted Girl by Night": `La saga de notre héroïne Wanted Girl continue avec une Eau de Parfum pour femme toujours plus gourmande et addictive.`,
    "Pour Elle": `Eau de parfum Femme - Un hymne à l'élégance et à la générosité féminine intemporelle.`,
    "Wanted Forever Elixir": `Wanted Forever Elixir – Eau de parfum Homme - L'essence ultime de la séduction masculine.`,
    "The Most Wanted Intense": `The Most Wanted Intense Eau de toilette Homme - Un parfum masculin fougère audacieux.`,
    "Chrome Azure": `Chrome Azure – Eau de toilette - Découvrez Chrome Azure Eau de Toilette d'Azzaro.`,
    "Chrome Parfum": `Il est temps de sauter ensemble encore plus intensément dans le temps présent.`,
    "Chrome Legend Edition 2023": `Chrome Legend est un parfum de conquête et d'aventure.`,
    "Azzaro Sport": `Azzaro Sport est un véritable concentré de fraîcheur à utiliser au quotidien.`,
  };
  
  return descriptionsCompletes[nomProduit] || "Description détaillée bientôt disponible...";
};

// ==================== DONNÉES DE CONTENANCE - VERSION COMPLÉTÉE ====================

const contenancesParProduit = {
  // 🔥 PRODUITS DIVERS (AJOUTÉS)
  "Bleu de Chanel": ["50ml", "100ml"],
  "Lacoste Essential": ["100ml"],
  "Versace Eros": ["50ml", "100ml"],
  "Dior J'adore": ["50ml", "100ml", "150ml"],
  "Azzaro Wanted": ["60ml", "100ml"],
  
  "Chanel N°5": ["50ml", "100ml", "200ml"],
  "Coco Mademoiselle": ["50ml", "100ml"],
  "Pour Elle": ["30ml", "50ml", "100ml"],
  "Wanted Forever Elixir": ["50ml", "100ml"],
  "The Most Wanted Intense": ["50ml", "100ml"],
  "Chrome Azure": ["100ml", "200ml"],
  "Chrome Parfum": ["50ml", "100ml"],
  "Chrome Legend Edition 2023": ["100ml"],
  "Azzaro Sport": ["50ml", "100ml"],
  "Azzaro Pour Homme Cologne Intense": ["100ml", "200ml"],
  "Azzaro Wanted Girl by Night": ["30ml", "50ml", "100ml"],
  "Sauvage": ["60ml", "100ml"],
  "Miss Dior": ["50ml", "100ml"],
  "Bright Crystal": ["50ml", "100ml"],
  "Eros": ["100ml"],
  "Dubai Oud": ["100ml"],
  "Boss Bottled": ["100ml"],
  "Acqua di Gio": ["75ml", "125ml"],
  "Black Opium": ["50ml", "90ml"],
  "Balenciaga Paris": ["100ml"],
};

const prixParContenance = {
  // 🔥 PRODUITS DIVERS (AJOUTÉS)
  "Bleu de Chanel": { "50ml": 95.99, "100ml": 145.99 },
  "Lacoste Essential": { "100ml": 49.99 },
  "Versace Eros": { "50ml": 69.99, "100ml": 109.99 },
  "Dior J'adore": { "50ml": 99.99, "100ml": 149.99, "150ml": 199.99 },
  "Azzaro Wanted": { "60ml": 59.99, "100ml": 89.99 },
  
  "Chanel N°5": { "50ml": 89.90, "100ml": 129.90, "200ml": 199.90 },
  "Coco Mademoiselle": { "50ml": 85.50, "100ml": 125.00 },
  "Pour Elle": { "30ml": 45.00, "50ml": 65.00, "100ml": 95.00 },
  "Wanted Forever Elixir": { "50ml": 75.00, "100ml": 110.00 },
  "The Most Wanted Intense": { "50ml": 72.00, "100ml": 105.00 },
  "Chrome Azure": { "100ml": 65.00, "200ml": 115.00 },
  "Chrome Parfum": { "50ml": 70.00, "100ml": 120.00 },
  "Chrome Legend Edition 2023": { "100ml": 75.00 },
  "Azzaro Sport": { "50ml": 55.00, "100ml": 85.00 },
  "Azzaro Pour Homme Cologne Intense": { "100ml": 70.00, "200ml": 120.00 },
  "Azzaro Wanted Girl by Night": { "30ml": 45.00, "50ml": 65.00, "100ml": 95.00 },
  "Sauvage": { "60ml": 75.00, "100ml": 110.00 },
  "Miss Dior": { "50ml": 78.00, "100ml": 115.00 },
  "Bright Crystal": { "50ml": 65.00, "100ml": 95.00 },
  "Eros": { "100ml": 82.00 },
  "Dubai Oud": { "100ml": 65.00 },
  "Boss Bottled": { "100ml": 72.00 },
  "Acqua di Gio": { "75ml": 75.00, "125ml": 105.00 },
  "Black Opium": { "50ml": 80.00, "90ml": 120.00 },
  "Balenciaga Paris": { "100ml": 94.50 },
};

// ==================== COMPOSANT PRINCIPAL ====================

export default function ProduitScreen({ route, navigation }) {
  const { ajouterAuPanier } = usePanier();
  const { stock, diminuerStock, estEnRupture, getStock } = useStock();

  const produit = route?.params?.produit ?? {
    id: 0,
    nom: "Produit inconnu",
    description: "Pas de description disponible",
    prix: 0,
  };

  // 🔥 DEBUG: Voir quel produit arrive depuis la navigation
  console.log(`📱 ProduitScreen chargé pour: "${produit.nom}"`);
  console.log(`📷 Image URL reçue:`, produit.image);

  // 🔥 État pour la contenance sélectionnée
  const [contenanceSelectionnee, setContenanceSelectionnee] = useState(
    contenancesParProduit[produit.nom]?.[0] || "50ml"
  );

  // 🔥 État pour le stock de la contenance sélectionnée
  const [stockContenance, setStockContenance] = useState(0);
  const [stockTotal, setStockTotal] = useState(0);

  // 🔥 Mettre à jour le stock quand la contenance change
  useEffect(() => {
    const stockData = stock[produit.id] || {};
    
    // Calculer le stock pour la contenance sélectionnée
    const stockPourContenance = stockData[contenanceSelectionnee] || 0;
    setStockContenance(stockPourContenance);
    
    // Calculer le stock total (toutes contenances)
    if (typeof stockData === 'object' && stockData !== null) {
      const total = Object.values(stockData).reduce((sum, qty) => sum + qty, 0);
      setStockTotal(total);
    } else {
      setStockTotal(stockData || 0);
    }
  }, [contenanceSelectionnee, stock, produit.id]);

  // 🔥 Calcul du prix selon la contenance
  const getPrixActuel = () => {
    const prixContenance = prixParContenance[produit.nom]?.[contenanceSelectionnee];
    return prixContenance || produit.prix || 0;
  };

  // 🔥 Créer un produit avec la contenance
  const getProduitAvecContenance = () => {
    return {
      ...produit,
      contenance: contenanceSelectionnee,
      prix: getPrixActuel(),
      nomComplet: `${produit.nom} - ${contenanceSelectionnee}`
    };
  };

  // 🔥 AMÉLIORATION: Utiliser l'image passée en paramètre OU chercher via getImageUrl
  const imageUrl = produit.image || getImageUrl(produit.nom);
  const descriptionComplete = getDescriptionComplete(produit.nom);
  const contenancesDisponibles = contenancesParProduit[produit.nom] || ["50ml"];

  const handleAddToCart = () => {
    const produitAvecContenance = getProduitAvecContenance();
    
    // 🔥 Vérifier le stock spécifique à la contenance
    if (stockContenance <= 0) {
      Alert.alert("❌ Stock épuisé", 
        `La contenance ${contenanceSelectionnee} n'est plus disponible.`);
      return;
    }
    
    ajouterAuPanier(produitAvecContenance);
    
    // 🔥 Utiliser diminuerStock avec la contenance
    diminuerStock(produit.id, contenanceSelectionnee);
    
    Alert.alert(
      "✅ Produit ajouté",
      `${produitAvecContenance.nomComplet} a été ajouté à votre panier.`,
      [
        { text: "Continuer mes achats", style: "cancel" },
        { text: "Voir le panier 🛒", onPress: () => navigation.navigate("Panier") },
      ]
    );
  };

  // 🔥 Vérifier si la contenance est en rupture
  const ruptureContenance = stockContenance <= 0;
  // Vérifier si toutes les contenances sont en rupture
  const ruptureTotale = stockTotal <= 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.imageWrapper}>
        <Image 
          source={imageUrl ? { uri: imageUrl } : { uri: "https://via.placeholder.com/300x300/FFFFFF/CCCCCC?text=Image+Manquante" }} 
          style={styles.image}
          resizeMode="contain"
          onError={(e) => console.log("❌ Erreur chargement image détail:", produit.nom, e.nativeEvent.error)}
        />
      </View>

      <View style={styles.infoContainer}>
        <Text style={styles.nom}>{produit.nom}</Text>
        {produit.type && <Text style={styles.type}>{produit.type}</Text>}
        
        {/* 🔥 Sélecteur de contenance */}
        <View style={styles.contenanceContainer}>
          <Text style={styles.contenanceLabel}>Contenance :</Text>
          <View style={styles.contenanceButtons}>
            {contenancesDisponibles.map((contenance) => {
              const stockContenance = stock[produit.id]?.[contenance] || 0;
              const enStock = stockContenance > 0;
              
              return (
                <TouchableOpacity
                  key={contenance}
                  style={[
                    styles.contenanceButton,
                    contenanceSelectionnee === contenance && styles.contenanceButtonSelected,
                    !enStock && styles.contenanceButtonEpuise
                  ]}
                  onPress={() => enStock && setContenanceSelectionnee(contenance)}
                  disabled={!enStock}
                >
                  <Text style={[
                    styles.contenanceButtonText,
                    contenanceSelectionnee === contenance && styles.contenanceButtonTextSelected,
                    !enStock && styles.contenanceButtonTextEpuise
                  ]}>
                    {contenance}
                    {!enStock && " (épuisé)"}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
        
        <Text style={styles.desc}>{descriptionComplete}</Text>
        
        {/* 🔥 Afficher le prix selon la contenance */}
        <Text style={styles.prix}>{getPrixActuel().toFixed(2)} €</Text>
        
        {/* 🔥 Afficher le stock pour la contenance sélectionnée */}
        {ruptureTotale ? (
          <Text style={styles.ruptureTexte}>❌ Rupture de stock total</Text>
        ) : ruptureContenance ? (
          <Text style={styles.ruptureTexte}>
            ❌ {contenanceSelectionnee} épuisé - {stockTotal} unités en stock pour d'autres contenances
          </Text>
        ) : (
          <Text style={styles.stockTexte}>
            📦 Stock {contenanceSelectionnee} : {stockContenance} unité(s) - 
            Stock total : {stockTotal} unités
          </Text>
        )}

        <View style={styles.buttonsContainer}>
          <TouchableOpacity 
            style={[styles.boutonPrincipal, ruptureContenance && { backgroundColor: "#999" }]} 
            disabled={ruptureContenance} 
            onPress={handleAddToCart}
          >
            <Text style={styles.boutonTexte}>
              {ruptureContenance ? "ÉPUISÉ" : `🛒 Ajouter ${contenanceSelectionnee}`}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.boutonSecondaire} onPress={() => navigation.navigate("Panier")}>
            <Text style={styles.boutonTexteSecondaire}>Voir mon panier</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.boutonRetour} onPress={() => navigation.goBack()}>
            <Text style={styles.boutonTexteRetour}>← Retour au catalogue</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  contentContainer: { alignItems: "center", padding: 20 * SCALE },
  imageWrapper: { 
    width: 260 * SCALE, 
    height: 260 * SCALE, 
    borderRadius: 20 * SCALE, 
    overflow: "hidden", 
    marginBottom: 25 * SCALE, 
    elevation: 5, 
    shadowColor: "#000", 
    shadowOffset: { width: 0, height: 4 }, 
    shadowOpacity: 0.15, 
    shadowRadius: 6 * SCALE, 
    backgroundColor: "#fff" 
  },
  image: { width: "100%", height: "100%", resizeMode: "contain" },
  infoContainer: { width: "100%", alignItems: "center" },
  nom: { fontSize: 28 * SCALE, fontWeight: "bold", textAlign: "center", marginBottom: 10 * SCALE, color: "#333" },
  type: { fontSize: 16 * SCALE, color: "#666", marginBottom: 10 * SCALE, fontStyle: "italic" },
  
  // 🔥 Styles pour le sélecteur de contenance
  contenanceContainer: {
    width: "100%",
    marginBottom: 20 * SCALE,
    backgroundColor: "#fff",
    padding: 15 * SCALE,
    borderRadius: 12 * SCALE,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4 * SCALE,
  },
  contenanceLabel: {
    fontSize: 16 * SCALE,
    fontWeight: "600",
    marginBottom: 12 * SCALE,
    color: "#333",
  },
  contenanceButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10 * SCALE,
  },
  contenanceButton: {
    paddingHorizontal: 20 * SCALE,
    paddingVertical: 10 * SCALE,
    borderRadius: 8 * SCALE,
    borderWidth: 1 * SCALE,
    borderColor: "#ddd",
    backgroundColor: "#f9f9f9",
    minWidth: 70 * SCALE,
    alignItems: "center",
  },
  contenanceButtonSelected: {
    backgroundColor: "#28a745",
    borderColor: "#28a745",
  },
  contenanceButtonEpuise: {
    backgroundColor: "#f8d7da",
    borderColor: "#f5c6cb",
    opacity: 0.6,
  },
  contenanceButtonText: {
    fontSize: 14 * SCALE,
    color: "#666",
  },
  contenanceButtonTextSelected: {
    color: "#fff",
    fontWeight: "bold",
  },
  contenanceButtonTextEpuise: {
    color: "#721c24",
    textDecorationLine: "line-through",
  },
  
  desc: { 
    fontSize: 15 * SCALE, 
    textAlign: "left", 
    marginBottom: 20 * SCALE, 
    lineHeight: 22 * SCALE, 
    color: "#444",
    backgroundColor: "#fff",
    padding: 15 * SCALE,
    borderRadius: 12 * SCALE,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4 * SCALE,
  },
  prix: { 
    fontSize: 28 * SCALE, 
    fontWeight: "bold", 
    color: "#27ae60", 
    marginBottom: 10 * SCALE,
    marginTop: 5 * SCALE,
  },
  stockTexte: { 
    fontSize: 16 * SCALE, 
    color: "#28a745", 
    marginBottom: 20, 
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 22 * SCALE,
  },
  ruptureTexte: { 
    fontSize: 16 * SCALE, 
    color: "red", 
    fontWeight: "bold", 
    marginBottom: 20,
    textAlign: "center",
    lineHeight: 22 * SCALE,
  },
  buttonsContainer: { width: "100%", gap: 12 * SCALE },
  boutonPrincipal: { 
    backgroundColor: "#28a745", 
    padding: 18 * SCALE, 
    borderRadius: 12 * SCALE, 
    alignItems: "center", 
    elevation: 3 
  },
  boutonSecondaire: { 
    backgroundColor: "#007bff", 
    padding: 16 * SCALE, 
    borderRadius: 12 * SCALE, 
    alignItems: "center", 
    borderWidth: 2 * SCALE, 
    borderColor: "#007bff" 
  },
  boutonRetour: { 
    padding: 14 * SCALE, 
    borderRadius: 12 * SCALE, 
    alignItems: "center", 
    marginTop: 10 * SCALE 
  },
  boutonTexte: { 
    color: "#fff", 
    fontSize: 18 * SCALE, 
    fontWeight: "bold" 
  },
  boutonTexteSecondaire: { 
    color: "#fff", 
    fontSize: 16 * SCALE, 
    fontWeight: "600" 
  },
  boutonTexteRetour: { 
    color: "#666", 
    fontSize: 16 * SCALE 
  },
});