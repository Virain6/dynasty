import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "test/e2e",
  use: {
    baseURL: "http://127.0.0.1:4173/check/",
    viewport: { width: 320, height: 640 },
    channel: process.env.CI ? undefined : "chrome",
  },
  webServer: {
    command:
      "vite build --outDir dist-check && vite preview --outDir dist-check --host 127.0.0.1 --strictPort",
    url: "http://127.0.0.1:4173/check/",
    env: {
      PAGES_BASE: "/check/",
      VITE_SUPABASE_URL: "https://example.test",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    },
  },
});
