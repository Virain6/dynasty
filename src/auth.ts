import { createClient } from "@supabase/supabase-js";
import { validConfig } from "./config";
const {
  VITE_SUPABASE_URL: url,
  VITE_SUPABASE_PUBLISHABLE_KEY: key,
  BASE_URL,
} = import.meta.env;
export const client = validConfig(url, key)
  ? createClient(url, key, { auth: { flowType: "pkce" } })
  : null;
export async function login() {
  sessionStorage.setItem("returnTab", location.hash);
  return client?.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: location.origin + BASE_URL },
  });
}
export async function access() {
  if (!client) return "setup";
  if (!navigator.onLine) return "offline";
  const { data, error } = await client.auth.getSession();
  if (error) return "error";
  if (!data.session) return "login";
  const response = await client
    .from("memberships")
    .select("group_id")
    .eq("user_id", data.session.user.id)
    .maybeSingle();
  if (response.error) return "error";
  if (!response.data) return "pending";
  const tab = sessionStorage.getItem("returnTab");
  sessionStorage.removeItem("returnTab");
  if (tab?.startsWith("#/")) location.hash = tab;
  return "approved";
}
