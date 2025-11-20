/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: '.next',
  output: "standalone", // 🔥 REQUIRED FOR DEPLOYMENT

  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  images: { unoptimized: true },

  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals.push({ canvas: 'commonjs canvas' });
    }

    config.resolve.fallback = {
      ...config.resolve.fallback,
      canvas: false,
      fs: false,
      path: false,
    };

    return config;
  },
};

module.exports = nextConfig;
