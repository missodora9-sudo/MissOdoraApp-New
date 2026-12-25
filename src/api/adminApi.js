// src/api/adminApi.js
// Client API centralisé pour les appels admin.
// Gère : cache token, 401, 403, 5xx, logging.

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