/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['tiktok-live-connector', 'protobufjs'],
  },
  async rewrites() {
    if (process.env.NODE_ENV === 'development') {
      return [
        { source: '/arena', destination: 'http://127.0.0.1:5174/arena/index.html' },
        { source: '/arena/', destination: 'http://127.0.0.1:5174/arena/index.html' },
        { source: '/arena/:path*', destination: 'http://127.0.0.1:5174/arena/:path*' },
      ];
    }
    return [
      { source: '/arena', destination: '/arena/index.html' },
      { source: '/arena/', destination: '/arena/index.html' },
    ];
  },
  async headers() {
    return [
      {
        source: '/api/arena/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Access-Control-Allow-Methods', value: 'GET, POST, OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'Content-Type' },
        ],
      },
      {
        source: '/downloads/ReadTik.apk',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/vnd.android.package-archive',
          },
          {
            key: 'Content-Disposition',
            value: 'attachment; filename="ReadTik.apk"',
          },
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600',
          },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.tiktokcdn.com',
      },
      {
        protocol: 'https',
        hostname: '**.byteoversea.com',
      },
      {
        protocol: 'https',
        hostname: '**.ibyteimg.com',
      },
    ],
  },
};

export default nextConfig;
