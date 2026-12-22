import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@minocorp/recap-schema"],
};

export default nextConfig;
