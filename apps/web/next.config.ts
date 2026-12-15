import type { NextConfig } from 'next';
import path from 'node:path';
const config:NextConfig={distDir:process.env.NEXT_DIST_DIR||'.next',
  // Database drivers stay outside the bundle: one loads WebAssembly from its own folder, the other opens sockets.
  serverExternalPackages:['@electric-sql/pglite','pg'],
  outputFileTracingRoot:path.resolve(process.cwd()),allowedDevOrigins:['127.0.0.1','localhost'],async headers(){return ['/oauth/:path*','/sign-in','/account','/people','/upload/:path*'].map(source=>({source,headers:[{key:'Content-Security-Policy',value:"frame-ancestors 'none'"},{key:'X-Frame-Options',value:'DENY'},{key:'Referrer-Policy',value:'same-origin'},{key:'Cache-Control',value:'no-store'}]}));},// The older pages give way to the ones that replaced them. Temporary on purpose, and their code stays, so removing a line brings a page back.
  async redirects(){return [['/agents','/mcp'],['/tools','/kit'],['/guide','/docs'],['/models','/#models']].map(([source,destination])=>({source,destination,permanent:false}));},
  experimental:{serverActions:{bodySizeLimit:'10mb'}}};export default config;
