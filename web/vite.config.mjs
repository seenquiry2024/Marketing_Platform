import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const api = new URL(process.env.API_ORIGIN || "http://127.0.0.1:4189").origin;

const apiRoutes = [
  "/state",
  "/action",
  "/draft",
  "/login",
  "/quick-login",
  "/logout",
  "/user",
  "/setup",
  "/remove",
  "/conversation",
  "/report",
  "/caption-room",
  "/review-link",
  "/shared-review",
  "/inbox-sync",
];

const proxy = Object.fromEntries(
  apiRoutes.map((route) => [
    route,
    {
      target: api,
      changeOrigin: false,
    },
  ]),
);

const headers = {
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
};

export default defineConfig({
  root: new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"),
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 3000,
    strictPort: true,
    headers,
    proxy,
  },
  preview: {
    host: "127.0.0.1",
    port: 3000,
    strictPort: true,
    headers,
    proxy,
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
