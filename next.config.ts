import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Fotos enviadas pelo admin ficam no Supabase Storage; o next/image precisa liberar esse domínio.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
      ...(process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
        ? [{ protocol: "https" as const, hostname: new URL(process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname, pathname: "/storage/v1/object/public/**" }]
        : []),
    ],
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
