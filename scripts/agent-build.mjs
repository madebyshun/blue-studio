import {build} from 'esbuild';
await build({entryPoints:['scripts/agent-stdio.ts'],bundle:true,external:['sharp'],platform:'node',target:'node22',format:'esm',outfile:'output/blue-studio-mcp.mjs',minify:true});
await build({entryPoints:['scripts/mcp-preview.ts'],bundle:true,external:['sharp'],platform:'node',target:'node22',format:'esm',outfile:'output/blue-studio-http.mjs',minify:true});
