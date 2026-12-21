"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import {
  CheckCircle2,
  ChevronDown,
  Flame,
  KeyRound,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { VocabStage } from "@/data/vocabSeed";
import type { UserProfile } from "@/lib/personalization";
import { isAdminEmail } from "@/lib/admin";
import { playClick } from "@/utils/soundEffects";

interface HeaderProps {
  activeStage: VocabStage;
  onSelectStage: (stage: VocabStage) => void;
  streak: number;
  masteredCount: number;
  totalCount: number;
  user: User | null;
  authLoading: boolean;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  geminiApiKey: string;
  onSaveGeminiKey: (key: string) => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  userProfile: UserProfile;
  onOpenPersonalization: () => void;
}

export function Header({
  activeStage,
  onSelectStage,
  streak,
  masteredCount,
  totalCount,
  user,
  authLoading,
  onSignInGoogle,
  onSignOut,
  geminiApiKey,
  onSaveGeminiKey,
  sfxEnabled,
  onToggleSfx,
  userProfile,
  onOpenPersonalization,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [keyDraft, setKeyDraft] = useState(geminiApiKey);
  const [keySaved, setKeySaved] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const showAdmin = isAdminEmail(user?.email);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveGeminiKey(keyDraft.trim());
    setKeySaved(true);
    setTimeout(() => setKeySaved(false), 1800);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E8D8C8] bg-[#FFFBF5]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        {/* Trái: Logo ThamieMavis tách nền + tiêu đề */}
        <Link href="/" className="flex items-center gap-3">
          <div className="flex shrink-0 items-center justify-center rounded-2xl border border-[#E5A93C]/30 bg-gradient-to-br from-[#FFFDF9] to-[#F9EFE3] p-1.5 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/thamiemavis-logo.png"
              alt="ThamieMavis Logo"
              className="h-11 w-11 object-contain"
            />
          </div>
          <div className="leading-tight">
            <span className="block text-lg font-black tracking-tight text-[#3E2723]">
              Thamie Vocab
            </span>
            <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#B8545D]">
              THAMIEMAVIS ECOSYSTEM
            </span>
          </div>
        </Link>

        {/* Giữa: 2 tab chính dạng pill */}
        <nav
          aria-label="Giai đoạn học"
          className="order-3 flex w-full items-center justify-center gap-1.5 rounded-full border border-[#EADFD2] bg-white p-1 shadow-xs md:order-2 md:w-auto"
        >
          <button
            type="button"
            onClick={() => {
              playClick();
              onSelectStage("roots");
            }}
            className={`flex-1 cursor-pointer rounded-full px-4 py-2 text-sm font-extrabold transition-all md:flex-initial ${
              activeStage === "roots"
                ? "bg-[#E5A93C] text-[#3E2723] shadow-xs"
                : "text-[#3E2723]/70 hover:bg-[#FFF3DE]/60 hover:text-[#3E2723]"
            }`}
          >
            1. Học Gốc Từ
          </button>
          <button
            type="button"
            onClick={() => {
              playClick();
              onSelectStage("compounds");
            }}
            className={`flex-1 cursor-pointer rounded-full px-4 py-2 text-sm font-extrabold transition-all md:flex-initial ${
              activeStage === "compounds"
                ? "bg-[#E5A93C] text-[#3E2723] shadow-xs"
                : "text-[#3E2723]/70 hover:bg-[#FFF3DE]/60 hover:text-[#3E2723]"
            }`}
          >
            2. Từ Ghép Theo Chủ Đề
          </button>
        </nav>

        {/* Phải: Badge Streak + số từ đã thuộc + Menu Avatar */}
        <div className="order-2 flex items-center gap-2 md:order-3">
          <div
            className="flex items-center gap-1.5 rounded-full border border-[#F3D9B1] bg-[#FFF4DF] px-3 py-1.5 text-sm font-extrabold text-[#3E2723]"
            title="Chuỗi ngày học liên tiếp"
          >
            <Flame className="h-4 w-4 fill-[#E5A93C] text-[#C87D12]" />
            <span>{streak}</span>
          </div>

          <div
            className="flex items-center gap-1.5 rounded-full border border-[#F2D2D5] bg-[#FDF1F2] px-3 py-1.5 text-sm font-extrabold text-[#3E2723]"
            title="Số từ đã thuộc"
          >
            <CheckCircle2 className="h-4 w-4 text-[#D9777F]" />
            <span>
              {masteredCount}/{totalCount}
            </span>
          </div>

          {/* Nút bật/tắt âm thanh ngay trên Header */}
          <button
            type="button"
            onClick={() => {
              onToggleSfx();
              if (!sfxEnabled) {
                setTimeout(() => playClick(), 20);
              }
            }}
            title={sfxEnabled ? "Tắt âm thanh hiệu ứng" : "Bật âm thanh hiệu ứng"}
            aria-label={
              sfxEnabled ? "Tắt âm thanh hiệu ứng" : "Bật âm thanh hiệu ứng"
            }
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 transition ${
              sfxEnabled
                ? "border-[#F3D9B1] bg-[#FFF4DF] text-[#C87D12] hover:border-[#E5A93C]"
                : "border-[#EADFD2] bg-white text-[#3E2723]/45 hover:border-[#D9777F]"
            }`}
          >
            {sfxEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>

          {/* Menu Avatar */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => {
                setKeyDraft(geminiApiKey);
                setMenuOpen((prev) => !prev);
              }}
              aria-expanded={menuOpen}
              aria-label="Mở menu tài khoản và cài đặt"
              className="flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#EADFD2] bg-white p-1 pr-2.5 transition hover:border-[#E5A93C]"
            >
              {user?.photoURL ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? "Avatar"}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFF3DE] text-[#C87D12]">
                  <UserIcon className="h-4 w-4" />
                </span>
              )}
              <ChevronDown className="h-3.5 w-3.5 text-[#3E2723]/70" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2.5 w-80 rounded-3xl border border-[#EFE2D3] bg-[#FFFDF9] p-4 shadow-[0_12px_32px_rgba(62,39,35,0.08)]">
                {/* Thông tin tài khoản / Dùng thử */}
                <div className="mb-3 border-b border-[#F4ECE1] pb-3">
                  {user ? (
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-black text-[#3E2723]">
                          {userProfile.nickname || user.displayName || "Học viên Thamie"}
                        </p>
                        <p className="truncate text-xs font-semibold text-[#3E2723]/65">
                          {user.email} • IELTS {userProfile.ieltsBand}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#EAF7EC] px-2.5 py-0.5 text-[10px] font-black text-[#2D7A43]">
                        Đã đồng bộ
                      </span>
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm font-black text-[#3E2723]">
                        {userProfile.nickname} (Khách)
                      </p>
                      <p className="text-xs font-semibold text-[#3E2723]/65">
                        IELTS {userProfile.ieltsBand} • Đăng nhập Google để đồng bộ Cloud.
                      </p>
                    </div>
                  )}
                </div>

                {/* Nút Đăng nhập / Đăng xuất */}
                <div className="mb-3">
                  {user ? (
                    <button
                      type="button"
                      onClick={() => {
                        onSignOut();
                        setMenuOpen(false);
                      }}
                      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#F2D2D5] bg-[#FDF1F2] px-4 py-2 text-xs font-black text-[#B84650] transition hover:bg-[#fae2e4]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Đăng xuất</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={() => {
                        onSignInGoogle();
                      }}
                      className="btn-3d-cta flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-black disabled:opacity-60"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      <span>
                        {authLoading
                          ? "Đang kết nối..."
                          : "Đăng nhập bằng Google"}
                      </span>
                    </button>
                  )}
                </div>

                {/* Cá nhân hóa lộ trình */}
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setMenuOpen(false);
                    onOpenPersonalization();
                  }}
                  className="mb-3 flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[#F3D9B1] bg-[#FFF9EE] px-3.5 py-2.5 text-xs font-black text-[#3E2723] transition hover:border-[#E5A93C]"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#E5A93C]" />
                    <span>Cá nhân hóa lộ trình</span>
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#C87D12]">
                    {userProfile.dailyGoal} từ/ngày
                  </span>
                </button>

                {/* Bật/Tắt âm thanh hiệu ứng */}
                <div className="mb-3 flex items-center justify-between rounded-2xl border border-[#EFE4D6] bg-[#FFFBF5] px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#3E2723]">
                    {sfxEnabled ? (
                      <Volume2 className="h-4 w-4 text-[#E5A93C]" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-[#D9777F]" />
                    )}
                    <span>Âm thanh hiệu ứng</span>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleSfx}
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-black transition ${
                      sfxEnabled
                        ? "bg-[#E5A93C] text-[#3E2723]"
                        : "bg-[#EADFD2] text-[#3E2723]/70"
                    }`}
                  >
                    {sfxEnabled ? "Đang Bật" : "Đang Tắt"}
                  </button>
                </div>

                {/* Ô nhập BYOK Gemini API Key */}
                <form
                  onSubmit={handleSaveKey}
                  className="mb-3 space-y-2 rounded-2xl border border-[#EFE4D6] bg-[#FFFBF5] p-3"
                >
                  <label
                    htmlFor="header-gemini-key"
                    className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#3E2723]/75"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-[#E5A93C]" />
                    <span>BYOK Gemini API Key</span>
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      id="header-gemini-key"
                      type="password"
                      value={keyDraft}
                      onChange={(e) => setKeyDraft(e.target.value)}
                      placeholder="AIzaSy..."
                      autoComplete="off"
                      className="min-w-0 flex-1 rounded-full border border-[#E6D6C3] bg-white px-3 py-1.5 text-xs font-bold text-[#3E2723] placeholder:text-[#3E2723]/35 focus:border-[#E5A93C] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="cursor-pointer rounded-full bg-[#3E2723] px-3 py-1.5 text-xs font-black text-white hover:bg-[#3E2723]/90"
                    >
                      Lưu
                    </button>
                  </div>
                  {keySaved && (
                    <p className="text-[11px] font-extrabold text-[#2D7A43]">
                      Đã lưu API Key!
                    </p>
                  )}
                </form>

                {/* Mục Admin Panel (chỉ hiển thị cho admin email) */}
                {showAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#E5A93C] bg-[#FFF3DE] px-4 py-2 text-xs font-black text-[#3E2723] transition hover:bg-[#E5A93C]"
                  >
                    <ShieldCheck className="h-4 w-4 text-[#C87D12]" />
                    <span>Admin Panel</span>
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
