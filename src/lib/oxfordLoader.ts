import oxfordRaw from "@/data/oxford3000.json";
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
  compounds: WordUnit[];
  rootUnit: WordUnit;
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
      .filter((item) => Boolean(item?.word))
      .map((item, idx) => mapOxfordRawToWordUnit(item, idx));
  }
  // Fallback về seed compounds nếu oxford3000.json chưa được sinh dữ liệu
  return VOCAB_SEED.filter((item) => item.stage === "compounds").map((item) => ({
    ...item,
    root:
      item.word === "inspect"
        ? "SPECT"
        : item.word === "reject"
        ? "JECT"
        : item.word === "transport"
        ? "PORT"
        : item.word === "predict"
        ? "DICT"
        : item.word === "extract"
        ? "TRACT"
        : "NONE",
  }));
}

export function groupRootFamilies(words: WordUnit[]): RootFamily[] {
  const seedRootsMap = new Map<string, WordUnit>();
  for (const item of VOCAB_SEED) {
    if (item.stage === "roots") {
      seedRootsMap.set(item.word.toUpperCase(), item);
    }
  }

  const grouped = new Map<string, WordUnit[]>();
  for (const w of words) {
    const r = (w.root ?? "NONE").trim().toUpperCase();
    if (!r || r === "NONE") continue;
    const list = grouped.get(r) ?? [];
    list.push(w);
    grouped.set(r, list);
  }

  const families: RootFamily[] = [];
  for (const [root, compounds] of grouped.entries()) {
    const existingRoot = seedRootsMap.get(root);
    const sample = compounds[0];
    const rootUnit: WordUnit = existingRoot ?? {
      id: `root-${root.toLowerCase()}`,
      stage: "roots",
      category: `Gốc từ (${compounds.length} từ ghép)`,
      root,
      word: root,
      ipa: sample?.ipa ?? "/.../",
      meaning: `Gốc từ xuất hiện trong ${compounds
        .slice(0, 3)
        .map((c) => c.word)
        .join(", ")}`,
      mavisTip: {
        funnySound:
          sample?.mavisTip.funnySound ?? `Liên kết âm thanh gốc từ ${root}`,
        legoBreakdown:
          sample?.mavisTip.legoBreakdown ??
          `Gốc ${root} kết hợp tiền tố/hậu tố tạo thành ${compounds.length} từ Oxford.`,
        story:
          sample?.mavisTip.story ??
          `Nhớ gốc ${root} để mở khóa nhanh ${compounds.length} từ ghép.`,
      },
      contextSentence: `The root _____ appears in Oxford words like ${compounds
        .slice(0, 2)
        .map((c) => c.word)
        .join(" and ")}.`,
      answer: root.toLowerCase(),
      vietnameseTranslation: `Gốc từ '${root}' xuất hiện trong các từ Oxford như ${compounds
        .slice(0, 2)
        .map((c) => c.word)
        .join(" và ")}.`,
      reversePromptVi: `Gốc từ '${root}' là nền tảng của nhiều từ ghép Oxford.`,
    };

    families.push({ root, compounds, rootUnit });
  }

  // Sắp xếp theo số lượng từ ghép giảm dần
  families.sort((a, b) => b.compounds.length - a.compounds.length);
  return families;
}
