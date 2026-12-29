import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/",
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:4780",
      "/overlay": "http://127.0.0.1:4780",
      "/assets": "http://127.0.0.1:4780",
      "/uploads": "http://127.0.0.1:4780",
      "/ws": {
        target: "ws://127.0.0.1:4780",
        ws: true
      }
    }
  },
  build: {
    outDir: "dist",
    emptyOutDir: true
  }
});
