import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        student: resolve("index.html"),
        researcher: resolve("researcher.html"),
        survey: resolve("survey.html"),
      },
    },
  },
});
