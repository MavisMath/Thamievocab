import type { User } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import type { WordUnit } from "@/data/vocabSeed";
import {
  normalizeUserProfile,
  type CustomMavisMap,
  type UserProfile,
} from "@/lib/personalization";
import { normalizeSrsMap, type SrsMap } from "@/utils/srsEngine";
import { getFirebaseDb } from "@/lib/firebase";

export interface UserProgressPayload {
  srsMap: SrsMap;
  streak: number;
  lastPracticeDate: string;
  dailyCompletedCount: number;
  dailyCompletedDate: string;
  customWords: WordUnit[];
  customMavisTips: CustomMavisMap;
  profile: UserProfile;
}

function mergeSrsMaps(localMap: SrsMap, cloudMap: SrsMap): SrsMap {
  const merged: SrsMap = { ...cloudMap };
  for (const [id, localRec] of Object.entries(localMap)) {
    const cloudRec = merged[id];
    if (
      !cloudRec ||
      localRec.lastReviewedAt > cloudRec.lastReviewedAt ||
      (localRec.lastReviewedAt === cloudRec.lastReviewedAt &&
        localRec.stage > cloudRec.stage)
    ) {
      merged[id] = localRec;
    }
  }
  return merged;
}

function mergeWordLists(
  localWords: WordUnit[],
  cloudWords: WordUnit[]
): WordUnit[] {
  const map = new Map<string, WordUnit>();
  for (const w of cloudWords) {
    if (w?.id) map.set(w.id, w);
  }
  for (const w of localWords) {
    if (w?.id && !map.has(w.id)) map.set(w.id, w);
  }
  return Array.from(map.values());
}

function mergeCustomMavis(
  localTips: CustomMavisMap,
  cloudTips: CustomMavisMap
): CustomMavisMap {
  return { ...cloudTips, ...localTips };
}

export async function syncUserProgressOnLogin(
  user: User,
  localState: UserProgressPayload
): Promise<UserProgressPayload> {
  const db = getFirebaseDb();
  if (!db) return localState;

  const userRootRef = doc(db, "users", user.uid);
  const profileRef = doc(db, "users", user.uid, "profile", "main");
  const vocabProgressRef = doc(db, "users", user.uid, "vocabProgress", "main");

  const [rootSnap, profileSnap, progressSnap] = await Promise.all([
    getDoc(userRootRef),
    getDoc(profileRef),
    getDoc(vocabProgressRef),
  ]);

  let cloudSrs: SrsMap = {};
  let cloudWords: WordUnit[] = [];
  let cloudMavis: CustomMavisMap = {};
  let cloudStreak = 1;
  let cloudLastDate = "";
  let cloudDailyCount = 0;
  let cloudDailyDate = "";
  let cloudProfile: UserProfile | null = null;

  if (rootSnap.exists()) {
    const rootData = rootSnap.data() as Partial<UserProgressPayload>;
    cloudSrs = normalizeSrsMap(rootData.srsMap);
    cloudWords = Array.isArray(rootData.customWords) ? rootData.customWords : [];
    cloudStreak = typeof rootData.streak === "number" ? rootData.streak : 1;
    cloudLastDate =
      typeof rootData.lastPracticeDate === "string"
        ? rootData.lastPracticeDate
        : "";
  }

  if (profileSnap.exists()) {
    const pData = profileSnap.data() as {
      profile?: unknown;
      streak?: number;
      lastPracticeDate?: string;
      dailyCompletedCount?: number;
      dailyCompletedDate?: string;
    };
    if (pData.profile) {
      cloudProfile = normalizeUserProfile(pData.profile);
    }
    if (typeof pData.streak === "number") cloudStreak = pData.streak;
    if (typeof pData.lastPracticeDate === "string")
      cloudLastDate = pData.lastPracticeDate;
    if (typeof pData.dailyCompletedCount === "number")
      cloudDailyCount = pData.dailyCompletedCount;
    if (typeof pData.dailyCompletedDate === "string")
      cloudDailyDate = pData.dailyCompletedDate;
  }

  if (progressSnap.exists()) {
    const vData = progressSnap.data() as {
      srsMap?: unknown;
      customWords?: WordUnit[];
      customMavisTips?: CustomMavisMap;
    };
    cloudSrs = mergeSrsMaps(cloudSrs, normalizeSrsMap(vData.srsMap));
    if (Array.isArray(vData.customWords)) {
      cloudWords = mergeWordLists(cloudWords, vData.customWords);
    }
    if (vData.customMavisTips && typeof vData.customMavisTips === "object") {
      cloudMavis = vData.customMavisTips;
    }
  }

  const mergedProfile =
    cloudProfile && cloudProfile.onboardingDone
      ? cloudProfile
      : localState.profile.onboardingDone
      ? localState.profile
      : cloudProfile ?? {
          ...localState.profile,
          nickname: user.displayName || localState.profile.nickname,
        };

  const mergedDailyDate =
    localState.dailyCompletedDate >= cloudDailyDate
      ? localState.dailyCompletedDate
      : cloudDailyDate;
  const mergedDailyCount =
    localState.dailyCompletedDate === cloudDailyDate
      ? Math.max(localState.dailyCompletedCount, cloudDailyCount)
      : localState.dailyCompletedDate > cloudDailyDate
      ? localState.dailyCompletedCount
      : cloudDailyCount;

  const merged: UserProgressPayload = {
    srsMap: mergeSrsMaps(normalizeSrsMap(localState.srsMap), cloudSrs),
    customWords: mergeWordLists(localState.customWords, cloudWords),
    customMavisTips: mergeCustomMavis(localState.customMavisTips, cloudMavis),
    streak: Math.max(localState.streak, cloudStreak),
    lastPracticeDate:
      localState.lastPracticeDate > cloudLastDate
        ? localState.lastPracticeDate
        : cloudLastDate,
    dailyCompletedCount: mergedDailyCount,
    dailyCompletedDate: mergedDailyDate,
    profile: mergedProfile,
  };

  await saveUserProgressToCloud(user, merged);
  return merged;
}

export async function saveUserProgressToCloud(
  user: User,
  state: UserProgressPayload
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const userRootRef = doc(db, "users", user.uid);
  const profileRef = doc(db, "users", user.uid, "profile", "main");
  const vocabProgressRef = doc(db, "users", user.uid, "vocabProgress", "main");

  await Promise.all([
    setDoc(
      userRootRef,
      {
        uid: user.uid,
        email: user.email ?? "",
        displayName: state.profile.nickname || user.displayName || "",
        photoURL: user.photoURL ?? "",
        customWords: state.customWords,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ),
    setDoc(
      profileRef,
      {
        profile: state.profile,
        streak: state.streak,
        lastPracticeDate: state.lastPracticeDate,
        dailyCompletedCount: state.dailyCompletedCount,
        dailyCompletedDate: state.dailyCompletedDate,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ),
    setDoc(
      vocabProgressRef,
      {
        srsMap: state.srsMap,
        customWords: state.customWords,
        customMavisTips: state.customMavisTips,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ),
  ]);
}

export async function fetchOxfordCatalogFromCloud(): Promise<WordUnit[]> {
  const db = getFirebaseDb();
  if (!db) return [];

  const snap = await getDocs(collection(db, "oxford_catalog"));
  const list: WordUnit[] = [];
  snap.forEach((d) => {
    const data = d.data() as WordUnit;
    if (data?.word) {
      list.push({ ...data, id: data.id || d.id });
    }
  });
  return list;
}

export async function batchImportOxfordCatalog(
  items: WordUnit[]
): Promise<number> {
  const db = getFirebaseDb();
  if (!db || items.length === 0) return 0;

  let imported = 0;
  for (let i = 0; i < items.length; i += 400) {
    const chunk = items.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const item of chunk) {
      const ref = doc(db, "oxford_catalog", item.id);
      batch.set(ref, item, { merge: true });
      imported++;
    }
    await batch.commit();
  }
  return imported;
}

export interface AdminStats {
  learnerCount: number;
  customWordsCount: number;
  catalogWordsCount: number;
}

export async function fetchAdminStats(): Promise<AdminStats> {
  const db = getFirebaseDb();
  if (!db) {
    return { learnerCount: 0, customWordsCount: 0, catalogWordsCount: 0 };
  }

  const [usersSnap, catalogSnap] = await Promise.all([
    getDocs(collection(db, "users")),
    getDocs(collection(db, "oxford_catalog")),
  ]);

  let customWordsCount = 0;
  usersSnap.forEach((d) => {
    const data = d.data() as { customWords?: unknown[] };
    if (Array.isArray(data.customWords)) {
      customWordsCount += data.customWords.length;
    }
  });

  return {
    learnerCount: usersSnap.size,
    customWordsCount,
    catalogWordsCount: catalogSnap.size,
  };
}
