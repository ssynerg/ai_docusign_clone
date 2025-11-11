const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {

  distDir: process.env.NEXT_DIST_DIR || '.next',
  output: process.env.NEXT_OUTPUT_MODE,
  experimental: {
    outputFileTracingRoot: path.join(__dirname, '../'),
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  images: { unoptimized: true },

  // ✅ Add this webpack override
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Prevent pdfjs / react-pdf-viewer from trying to import "canvas" in SSR builds
      config.externals.push({ canvas: 'commonjs canvas' });
    }

    // Optional — silences warnings about large pdfjs bundles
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
