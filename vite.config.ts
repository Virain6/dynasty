import { validConfig } from "./src/config";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_SUPABASE_");
  if (
    env.VITE_SUPABASE_PUBLISHABLE_KEY &&
    !validConfig(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY)
  )
    throw Error("Expected Supabase origin and public sb_publishable_ key");
  return {
    base: process.env.PAGES_BASE || "/",
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("/@js-temporal/") || id.includes("/jsbi/"))
              return "time";
            if (id.includes("/@supabase/")) return "supabase";
          },
        },
      },
    },
    plugins: [
      react(),
      tailwind(),
      VitePWA({
        injectRegister: "script",
        manifest: {
          description: "Private basketball runs and player stats",
          name: "Dynasty",
          short_name: "Dynasty",
          display: "standalone",
          theme_color: "#0c1918",
          background_color: "#0c1918",
          icons: [192, 512].map((size) => ({
            src: "ball-" + size + ".png",
            sizes: size + "x" + size,
            type: "image/png",
          })),
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,png,jpg,webp,webmanifest,woff2}"],
          navigateFallback: null,
        },
      }),
    ],
  };
});
