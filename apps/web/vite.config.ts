import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev: the browser talks to Vite (5173); /api is proxied to the Node API so cookies are same-origin.
export default defineConfig({
  plugins: [react()],
  server: { port: Number(process.env.WEB_PORT ?? 5173), strictPort: true, proxy: { "/api": { target: `http://localhost:${process.env.API_PORT ?? 4000}`, changeOrigin: false } } },
  build: { sourcemap: false, chunkSizeWarningLimit: 900 },
});
