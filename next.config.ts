import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Only the desktop build (scripts/build-desktop.cjs sets this) produces a self-contained server folder.
  // Hosted builds on Netlify leave it off and behave exactly as before.
  ...(process.env.SOC_DESKTOP_BUILD === "1" ? { output: "standalone" as const } : {}),
  // PGlite loads its own WebAssembly files at runtime, so keep it out of the bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
