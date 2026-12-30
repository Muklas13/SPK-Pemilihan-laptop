import type { NextConfig } from 'next';

// Dynamic CORS is enforced per route handler via src/lib/cors.ts so multi-origin
// allowlists never emit comma-separated Access-Control-Allow-Origin headers.
const nextConfig: NextConfig = {};

export default nextConfig;
