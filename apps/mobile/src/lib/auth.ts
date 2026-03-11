import {
  GoogleSignin,
  statusCodes,
} from "@react-native-google-signin/google-signin";
import * as SecureStore from "expo-secure-store";

const SESSION_KEY = "finder_session_token";
const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

export function configureGoogleSignIn() {
  GoogleSignin.configure({
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    offlineAccess: true,
  });
}

export interface UserSession {
  userId: string;
  name: string | null;
  email: string | null;
  image: string | null;
  token: string;
}

export async function signInWithGoogle(): Promise<UserSession> {
  await GoogleSignin.hasPlayServices();
  const userInfo = await GoogleSignin.signIn();
  const { idToken } = await GoogleSignin.getTokens();

  if (!idToken) throw new Error("No ID token from Google");

  // Exchange Google ID token for a NextAuth session
  const response = await fetch(`${API_BASE}/api/auth/callback/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id_token: idToken }),
    credentials: "include",
  });

  // Extract session cookie / token from response
  const sessionToken = response.headers.get("set-cookie")?.match(/next-auth\.session-token=([^;]+)/)?.[1];
  if (!sessionToken) {
    throw new Error("Failed to get session from server");
  }

  const session: UserSession = {
    userId: userInfo.user.id,
    name: userInfo.user.name,
    email: userInfo.user.email,
    image: userInfo.user.photo ?? null,
    token: sessionToken,
  };

  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
  return session;
}

export async function getStoredSession(): Promise<UserSession | null> {
  const raw = await SecureStore.getItemAsync(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserSession;
  } catch {
    return null;
  }
}

export async function signOut(): Promise<void> {
  await GoogleSignin.signOut().catch(() => {});
  await SecureStore.deleteItemAsync(SESSION_KEY);
  // Invalidate server session
  const session = await getStoredSession();
  if (session) {
    await fetch(`${API_BASE}/api/auth/signout`, {
      method: "POST",
      headers: { Cookie: `next-auth.session-token=${session.token}` },
    }).catch(() => {});
  }
}

/** Returns fetch headers with auth cookie */
export async function authHeaders(): Promise<HeadersInit> {
  const session = await getStoredSession();
  if (!session) return {};
  return {
    Cookie: `next-auth.session-token=${session.token}`,
    "Content-Type": "application/json",
  };
}
