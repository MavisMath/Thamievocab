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
import type { SrsMap } from "@/lib/srs";
import { getFirebaseDb } from "@/lib/firebase";

export interface UserProgressPayload {
  srsMap: SrsMap;
  streak: number;
  lastPracticeDate: string;
  customWords: WordUnit[];
}

function mergeSrsMaps(localMap: SrsMap, cloudMap: SrsMap): SrsMap {
  const merged: SrsMap = { ...cloudMap };
  for (const [id, localRec] of Object.entries(localMap)) {
    const cloudRec = merged[id];
    if (
      !cloudRec ||
      localRec.level > cloudRec.level ||
      (localRec.level === cloudRec.level &&
        localRec.lastReviewedAt > cloudRec.lastReviewedAt)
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

export async function syncUserProgressOnLogin(
  user: User,
  localState: UserProgressPayload
): Promise<UserProgressPayload> {
  const db = getFirebaseDb();
  if (!db) return localState;

  const userRef = doc(db, "users", user.uid);
  const snap = await getDoc(userRef);

  let merged = localState;

  if (snap.exists()) {
    const data = snap.data() as Partial<UserProgressPayload>;
    const cloudSrs = data.srsMap ?? {};
    const cloudWords = Array.isArray(data.customWords) ? data.customWords : [];
    const cloudStreak = typeof data.streak === "number" ? data.streak : 1;
    const cloudLastDate =
      typeof data.lastPracticeDate === "string" ? data.lastPracticeDate : "";

    merged = {
      srsMap: mergeSrsMaps(localState.srsMap, cloudSrs),
      customWords: mergeWordLists(localState.customWords, cloudWords),
      streak: Math.max(localState.streak, cloudStreak),
      lastPracticeDate:
        localState.lastPracticeDate > cloudLastDate
          ? localState.lastPracticeDate
          : cloudLastDate,
    };
  }

  await setDoc(
    userRef,
    {
      uid: user.uid,
      email: user.email ?? "",
      displayName: user.displayName ?? "",
      photoURL: user.photoURL ?? "",
      srsMap: merged.srsMap,
      streak: merged.streak,
      lastPracticeDate: merged.lastPracticeDate,
      customWords: merged.customWords,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  return merged;
}

export async function saveUserProgressToCloud(
  user: User,
  state: UserProgressPayload
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const userRef = doc(db, "users", user.uid);
  await setDoc(
    userRef,
    {
      uid: user.uid,
      email: user.email ?? "",
      displayName: user.displayName ?? "",
      photoURL: user.photoURL ?? "",
      srsMap: state.srsMap,
      streak: state.streak,
      lastPracticeDate: state.lastPracticeDate,
      customWords: state.customWords,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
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
  // Firestore writeBatch limit is 500 ops per batch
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
