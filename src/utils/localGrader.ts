export interface LocalGradeResult {
  isPass: boolean;
  score: number;
  feedbackVi: string;
  naturalSuggestion: string;
  isLocal: boolean;
}

const EN_STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "to",
  "of",
  "in",
  "on",
  "at",
  "for",
  "with",
  "by",
  "and",
  "or",
  "it",
  "this",
  "that",
  "these",
  "those",
  "they",
  "we",
  "you",
  "i",
  "he",
  "she",
  "will",
  "would",
  "can",
  "could",
  "should",
  "have",
  "has",
  "had",
  "do",
  "does",
  "did",
]);

const VI_STOP_WORDS = new Set([
  "là",
  "và",
  "của",
  "có",
  "được",
  "cho",
  "với",
  "trong",
  "ở",
  "một",
  "những",
  "các",
  "này",
  "đó",
  "kia",
  "sẽ",
  "đã",
  "đang",
  "rất",
  "để",
  "vì",
  "khi",
  "thì",
  "từ",
  "câu",
  "vào",
  "ra",
  "lên",
  "xuống",
  "về",
  "như",
  "nhưng",
  "mà",
  "bị",
  "nên",
]);

function normalizeAndTokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function getContentTokens(tokens: string[], stopWords: Set<string>): string[] {
  const filtered = tokens.filter((t) => t.length > 1 && !stopWords.has(t));
  return filtered.length > 0 ? filtered : tokens;
}

function hasTargetWordOrInflection(
  userTokens: string[],
  targetWord: string
): boolean {
  const target = targetWord.trim().toLowerCase();
  if (!target) return true;
  const stem = target.length > 4 && target.endsWith("e") ? target.slice(0, -1) : target;

  return userTokens.some(
    (token) =>
      token === target ||
      token === `${target}s` ||
      token === `${target}es` ||
      token === `${target}ed` ||
      token === `${target}d` ||
      token === `${target}ing` ||
      token === `${stem}ing` ||
      token === `${stem}ed` ||
      token.includes(target)
  );
}

export function gradeTranslationLocally(
  userInput: string,
  expectedSentence: string,
  targetWord: string,
  direction: "en-to-vi" | "vi-to-en",
  meaningVi?: string,
  isExactPairSentence: boolean = true
): LocalGradeResult {
  const userTokens = normalizeAndTokenize(userInput);
  if (userTokens.length === 0) {
    return {
      isPass: false,
      score: 0,
      feedbackVi: "Bạn chưa nhập bản dịch nào.",
      naturalSuggestion: expectedSentence,
      isLocal: true,
    };
  }

  if (direction === "vi-to-en") {
    const hasTarget = hasTargetWordOrInflection(userTokens, targetWord);
    const expectedKeywords = getContentTokens(
      normalizeAndTokenize(expectedSentence),
      EN_STOP_WORDS
    );
    const userSet = new Set(userTokens);

    let overlapCount = 0;
    for (const kw of expectedKeywords) {
      if (userSet.has(kw) || userTokens.some((ut) => ut.startsWith(kw.slice(0, 4)) && kw.length >= 4)) {
        overlapCount++;
      }
    }

    const ratio =
      expectedKeywords.length > 0 ? overlapCount / expectedKeywords.length : 1;

    // If expectedSentence matches the Vietnamese prompt 1-to-1, require >= 50% keyword overlap.
    // Otherwise (custom seed reversePromptVi), require targetWord + at least 3 words.
    const isPass = isExactPairSentence
      ? hasTarget && ratio >= 0.5
      : hasTarget && userTokens.length >= 3;

    const score = isExactPairSentence
      ? Math.min(100, Math.round((hasTarget ? 40 : 0) + ratio * 60))
      : hasTarget && userTokens.length >= 3
      ? 85
      : 45;

    return {
      isPass,
      score,
      feedbackVi: !hasTarget
        ? `Câu tiếng Anh cần có từ mục tiêu "${targetWord}".`
        : isPass
        ? "Chuẩn xác! Bạn đã dùng đúng từ mục tiêu và diễn đạt sát nghĩa."
        : "Đã có từ mục tiêu nhưng câu dịch còn thiếu một số từ khóa chính.",
      naturalSuggestion: expectedSentence,
      isLocal: true,
    };
  }

  // direction === "en-to-vi"
  const expectedKeywords = getContentTokens(
    normalizeAndTokenize(expectedSentence),
    VI_STOP_WORDS
  );
  const userSet = new Set(userTokens);

  let overlapCount = 0;
  for (const kw of expectedKeywords) {
    if (userSet.has(kw)) {
      overlapCount++;
    }
  }

  const ratio =
    expectedKeywords.length > 0 ? overlapCount / expectedKeywords.length : 1;

  // Also check if userInput contains any core meaningVi phrase
  const lowerInput = userInput.toLowerCase();
  const meaningParts = (meaningVi ?? "")
    .toLowerCase()
    .split(/[,;/]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
  const matchesMeaningVi = meaningParts.some((part) => lowerInput.includes(part));

  const isPass = ratio >= 0.45 || (matchesMeaningVi && userTokens.length >= 3);
  const score = Math.min(
    100,
    Math.max(matchesMeaningVi ? 75 : 0, Math.round(ratio * 100))
  );

  return {
    isPass,
    score,
    feedbackVi: isPass
      ? "Chính xác! Bản dịch tiếng Việt của bạn nắm đúng ý chính."
      : "Bản dịch chưa sát nghĩa câu mẫu lắm. Bạn xem gợi ý bên dưới rồi sửa lại nhé!",
    naturalSuggestion: expectedSentence,
    isLocal: true,
  };
}
