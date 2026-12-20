"use client";

import React, { useState } from "react";
import { CheckCircle2, KeyRound, Trash2, X } from "lucide-react";

export const GEMINI_KEY_STORAGE = "thamie_vocab_gemini_key_v1";

interface SettingsModalProps {
  initialKey: string;
  onSaveKey: (key: string) => void;
  onClose: () => void;
}

export function SettingsModal({
  initialKey,
  onSaveKey,
  onClose,
}: SettingsModalProps) {
  const [keyInput, setKeyInput] = useState(initialKey);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveKey(keyInput.trim());
    setSavedNotice(true);
    setTimeout(() => {
      onClose();
    }, 550);
  };

  const handleClear = () => {
    setKeyInput("");
    onSaveKey("");
    setSavedNotice(false);
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center bg-[#3E2723]/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt Gemini API Key"
    >
      <div className="w-full max-w-md rounded-3xl border-2 border-[#EADFD2] bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFF3DE] text-[#C87D12]">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-lg font-black text-[#3E2723]">
                Cài đặt AI Chấm Dịch
              </h2>
              <p className="text-xs font-semibold text-[#3E2723]/65">
                BYOK (Bring Your Own Key) • Lưu trên trình duyệt
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#EADFD2] bg-white text-[#3E2723] hover:border-[#D9777F] hover:text-[#D9777F]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label
              htmlFor="gemini-api-key-input"
              className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[#3E2723]/75"
            >
              GEMINI_API_KEY
            </label>
            <input
              id="gemini-api-key-input"
              type="password"
              value={keyInput}
              onChange={(e) => {
                setKeyInput(e.target.value);
                if (savedNotice) setSavedNotice(false);
              }}
              placeholder="AIzaSy..."
              autoComplete="off"
              className="w-full rounded-2xl border-2 border-[#E6D6C3] bg-[#FFFBF5] px-4 py-2.5 text-sm font-bold text-[#3E2723] placeholder:text-[#3E2723]/35 focus:border-[#E5A93C] focus:outline-none"
            />
            <p className="mt-1.5 text-xs font-semibold text-[#3E2723]/65">
              Dùng để chấm điểm Bước 5 (Dịch 2 chiều) với{" "}
              <code className="rounded bg-[#FFF3DE] px-1 py-0.5 font-bold">
                gemini-2.5-flash
              </code>{" "}
              khi server chưa cấu hình sẵn biến môi trường.
            </p>
          </div>

          {savedNotice && (
            <div className="flex items-center gap-2 rounded-2xl border border-[#CBE7D0] bg-[#F2FBF4] px-3.5 py-2.5 text-xs font-black text-[#2D7A43]">
              <CheckCircle2 className="h-4 w-4" />
              <span>Đã lưu API Key vào trình duyệt!</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            {keyInput ? (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#F2D2D5] bg-[#FDF1F2] px-4 py-2.5 text-xs font-extrabold text-[#B84650] hover:bg-[#fae2e4]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa Key</span>
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              className="btn-3d-cta cursor-pointer rounded-full px-6 py-2.5 text-sm font-black"
            >
              Lưu cài đặt
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
