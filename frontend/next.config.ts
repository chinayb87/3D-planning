import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 代理后端API，避免跨域
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:5000/api/:path*',
      },
    ]
  },
};

export default nextConfig;
