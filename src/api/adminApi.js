// src/api/adminApi.js
// Client API centralisé pour les appels admin.
// Gère : cache token, 401, 403, 5xx, logging.

import * as FileSystem from "expo-file-system/legacy";
import { auth } from "../firebaseConfig";
import { API_BASE_URL } from "../runtimeConfig";

const API_URL = API_BASE_URL;

// Cache du token : on garde le token et son expiration.
// Firebase ID tokens vivent 1h. On refresh à J-5 min.
let cachedToken = null;
let cachedTokenExpiresAt = 0;
let cachedUid = null;

const TOKEN_REFRESH_MARGIN_MS = 5 * 60 * 1000;

/**
 * Récupère un ID token admin valide.
 * - Si le token en cache est encore valide (avec marge), on le retourne.
 * - Sinon, on force un refresh via getIdTokenResult(true).
 * - Vérifie que le claim admin === true.
 * @returns {Promise<string>} L'ID token
 * @throws {Error} Si pas de compte connecté ou pas admin
 */
export async function getAdminToken() {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error("Aucun compte Firebase connecté.");
  }

  const now = Date.now();

  if (
    cachedToken &&
    cachedUid === currentUser.uid &&
    now < cachedTokenExpiresAt - TOKEN_REFRESH_MARGIN_MS
  ) {
    return cachedToken;
  }

    const tokenResult = await currentUser.getIdTokenResult(true);

  if (tokenResult.claims.admin !== true) {
    cachedToken = null;
    cachedTokenExpiresAt = 0;
    cachedUid = null;
    throw new Error("Accès refusé : compte non administrateur.");
  }

  cachedToken = tokenResult.token;
  cachedUid = currentUser.uid;
  cachedTokenExpiresAt = new Date(tokenResult.expirationTime).getTime();

  return cachedToken;

}

/**
 * Vide le cache de token. À appeler après un 401 (session expirée)
 * ou après un logout.
 */
export function clearAdminTokenCache() {
  cachedToken = null;
  cachedTokenExpiresAt = 0;
  cachedUid = null;
}

/**
 * Effectue un appel API admin.
 * @param {string} path - Le chemin (ex: "/admin/users")
 * @param {Object} [options] - Options fetch (method, body, headers...)
 * @param {Object} [fetchOptions] - Options supplémentaires : { retryOn5xx: true }
 * @returns {Promise<{ ok: boolean, status: number, data: any }>}
 * @throws {Error} Sur 401, 403, ou autre erreur non gérée
 */
export async function adminFetch(path, options = {}, fetchOptions = {}) {
  const token = await getAdminToken();

  const url = path.startsWith("http") ? path : `${API_URL}${path}`;

  const finalOptions = {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  };

  let response;
  try {
    response = await fetch(url, finalOptions);
  } catch (networkError) {
    throw new Error(
      `Erreur réseau : ${networkError.message || "impossible de joindre le serveur"}`,
    );
  }

  if (response.status === 401) {
    clearAdminTokenCache();
    const data = await response.json().catch(() => ({}));
    const error = new Error(
      data.error || "Session expirée. Reconnectez-vous.",
    );
    error.code = "SESSION_EXPIRED";
    throw error;
  }

  if (response.status === 403) {
    clearAdminTokenCache();
    const data = await response.json().catch(() => ({}));
    const error = new Error(data.error || "Accès administrateur refusé.");
    error.code = "ACCESS_DENIED";
    throw error;
  }

  if (
    response.status >= 500 &&
    fetchOptions.retryOn5xx !== false &&
    !options._retried
  ) {
    await new Promise((r) => setTimeout(r, 1000));
    return adminFetch(path, { ...options, _retried: true }, fetchOptions);
  }

  let data = null;
  try {
    data = await response.json();
  } catch (_) {
    data = null;
  }

  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}

/**
 * Wrapper qui lance une erreur si la réponse n'est pas OK.
 * Utile pour les appels qui doivent réussir.
 */
export async function adminFetchOrThrow(path, options = {}, fetchOptions = {}) {
  const { ok, status, data } = await adminFetch(path, options, fetchOptions);
  if (!ok) {
    const error = new Error(
      data?.error || data?.message || `Erreur API (${status})`,
    );
    error.status = status;
    error.data = data;
    throw error;
  }
  return data;
}

function extraireTexteErreur(valeur) {
  return typeof valeur === "string" && valeur.trim() ? valeur.trim() : "";
}

function normaliserDestinationLocale(destinationUri) {
  if (typeof destinationUri !== "string") return "";
  return destinationUri.trim();
}

function estDestinationLocaleValide(destination) {
  return Boolean(destination) && destination.toLowerCase().startsWith("file://");
}

function uriCreeeParTelechargement(telechargement) {
  if (typeof telechargement?.uri !== "string") return "";
  return telechargement.uri.trim();
}

async function supprimerFichierTemporaire(uri) {
  if (!uri) return;
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch (_) {
    // Nettoyage best-effort : l'erreur métier ou réseau prime.
  }
}

async function lireCorpsErreurTelechargement(uri) {
  if (!uri) return {};
  try {
    const texte = await FileSystem.readAsStringAsync(uri);
    const data = JSON.parse(texte);
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    return data;
  } catch (_) {
    return {};
  }
}

async function destinationDejaPresente(destination) {
  try {
    const informations = await FileSystem.getInfoAsync(destination);
    return informations.exists === true;
  } catch (_) {
    const error = new Error("Destination de téléchargement invalide.");
    throw error;
  }
}

async function nettoyerFichierCreeParCetteTentative(uriConnue) {
  if (!uriConnue) return;
  await supprimerFichierTemporaire(uriConnue);
}

function creerErreurTelechargement(status, data) {
  const codeJson = extraireTexteErreur(data?.code);
  const messageJson = extraireTexteErreur(data?.message);
  const erreurJson = extraireTexteErreur(data?.error);
  let code = codeJson || erreurJson;
  let message = messageJson || erreurJson;

  if (status === 401) {
    if (!code) code = "SESSION_EXPIRED";
    if (!message) message = "Session expirée. Reconnectez-vous.";
  } else if (status === 403) {
    if (!code) code = "ACCESS_DENIED";
    if (!message) message = "Accès administrateur refusé.";
  } else if (!message) {
    message = `Erreur de téléchargement (${status})`;
  }

  const error = new Error(message);
  error.status = status;
  error.code = code || `HTTP_${status}`;
  error.data = data && typeof data === "object" ? data : null;
  return error;
}

/**
 * Télécharge un fichier binaire (PDF) avec le token administrateur.
 * N'utilise pas adminFetch : le corps n'est jamais parsé en JSON sur succès.
 * La destination doit être une URI locale unique, propre à cette tentative.
 * @param {string} path - Le chemin (ex: "/admin/factures/:id/telecharger")
 * @param {string} destinationUri - URI locale unique de destination
 * @returns {Promise<{ ok: true, status: number, uri: string, headers: any }>}
 * @throws {Error} Erreur avec status, code et message (401/403 invalident le cache)
 */
export async function adminTelechargerFichier(path, destinationUri) {
  const destination = normaliserDestinationLocale(destinationUri);
  if (!estDestinationLocaleValide(destination)) {
    throw new Error("Destination de téléchargement invalide.");
  }
  if (await destinationDejaPresente(destination)) {
    throw new Error("Destination de téléchargement déjà utilisée.");
  }

  const token = await getAdminToken();
  const url = path.startsWith("http") ? path : `${API_URL}${path}`;
  let fichierCreeParCetteTentative = null;

  try {
    const telechargement = await FileSystem.downloadAsync(url, destination, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/pdf",
      },
    });
    fichierCreeParCetteTentative = uriCreeeParTelechargement(telechargement);
    const status = Number(telechargement.status);

    if (status >= 200 && status < 300) {
      return {
        ok: true,
        status,
        uri: telechargement.uri,
        headers: telechargement.headers,
      };
    }

    const data = await lireCorpsErreurTelechargement(
      fichierCreeParCetteTentative,
    );
    const uriASupprimer = fichierCreeParCetteTentative;
    fichierCreeParCetteTentative = null;
    await nettoyerFichierCreeParCetteTentative(uriASupprimer);
    if (status === 401 || status === 403) {
      clearAdminTokenCache();
    }
    throw creerErreurTelechargement(status, data);
  } catch (err) {
    if (Number.isInteger(err?.status)) {
      throw err;
    }
    await nettoyerFichierCreeParCetteTentative(fichierCreeParCetteTentative);
    throw new Error(
      `Erreur réseau : ${err?.message || "impossible de joindre le serveur"}`,
    );
  }
}
