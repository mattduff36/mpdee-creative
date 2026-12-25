/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: __dirname,
  trailingSlash: false,
  async headers() {
    return ["/api/creator/:path*", "/create/:path*", "/studio/:path*", "/api/studio/:path*", "/api/auth/:path*"].map(
      (source) => ({
        source,
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
          },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      }),
    );
  },
};
module.exports = nextConfig;
