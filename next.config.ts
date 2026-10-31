import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The desktop build (scripts/build-desktop.cjs sets this) produces a self-contained server folder.
  // `npm run dev` leaves it off.
  ...(process.env.SOC_DESKTOP_BUILD === "1" ? { output: "standalone" as const } : {}),
  // PGlite loads its own WebAssembly files at runtime, so keep it out of the bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
  // No next/image optimizer in the desktop app, so the ~33 MB sharp image libraries are not needed.
  images: { unoptimized: true },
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
