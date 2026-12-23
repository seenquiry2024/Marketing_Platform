import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const api = new URL(process.env.API_ORIGIN || "http://127.0.0.1:4189").origin;

const apiRoutes = [
  "/state",
  "/action",
  "/draft",
  "/login",
  "/quick-login",
  "/reset-password",
  "/logout",
  "/user",
  "/setup",
  "/remove",
  "/conversation",
  "/report",
  "/report-send",
  "/caption-room",
  "/review-link",
  "/shared-review",
  "/inbox-sync",
  "/publish-now",
  "/account-connect",
  "/mom-generate",
  "/mom-send",
  "/content-ideas",
  "/content-ideas-clear",
  "/content-ideas-save",
  "/content-ideas-load",
  "/content-ideas-delete-saved",
  "/brand-kit-analyze",
  "/brand-kit-apply",
  "/client-brand-kit",
  "/profile-avatar",
  "/dpdp-export",
  "/dpdp-erase",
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
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Permissions-Policy":
    "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)",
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
