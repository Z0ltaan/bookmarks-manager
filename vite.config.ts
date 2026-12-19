import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import webExtension from "@samrum/vite-plugin-web-extension";
import manifest from "./manifest.json" with { type: 'json'};

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    webExtension({
      manifest,
      useDynamicUrlWebAccessibleResources: false,
    }),
  ],
});
