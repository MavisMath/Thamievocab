"use client";

import React, { useState } from "react";
import { Compass, Sparkles, Target, User as UserIcon, X } from "lucide-react";
import {
  DOMAIN_OPTIONS,
  type DailyGoal,
  type IeltsBand,
  type PreferredDomain,
  type UserProfile,
} from "@/lib/personalization";
import { playClick, playCorrect } from "@/utils/soundEffects";

interface PersonalizationModalProps {
  initialProfile: UserProfile;
  isOnboarding: boolean;
  onSave: (profile: UserProfile) => void;
  onClose: () => void;
}

const BAND_OPTIONS: IeltsBand[] = ["5.5", "6.5", "7.5+"];
const DAILY_OPTIONS: DailyGoal[] = [10, 20, 30];

export function PersonalizationModal({
  initialProfile,
  isOnboarding,
  onSave,
  onClose,
}: PersonalizationModalProps) {
  const [nickname, setNickname] = useState(initialProfile.nickname);
  const [ieltsBand, setIeltsBand] = useState<IeltsBand>(
    initialProfile.ieltsBand
  );
  const [dailyGoal, setDailyGoal] = useState<DailyGoal>(
    initialProfile.dailyGoal
  );
  const [preferredDomains, setPreferredDomains] = useState<PreferredDomain[]>(
    initialProfile.preferredDomains
  );

  const toggleDomain = (id: PreferredDomain) => {
    playClick();
    setPreferredDomains((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((d) => d !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playCorrect();
    onSave({
      nickname: nickname.trim() || "Thamie",
      ieltsBand,
      dailyGoal,
      preferredDomains,
      onboardingDone: true,
    });
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center bg-[#3E2723]/45 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Cá nhân hóa lộ trình học"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border-2 border-[#EADFD2] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#EFE4D6] bg-[#FFFBF5] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFF3DE] text-[#C87D12]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-lg font-black text-[#3E2723]">
                {isOnboarding
                  ? "Chào mừng đến với Thamie Vocab!"
                  : "Cá nhân hóa lộ trình"}
              </h2>
              <p className="text-xs font-semibold text-[#3E2723]/65">
                {isOnboarding
                  ? "Thiết lập nhanh mục tiêu để sắp xếp 3.000 từ Oxford phù hợp nhất."
                  : "Tùy chỉnh biệt danh, mục tiêu IELTS và lĩnh vực ưu tiên."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick();
              onClose();
            }}
            aria-label="Đóng thiết lập"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#EADFD2] bg-white text-[#3E2723] hover:border-[#D9777F] hover:text-[#D9777F]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-5 overflow-y-auto px-6 py-5"
        >
          {/* Tên hiển thị / Biệt danh */}
          <div>
            <label
              htmlFor="profile-nickname"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#3E2723]/75"
            >
              <UserIcon className="h-3.5 w-3.5 text-[#E5A93C]" />
              <span>Tên hiển thị / Biệt danh</span>
            </label>
            <input
              id="profile-nickname"
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Ví dụ: Thamie"
              maxLength={32}
              className="w-full rounded-2xl border-2 border-[#E6D6C3] bg-[#FFFBF5] px-4 py-2.5 text-sm font-bold text-[#3E2723] placeholder:text-[#3E2723]/40 focus:border-[#E5A93C] focus:outline-none"
            />
          </div>

          {/* Mục tiêu Band IELTS */}
          <div>
            <span className="mb-2 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#3E2723]/75">
              <Target className="h-3.5 w-3.5 text-[#D9777F]" />
              <span>Mục tiêu Band IELTS</span>
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {BAND_OPTIONS.map((band) => (
                <button
                  key={band}
                  type="button"
                  onClick={() => {
                    playClick();
                    setIeltsBand(band);
                  }}
                  className={`cursor-pointer rounded-2xl border-2 py-2.5 text-sm font-black transition ${
                    ieltsBand === band
                      ? "border-[#E5A93C] bg-[#FFF3DE] text-[#3E2723]"
                      : "border-[#EADFD2] bg-white text-[#3E2723]/70 hover:border-[#E5A93C]"
                  }`}
                >
                  Band {band}
                </button>
              ))}
            </div>
          </div>

          {/* Mục tiêu số từ mới mỗi ngày */}
          <div>
            <span className="mb-2 block text-xs font-black uppercase tracking-wider text-[#3E2723]/75">
              Mục tiêu số từ mới mỗi ngày
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {DAILY_OPTIONS.map((goal) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => {
                    playClick();
                    setDailyGoal(goal);
                  }}
                  className={`cursor-pointer rounded-2xl border-2 py-2.5 text-sm font-black transition ${
                    dailyGoal === goal
                      ? "border-[#E5A93C] bg-[#FFF3DE] text-[#3E2723]"
                      : "border-[#EADFD2] bg-white text-[#3E2723]/70 hover:border-[#E5A93C]"
                  }`}
                >
                  {goal} từ / ngày
                </button>
              ))}
            </div>
          </div>

          {/* Lĩnh vực ưu tiên */}
          <div>
            <span className="mb-1 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#3E2723]/75">
              <Compass className="h-3.5 w-3.5 text-[#E5A93C]" />
              <span>Lĩnh vực ưu tiên (đẩy lên đầu Tab 2)</span>
            </span>
            <p className="mb-2 text-xs font-semibold text-[#3E2723]/60">
              Chọn 1 hoặc nhiều lĩnh vực bạn muốn tập trung trước.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {DOMAIN_OPTIONS.map((domain) => {
                const active = preferredDomains.includes(domain.id);
                return (
                  <button
                    key={domain.id}
                    type="button"
                    onClick={() => toggleDomain(domain.id)}
                    className={`cursor-pointer rounded-2xl border-2 px-3.5 py-2.5 text-left text-xs font-black transition ${
                      active
                        ? "border-[#D9777F] bg-[#FDF1F2] text-[#3E2723]"
                        : "border-[#EADFD2] bg-white text-[#3E2723]/70 hover:border-[#E5A93C]"
                    }`}
                  >
                    {domain.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[#EFE4D6] bg-[#FFFBF5] p-3.5 text-xs font-semibold text-[#3E2723]/75">
            <span className="font-black text-[#D9777F]">Mẹo nhớ Mavis riêng: </span>
            Khi học bất kỳ từ nào, bạn có thể bấm nút{" "}
            <strong className="text-[#3E2723]">&quot;Tự chế mẹo Mavis&quot;</strong>{" "}
            để viết câu chuyện liên kết tiếng Việt của riêng bạn.
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                playClick();
                onClose();
              }}
              className="cursor-pointer rounded-full border border-[#EADFD2] bg-white px-5 py-2.5 text-xs font-black text-[#3E2723]/75 hover:border-[#E5A93C]"
            >
              Để sau
            </button>
            <button
              type="submit"
              className="btn-3d-cta cursor-pointer rounded-full px-6 py-2.5 text-sm font-black"
            >
              Lưu lộ trình
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
