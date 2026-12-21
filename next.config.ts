import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/orders/[number]/invoice": ["./src/fonts/**/*"],
  },
};

export default nextConfig;
