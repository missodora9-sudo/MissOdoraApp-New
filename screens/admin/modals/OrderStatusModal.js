// screens/admin/modals/OrderStatusModal.js
import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
} from "react-native";
import { styles } from "../styles";

const STATUTS_DISPONIBLES = [
  { key: "payée", label: "Payée" },
  { key: "expédiée", label: "Expédiée" },
  { key: "livrée", label: "Livrée" },
  { key: "annulée", label: "Annulée" },
];

export default function OrderStatusModal({
  visible,
  order,
  changingStatus,
  onClose,
  onConfirm,
}) {
  if (!order && !visible) return null;

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.7)",
          justifyContent: "center",
          padding: 20,
        }}
      >
        <View
          style={{
            backgroundColor: "#191d40",
            borderRadius: 16,
            padding: 20,
            borderWidth: 1,
            borderColor: "#d4af37",
          }}
        >
          <Text
            style={{
              color: "#d4af37",
              fontSize: 18,
              fontWeight: "bold",
              textAlign: "center",
              marginBottom: 10,
            }}
          >
            Changer le statut
          </Text>
          {order && (
            <Text
              style={{
                color: "#ffffff",
                textAlign: "center",
                marginBottom: 20,
              }}
            >
              Commande #{order.id.slice(-8).toUpperCase()}
              {"\n"}
              Statut actuel : {order.statut}
            </Text>
          )}
          {changingStatus ? (
            <ActivityIndicator size="large" color="#d4af37" />
          ) : (
            <>
              {STATUTS_DISPONIBLES.map((s) => (
                <TouchableOpacity
                  key={s.key}
                  style={{
                    backgroundColor:
                      s.key === "annulée" ? "#8b2525" : "#2a5b8b",
                    paddingVertical: 14,
                    borderRadius: 10,
                    alignItems: "center",
                    marginBottom: 10,
                  }}
                  onPress={() => {
                    Alert.alert(
                      "Confirmer",
                      `Passer la commande au statut "${s.label}" ?`,
                      [
                        { text: "Non", style: "cancel" },
                        {
                          text: "Oui",
                          onPress: () => onConfirm(s),
                        },
                      ],
                    );
                  }}
                >
                  <Text
                    style={{
                      color: "#ffffff",
                      fontWeight: "bold",
                      fontSize: 16,
                    }}
                  >
                    {s.label}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={{ paddingVertical: 12, alignItems: "center" }}
                onPress={onClose}
              >
                <Text style={{ color: "#cccccc", fontSize: 14 }}>Fermer</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}