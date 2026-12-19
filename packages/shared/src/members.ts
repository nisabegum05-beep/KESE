/** Browser-safe member constants (no Node APIs). */
export const MEMBER_NAMES = ["ayse", "zeynep", "mehmet"] as const;
export type MemberName = (typeof MEMBER_NAMES)[number];

export const MEMBER_LABELS: Record<MemberName, string> = { ayse: "Ayşe", zeynep: "Zeynep", mehmet: "Mehmet" };
