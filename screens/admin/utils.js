// screens/admin/utils.js
import { getPrixParContenance } from "../../data/prixParContenance.js";

export function contenancesTarifees(produit) {
  if (!produit || typeof produit.nom !== "string") return [];
  const grille = getPrixParContenance(produit.nom);
  const candidats =
    Array.isArray(produit.contenances) && produit.contenances.length > 0
      ? produit.contenances
      : Object.keys(grille);
  return candidats.filter((contenance) => {
    const prix = grille[contenance];
    return typeof prix === "number" && Number.isFinite(prix) && prix > 0;
  });
}

export function fusionnerCommandesClient(precedentes, suivantes) {
  const connus = new Set(
    precedentes.map((commande) => commande && commande.id),
  );
  return precedentes.concat(
    suivantes.filter((commande) => commande && !connus.has(commande.id)),
  );
}

export function quantiteDisponibleFlash(ligne) {
  const initial = Number(ligne?.quotaInitial);
  const reservee = Number(ligne?.quantiteReservee ?? 0);
  const consommee = Number(ligne?.quantiteConsommee ?? 0);
  if (![initial, reservee, consommee].every(Number.isFinite)) return "—";
  return Math.max(0, initial - reservee - consommee);
}

export function instantCampagne(valeur) {
  if (typeof valeur === "number" && Number.isFinite(valeur)) return valeur;
  if (typeof valeur === "string" && valeur.trim() !== "") {
    const ms = Date.parse(valeur);
    return Number.isFinite(ms) ? ms : null;
  }
  if (valeur && typeof valeur === "object") {
    const secondes = valeur.seconds ?? valeur._seconds;
    const nanos = valeur.nanoseconds ?? valeur._nanoseconds ?? 0;
    if (typeof secondes === "number" && Number.isFinite(secondes)) {
      return (
        secondes * 1000 + (Number.isFinite(nanos) ? Math.floor(nanos / 1e6) : 0)
      );
    }
  }
  return null;
}

export function formaterDateCampagne(valeur) {
  const ms = instantCampagne(valeur);
  if (ms === null) return "—";
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function trierCampagnesHistorique(liste) {
  return [...liste].sort((a, b) => {
    const recente =
      (instantCampagne(b?.createdAt) ?? 0) -
      (instantCampagne(a?.createdAt) ?? 0);
    if (recente !== 0) return recente;
    return String(a?.campaignId || "").localeCompare(
      String(b?.campaignId || ""),
    );
  });
}

export function libelleMotifCloture(raison) {
  if (raison === "expired") return "Expirée (expired)";
  if (raison === "quota") return "Épuisée (quota)";
  return raison;
}

export function brouillonFerme(campagne) {
  return campagne?.status === "closed" && campagne?.published !== true;
}

export function avertissementReconciliationPartielle(data) {
  const erreurs = Array.isArray(data?.erreurs) ? data.erreurs : [];
  const lignes = erreurs.map((erreur) => {
    const identifiant =
      typeof erreur?.campaignId === "string" && erreur.campaignId.trim()
        ? erreur.campaignId.trim()
        : "campagne inconnue";
    const code =
      typeof erreur?.code === "string" && erreur.code.trim()
        ? erreur.code.trim()
        : "sans code";
    const message =
      typeof erreur?.message === "string" && erreur.message.trim()
        ? erreur.message.trim()
        : "erreur non détaillée";
    return `${identifiant} : ${code} : ${message}`;
  });
  const entete =
    "Réconciliation partielle : certaines campagnes expirées n'ont pas été traitées.";
  return lignes.length > 0 ? `${entete}\n${lignes.join("\n")}` : entete;
}

export function doitChargerCampagnesFlash(ongletPrecedent, ongletSuivant) {
  const zoneFlash = (onglet) => onglet === "flash" || onglet === "historique";
  return zoneFlash(ongletSuivant) && !zoneFlash(ongletPrecedent);
}

export function appliquerPageCommandesClient({
  suite,
  precedentes,
  curseurActuel,
  ok,
  commandes,
  nextCursor,
  message,
}) {
  if (!ok) {
    if (!suite) {
      return {
        commandes: [],
        curseur: null,
        erreurListe: message,
        erreurPage: "",
      };
    }
    return {
      commandes: precedentes,
      curseur: curseurActuel,
      erreurListe: "",
      erreurPage:
        "Impossible de charger les commandes plus anciennes. " + message,
    };
  }
  return {
    commandes: suite
      ? fusionnerCommandesClient(precedentes, commandes)
      : commandes,
    curseur: typeof nextCursor === "string" && nextCursor ? nextCursor : null,
    erreurListe: "",
    erreurPage: "",
  };
}

export function reserverChargementPage(verrou) {
  if (verrou.enCours) return false;
  verrou.enCours = true;
  return true;
}

export function libererChargementPage(verrou) {
  verrou.enCours = false;
}

export function estGenerationOrdersActive(generation, generationCourante) {
  return generation === generationCourante;
}

export function deciderEffetsChargementStats(generation, generationCourante, phase) {
  const active = estGenerationOrdersActive(generation, generationCourante);
  if (!active) {
    return {
      appliquer: false,
      ecrireStats: false,
      ecrireErreur: false,
      ecrireLoadingFalse: false,
    };
  }
  return {
    appliquer: true,
    ecrireStats: phase === "succes",
    ecrireErreur: phase === "succes" || phase === "erreur",
    ecrireLoadingFalse: phase === "finally",
  };
}

export function estVerrouPageOrdersActif(
  generation,
  generationCourante,
  verrouActuel,
  verrouAttendu,
) {
  return (
    estGenerationOrdersActive(generation, generationCourante) &&
    verrouActuel === verrouAttendu
  );
}

export function prixOfficielContenance(produit, contenance) {
  if (!produit || !contenance) return null;
  const prix = getPrixParContenance(produit.nom)[contenance];
  if (typeof prix !== "number" || !Number.isFinite(prix) || prix <= 0)
    return null;
  return prix;
}

export function entierStrict(valeur) {
  if (typeof valeur !== "string" || !/^\d+$/.test(valeur.trim())) return null;
  const nombre = Number(valeur.trim());
  return Number.isSafeInteger(nombre) ? nombre : null;
}

export function nombrePrix(valeur) {
  if (typeof valeur !== "string") return null;
  const texte = valeur.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(texte)) return null;
  const nombre = Number(texte);
  return Number.isFinite(nombre) ? nombre : null;
}

export function prixFlashAcceptable(prixFlash, prixNormal) {
  if (typeof prixFlash !== "number" || !Number.isFinite(prixFlash))
    return false;
  if (
    typeof prixNormal !== "number" ||
    !Number.isFinite(prixNormal) ||
    prixNormal <= 0
  )
    return false;
  const produit = prixFlash * 100;
  const centimes = Math.round(produit);
  const centimesNormal = Math.round(prixNormal * 100);
  if (!Number.isSafeInteger(centimes) || Math.abs(produit - centimes) > 1e-6)
    return false;
  return centimes > 0 && centimes < centimesNormal;
}

export function messageReponseApi(response, data, secours) {
  const code = typeof data?.error === "string" ? data.error : "";
  const message =
    typeof data?.message === "string" && data.message.trim()
      ? data.message.trim()
      : "";
  const texte = message || code || secours;
  if (code && message && code !== message) {
    return `${texte} (${response.status} ${code})`;
  }
  return `${texte} (${response.status})`;
}

export function nombreResultatSync(valeur) {
  return Number.isSafeInteger(valeur) ? String(valeur) : "—";
}

export function formaterResultatSyncProjections(data) {
  const erreurs = Array.isArray(data?.erreurs) ? data.erreurs : [];
  const lignes = [
    `Campagnes examinées : ${nombreResultatSync(data?.examinees)}`,
    `Projections créées : ${nombreResultatSync(data?.creees)}`,
    `Projections mises à jour : ${nombreResultatSync(data?.actualisees)}`,
    `Projections déjà à jour : ${nombreResultatSync(data?.inchangees)}`,
    `Campagnes ignorées : ${nombreResultatSync(data?.ignorees)}`,
  ];
  if (erreurs.length > 0) {
    lignes.push("Erreurs :");
    for (const erreur of erreurs) {
      const identifiant =
        typeof erreur?.campaignId === "string" && erreur.campaignId.trim()
          ? erreur.campaignId.trim()
          : "campagne inconnue";
      const code =
        typeof erreur?.code === "string" && erreur.code.trim()
          ? erreur.code.trim()
          : "sans code";
      const message =
        typeof erreur?.message === "string" && erreur.message.trim()
          ? erreur.message.trim()
          : "erreur non détaillée";
      lignes.push(`${identifiant} : ${code} : ${message}`);
    }
  }
  return lignes.join("\n");
}

export function campagneBrouillonNonPubliee(data) {
  return (
    data?.published === false &&
    data?.status === "draft" &&
    data?.campagne?.status === "draft" &&
    data?.campagne?.published === false &&
    typeof data?.campagne?.campaignId === "string" &&
    data.campagne.campaignId.trim() !== ""
  );
}

const COMPTEURS_RESUME_COMMERCIAL = [
  "commandesPayees",
  "commandesExpediees",
  "commandesLivrees",
  "commandesAnnulees",
  "commandesEnAttente",
  "totalCommandes",
];

function objetSimple(valeur) {
  return Boolean(valeur) && typeof valeur === "object" && !Array.isArray(valeur);
}

function nombreFiniNonNegatif(valeur) {
  return typeof valeur === "number" && Number.isFinite(valeur) && valeur >= 0;
}

function entierFiniNonNegatif(valeur) {
  return typeof valeur === "number" && Number.isSafeInteger(valeur) && valeur >= 0;
}

export function validerResumeCommercial(data, uid) {
  if (!objetSimple(data) || data.success !== true || data.userId !== uid) {
    return { ok: false };
  }
  const summary = data.summary;
  if (!objetSimple(summary) || !nombreFiniNonNegatif(summary.chiffreAffaires)) {
    return { ok: false };
  }
  for (const compteur of COMPTEURS_RESUME_COMMERCIAL) {
    if (!entierFiniNonNegatif(summary[compteur])) {
      return { ok: false };
    }
  }
  return { ok: true, summary };
}

export function statutFactureAdminTelechargeable(statut) {
  return statut === "payée" || statut === "expédiée" || statut === "livrée";
}

export const PROPRIETAIRE_REFRESH_FLASH = "flash-zone";

const PROPRIETAIRES_REFRESH_PAR_ONGLET = {
  stats: "stats",
  orders: "orders",
  clients: "clients",
  promos: "promos",
  produits: "produits",
  flash: PROPRIETAIRE_REFRESH_FLASH,
  historique: PROPRIETAIRE_REFRESH_FLASH,
};

export function etatRefreshInactif(identifiant = 0) {
  return { proprietaire: null, identifiant };
}

export function proprietaireRefreshPourOnglet(onglet) {
  return PROPRIETAIRES_REFRESH_PAR_ONGLET[onglet] || null;
}

export function demarrerOperationRefresh(identifiant, proprietaire) {
  if (
    typeof proprietaire !== "string" ||
    proprietaire.trim() === "" ||
    !Number.isInteger(identifiant) ||
    identifiant <= 0
  ) {
    return etatRefreshInactif(0);
  }
  return { proprietaire, identifiant };
}

export function operationRefreshEncoreActive(etat, identifiant) {
  return (
    !!etat &&
    etat.proprietaire !== null &&
    etat.identifiant === identifiant
  );
}

export function terminerOperationRefresh(etat, identifiant) {
  if (!operationRefreshEncoreActive(etat, identifiant)) {
    return etat;
  }
  return { proprietaire: null, identifiant: etat.identifiant };
}

export function libererRefreshHorsZone(etat, ongletAffiche, identifiantInvalide) {
  if (!etat || etat.proprietaire === null) {
    return etat;
  }
  const zone = proprietaireRefreshPourOnglet(ongletAffiche);
  if (etat.proprietaire === zone) {
    return etat;
  }
  if (!Number.isInteger(identifiantInvalide) || identifiantInvalide <= 0) {
    return etatRefreshInactif(etat.identifiant);
  }
  return etatRefreshInactif(identifiantInvalide);
}

export function refreshVisiblePourOnglet(etat, onglet) {
  const zone = proprietaireRefreshPourOnglet(onglet);
  return !!etat && etat.proprietaire !== null && etat.proprietaire === zone;
}
