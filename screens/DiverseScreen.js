import React, { useState, useRef, useEffect } from "react";
import { 
  View, Text, FlatList, Image, TouchableOpacity, StyleSheet, TextInput, Animated, ActivityIndicator, Dimensions 
} from "react-native";

// ⚡️ CONFIGURATION GITHUB POUR LES IMAGES
const GITHUB_USERNAME = "missodora9-sudo";
const GITHUB_REPO = "missodora-backend-server";
const GITHUB_BRANCH = "main";
const GITHUB_BASE_URL = `https://raw.githubusercontent.com/${GITHUB_USERNAME}/${GITHUB_REPO}/${GITHUB_BRANCH}/`;

const { width } = Dimensions.get("window");
const SCALE = width / 390; // Échelle pour l'adaptation aux écrans

// 📦 DONNÉES DES PRODUITS DIVERS
const produitsInitiaux = [
  { 
    id: "1", 
    nom: "Chanel N°5", 
    description: "Parfum emblématique et intemporel, Chanel N°5 incarne l'élégance et la sophistication. Créé en 1921, ce chef-d'œuvre olfactif allie la fraîcheur des hespérides aux richesses florales et aux notes boisées chaleureuses.", 
    prix: 89.99, 
    image: GITHUB_BASE_URL + "chanel_no5.png",
    type: "Eau de parfum - Femme",
    contenances: ["50ml", "100ml", "200ml"]
  },
  { 
    id: "2", 
    nom: "Bleu de Chanel", 
    description: "Un parfum masculin audacieux et raffiné aux notes boisées et aromatiques. Une fragrance moderne qui incarne la masculinité contemporaine.", 
    prix: 95.99, 
    image: GITHUB_BASE_URL + "bleu_chanel.png",
    type: "Eau de toilette - Homme",
    contenances: ["50ml", "100ml"]
  },
  { 
    id: "3", 
    nom: "Lacoste Essential", 
    description: "Fraîcheur et élégance sportive dans un flacon emblématique. Idéal pour un usage quotidien, ce parfum allie légèreté et caractère.", 
    prix: 49.99, 
    image: GITHUB_BASE_URL + "lacoste.png",
    type: "Eau de toilette - Homme",
    contenances: ["100ml"]
  },
  { 
    id: "4", 
    nom: "Versace Eros", 
    description: "Un parfum vibrant et séduisant aux notes de menthe, vert pomme et vanille. Une ode à la passion et à la sensualité, inspirée par le dieu grec de l'amour.", 
    prix: 69.99, 
    image: GITHUB_BASE_URL + "Eros.jpg",
    type: "Eau de toilette - Homme",
    contenances: ["50ml", "100ml"]
  },
  { 
    id: "5", 
    nom: "Dior J'adore", 
    description: "Parfum lumineux et radiant, J'adore célèbre la féminité absolue. Une cascade florale ensoleillée qui magnifie chaque femme.", 
    prix: 99.99, 
    image: GITHUB_BASE_URL + "jadore.png",
    type: "Eau de parfum - Femme",
    contenances: ["50ml", "100ml", "150ml"]
  },
  { 
    id: "6", 
    nom: "Azzaro Wanted", 
    description: "Le parfum de l'adrénaline, pour les hommes audacieux qui osent prendre des risques. Une fragrance intense et captivante aux notes épicées.", 
    prix: 59.99, 
    image: GITHUB_BASE_URL + "Wanted.png",
    type: "Eau de parfum - Homme",
    contenances: ["60ml", "100ml"]
  },
];

export default function DiversScreen({ navigation }) {
  const [produits, setProduits] = useState([]);
  const [recherche, setRecherche] = useState("");
  const [imageLoading, setImageLoading] = useState({});
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const [loading, setLoading] = useState(true);

  // Simuler un appel API
  useEffect(() => {
    setTimeout(() => {
      setProduits(produitsInitiaux);
      setLoading(false);
    }, 800);
  }, []);

  // 🔥 ANIMATION DE LA RECHERCHE
  const handleSearchChange = (text) => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start(() => {
      setRecherche(text);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }).start();
    });
  };

  // 🔥 GESTION DU CHARGEMENT DES IMAGES
  const handleImageLoadStart = (id) => {
    setImageLoading(prev => ({ ...prev, [id]: true }));
  };

  const handleImageLoadEnd = (id) => {
    setImageLoading(prev => ({ ...prev, [id]: false }));
  };

  const produitsFiltres = produits.filter(p =>
    p.nom.toLowerCase().includes(recherche.toLowerCase())
  );

  // 🔥 FONCTION POUR NAVIGUER VERS LA PAGE PRODUIT
  const handleVoirProduit = (produit) => {
    console.log("🚀 Navigation vers ProduitScreen:", produit.nom);
    
    navigation.navigate("Produit", { 
      produit: {
        ...produit,
        // 🔥 PASSER TOUTES LES DONNÉES NÉCESSAIRES
        image: produit.image, // URL complète déjà présente
        contenances: produit.contenances || ["50ml", "100ml"],
        prixParContenance: produit.contenances 
          ? produit.contenances.reduce((acc, contenance) => {
              // Calcul automatique des prix par contenance
              const basePrix = produit.prix;
              const multiplicateur = contenance === "50ml" ? 1 : 
                                   contenance === "100ml" ? 1.8 : 
                                   contenance === "200ml" ? 3.2 : 1;
              acc[contenance] = parseFloat((basePrix * multiplicateur).toFixed(2));
              return acc;
            }, {})
          : { "50ml": produit.prix, "100ml": produit.prix * 1.8 },
        type: produit.type || "Eau de parfum"
      }
    });
  };

  // 🔥 FONCTION POUR RÉINITIALISER LA RECHERCHE
  const handleResetSearch = () => {
    setRecherche("");
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4c669f" />
        <Text style={styles.loadingText}>Chargement des produits...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.titre}>🛍️ Catalogue Divers</Text>

      {/* BARRE DE RECHERCHE */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.rechercheInput}
          placeholder="🔍 Rechercher un parfum..."
          value={recherche}
          onChangeText={handleSearchChange}
          clearButtonMode="while-editing"
        />
        {recherche.length > 0 && (
          <TouchableOpacity style={styles.clearButton} onPress={handleResetSearch}>
            <Text style={styles.clearButtonText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* LISTE ANIMÉE DES PRODUITS */}
      <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
        {produitsFiltres.length === 0 ? (
          <View style={styles.noResultContainer}>
            <Text style={styles.noResult}>Aucun produit trouvé 😕</Text>
            <TouchableOpacity 
              style={styles.resetButton}
              onPress={handleResetSearch}
            >
              <Text style={styles.resetButtonText}>Réinitialiser la recherche</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={produitsFiltres}
            keyExtractor={(item) => item.id}
            numColumns={2}
            contentContainerStyle={{ paddingBottom: 30 * SCALE }}
            renderItem={({ item }) => {
              const isLoading = imageLoading[item.id];
              
              return (
                <TouchableOpacity
                  style={styles.carte}
                  onPress={() => handleVoirProduit(item)}
                  activeOpacity={0.7}
                >
                  <View style={styles.imageContainer}>
                    {isLoading && (
                      <View style={styles.loadingOverlay}>
                        <ActivityIndicator size="small" color="#4c669f" />
                      </View>
                    )}
                    <Image 
                      source={{ uri: item.image }} 
                      style={styles.image}
                      onLoadStart={() => handleImageLoadStart(item.id)}
                      onLoadEnd={() => handleImageLoadEnd(item.id)}
                      onError={() => handleImageLoadEnd(item.id)}
                    />
                  </View>
                  
                  <Text style={styles.nom}>{item.nom}</Text>
                  {item.type && <Text style={styles.type}>{item.type}</Text>}
                  
                  <Text style={styles.prix}>{item.prix.toFixed(2)} €</Text>
                  
                  {item.contenances && (
                    <Text style={styles.contenanceInfo}>
                      {item.contenances.length} contenance(s)
                    </Text>
                  )}
                  
                  <Text style={styles.voirDetails}>👁️ Voir détails</Text>
                </TouchableOpacity>
              );
            }}
          />
        )}
      </Animated.View>

      {/* BOUTON RETOUR */}
      <TouchableOpacity 
        style={styles.boutonRetour} 
        onPress={() => navigation.goBack()}
      >
        <Text style={styles.boutonRetourTexte}>← Retour aux marques</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: "#fff", 
    paddingHorizontal: 15 * SCALE,
    paddingTop: 20 * SCALE 
  },
  titre: { 
    fontSize: 24 * SCALE, 
    fontWeight: "bold", 
    textAlign: "center", 
    marginVertical: 20 * SCALE, 
    color: "#4c669f" 
  },
  searchContainer: {
    position: 'relative',
    marginBottom: 15 * SCALE,
  },
  rechercheInput: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 20 * SCALE,
    paddingHorizontal: 15 * SCALE,
    paddingVertical: 12 * SCALE,
    fontSize: 16 * SCALE,
    backgroundColor: "#f2f2f2",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3 * SCALE,
  },
  clearButton: {
    position: 'absolute',
    right: 15 * SCALE,
    top: '50%',
    transform: [{ translateY: -12 }],
    backgroundColor: '#ddd',
    width: 24 * SCALE,
    height: 24 * SCALE,
    borderRadius: 12 * SCALE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearButtonText: {
    fontSize: 14 * SCALE,
    color: '#666',
    fontWeight: 'bold',
  },
  carte: { 
    flex: 1, 
    margin: 8 * SCALE, 
    alignItems: "center",
    backgroundColor: "#fefefe",
    padding: 12 * SCALE,
    borderRadius: 15 * SCALE,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 3 * SCALE,
    borderWidth: 1,
    borderColor: "#f0f0f0",
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    alignItems: 'center',
  },
  image: { 
    width: 120 * SCALE, 
    height: 120 * SCALE, 
    borderRadius: 12 * SCALE, 
    resizeMode: "contain",
    backgroundColor: "#f8f9fa" 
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
    borderRadius: 12 * SCALE,
    zIndex: 1,
  },
  nom: { 
    marginTop: 10 * SCALE, 
    fontSize: 15 * SCALE, 
    fontWeight: "600", 
    color: "#333", 
    textAlign: "center",
    height: 40 * SCALE,
    lineHeight: 20 * SCALE,
  },
  type: {
    fontSize: 11 * SCALE,
    color: "#666",
    marginTop: 2 * SCALE,
    textAlign: "center",
    fontStyle: 'italic',
  },
  prix: { 
    fontSize: 16 * SCALE, 
    fontWeight: "bold", 
    color: "#4c669f", 
    marginTop: 8 * SCALE 
  },
  contenanceInfo: {
    fontSize: 10 * SCALE,
    color: "#888",
    marginTop: 4 * SCALE,
  },
  voirDetails: {
    fontSize: 12 * SCALE,
    color: "#666",
    marginTop: 10 * SCALE,
    paddingVertical: 4 * SCALE,
    paddingHorizontal: 12 * SCALE,
    backgroundColor: "#f0f4ff",
    borderRadius: 12 * SCALE,
    overflow: 'hidden',
  },
  noResultContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 50 * SCALE,
  },
  noResult: { 
    textAlign: 'center', 
    fontSize: 16 * SCALE, 
    color: '#999',
    marginBottom: 15 * SCALE,
  },
  resetButton: {
    backgroundColor: "#4c669f",
    paddingHorizontal: 20 * SCALE,
    paddingVertical: 10 * SCALE,
    borderRadius: 20 * SCALE,
  },
  resetButtonText: {
    color: "#fff",
    fontSize: 14 * SCALE,
    fontWeight: "600",
  },
  loadingContainer: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  loadingText: { 
    marginTop: 10 * SCALE, 
    color: '#4c669f' 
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