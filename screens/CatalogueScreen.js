import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  TextInput,
  Dimensions,
  ActivityIndicator
} from "react-native";
import { usePanier } from "../context/PanierContext";
import { useStock } from "../context/StockContext";

const { width } = Dimensions.get("window");
const SCALE = width / 390;

// 🔥 MODIF 1: Ajouter les contenances et prix par contenance
const contenancesParProduit = {
  "Chanel N°5": ["50ml", "100ml", "200ml"],
  "Coco Mademoiselle": ["50ml", "100ml"],
  "J'adore": ["50ml", "100ml", "150ml"],
  "Pour Elle": ["30ml", "50ml", "100ml"],
  "Wanted Forever Elixir": ["50ml", "100ml"],
  "The Most Wanted Intense": ["50ml", "100ml"],
  "Chrome Azure": ["100ml", "200ml"],
  "Chrome Parfum": ["50ml", "100ml"],
  "Wanted": ["60ml", "100ml"],
  "Chrome Legend Edition 2023": ["100ml"],
  "Azzaro Sport": ["50ml", "100ml"],
  "Azzaro Pour Homme Cologne Intense": ["100ml", "200ml"],
  "Azzaro Wanted Girl by Night": ["30ml", "50ml", "100ml"],
  "Sauvage": ["60ml", "100ml"],
  "Miss Dior": ["50ml", "100ml"],
  "Bright Crystal": ["50ml", "100ml"],
  "Eros": ["100ml"],
  "Dubai Oud": ["100ml"],
  "Lacoste Essential": ["100ml"],
  "Boss Bottled": ["100ml"],
  "Acqua di Gio": ["75ml", "125ml"],
  "Black Opium": ["50ml", "90ml"],
  "Balenciaga Paris": ["100ml"],
};

const prixParContenance = {
  "Chanel N°5": { "50ml": 89.90, "100ml": 129.90, "200ml": 199.90 },
  "Coco Mademoiselle": { "50ml": 85.50, "100ml": 125.00 },
  "J'adore": { "50ml": 78.00, "100ml": 112.00, "150ml": 150.00 },
  "Pour Elle": { "30ml": 45.00, "50ml": 65.00, "100ml": 95.00 },
  "Wanted Forever Elixir": { "50ml": 75.00, "100ml": 110.00 },
  "The Most Wanted Intense": { "50ml": 72.00, "100ml": 105.00 },
  "Chrome Azure": { "100ml": 65.00, "200ml": 115.00 },
  "Chrome Parfum": { "50ml": 70.00, "100ml": 120.00 },
  "Wanted": { "60ml": 80.00, "100ml": 115.00 },
  "Chrome Legend Edition 2023": { "100ml": 75.00 },
  "Azzaro Sport": { "50ml": 55.00, "100ml": 85.00 },
  "Azzaro Pour Homme Cologne Intense": { "100ml": 70.00, "200ml": 120.00 },
  "Azzaro Wanted Girl by Night": { "30ml": 45.00, "50ml": 65.00, "100ml": 95.00 },
  "Sauvage": { "60ml": 75.00, "100ml": 110.00 },
  "Miss Dior": { "50ml": 78.00, "100ml": 115.00 },
  "Bright Crystal": { "50ml": 65.00, "100ml": 95.00 },
  "Eros": { "100ml": 82.00 },
  "Dubai Oud": { "100ml": 65.00 },
  "Lacoste Essential": { "100ml": 55.00 },
  "Boss Bottled": { "100ml": 72.00 },
  "Acqua di Gio": { "75ml": 75.00, "125ml": 105.00 },
  "Black Opium": { "50ml": 80.00, "90ml": 120.00 },
  "Balenciaga Paris": { "100ml": 94.50 },
};

// 🔥 MODIF 2: Fonction pour obtenir le prix minimum (pour affichage catalogue)
const getPrixMinimum = (nomProduit) => {
  const prixContenances = prixParContenance[nomProduit];
  if (!prixContenances) return null;
  
  const prixArray = Object.values(prixContenances);
  return Math.min(...prixArray);
};

// 🔥 MODIF 3: Fonction pour obtenir la contenance minimum
const getContenanceMinimum = (nomProduit) => {
  const contenances = contenancesParProduit[nomProduit];
  return contenances ? contenances[0] : "50ml";
};

const GITHUB_USERNAME = "missodora9-sudo";
const GITHUB_REPO = "missodora-backend-server";
const GITHUB_BRANCH = "main";
const GITHUB_BASE_URL = `https://raw.githubusercontent.com/${GITHUB_USERNAME}/${GITHUB_REPO}/${GITHUB_BRANCH}/`;

// 🔥 MODIF 4: Ajouter la contenance dans les données produits
const produitsParMarque = {
  "Chanel": [
    { 
      id: 1, 
      nom: "Chanel N°5", 
      prix: 89.90, // Prix de base (50ml)
      description: "Parfum emblématique...", 
      image: GITHUB_BASE_URL + "chanel_no5.png",
      contenances: ["50ml", "100ml", "200ml"]
    },
    { 
      id: 2, 
      nom: "Coco Mademoiselle", 
      prix: 85.50, // Prix de base (50ml)
      description: "Fragrance fraîche...", 
      image: GITHUB_BASE_URL + "coco_mademoiselle.png",
      contenances: ["50ml", "100ml"]
    },
  ],
  "Dior": [
    { 
      id: 3, 
      nom: "J'adore", 
      prix: 78.00, // Prix de base (50ml)
      description: "Parfum luxueux...", 
      image: GITHUB_BASE_URL + "jadore.png",
      contenances: ["50ml", "100ml", "150ml"]
    },
    { 
      id: 4, 
      nom: "Sauvage", 
      prix: 75.00, // Prix de base (60ml)
      description: "Une fragrance sauvage...", 
      image: GITHUB_BASE_URL + "parfum_b.png",
      contenances: ["60ml", "100ml"]
    },
    { 
      id: 7, 
      nom: "Miss Dior", 
      prix: 78.00, // Prix de base (50ml)
      description: "En 1947, Miss Dior est née...", 
      image: GITHUB_BASE_URL + "miss_dior.jpg",
      contenances: ["50ml", "100ml"]
    },
  ],
  "Azzaro": [
    { 
      id: 13,
      nom: "Pour Elle",
      type: "Eau de parfum - Femme",
      prix: 45.00, // Prix de base (30ml)
      description: `Eau de parfum Femme...`,
      image: GITHUB_BASE_URL + "pour_elle.png",
      contenances: ["30ml", "50ml", "100ml"]
    },
    {
      id: 15,
      nom: "Wanted Forever Elixir",
      type: "Eau de parfum Homme",
      prix: 75.00, // Prix de base (50ml)
      description: `Wanted Forever Elixir – Eau de parfum Homme...`,
      image: GITHUB_BASE_URL + "azzaro-wanted-forever-elixir.png",
      contenances: ["50ml", "100ml"]
    },
    {
      id: 16,
      nom: "Chrome Azure",
      type: "Eau de toilette Homme",
      prix: 65.00, // Prix de base (100ml)
      description: `Chrome Azure – Eau de toilette...`,
      image: GITHUB_BASE_URL + "Chrome%20Azure.png",
      contenances: ["100ml", "200ml"]
    },
    {
      id: 17,
      nom: "The Most Wanted Intense",
      type: "Eau de toilette Homme",
      prix: 72.00, // Prix de base (50ml)
      description: `The Most Wanted Intense Eau de toilette Homme...`,
      image: GITHUB_BASE_URL + "The_Most_Wanted_Intense.png",
      contenances: ["50ml", "100ml"]
    },
    {
      id: 18,
      nom: "Chrome Legend Edition 2023",
      type: "Eau de toilette Homme",
      prix: 75.00, // Prix de base (100ml)
      description: `Chrome Legend est un parfum de conquête...`,
      image: GITHUB_BASE_URL + "Chrome-Legend.png",
      contenances: ["100ml"]
    },
    {
      id: 19,
      nom: "Chrome Parfum",
      type: "Eau de toilette Homme",
      prix: 70.00, // Prix de base (50ml)
      description: `Il est temps de sauter ensemble...`,
      image: GITHUB_BASE_URL + "Chrome_Parfum.png",
      contenances: ["50ml", "100ml"]
    },
    {
      id: 20,
      nom: "Wanted",
      type: "Eau de Parfum Homme",
      prix: 80.00, // Prix de base (60ml)
      description: `La saga AZZARO WANTED continue...`,
      image: GITHUB_BASE_URL + "Wanted.png",
      contenances: ["60ml", "100ml"]
    },
    {
      id: 21,
      nom: "Azzaro Sport",
      type: "Eau de Toilette Homme",
      prix: 55.00, // Prix de base (50ml)
      description: `Azzaro Sport est un véritable concentré...`,
      image: GITHUB_BASE_URL + "Azzaro_Sport.png",
      contenances: ["50ml", "100ml"]
    },
    {
      id: 22,
      nom: "Azzaro Pour Homme Cologne Intense",
      type: "Eau de Toilette Homme",
      prix: 70.00, // Prix de base (100ml)
      description: `La séduction naturelle à l'état pur...`,
      image: GITHUB_BASE_URL + "azzaro-cologne-intense_.png",
      contenances: ["100ml", "200ml"]
    },
    {
      id: 23,
      nom: "Azzaro Wanted Girl by Night",
      type: "Eau de Toilette Femme",
      prix: 45.00, // Prix de base (30ml)
      description: `La saga de notre héroïne Wanted Girl...`,
      image: GITHUB_BASE_URL + "Azzaro_Wanted_girl_by_Night.png",
      contenances: ["30ml", "50ml", "100ml"]
    },
  ],
  // ... (ajoutez contenances aux autres marques)
};

export default function CatalogueScreen({ route, navigation }) {
  const { marque } = route.params || {};
  const { ajouterAuPanier } = usePanier();
  const { stock, diminuerStock, estEnRupture } = useStock();

  const [searchText, setSearchText] = useState("");
  const [loadingImages, setLoadingImages] = useState({});

  const produits = produitsParMarque[marque] || [];
  const produitsFiltres = produits.filter((p) =>
    p.nom.toLowerCase().includes(searchText.toLowerCase())
  );

  const handleImageLoadStart = (produitId) => {
    setLoadingImages(prev => ({ ...prev, [produitId]: true }));
  };

  const handleImageLoadEnd = (produitId) => {
    setLoadingImages(prev => ({ ...prev, [produitId]: false }));
  };

  const handleImageError = (produitId, error) => {
    console.log(`❌ Erreur chargement image ${produitId}:`, error);
    setLoadingImages(prev => ({ ...prev, [produitId]: false }));
  };

  // 🔥 MODIF 5: Fonction pour ajouter au panier depuis le catalogue
  const handleAjouterPanier = (produit) => {
    if (estEnRupture(produit.id)) return;

    // Créer le produit avec la contenance par défaut
    const contenanceDefaut = getContenanceMinimum(produit.nom);
    const prixActuel = prixParContenance[produit.nom]?.[contenanceDefaut] || produit.prix;
    
    const produitAvecContenance = {
      ...produit,
      contenance: contenanceDefaut,
      prix: prixActuel,
      nomComplet: `${produit.nom} - ${contenanceDefaut}`
    };

    ajouterAuPanier(produitAvecContenance);
    diminuerStock(produit.id, contenanceDefaut); // ← CORRECTION ICI : ajouter la contenance
    alert(`✅ ${produit.nom} (${contenanceDefaut}) ajouté au panier !`);
  };

  // 🔥 MODIF 6: Fonction pour naviguer vers la page produit
  const handleVoirProduit = (produit) => {
    navigation.navigate("Produit", { 
      produit: {
        ...produit,
        // On passe les données de contenance au ProduitScreen
        contenances: contenancesParProduit[produit.nom] || ["50ml"],
        prixParContenance: prixParContenance[produit.nom] || { "50ml": produit.prix }
      }
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.titre}>Catalogue {marque}</Text>

      <TextInput
        style={styles.inputRecherche}
        placeholder="🔍 Rechercher un produit..."
        value={searchText}
        onChangeText={setSearchText}
      />

      <FlatList
        data={produitsFiltres}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => {
          const rupture = estEnRupture(item.id);
          const stockData = stock[item.id] || {}; // ← CHANGEMENT ICI
          const isLoading = loadingImages[item.id];
          
          // 🔥 MODIF 7: Obtenir les contenances disponibles
          const contenances = contenancesParProduit[item.nom];
          const prixMinimum = getPrixMinimum(item.nom);
          const contenanceDefaut = getContenanceMinimum(item.nom);

          // 🔥 CORRECTION CRITIQUE : Calculer le stock total
          const calculerStockTotal = (stockObject) => {
            if (!stockObject || typeof stockObject !== 'object') {
              return stockObject || 0;
            }
            return Object.values(stockObject).reduce((total, qty) => total + qty, 0);
          };

          const stockTotal = calculerStockTotal(stockData);

          return (
            <View style={styles.produitWrapper}>
              <TouchableOpacity
                style={styles.produitCarte}
                onPress={() => handleVoirProduit(item)}
              >
                <View style={styles.imageContainer}>
                  {isLoading && (
                    <View style={styles.loadingOverlay}>
                      <ActivityIndicator size="small" color="#2196F3" />
                    </View>
                  )}
                  <Image 
                    source={{ uri: item.image }} 
                    style={styles.image}
                    onLoadStart={() => handleImageLoadStart(item.id)}
                    onLoadEnd={() => handleImageLoadEnd(item.id)}
                    onError={(e) => handleImageError(item.id, e.nativeEvent.error)}
                  />
                </View>
                
                <View style={styles.info}>
                  <Text style={styles.nom}>{item.nom}</Text>
                  {item.type && <Text style={styles.type}>{item.type}</Text>}
                  
                  {/* 🔥 MODIF 8: Afficher les options de contenance */}
                  {contenances && (
                    <View style={styles.contenanceContainer}>
                      <Text style={styles.contenanceLabel}>
                        Disponible en: 
                      </Text>
                      <View style={styles.contenanceList}>
                        {contenances.map((contenance, index) => (
                          <Text key={contenance} style={styles.contenanceItem}>
                            {contenance}{index < contenances.length - 1 ? ', ' : ''}
                          </Text>
                        ))}
                      </View>
                    </View>
                  )}
                  
                  {/* 🔥 MODIF 9: Afficher le prix à partir de */}
                  <Text style={styles.prix}>
                    {prixMinimum ? `À partir de ${prixMinimum.toFixed(2)} €` : `${item.prix.toFixed(2)} €`}
                  </Text>
                  
                  {rupture ? (
                    <Text style={styles.ruptureTexte}>❌ Rupture de stock</Text>
                  ) : (
                    // 🔥 CORRECTION CRITIQUE ICI : Utiliser stockTotal au lieu de quantiteRestante
                    <Text style={styles.stockTexte}>Stock total : {stockTotal}</Text>
                  )}
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.boutonAjouter, rupture && { backgroundColor: "#999" }]}
                disabled={rupture}
                onPress={(e) => {
                  e.stopPropagation();
                  handleAjouterPanier(item);
                }}
              >
                <Text style={styles.boutonTexte}>{rupture ? "X" : "+"}</Text>
              </TouchableOpacity>
            </View>
          );
        }}
      />

      <TouchableOpacity style={styles.boutonRetour} onPress={() => navigation.goBack()}>
        <Text style={styles.boutonRetourTexte}>← Retour aux marques</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", padding: 15 * SCALE },
  titre: { fontSize: 24 * SCALE, fontWeight: "bold", textAlign: "center", marginVertical: 20 * SCALE, color: "#333" },
  inputRecherche: { 
    height: 45 * SCALE, 
    borderWidth: 1, 
    borderColor: "#ccc", 
    borderRadius: 10 * SCALE, 
    paddingHorizontal: 15, 
    marginBottom: 15 * SCALE, 
    backgroundColor: "#fff", 
    fontSize: 16 * SCALE 
  },
  produitWrapper: { 
    flexDirection: "row", 
    alignItems: "center", 
    marginBottom: 10 * SCALE 
  },
  produitCarte: { 
    flex: 1, 
    flexDirection: "row", 
    backgroundColor: "#f9f9f9", 
    padding: 15 * SCALE, 
    borderRadius: 10 * SCALE, 
    alignItems: "center", 
    elevation: 2 
  },
  imageContainer: { 
    position: 'relative' 
  },
  image: { 
    width: 60 * SCALE, 
    height: 60 * SCALE, 
    borderRadius: 8 * SCALE 
  },
  loadingOverlay: { 
    position: 'absolute', 
    top: 0, 
    left: 0, 
    right: 0, 
    bottom: 0, 
    backgroundColor: 'rgba(255,255,255,0.7)', 
    justifyContent: 'center', 
    alignItems: 'center',
    borderRadius: 8 * SCALE
  },
  info: { 
    flex: 1, 
    marginLeft: 15 * SCALE 
  },
  nom: { 
    fontSize: 16 * SCALE, 
    fontWeight: "600", 
    color: "#333",
    marginBottom: 2
  },
  type: { 
    fontSize: 12 * SCALE, 
    color: "#666", 
    marginBottom: 4
  },
  // 🔥 MODIF 10: Styles pour l'affichage des contenances
  contenanceContainer: {
    marginBottom: 4,
  },
  contenanceLabel: {
    fontSize: 11 * SCALE,
    color: "#888",
    marginBottom: 2,
  },
  contenanceList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  contenanceItem: {
    fontSize: 11 * SCALE,
    color: "#2196F3",
    fontWeight: '500',
  },
  prix: { 
    fontSize: 16 * SCALE, 
    fontWeight: "bold", 
    color: "#2196F3", 
    marginTop: 2
  },
  stockTexte: { 
    fontSize: 13 * SCALE, 
    color: "#28a745", 
    marginTop: 4 
  },
  ruptureTexte: { 
    fontSize: 13 * SCALE, 
    color: "red", 
    marginTop: 4, 
    fontWeight: "bold" 
  },
  boutonAjouter: { 
    backgroundColor: "#28a745", 
    width: 40 * SCALE, 
    height: 40 * SCALE, 
    borderRadius: 20 * SCALE, 
    justifyContent: "center", 
    alignItems: "center", 
    marginLeft: 10 
  },
  boutonTexte: { 
    color: "#fff", 
    fontSize: 18 * SCALE, 
    fontWeight: "bold" 
  },
  boutonRetour: { 
    padding: 15 * SCALE, 
    alignItems: "center", 
    marginTop: 10 * SCALE 
  },
  boutonRetourTexte: { 
    color: "#666", 
    fontSize: 16 * SCALE, 
    fontWeight: "600" 
  },
});