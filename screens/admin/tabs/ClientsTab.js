// screens/admin/tabs/ClientsTab.js
import React from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { styles } from "../styles";

export default function ClientsTab({
  users,
  searchUsers,
  onSearchChange,
  onOpenClient,
  onChangeStatus,
  userMutationUid,
  userConfirmationUid,
  usersLoading,
  erreurListeUsers,
  refreshing,
  onRefresh,
  onRetry,
}) {
  const q = searchUsers.trim().toLowerCase();
  const filteredUsers = users.filter((item) => {
    if (!q) return true;
    return (
      (item.displayName || "").toLowerCase().includes(q) ||
      (item.email || "").toLowerCase().includes(q) ||
      (item.uid || "").toLowerCase().includes(q)
    );
  });
  const listeVideSansErreur =
    !usersLoading && !erreurListeUsers && filteredUsers.length === 0;

  const renderUser = ({ item }) => (
    <View style={styles.userCard}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => onOpenClient(item)}
      >
        <View style={styles.userInfo}>
          <Text style={styles.userName}>
            {item.displayName || "Client MissOdora"}
          </Text>
          <Text style={styles.email}>
            {item.email || "E-mail non renseigné"}
          </Text>
          <Text style={styles.detail}>
            Compte : {item.disabled ? "Bloqué" : "Actif"}
          </Text>
          <Text style={styles.detail}>
            E-mail Firebase : {item.emailVerified ? "Oui" : "Non"}
          </Text>
          <Text style={styles.detail}>
            E-mail contact : {item.emailContactVerified ? "Oui" : "Non"}
          </Text>
          {item.contactEmail ? (
            <Text style={styles.detail}>Adresse : {item.contactEmail}</Text>
          ) : null}
          {item.isAdmin && (
            <Text style={styles.adminLabel}>ADMINISTRATEUR</Text>
          )}
        </View>
      </TouchableOpacity>
      {!item.isAdmin && (
        <TouchableOpacity
          style={[
            styles.actionButton,
            item.disabled ? styles.unblockButton : styles.blockButton,
          ]}
          disabled={!!userMutationUid || !!userConfirmationUid}
          onPress={() => onChangeStatus(item)}
        >
          <Text style={styles.actionText}>
            {userMutationUid === item.uid
              ? "Enregistrement..."
              : item.disabled
                ? "Débloquer"
                : "Bloquer"}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher un client, un e-mail ou un UID..."
          placeholderTextColor="#999"
          value={searchUsers}
          onChangeText={onSearchChange}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchUsers.length > 0 && (
          <TouchableOpacity onPress={() => onSearchChange("")}>
            <Text style={styles.clearSearch}>✕</Text>
          </TouchableOpacity>
        )}
      </View>
      <Text style={styles.searchCounter}>
        {filteredUsers.length} résultat(s)
      </Text>
      {usersLoading && !refreshing ? (
        <View style={{ alignItems: "center", paddingVertical: 8 }}>
          <ActivityIndicator size="small" color="#d4af37" />
          <Text style={styles.loadingText}>Mise à jour...</Text>
        </View>
      ) : null}
      {erreurListeUsers && !usersLoading ? (
        <View style={{ alignItems: "center", marginBottom: 8 }}>
          <Text style={styles.error}>{erreurListeUsers}</Text>
          <TouchableOpacity
            style={[
              styles.primaryButton,
              { marginTop: 12, paddingHorizontal: 24 },
            ]}
            disabled={usersLoading}
            onPress={onRetry}
          >
            <Text style={styles.primaryButtonText}>Réessayer</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <FlatList
        data={filteredUsers}
        keyExtractor={(item) => item.uid}
        renderItem={renderUser}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#d4af37"
          />
        }
        ListEmptyComponent={
          listeVideSansErreur ? (
            <Text style={styles.empty}>
              {q
                ? "Aucun résultat pour cette recherche."
                : "Aucun client à afficher."}
            </Text>
          ) : null
        }
      />
    </>
  );
}