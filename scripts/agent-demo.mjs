import {build} from 'esbuild';
import {readFileSync as read,writeFileSync,mkdirSync} from 'node:fs';
const {outputFiles}=await build({stdin:{contents:`
import React from 'react';
import {createRoot} from 'react-dom/client';
import Agents from './apps/web/src/app/agents/page';
createRoot(document.getElementById('app')).render(<Agents/>);`,resolveDir:process.cwd(),loader:'tsx'},
  jsx:'automatic',bundle:true,write:false,minify:true,outfile:'demo.js',define:{'process.env.NODE_ENV':'"production"'}});
let code=outputFiles.find(f=>f.path.endsWith('.js')).text.replaceAll('/SKILL.md','#skill').replaceAll('/api/v1/status','#status');
for(const id of ['drink','audio','bag','pace','dew','arch']){
  const file='/editions/'+id+'.webp';
  code=code.replaceAll(file,'data:image/webp;base64,'+read('apps/web/public'+file).toString('base64'));
}
const css=outputFiles.find(f=>f.path.endsWith('.css')).text;
const fonts=['dm-sans','instrument-serif','jetbrains-mono'].flatMap(name=>(name==='instrument-serif'?['normal','italic']:['normal']).map(style=>
  `@font-face{font-family:"${name.replaceAll('-',' ')}";font-style:${style};src:url(data:font/woff2;base64,${read('node_modules/@fontsource/'+name+'/files/'+name+'-latin-400-'+style+'.woff2').toString('base64')})}`)).join('');
mkdirSync('output',{recursive:true});
writeFileSync('output/Blue-Studio-Agents.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Blew for Agents</title><style>*{box-sizing:border-box}body{margin:0;font:16px "DM Sans",sans-serif}a{text-decoration:none}button{cursor:pointer}${fonts}${css}</style><div id="app"></div><p id="status" style="padding:1em 6vw">Offline demo · Preview only · No payments or inference</p><pre id="skill" style="white-space:pre-wrap;overflow-wrap:anywhere;padding:2em 6vw">${read("apps/web/public/SKILL.md","utf8").replaceAll("&","&amp;").replaceAll("<","&lt;")}</pre><script>${code.replaceAll(/<\/script/gi,'<\\/script')}</script></html>`);
