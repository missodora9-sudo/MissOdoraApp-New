import assert from "node:assert/strict";
import test from "node:test";

import {
  fusionnerCommandesClient,
  appliquerPageCommandesClient,
  reserverChargementPage,
  libererChargementPage,
  doitChargerCampagnesFlash,
  campagneBrouillonNonPubliee,
  prixFlashAcceptable,
  entierStrict,
  nombrePrix,
  messageReponseApi,
  quantiteDisponibleFlash,
  brouillonFerme,
  prixOfficielContenance,
  instantCampagne,
  avertissementReconciliationPartielle,
  formaterResultatSyncProjections,
  trierCampagnesHistorique,
  estGenerationOrdersActive,
  deciderEffetsChargementStats,
  estVerrouPageOrdersActif,
  validerResumeCommercial,
  statutFactureAdminTelechargeable,
  proprietaireRefreshPourOnglet,
  demarrerOperationRefresh,
  operationRefreshEncoreActive,
  terminerOperationRefresh,
  libererRefreshHorsZone,
  refreshVisiblePourOnglet,
} from "./screens/admin/utils.js";

test("fusionnerCommandesClient fusionne sans doublon", () => {
  const precedentes = [{ id: "a" }, { id: "sans-id" }];
  const resultat = fusionnerCommandesClient(
    precedentes,
    [{ id: "a" }, { id: "b" }, null, undefined],
  );

  assert.deepEqual(resultat, [
    { id: "a" },
    { id: "sans-id" },
    { id: "b" },
  ]);
  assert.equal(precedentes.length, 2);
});

test("appliquerPageCommandesClient remplace la première page", () => {
  const resultat = appliquerPageCommandesClient({
    suite: false,
    precedentes: [{ id: "ancien" }],
    curseurActuel: "c1",
    ok: true,
    commandes: [{ id: "nouveau" }],
    nextCursor: "",
    message: "",
  });

  assert.deepEqual(resultat.commandes, [{ id: "nouveau" }]);
  assert.equal(resultat.curseur, null);
  assert.equal(resultat.erreurListe, "");
  assert.equal(resultat.erreurPage, "");
});

test("appliquerPageCommandesClient fusionne une page suivante", () => {
  const resultat = appliquerPageCommandesClient({
    suite: true,
    precedentes: [{ id: "a" }],
    curseurActuel: "c1",
    ok: true,
    commandes: [{ id: "a" }, { id: "b" }],
    nextCursor: "c2",
    message: "",
  });

  assert.deepEqual(resultat.commandes, [{ id: "a" }, { id: "b" }]);
  assert.equal(resultat.curseur, "c2");
});

test("échec de première page : liste vidée et erreur conservée", () => {
  const resultat = appliquerPageCommandesClient({
    suite: false,
    precedentes: [{ id: "a" }],
    curseurActuel: "c1",
    ok: false,
    commandes: [],
    nextCursor: null,
    message: "invalide",
  });

  assert.deepEqual(resultat.commandes, []);
  assert.equal(resultat.curseur, null);
  assert.equal(resultat.erreurListe, "invalide");
  assert.equal(resultat.erreurPage, "");
});

test("échec de page suivante : liste et curseur conservés", () => {
  const resultat = appliquerPageCommandesClient({
    suite: true,
    precedentes: [{ id: "a" }],
    curseurActuel: "c1",
    ok: false,
    commandes: [],
    nextCursor: null,
    message: "réseau",
  });

  assert.deepEqual(resultat.commandes, [{ id: "a" }]);
  assert.equal(resultat.curseur, "c1");
  assert.match(resultat.erreurPage, /réseau/);
  assert.equal(resultat.erreurListe, "");
});

test("verrou de pagination : un seul chargement simultané", () => {
  const verrou = { enCours: false };

  assert.equal(reserverChargementPage(verrou), true);
  assert.equal(verrou.enCours, true);
  assert.equal(reserverChargementPage(verrou), false);

  libererChargementPage(verrou);
  assert.equal(verrou.enCours, false);
  assert.equal(reserverChargementPage(verrou), true);
});

test("doitChargerCampagnesFlash détecte uniquement l'entrée dans la zone", () => {
  assert.equal(doitChargerCampagnesFlash("stats", "flash"), true);
  assert.equal(doitChargerCampagnesFlash("clients", "historique"), true);
  assert.equal(doitChargerCampagnesFlash("flash", "historique"), false);
  assert.equal(doitChargerCampagnesFlash("historique", "flash"), false);
  assert.equal(doitChargerCampagnesFlash("flash", "stats"), false);
});

test("campagneBrouillonNonPubliee exige les cinq conditions", () => {
  const payload = {
    published: false,
    status: "draft",
    campagne: {
      status: "draft",
      published: false,
      campaignId: "c1",
    },
  };

  assert.equal(campagneBrouillonNonPubliee(payload), true);
  assert.equal(
    campagneBrouillonNonPubliee({
      ...payload,
      campagne: { ...payload.campagne, campaignId: "  " },
    }),
    false,
  );
  assert.equal(
    campagneBrouillonNonPubliee({
      ...payload,
      campagne: { ...payload.campagne, published: true },
    }),
    false,
  );
  assert.equal(
    campagneBrouillonNonPubliee({
      ...payload,
      status: "active",
    }),
    false,
  );
});

test("prixFlashAcceptable valide les prix en centimes", () => {
  assert.equal(prixFlashAcceptable(149.98, 149.99), true);
  assert.equal(prixFlashAcceptable(149.99, 149.99), false);
  assert.equal(prixFlashAcceptable(0, 20), false);
  assert.equal(prixFlashAcceptable(10.001, 20), false);
  assert.equal(prixFlashAcceptable(Number.NaN, 20), false);
  assert.equal(prixFlashAcceptable(10, 0), false);
});

test("entierStrict accepte uniquement les chaînes entières sûres", () => {
  assert.equal(entierStrict("12"), 12);
  assert.equal(entierStrict(" 08 "), 8);
  assert.equal(entierStrict("12.5"), null);
  assert.equal(entierStrict(12), null);
  assert.equal(entierStrict("-1"), null);
  assert.equal(entierStrict("9007199254740992"), null);
});

test("nombrePrix accepte les décimales avec virgule ou point", () => {
  assert.equal(nombrePrix("12,5"), 12.5);
  assert.equal(nombrePrix("12.5"), 12.5);
  assert.equal(nombrePrix(".5"), null);
  assert.equal(nombrePrix("12."), null);
  assert.equal(nombrePrix("-1"), null);
  assert.equal(nombrePrix(12), null);
});

test("messageReponseApi combine message, code et statut", () => {
  assert.equal(
    messageReponseApi(
      { status: 409 },
      { error: "X", message: "occupé" },
      "secours",
    ),
    "occupé (409 X)",
  );
  assert.equal(
    messageReponseApi({ status: 401 }, { message: "Refusé" }, "secours"),
    "Refusé (401)",
  );
  assert.equal(
    messageReponseApi({ status: 503 }, {}, "Indisponible"),
    "Indisponible (503)",
  );
});

test("quantiteDisponibleFlash calcule le stock restant", () => {
  assert.equal(
    quantiteDisponibleFlash({
      quotaInitial: 5,
      quantiteReservee: 1,
      quantiteConsommee: 2,
    }),
    2,
  );
  assert.equal(quantiteDisponibleFlash({ quotaInitial: 2, quantiteReservee: 5 }), 0);
  assert.equal(quantiteDisponibleFlash({ quotaInitial: "x" }), "—");
});

test("brouillonFerme tient compte de la publication", () => {
  assert.equal(brouillonFerme({ status: "closed" }), true);
  assert.equal(brouillonFerme({ status: "closed", published: true }), false);
  assert.equal(brouillonFerme({ status: "draft" }), false);
});

test("instantCampagne accepte nombres, dates et timestamps", () => {
  assert.equal(instantCampagne(1000), 1000);
  assert.equal(instantCampagne("1970-01-01T00:00:01.000Z"), 1000);
  assert.equal(instantCampagne({ seconds: 1, nanoseconds: 5000000 }), 1005);
  assert.equal(instantCampagne({ _seconds: 1 }), 1000);
  assert.equal(instantCampagne("date invalide"), null);
  assert.equal(instantCampagne(null), null);
});

test("trierCampagnesHistorique trie sans muter la liste initiale", () => {
  const liste = [
    { campaignId: "b", createdAt: 1000 },
    { campaignId: "a", createdAt: 1000 },
    { campaignId: "c", createdAt: 2000 },
  ];

  const resultat = trierCampagnesHistorique(liste);

  assert.deepEqual(resultat.map((item) => item.campaignId), ["c", "a", "b"]);
  assert.equal(liste[0].campaignId, "b");
});

test("avertissementReconciliationPartielle décrit les erreurs", () => {
  const resultat = avertissementReconciliationPartielle({
    erreurs: [{ campaignId: "c1", code: "X", message: "échec" }],
  });

  assert.match(resultat, /c1 : X : échec/);
});

test("formaterResultatSyncProjections affiche les compteurs", () => {
  const resultat = formaterResultatSyncProjections({
    examinees: 3,
    creees: 1,
    actualisees: 1,
    inchangees: 1,
    ignorees: 0,
    erreurs: [],
  });

  assert.match(resultat, /Campagnes examinées : 3/);
  assert.match(resultat, /Projections créées : 1/);
  assert.match(resultat, /Campagnes ignorées : 0/);
});

test("prixOfficielContenance lit le catalogue réel", () => {
  assert.equal(
    prixOfficielContenance({ nom: "DUBAI OUD ROYAL" }, "100ml"),
    149.99,
  );
  assert.equal(prixOfficielContenance({ nom: "INCONNU" }, "100ml"), null);
});

test("génération active : les générations identiques sont acceptées", () => {
  assert.equal(estGenerationOrdersActive(3, 3), true);
});

test("ancienne génération rejetée", () => {
  assert.equal(estGenerationOrdersActive(2, 3), false);
});

test("chargement stats : ancienne génération après succès récent ignorée", () => {
  const effets = deciderEffetsChargementStats(1, 2, "succes");
  assert.equal(effets.appliquer, false);
  assert.equal(effets.ecrireStats, false);
  assert.equal(effets.ecrireErreur, false);
  assert.equal(effets.ecrireLoadingFalse, false);
});

test("chargement stats : ancienne génération après erreur récente ignorée", () => {
  const effets = deciderEffetsChargementStats(1, 2, "erreur");
  assert.equal(effets.appliquer, false);
  assert.equal(effets.ecrireStats, false);
  assert.equal(effets.ecrireErreur, false);
  assert.equal(effets.ecrireLoadingFalse, false);
});

test("chargement stats : génération courante en erreur conserve les KPI", () => {
  const effets = deciderEffetsChargementStats(3, 3, "erreur");
  assert.equal(effets.appliquer, true);
  assert.equal(effets.ecrireErreur, true);
  assert.equal(effets.ecrireStats, false);
  assert.equal(effets.ecrireLoadingFalse, false);
});

test("chargement stats : deux générations dans le désordre, seule la courante s'applique", () => {
  const generationCourante = 2;
  const reponseAncienne = deciderEffetsChargementStats(1, generationCourante, "succes");
  const reponseRecente = deciderEffetsChargementStats(2, generationCourante, "succes");
  const finallyAncien = deciderEffetsChargementStats(1, generationCourante, "finally");
  const finallyRecent = deciderEffetsChargementStats(2, generationCourante, "finally");

  assert.equal(reponseAncienne.ecrireStats, false);
  assert.equal(reponseAncienne.ecrireErreur, false);
  assert.equal(reponseRecente.ecrireStats, true);
  assert.equal(reponseRecente.ecrireErreur, true);
  assert.equal(finallyAncien.ecrireLoadingFalse, false);
  assert.equal(finallyRecent.ecrireLoadingFalse, true);
});

test("chargement stats : finally d'une génération périmée n'éteint pas le loading", () => {
  const effets = deciderEffetsChargementStats(4, 5, "finally");
  assert.equal(effets.appliquer, false);
  assert.equal(effets.ecrireLoadingFalse, false);
  assert.equal(effets.ecrireStats, false);
  assert.equal(effets.ecrireErreur, false);
});

test("verrou attendu accepté", () => {
  const verrou = { generation: 4 };
  assert.equal(estVerrouPageOrdersActif(4, 4, verrou, verrou), true);
});

test("verrou remplacé rejeté", () => {
  const verrouAttendu = { generation: 4 };
  const verrouRemplace = { generation: 4 };
  assert.equal(
    estVerrouPageOrdersActif(4, 4, verrouRemplace, verrouAttendu),
    false,
  );
});

test("génération périmée rejetée même si le verrou est identique", () => {
  const verrou = { generation: 4 };
  assert.equal(estVerrouPageOrdersActif(4, 5, verrou, verrou), false);
});

test("verrou null rejeté", () => {
  const verrouAttendu = { generation: 4 };
  assert.equal(estVerrouPageOrdersActif(4, 4, null, verrouAttendu), false);
});

const UID_RESUME = "uid-client-1";
const COMPTEURS_RESUME = [
  "commandesPayees",
  "commandesExpediees",
  "commandesLivrees",
  "commandesAnnulees",
  "commandesEnAttente",
  "totalCommandes",
];

function payloadResumeValide(extraSummary = {}) {
  return {
    success: true,
    userId: UID_RESUME,
    summary: {
      chiffreAffaires: 41.49,
      commandesPayees: 1,
      commandesExpediees: 1,
      commandesLivrees: 1,
      commandesAnnulees: 0,
      commandesEnAttente: 2,
      totalCommandes: 5,
      ...extraSummary,
    },
  };
}

test("résumé commercial valide est accepté sans transformation", () => {
  const data = payloadResumeValide();
  const resultat = validerResumeCommercial(data, UID_RESUME);

  assert.equal(resultat.ok, true);
  assert.equal(resultat.summary, data.summary);
  assert.equal(resultat.summary.chiffreAffaires, 41.49);
  assert.equal(resultat.summary.commandesPayees, 1);
  assert.equal(resultat.summary.totalCommandes, 5);
  assert.deepEqual(data, payloadResumeValide());
});

test("résumé commercial refusé si l'UID diffère", () => {
  assert.equal(validerResumeCommercial(payloadResumeValide(), "autre-uid").ok, false);
  assert.equal(
    validerResumeCommercial(
      { ...payloadResumeValide(), userId: "uid-client-1 " },
      UID_RESUME,
    ).ok,
    false,
  );
});

test("résumé commercial refusé si success est absent ou false", () => {
  const sansSuccess = payloadResumeValide();
  delete sansSuccess.success;
  assert.equal(validerResumeCommercial(sansSuccess, UID_RESUME).ok, false);
  assert.equal(
    validerResumeCommercial({ ...payloadResumeValide(), success: false }, UID_RESUME)
      .ok,
    false,
  );
  assert.equal(
    validerResumeCommercial({ ...payloadResumeValide(), success: "true" }, UID_RESUME)
      .ok,
    false,
  );
});

test("résumé commercial refusé si summary est absent", () => {
  const sansSummary = payloadResumeValide();
  delete sansSummary.summary;
  assert.equal(validerResumeCommercial(sansSummary, UID_RESUME).ok, false);
  assert.equal(
    validerResumeCommercial({ ...payloadResumeValide(), summary: null }, UID_RESUME)
      .ok,
    false,
  );
  assert.equal(
    validerResumeCommercial({ ...payloadResumeValide(), summary: [] }, UID_RESUME)
      .ok,
    false,
  );
});

test("chiffreAffaires négatif, NaN, chaîne ou null est refusé", () => {
  for (const valeur of [-0.01, Number.NaN, "41.49", null, undefined, Number.POSITIVE_INFINITY]) {
    assert.equal(
      validerResumeCommercial(payloadResumeValide({ chiffreAffaires: valeur }), UID_RESUME)
        .ok,
      false,
      `chiffreAffaires=${String(valeur)}`,
    );
  }
});

test("chaque compteur absent, négatif, décimal ou mal typé est refusé", () => {
  for (const compteur of COMPTEURS_RESUME) {
    const sansCompteur = payloadResumeValide();
    delete sansCompteur.summary[compteur];
    assert.equal(
      validerResumeCommercial(sansCompteur, UID_RESUME).ok,
      false,
      `${compteur} absent`,
    );

    for (const valeur of [-1, 1.5, "1", null, true, undefined]) {
      assert.equal(
        validerResumeCommercial(payloadResumeValide({ [compteur]: valeur }), UID_RESUME)
          .ok,
        false,
        `${compteur}=${String(valeur)}`,
      );
    }
  }
});

test("zéro est valide pour le chiffre d'affaires et tous les compteurs", () => {
  const data = payloadResumeValide({
    chiffreAffaires: 0,
    commandesPayees: 0,
    commandesExpediees: 0,
    commandesLivrees: 0,
    commandesAnnulees: 0,
    commandesEnAttente: 0,
    totalCommandes: 0,
  });
  const resultat = validerResumeCommercial(data, UID_RESUME);

  assert.equal(resultat.ok, true);
  assert.equal(resultat.summary.chiffreAffaires, 0);
  for (const compteur of COMPTEURS_RESUME) {
    assert.equal(resultat.summary[compteur], 0);
  }
});

test("statuts PDF admin autorisés : payée, expédiée, livrée", () => {
  assert.equal(statutFactureAdminTelechargeable("payée"), true);
  assert.equal(statutFactureAdminTelechargeable("expédiée"), true);
  assert.equal(statutFactureAdminTelechargeable("livrée"), true);
});

test("statuts PDF admin refusés : attente, annulée, inconnu, casse et sous-chaîne pay", () => {
  assert.equal(statutFactureAdminTelechargeable("en_attente"), false);
  assert.equal(statutFactureAdminTelechargeable("annulée"), false);
  assert.equal(statutFactureAdminTelechargeable("inconnu"), false);
  assert.equal(statutFactureAdminTelechargeable("Payée"), false);
  assert.equal(statutFactureAdminTelechargeable("PAYÉE"), false);
  assert.equal(statutFactureAdminTelechargeable("payee"), false);
  assert.equal(statutFactureAdminTelechargeable("pay"), false);
  assert.equal(statutFactureAdminTelechargeable("paid"), false);
  assert.equal(statutFactureAdminTelechargeable("commande payée"), false);
});

test("proprietaireRefreshPourOnglet isole les onglets et partage flash-zone", () => {
  assert.equal(proprietaireRefreshPourOnglet("stats"), "stats");
  assert.equal(proprietaireRefreshPourOnglet("orders"), "orders");
  assert.equal(proprietaireRefreshPourOnglet("clients"), "clients");
  assert.equal(proprietaireRefreshPourOnglet("promos"), "promos");
  assert.equal(proprietaireRefreshPourOnglet("produits"), "produits");
  assert.equal(proprietaireRefreshPourOnglet("flash"), "flash-zone");
  assert.equal(proprietaireRefreshPourOnglet("historique"), "flash-zone");
  assert.equal(proprietaireRefreshPourOnglet("inconnu"), null);
});

test("refreshVisiblePourOnglet n'affiche le spinner que pour le propriétaire actif", () => {
  const stats = demarrerOperationRefresh(1, "stats");
  assert.equal(refreshVisiblePourOnglet(stats, "stats"), true);
  assert.equal(refreshVisiblePourOnglet(stats, "orders"), false);
  assert.equal(refreshVisiblePourOnglet(stats, "clients"), false);

  const flash = demarrerOperationRefresh(2, "flash-zone");
  assert.equal(refreshVisiblePourOnglet(flash, "flash"), true);
  assert.equal(refreshVisiblePourOnglet(flash, "historique"), true);
  assert.equal(refreshVisiblePourOnglet(flash, "stats"), false);
});

test("terminerOperationRefresh exige le même identifiant", () => {
  const actif = demarrerOperationRefresh(4, "orders");
  const ignore = terminerOperationRefresh(actif, 3);
  assert.equal(ignore, actif);
  assert.equal(operationRefreshEncoreActive(ignore, 4), true);

  const termine = terminerOperationRefresh(actif, 4);
  assert.equal(termine.proprietaire, null);
  assert.equal(termine.identifiant, 4);
  assert.equal(operationRefreshEncoreActive(termine, 4), false);
});

test("une opération plus récente du même onglet n'est pas éteinte par l'ancienne", () => {
  const premiere = demarrerOperationRefresh(1, "clients");
  const seconde = demarrerOperationRefresh(2, "clients");
  const apresFinTardive = terminerOperationRefresh(seconde, premiere.identifiant);
  assert.equal(apresFinTardive, seconde);
  assert.equal(refreshVisiblePourOnglet(apresFinTardive, "clients"), true);

  const apresFinCourante = terminerOperationRefresh(seconde, 2);
  assert.equal(refreshVisiblePourOnglet(apresFinCourante, "clients"), false);
});

test("libererRefreshHorsZone conserve flash-zone et invalide hors zone", () => {
  const flash = demarrerOperationRefresh(7, "flash-zone");
  assert.equal(libererRefreshHorsZone(flash, "historique", 8), flash);
  assert.equal(libererRefreshHorsZone(flash, "flash", 8), flash);

  const horsZone = libererRefreshHorsZone(flash, "stats", 8);
  assert.equal(horsZone.proprietaire, null);
  assert.equal(horsZone.identifiant, 8);
  assert.equal(operationRefreshEncoreActive(horsZone, 7), false);
  assert.equal(refreshVisiblePourOnglet(horsZone, "stats"), false);

  const stats = demarrerOperationRefresh(9, "stats");
  const versOrders = libererRefreshHorsZone(stats, "orders", 10);
  assert.equal(versOrders.proprietaire, null);
  assert.equal(versOrders.identifiant, 10);
  const versClients = libererRefreshHorsZone(stats, "clients", 11);
  assert.equal(versClients.proprietaire, null);
  assert.equal(terminerOperationRefresh(versOrders, 9), versOrders);
});

test("un chargement sans identifiant actif ne peut pas éteindre le spinner", () => {
  const actif = demarrerOperationRefresh(5, "produits");
  assert.equal(terminerOperationRefresh(actif, 0), actif);
  assert.equal(terminerOperationRefresh(actif, undefined), actif);
  assert.equal(refreshVisiblePourOnglet(actif, "produits"), true);
});
