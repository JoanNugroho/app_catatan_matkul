import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // PGlite memuat file .wasm dan sharp memuat biner native dari foldernya sendiri
  serverExternalPackages: ["@electric-sql/pglite", "sharp"],
  // Sertakan folder migrasi Drizzle di bundle serverless (mis. Vercel)
  outputFileTracingIncludes: {
    "/**": ["./drizzle/**/*"],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      // berkas pendukung pdf.js diminta sebagai URL oleh lib/pdf.ts
      "*.{bcmap,pfb,ttf,wasm}": { condition: { query: "?url" }, type: "asset" },
    },
  },
};

export default nextConfig;
