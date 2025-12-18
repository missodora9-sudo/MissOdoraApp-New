import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useCommandes } from '../context/CommandesContext';

export default function DetailCommandeScreen({ route }) {
  const { commande } = route.params;
  const navigation = useNavigation();
  const { user } = useAuth();
  const { 
    supprimerProduitDeCommande, 
    rechargerCommandes,
    getNomAffichageArticle 
  } = useCommandes();

  // Local state pour la commande (articles + totaux)
  const [commandeLocale, setCommandeLocale] = useState({ ...commande, articles: [...commande.articles] });
  
  // Vérifie si la commande est en attente
  const isEnAttente = commande.statut === 'en_attente' || commande.statut === 'En attente de paiement';

  // Fonction pour obtenir le nom complet avec contenance
  const getNomAvecContenance = (article) => {
    if (getNomAffichageArticle) return getNomAffichageArticle(article);
    if (article.nomComplet) return article.nomComplet;
    if (article.contenance) return `${article.nom} - ${article.contenance}`;
    return article.nom || article.name || "Produit sans nom";
  };

  // Fusion des articles identiques
  const articlesFusionnes = (articles) => {
    const map = {};
    articles.forEach((item, index) => {
      const key = `${item.id}_${item.contenance || 'standard'}_${item.cartItemId || index}`;
      if (map[key]) {
        map[key].quantite += item.quantite || item.quantity || 1;
      } else {
        map[key] = { 
          ...item,
          quantite: item.quantite || item.quantity || 1,
          nomAffichage: getNomAvecContenance(item),
          uniqueKey: key
        };
      }
    });
    return Object.values(map);
  };

  const articles = articlesFusionnes(commandeLocale.articles);

  // Fonction pour récupérer l'ID unique de l'article
  const getArticleId = (article) => article.cartItemId || article.id || article.productId || article._id;

  // Calcul des totaux dynamiques
  const calculerTotaux = (cmd) => {
    const sousTotalHT = cmd.articles.reduce((acc, a) => {
      const prix = a.prix || a.price || 0;
      const quantite = a.quantite || a.quantity || 1;
      return acc + prix * quantite;
    }, 0);

    const tva = sousTotalHT * 0.2;
    const pourcentageReduction = cmd.reductionAppliquee || 0;
    let reduction = cmd.montantReduction;
    if (reduction === undefined || reduction === null) {
      const totalTTCInitial = sousTotalHT + tva;
      reduction = totalTTCInitial * (pourcentageReduction / 100);
    }

    const totalTTC = sousTotalHT + tva - reduction;

    return { sousTotalHT, tva, reduction, pourcentageReduction, totalTTC };
  };

  // State pour les totaux
  const [totaux, setTotaux] = useState(calculerTotaux(commandeLocale));

  // Fonction pour supprimer un produit
  const handleSupprimerProduit = (article, produitNom) => {
    const articleId = getArticleId(article);
    if (!articleId) {
      Alert.alert("Erreur", "Impossible d'identifier le produit");
      return;
    }

    Alert.alert(
      "Supprimer le produit",
      `Êtes-vous sûr de vouloir supprimer "${produitNom}" ?`,
      [
        { text: "Annuler", style: "cancel" },
        { text: "Supprimer", style: "destructive", onPress: async () => {
          try {
            if (supprimerProduitDeCommande) {
              await supprimerProduitDeCommande(commande.id, articleId);
            }
            // Mise à jour locale
            setCommandeLocale(prev => {
              const nouvellesArticles = prev.articles.filter(a => getArticleId(a) !== articleId);
              const nouvelleCommande = { ...prev, articles: nouvellesArticles };
              setTotaux(calculerTotaux(nouvelleCommande));
              return nouvelleCommande;
            });
            await rechargerCommandes();
          } catch (error) {
            Alert.alert("Erreur", "Impossible de supprimer le produit: " + error.message);
          }
        }}
      ]
    );
  };

  // Fonction pour obtenir l'adresse de livraison
  const formatAdresse = (adresse) => {
    if (!adresse) return 'Adresse non renseignée';
    if (typeof adresse === 'string') return adresse;

    const rue = adresse.adresse || adresse.rue || adresse.address || '';
    const ville = adresse.ville || adresse.city || '';
    const codePostal = adresse.codePostal || adresse.code_postal || adresse.postalCode || '';

    if (rue && ville && codePostal) return `${rue}\n${codePostal} ${ville}`;
    if (rue) return rue;
    if (ville || codePostal) return `${codePostal} ${ville}`.trim();
    return 'Adresse non renseignée';
  };

  const adresseLivraison = commandeLocale.adresseLivraison || user?.adresse || {};

  const renderArticle = ({ item }) => {
    const prix = item.prix || item.price || 0;
    const quantite = item.quantite || item.quantity || 1;
    const sousTotal = prix * quantite;
    const nomAffichage = item.nomAffichage || getNomAvecContenance(item);

    return (
      <View style={styles.articleItem}>
        <View style={styles.articleInfo}>
          <Text style={styles.articleNom}>{nomAffichage}</Text>
          {item.contenance && (
            <View style={styles.contenanceBadge}>
              <Text style={styles.contenanceText}>{item.contenance}</Text>
            </View>
          )}
          <View style={styles.articleDetails}>
            <Text style={styles.articleQuantite}>Quantité: {quantite}</Text>
            <Text style={styles.articlePrix}>{prix.toFixed(2)} €</Text>
            <Text style={styles.articleSousTotal}>Sous-total: {sousTotal.toFixed(2)} €</Text>
          </View>
        </View>
        {isEnAttente && (
          <TouchableOpacity style={styles.supprimerBtn} onPress={() => handleSupprimerProduit(item, nomAffichage)}>
            <Text style={styles.supprimerText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const handlePayer = () => navigation.navigate('Paiement', { commande: commandeLocale });

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.titre}>Détail de la commande</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitre}>Articles commandés</Text>
        <FlatList
          data={articles}
          renderItem={renderArticle}
          keyExtractor={(item, index) => item.uniqueKey || `${item.id}_${item.contenance || 'standard'}_${index}`}
          scrollEnabled={false}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitre}>Total</Text>
        <View style={styles.totalRow}>
          <Text>Sous-total HT:</Text>
          <Text>{totaux.sousTotalHT.toFixed(2)} €</Text>
        </View>
        <View style={styles.totalRow}>
          <Text>TVA 20%:</Text>
          <Text>{totaux.tva.toFixed(2)} €</Text>
        </View>
        {totaux.reduction > 0 && (
          <View style={styles.totalRow}>
            <Text>Réduction:</Text>
            <Text>-{totaux.reduction.toFixed(2)} €</Text>
          </View>
        )}
        <View style={[styles.totalRow, { marginTop: 5 }]}>
          <Text style={{ fontWeight: 'bold' }}>Total TTC:</Text>
          <Text style={{ fontWeight: 'bold' }}>{totaux.totalTTC.toFixed(2)} €</Text>
        </View>
      </View>

      {isEnAttente && (
        <TouchableOpacity style={styles.bouton} onPress={handlePayer}>
          <Text style={styles.boutonTexte}>💳 Payer maintenant</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.retourBtn} onPress={() => navigation.goBack()}>
        <Text style={styles.retourText}>← Retour</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 20 },
  titre: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
  section: { backgroundColor: '#f9f9f9', padding: 15, borderRadius: 10, marginBottom: 15 },
  sectionTitre: { fontSize: 18, fontWeight: 'bold', marginBottom: 10 },
  articleItem: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#eee' },
  articleInfo: { flex: 1 },
  articleNom: { fontSize: 16, fontWeight: '500', marginBottom: 5 },
  contenanceBadge: { backgroundColor: '#e3f2fd', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 10, alignSelf: 'flex-start', marginBottom: 5 },
  contenanceText: { fontSize: 12, fontWeight: '600', color: '#1976d2' },
  articleDetails: { flexDirection: 'row', justifyContent: 'space-between' },
  articleQuantite: { fontSize: 14, color: '#666' },
  articlePrix: { fontSize: 14, fontWeight: '500', color: '#333' },
  articleSousTotal: { fontSize: 14, fontWeight: 'bold', color: '#2196F3' },
  supprimerBtn: { backgroundColor: '#ff3b30', width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  supprimerText: { color: '#fff', fontWeight: 'bold' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  bouton: { backgroundColor: '#28a745', padding: 15, borderRadius: 10, alignItems: 'center', marginVertical: 20 },
  boutonTexte: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  retourBtn: { marginBottom: 40 },
  retourText: { color: '#2196F3', fontWeight: 'bold', textAlign: 'center' }
});
