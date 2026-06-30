import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  // Puppeteer/Playwright is loaded lazily inside server code only.
  // We never try to bundle the browsers into the Next.js client.
  serverExternalPackages: ["cheerio", "@prisma/client"],
};

export default nextConfig;
