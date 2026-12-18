/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
    // Tree-shake big icon/chart/date libraries so pages ship less JS → faster loads.
    optimizePackageImports: ["lucide-react", "recharts", "date-fns", "date-fns-tz"],
  },
};

export default nextConfig;
