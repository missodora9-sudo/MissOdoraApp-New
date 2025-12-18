import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useCommandes } from '../context/CommandesContext';
import { useNavigation, useIsFocused } from '@react-navigation/native';

export default function MesCommandesScreen() {
  const {
    commandes,
    supprimerCommandes,
    rechargerCommandes,
    getStatistiquesCommandes,
    isLoading
  } = useCommandes();
  const navigation = useNavigation();
  const isFocused = useIsFocused();

  const [selected, setSelected] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  // Statistiques
  const stats = getStatistiquesCommandes();

  // Recharger les commandes à l'ouverture de l'écran
  useEffect(() => {
    if (isFocused) handleRechargement();
  }, [isFocused]);

  const handleRechargement = async () => {
    try {
      await rechargerCommandes();
    } catch (error) {
      console.error("Erreur rechargement:", error);
    }
  };

  // ✅ Gestion des statuts
  const getStatusColor = (statut) => {
    const s = (statut || '').toLowerCase();
    if (s.includes('pay')) return '#28a745';
    if (s.includes('attente') || s.includes('pending')) return '#ffc107';
    if (s.includes('expédié') || s.includes('shipped')) return '#17a2b8';
    if (s.includes('livré') || s.includes('delivered')) return '#6c757d';
    return '#6c757d';
  };

  const getStatusText = (statut) => {
    const s = (statut || '').toLowerCase();
    if (s.includes('pay')) return 'Payée';
    if (s.includes('attente') || s === 'en_attente') return 'En attente de paiement';
    if (s.includes('expédié') || s.includes('shipped')) return 'Expédiée';
    if (s.includes('livré') || s.includes('delivered')) return 'Livrée';
    return statut || 'Statut inconnu';
  };

  const isEnAttente = (statut) => {
    const s = (statut || '').toLowerCase();
    return s === 'en_attente' || s.includes('attente') || s.includes('pending') || s.includes('non payé') || s.includes('non payee');
  };

  // ✅ Sélection
  const toggleSelect = (id) => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const toggleAll = () => {
    if (selected.length === commandes.length) setSelected([]);
    else setSelected(commandes.map(c => c.id));
  };

  const handleDeleteSelected = () => {
    if (selected.length === 0) return;
    Alert.alert(
      "Supprimer les commandes",
      `Voulez-vous vraiment supprimer ${selected.length} commande(s) ?`,
      [
        { text: "Annuler", style: "cancel" },
        { text: "Supprimer", style: "destructive", onPress: () => { supprimerCommandes(selected); setSelected([]); } },
      ]
    );
  };

  const handleSupprimer = (id) => {
    Alert.alert(
      "Supprimer la commande",
      "Voulez-vous vraiment supprimer cette commande ?",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Supprimer", style: "destructive", onPress: () => supprimerCommandes([id]) },
      ]
    );
  };

  const handlePayerCommande = (commande) => {
    navigation.navigate('Paiement', { commande });
  };

  const renderCommande = ({ item }) => {
    const isSelectedItem = selected.includes(item.id);
    const attente = isEnAttente(item.statut);
    const payee = (item.statut || '').toLowerCase().includes('pay');

    // Fonction pour formater correctement la date de paiement
    const formatDatePaiement = (datePaiement, dateCommande) => {
      if (datePaiement) {
        try {
          if (datePaiement.seconds) {
            return new Date(datePaiement.seconds * 1000).toLocaleDateString('fr-FR');
          } else {
            const date = new Date(datePaiement);
            if (!isNaN(date.getTime())) return date.toLocaleDateString('fr-FR');
          }
        } catch {}
      }
      if (dateCommande) {
        const date = new Date(dateCommande);
        if (!isNaN(date.getTime())) return date.toLocaleDateString('fr-FR');
      }
      return "Date inconnue";
    };

    const dateAffichage = formatDatePaiement(item.datePaiement, item.date);

    return (
      <TouchableOpacity
        style={[styles.commandeItem, isSelectedItem && styles.commandeSelected]}
        activeOpacity={0.8}
        onPress={() => navigation.navigate('DetailCommande', { commande: item })}
      >
        <TouchableOpacity style={styles.checkbox} onPress={() => toggleSelect(item.id)}>
          <Text style={styles.checkboxText}>{isSelectedItem ? '☑️' : '⬜️'}</Text>
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <View style={styles.commandeHeader}>
            <Text style={styles.commandeId}>Commande #{item.id.slice(-6)}</Text>
            <Text style={styles.commandeDate}>{new Date(item.date).toLocaleDateString('fr-FR')}</Text>
          </View>

          <View style={styles.commandeDetails}>
            <Text style={[styles.statut, { color: getStatusColor(item.statut) }]}>
              {getStatusText(item.statut)} {payee && '✅'}
            </Text>
            <Text style={styles.commandeTotal}>{(item.total || 0).toFixed(2)} €</Text>
          </View>

          {payee && (
            <View style={styles.paiementInfo}>
              <Text style={styles.paiementText}>
                💳 Paiement confirmé - {dateAffichage}
              </Text>
            </View>
          )}

          <View style={styles.boutonsContainer}>
            {attente && (
              <TouchableOpacity style={styles.boutonPayer} onPress={() => handlePayerCommande(item)}>
                <Text style={styles.boutonPayerTexte}>💳 Payer</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.boutonSupprimer} onPress={() => handleSupprimer(item.id)}>
              <Text style={styles.boutonTexte}>🗑 Supprimer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const commandesTriees = [...commandes].sort((a, b) => new Date(b.date) - new Date(a.date));

  return (
    <View style={styles.container}>
      <Text style={styles.titre}>Mes Commandes</Text>

      <TouchableOpacity style={styles.rechargerBtn} onPress={handleRechargement} disabled={isLoading}>
        {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.rechargerText}>🔄 Actualiser</Text>}
      </TouchableOpacity>

      {commandes.length > 0 && (
        <View style={styles.statsContainer}>
          <Text style={styles.statsText}>
            📊 {stats.total} commande(s) - 
            <Text style={{ color: '#28a745' }}> {stats.payees} payée(s)</Text> - 
            <Text style={{ color: '#ffc107' }}> {stats.enAttente} en attente</Text>
          </Text>
        </View>
      )}

      {commandes.length > 0 && (
        <TouchableOpacity style={styles.selectAllBtn} onPress={toggleAll}>
          <Text style={styles.selectAllText}>
            {selected.length === commandes.length ? 'Tout désélectionner' : 'Tout sélectionner'}
          </Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={commandesTriees}
        keyExtractor={(item) => item.id}
        renderItem={renderCommande}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.videContainer}>
            {isLoading ? <ActivityIndicator size="large" color="#2196F3" /> : <Text style={styles.vide}>Aucune commande trouvée</Text>}
          </View>
        }
        refreshing={refreshing}
        onRefresh={async () => { setRefreshing(true); await handleRechargement(); setRefreshing(false); }}
      />

      {selected.length > 0 && (
        <TouchableOpacity style={styles.deleteSelectedBtn} onPress={handleDeleteSelected}>
          <Text style={styles.deleteSelectedText}>🗑 Supprimer la sélection ({selected.length})</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.retourBtn} onPress={() => navigation.goBack()}>
        <Text style={styles.retourText}>← Retour</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fff' },
  titre: { fontSize: 28, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
  rechargerBtn: { backgroundColor: '#2196F3', padding: 12, borderRadius: 8, alignItems: 'center', marginBottom: 15 },
  rechargerText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  statsContainer: { backgroundColor: '#f8f9fa', padding: 10, borderRadius: 8, marginBottom: 15, borderLeftWidth: 4, borderLeftColor: '#2196F3' },
  statsText: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
  paiementInfo: { backgroundColor: '#e8f5e8', padding: 8, borderRadius: 6, marginTop: 5, borderLeftWidth: 3, borderLeftColor: '#28a745' },
  paiementText: { fontSize: 12, color: '#28a745', fontWeight: '500' },
  videContainer: { alignItems: 'center', marginTop: 50 },
  commandeItem: { flexDirection: 'row', backgroundColor: '#f9f9f9', padding: 15, borderRadius: 12, marginBottom: 12, borderWidth: 1, borderColor: '#eee' },
  commandeSelected: { backgroundColor: '#e6f7ff', borderColor: '#2196F3' },
  checkbox: { marginRight: 10, justifyContent: 'center' },
  checkboxText: { fontSize: 22 },
  commandeHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  commandeId: { fontSize: 16, fontWeight: 'bold' },
  commandeDate: { fontSize: 14, color: '#666' },
  commandeDetails: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statut: { fontSize: 14, fontWeight: 'bold' },
  commandeTotal: { fontSize: 16, fontWeight: 'bold', color: '#2196F3' },
  boutonsContainer: { flexDirection: 'row', marginTop: 10, justifyContent: 'flex-end', gap: 10 },
  boutonPayer: { backgroundColor: '#28a745', padding: 10, borderRadius: 8, flex: 1, alignItems: 'center' },
  boutonPayerTexte: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  boutonSupprimer: { backgroundColor: '#ff3b30', padding: 10, borderRadius: 8, flex: 1, alignItems: 'center' },
  boutonTexte: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  selectAllBtn: { alignSelf: 'flex-end', marginBottom: 10 },
  selectAllText: { color: '#2196F3', fontSize: 14, fontWeight: '600' },
  deleteSelectedBtn: { backgroundColor: '#ff3b30', padding: 15, borderRadius: 10, alignItems: 'center', marginTop: 10 },
  deleteSelectedText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  vide: { textAlign: 'center', color: '#888', marginTop: 50 },
  retourBtn: { marginTop: 20, padding: 12, backgroundColor: '#2196F3', borderRadius: 10, alignItems: 'center' },
  retourText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});
