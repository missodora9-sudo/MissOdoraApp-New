import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, Dimensions } from 'react-native';
import { usePanier } from '../context/PanierContext';
import { useCommandes } from '../context/CommandesContext';
import { useStock } from '../context/StockContext';
import { useNavigation } from '@react-navigation/native';

const { width } = Dimensions.get('window');

export default function PanierScreen() {
  const { panier, total, viderPanier, incrementQuantity, decrementQuantity } = usePanier();
  const { ajouterCommande, mettreAJourCommande, getCommandesEnAttente } = useCommandes();
  const { stock, diminuerStock, augmenterStock, estEnRupture, getStock } = useStock(); // ← Ajout de getStock
  const navigation = useNavigation();

  // --- Commander ---
  const handleCommander = async () => {
    if (panier.length === 0) {
      Alert.alert('Votre panier est vide', 'Ajoutez des produits avant de commander.');
      return;
    }

    const commandesEnAttente = getCommandesEnAttente();
    let commandeActive = commandesEnAttente[0];

    if (commandeActive) {
      const articlesMisAJour = [...commandeActive.articles, ...panier];
      const nouveauTotal = articlesMisAJour.reduce(
        (sum, item) => sum + (item.prix * (item.quantite || 1)),
        0
      );
      await mettreAJourCommande(commandeActive.id, { articles: articlesMisAJour, total: nouveauTotal });
      commandeActive = { ...commandeActive, articles: articlesMisAJour, total: nouveauTotal };
    } else {
      const nouvelleCommande = {
        id: `CMD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        date: new Date().toISOString(),
        articles: panier,
        total,
        statut: 'en_attente',
        adresseLivraison: { adresse: 'Non renseignée', codePostal: '', ville: '' },
      };
      await ajouterCommande(nouvelleCommande);
      commandeActive = nouvelleCommande;
    }

    viderPanier();

    Alert.alert(
      'Commande enregistrée !',
      'Souhaitez-vous payer maintenant ou continuer vos achats ?',
      [
        { text: 'Continuer mes achats', onPress: () => navigation.navigate('Marques'), style: 'cancel' },
        { text: 'Payer maintenant', onPress: () => navigation.navigate('Paiement', { commande: commandeActive }) },
      ],
      { cancelable: false }
    );
  };

  // --- Gestion du + / - avec le stock Firestore ---
  const handleIncrement = async (item) => {
    const contenance = item.contenance || "50ml";
    
    // 🔥 CORRECTION : Vérifier si la contenance spécifique est en rupture
    if (estEnRupture(item.id, contenance)) {
      Alert.alert("Rupture de stock", `La contenance ${contenance} n'est plus disponible.`);
      return;
    }
    
    incrementQuantity(item.cartItemId);
    // 🔥 CORRECTION : Passer la contenance à diminuerStock
    await diminuerStock(item.id, contenance);
  };

  const handleDecrement = async (item) => {
    if (item.quantite > 0) {
      const contenance = item.contenance || "50ml";
      decrementQuantity(item.cartItemId);
      // 🔥 CORRECTION : Passer la contenance à augmenterStock
      await augmenterStock(item.id, contenance);
    }
  };

  // 🔥 MODIF 1: Afficher le nom complet avec contenance
  const getNomAffichage = (item) => {
    if (item.nomComplet) {
      return item.nomComplet;
    }
    return item.contenance ? `${item.nom} - ${item.contenance}` : item.nom;
  };

  // 🔥 NOUVELLE FONCTION : Calculer le stock restant pour un item
  const getStockRestant = (item) => {
    const contenance = item.contenance || "50ml";
    const stockData = stock[item.id];
    
    if (!stockData) return 0;
    
    // Si stockData est un objet (par contenance)
    if (typeof stockData === 'object' && stockData !== null) {
      return stockData[contenance] || 0;
    }
    
    // Si stockData est un nombre (ancien format)
    return stockData;
  };

  // 🔥 NOUVELLE FONCTION : Calculer le stock total pour un produit
  const getStockTotal = (produitId) => {
    const stockData = stock[produitId];
    
    if (!stockData) return 0;
    
    // Si stockData est un objet (par contenance)
    if (typeof stockData === 'object' && stockData !== null) {
      return Object.values(stockData).reduce((sum, qty) => sum + qty, 0);
    }
    
    // Si stockData est un nombre (ancien format)
    return stockData;
  };

  const renderItem = ({ item }) => {
    const stockRestant = getStockRestant(item);
    const stockTotalProduit = getStockTotal(item.id);
    const contenance = item.contenance || "50ml";
    
    return (
      <View style={styles.item}>
        <View style={{ flex: 1 }}>
          {/* 🔥 MODIF 2: Utiliser le nom complet avec contenance */}
          <Text style={styles.nom}>{getNomAffichage(item)}</Text>
          
          {/* 🔥 MODIF 3: Ajouter un badge pour la contenance */}
          {item.contenance && (
            <View style={styles.contenanceBadge}>
              <Text style={styles.contenanceText}>{item.contenance}</Text>
            </View>
          )}
          
          <Text style={styles.prix}>{item.prix.toFixed(2)} €</Text>
          <Text style={styles.quantiteInfo}>Quantité: {item.quantite}</Text>
          <Text style={styles.sousTotal}>
            Sous-total: {(item.prix * item.quantite).toFixed(2)} €
          </Text>
          
          {/* 🔥 CORRECTION : Afficher le stock restant pour la contenance */}
          <View style={styles.stockContainer}>
            <Text style={[styles.stockInfo, stockRestant === 0 && styles.stockEpuise]}>
              Stock {contenance}: {stockRestant} unité(s)
            </Text>
            {stockTotalProduit > stockRestant && (
              <Text style={styles.stockAutresContenances}>
                (autres contenances: {stockTotalProduit - stockRestant})
              </Text>
            )}
          </View>
        </View>

        <View style={styles.quantityContainer}>
          <TouchableOpacity 
            style={[styles.qtyButton, item.quantite <= 1 && { opacity: 0.5 }]} 
            onPress={() => handleDecrement(item)}
            disabled={item.quantite <= 1}
          >
            <Text style={styles.qtyText}>−</Text>
          </TouchableOpacity>

          <Text style={styles.qtyValue}>{item.quantite}</Text>

          <TouchableOpacity 
            style={[styles.qtyButton, stockRestant === 0 && { opacity: 0.5 }]} 
            onPress={() => handleIncrement(item)}
            disabled={stockRestant === 0}
          >
            <Text style={styles.qtyText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.titre}>🛒 Mon Panier</Text>

      <FlatList
        data={panier}
        renderItem={renderItem}
        keyExtractor={(item) => 
          // 🔥 MODIF 4: Clé unique avec id + contenance
          item.cartItemId 
            ? item.cartItemId.toString() 
            : `${item.id}-${item.contenance || 'default'}`
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.vide}>Votre panier est vide</Text>
            <TouchableOpacity 
              style={styles.boutonCatalogue}
              onPress={() => navigation.navigate('Marques')}
            >
              <Text style={styles.boutonCatalogueText}>Parcourir le catalogue</Text>
            </TouchableOpacity>
          </View>
        }
        contentContainerStyle={{ paddingBottom: 20 }}
      />

      <View style={styles.footer}>
        <Text style={styles.total}>Total : {total.toFixed(2)} €</Text>

        <TouchableOpacity
          style={[styles.commanderBtn, panier.length === 0 && { opacity: 0.6 }]}
          onPress={handleCommander}
          disabled={panier.length === 0}
        >
          <Text style={styles.commanderText}>Commander</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.retourBtn}>
          <Text style={styles.retourText}>← Retour au catalogue</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#fff', 
    paddingHorizontal: 15, 
    paddingTop: 20 
  },
  titre: { 
    fontSize: 24, 
    fontWeight: '700', 
    textAlign: 'center', 
    marginBottom: 15 
  },
  item: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'flex-start', 
    paddingVertical: 12, 
    borderBottomColor: '#eee', 
    borderBottomWidth: 1 
  },
  nom: { 
    fontSize: 16, 
    color: '#333', 
    fontWeight: '600',
    marginBottom: 4
  },
  // 🔥 MODIF 5: Styles pour le badge de contenance
  contenanceBadge: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  contenanceText: {
    fontSize: 12,
    color: '#1976d2',
    fontWeight: '600',
  },
  prix: { 
    fontSize: 14, 
    color: '#2196F3', 
    marginTop: 4,
    fontWeight: '500'
  },
  quantiteInfo: { 
    fontSize: 12, 
    color: '#666', 
    marginTop: 4 
  },
  sousTotal: {
    fontSize: 12,
    color: '#4CAF50',
    marginTop: 2,
    fontWeight: '600'
  },
  // 🔥 NOUVEAUX STYLES pour le stock
  stockContainer: {
    marginTop: 4,
  },
  stockInfo: { 
    fontSize: 12, 
    color: '#28a745', 
    fontWeight: '500'
  },
  stockEpuise: {
    color: '#ff3b30',
    fontWeight: '600',
  },
  stockAutresContenances: {
    fontSize: 10,
    color: '#666',
    fontStyle: 'italic',
    marginTop: 2,
  },
  quantityContainer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#f8f8f8', 
    borderRadius: 10, 
    paddingHorizontal: 6,
    marginTop: 8
  },
  qtyButton: { 
    width: width * 0.08, 
    height: width * 0.08, 
    borderRadius: 6, 
    borderWidth: 1, 
    borderColor: '#ccc', 
    alignItems: 'center', 
    justifyContent: 'center', 
    backgroundColor: '#fff' 
  },
  qtyText: { 
    fontSize: 18, 
    fontWeight: 'bold', 
    color: '#333' 
  },
  qtyValue: { 
    marginHorizontal: 10, 
    fontSize: 16, 
    fontWeight: '600' 
  },
  footer: { 
    marginTop: 20, 
    borderTopWidth: 1, 
    borderTopColor: '#ddd', 
    paddingTop: 15, 
    alignItems: 'center' 
  },
  total: { 
    fontSize: 20, 
    fontWeight: 'bold', 
    textAlign: 'right', 
    marginBottom: 15, 
    width: '100%',
    color: '#2196F3'
  },
  commanderBtn: { 
    backgroundColor: '#2196F3', 
    paddingVertical: 14, 
    borderRadius: 10, 
    alignItems: 'center', 
    width: '100%' 
  },
  commanderText: { 
    color: '#fff', 
    fontSize: 16, 
    fontWeight: '700' 
  },
  retourBtn: { 
    marginTop: 20 
  },
  retourText: { 
    color: '#2196F3', 
    fontWeight: 'bold', 
    textAlign: 'center', 
    fontSize: 16 
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50
  },
  vide: { 
    textAlign: 'center', 
    color: '#666', 
    marginBottom: 20,
    fontSize: 16
  },
  boutonCatalogue: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8
  },
  boutonCatalogueText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14
  }
});