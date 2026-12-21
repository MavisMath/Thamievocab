import type { MavisMemoryTip } from "@/data/vocabSeed";

export type IeltsBand = "5.5" | "6.5" | "7.5+";
export type DailyGoal = 10 | 20 | 30;
export type PreferredDomain = "tech" | "business" | "academic" | "lifestyle";

export interface DomainOption {
  id: PreferredDomain;
  label: string;
  topics: string[];
}

export const DOMAIN_OPTIONS: DomainOption[] = [
  {
    id: "tech",
    label: "Công nghệ & AI",
    topics: ["Technology"],
  },
  {
    id: "business",
    label: "Kinh doanh",
    topics: ["Work & Business"],
  },
  {
    id: "academic",
    label: "Học thuật",
    topics: ["Education", "Society & Environment"],
  },
  {
    id: "lifestyle",
    label: "Đời sống",
    topics: ["Daily Life", "Health", "Travel", "Abstract & Emotions"],
  },
];

export interface UserProfile {
  nickname: string;
  ieltsBand: IeltsBand;
  dailyGoal: DailyGoal;
  preferredDomains: PreferredDomain[];
  onboardingDone: boolean;
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  nickname: "Thamie",
  ieltsBand: "6.5",
  dailyGoal: 20,
  preferredDomains: ["tech", "business"],
  onboardingDone: false,
};

export type CustomMavisMap = Record<string, Partial<MavisMemoryTip>>;

export function normalizeUserProfile(raw: unknown): UserProfile {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return DEFAULT_USER_PROFILE;
  }
  const obj = raw as Record<string, unknown>;
  const nickname =
    typeof obj.nickname === "string" && obj.nickname.trim()
      ? obj.nickname.trim()
      : DEFAULT_USER_PROFILE.nickname;

  const ieltsBand: IeltsBand =
    obj.ieltsBand === "5.5" ||
    obj.ieltsBand === "6.5" ||
    obj.ieltsBand === "7.5+"
      ? obj.ieltsBand
      : "6.5";

  const dailyGoal: DailyGoal =
    obj.dailyGoal === 10 || obj.dailyGoal === 20 || obj.dailyGoal === 30
      ? obj.dailyGoal
      : 20;

  const validDomains: PreferredDomain[] = [
    "tech",
    "business",
    "academic",
    "lifestyle",
  ];
  const preferredDomains = Array.isArray(obj.preferredDomains)
    ? (obj.preferredDomains.filter((d) =>
        validDomains.includes(d as PreferredDomain)
      ) as PreferredDomain[])
    : DEFAULT_USER_PROFILE.preferredDomains;

  return {
    nickname,
    ieltsBand,
    dailyGoal,
    preferredDomains:
      preferredDomains.length > 0
        ? preferredDomains
        : DEFAULT_USER_PROFILE.preferredDomains,
    onboardingDone: Boolean(obj.onboardingDone),
  };
}

export function getPreferredTopicSet(
  preferredDomains: PreferredDomain[]
): Set<string> {
  const set = new Set<string>();
  for (const domainId of preferredDomains) {
    const found = DOMAIN_OPTIONS.find((d) => d.id === domainId);
    if (found) {
      for (const topic of found.topics) set.add(topic);
    }
  }
  return set;
}
