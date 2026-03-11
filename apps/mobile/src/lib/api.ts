import type { Favorite, FindFeedback } from "@finder/core";
import { authHeaders } from "./auth";

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

async function apiFetch(path: string, options?: RequestInit) {
  const headers = await authHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...headers, ...(options?.headers ?? {}) },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? "API error");
  }
  return res.json();
}

export async function getFavorites(): Promise<Favorite[]> {
  const data = await apiFetch("/api/favorites");
  return data.favorites ?? [];
}

export async function addFavorite(
  deviceId: string,
  deviceType: string,
  deviceModel: string | null,
  customName?: string
): Promise<Favorite> {
  const data = await apiFetch("/api/favorites", {
    method: "POST",
    body: JSON.stringify({ deviceId, deviceType, deviceModel, customName }),
  });
  return data.favorite;
}

export async function renameFavorite(deviceId: string, customName: string): Promise<Favorite> {
  const data = await apiFetch("/api/favorites", {
    method: "PUT",
    body: JSON.stringify({ deviceId, customName }),
  });
  return data.favorite;
}

export async function removeFavorite(deviceId: string): Promise<void> {
  await apiFetch(`/api/favorites?deviceId=${encodeURIComponent(deviceId)}`, {
    method: "DELETE",
  });
}

export async function submitFeedback(feedback: FindFeedback): Promise<void> {
  await apiFetch("/api/feedback", {
    method: "POST",
    body: JSON.stringify(feedback),
  });
}

export async function getCalibration() {
  const data = await apiFetch("/api/feedback");
  return data.calibration ?? [];
}
