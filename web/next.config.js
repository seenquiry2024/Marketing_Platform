const api = new URL(process.env.API_ORIGIN || "http://127.0.0.1:4189").origin;
const paths = [
  "state",
  "action",
  "draft",
  "login",
  "logout",
  "user",
  "setup",
  "remove",
  "conversation",
  "report",
  "caption-room",
  "review-link",
  "shared-review",
  "inbox-sync",
];
module.exports = {
  devIndicators: false,
  outputFileTracingRoot: require("path").resolve(__dirname, ".."),
  experimental: { cpus: 2, proxyClientMaxBodySize: "15mb" },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
  async rewrites() {
    return paths.map((route) => ({
      source: "/" + route,
      destination: api + "/" + route,
    }));
  },
};
