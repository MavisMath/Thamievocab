"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from "firebase/auth";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Loader2,
  LogIn,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Users,
} from "lucide-react";
import { VOCAB_SEED, type WordUnit } from "@/data/vocabSeed";
import { isAdminEmail } from "@/lib/admin";
import {
  getFirebaseAuth,
  googleProvider,
  isFirebaseConfigured,
} from "@/lib/firebase";
import {
  batchImportOxfordCatalog,
  fetchAdminStats,
  type AdminStats,
} from "@/lib/firestoreSync";

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseImportInput(raw: string): WordUnit[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const stamp = Date.now();

  // Try JSON first
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed) as
      | WordUnit[]
      | { items?: WordUnit[] };
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.items)
      ? parsed.items
      : [];

    return list
      .filter((item) => Boolean(item?.word))
      .map((item, idx) => {
        const word = item.word.trim();
        const answer = (item.answer || word).trim().toLowerCase();
        const slug = word.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "word";
        return {
          id: item.id || `cat-${stamp}-${idx}-${slug}`,
          stage: item.stage === "roots" ? "roots" : "compounds",
          category: item.category || "Oxford 3000",
          word,
          ipa: item.ipa || "/.../",
          meaning: item.meaning || "",
          mavisTip: {
            funnySound: item.mavisTip?.funnySound || `Đọc lái vui với ${word}`,
            legoBreakdown:
              item.mavisTip?.legoBreakdown || `Tách gốc từ của ${word}`,
            story: item.mavisTip?.story || `Câu chuyện ghi nhớ ${word}`,
          },
          contextSentence: item.contextSentence?.includes("_____")
            ? item.contextSentence
            : `We use the word _____ in daily English.`,
          answer,
          vietnameseTranslation: item.vietnameseTranslation || "",
          reversePromptVi:
            item.reversePromptVi || `Hãy đặt câu với từ ${word}.`,
        };
      });
  }

  // Parse CSV
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const items: WordUnit[] = [];

  for (let r = 1; r < lines.length; r++) {
    const cols = splitCsvLine(lines[r]);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = cols[i] ?? "";
    });

    const word = (row.word ?? "").trim();
    if (!word) continue;

    const answer = (row.answer || word).trim().toLowerCase();
    const slug = word.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "word";

    items.push({
      id: `cat-${stamp}-${r}-${slug}`,
      stage: row.stage === "roots" ? "roots" : "compounds",
      category: row.category || "Oxford 3000",
      word,
      ipa: row.ipa || "/.../",
      meaning: row.meaning || "",
      mavisTip: {
        funnySound: row.funnysound || `Đọc lái vui với ${word}`,
        legoBreakdown: row.legobreakdown || `Tách gốc từ của ${word}`,
        story: row.story || `Câu chuyện ghi nhớ ${word}`,
      },
      contextSentence: row.contextsentence?.includes("_____")
        ? row.contextsentence
        : `We use the word _____ in daily English.`,
      answer,
      vietnameseTranslation: row.vietnamesetranslation || "",
      reversePromptVi: row.reversepromptvi || `Hãy đặt câu với từ ${word}.`,
    });
  }

  return items;
}

const SAMPLE_CSV = `word,ipa,meaning,category,funnySound,legoBreakdown,story,contextSentence,answer,vietnameseTranslation,reversePromptVi
construct,/kənˈstrʌkt/,xây dựng,Business,"Đọc lái: Cân chắc -> Cân đo chắc chắn để xây!","con- (cùng) + STRUCT (xây)","Cả đội thợ cùng cân đo chắc chắn rồi xây tòa nhà.","They plan to _____ a new bridge next year.",construct,"Họ dự định xây dựng một cây cầu mới vào năm tới.","Công ty sẽ xây dựng một văn phòng mới."`;

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [stats, setStats] = useState<AdminStats | null>(null);

  const [rawInput, setRawInput] = useState("");
  const [parsedPreview, setParsedPreview] = useState<WordUnit[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) return;

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const isAdmin = isAdminEmail(user?.email);

  useEffect(() => {
    if (!isAdmin || !isFirebaseConfigured) return;
    let cancelled = false;
    fetchAdminStats()
      .then((res) => {
        if (!cancelled) setStats(res);
      })
      .catch(() => {
        if (!cancelled) {
          setStats({
            learnerCount: 0,
            customWordsCount: 0,
            catalogWordsCount: 0,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const statsLoading = isAdmin && isFirebaseConfigured && stats === null;

  const handleSignIn = async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await signInWithPopup(auth, googleProvider);
  };

  const handleParse = (text: string) => {
    setRawInput(text);
    setParseError(null);
    setImportSuccess(null);
    if (!text.trim()) {
      setParsedPreview([]);
      return;
    }
    try {
      const items = parseImportInput(text);
      setParsedPreview(items);
      if (items.length === 0) {
        setParseError(
          "Không tìm thấy dữ liệu từ vựng hợp lệ trong nội dung vừa nhập."
        );
      }
    } catch {
      setParsedPreview([]);
      setParseError("Định dạng JSON hoặc CSV chưa hợp lệ. Vui lòng kiểm tra lại.");
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        handleParse(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleImportToFirestore = async () => {
    if (parsedPreview.length === 0) return;
    setIsImporting(true);
    setParseError(null);
    setImportSuccess(null);

    try {
      const count = await batchImportOxfordCatalog(parsedPreview);
      setImportSuccess(`Đã import thành công ${count} từ vào Firestore!`);
      const refreshed = await fetchAdminStats();
      setStats(refreshed);
      setRawInput("");
      setParsedPreview([]);
    } catch {
      setParseError(
        "Không thể ghi dữ liệu lên Firestore. Kiểm tra Firestore Rules hoặc cấu hình."
      );
    } finally {
      setIsImporting(false);
    }
  };

  const totalCreatedWords =
    VOCAB_SEED.length +
    (stats?.catalogWordsCount ?? 0) +
    (stats?.customWordsCount ?? 0);

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFBF5] via-[#FDF6EC] to-[#FBF1E4] text-[#3E2723]">
      <header className="border-b border-[#E8D8C8] bg-[#FFFBF5]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex shrink-0 items-center justify-center rounded-2xl border border-[#E5A93C]/30 bg-gradient-to-br from-[#FFFDF9] to-[#F9EFE3] p-1.5 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/thamiemavis-logo.png"
                alt="ThamieMavis Logo"
                className="h-9 w-9 object-contain"
              />
            </div>
            <div>
              <span className="block text-base font-black text-[#3E2723]">
                Thamie Vocab Admin
              </span>
              <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#D9777F]">
                THAMIEMAVIS ECOSYSTEM
              </span>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-[#EADFD2] bg-[#FFFBF5] px-4 py-2 text-xs font-black text-[#3E2723] transition hover:border-[#E5A93C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Về trang học</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {!authReady ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[#E5A93C]" />
          </div>
        ) : !isFirebaseConfigured ? (
          <div className="mx-auto max-w-lg rounded-3xl border-2 border-[#EADFD2] bg-white p-8 text-center">
            <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-[#D9777F]" />
            <h1 className="text-xl font-black">Chưa cấu hình Firebase</h1>
            <p className="mt-2 text-sm font-semibold text-[#3E2723]/75">
              Vui lòng thêm các biến môi trường{" "}
              <code className="rounded bg-[#FFF3DE] px-1.5 py-0.5 font-bold">
                NEXT_PUBLIC_FIREBASE_*
              </code>{" "}
              để sử dụng đăng nhập Admin và Cloud Firestore.
            </p>
          </div>
        ) : !user ? (
          <div className="mx-auto max-w-lg rounded-3xl border-2 border-[#EADFD2] bg-white p-8 text-center">
            <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-[#E5A93C]" />
            <h1 className="text-xl font-black">Đăng nhập Quản trị viên</h1>
            <p className="mt-2 text-sm font-semibold text-[#3E2723]/75">
              Chỉ tài khoản nằm trong{" "}
              <code className="rounded bg-[#FFF3DE] px-1.5 py-0.5 font-bold">
                NEXT_PUBLIC_ADMIN_EMAILS
              </code>{" "}
              mới có quyền truy cập trang này.
            </p>
            <button
              type="button"
              onClick={handleSignIn}
              className="btn-3d-cta mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-3 text-sm font-black"
            >
              <LogIn className="h-4 w-4" />
              <span>Đăng nhập bằng Google</span>
            </button>
          </div>
        ) : !isAdmin ? (
          <div className="mx-auto max-w-lg rounded-3xl border-2 border-[#F2D2D5] bg-white p-8 text-center">
            <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-[#B84650]" />
            <h1 className="text-xl font-black text-[#B84650]">
              Không có quyền truy cập
            </h1>
            <p className="mt-2 text-sm font-semibold text-[#3E2723]/75">
              Email <span className="font-black">{user.email}</span> không nằm
              trong danh sách quản trị viên.
            </p>
            <Link
              href="/"
              className="btn-3d-cta mt-5 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-black"
            >
              Quay lại trang chủ
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Stats */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-3xl border-2 border-[#EADFD2] bg-white p-5">
                <div className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#D9777F]">
                  <BookOpen className="h-4 w-4" />
                  <span>Tổng số từ đã tạo</span>
                </div>
                <p className="text-3xl font-black text-[#3E2723]">
                  {statsLoading ? "..." : totalCreatedWords}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#3E2723]/65">
                  Seed ({VOCAB_SEED.length}) + Catalog ({stats?.catalogWordsCount ?? 0}) + AI ({stats?.customWordsCount ?? 0})
                </p>
              </div>

              <div className="rounded-3xl border-2 border-[#EADFD2] bg-white p-5">
                <div className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#C87D12]">
                  <Users className="h-4 w-4" />
                  <span>Số người học</span>
                </div>
                <p className="text-3xl font-black text-[#3E2723]">
                  {statsLoading ? "..." : (stats?.learnerCount ?? 0)}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#3E2723]/65">
                  Tài khoản đã đồng bộ Firestore
                </p>
              </div>

              <div className="rounded-3xl border-2 border-[#EADFD2] bg-white p-5">
                <div className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#2D7A43]">
                  <Database className="h-4 w-4" />
                  <span>Bộ Oxford 3000 Cloud</span>
                </div>
                <p className="text-3xl font-black text-[#3E2723]">
                  {statsLoading ? "..." : (stats?.catalogWordsCount ?? 0)}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#3E2723]/65">
                  Từ đã import vào{" "}
                  <code className="font-bold">oxford_catalog</code>
                </p>
              </div>
            </div>

            {/* Bulk JSON / CSV Importer */}
            <div className="rounded-3xl border-2 border-[#EADFD2] bg-white p-6 sm:p-8">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-black text-[#3E2723]">
                    <FileSpreadsheet className="h-5 w-5 text-[#E5A93C]" />
                    <span>Import hàng loạt từ vựng (JSON / CSV)</span>
                  </h2>
                  <p className="mt-1 text-sm font-semibold text-[#3E2723]/75">
                    Dán nội dung JSON/CSV hoặc tải tệp lên để bổ sung vào bộ Oxford 3000 trên Firestore.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleParse(SAMPLE_CSV)}
                    className="cursor-pointer rounded-full border border-[#EADFD2] bg-[#FFFBF5] px-4 py-2 text-xs font-black text-[#3E2723] hover:border-[#E5A93C]"
                  >
                    Nạp mẫu CSV
                  </button>
                  <label className="btn-3d-surface inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black">
                    <Upload className="h-3.5 w-3.5 text-[#E5A93C]" />
                    <span>Chọn file .json / .csv</span>
                    <input
                      type="file"
                      accept=".json,.csv"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <textarea
                rows={7}
                value={rawInput}
                onChange={(e) => handleParse(e.target.value)}
                placeholder="Dán mảng JSON ([{ word, ipa, meaning, ... }]) hoặc CSV có dòng tiêu đề tại đây..."
                className="w-full rounded-2xl border-2 border-[#E6D6C3] bg-[#FFFBF5] p-4 font-mono text-xs font-semibold text-[#3E2723] placeholder:text-[#3E2723]/40 focus:border-[#E5A93C] focus:outline-none"
              />

              {parseError && (
                <div className="mt-3 rounded-2xl border border-[#F2D2D5] bg-[#FDF1F2] px-4 py-3 text-xs font-bold text-[#B84650]">
                  {parseError}
                </div>
              )}

              {importSuccess && (
                <div className="mt-3 flex items-center gap-2 rounded-2xl border border-[#CBE7D0] bg-[#F2FBF4] px-4 py-3 text-xs font-black text-[#2D7A43]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{importSuccess}</span>
                </div>
              )}

              {parsedPreview.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EFE4D6] bg-[#FFFBF5] p-4">
                  <div className="text-sm font-bold text-[#3E2723]">
                    Đã nhận diện{" "}
                    <span className="font-black text-[#C87D12]">
                      {parsedPreview.length} từ
                    </span>{" "}
                    hợp lệ (ví dụ:{" "}
                    {parsedPreview
                      .slice(0, 3)
                      .map((w) => w.word)
                      .join(", ")}
                    {parsedPreview.length > 3 ? "..." : ""}).
                  </div>

                  <button
                    type="button"
                    disabled={isImporting}
                    onClick={handleImportToFirestore}
                    className="btn-3d-cta inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-2.5 text-sm font-black disabled:opacity-60"
                  >
                    {isImporting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Đang import...</span>
                      </>
                    ) : (
                      <span>Import lên Firestore</span>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
