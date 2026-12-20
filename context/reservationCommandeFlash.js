export function evaluerStatutReservationCommande(commande) {
  if (!commande || typeof commande !== "object") return "incertain";
  const statut = String(commande.paymentCreationAttempt?.status || "").trim();
  const paymentIntentId = String(commande.stripePaymentIntentId || "").trim();

  if (["creating", "created", "uncertain", "succeeded"].includes(statut)) {
    return "reservee";
  }
  if (statut === "canceled" || statut === "refused") {
    return "non_reservee";
  }
  if (statut !== "") return "incertain";
  if (paymentIntentId) return "incertain";
  return "non_reservee";
}

export function decisionCommanderCommandeExistante(commande) {
  const statut = evaluerStatutReservationCommande(commande);
  if (statut === "incertain") return "echec_sur";
  if (statut === "reservee") return "reprendre_sans_fusion";
  return "fusionner";
}
