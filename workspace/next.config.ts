/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Add other Next.js specific configurations here if needed.
  // For Next.js 13.4+ (including v15), the App Router is enabled by default.
  webpack: (config, { isServer }) => {
    // This is to fix the 'encoding' module not found error from html-to-docx
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        encoding: false,
      };
    }
    return config;
  },
};

export default nextConfig;
