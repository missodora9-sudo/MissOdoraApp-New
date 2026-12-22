const STATUTS_CONSULTATION = [
  "terminee",
  "en_attente",
  "en_cours",
  "identite_recreee",
  "echec_reprise_manuelle",
];

const CLES_SESSION_A_SUPPRIMER = ["@user_data", "@app_commandes"];

const CLES_HISTORIQUES_CONSERVEES = [
  "@app_commandes_${uid}",
  "@app_commandes_temp",
  "@commandes_masquees_${uid}",
  "@panier_${uid}",
];

let secretConsultation = null;

function memoriserSecretConsultation(operationId, consultationSecret) {
  secretConsultation = {
    operationId: String(operationId || ""),
    consultationSecret: String(consultationSecret || ""),
  };
}

function lireSecretConsultation() {
  return secretConsultation;
}

function effacerSecretConsultation() {
  secretConsultation = null;
}

function classerReponseSuppressionCompte(statut, corps) {
  const reponse = corps && typeof corps === "object" ? corps : {};
  const httpOk = Number(statut) >= 200 && Number(statut) < 300;

  if (!httpOk) {
    return {
      action: "erreur",
      code: reponse.code || "ACCOUNT_DELETE_FAILED",
    };
  }

  if (
    reponse.success === true &&
    reponse.compteAuth === "supprime" &&
    reponse.invalidationSessions === "terminee"
  ) {
    return { action: "terminee" };
  }

  if (
    reponse.compteAuth === "supprime" &&
    reponse.invalidationSessions === "en_attente"
  ) {
    return { action: "en_attente" };
  }

  return { action: "erreur", code: "REPONSE_SUPPRESSION_INCOMPLETE" };
}

function classerStatutConsultation(statut) {
  return STATUTS_CONSULTATION.includes(statut) ? statut : "indetermine";
}

function deciderApresStatut(statut) {
  const classe = classerStatutConsultation(statut);
  if (classe === "terminee") {
    return {
      messageCle: "terminee",
      deconnecter: true,
      nettoyerSession: true,
      effacerSecret: true,
      succesComplet: true,
    };
  }
  if (classe === "en_attente") {
    return {
      messageCle: "en_attente",
      deconnecter: true,
      nettoyerSession: true,
      effacerSecret: false,
      succesComplet: false,
    };
  }
  if (classe === "identite_recreee" || classe === "echec_reprise_manuelle") {
    return {
      messageCle: classe,
      deconnecter: false,
      nettoyerSession: false,
      effacerSecret: true,
      succesComplet: false,
    };
  }
  return {
    messageCle: classe,
    deconnecter: false,
    nettoyerSession: false,
    effacerSecret: false,
    succesComplet: false,
  };
}

function succesCompletAutorise(decision) {
  return Boolean(decision && decision.succesComplet === true && decision.messageCle === "terminee");
}

module.exports = {
  CLES_SESSION_A_SUPPRIMER,
  CLES_HISTORIQUES_CONSERVEES,
  memoriserSecretConsultation,
  lireSecretConsultation,
  effacerSecretConsultation,
  classerReponseSuppressionCompte,
  classerStatutConsultation,
  deciderApresStatut,
  succesCompletAutorise,
};
