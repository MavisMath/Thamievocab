"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Puzzle,
  Sparkles,
  Volume2,
} from "lucide-react";
import type { VocabItem } from "@/data/vocabSeed";

interface PracticeHeroProps {
  item: VocabItem;
  currentIndex: number;
  totalInStage: number;
  isMastered: boolean;
  onBack: () => void;
  onPrev: () => void;
  onNext: () => void;
  onMarkMastered: (id: string) => void;
}

export function PracticeHero({
  item,
  currentIndex,
  totalInStage,
  isMastered,
  onBack,
  onPrev,
  onNext,
  onMarkMastered,
}: PracticeHeroProps) {
  const [userInput, setUserInput] = useState("");
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [showAnswer, setShowAnswer] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const speakText = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  };

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = userInput.trim().toLowerCase();
    if (!normalized) return;

    if (normalized === item.answer.toLowerCase()) {
      setStatus("correct");
      setShowAnswer(true);
      onMarkMastered(item.id);
    } else {
      setStatus("wrong");
    }
  };

  const handleReveal = () => {
    setShowAnswer(true);
    setUserInput(item.answer);
    setStatus("idle");
  };

  const sentenceParts = item.contextSentence.split("_____");

  return (
    <section className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Top navigation bar */}
      <div className="mb-5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#EADFD2] bg-white px-4 py-2 text-sm font-bold text-[#3E2723] transition hover:border-[#E5A93C] hover:bg-[#FFF9EE]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại danh sách</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrev}
            disabled={currentIndex === 0}
            aria-label="Thẻ trước"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#EADFD2] bg-white text-[#3E2723] transition hover:border-[#E5A93C] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="rounded-full bg-[#FFF3DE] px-3.5 py-1 text-xs font-extrabold text-[#3E2723]">
            Thẻ {currentIndex + 1} / {totalInStage}
          </span>
          <button
            type="button"
            onClick={onNext}
            disabled={currentIndex === totalInStage - 1}
            aria-label="Thẻ tiếp theo"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#EADFD2] bg-white text-[#3E2723] transition hover:border-[#E5A93C] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Focused Hero Card */}
      <div className="rounded-3xl border-2 border-[#EADFD2] bg-white p-6 shadow-sm sm:p-8">
        {/* Card top meta */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-[#FDF1F2] px-3.5 py-1 text-xs font-extrabold text-[#D9777F]">
            {item.category}
          </span>

          {isMastered ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF7EC] px-3.5 py-1 text-xs font-extrabold text-[#2D7A43]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Đã thuộc
            </span>
          ) : (
            <span className="rounded-full bg-[#FFF4DF] px-3.5 py-1 text-xs font-extrabold text-[#B57816]">
              Đang luyện tập
            </span>
          )}
        </div>

        {/* Word + IPA + Meaning */}
        <div className="mb-7 text-center">
          <div className="inline-flex items-center gap-3">
            <h1 className="text-4xl font-black tracking-tight text-[#3E2723] sm:text-5xl">
              {item.word}
            </h1>
            <button
              type="button"
              onClick={() => speakText(item.word)}
              title="Nghe phát âm"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#FFF3DE] text-[#3E2723] transition hover:bg-[#E5A93C]"
            >
              <Volume2 className="h-5 w-5" />
            </button>
          </div>
          <p className="mt-1.5 text-base font-bold text-[#D9777F]">{item.ipa}</p>
          <p className="mt-2 text-lg font-extrabold text-[#3E2723]/90">
            {item.meaning}
          </p>
        </div>

        {/* Mẹo nhớ Mavis */}
        <div className="mb-7 space-y-3 rounded-2xl border border-[#F3E6D3] bg-[#FFFBF5] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-[#D9777F]">
            <Sparkles className="h-4 w-4" />
            <span>Mẹo nhớ Mavis</span>
          </div>

          <div className="grid gap-2.5 text-sm leading-relaxed">
            <div className="flex items-start gap-2.5 rounded-xl bg-white p-3 border border-[#EFE4D6]">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A93C]" />
              <div>
                <span className="font-extrabold text-[#3E2723]">Âm thanh bựa: </span>
                <span className="font-semibold text-[#3E2723]/85">
                  {item.mavisTip.funnySound}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl bg-white p-3 border border-[#EFE4D6]">
              <Puzzle className="mt-0.5 h-4 w-4 shrink-0 text-[#D9777F]" />
              <div>
                <span className="font-extrabold text-[#3E2723]">Tách mảnh Lego: </span>
                <span className="font-semibold text-[#3E2723]/85">
                  {item.mavisTip.legoBreakdown}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl bg-white p-3 border border-[#EFE4D6]">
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

        {/* Bài tập điền từ vào câu ngữ cảnh */}
        <form onSubmit={handleCheck} className="space-y-4">
          <div className="rounded-2xl border-2 border-dashed border-[#E6D6C3] bg-[#FFFDF9] p-4 sm:p-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-[#3E2723]/60">
                Điền từ vào ngữ cảnh
              </span>
              <button
                type="button"
                onClick={() =>
                  speakText(item.contextSentence.replace("_____", item.answer))
                }
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#D9777F] hover:underline"
              >
                <Volume2 className="h-3.5 w-3.5" />
                Nghe cả câu
              </button>
            </div>

            <p className="text-base font-bold leading-relaxed text-[#3E2723] sm:text-lg">
              {sentenceParts[0]}
              <span className="mx-1 inline-block rounded-lg border-b-2 border-[#E5A93C] bg-[#FFF3DE] px-2.5 py-0.5 font-black text-[#3E2723]">
                {userInput.trim() ? userInput.trim() : "_____"}
              </span>
              {sentenceParts[1]}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              ref={inputRef}
              type="text"
              value={userInput}
              onChange={(e) => {
                setUserInput(e.target.value);
                if (status !== "idle") setStatus("idle");
              }}
              placeholder={`Gõ đáp án (gợi ý: ${item.answer.length} chữ cái)...`}
              autoComplete="off"
              spellCheck={false}
              className="flex-1 rounded-full border-2 border-[#E6D6C3] bg-white px-5 py-3 text-base font-bold text-[#3E2723] placeholder:text-[#3E2723]/40 focus:border-[#E5A93C] focus:outline-none"
            />

            <button
              type="submit"
              className="btn-3d-cta cursor-pointer rounded-full px-7 py-3 text-base font-black"
            >
              Kiểm tra
            </button>
          </div>

          {status === "wrong" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F2D2D5] bg-[#FDF1F2] px-4 py-3 text-sm font-bold text-[#B84650]">
              <span>Chưa chuẩn rồi! Thử nhớ lại mẹo Mavis hoặc xem đáp án nhé.</span>
              <button
                type="button"
                onClick={handleReveal}
                className="cursor-pointer underline decoration-2 underline-offset-2 hover:text-[#3E2723]"
              >
                Hiện đáp án
              </button>
            </div>
          )}

          {(status === "correct" || showAnswer) && (
            <div className="space-y-3 rounded-2xl border border-[#CBE7D0] bg-[#F2FBF4] p-4">
              <div className="flex items-center gap-2 text-sm font-black text-[#2D7A43]">
                <CheckCircle2 className="h-5 w-5" />
                <span>
                  {status === "correct"
                    ? "Chính xác! Bạn đã ghi nhớ từ này."
                    : `Đáp án đúng là: ${item.answer}`}
                </span>
              </div>
              <p className="text-sm font-semibold text-[#3E2723]/85">
                <span className="font-extrabold text-[#3E2723]">Dịch nghĩa: </span>
                {item.vietnameseTranslation}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {currentIndex < totalInStage - 1 ? (
                  <button
                    type="button"
                    onClick={onNext}
                    className="btn-3d-cta inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-black"
                  >
                    <span>Thẻ tiếp theo</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onBack}
                    className="btn-3d-cta inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-black"
                  >
                    <span>Hoàn thành giai đoạn</span>
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {status === "idle" && !showAnswer && (
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={handleReveal}
                className="cursor-pointer text-xs font-extrabold text-[#3E2723]/55 hover:text-[#D9777F]"
              >
                Xem đáp án & câu dịch
              </button>
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
