// Backend API client. All endpoints prefixed with /api.

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    let detail = text;
    try {
      const j = JSON.parse(text);
      detail = j.detail ?? text;
    } catch {}
    throw new Error(detail || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export type GrowthArea = {
  id: string;
  label: string;
};

export type User = {
  id: string;
  name: string;
  growth_areas: string[];
  total_xp: number;
  level: number;
  streak: number;
  last_active_date: string | null;
  area_xp: Record<string, number>;
  achievements_unlocked: string[];
  created_at: string;
};

export type Quest = {
  id: string;
  area: string;
  area_label: string;
  title: string;
  xp: number;
  is_ai: boolean;
  completed: boolean;
};

export type CharacterState = {
  stages: Record<string, number>;
  dominant_area: string | null;
  dominant_stage: number;
  level: number;
  total_xp: number;
  xp_in_level: number;
  xp_for_next_level: number;
  streak: number;
};

export type WeeklySummary = {
  week_start: string;
  quests_completed: number;
  xp_gained: number;
  by_area: { area: string; area_label: string; xp: number }[];
  daily: { date: string; count: number; weekday: string }[];
  streak: number;
};

export type Achievement = {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
};

export type CompleteQuestResponse = {
  user: User;
  xp_gained: number;
  new_achievements: string[];
  leveled_up: boolean;
  stage_up: {
    area: string;
    area_label: string;
    new_stage: number;
    description: string;
  } | null;
};

export const api = {
  growthAreas: () => request<{ areas: GrowthArea[] }>("/meta/growth-areas"),
  createUser: (name: string, growth_areas: string[]) =>
    request<User>("/users", {
      method: "POST",
      body: JSON.stringify({ name, growth_areas }),
    }),
  getUser: (id: string) => request<User>(`/users/${id}`),
  updateUser: (id: string, patch: Partial<{ name: string; growth_areas: string[] }>) =>
    request<User>(`/users/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  getCharacter: (id: string) => request<CharacterState>(`/users/${id}/character`),
  getTodayQuests: (id: string) =>
    request<{ date: string; quests: Quest[] }>(`/users/${id}/quests/today`),
  completeQuest: (id: string, quest_id: string) =>
    request<CompleteQuestResponse>(`/users/${id}/quests/complete`, {
      method: "POST",
      body: JSON.stringify({ quest_id }),
    }),
  weeklySummary: (id: string) => request<WeeklySummary>(`/users/${id}/weekly-summary`),
  achievements: (id: string) =>
    request<{ achievements: Achievement[] }>(`/users/${id}/achievements`),
};
