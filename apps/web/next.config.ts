import type { NextConfig } from 'next';
import path from 'node:path';
const config:NextConfig={distDir:process.env.NEXT_DIST_DIR||'.next',outputFileTracingRoot:path.resolve(process.cwd()),allowedDevOrigins:['127.0.0.1','localhost'],experimental:{serverActions:{bodySizeLimit:'10mb'}}};export default config;
