import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@lamar/core", "@lamar/ai", "@lamar/database", "@lamar/document"]
};

export default nextConfig;
