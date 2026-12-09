// Renders the original Blue Sky illustrations to static SVG/PNG brand assets.
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import {HalftoneSky,PrintLandscape} from '../apps/web/src/components/Sky';
const pub='apps/web/public/';
const svgOf=(html:string)=>html.match(/<svg[\s\S]*<\/svg>/)![0].replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"');
const frame=(w:number,h:number,inner:string,bg:string)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${bg}"/>${inner}</svg>`;
const sky=svgOf(renderToStaticMarkup(<HalftoneSky/>));
const land=svgOf(renderToStaticMarkup(<PrintLandscape/>));
const nest=(svg:string,x:number,y:number,w:number,h:number)=>svg.replace(/^<svg /,`<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
const star=(x:number,y:number,s:number,c:string)=>`<g transform="translate(${x} ${y}) scale(${s/24})" stroke="${c}" stroke-width="3.2" stroke-linecap="round"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/></g>`;
const night=`<defs><radialGradient id="ng" cx=".7" cy="0" r="1"><stop offset="0" stop-color="#1d4fe0"/><stop offset=".55" stop-color="#0c1630"/><stop offset="1" stop-color="#070d1f"/></radialGradient><pattern id="nd" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="2.2" fill="#9cc0fa"/></pattern><radialGradient id="nm"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="nk"><ellipse cx="820" cy="300" rx="420" ry="130" fill="url(#nm)"/><ellipse cx="330" cy="560" rx="360" ry="110" fill="url(#nm)"/></mask></defs><rect width="1200" height="900" fill="url(#ng)"/><rect width="1200" height="900" fill="url(#nd)" mask="url(#nk)" opacity=".7"/><circle cx="930" cy="190" r="70" fill="#fbf6ec"/>${star(160,150,30,'#ff6a3d')}${star(600,120,18,'#fbf6ec')}${star(1040,620,24,'#9cc0fa')}`;
const out:{[k:string]:string}={
  'samples/bloom.svg':frame(1200,900,nest(sky,0,0,1200,900)+star(980,170,46,'#ff6a3d'),'#0d47ff'),
  'samples/orbit.svg':frame(1200,900,nest(land,0,180,1200,720),'#6a9ee6'),
  'samples/studio.svg':frame(1200,900,night,'#070d1f'),
};
for(const [f,s] of Object.entries(out))await fs.writeFile(pub+f,s);
await sharp(Buffer.from(out['samples/bloom.svg'])).png().toFile(pub+'brand/sky-halftone.png');
await sharp(Buffer.from(out['samples/orbit.svg'])).png().toFile(pub+'brand/sky-print.png');
await sharp(Buffer.from(frame(1200,630,nest(sky,0,0,1200,630)+star(1040,120,40,'#ff6a3d')+`<text x="80" y="330" font-family="Shantell Sans, sans-serif" font-weight="800" font-size="96" fill="#fff">blue studio*</text><text x="84" y="400" font-family="sans-serif" font-size="30" fill="#fff">Image · Video · Chat — powered by Venice</text>`,'#0d47ff'))).png().toFile(pub+'brand/og.png');
console.log('ok');
