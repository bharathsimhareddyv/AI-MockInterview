/** @type {import('next').NextConfig} */
const nextConfig = {
  // Strict mode for better React debugging
  reactStrictMode: true,

  images: {
    // Allow Cloudinary-hosted images
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
};

module.exports = nextConfig;
