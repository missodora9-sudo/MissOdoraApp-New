// context/AuthContext.js
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  CLES_SESSION_A_SUPPRIMER,
  classerReponseSuppressionCompte,
  classerStatutConsultation,
  deciderApresStatut,
  effacerSecretConsultation,
  lireSecretConsultation,
  memoriserSecretConsultation,
} from "../utils/resultatSuppressionCompte";
import { auth, db } from "../src/firebaseConfig";
import { API_BASE_URL } from "../src/runtimeConfig";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail as firebaseSendPasswordResetEmail,
  GoogleAuthProvider,
  AppleAuthProvider,
  signInWithCredential,
  deleteUser,
  reauthenticateWithCredential,
  EmailAuthProvider,
  updatePassword,
} from "firebase/auth";
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  serverTimestamp,
  deleteDoc,
  runTransaction,
} from "firebase/firestore";

const AuthContext = createContext();
const SERVER_URL = API_BASE_URL;
// Vérifie que l'adresse actuelle est bien celle qui a été validée
const isContactEmailVerified = (profile) => {
  const email = String(profile?.email || "")
    .trim()
    .toLowerCase();
  const verifiedEmail = String(profile?.verifiedContactEmail || "")
    .trim()
    .toLowerCase();

  return (
    profile?.emailContactVerified === true &&
    email !== "" &&
    email === verifiedEmail
  );
};

// Un invité local n'est jamais un compte Firebase.
const isValidGuestProfile = (profile) =>
  profile?.isGuest === true && String(profile?.uid || "").startsWith("guest_");

const PROFILE_MERGE_PATHS = [
  "prenom",
  "nom",
  "telephone",
  "avatar",
  "email",
  "emailContactVerified",
  "verifiedContactEmail",
  "emailContactVerifiedAt",
  "adresse.adresse",
  "adresse.ville",
  "adresse.codePostal",
];

const EMAIL_RELATED_PATHS = new Set([
  "email",
  "emailContactVerified",
  "verifiedContactEmail",
  "emailContactVerifiedAt",
]);

const readProfilePath = (profile, path) => {
  if (!profile || typeof profile !== "object") return undefined;
  if (!path.includes(".")) return profile[path];
  const [head, tail] = path.split(".");
  const nested = profile[head];
  if (!nested || typeof nested !== "object" || Array.isArray(nested))
    return undefined;
  return nested[tail];
};

const writeProfilePath = (profile, path, value) => {
  if (!path.includes(".")) {
    profile[path] = value;
    return;
  }
  const [head, tail] = path.split(".");
  if (
    !profile[head] ||
    typeof profile[head] !== "object" ||
    Array.isArray(profile[head])
  ) {
    profile[head] = {};
  }
  profile[head] = { ...profile[head], [tail]: value };
};

const sameProfileValue = (left, right) => {
  if (Object.is(left, right)) return true;
  if (left == null || right == null) return left == null && right == null;
  if (typeof left === "object" && typeof right === "object") {
    const leftTime =
      left.seconds ??
      (typeof left.toMillis === "function"
        ? left.toMillis()
        : left.getTime?.());
    const rightTime =
      right.seconds ??
      (typeof right.toMillis === "function"
        ? right.toMillis()
        : right.getTime?.());
    if (leftTime != null && rightTime != null) return leftTime === rightTime;
  }
  return false;
};

const normalizeContactEmail = (value) =>
  String(value || "")
    .trim()
    .toLowerCase();

const copyAdresse = (source) => {
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    return { adresse: "", ville: "", codePostal: "" };
  }
  return { ...source };
};
AuthContext.displayName = "AuthContext";
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);
  const guestLoginInProgressRef = useRef(false);
  const loginInProgressRef = useRef(false);
  const userRef = useRef(null);
  const fieldRequestRef = useRef({});
  const fieldEpochRef = useRef({});
  const fieldInFlightRef = useRef(null);
  const fieldWriteChainRef = useRef({});
  const publishedProfileRef = useRef(null);
  const profileEpochRef = useRef(0);
  const userDataChainRef = useRef(Promise.resolve());
  const sessionGenerationRef = useRef(0);
  const guestSessionRef = useRef(null);

  const enregistrerAutorisationMigrationInvitee = async (
    guestProfile,
    targetUid,
    generation = sessionGenerationRef.current,
  ) => {
    const key = "@guest_order_migration";

    if (!isValidGuestProfile(guestProfile) || !targetUid) {
      return;
    }

    try {
      await AsyncStorage.setItem(
        key,
        JSON.stringify({
          guestUid: String(guestProfile.uid),
          targetUid: String(targetUid),
        }),
      );
    } catch (storageError) {
      const migrationError = new Error(
        "Connexion annulée : autorisation de migration des commandes invitées impossible.",
      );
      migrationError.code = "GUEST_MIGRATION_AUTHORIZATION_FAILED";
      migrationError.cause = storageError;


      try {
        if (auth.currentUser?.uid === String(targetUid)) {
          await signOut(auth);
        }

        if (auth.currentUser) {
          throw new Error(
            "La session Firebase reste active après l'échec de migration.",
          );
        }

        if (sessionGenerationRef.current !== generation) {
          throw new Error(
            "La session a changé : restauration invitée impossible.",
          );
        }

        await restoreLiveProfile(guestProfile, generation);
      } catch (recoveryError) {
        migrationError.recoveryError = recoveryError;
      }

      throw migrationError;
    }
  };
  const adoptedSessionUidRef = useRef(undefined);
  const sessionTransitionDepthRef = useRef(0);
  const applySameUidServerProfileRef = useRef(null);

  const beginSessionTransition = () => {
    sessionTransitionDepthRef.current += 1;
    loginInProgressRef.current = true;
  };

  const endSessionTransition = () => {
    sessionTransitionDepthRef.current = Math.max(
      0,
      sessionTransitionDepthRef.current - 1,
    );
    loginInProgressRef.current = sessionTransitionDepthRef.current > 0;
  };

  const reserveFieldRequest = (path, options = {}) => {
    const key = String(path ?? "").trim();
    if (!key) {
      throw new Error("Chemin de profil manquant.");
    }
    const requestId = (fieldRequestRef.current[key] || 0) + 1;
    fieldRequestRef.current[key] = requestId;
    if (key === "email" && options.emailChange === true) {
      fieldInFlightRef.current = requestId;
    }
    return requestId;
  };

  const releaseEmailChangeRequest = (emailRequestId) => {
    if (emailRequestId != null && fieldInFlightRef.current === emailRequestId) {
      fieldInFlightRef.current = null;
    }
  };

  const enqueueFieldsWrite = (paths, write) => {
    if (!Array.isArray(paths) || paths.length === 0) {
      throw new Error("Chemin de profil manquant.");
    }
    if (typeof write !== "function") {
      throw new Error("Écriture de profil manquante.");
    }

    const keys = [];
    const seen = new Set();
    for (const path of paths) {
      const key = String(path ?? "").trim();
      if (!key) {
        throw new Error("Chemin de profil manquant.");
      }
      if (seen.has(key)) continue;
      seen.add(key);
      keys.push(key);
    }

    const predecessors = keys.map(
      (key) => fieldWriteChainRef.current[key] || Promise.resolve(),
    );
    let releaseBarrier;
    const barrier = new Promise((resolve) => {
      releaseBarrier = resolve;
    });
    for (const key of keys) {
      fieldWriteChainRef.current[key] = barrier;
    }

    return (async () => {
      try {
        await Promise.all(predecessors);
        return await write();
      } finally {
        releaseBarrier();
      }
    })();
  };

  const enqueueFieldWrite = (path, write) => enqueueFieldsWrite([path], write);

  const enqueueUserDataWrite = (write) => {
    if (typeof write !== "function") {
      throw new Error("Écriture de session manquante.");
    }
    const previous = userDataChainRef.current || Promise.resolve();
    const run = previous.then(
      () => write(),
      () => write(),
    );
    userDataChainRef.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };

  const syncPublishedProfile = (profile, sessionGeneration) => {
    if (sessionGeneration !== sessionGenerationRef.current) {
      return publishedProfileRef.current;
    }

    if (!profile || typeof profile !== "object") {
      return publishedProfileRef.current;
    }

    const copyProfile = (source, overrides) => {
      const published = { ...source, ...overrides };
      if (
        source.adresse != null &&
        typeof source.adresse === "object" &&
        !Array.isArray(source.adresse)
      ) {
        published.adresse = { ...source.adresse };
      }
      return published;
    };

    const uid = typeof profile.uid === "string" ? profile.uid : "";
    const guestAttempt = profile.isGuest === true || uid.startsWith("guest_");

    if (guestAttempt) {
      const activeGuest = guestSessionRef.current;
      if (
        !isValidGuestProfile(profile) ||
        auth.currentUser ||
        !activeGuest ||
        activeGuest.uid !== profile.uid
      ) {
        return publishedProfileRef.current;
      }
      publishedProfileRef.current = copyProfile(profile);
      return publishedProfileRef.current;
    }

    const currentUid = auth.currentUser?.uid ?? null;
    if (!uid || !currentUid || uid !== currentUid || profile.isGuest === true) {
      return publishedProfileRef.current;
    }

    publishedProfileRef.current = copyProfile(profile, { isGuest: false });
    return publishedProfileRef.current;
  };

  const invalidatePublishedProfile = () => {
    sessionGenerationRef.current += 1;
    publishedProfileRef.current = null;
    return sessionGenerationRef.current;
  };

  const advanceProfileEpoch = (publishedPaths, emailRequestId) => {
    const seen = new Set();
    const keys = [];
    if (Array.isArray(publishedPaths)) {
      for (const path of publishedPaths) {
        const key = String(path ?? "").trim();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        keys.push(key);
      }
    }
    if (keys.length === 0) {
      return profileEpochRef.current;
    }
    for (const key of keys) {
      fieldEpochRef.current[key] = (fieldEpochRef.current[key] || 0) + 1;
    }
    if (
      emailRequestId != null &&
      keys.includes("email") &&
      fieldInFlightRef.current === emailRequestId
    ) {
      fieldInFlightRef.current = null;
    }
    profileEpochRef.current += 1;
    return profileEpochRef.current;
  };

  const captureProfileForUid = (uid) => {
    if (!uid) return null;
    const candidates = [publishedProfileRef.current, userRef.current, user];
    for (const candidate of candidates) {
      if (candidate && typeof candidate === "object" && candidate.uid === uid) {
        return candidate;
      }
    }
    return null;
  };

  const isRealAccountProfile = (profile, uid) =>
    !!profile &&
    profile.uid === uid &&
    profile.isGuest !== true &&
    !String(profile.uid || "").startsWith("guest_");

  const persistSessionProfile = (profile, generation, required) =>
    enqueueUserDataWrite(async () => {
      if (sessionGenerationRef.current !== generation) {
        if (required) {
          throw new Error(
            "La session a changé pendant l'enregistrement local.",
          );
        }
        return;
      }
      const guest = isValidGuestProfile(profile);
      if (guest) {
        if (auth.currentUser || guestSessionRef.current?.uid !== profile.uid) {
          if (required) {
            throw new Error("La session invitée n'est plus active.");
          }
          return;
        }
      } else if (auth.currentUser?.uid !== profile.uid) {
        if (required) {
          throw new Error("Le compte Firebase ne correspond plus au profil.");
        }
        return;
      }
      try {
        await AsyncStorage.setItem("@user_data", JSON.stringify(profile));
      } catch (error) {
        if (required) throw error;
        if (__DEV__) console.log("Erreur sauvegarde user AsyncStorage:", error);
      }
    });

  const restoreLiveProfile = async (profile, generation) => {
    if (!profile || typeof profile !== "object" || !profile.uid) {
      throw new Error("Restauration du profil impossible.");
    }
    const uid = profile.uid;
    const guest = isValidGuestProfile(profile);
    if (guest) {
      if (auth.currentUser) {
        throw new Error("Restauration du profil impossible.");
      }
      guestSessionRef.current = profile;
    } else if (
      auth.currentUser?.uid !== uid ||
      !isRealAccountProfile(profile, uid)
    ) {
      throw new Error("Restauration du profil impossible.");
    } else {
      guestSessionRef.current = null;
    }

    const published = syncPublishedProfile(profile, generation);
    if (!published || published.uid !== uid) {
      throw new Error("Restauration du profil impossible.");
    }
    userRef.current = published;
    setUser(published);
    setIsGuest(guest);
    adoptedSessionUidRef.current = uid;
    await persistSessionProfile(published, generation, true);
    return published;
  };

  const restoreRealSession = async (uid, snapshot, generation) => {
    if (!uid || auth.currentUser?.uid !== uid) return;
    let profile = isRealAccountProfile(snapshot, uid) ? snapshot : null;
    if (!profile) {
      const userDoc = await getDoc(doc(db, "users", uid));
      if (
        sessionGenerationRef.current !== generation ||
        auth.currentUser?.uid !== uid
      ) {
        return;
      }
      if (!userDoc.exists()) return;
      profile = { uid, ...userDoc.data(), isGuest: false };
    }
    await restoreLiveProfile(profile, generation);
  };

  const publishRealSession = async (userData, generation) => {
    if (
      sessionGenerationRef.current !== generation ||
      !isRealAccountProfile(userData, userData?.uid) ||
      auth.currentUser?.uid !== userData.uid
    ) {
      throw new Error("La session a changé pendant la connexion.");
    }
    guestSessionRef.current = null;
    const published = syncPublishedProfile(userData, generation);
    if (!published || published.uid !== userData.uid) {
      throw new Error("Publication de la session impossible.");
    }
    userRef.current = published;
    setUser(published);
    setIsGuest(false);
    adoptedSessionUidRef.current = published.uid;
    await persistSessionProfile(published, generation, false);
    return published;
  };

  const sessionStillActive = (generation, uid) =>
    sessionGenerationRef.current === generation &&
    (auth.currentUser?.uid ?? null) === uid;

  const captureFieldSnapshots = () => {
    const inFlight = fieldInFlightRef.current;
    const snapshots = {};
    for (const path of PROFILE_MERGE_PATHS) {
      snapshots[path] = {
        request: fieldRequestRef.current[path] || 0,
        epoch: fieldEpochRef.current[path] || 0,
        inFlight,
      };
    }
    return snapshots;
  };

  const fieldStillStable = (path, snapshot) => {
    if (!snapshot) return false;
    if ((fieldRequestRef.current[path] || 0) !== snapshot.request) return false;
    if ((fieldEpochRef.current[path] || 0) !== snapshot.epoch) return false;
    if (
      EMAIL_RELATED_PATHS.has(path) &&
      (snapshot.inFlight != null || fieldInFlightRef.current != null)
    ) {
      return false;
    }
    return true;
  };

  const applySameUidServerProfile = (
    serverProfile,
    snapshots,
    generation,
    uid,
  ) => {
    if (!sessionStillActive(generation, uid)) return null;
    if (
      !serverProfile ||
      serverProfile.uid !== uid ||
      serverProfile.isGuest === true
    )
      return null;

    const published =
      publishedProfileRef.current?.uid === uid
        ? publishedProfileRef.current
        : null;
    const localProfile =
      !published && userRef.current?.uid === uid ? userRef.current : null;
    const baseProfile = published || localProfile || serverProfile;
    const merged = {
      ...baseProfile,
      uid,
      isGuest: false,
      adresse: copyAdresse(baseProfile.adresse),
    };

    let changed = !published;
    for (const path of PROFILE_MERGE_PATHS) {
      const stable = fieldStillStable(path, snapshots?.[path]);
      const emailStable = fieldStillStable("email", snapshots?.email);
      if (!stable) {
        if (!published && localProfile) {
          writeProfilePath(merged, path, readProfilePath(localProfile, path));
        }
        continue;
      }
      if (EMAIL_RELATED_PATHS.has(path) && path !== "email" && !emailStable) {
        continue;
      }
      if (path !== "email" && EMAIL_RELATED_PATHS.has(path)) {
        const serverEmail = normalizeContactEmail(
          readProfilePath(serverProfile, "email"),
        );
        const keptEmail = normalizeContactEmail(
          readProfilePath(merged, "email"),
        );
        const verifiedEmail = normalizeContactEmail(
          readProfilePath(serverProfile, "verifiedContactEmail"),
        );
        if (
          serverEmail !== keptEmail ||
          (verifiedEmail && verifiedEmail !== keptEmail)
        ) {
          continue;
        }
      }
      const serverValue = readProfilePath(serverProfile, path);
      if (!sameProfileValue(readProfilePath(merged, path), serverValue)) {
        writeProfilePath(merged, path, serverValue);
        changed = true;
      }
    }

    if (!sessionStillActive(generation, uid)) return null;
    if (!changed && published) {
      return { profile: published, wrote: false };
    }

    const stored = syncPublishedProfile(merged, generation);
    if (!stored || stored.uid !== uid || !sessionStillActive(generation, uid))
      return null;
    userRef.current = stored;
    setUser(stored);
    setIsGuest(false);
    return { profile: stored, wrote: true };
  };
  applySameUidServerProfileRef.current = applySameUidServerProfile;

  // Un compte réel doit vérifier son adresse avant de poursuivre
  const emailVerificationRequired = Boolean(
    user && !user.isGuest && !isContactEmailVerified(user),
  );

  // ✅ État pour gérer la redirection après inscription
  const [redirectAfterLogin, setRedirectAfterLogin] = useState(null); // null ou 'Paiement'
  const [pendingCommande, setPendingCommande] = useState(null);

  // 🎬 État pour la vidéo de bienvenue (affichée après connexion)
  const [showLoginVideo, setShowLoginVideo] = useState(false);

  const triggerLoginVideo = () => {
    if (__DEV__) console.log("🎬 Vidéo de bienvenue déclenchée");
    setShowLoginVideo(true);
  };

  const dismissLoginVideo = () => {
    if (__DEV__) console.log("🎬 Vidéo de bienvenue fermée");
    setShowLoginVideo(false);
  };

  // 🔄 Recharger le profil utilisateur depuis Firestore
  const refreshUserProfile = React.useCallback(async () => {
    const generation = sessionGenerationRef.current;
    const firebaseUser = auth.currentUser;

    if (!firebaseUser) {
      throw new Error("Aucun utilisateur connecté.");
    }

    const uid = firebaseUser.uid;
    const snapshots = captureFieldSnapshots();

    const userDoc = await getDoc(doc(db, "users", uid));

    if (!sessionStillActive(generation, uid)) {
      throw new Error("La session a changé pendant l'actualisation.");
    }

    if (!userDoc.exists()) {
      throw new Error("Profil utilisateur introuvable.");
    }

    const serverProfile = {
      uid,
      ...userDoc.data(),
      isGuest: false,
    };
    const applied = applySameUidServerProfileRef.current?.(
      serverProfile,
      snapshots,
      generation,
      uid,
    );

    if (!applied || !sessionStillActive(generation, uid)) {
      throw new Error("La session a changé pendant l'actualisation.");
    }

    if (applied.wrote) {
      try {
        await persistSessionProfile(applied.profile, generation, true);
      } catch (persistError) {
        if (!sessionStillActive(generation, uid)) {
          throw persistError;
        }
        if (__DEV__)
          console.warn("Erreur sauvegarde user AsyncStorage:", persistError);
      }
    }

    if (!sessionStillActive(generation, uid)) {
      throw new Error("La session a changé pendant l'actualisation.");
    }

    if (__DEV__)
      console.log(
        "🔄 Statut de vérification rechargé :",
        isContactEmailVerified(applied.profile),
      );

    return applied.profile;
  }, []);

  // 🔹 Nettoyer toutes les commandes invité
  const clearGuestCommands = async () => {
    try {
      await AsyncStorage.removeItem("@app_commandes");
      if (__DEV__) console.log("🧹 Toutes les commandes invité effacées");
      return { success: true };
    } catch (error) {
      if (__DEV__) console.log("Erreur nettoyage commandes invité:", error);
      return { success: false, error };
    }
  };

  // 🔹 Retirer une commande spécifique après paiement
  const removeGuestOrder = async (orderId) => {
    if (!isGuest) return { success: false, error: "Utilisateur non invité" };
    try {
      const storedCommands = await AsyncStorage.getItem("@app_commandes");
      if (!storedCommands)
        return { success: true, message: "Aucune commande à nettoyer" };
      let commands = JSON.parse(storedCommands);
      const initialLength = commands.length;
      commands = commands.filter((cmd) => cmd.id !== orderId);
      if (commands.length < initialLength) {
        await AsyncStorage.setItem("@app_commandes", JSON.stringify(commands));
        if (__DEV__)
          console.log(`✅ Commande ${orderId} retirée après paiement`);
        return {
          success: true,
          message: `Commande ${orderId} retirée`,
          remainingOrders: commands.length,
        };
      }
      return {
        success: true,
        message: "Commande non trouvée",
        remainingOrders: commands.length,
      };
    } catch (error) {
      if (__DEV__)
        console.log("Erreur lors du retrait de la commande payée:", error);
      return { success: false, error };
    }
  };

  const markGuestOrderAsPaid = async (orderId) => removeGuestOrder(orderId);

  // 🔹 Sync userRef avec user
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // 🔹 Précharger uniquement un invité local. Un compte réel attend Firebase.
  useEffect(() => {
    const bootstrapAsync = async () => {
      try {
        const storedUser = await AsyncStorage.getItem("@user_data");
        if (!storedUser) return;

        const parsedUser = JSON.parse(storedUser);
        if (!isValidGuestProfile(parsedUser)) return;

        setUser(parsedUser);
        setIsGuest(true);
      } catch (e) {
        if (__DEV__)
          console.log("Erreur récupération user depuis AsyncStorage:", e);
      }
    };
    bootstrapAsync();
  }, []);

  // 🔹 Écoute Firebase Auth
  useEffect(() => {
    if (!auth) {
      if (__DEV__) console.log("⚠️ Firebase Auth n'est pas initialisé !");
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (loginInProgressRef.current || guestLoginInProgressRef.current) {
          if (__DEV__)
            console.log(
              "⏳ onAuthStateChanged ignoré (transition de session en cours)",
            );
          return;
        }

        if (firebaseUser) {
          const nextUid = firebaseUser.uid;
          const previousUid = adoptedSessionUidRef.current;
          const uidChanged =
            previousUid !== undefined && previousUid !== nextUid;
          let generation = sessionGenerationRef.current;
          if (uidChanged) {
            generation = invalidatePublishedProfile();
          }
          adoptedSessionUidRef.current = nextUid;
          guestSessionRef.current = null;
          const snapshots = uidChanged ? null : captureFieldSnapshots();

          try {
            const userDoc = await getDoc(doc(db, "users", firebaseUser.uid));
            let userData;
            if (userDoc.exists()) {
              userData = {
                uid: firebaseUser.uid,
                ...userDoc.data(),
                isGuest: false,
              };
            } else {
              const names = firebaseUser.displayName
                ? firebaseUser.displayName.split(" ")
                : ["", ""];
              const newUser = {
                email: firebaseUser.email,
                emailContactVerified: false,
                verifiedContactEmail: null,
                emailContactVerifiedAt: null,
                prenom: names[0] || "",
                nom: names[1] || "",
                telephone: "",
                adresse: { adresse: "", ville: "", codePostal: "" },
                avatar: null,
                createdAt: serverTimestamp(),
                isGuest: false,
              };
              await setDoc(doc(db, "users", firebaseUser.uid), newUser);
              userData = { uid: firebaseUser.uid, ...newUser };
            }
            if (
              loginInProgressRef.current ||
              guestLoginInProgressRef.current ||
              sessionGenerationRef.current !== generation ||
              adoptedSessionUidRef.current !== nextUid ||
              auth.currentUser?.uid !== nextUid
            ) {
              return;
            }
            if (uidChanged) {
              try {
                await publishRealSession(userData, generation);
              } catch (publishError) {
                if (
                  publishError?.message !==
                    "La session a changé pendant la connexion." &&
                  publishError?.message !==
                    "Publication de la session impossible."
                ) {
                  throw publishError;
                }
                return;
              }
            } else {
              const applied = applySameUidServerProfileRef.current?.(
                userData,
                snapshots,
                generation,
                nextUid,
              );
              if (!applied || !sessionStillActive(generation, nextUid)) return;
              if (applied.wrote) {
                await persistSessionProfile(applied.profile, generation, false);
              }
            }
          } catch (error) {
            if (__DEV__)
              console.log("Erreur récupération utilisateur Firebase:", error);
            if (
              uidChanged &&
              !loginInProgressRef.current &&
              !guestLoginInProgressRef.current &&
              sessionGenerationRef.current === generation &&
              auth.currentUser?.uid === nextUid
            ) {
              setUser(null);
              setIsGuest(false);
            }
          }
          return;
        }

        const previousUid = adoptedSessionUidRef.current;
        const leavingRealAccount =
          typeof previousUid === "string" && !previousUid.startsWith("guest_");
        let generation = sessionGenerationRef.current;
        if (previousUid !== undefined && leavingRealAccount) {
          generation = invalidatePublishedProfile();
        }

        let storedGuest = null;
        try {
          const stored = await AsyncStorage.getItem("@user_data");
          if (stored) {
            const parsed = JSON.parse(stored);
            if (isValidGuestProfile(parsed)) {
              storedGuest = parsed;
            }
          }
        } catch (_) {}

        const nextUid = storedGuest?.uid ?? null;
        if (
          previousUid !== undefined &&
          !leavingRealAccount &&
          previousUid !== nextUid &&
          sessionGenerationRef.current === generation
        ) {
          generation = invalidatePublishedProfile();
        }

        if (
          loginInProgressRef.current ||
          guestLoginInProgressRef.current ||
          sessionGenerationRef.current !== generation
        ) {
          return;
        }

        if (storedGuest) {
          adoptedSessionUidRef.current = storedGuest.uid;
          guestSessionRef.current = storedGuest;
          setUser(storedGuest);
          setIsGuest(true);
          userRef.current = storedGuest;
          return;
        }

        adoptedSessionUidRef.current = null;
        guestSessionRef.current = null;
        setUser(null);
        setIsGuest(false);
        userRef.current = null;
        try {
          await AsyncStorage.removeItem("@user_data");
        } catch (error) {
          if (__DEV__) console.log("Erreur suppression session locale:", error);
        }
      } catch (error) {
        if (__DEV__) console.log("Erreur traitement session Firebase:", error);
        if (!loginInProgressRef.current && !guestLoginInProgressRef.current) {
          setUser(null);
          setIsGuest(false);
        }
      } finally {
        setLoading(false);
      }
    });

    // 🔹 Gérer unsubscribe pour toutes les versions Firebase
    return () => {
      if (!unsubscribe) return;
      if (typeof unsubscribe === "function") unsubscribe();
      else if (typeof unsubscribe.unsubscribe === "function")
        unsubscribe.unsubscribe();
    };
  }, []);

  // 🔹 Inscription

  // 🔹 Connexion avec e-mail et mot de passe
  const login = async (email, password) => {
    if (!auth) {
      throw new Error("Firebase Auth n'est pas initialisé !");
    }

    const previousUid = auth.currentUser?.uid ?? null;
    const previousGuestProfile = isValidGuestProfile(guestSessionRef.current)
      ? guestSessionRef.current
      : null;
    const capturedProfile = captureProfileForUid(previousUid);
    const previousProfile = isRealAccountProfile(capturedProfile, previousUid)
      ? capturedProfile
      : null;

    beginSessionTransition();
    const generation = invalidatePublishedProfile();

    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        String(email).trim(),
        password,
      );

      const firebaseUser = credential.user;

      // Récupérer le profil Firestore
      const userDoc = await getDoc(doc(db, "users", firebaseUser.uid));

      if (!userDoc.exists()) {
        await signOut(auth);
        adoptedSessionUidRef.current = null;
        throw new Error("Profil utilisateur introuvable.");
      }

      const userData = {
        uid: firebaseUser.uid,
        ...userDoc.data(),
        email: userDoc.data().email || firebaseUser.email || "",
        isGuest: false,
      };

      await enregistrerAutorisationMigrationInvitee(
        previousGuestProfile,
        firebaseUser.uid,
        generation,
      );
      const published = await publishRealSession(userData, generation);

      triggerLoginVideo();

      if (__DEV__) console.log("✅ Connexion réussie :", firebaseUser.uid);

      return {
        success: true,
        user: published,
        redirectTo: redirectAfterLogin,
      };
    } catch (error) {
      if (__DEV__) console.log("❌ Erreur connexion :", error);
      if (error?.code === "GUEST_MIGRATION_AUTHORIZATION_FAILED") throw error;

      let surfaced = error;
      if (error?.code === "auth/invalid-credential") {
        surfaced = new Error("Adresse e-mail ou mot de passe incorrect.");
      }

      const stillUid = auth.currentUser?.uid ?? null;
      if (stillUid && stillUid === previousUid) {
        try {
          await restoreRealSession(stillUid, previousProfile, generation);
        } catch (restoreError) {
          if (__DEV__)
            console.log("Erreur restauration après connexion :", surfaced);
          throw restoreError;
        }
      }

      if (error?.code === "auth/user-disabled") {
        throw error;
      }

      throw surfaced;
    } finally {
      endSessionTransition();
    }
  };

  const register = async (
    email,
    password,
    prenom,
    nom,
    telephone,
    adresseObj,
  ) => {
    if (!auth) {
      throw new Error("Firebase Auth n'est pas initialisé !");
    }

    // Empêche le listener Firebase d'interférer
    // pendant la création du compte.
    const previousUid = auth.currentUser?.uid ?? null;
    const previousGuestProfile = isValidGuestProfile(guestSessionRef.current)
      ? guestSessionRef.current
      : null;
    const capturedProfile = captureProfileForUid(previousUid);
    const previousProfile = isRealAccountProfile(capturedProfile, previousUid)
      ? capturedProfile
      : null;

    beginSessionTransition();
    const generation = invalidatePublishedProfile();
    const formEmail = normalizeContactEmail(email);
    let createdUid = null;
    let createdProfile = null;
    const buildRegisteredProfile = (profileEmail) => ({
      email: profileEmail,
      prenom,
      nom,
      emailContactVerified: false,
      verifiedContactEmail: null,
      emailContactVerifiedAt: null,
      telephone,
      adresse: adresseObj || {
        adresse: "",
        ville: "",
        codePostal: "",
      },
      avatar: null,
      createdAt: serverTimestamp(),
      isGuest: false,
    });

    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      createdUid = cred.user.uid;

      await updateProfile(cred.user, {
        displayName: `${prenom} ${nom}`,
      });

      createdProfile = buildRegisteredProfile(email);

      await setDoc(doc(db, "users", cred.user.uid), createdProfile);

      const userData = {
        uid: cred.user.uid,
        ...createdProfile,
      };

      await enregistrerAutorisationMigrationInvitee(
        previousGuestProfile,
        cred.user.uid,
        generation,
      );
      const published = await publishRealSession(userData, generation);

      triggerLoginVideo();

      if (__DEV__) console.log("✅ Inscription terminée :", cred.user.uid);

      return {
        success: true,
        user: published,
        redirectTo: redirectAfterLogin,
      };
    } catch (error) {
      if (__DEV__) console.log("❌ Erreur inscription :", error);
      if (error?.code === "GUEST_MIGRATION_AUTHORIZATION_FAILED") throw error;

      let surfaced = error;
      if (error?.code === "auth/email-already-in-use") {
        surfaced = new Error("Cette adresse email est déjà utilisée.");
        surfaced.code = "auth/email-already-in-use";
      }

      const stillUid = auth.currentUser?.uid ?? null;
      const stillEmail = normalizeContactEmail(auth.currentUser?.email);
      const sameAccount = Boolean(
        stillUid && stillEmail && stillEmail === formEmail,
      );

      if (sameAccount && sessionStillActive(generation, stillUid)) {
        let serverProfile = null;
        try {
          const userDoc = await getDoc(doc(db, "users", stillUid));
          if (!sessionStillActive(generation, stillUid)) {
            throw new Error("La session a changé pendant l'inscription.");
          }
          if (userDoc.exists()) {
            serverProfile = {
              uid: stillUid,
              ...userDoc.data(),
              isGuest: false,
            };
          }
        } catch (readError) {
          if (
            readError?.message === "La session a changé pendant l'inscription."
          ) {
            throw readError;
          }
          if (__DEV__)
            console.log("Relecture du profil après inscription :", readError);
          if (
            createdUid === stillUid &&
            sessionStillActive(generation, stillUid)
          ) {
            userRef.current = null;
            setUser(null);
            setIsGuest(false);
            adoptedSessionUidRef.current = stillUid;
          }
          throw readError;
        }

        if (serverProfile && sessionStillActive(generation, stillUid)) {
          const published = await publishRealSession(serverProfile, generation);
          triggerLoginVideo();
          return {
            success: true,
            user: published,
            redirectTo: redirectAfterLogin,
          };
        }

        if (
          error?.code === "auth/email-already-in-use" &&
          createdProfile == null &&
          sessionStillActive(generation, stillUid)
        ) {
          const retryProfile = buildRegisteredProfile(formEmail);
          await setDoc(doc(db, "users", stillUid), retryProfile);
          if (!sessionStillActive(generation, stillUid)) {
            throw new Error("La session a changé pendant l'inscription.");
          }
          const published = await publishRealSession(
            { uid: stillUid, ...retryProfile },
            generation,
          );
          triggerLoginVideo();
          return {
            success: true,
            user: published,
            redirectTo: redirectAfterLogin,
          };
        }

        if (
          createdUid === stillUid &&
          sessionStillActive(generation, stillUid)
        ) {
          userRef.current = null;
          setUser(null);
          setIsGuest(false);
          adoptedSessionUidRef.current = stillUid;
          await enqueueUserDataWrite(async () => {
            if (!sessionStillActive(generation, stillUid)) return;
            await AsyncStorage.removeItem("@user_data");
          });
          const missing = new Error(
            "Le compte a été créé, mais le profil n'a pas été enregistré. Réessayez.",
          );
          missing.code = "PROFILE_NOT_SAVED";
          throw missing;
        }
      }

      if (stillUid && stillUid === previousUid && stillUid !== createdUid) {
        try {
          await restoreRealSession(stillUid, previousProfile, generation);
        } catch (restoreError) {
          if (__DEV__)
            console.log("Erreur restauration après inscription :", surfaced);
          throw restoreError;
        }
      }

      throw surfaced;
    } finally {
      endSessionTransition();
    }
  };

  // Envoyer un code de vérification à l'adresse de contact du profil
  const envoyerVerificationEmail = async () => {
    const utilisateur = auth.currentUser;

    if (!utilisateur) {
      throw new Error("Aucun utilisateur connecté.");
    }

    const token = await utilisateur.getIdToken();

    const response = await fetch(
      `${SERVER_URL}/profile/email-verification/request`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      },
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.error || "Impossible d'envoyer le code de vérification.",
      );
    }

    if (data.alreadyVerified) {
      await refreshUserProfile();
    }

    return data;
  };

  // Confirmer le code reçu par e-mail
  const confirmerVerificationEmail = async (code) => {
    if (!/^\d{6}$/.test(String(code).trim())) {
      throw new Error("Le code doit contenir exactement 6 chiffres.");
    }

    const generation = sessionGenerationRef.current;
    const utilisateur = auth.currentUser;
    if (!utilisateur) {
      throw new Error("Aucun utilisateur connecté.");
    }
    const uid = utilisateur.uid;
    if (!sessionStillActive(generation, uid)) {
      throw new Error("La session a changé pendant la vérification.");
    }
    if (fieldInFlightRef.current != null) {
      throw new Error("Une modification de l'adresse e-mail est en cours.");
    }

    const baseline =
      publishedProfileRef.current?.uid === uid
        ? publishedProfileRef.current
        : user?.uid === uid
          ? user
          : null;
    const capturedEmail = normalizeContactEmail(baseline?.email);
    if (!capturedEmail) {
      throw new Error("Aucune adresse de contact à confirmer.");
    }

    const emailRequestAtStart = fieldRequestRef.current.email || 0;
    const reserved = {
      emailContactVerified: reserveFieldRequest("emailContactVerified"),
      verifiedContactEmail: reserveFieldRequest("verifiedContactEmail"),
      emailContactVerifiedAt: reserveFieldRequest("emailContactVerifiedAt"),
    };

    const token = await utilisateur.getIdToken();
    if (!sessionStillActive(generation, uid)) {
      throw new Error("La session a changé pendant la vérification.");
    }

    const response = await fetch(
      `${SERVER_URL}/profile/email-verification/confirm`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          code: String(code).trim(),
        }),
      },
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.error || "Le code de vérification est incorrect ou expiré.",
      );
    }
    if (!sessionStillActive(generation, uid)) {
      throw new Error("La session a changé pendant la vérification.");
    }

    const ownsReservation = Object.entries(reserved).every(
      ([path, requestId]) => fieldRequestRef.current[path] === requestId,
    );
    const current =
      publishedProfileRef.current?.uid === uid
        ? publishedProfileRef.current
        : null;
    const emailNow = normalizeContactEmail((current || baseline)?.email);
    if (
      !ownsReservation ||
      (fieldRequestRef.current.email || 0) !== emailRequestAtStart ||
      fieldInFlightRef.current != null ||
      emailNow !== capturedEmail
    ) {
      throw new Error("L'adresse confirmée ne correspond plus au profil.");
    }

    const live = current || baseline;
    if (!live || live.uid !== uid || !sessionStillActive(generation, uid)) {
      throw new Error("La session a changé pendant la vérification.");
    }

    const nextProfile = {
      ...live,
      uid,
      isGuest: false,
      adresse: copyAdresse(live.adresse),
      email: capturedEmail,
      emailContactVerified: true,
      verifiedContactEmail: capturedEmail,
      emailContactVerifiedAt: new Date(),
    };
    const stored = syncPublishedProfile(nextProfile, generation);
    if (!stored || stored.uid !== uid || !sessionStillActive(generation, uid)) {
      throw new Error("La session a changé pendant la vérification.");
    }
    userRef.current = stored;
    setUser(stored);
    setIsGuest(false);
    advanceProfileEpoch([
      "emailContactVerified",
      "verifiedContactEmail",
      "emailContactVerifiedAt",
    ]);
    try {
      await persistSessionProfile(stored, generation, true);
    } catch (persistError) {
      if (!sessionStillActive(generation, uid)) {
        throw persistError;
      }
      if (__DEV__)
        console.warn("Erreur sauvegarde user AsyncStorage:", persistError);
    }
    if (!sessionStillActive(generation, uid)) {
      throw new Error("La session a changé pendant la vérification.");
    }
    return data;
  };

  const loginWithAppleIdToken = async (identityToken, nonce) => {
    if (!auth) throw new Error("Firebase Auth n'est pas initialisé !");

    const previousUid = auth.currentUser?.uid ?? null;
    const previousGuestProfile = isValidGuestProfile(guestSessionRef.current)
      ? guestSessionRef.current
      : null;
    const capturedProfile = captureProfileForUid(previousUid);
    const previousProfile = isRealAccountProfile(capturedProfile, previousUid)
      ? capturedProfile
      : null;

    beginSessionTransition();
    const generation = invalidatePublishedProfile();

    try {
      const credential = AppleAuthProvider.credential(identityToken, nonce);
      const cred = await signInWithCredential(auth, credential);
      const appleDocRef = doc(db, "users", cred.user.uid);
      const existing = await getDoc(appleDocRef);
      if (!existing.exists()) {
        const displayName = cred.user.displayName || "";
        const parts = displayName.split(" ");
        const prenom = parts[0] || "";
        const nom = parts.slice(1).join(" ") || "";
        const newUser = {
          email: cred.user.email,
          prenom,
          nom,
          emailContactVerified: false,
          verifiedContactEmail: null,
          emailContactVerifiedAt: null,
          telephone: "",
          adresse: { adresse: "", ville: "", codePostal: "" },
          avatar: cred.user.photoURL || null,
          createdAt: serverTimestamp(),
          isGuest: false,
        };
        await setDoc(appleDocRef, newUser);
      }
      const saved = await getDoc(appleDocRef);
      const userData = { uid: cred.user.uid, ...saved.data(), isGuest: false };
      await enregistrerAutorisationMigrationInvitee(
        previousGuestProfile,
        cred.user.uid,
        generation,
      );
      const published = await publishRealSession(userData, generation);
      triggerLoginVideo();

      return {
        success: true,
        user: published,
        redirectTo: redirectAfterLogin,
      };
    } catch (error) {
      if (__DEV__) console.log("Erreur connexion Apple:", error);
      if (error?.code === "GUEST_MIGRATION_AUTHORIZATION_FAILED") throw error;
      const stillUid = auth.currentUser?.uid ?? null;
      if (stillUid && sessionStillActive(generation, stillUid)) {
        await restoreRealSession(stillUid, previousProfile, generation);
      }
      throw error;
    } finally {
      endSessionTransition();
    }
  };

  const loginWithGoogleIdToken = async (idToken) => {
    if (!auth) throw new Error("Firebase Auth n'est pas initialisé !");

    const previousUid = auth.currentUser?.uid ?? null;
    const previousGuestProfile = isValidGuestProfile(guestSessionRef.current)
      ? guestSessionRef.current
      : null;
    const capturedProfile = captureProfileForUid(previousUid);
    const previousProfile = isRealAccountProfile(capturedProfile, previousUid)
      ? capturedProfile
      : null;

    beginSessionTransition();
    const generation = invalidatePublishedProfile();

    try {
      const credential = GoogleAuthProvider.credential(idToken);
      const cred = await signInWithCredential(auth, credential);
      const googleDocRef = doc(db, "users", cred.user.uid);
      const existing = await getDoc(googleDocRef);
      if (!existing.exists()) {
        const displayName = cred.user.displayName || "";
        const parts = displayName.split(" ");
        const prenom = parts[0] || "";
        const nom = parts.slice(1).join(" ") || "";
        const newUser = {
          email: cred.user.email,
          prenom,
          nom,
          emailContactVerified: false,
          verifiedContactEmail: null,
          emailContactVerifiedAt: null,
          telephone: "",
          adresse: { adresse: "", ville: "", codePostal: "" },
          avatar: cred.user.photoURL || null,
          createdAt: serverTimestamp(),
          isGuest: false,
        };
        await setDoc(googleDocRef, newUser);
      }
      const saved = await getDoc(googleDocRef);
      const userData = { uid: cred.user.uid, ...saved.data(), isGuest: false };
      await enregistrerAutorisationMigrationInvitee(
        previousGuestProfile,
        cred.user.uid,
        generation,
      );
      const published = await publishRealSession(userData, generation);
      triggerLoginVideo(); // 🎬 Lance la vidéo de bienvenue

      return {
        success: true,
        user: published,
        redirectTo: redirectAfterLogin,
      };
    } catch (error) {
      if (__DEV__) console.log("Erreur connexion Google:", error);
      if (error?.code === "GUEST_MIGRATION_AUTHORIZATION_FAILED") throw error;
      const stillUid = auth.currentUser?.uid ?? null;
      if (stillUid && stillUid === previousUid) {
        try {
          await restoreRealSession(stillUid, previousProfile, generation);
        } catch (restoreError) {
          throw restoreError;
        }
      }
      throw new Error("Impossible de se connecter avec Google.");
    } finally {
      endSessionTransition();
    }
  };

  // 🔹 Déconnexion
  const logout = async () => {
    // 🧹 Effacer toute ancienne reprise de paiement
    clearRedirect();

    if (!isGuest && !auth) return;

    const previousUid = auth.currentUser?.uid ?? null;
    const capturedProfile = captureProfileForUid(previousUid);
    const previousProfile = isRealAccountProfile(capturedProfile, previousUid)
      ? capturedProfile
      : null;

    beginSessionTransition();
    const generation = invalidatePublishedProfile();

    try {
      if (isGuest) {
        guestSessionRef.current = null;
        userRef.current = null;
        setUser(null);
        setIsGuest(false);
        adoptedSessionUidRef.current = null;
        await enqueueUserDataWrite(async () => {
          if (sessionGenerationRef.current !== generation) return;
          await AsyncStorage.removeItem("@user_data");
        });
        return;
      }

      let signOutError = null;
      try {
        await signOut(auth);
      } catch (error) {
        signOutError = error;
        if (__DEV__) console.log("Erreur déconnexion Firebase:", error);
      }

      if (signOutError && auth.currentUser?.uid === previousUid) {
        let restoreError = null;
        try {
          await restoreRealSession(previousUid, previousProfile, generation);
        } catch (error) {
          restoreError = error;
          if (__DEV__)
            console.log("Erreur restauration après déconnexion :", error);
        }

        const liveUid = auth.currentUser?.uid ?? null;
        if (sessionGenerationRef.current !== generation) {
          if (restoreError) throw restoreError;
          throw signOutError;
        }

        if (liveUid === previousUid) {
          const publishedA = publishedProfileRef.current?.uid === previousUid;
          if (!publishedA) {
            if (userRef.current?.uid === previousUid) {
              userRef.current = null;
              setUser(null);
            }
            setIsGuest(false);
            adoptedSessionUidRef.current = previousUid;
          }
          if (restoreError) throw restoreError;
          throw signOutError;
        }

        if (userRef.current?.uid === previousUid) {
          userRef.current = null;
          setUser(null);
        }
        if (publishedProfileRef.current?.uid === previousUid) {
          publishedProfileRef.current = null;
        }
        setIsGuest(false);
      }

      if (
        signOutError &&
        auth.currentUser?.uid &&
        auth.currentUser.uid !== previousUid
      ) {
        const foreignUid = auth.currentUser.uid;
        if (sessionGenerationRef.current !== generation) {
          throw signOutError;
        }

        guestSessionRef.current = null;
        if (previousUid && userRef.current?.uid === previousUid) {
          userRef.current = null;
          setUser(null);
        }
        setIsGuest(false);

        try {
          if (
            sessionGenerationRef.current !== generation ||
            auth.currentUser?.uid !== foreignUid
          ) {
            throw signOutError;
          }

          const userDoc = await getDoc(doc(db, "users", foreignUid));
          if (
            sessionGenerationRef.current !== generation ||
            auth.currentUser?.uid !== foreignUid
          ) {
            throw signOutError;
          }

          let userData;
          if (userDoc.exists()) {
            userData = { ...userDoc.data(), uid: foreignUid, isGuest: false };
          } else {
            const firebaseUser = auth.currentUser;
            if (
              !firebaseUser ||
              firebaseUser.uid !== foreignUid ||
              sessionGenerationRef.current !== generation
            ) {
              throw signOutError;
            }
            const names = firebaseUser.displayName
              ? firebaseUser.displayName.split(" ")
              : ["", ""];
            const minimalProfile = {
              email: firebaseUser.email,
              emailContactVerified: false,
              verifiedContactEmail: null,
              emailContactVerifiedAt: null,
              prenom: names[0] || "",
              nom: names[1] || "",
              telephone: "",
              adresse: { adresse: "", ville: "", codePostal: "" },
              avatar: null,
              createdAt: serverTimestamp(),
              isGuest: false,
            };
            const profileRef = doc(db, "users", foreignUid);
            if (
              sessionGenerationRef.current !== generation ||
              auth.currentUser?.uid !== foreignUid
            ) {
              throw signOutError;
            }
            userData = await runTransaction(db, async (transaction) => {
              if (
                sessionGenerationRef.current !== generation ||
                auth.currentUser?.uid !== foreignUid
              ) {
                throw signOutError;
              }
              const snap = await transaction.get(profileRef);
              if (
                sessionGenerationRef.current !== generation ||
                auth.currentUser?.uid !== foreignUid
              ) {
                throw signOutError;
              }
              if (snap.exists()) {
                return { ...snap.data(), uid: foreignUid, isGuest: false };
              }
              transaction.set(profileRef, minimalProfile);
              return { ...minimalProfile, uid: foreignUid, isGuest: false };
            });
            if (
              sessionGenerationRef.current !== generation ||
              auth.currentUser?.uid !== foreignUid
            ) {
              throw signOutError;
            }
          }

          if (
            sessionGenerationRef.current !== generation ||
            auth.currentUser?.uid !== foreignUid ||
            userData.uid !== foreignUid
          ) {
            throw signOutError;
          }

          await publishRealSession(userData, generation);
          if (sessionGenerationRef.current !== generation) {
            throw signOutError;
          }
          if (
            auth.currentUser?.uid !== foreignUid ||
            publishedProfileRef.current?.uid !== foreignUid
          ) {
            if (
              sessionGenerationRef.current === generation &&
              publishedProfileRef.current?.uid === foreignUid
            ) {
              publishedProfileRef.current = null;
            }
            if (
              sessionGenerationRef.current === generation &&
              userRef.current?.uid === foreignUid
            ) {
              userRef.current = null;
              setUser(null);
            }
            if (sessionGenerationRef.current === generation) {
              setIsGuest(false);
              adoptedSessionUidRef.current = auth.currentUser?.uid ?? null;
            }
            throw signOutError;
          }
          throw signOutError;
        } catch (error) {
          if (
            sessionGenerationRef.current === generation &&
            previousUid &&
            userRef.current?.uid === previousUid
          ) {
            userRef.current = null;
            setUser(null);
          }
          if (
            sessionGenerationRef.current === generation &&
            auth.currentUser?.uid === foreignUid &&
            publishedProfileRef.current?.uid !== foreignUid
          ) {
            guestSessionRef.current = null;
            setIsGuest(false);
            adoptedSessionUidRef.current = foreignUid;
          }
          if (error !== signOutError && __DEV__) {
            console.log("Erreur réconciliation après déconnexion :", error);
          }
          throw error;
        }
        return;
      }

      guestSessionRef.current = null;
      userRef.current = null;
      setUser(null);
      setIsGuest(false);
      adoptedSessionUidRef.current = null;
      await enqueueUserDataWrite(async () => {
        if (sessionGenerationRef.current !== generation) return;
        if (auth.currentUser) return;
        await AsyncStorage.removeItem("@user_data");
      });
    } finally {
      endSessionTransition();
    }
  };

  // 🔹 Mot de passe oublié
  const sendPasswordResetEmail = async (email) => {
    if (!auth) throw new Error("Firebase Auth n'est pas initialisé !");

    try {
      await firebaseSendPasswordResetEmail(auth, email);
      return { success: true };
    } catch (error) {
      if (__DEV__) console.log("Erreur reset password:", error);
      throw new Error(
        error.message || "Impossible d'envoyer le lien de réinitialisation.",
      );
    }
  };

  // 🔐 Changer le mot de passe après vérification de l'ancien
  const changePassword = async ({ currentPassword, newPassword } = {}) => {
    if (isGuest || String(user?.uid || "").startsWith("guest_")) {
      throw new Error("GUEST_ACCOUNT");
    }

    const currentUser = auth?.currentUser;

    if (!currentUser) {
      throw new Error("NO_USER_CONNECTED");
    }

    const providers = currentUser.providerData.map(
      (provider) => provider.providerId,
    );

    if (!providers.includes("password")) {
      throw new Error("PASSWORD_NOT_AVAILABLE");
    }

    if (!currentPassword || !newPassword) {
      throw new Error("MISSING_PASSWORD");
    }

    if (newPassword.length < 6) {
      throw new Error("WEAK_PASSWORD");
    }

    const credential = EmailAuthProvider.credential(
      currentUser.email,
      currentPassword,
    );

    await reauthenticateWithCredential(currentUser, credential);
    await updatePassword(currentUser, newPassword);

    return { success: true };
  };

  // 🔹 Entrer en invité volontaire
  const enterAppAsGuest = async () => {
    if (isGuest && user && isValidGuestProfile(user)) {
      if (__DEV__) console.log("ℹ️ Invité déjà connecté");
      return { success: true, user };
    }

    const firebaseUid = auth.currentUser?.uid ?? null;
    const capturedReal = captureProfileForUid(firebaseUid);
    const realSnapshot = isRealAccountProfile(capturedReal, firebaseUid)
      ? capturedReal
      : null;

    guestLoginInProgressRef.current = true;
    beginSessionTransition();
    const generation = invalidatePublishedProfile();

    try {
      if (__DEV__) console.log("🎯 Début connexion invité");

      if (firebaseUid) {
        let signOutError = null;
        try {
          await signOut(auth);
        } catch (error) {
          signOutError = error;
        }

        if (auth.currentUser?.uid === firebaseUid) {
          const cause =
            signOutError || new Error("Déconnexion du compte impossible.");
          try {
            await restoreRealSession(firebaseUid, realSnapshot, generation);
          } catch (restoreError) {
            if (__DEV__)
              console.log("Erreur restauration après échec invité :", cause);
            throw restoreError;
          }
          throw cause;
        }

        if (auth.currentUser) {
          throw signOutError || new Error("Déconnexion du compte impossible.");
        }

        if (signOutError) {
          if (
            sessionGenerationRef.current === generation &&
            !auth.currentUser
          ) {
            guestSessionRef.current = null;
            userRef.current = null;
            setUser(null);
            setIsGuest(false);
            adoptedSessionUidRef.current = null;
            await enqueueUserDataWrite(async () => {
              if (
                sessionGenerationRef.current !== generation ||
                auth.currentUser
              )
                return;
              await AsyncStorage.removeItem("@user_data");
            });
          }
          const uncertain = new Error(
            "La déconnexion du compte a échoué. La session invitée n'a pas été ouverte.",
          );
          uncertain.code = "GUEST_TRANSITION_UNCERTAIN";
          throw uncertain;
        }
      }

      const guestUser = {
        uid: `guest_${Date.now()}`,
        prenom: "Invité",
        email: null,
        adresse: { adresse: "", ville: "", codePostal: "" },
        isGuest: true,
      };

      guestSessionRef.current = guestUser;
      const published = syncPublishedProfile(guestUser, generation);
      if (!published || published.uid !== guestUser.uid || auth.currentUser) {
        guestSessionRef.current = null;
        throw new Error("Ouverture de la session invitée impossible.");
      }

      userRef.current = published;
      setUser(published);
      setIsGuest(true);
      adoptedSessionUidRef.current = published.uid;
      await persistSessionProfile(published, generation, true);

      if (__DEV__) console.log("✅ Connexion invité réussie:", published);
      triggerLoginVideo();
      return { success: true, user: published };
    } catch (error) {
      console.error("❌ Erreur connexion invité:", error);
      throw error;
    } finally {
      guestLoginInProgressRef.current = false;
      endSessionTransition();
    }
  };

  // 🔹 Mise à jour profil utilisateur
  const updateUserProfile = async (userId, newData) => {
    if (!userId || String(userId).startsWith("guest_")) return;

    const generation = sessionGenerationRef.current;
    const uid = auth.currentUser?.uid ?? null;
    if (!sessionStillActive(generation, uid) || userId !== uid) {
      throw new Error("La session ne correspond pas à ce profil.");
    }

    const champsAutorises = [
      "email",
      "prenom",
      "nom",
      "telephone",
      "adresse",
      "avatar",
    ];
    const cleanData = {};
    for (const key of champsAutorises) {
      if (newData?.[key] !== undefined) {
        cleanData[key] = newData[key];
      }
    }
    if (typeof cleanData.email === "string") {
      cleanData.email = normalizeContactEmail(cleanData.email);
    }

    const baseline =
      publishedProfileRef.current?.uid === uid
        ? publishedProfileRef.current
        : user?.uid === uid
          ? user
          : userRef.current?.uid === uid
            ? userRef.current
            : null;

    const reserved = {};
    const patch = {};
    const reserve = (path) => {
      if (reserved[path] != null) return reserved[path];
      reserved[path] = reserveFieldRequest(path);
      return reserved[path];
    };

    for (const key of ["prenom", "nom", "telephone", "avatar"]) {
      if (cleanData[key] === undefined) continue;
      if (
        baseline &&
        sameProfileValue(readProfilePath(baseline, key), cleanData[key])
      )
        continue;
      reserve(key);
      patch[key] = cleanData[key];
    }

    if (
      cleanData.adresse &&
      typeof cleanData.adresse === "object" &&
      !Array.isArray(cleanData.adresse)
    ) {
      for (const sub of ["adresse", "ville", "codePostal"]) {
        if (cleanData.adresse[sub] === undefined) continue;
        const path = `adresse.${sub}`;
        if (
          baseline &&
          sameProfileValue(
            readProfilePath(baseline, path),
            cleanData.adresse[sub],
          )
        ) {
          continue;
        }
        reserve(path);
        patch[path] = cleanData.adresse[sub];
      }
    }

    let emailRequestId = null;
    if (cleanData.email !== undefined) {
      const currentEmail = baseline
        ? normalizeContactEmail(baseline.email)
        : null;
      const emailChanged = !baseline || currentEmail !== cleanData.email;
      if (emailChanged) {
        emailRequestId = reserveFieldRequest("email", { emailChange: true });
        reserved.email = emailRequestId;
        patch.email = cleanData.email;
        reserve("emailContactVerified");
        reserve("verifiedContactEmail");
        reserve("emailContactVerifiedAt");
        patch.emailContactVerified = false;
        patch.verifiedContactEmail = null;
        patch.emailContactVerifiedAt = null;
        if (__DEV__)
          console.log(
            "📧 Nouvelle adresse de contact : ancienne vérification annulée",
          );
      }
    }

    const paths = Object.keys(reserved);
    if (paths.length === 0) {
      return { success: true };
    }

    let publishedOk = false;
    try {
      const ownedPaths = await enqueueFieldsWrite(paths, async () => {
        if (!sessionStillActive(generation, uid)) return [];
        const stillOwned = paths.filter(
          (path) => fieldRequestRef.current[path] === reserved[path],
        );
        if (stillOwned.length === 0) return [];
        const firestorePatch = {};
        for (const path of stillOwned) {
          firestorePatch[path] = patch[path];
        }
        await updateDoc(doc(db, "users", uid), firestorePatch);
        if (!sessionStillActive(generation, uid)) return [];
        return stillOwned.filter(
          (path) => fieldRequestRef.current[path] === reserved[path],
        );
      });

      if (!sessionStillActive(generation, uid)) {
        throw new Error("La session a changé pendant l'enregistrement.");
      }

      const owned = (ownedPaths || []).filter(
        (path) => fieldRequestRef.current[path] === reserved[path],
      );
      if (owned.length === 0) {
        return { success: true };
      }

      const live =
        publishedProfileRef.current?.uid === uid
          ? publishedProfileRef.current
          : userRef.current?.uid === uid
            ? userRef.current
            : baseline?.uid === uid
              ? baseline
              : null;
      if (!live || !sessionStillActive(generation, uid)) {
        throw new Error("La session a changé pendant l'enregistrement.");
      }

      const nextProfile = {
        ...live,
        uid,
        isGuest: false,
        adresse: copyAdresse(live.adresse),
      };
      for (const path of owned) {
        writeProfilePath(nextProfile, path, patch[path]);
      }
      const stored = syncPublishedProfile(nextProfile, generation);
      if (
        !stored ||
        stored.uid !== uid ||
        !sessionStillActive(generation, uid)
      ) {
        throw new Error("La session a changé pendant l'enregistrement.");
      }
      userRef.current = stored;
      setUser(stored);
      setIsGuest(false);
      advanceProfileEpoch(owned, emailRequestId);
      publishedOk = true;
      try {
        await persistSessionProfile(stored, generation, true);
      } catch (persistError) {
        if (!sessionStillActive(generation, uid)) {
          throw persistError;
        }
        if (__DEV__)
          console.warn("Erreur sauvegarde user AsyncStorage:", persistError);
      }
      return { success: true };
    } catch (error) {
      if (!publishedOk && emailRequestId != null) {
        releaseEmailChangeRequest(emailRequestId);
      }
      if (__DEV__) console.log("Erreur mise à jour profil:", error);
      throw error;
    }
  };

  const updateUserAddress = async (userId, newAddress) =>
    updateUserProfile(userId, { adresse: newAddress });
  // 🔹 Suppression de compte

  const deleteGuestStorage = async (generation) => {
    await enqueueUserDataWrite(async () => {
      if (sessionGenerationRef.current !== generation) {
        throw new Error("La session a changé pendant la suppression.");
      }

      const rawUser = await AsyncStorage.getItem("@user_data");
      const rawOrders = await AsyncStorage.getItem("@app_commandes");
      let userRemoved = false;
      let ordersRemoved = false;

      try {
        await AsyncStorage.removeItem("@user_data");
        userRemoved = true;
        await AsyncStorage.removeItem("@app_commandes");
        ordersRemoved = true;
      } catch (removeError) {
        try {
          if (userRemoved && rawUser != null) {
            await AsyncStorage.setItem("@user_data", rawUser);
          }
          if (ordersRemoved && rawOrders != null) {
            await AsyncStorage.setItem("@app_commandes", rawOrders);
          }
        } catch (restoreError) {
          if (__DEV__) console.log("Erreur suppression locale :", removeError);
          restoreError.guestStorageRestoreFailed = true;
          throw restoreError;
        }
        removeError.guestStorageRestored = true;
        removeError.restoredRawUser = rawUser;
        throw removeError;
      }
    });
  };

  const deleteAccount = async ({
    password,
    googleIdToken,
    appleIdToken,
    appleNonce,
  } = {}) => {
    // Suppression locale uniquement pour les invités.
    if (isGuest || String(user?.uid || "").startsWith("guest_")) {
      const guestSnapshot = isValidGuestProfile(user)
        ? captureProfileForUid(user.uid) || user
        : null;

      guestLoginInProgressRef.current = true;
      beginSessionTransition();
      const generation = invalidatePublishedProfile();
      if (isValidGuestProfile(guestSnapshot) && !auth.currentUser) {
        guestSessionRef.current = guestSnapshot;
      }

      try {
        await deleteGuestStorage(generation);
        guestSessionRef.current = null;
        userRef.current = null;
        setUser(null);
        setIsGuest(false);
        adoptedSessionUidRef.current = null;
        return { success: true, guest: true };
      } catch (error) {
        if (
          sessionGenerationRef.current === generation &&
          !auth.currentUser &&
          isValidGuestProfile(guestSnapshot)
        ) {
          try {
            if (error?.guestStorageRestoreFailed) {
              await restoreLiveProfile(guestSnapshot, generation);
            } else {
              let memoryProfile = guestSnapshot;
              if (typeof error?.restoredRawUser === "string") {
                try {
                  const parsed = JSON.parse(error.restoredRawUser);
                  if (parsed?.uid === guestSnapshot.uid) {
                    memoryProfile = parsed;
                  }
                } catch (_) {}
              }
              guestSessionRef.current = memoryProfile;
              const published = syncPublishedProfile(memoryProfile, generation);
              if (!published || published.uid !== guestSnapshot.uid) {
                throw new Error("Restauration du profil impossible.");
              }
              userRef.current = published;
              setUser(published);
              setIsGuest(true);
              adoptedSessionUidRef.current = published.uid;
            }
          } catch (restoreError) {
            if (__DEV__)
              console.log("Erreur suppression du compte invité :", error);
            throw restoreError;
          }
        }
        throw error;
      } finally {
        guestLoginInProgressRef.current = false;
        endSessionTransition();
      }
    }

    const currentUser = auth?.currentUser;

    if (!currentUser) {
      throw new Error("Aucun utilisateur connecté.");
    }

    beginSessionTransition();

    try {
      if (__DEV__)
        console.log("[DIAGNOSTIC SUPPRESSION]", {
          firebaseUserConnected: Boolean(auth?.currentUser),
          providerIds: currentUser.providerData.map(
            (provider) => provider.providerId,
          ),
          hasFirebaseEmail: Boolean(currentUser.email),
          profileEmailMatchesFirebase: Boolean(
            currentUser.email &&
            user?.email &&
            currentUser.email.trim().toLowerCase() ===
              user.email.trim().toLowerCase(),
          ),
          profileUidMatchesFirebase: Boolean(
            user?.uid && user.uid === currentUser.uid,
          ),
          passwordReceived: typeof password === "string" && password.length > 0,
        });

      const providers = currentUser.providerData.map(
        (provider) => provider.providerId,
      );

      let credential;

      if (providers.includes("password")) {
        if (!password) {
          const error = new Error("PASSWORD_REQUIRED");
          error.code = "PASSWORD_REQUIRED";
          throw error;
        }

        credential = EmailAuthProvider.credential(currentUser.email, password);
      } else if (providers.includes("google.com")) {
        if (!googleIdToken) {
          const error = new Error("GOOGLE_REAUTH_REQUIRED");
          error.code = "GOOGLE_REAUTH_REQUIRED";
          throw error;
        }

        credential = GoogleAuthProvider.credential(googleIdToken);
      } else if (providers.includes("apple.com")) {
        if (!appleIdToken) {
          const error = new Error("APPLE_REAUTH_REQUIRED");
          error.code = "APPLE_REAUTH_REQUIRED";
          throw error;
        }

        credential = AppleAuthProvider.credential(appleIdToken, appleNonce);
      } else {
        throw new Error("Méthode de connexion non prise en charge.");
      }

      // Véritable reconnexion : actualise auth_time côté Firebase.
      if (__DEV__)
        console.log("[SUPPRESSION] Étape 1 : début de la réauthentification");
      await reauthenticateWithCredential(currentUser, credential);
      if (__DEV__)
        console.log("[SUPPRESSION] Étape 1 : réauthentification réussie");

      const uid = auth.currentUser?.uid ?? null;
      if (!uid) {
        throw new Error("Aucun utilisateur connecté.");
      }
      const snapshotCandidate = captureProfileForUid(uid);
      const snapshot = isRealAccountProfile(snapshotCandidate, uid)
        ? snapshotCandidate
        : null;
      const generation = invalidatePublishedProfile();
      let serverDeleted = false;
      let requeteEnvoyee = false;

      const appliquerDecisionStatut = async (decisionStatut) => {
        if (decisionStatut.effacerSecret) effacerSecretConsultation();
        let storageError = null;
        if (decisionStatut.nettoyerSession) {
          try {
            await enqueueUserDataWrite(async () => {
              if (sessionGenerationRef.current !== generation) {
                throw new Error("La session a changé pendant la suppression.");
              }
              for (const cle of CLES_SESSION_A_SUPPRIMER) {
                await AsyncStorage.removeItem(cle);
              }
            });
          } catch (cleanupError) {
            storageError = cleanupError;
          }
        }
        if (decisionStatut.deconnecter) {
          try {
            await signOut(auth);
          } catch (signOutError) {
            if (!storageError) storageError = signOutError;
          }
          guestSessionRef.current = null;
          userRef.current = null;
          setUser(null);
          setIsGuest(false);
          adoptedSessionUidRef.current = null;
        }
        if (storageError) throw storageError;
        return {
          success: decisionStatut.succesComplet === true,
          messageCle: decisionStatut.messageCle,
          compteAuth:
            decisionStatut.messageCle === "terminee" ||
            decisionStatut.messageCle === "en_attente"
              ? "supprime"
              : undefined,
          invalidationSessions:
            decisionStatut.messageCle === "terminee" ||
            decisionStatut.messageCle === "en_attente"
              ? decisionStatut.messageCle
              : undefined,
        };
      };

      try {
        const liveUser = auth.currentUser;
        const token = await liveUser.getIdToken(true);
        if (
          sessionGenerationRef.current !== generation ||
          auth.currentUser?.uid !== uid
        ) {
          throw new Error("La session a changé pendant la suppression.");
        }

        const preparation = await fetch(
          `${SERVER_URL}/account/suppression/preparer`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({}),
          },
        );
        const preparationData = await preparation.json().catch(() => ({}));
        if (
          !preparation.ok ||
          !preparationData.operationId ||
          !preparationData.consultationSecret
        ) {
          const error = new Error(
            preparationData.error || "Impossible de préparer la suppression.",
          );
          error.code = preparationData.code || "ACCOUNT_DELETE_FAILED";
          throw error;
        }
        memoriserSecretConsultation(
          preparationData.operationId,
          preparationData.consultationSecret,
        );
        requeteEnvoyee = true;

        const response = await fetch(`${SERVER_URL}/account/delete`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ operationId: preparationData.operationId }),
        });

        const data = await response.json().catch(() => ({}));
        const decision = classerReponseSuppressionCompte(response.status, data);
        if (__DEV__)
          console.log("[SUPPRESSION] Réponse serveur :", {
            status: response.status,
            code: data.code || null,
            compteAuth: data.compteAuth || null,
            invalidationSessions: data.invalidationSessions || null,
            success: data.success === true,
            decision: decision.action,
          });

        if (decision.action === "erreur") {
          const error = new Error(
            data.error || "Impossible de supprimer le compte.",
          );
          error.code = decision.code || data.code || "ACCOUNT_DELETE_FAILED";
          if (decision.code === "REPONSE_SUPPRESSION_INCOMPLETE") {
            error.consulter = true;
          }
          throw error;
        }

        serverDeleted = true;
        const decisionStatut = deciderApresStatut(decision.action);
        return await appliquerDecisionStatut(decisionStatut);
      } catch (error) {
        const reponsePerdue =
          requeteEnvoyee &&
          !serverDeleted &&
          (error?.consulter || !error?.code);
        if (reponsePerdue) {
          let statut = "indetermine";
          try {
            const secret = lireSecretConsultation();
            const consultation = await fetch(
              `${SERVER_URL}/account/suppression/statut`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  operationId: secret?.operationId,
                  consultationSecret: secret?.consultationSecret,
                }),
              },
            );
            const consultationData = await consultation
              .json()
              .catch(() => ({}));
            if (consultation.ok) {
              statut = classerStatutConsultation(consultationData.statut);
            }
          } catch (consultationError) {
            if (__DEV__)
              console.log(
                "Consultation de suppression indisponible",
                consultationError?.code || consultationError?.name || "erreur",
              );
          }
          let decisionStatut = deciderApresStatut(statut);
          let authAbsent = false;
          try {
            if (!auth.currentUser || auth.currentUser.uid !== uid) {
              authAbsent = true;
            } else {
              await auth.currentUser.reload();
              authAbsent = !auth.currentUser;
            }
          } catch (reloadError) {
            authAbsent = reloadError?.code === "auth/user-not-found";
          }
          if (authAbsent && !decisionStatut.deconnecter) {
            const messageConnu =
              decisionStatut.messageCle === "identite_recreee" ||
              decisionStatut.messageCle === "echec_reprise_manuelle";
            decisionStatut = {
              ...decisionStatut,
              deconnecter: true,
              nettoyerSession: true,
              succesComplet: false,
              messageCle: messageConnu
                ? decisionStatut.messageCle
                : "indetermine",
            };
          }
          return await appliquerDecisionStatut(decisionStatut);
        }
        if (
          !serverDeleted &&
          sessionGenerationRef.current === generation &&
          auth.currentUser?.uid === uid
        ) {
          try {
            await restoreRealSession(uid, snapshot, generation);
          } catch (restoreError) {
            if (__DEV__) console.log("Erreur suppression compte :", error);
            throw restoreError;
          }
        }
        throw error;
      }
    } catch (error) {
      if (__DEV__) console.log("Erreur suppression compte :", error);
      throw error;
    } finally {
      endSessionTransition();
    }
  };

  // ✅ Redirection
  const setRedirectToPayment = (commande) => {
    if (__DEV__) console.log("🔀 Redirection vers paiement programmée");
    setRedirectAfterLogin("Paiement");
    setPendingCommande(commande || null);
  };

  const clearRedirect = () => {
    setRedirectAfterLogin(null);
    setPendingCommande(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isGuest,
        loading,
        emailVerificationRequired,
        login,
        register,
        envoyerVerificationEmail,
        confirmerVerificationEmail,
        logout: () => {
          const result = logout();
          result.catch((error) => {
            console.error("Échec de déconnexion :", error);
          });
          return result;
        },
        loginWithGoogleIdToken,
        loginWithAppleIdToken,
        enterAppAsGuest,
        updateUserProfile,
        refreshUserProfile,
        updateUserAddress,
        sendPasswordResetEmail,
        changePassword,
        clearGuestCommands,
        removeGuestOrder,
        markGuestOrderAsPaid,
        redirectAfterLogin,
        setRedirectToPayment,
        clearRedirect,
        pendingCommande,
        // 🎬 Vidéo de bienvenue
        showLoginVideo,
        dismissLoginVideo,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
