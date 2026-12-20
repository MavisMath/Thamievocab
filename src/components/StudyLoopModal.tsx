"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  KeyRound,
  Languages,
  Lightbulb,
  Loader2,
  Mic,
  MicOff,
  Puzzle,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { VOCAB_SEED, type VocabItem } from "@/data/vocabSeed";

interface StudyLoopModalProps {
  item: VocabItem;
  allItems?: VocabItem[];
  reviewProgress?: { current: number; total: number } | null;
  sfxEnabled?: boolean;
  geminiApiKey: string;
  onOpenSettings: () => void;
  onClose: () => void;
  onComplete: (id: string) => void;
}

type LoopStep = 0 | 1 | 2 | 3 | 4 | 5;

interface SpeechRecognitionResultLike {
  0: { transcript: string };
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface GradeResult {
  isPass: boolean;
  score: number;
  feedbackVi: string;
  naturalSuggestion: string;
}

function speakEnglish(text: string, rate: number = 0.9) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = rate;
  window.speechSynthesis.speak(utterance);
}

function playSuccessChime() {
  if (typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.26);
    });
  } catch {
    // Ignore audio context errors
  }
}

function matchesTargetWord(transcript: string, target: string): boolean {
  const cleanTarget = target.trim().toLowerCase();
  const words = transcript
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return words.includes(cleanTarget);
}

function MavisTipCard({ item }: { item: VocabItem }) {
  return (
    <div className="space-y-3 rounded-2xl border border-[#F3E6D3] bg-[#FFFBF5] p-4 sm:p-5">
      <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-[#D9777F]">
        <Sparkles className="h-4 w-4" />
        <span>Mẹo nhớ Mavis</span>
      </div>

      <div className="grid gap-2.5 text-sm leading-relaxed">
        <div className="flex items-start gap-2.5 rounded-xl border border-[#EFE4D6] bg-white p-3">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A93C]" />
          <div>
            <span className="font-extrabold text-[#3E2723]">
              Âm thanh tương tự:{" "}
            </span>
            <span className="font-semibold text-[#3E2723]/85">
              {item.mavisTip.funnySound}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-[#EFE4D6] bg-white p-3">
          <Puzzle className="mt-0.5 h-4 w-4 shrink-0 text-[#D9777F]" />
          <div>
            <span className="font-extrabold text-[#3E2723]">
              Tách gốc từ:{" "}
            </span>
            <span className="font-semibold text-[#3E2723]/85">
              {item.mavisTip.legoBreakdown}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-[#EFE4D6] bg-white p-3">
          <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#8D6E63]" />
          <div>
            <span className="font-extrabold text-[#3E2723]">Câu chuyện: </span>
            <span className="font-semibold text-[#3E2723]/85">
              {item.mavisTip.story}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StudyLoopModal({
  item,
  allItems = VOCAB_SEED,
  reviewProgress = null,
  sfxEnabled = true,
  geminiApiKey,
  onOpenSettings,
  onClose,
  onComplete,
}: StudyLoopModalProps) {
  // 0 = Mẹo nhớ Mavis đầu phiên, 1..5 = 5 bước tuần tự
  const [step, setStep] = useState<LoopStep>(0);
  const [showMavisPopover, setShowMavisPopover] = useState(false);

  // Step 1 state
  const [speechRate, setSpeechRate] = useState<0.9 | 0.7>(0.9);

  // Step 2 state (2.1 English options -> 2.2 Vietnamese meaning options)
  const [round2, setRound2] = useState<1 | 2>(1);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [round2Status, setRound2Status] = useState<"idle" | "correct" | "wrong">(
    "idle"
  );

  // Step 3 state (Speech Recognition)
  const [isListening, setIsListening] = useState(false);
  const [speechTranscript, setSpeechTranscript] = useState("");
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [step3Matched, setStep3Matched] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Step 4 state (Fill in the blank with per-letter error highlighting)
  const [typedAnswer, setTypedAnswer] = useState("");
  const [step4Submitted, setStep4Submitted] = useState(false);

  // Step 5 state (2-way translation with Gemini)
  const [round5, setRound5] = useState<1 | 2>(1);
  const [translationInput, setTranslationInput] = useState("");
  const [isGrading, setIsGrading] = useState(false);
  const [gradeResult, setGradeResult] = useState<GradeResult | null>(null);
  const [gradeError, setGradeError] = useState<{
    code?: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const fullSentence = useMemo(
    () => item.contextSentence.replace("_____", item.answer),
    [item]
  );

  const sentenceParts = useMemo(
    () => item.contextSentence.split("_____"),
    [item.contextSentence]
  );

  // 4 lựa chọn trắc nghiệm cố định theo item (1 đúng + 3 nhiễu)
  const quizOptions = useMemo(() => {
    const pool = allItems.length >= 4 ? allItems : VOCAB_SEED;
    const sameStage = pool.filter(
      (x) => x.stage === item.stage && x.id !== item.id
    );
    const otherStage = pool.filter(
      (x) => x.stage !== item.stage && x.id !== item.id
    );
    const distractors = [...sameStage, ...otherStage].slice(0, 3);
    const insertIdx =
      (item.word.charCodeAt(0) + item.answer.length) % (distractors.length + 1);
    const options = [...distractors];
    options.splice(insertIdx, 0, item);
    return options;
  }, [allItems, item]);

  const progressPercent = step === 0 ? 0 : (step / 5) * 100;

  const handleSelectRound2Option = (optionId: string) => {
    setSelectedOptionId(optionId);
    if (optionId === item.id) {
      setRound2Status("correct");
    } else {
      setRound2Status("wrong");
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  const startListening = () => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Recognition) {
      setSpeechError(
        "Trình duyệt hiện tại không hỗ trợ Web Speech API. Bạn có thể bấm 'Bỏ qua mic (môi trường ồn)' để tiếp tục."
      );
      return;
    }

    setSpeechError(null);
    setSpeechTranscript("");

    try {
      recognitionRef.current?.stop();
      const recognition = new Recognition();
      recognition.lang = "en-US";
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let combined = "";
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0].transcript + " ";
        }
        const trimmed = combined.trim();
        setSpeechTranscript(trimmed);

        if (matchesTargetWord(trimmed, item.answer)) {
          setStep3Matched(true);
          setIsListening(false);
          if (sfxEnabled) {
            playSuccessChime();
          }
          recognition.stop();
        }
      };

      recognition.onerror = (event: { error: string }) => {
        setIsListening(false);
        if (event.error === "not-allowed") {
          setSpeechError(
            "Chưa được cấp quyền Micro. Hãy bật quyền Micro hoặc dùng nút bỏ qua bên dưới."
          );
        } else if (event.error !== "aborted") {
          setSpeechError(
            "Không nghe rõ giọng nói. Bạn thử nói lại gần mic hơn nhé!"
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setSpeechError("Không thể khởi động Micro. Bạn thử lại hoặc bỏ qua mic nhé.");
    }
  };

  const handleGradeTranslation = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = translationInput.trim();
    if (!trimmed) return;

    setIsGrading(true);
    setGradeError(null);
    setGradeResult(null);

    const direction = round5 === 1 ? "en-to-vi" : "vi-to-en";
    const sourceText = round5 === 1 ? fullSentence : item.reversePromptVi;

    try {
      const res = await fetch("/api/grade-translation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(geminiApiKey ? { "x-gemini-api-key": geminiApiKey } : {}),
        },
        body: JSON.stringify({
          sourceText,
          userTranslation: trimmed,
          direction,
          targetWord: item.answer,
        }),
      });

      const data = (await res.json()) as Partial<GradeResult> & {
        error?: string;
        message?: string;
      };

      if (!res.ok) {
        setGradeError({
          code: data.error,
          message:
            data.message ??
            "Không thể chấm điểm lúc này. Vui lòng kiểm tra lại API Key.",
        });
        return;
      }

      const result: GradeResult = {
        isPass: Boolean(data.isPass),
        score: typeof data.score === "number" ? data.score : 0,
        feedbackVi: data.feedbackVi ?? "",
        naturalSuggestion: data.naturalSuggestion ?? "",
      };
      setGradeResult(result);
      if (result.isPass && sfxEnabled) {
        playSuccessChime();
      }
    } catch {
      setGradeError({
        message: "Lỗi kết nối mạng tới máy chủ chấm điểm.",
      });
    } finally {
      setIsGrading(false);
    }
  };

  const goToStep = (nextStep: LoopStep) => {
    stopListening();
    setStep(nextStep);
    setShowMavisPopover(false);
    if (nextStep === 2) {
      setRound2(1);
      setSelectedOptionId(null);
      setRound2Status("idle");
      speakEnglish(fullSentence, 0.9);
    }
    if (nextStep === 3) {
      setSpeechTranscript("");
      setSpeechError(null);
      setStep3Matched(false);
    }
    if (nextStep === 4) {
      setTypedAnswer("");
      setStep4Submitted(false);
    }
    if (nextStep === 5) {
      setRound5(1);
      setTranslationInput("");
      setGradeResult(null);
      setGradeError(null);
    }
  };

  const normalizedTyped = typedAnswer.trim();
  const isStep4Correct =
    normalizedTyped.toLowerCase() === item.answer.toLowerCase();

  const letterFeedbackSlots = useMemo(() => {
    const target = item.answer;
    const len = Math.max(target.length, normalizedTyped.length);
    const slots: Array<{
      char: string;
      state: "correct" | "wrong" | "empty";
    }> = [];

    for (let i = 0; i < len; i++) {
      const typedChar = normalizedTyped[i];
      const targetChar = target[i];
      if (!typedChar) {
        slots.push({ char: "_", state: "empty" });
      } else if (
        targetChar &&
        typedChar.toLowerCase() === targetChar.toLowerCase()
      ) {
        slots.push({ char: typedChar, state: "correct" });
      } else {
        slots.push({ char: typedChar, state: "wrong" });
      }
    }
    return slots;
  }, [item.answer, normalizedTyped]);

  const wrongLetterCount = letterFeedbackSlots.filter(
    (s) => s.state === "wrong"
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3E2723]/45 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Vòng lặp học từ ${item.word}`}
    >
      <div className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-2 border-[#EADFD2] bg-white shadow-xl">
        {/* Top Bar + Progress Bar */}
        <div className="border-b border-[#EFE4D6] bg-[#FFFBF5] px-5 py-4 sm:px-7">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {reviewProgress && (
                <span className="rounded-full bg-[#FDF1F2] px-3 py-1 text-xs font-black text-[#D9777F]">
                  Ôn tập {reviewProgress.current}/{reviewProgress.total}
                </span>
              )}
              <span className="rounded-full bg-[#FFF3DE] px-3 py-1 text-xs font-black text-[#3E2723]">
                {step === 0 ? "Khởi động Mavis" : `Bước ${step} / 5`}
              </span>
              <span className="text-sm font-black text-[#3E2723]">
                {item.word}
              </span>
              <span className="text-xs font-bold text-[#D9777F]">
                {item.ipa}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Nút "?" nhỏ xem lại Mẹo nhớ Mavis bất cứ lúc nào */}
              <button
                type="button"
                onClick={() => setShowMavisPopover((prev) => !prev)}
                title="Xem lại Mẹo nhớ Mavis"
                aria-label="Xem lại Mẹo nhớ Mavis"
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border text-sm font-black transition ${
                  showMavisPopover
                    ? "border-[#D9777F] bg-[#D9777F] text-white"
                    : "border-[#EADFD2] bg-white text-[#3E2723] hover:border-[#E5A93C] hover:bg-[#FFF3DE]"
                }`}
              >
                <HelpCircle className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  stopListening();
                  onClose();
                }}
                aria-label="Đóng bài học"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#EADFD2] bg-white text-[#3E2723] transition hover:border-[#D9777F] hover:text-[#D9777F]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Thanh tiến độ */}
          <div className="h-3 w-full overflow-hidden rounded-full bg-[#EFE4D6]">
            <div
              className="h-full rounded-full bg-[#E5A93C] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Overlay xem lại Mẹo nhớ Mavis khi bấm nút "?" */}
        {showMavisPopover && (
          <div className="border-b border-[#EFE4D6] bg-[#FFFDF9] px-5 py-4 sm:px-7">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#3E2723]/70">
                Xem nhanh thẻ nhớ
              </span>
              <button
                type="button"
                onClick={() => setShowMavisPopover(false)}
                className="cursor-pointer text-xs font-extrabold text-[#D9777F] hover:underline"
              >
                Đóng gợi ý
              </button>
            </div>
            <MavisTipCard item={item} />
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-7">
          {/* ĐẦU PHIÊN: Thẻ Mẹo nhớ Mavis */}
          {step === 0 && (
            <div className="space-y-6">
              <div className="text-center">
                <span className="inline-block rounded-full bg-[#FDF1F2] px-3.5 py-1 text-xs font-extrabold text-[#D9777F]">
                  {item.category}
                </span>
                <h2 className="mt-2 text-4xl font-black tracking-tight text-[#3E2723]">
                  {item.word}
                </h2>
                <p className="mt-1 text-base font-bold text-[#D9777F]">
                  {item.ipa}
                </p>
                <p className="mt-2 text-lg font-extrabold text-[#3E2723]/90">
                  {item.meaning}
                </p>
              </div>

              <MavisTipCard item={item} />

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="btn-3d-cta inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-3.5 text-base font-black sm:w-auto"
                >
                  <span>Bắt đầu Bước 1</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* BƯỚC 1: Nghe + Nhại lại */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-black text-[#3E2723]">
                  Bước 1: Nghe & Nhại lại chuẩn
                </h3>
                <p className="mt-1 text-sm font-semibold text-[#3E2723]/75">
                  Nghe phát âm từ và câu mẫu ở tốc độ 0.9x hoặc chậm 0.7x rồi đọc to theo nhé.
                </p>
              </div>

              {/* Chọn tốc độ 0.9x / 0.7x */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#3E2723]/65">
                  Tốc độ đọc:
                </span>
                {([0.9, 0.7] as const).map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setSpeechRate(rate)}
                    className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-black transition ${
                      speechRate === rate
                        ? "bg-[#E5A93C] text-[#3E2723]"
                        : "border border-[#EADFD2] bg-white text-[#3E2723]/70 hover:border-[#E5A93C]"
                    }`}
                  >
                    {rate}x {rate === 0.7 ? "(Chậm)" : "(Chuẩn)"}
                  </button>
                ))}
              </div>

              {/* Phát âm từ */}
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#EFE4D6] bg-[#FFFBF5] p-4">
                <div>
                  <span className="text-xs font-extrabold uppercase text-[#D9777F]">
                    Từ / Gốc từ
                  </span>
                  <p className="text-2xl font-black text-[#3E2723]">
                    {item.word}{" "}
                    <span className="text-sm font-bold text-[#3E2723]/60">
                      {item.ipa}
                    </span>
                  </p>
                  <p className="text-sm font-bold text-[#3E2723]/80">
                    {item.meaning}
                  </p>
                </div>

                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => speakEnglish(item.word, 0.9)}
                    className="btn-3d-surface inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-black"
                  >
                    <Volume2 className="h-4 w-4 text-[#E5A93C]" />
                    <span>0.9x</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => speakEnglish(item.word, 0.7)}
                    className="btn-3d-surface inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-black"
                  >
                    <Volume2 className="h-4 w-4 text-[#D9777F]" />
                    <span>0.7x</span>
                  </button>
                </div>
              </div>

              {/* Phát âm câu mẫu */}
              <div className="space-y-3 rounded-2xl border border-[#EFE4D6] bg-[#FFFBF5] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase text-[#D9777F]">
                    Câu mẫu hoàn chỉnh
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => speakEnglish(fullSentence, 0.9)}
                      className="btn-3d-surface inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black"
                    >
                      <Volume2 className="h-4 w-4 text-[#E5A93C]" />
                      <span>Nghe 0.9x</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => speakEnglish(fullSentence, 0.7)}
                      className="btn-3d-surface inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black"
                    >
                      <Volume2 className="h-4 w-4 text-[#D9777F]" />
                      <span>Nghe 0.7x</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => speakEnglish(fullSentence, speechRate)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#3E2723] px-3.5 py-1.5 text-xs font-black text-white hover:bg-[#3E2723]/90"
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>Đọc ({speechRate}x)</span>
                    </button>
                  </div>
                </div>
                <p className="text-base font-extrabold leading-relaxed text-[#3E2723]">
                  {fullSentence}
                </p>
                <p className="text-sm font-semibold text-[#3E2723]/75">
                  {item.vietnameseTranslation}
                </p>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className="btn-3d-cta inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-3.5 text-base font-black sm:w-auto"
                >
                  <span>Đã nhại lại chuẩn</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* BƯỚC 2: Nghe + Chọn đáp án 2 vòng */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xl font-black text-[#3E2723]">
                    Bước 2: Nghe & Chọn đáp án
                  </h3>
                  <p className="mt-0.5 text-sm font-semibold text-[#3E2723]/75">
                    {round2 === 1
                      ? "Vòng 2.1: Nghe cả câu và chọn từ tiếng Anh đúng."
                      : "Vòng 2.2: Vẫn nghe câu đó, chọn nghĩa tiếng Việt tương ứng."}
                  </p>
                </div>
                <span className="rounded-full bg-[#FDF1F2] px-3 py-1 text-xs font-black text-[#D9777F]">
                  Vòng 2.{round2} / 2.2
                </span>
              </div>

              {/* Nghe câu + câu khuyết từ */}
              <div className="rounded-2xl border-2 border-dashed border-[#E6D6C3] bg-[#FFFBF5] p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => speakEnglish(fullSentence, 0.9)}
                    className="btn-3d-surface inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-black"
                  >
                    <Volume2 className="h-4 w-4 text-[#E5A93C]" />
                    <span>Phát lại câu tiếng Anh</span>
                  </button>
                </div>
                <p className="text-base font-extrabold leading-relaxed text-[#3E2723] sm:text-lg">
                  {sentenceParts[0]}
                  <span className="mx-1 inline-block rounded-lg border-b-2 border-[#E5A93C] bg-[#FFF3DE] px-3 py-0.5 font-black text-[#3E2723]">
                    ___
                  </span>
                  {sentenceParts[1]}
                </p>
              </div>

              {/* 4 lựa chọn trắc nghiệm */}
              <div className="grid gap-3 sm:grid-cols-2">
                {quizOptions.map((option, idx) => {
                  const isSelected = selectedOptionId === option.id;
                  const isCorrectChoice = option.id === item.id;
                  let stateStyle =
                    "border-[#EADFD2] border-b-[#DCCBB8] bg-white hover:border-[#E5A93C]";

                  if (isSelected && round2Status === "correct") {
                    stateStyle =
                      "border-[#62B576] border-b-[#469A5B] bg-[#EAF7EC] text-[#2D7A43]";
                  } else if (isSelected && round2Status === "wrong") {
                    stateStyle =
                      "border-[#D9777F] border-b-[#B85760] bg-[#FDF1F2] text-[#B84650]";
                  } else if (round2Status === "correct" && isCorrectChoice) {
                    stateStyle =
                      "border-[#62B576] border-b-[#469A5B] bg-[#EAF7EC]";
                  }

                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={round2Status === "correct"}
                      onClick={() => handleSelectRound2Option(option.id)}
                      className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-b-4 p-4 text-left font-extrabold transition ${stateStyle}`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFF3DE] text-xs font-black text-[#3E2723]">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span className="text-sm sm:text-base">
                        {round2 === 1 ? option.word : option.meaning}
                      </span>
                    </button>
                  );
                })}
              </div>

              {round2Status === "wrong" && (
                <div className="rounded-2xl border border-[#F2D2D5] bg-[#FDF1F2] px-4 py-3 text-sm font-bold text-[#B84650]">
                  Chưa đúng rồi! Hãy bấm nghe lại câu tiếng Anh và chọn lại nhé.
                </div>
              )}

              {round2Status === "correct" && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CBE7D0] bg-[#F2FBF4] p-4">
                  <div className="flex items-center gap-2 text-sm font-black text-[#2D7A43]">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>
                      {round2 === 1
                        ? "Chuẩn xác! Đã mở khóa Vòng 2.2 (Nghĩa tiếng Việt)."
                        : "Tuyệt vời! Bạn đã hiểu đúng nghĩa trong ngữ cảnh."}
                    </span>
                  </div>

                  {round2 === 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setRound2(2);
                        setSelectedOptionId(null);
                        setRound2Status("idle");
                        speakEnglish(fullSentence, 0.9);
                      }}
                      className="btn-3d-cta inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-black"
                    >
                      <span>Qua Vòng 2.2</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => goToStep(3)}
                      className="btn-3d-cta inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-black"
                    >
                      <span>Sang Bước 3</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* BƯỚC 3: Nói để điền từ khuyết */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xl font-black text-[#3E2723]">
                  Bước 3: Nói để điền từ khuyết
                </h3>
                <p className="mt-1 text-sm font-semibold text-[#3E2723]/75">
                  Bấm hoặc giữ nút Micro và đọc từ cần điền (hoặc đọc cả câu tiếng Anh).
                </p>
              </div>

              <div className="space-y-2 rounded-2xl border-2 border-dashed border-[#E6D6C3] bg-[#FFFBF5] p-4 sm:p-5">
                <p className="text-base font-extrabold leading-relaxed text-[#3E2723] sm:text-lg">
                  {sentenceParts[0]}
                  <span className="mx-1 inline-block rounded-lg border-b-2 border-[#E5A93C] bg-[#FFF3DE] px-3 py-0.5 font-black text-[#3E2723]">
                    {step3Matched ? item.answer : "___"}
                  </span>
                  {sentenceParts[1]}
                </p>
                <p className="text-sm font-semibold text-[#3E2723]/80">
                  <span className="font-extrabold text-[#D9777F]">Nghĩa: </span>
                  {item.vietnameseTranslation}
                </p>
              </div>

              {/* Micro Button & Real-time Transcript */}
              <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#EFE4D6] bg-[#FFFDF9] p-6 text-center">
                <button
                  type="button"
                  disabled={step3Matched}
                  onClick={() => {
                    if (isListening) {
                      stopListening();
                    } else {
                      startListening();
                    }
                  }}
                  className={`flex h-20 w-20 cursor-pointer items-center justify-center rounded-full border-4 transition-all ${
                    step3Matched
                      ? "border-[#62B576] bg-[#EAF7EC] text-[#2D7A43]"
                      : isListening
                      ? "animate-pulse border-[#D9777F] bg-[#D9777F] text-white shadow-lg"
                      : "btn-3d-cta border-[#D19428]"
                  }`}
                  aria-label={isListening ? "Dừng ghi âm" : "Bắt đầu nói"}
                >
                  {step3Matched ? (
                    <CheckCircle2 className="h-9 w-9" />
                  ) : isListening ? (
                    <MicOff className="h-8 w-8" />
                  ) : (
                    <Mic className="h-8 w-8" />
                  )}
                </button>

                <p className="text-xs font-extrabold uppercase tracking-wider text-[#3E2723]/65">
                  {step3Matched
                    ? "Nhận diện chuẩn xác!"
                    : isListening
                    ? "Đang nghe giọng nói (en-US)... Bấm để dừng"
                    : "Bấm vào Micro để nói"}
                </p>

                {speechTranscript && (
                  <div className="w-full rounded-xl border border-[#EADFD2] bg-white px-4 py-2.5 text-sm font-bold text-[#3E2723]">
                    <span className="text-xs font-extrabold text-[#3E2723]/55">
                      Bạn vừa nói:{" "}
                    </span>
                    <span>&quot;{speechTranscript}&quot;</span>
                  </div>
                )}

                {speechError && (
                  <div className="w-full rounded-xl border border-[#F2D2D5] bg-[#FDF1F2] px-4 py-2.5 text-xs font-bold text-[#B84650]">
                    {speechError}
                  </div>
                )}
              </div>

              {step3Matched ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CBE7D0] bg-[#F2FBF4] p-4">
                  <div className="flex items-center gap-2 text-sm font-black text-[#2D7A43]">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>
                      Tuyệt vời! Bạn đã đọc đúng từ &quot;{item.answer}&quot;.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToStep(4)}
                    className="btn-3d-cta inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-black"
                  >
                    <span>Sang Bước 4</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => goToStep(4)}
                    className="cursor-pointer rounded-full border border-[#EADFD2] bg-white px-4 py-2 text-xs font-extrabold text-[#3E2723]/70 transition hover:border-[#D9777F] hover:text-[#D9777F]"
                  >
                    Bỏ qua mic (môi trường ồn)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* BƯỚC 4: Viết từ điền vào chỗ trống (không phân biệt hoa/thường, báo lỗi từng chữ cái) */}
          {step === 4 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setStep4Submitted(true);
              }}
              className="space-y-5"
            >
              <div>
                <h3 className="text-xl font-black text-[#3E2723]">
                  Bước 4: Viết từ điền vào chỗ trống
                </h3>
                <p className="mt-1 text-sm font-semibold text-[#3E2723]/75">
                  Gõ chính xác từ còn thiếu (không phân biệt chữ hoa/thường). Sai chữ cái nào sẽ được đánh dấu đỏ ngay bên dưới.
                </p>
              </div>

              <div className="space-y-2 rounded-2xl border-2 border-dashed border-[#E6D6C3] bg-[#FFFBF5] p-4 sm:p-5">
                <p className="text-base font-extrabold leading-relaxed text-[#3E2723] sm:text-lg">
                  {sentenceParts[0]}
                  <span className="mx-1 inline-block rounded-lg border-b-2 border-[#E5A93C] bg-[#FFF3DE] px-2.5 py-0.5 font-black text-[#3E2723]">
                    {normalizedTyped || "___"}
                  </span>
                  {sentenceParts[1]}
                </p>
                <p className="text-sm font-bold text-[#D9777F]">
                  Gợi ý nghĩa: {item.meaning}
                </p>
                <p className="text-sm font-semibold text-[#3E2723]/80">
                  Dịch câu: {item.vietnameseTranslation}
                </p>
              </div>

              {/* Ô từng chữ cái báo lỗi trực quan */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-[#3E2723]/65">
                  <span>Kiểm tra từng chữ cái ({item.answer.length} ký tự)</span>
                  {normalizedTyped.length > 0 && wrongLetterCount > 0 && (
                    <span className="text-[#B84650]">
                      Có {wrongLetterCount} chữ cái chưa đúng
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {letterFeedbackSlots.map((slot, i) => (
                    <span
                      key={i}
                      className={`flex h-10 w-9 items-center justify-center rounded-xl border-2 text-base font-black ${
                        slot.state === "correct"
                          ? "border-[#62B576] bg-[#EAF7EC] text-[#2D7A43]"
                          : slot.state === "wrong"
                          ? "border-[#D9777F] bg-[#FDF1F2] text-[#B84650]"
                          : "border-[#EADFD2] bg-[#FFFBF5] text-[#3E2723]/30"
                      }`}
                    >
                      {slot.char}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  value={typedAnswer}
                  onChange={(e) => {
                    setTypedAnswer(e.target.value);
                    if (step4Submitted) setStep4Submitted(false);
                  }}
                  placeholder="Nhập từ tiếng Anh..."
                  autoComplete="off"
                  spellCheck={false}
                  autoFocus
                  className="flex-1 rounded-full border-2 border-[#E6D6C3] bg-white px-5 py-3 text-base font-bold text-[#3E2723] placeholder:text-[#3E2723]/40 focus:border-[#E5A93C] focus:outline-none"
                />
                <button
                  type="submit"
                  className="btn-3d-cta cursor-pointer rounded-full px-7 py-3 text-base font-black"
                >
                  Kiểm tra
                </button>
              </div>

              {step4Submitted && !isStep4Correct && (
                <div className="rounded-2xl border border-[#F2D2D5] bg-[#FDF1F2] px-4 py-3 text-sm font-bold text-[#B84650]">
                  {normalizedTyped.length !== item.answer.length
                    ? `Độ dài từ đúng là ${item.answer.length} chữ cái (bạn đang gõ ${normalizedTyped.length} chữ cái). Kiểm tra lại các ô màu đỏ nhé!`
                    : "Có chữ cái bị sai (đánh dấu đỏ ở trên). Bạn sửa lại cho khớp 100% nhé!"}
                </div>
              )}

              {isStep4Correct && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CBE7D0] bg-[#F2FBF4] p-4">
                  <div className="flex items-center gap-2 text-sm font-black text-[#2D7A43]">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>
                      Chính xác 100%! Bạn đã viết đúng từ &quot;{item.answer}
                      &quot;.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToStep(5)}
                    className="btn-3d-cta inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-black"
                  >
                    <span>Sang Bước 5</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </form>
          )}

          {/* BƯỚC 5: Dịch nghĩa câu ngắn 2 chiều */}
          {step === 5 && (
            <form onSubmit={handleGradeTranslation} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xl font-black text-[#3E2723]">
                    Bước 5: Dịch câu ngắn 2 chiều
                  </h3>
                  <p className="mt-0.5 text-sm font-semibold text-[#3E2723]/75">
                    {round5 === 1
                      ? "Vòng 5.1 (Anh → Việt): Dịch câu tiếng Anh chứa từ vừa học sang tiếng Việt."
                      : `Vòng 5.2 (Việt → Anh): Dịch câu tiếng Việt mới sang tiếng Anh có dùng từ "${item.answer}".`}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF1F2] px-3 py-1 text-xs font-black text-[#D9777F]">
                  <Languages className="h-3.5 w-3.5" />
                  Vòng 5.{round5} / 5.2
                </span>
              </div>

              <div className="space-y-2 rounded-2xl border-2 border-dashed border-[#E6D6C3] bg-[#FFFBF5] p-4 sm:p-5">
                <span className="text-xs font-black uppercase tracking-wider text-[#D9777F]">
                  {round5 === 1 ? "Câu tiếng Anh gốc" : "Câu tiếng Việt cần dịch"}
                </span>
                <p className="text-base font-extrabold leading-relaxed text-[#3E2723] sm:text-lg">
                  {round5 === 1 ? fullSentence : item.reversePromptVi}
                </p>
                <p className="text-xs font-bold text-[#3E2723]/65">
                  Từ mục tiêu:{" "}
                  <span className="rounded bg-[#FFF3DE] px-1.5 py-0.5 font-black text-[#3E2723]">
                    {item.answer}
                  </span>{" "}
                  ({item.meaning})
                </p>
              </div>

              <div>
                <textarea
                  rows={3}
                  value={translationInput}
                  onChange={(e) => setTranslationInput(e.target.value)}
                  placeholder={
                    round5 === 1
                      ? "Nhập bản dịch tiếng Việt của bạn..."
                      : `Nhập bản dịch tiếng Anh (có sử dụng "${item.answer}")...`
                  }
                  className="w-full rounded-2xl border-2 border-[#E6D6C3] bg-white px-4 py-3 text-base font-bold text-[#3E2723] placeholder:text-[#3E2723]/40 focus:border-[#E5A93C] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-extrabold text-[#3E2723]/65 hover:text-[#D9777F]"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>
                    {geminiApiKey ? "Đổi Gemini API Key" : "Nhập Gemini API Key"}
                  </span>
                </button>

                <button
                  type="submit"
                  disabled={isGrading || !translationInput.trim()}
                  className="btn-3d-cta inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-3 text-sm font-black disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isGrading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Đang chấm bằng AI...</span>
                    </>
                  ) : (
                    <span>Chấm điểm AI</span>
                  )}
                </button>
              </div>

              {gradeError && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F2D2D5] bg-[#FDF1F2] p-4 text-sm font-bold text-[#B84650]">
                  <span>{gradeError.message}</span>
                  {(gradeError.code === "MISSING_API_KEY" ||
                    gradeError.code === "GEMINI_API_ERROR") && (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="btn-3d-surface inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-[#E5A93C]" />
                      <span>Mở Cài đặt Key</span>
                    </button>
                  )}
                </div>
              )}

              {gradeResult && (
                <div
                  className={`space-y-3 rounded-2xl border p-4 ${
                    gradeResult.isPass
                      ? "border-[#CBE7D0] bg-[#F2FBF4]"
                      : "border-[#F2D2D5] bg-[#FDF1F2]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex items-center gap-2 text-sm font-black ${
                        gradeResult.isPass ? "text-[#2D7A43]" : "text-[#B84650]"
                      }`}
                    >
                      <CheckCircle2 className="h-5 w-5" />
                      <span>
                        {gradeResult.isPass
                          ? "Đạt yêu cầu!"
                          : "Chưa đạt, bạn thử chỉnh lại bản dịch nhé."}
                      </span>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-[#3E2723]">
                      {gradeResult.score}/100 điểm
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-[#3E2723]/85">
                    <span className="font-extrabold text-[#3E2723]">
                      Nhận xét:{" "}
                    </span>
                    {gradeResult.feedbackVi}
                  </p>

                  {gradeResult.naturalSuggestion && (
                    <p className="text-sm font-semibold text-[#3E2723]/85">
                      <span className="font-extrabold text-[#3E2723]">
                        Gợi ý tự nhiên:{" "}
                      </span>
                      {gradeResult.naturalSuggestion}
                    </p>
                  )}

                  {gradeResult.isPass && (
                    <div className="pt-1">
                      {round5 === 1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setRound5(2);
                            setTranslationInput("");
                            setGradeResult(null);
                            setGradeError(null);
                          }}
                          className="btn-3d-cta inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-black"
                        >
                          <span>Qua Vòng 5.2 (Việt → Anh)</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onComplete(item.id)}
                          className="btn-3d-cta inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-2.5 text-sm font-black"
                        >
                          <span>Hoàn thành & Lưu từ đã thuộc</span>
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
