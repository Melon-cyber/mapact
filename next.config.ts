import type { NextConfig } from "next";

// Базовые заголовки безопасности; микрофон, камера и геолокация приложению не нужны.
const securityHeaders = [
  { key: "Permissions-Policy", value: "microphone=(), camera=(), geolocation=()" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  headers: () => Promise.resolve([{ source: "/:path*", headers: securityHeaders }]),
};

export default nextConfig;
