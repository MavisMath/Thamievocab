import oxfordRaw from "@/data/oxford3000.json";
import { GOLDEN_ROOTS_80, type RootCategory } from "@/data/goldenRoots";
import { VOCAB_SEED, type WordUnit } from "@/data/vocabSeed";

export const OXFORD_8_TOPICS = [
  "Daily Life",
  "Work & Business",
  "Education",
  "Technology",
  "Health",
  "Society & Environment",
  "Travel",
  "Abstract & Emotions",
] as const;

export const ROOT_CATEGORIES: RootCategory[] = [
  "Hành động & Di chuyển",
  "Tư duy & Ngôn ngữ",
  "Giác quan & Cảm xúc",
  "Cấu trúc & Trạng thái",
];

export interface OxfordRawItem {
  id?: string;
  word: string;
  ipa?: string;
  root?: string;
  topic?: string;
  meaningVi?: string;
  mavisHook?: {
    phoneticJoke?: string;
    breakdown?: string;
    story?: string;
  };
  contextSentence?: {
    en?: string;
    targetWord?: string;
    fullEn?: string;
    fullVi?: string;
  };
}

export interface RootFamily {
  root: string;
  category: RootCategory;
  compounds: WordUnit[];
  rootUnit: WordUnit;
}

const GENERIC_JUNK_PATTERNS = [
  "gốc từ xuất hiện trong",
  "đọc lái vui với",
  "câu chuyện ghi nhớ",
];

function isCleanMeaning(text: string): boolean {
  const lower = text.trim().toLowerCase();
  if (!lower) return false;
  return !GENERIC_JUNK_PATTERNS.some((p) => lower.includes(p));
}

export function mapOxfordRawToWordUnit(raw: OxfordRawItem, idx: number): WordUnit {
  const word = (raw.word ?? "").trim();
  const slug = word.toLowerCase().replace(/[^a-z0-9]+/g, "-") || `w${idx}`;
  const targetWord = (raw.contextSentence?.targetWord || word).trim();
  const rawEn = (raw.contextSentence?.en || "").trim();
  const contextSentence = rawEn.includes("___")
    ? rawEn.replace(/_{3,}/g, "_____")
    : `We often use the word _____ in daily English.`;

  return {
    id: raw.id || `oxford_${slug}`,
    stage: "compounds",
    category: raw.topic?.trim() || "Daily Life",
    root: raw.root?.trim() ? raw.root.trim().toUpperCase() : "NONE",
    word,
    ipa: raw.ipa?.trim() || "/.../",
    meaning: raw.meaningVi?.trim() || "",
    mavisTip: {
      funnySound:
        raw.mavisHook?.phoneticJoke?.trim() || `Đọc lái vui với ${word}`,
      legoBreakdown:
        raw.mavisHook?.breakdown?.trim() || `Cấu tạo từ: ${word}`,
      story:
        raw.mavisHook?.story?.trim() || `Ghi nhớ nhanh từ ${word} qua ngữ cảnh.`,
    },
    contextSentence,
    answer: targetWord.toLowerCase(),
    vietnameseTranslation: raw.contextSentence?.fullVi?.trim() || "",
    reversePromptVi:
      raw.contextSentence?.fullVi?.trim() ||
      `Hãy đặt câu tiếng Anh với từ ${word} (${raw.meaningVi ?? ""}).`,
  };
}

export function getOxfordWordUnits(): WordUnit[] {
  const rawList = Array.isArray(oxfordRaw) ? (oxfordRaw as OxfordRawItem[]) : [];
  if (rawList.length > 0) {
    return rawList
      .filter((item) => Boolean(item?.word) && isCleanMeaning(item.meaningVi ?? ""))
      .map((item, idx) => mapOxfordRawToWordUnit(item, idx));
  }
  return VOCAB_SEED.filter((item) => item.stage === "compounds");
}

export function groupRootFamilies(words: WordUnit[]): RootFamily[] {
  const goldenMap = new Map(GOLDEN_ROOTS_80.map((g) => [g.root, g]));
  const grouped = new Map<string, WordUnit[]>();

  for (const w of words) {
    const r = (w.root ?? "NONE").trim().toUpperCase();
    if (!r || r === "NONE" || !goldenMap.has(r)) continue;
    const list = grouped.get(r) ?? [];
    list.push(w);
    grouped.set(r, list);
  }

  const families: RootFamily[] = [];
  for (const meta of GOLDEN_ROOTS_80) {
    const compounds = grouped.get(meta.root) ?? [];
    const sampleNames = compounds
      .slice(0, 3)
      .map((c) => c.word)
      .join(", ");

    const rootUnit: WordUnit = {
      id: `root-${meta.root.toLowerCase()}`,
      stage: "roots",
      category: meta.category,
      root: meta.root,
      word: meta.root,
      ipa: meta.ipa,
      meaning: meta.meaning,
      mavisTip: {
        funnySound: meta.funnySound,
        legoBreakdown: sampleNames
          ? `Gốc ${meta.root} (${meta.meaning}) xuất hiện trong: ${sampleNames}`
          : `Gốc ${meta.root} mang nghĩa cốt lõi: ${meta.meaning}`,
        story: meta.story,
      },
      contextSentence: sampleNames
        ? `The Latin/Greek root _____ means "${meta.meaning}" as in ${sampleNames}.`
        : `The Latin/Greek root _____ carries the core meaning "${meta.meaning}".`,
      answer: meta.root.toLowerCase(),
      vietnameseTranslation: `Gốc từ '${meta.root}' mang nghĩa "${meta.meaning}".`,
      reversePromptVi: `Gốc từ '${meta.root}' có nghĩa là ${meta.meaning}.`,
    };

    families.push({
      root: meta.root,
      category: meta.category,
      compounds,
      rootUnit,
    });
  }

  // Sắp xếp theo số lượng từ ghép giảm dần (giữ Top 80 gốc từ vàng)
  families.sort((a, b) => b.compounds.length - a.compounds.length);
  return families.slice(0, 80);
}
