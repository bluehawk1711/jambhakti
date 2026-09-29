import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components (Next 16): routes prerender as static shells; server
  // data reads must opt into caching via `use cache`. See admin-plan.md.
  cacheComponents: true,
};

export default nextConfig;
