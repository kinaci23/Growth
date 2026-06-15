import { storage } from "@/src/utils/storage";

const KEY = "growth_rpg_user_id";

export async function getStoredUserId(): Promise<string | null> {
  const v = await storage.getItem<string>(KEY, "");
  return v && v.length > 0 ? v : null;
}

export async function setStoredUserId(id: string): Promise<void> {
  await storage.setItem(KEY, id);
}

export async function clearStoredUserId(): Promise<void> {
  await storage.removeItem(KEY);
}
