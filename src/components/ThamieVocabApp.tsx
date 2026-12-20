"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  KeyRound,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  OXFORD_TOPICS,
  VOCAB_SEED,
  type OxfordTopic,
  type VocabStage,
  type WordUnit,
} from "@/data/vocabSeed";
import {
  getFirebaseAuth,
  googleProvider,
  isFirebaseConfigured,
} from "@/lib/firebase";
import {
  fetchOxfordCatalogFromCloud,
  saveUserProgressToCloud,
  syncUserProgressOnLogin,
} from "@/lib/firestoreSync";
import {
  advanceSrsRecord,
  getLocalDateKey,
  isWordDue,
  type SrsMap,
} from "@/lib/srs";
import { Header } from "./Header";
import { GEMINI_KEY_STORAGE, SettingsModal } from "./SettingsModal";
import { StudyLoopModal } from "./StudyLoopModal";

const STORAGE_KEYS = {
  SRS: "thamie_vocab_srs_v1",
  CUSTOM_WORDS: "thamie_vocab_custom_words_v1",
  STREAK: "thamie_vocab_streak_v1",
  LAST_PRACTICE_DATE: "thamie_vocab_last_date_v1",
  SFX: "thamie_vocab_sfx_v1",
};

const STORAGE_EVENT = "thamie-vocab-storage";

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

function readStorage(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function ThamieVocabApp() {
  const [activeStage, setActiveStage] = useState<VocabStage>("roots");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reviewQueue, setReviewQueue] = useState<string[] | null>(null);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Firebase Auth & Cloud Catalog
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [catalogWords, setCatalogWords] = useState<WordUnit[]>([]);

  // AI Lesson Generator states
  const [selectedTopic, setSelectedTopic] = useState<OxfordTopic>("Technology");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<{
    code?: string;
    message: string;
  } | null>(null);

  const srsRaw = useSyncExternalStore(
    subscribeStorage,
    () => readStorage(STORAGE_KEYS.SRS, "{}"),
    () => "{}"
  );

  const customWordsRaw = useSyncExternalStore(
    subscribeStorage,
    () => readStorage(STORAGE_KEYS.CUSTOM_WORDS, "[]"),
    () => "[]"
  );

  const streakRaw = useSyncExternalStore(
    subscribeStorage,
    () => readStorage(STORAGE_KEYS.STREAK, "1"),
    () => "1"
  );

  const geminiApiKey = useSyncExternalStore(
    subscribeStorage,
    () => readStorage(GEMINI_KEY_STORAGE, ""),
    () => ""
  );

  const sfxRaw = useSyncExternalStore(
    subscribeStorage,
    () => readStorage(STORAGE_KEYS.SFX, "true"),
    () => "true"
  );

  const todayKey = useSyncExternalStore(
    subscribeStorage,
    () => getLocalDateKey(),
    () => ""
  );

  const srsMap: SrsMap = useMemo(() => {
    try {
      const parsed = JSON.parse(srsRaw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as SrsMap;
      }
    } catch {
      // Ignore parse errors
    }
    return {};
  }, [srsRaw]);

  const customWords: WordUnit[] = useMemo(() => {
    try {
      const parsed = JSON.parse(customWordsRaw);
      if (Array.isArray(parsed)) {
        return parsed as WordUnit[];
      }
    } catch {
      // Ignore parse errors
    }
    return [];
  }, [customWordsRaw]);

  const sfxEnabled = sfxRaw !== "false";

  const parsedStreak = Number(streakRaw);
  const streak =
    !Number.isNaN(parsedStreak) && parsedStreak >= 0 ? parsedStreak : 1;

  // Listen to Firebase Auth state & sync Firestore progress on login
  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) return;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) return;

      try {
        const localSrs = JSON.parse(readStorage(STORAGE_KEYS.SRS, "{}")) as SrsMap;
        const localWords = JSON.parse(
          readStorage(STORAGE_KEYS.CUSTOM_WORDS, "[]")
        ) as WordUnit[];
        const localStreak = Number(readStorage(STORAGE_KEYS.STREAK, "1")) || 1;
        const localLastDate = readStorage(STORAGE_KEYS.LAST_PRACTICE_DATE, "");

        const merged = await syncUserProgressOnLogin(currentUser, {
          srsMap: localSrs,
          customWords: Array.isArray(localWords) ? localWords : [],
          streak: localStreak,
          lastPracticeDate: localLastDate,
        });

        localStorage.setItem(STORAGE_KEYS.SRS, JSON.stringify(merged.srsMap));
        localStorage.setItem(
          STORAGE_KEYS.CUSTOM_WORDS,
          JSON.stringify(merged.customWords)
        );
        localStorage.setItem(STORAGE_KEYS.STREAK, String(merged.streak));
        if (merged.lastPracticeDate) {
          localStorage.setItem(
            STORAGE_KEYS.LAST_PRACTICE_DATE,
            merged.lastPracticeDate
          );
        }
        window.dispatchEvent(new Event(STORAGE_EVENT));
      } catch {
        // Ignore cloud sync errors and keep local trial data working
      }
    });

    return () => unsubscribe();
  }, []);

  // Load admin-imported Oxford 3000 catalog from Firestore if configured
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    fetchOxfordCatalogFromCloud()
      .then((words) => {
        if (words.length > 0) setCatalogWords(words);
      })
      .catch(() => {
        // Ignore catalog fetch error
      });
  }, []);

  const allItems = useMemo(() => {
    const map = new Map<string, WordUnit>();
    for (const item of VOCAB_SEED) map.set(item.id, item);
    for (const item of catalogWords) map.set(item.id, item);
    for (const item of customWords) map.set(item.id, item);
    return Array.from(map.values());
  }, [catalogWords, customWords]);

  const dueItems = useMemo(
    () => allItems.filter((item) => isWordDue(srsMap[item.id], todayKey)),
    [allItems, srsMap, todayKey]
  );

  const masteredCount = Object.keys(srsMap).length;

  const handleSignInGoogle = async () => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthNotice(
        "Chưa cấu hình biến môi trường Firebase (NEXT_PUBLIC_FIREBASE_*). Bạn vẫn có thể học ở chế độ Dùng thử!"
      );
      return;
    }
    setAuthLoading(true);
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setAuthNotice("Đăng nhập Google chưa hoàn tất hoặc đã bị hủy.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await signOut(auth);
  };

  const handleToggleSfx = () => {
    try {
      localStorage.setItem(STORAGE_KEYS.SFX, String(!sfxEnabled));
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // Ignore storage errors
    }
  };

  const handleSelectStage = (stage: VocabStage) => {
    setActiveStage(stage);
    setSelectedId(null);
    setReviewQueue(null);
  };

  const syncCloudIfLoggedIn = (nextState: {
    srsMap: SrsMap;
    streak: number;
    lastPracticeDate: string;
    customWords: WordUnit[];
  }) => {
    if (!user) return;
    saveUserProgressToCloud(user, nextState).catch(() => {
      // Keep local state even if offline
    });
  };

  const handleCompleteWord = (id: string) => {
    const currentDay = todayKey || getLocalDateKey();
    let nextSrs = srsMap;
    let nextStreak = streak;
    let nextLastDate = readStorage(STORAGE_KEYS.LAST_PRACTICE_DATE, "");

    try {
      nextSrs = {
        ...srsMap,
        [id]: advanceSrsRecord(srsMap[id], currentDay),
      };
      localStorage.setItem(STORAGE_KEYS.SRS, JSON.stringify(nextSrs));

      if (nextLastDate !== currentDay) {
        nextStreak = nextLastDate ? streak + 1 : Math.max(streak, 1);
        nextLastDate = currentDay;
        localStorage.setItem(STORAGE_KEYS.STREAK, String(nextStreak));
        localStorage.setItem(STORAGE_KEYS.LAST_PRACTICE_DATE, nextLastDate);
      }

      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // Ignore storage access errors
    }

    syncCloudIfLoggedIn({
      srsMap: nextSrs,
      streak: nextStreak,
      lastPracticeDate: nextLastDate,
      customWords,
    });

    if (reviewQueue) {
      if (reviewIndex + 1 < reviewQueue.length) {
        setReviewIndex((prev) => prev + 1);
      } else {
        setReviewQueue(null);
        setReviewIndex(0);
      }
    } else {
      setSelectedId(null);
    }
  };

  const handleSaveGeminiKey = (key: string) => {
    try {
      if (key) {
        localStorage.setItem(GEMINI_KEY_STORAGE, key);
      } else {
        localStorage.removeItem(GEMINI_KEY_STORAGE);
      }
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // Ignore storage errors
    }
  };

  const handleGenerateLesson = async () => {
    setIsGenerating(true);
    setGenerateError(null);

    try {
      const res = await fetch("/api/generate-lesson", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(geminiApiKey ? { "x-gemini-api-key": geminiApiKey } : {}),
        },
        body: JSON.stringify({
          topic: selectedTopic,
          existingWords: allItems.map((item) => item.word),
        }),
      });

      const data = (await res.json()) as {
        items?: WordUnit[];
        error?: string;
        message?: string;
      };

      if (!res.ok || !Array.isArray(data.items)) {
        setGenerateError({
          code: data.error,
          message:
            data.message ?? "Không thể tạo thêm bài học lúc này. Vui lòng thử lại.",
        });
        return;
      }

      const nextCustom = [...customWords, ...data.items];
      localStorage.setItem(
        STORAGE_KEYS.CUSTOM_WORDS,
        JSON.stringify(nextCustom)
      );
      window.dispatchEvent(new Event(STORAGE_EVENT));
      setActiveStage("compounds");

      syncCloudIfLoggedIn({
        srsMap,
        streak,
        lastPracticeDate: readStorage(STORAGE_KEYS.LAST_PRACTICE_DATE, ""),
        customWords: nextCustom,
      });
    } catch {
      setGenerateError({
        message: "Lỗi kết nối mạng tới máy chủ tạo bài học.",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStartDueReview = () => {
    if (dueItems.length === 0) return;
    setSelectedId(null);
    setReviewQueue(dueItems.map((item) => item.id));
    setReviewIndex(0);
  };

  const stageItems = allItems.filter((item) => item.stage === activeStage);

  const activeModalItem = useMemo(() => {
    if (reviewQueue && reviewQueue[reviewIndex]) {
      return allItems.find((item) => item.id === reviewQueue[reviewIndex]) ?? null;
    }
    if (selectedId) {
      return allItems.find((item) => item.id === selectedId) ?? null;
    }
    return null;
  }, [allItems, reviewIndex, reviewQueue, selectedId]);

  return (
    <div className="flex min-h-screen flex-col bg-[#FFFBF5] text-[#3E2723]">
      <Header
        activeStage={activeStage}
        onSelectStage={handleSelectStage}
        streak={streak}
        masteredCount={masteredCount}
        totalCount={allItems.length}
        user={user}
        authLoading={authLoading}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        geminiApiKey={geminiApiKey}
        onSaveGeminiKey={handleSaveGeminiKey}
        sfxEnabled={sfxEnabled}
        onToggleSfx={handleToggleSfx}
      />

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          {authNotice && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-[#F3D9B1] bg-[#FFF4DF] px-4 py-3 text-xs font-bold text-[#3E2723]">
              <span>{authNotice}</span>
              <button
                type="button"
                onClick={() => setAuthNotice(null)}
                className="cursor-pointer font-black text-[#D9777F] hover:underline"
              >
                Đóng
              </button>
            </div>
          )}

          {/* Stage Banner + SRS Review CTA */}
          <div className="mb-6 flex flex-col justify-between gap-4 rounded-3xl border border-[#EFE4D6] bg-white p-6 shadow-xs lg:flex-row lg:items-center">
            <div>
              <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#FDF1F2] px-3 py-1 text-xs font-extrabold text-[#D9777F]">
                {activeStage === "roots" ? (
                  <>
                    <Layers className="h-3.5 w-3.5" />
                    <span>Giai đoạn 1 • Nền tảng</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Giai đoạn 2 • Oxford 3000</span>
                  </>
                )}
              </div>
              <h1 className="text-2xl font-black tracking-tight text-[#3E2723] sm:text-3xl">
                {activeStage === "roots"
                  ? "Gốc Từ Quyền Lực"
                  : "Từ Ghép Oxford 3000 Theo Chủ Đề"}
              </h1>
              <p className="mt-1 text-sm font-semibold text-[#3E2723]/75">
                {activeStage === "roots"
                  ? "Nắm chắc gốc từ Latinh để mở khóa hàng trăm từ vựng mới bằng phương pháp Mavis."
                  : "Ghép tiền tố + gốc từ + hậu tố để ghi nhớ siêu tốc và mở rộng bộ từ Oxford 3000."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleStartDueReview}
                disabled={dueItems.length === 0}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full border-2 border-b-4 px-5 py-3 text-sm font-black transition ${
                  dueItems.length > 0
                    ? "border-[#D9777F] border-b-[#B85760] bg-[#FDF1F2] text-[#3E2723] hover:bg-[#fae2e4]"
                    : "cursor-not-allowed border-[#EADFD2] border-b-[#DCCBB8] bg-[#FFFBF5] text-[#3E2723]/45"
                }`}
              >
                <RotateCcw className="h-4 w-4 text-[#D9777F]" />
                <span>Ôn tập từ đến hạn ({dueItems.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (stageItems.length > 0) {
                    setReviewQueue(null);
                    setSelectedId(stageItems[0].id);
                  }
                }}
                className="btn-3d-cta inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-black"
              >
                <span>Luyện tập ngay</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Oxford 3000 AI Topic Generator Bar */}
          <div className="mb-8 rounded-3xl border border-[#F3E6D3] bg-[#FFF7EA] p-4 sm:p-5">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#C87D12]">
                  <Sparkles className="h-4 w-4" />
                  <span>Mở rộng 3.000 từ Oxford bằng AI</span>
                </div>
                <p className="text-sm font-bold text-[#3E2723]/80">
                  Chọn chủ đề để AI tự động tách gốc từ (Prefix + Root + Suffix) và chế câu liên kết Mavis.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Chọn chủ đề Oxford 3000"
                  value={selectedTopic}
                  onChange={(e) => setSelectedTopic(e.target.value as OxfordTopic)}
                  className="rounded-full border-2 border-[#E6D6C3] bg-white px-4 py-2.5 text-sm font-extrabold text-[#3E2723] focus:border-[#E5A93C] focus:outline-none"
                >
                  {OXFORD_TOPICS.map((topic) => (
                    <option key={topic} value={topic}>
                      {topic}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={handleGenerateLesson}
                  className="btn-3d-cta inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-black disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Đang tạo 5 từ...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span>+ Tạo thêm 5 từ theo chủ đề</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {generateError && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F2D2D5] bg-[#FDF1F2] px-4 py-3 text-xs font-bold text-[#B84650]">
                <span>{generateError.message}</span>
                {(generateError.code === "MISSING_API_KEY" ||
                  generateError.code === "GEMINI_API_ERROR") && (
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    className="btn-3d-surface inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-[#E5A93C]" />
                    <span>Mở Cài đặt Key</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Lesson Cards Grid */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {stageItems.map((item, idx) => {
              const srs = srsMap[item.id];
              const due = isWordDue(srs, todayKey);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setReviewQueue(null);
                    setSelectedId(item.id);
                  }}
                  className="group flex cursor-pointer flex-col justify-between rounded-3xl border-2 border-[#EADFD2] border-b-[5px] border-b-[#DCCBB8] bg-white p-6 text-left transition-all hover:-translate-y-0.5 hover:border-[#E5A93C] hover:border-b-[#D19428] active:translate-y-0.5"
                >
                  <div>
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-[#FFF3DE] px-3 py-1 text-xs font-extrabold text-[#3E2723]">
                        #{idx + 1} • {item.category}
                      </span>

                      {srs && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold ${
                            due
                              ? "bg-[#FDF1F2] text-[#B84650]"
                              : "bg-[#EAF7EC] text-[#2D7A43]"
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Đã thuộc (Level {srs.level})</span>
                        </span>
                      )}
                    </div>

                    <h2 className="text-2xl font-black tracking-tight text-[#3E2723] group-hover:text-[#C87D12]">
                      {item.word}
                    </h2>
                    <p className="mt-0.5 text-sm font-bold text-[#D9777F]">
                      {item.ipa}
                    </p>
                    <p className="mt-3 text-base font-bold text-[#3E2723]/85">
                      {item.meaning}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[#F4ECE1] pt-3.5 text-xs font-extrabold text-[#3E2723]/65 group-hover:text-[#3E2723]">
                    {srs ? (
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5 text-[#D9777F]" />
                        {due
                          ? "Đến hạn ôn tập hôm nay"
                          : `Ôn lại: ${srs.nextReviewAt}`}
                      </span>
                    ) : (
                      <span>Bấm để mở vòng học 5 bước</span>
                    )}
                    <ArrowRight className="h-4 w-4 text-[#E5A93C] transition-transform group-hover:translate-x-1" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {activeModalItem && (
        <StudyLoopModal
          key={activeModalItem.id}
          item={activeModalItem}
          allItems={allItems}
          reviewProgress={
            reviewQueue
              ? { current: reviewIndex + 1, total: reviewQueue.length }
              : null
          }
          sfxEnabled={sfxEnabled}
          geminiApiKey={geminiApiKey}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onClose={() => {
            setSelectedId(null);
            setReviewQueue(null);
            setReviewIndex(0);
          }}
          onComplete={handleCompleteWord}
        />
      )}

      {isSettingsOpen && (
        <SettingsModal
          initialKey={geminiApiKey}
          onSaveKey={handleSaveGeminiKey}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}
    </div>
  );
}
