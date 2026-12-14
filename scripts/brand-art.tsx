// Renders the original Blue Sky brand assets and 16 art-directed Taste Preset previews.
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import {HalftoneSky,PrintLandscape} from '../apps/web/src/components/Sky';
import {BlueIcon,BlueMark,Wordmark} from '../apps/web/src/components/Bloom';
import {BRAND} from '../packages/domain/brand';
import {TASTE_PRESETS} from '../packages/domain/taste';

const pub='apps/web/public/';
const tastesDir=path.join(pub,'brand','tastes');

const svgOf=(html:string)=>html.match(/<svg[\s\S]*<\/svg>/)![0].replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"');
const frame=(w:number,h:number,inner:string,bg:string)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${bg}"/>${inner}</svg>`;
const nest=(svg:string,x:number,y:number,w:number,h:number)=>svg.replace(/^<svg /,`<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
const star=(x:number,y:number,s:number,c:string)=>`<g transform="translate(${x} ${y}) scale(${s/24})" stroke="${c}" stroke-width="3.2" stroke-linecap="round"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/></g>`;

const sky=svgOf(renderToStaticMarkup(<HalftoneSky/>));
const land=svgOf(renderToStaticMarkup(<PrintLandscape/>));
// The mark's colors are CSS variables in the app. Images are drawn on cobalt, so they get the white version.
const mark=svgOf(renderToStaticMarkup(<BlueMark size={512} ink="#ffffff" fill="#0d47ff"/>));
const icon=svgOf(renderToStaticMarkup(<BlueIcon size={512}/>));
const word=svgOf(renderToStaticMarkup(<Wordmark color="#ffffff"/>)).replace(/ role="img" aria-label="[^"]*"/,'');
// The lockup: the mark (152 x 136), then the hand-lettered word (252 x 118) a little smaller beside it.
// nest() sets its own size, so the size React wrote on the root element has to go first.
const bare=(svg:string)=>svg.replace(/ width="[^"]*" height="[^"]*"/,'');
const lockup=(x:number,y:number,h:number)=>nest(bare(mark),x,y,h*152/136,h)+nest(word,x+h*1.32,y+h*.13,h*.74*252/118,h*.74);

const night=`<defs><radialGradient id="ng" cx=".7" cy="0" r="1"><stop offset="0" stop-color="#1d4fe0"/><stop offset=".55" stop-color="#0c1630"/><stop offset="1" stop-color="#070d1f"/></radialGradient><pattern id="nd" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="2.2" fill="#9cc0fa"/></pattern><radialGradient id="nm"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="nk"><ellipse cx="820" cy="300" rx="420" ry="130" fill="url(#nm)"/><ellipse cx="330" cy="560" rx="360" ry="110" fill="url(#nm)"/></mask></defs><rect width="1200" height="900" fill="url(#ng)"/><rect width="1200" height="900" fill="url(#nd)" mask="url(#nk)" opacity=".7"/><circle cx="930" cy="190" r="70" fill="#fbf6ec"/>${star(160,150,30,'#ff6a3d')}${star(600,120,18,'#fbf6ec')}${star(1040,620,24,'#9cc0fa')}`;

const grainDef=`<filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".09"/></feComponentTransfer></filter>`;

// 16 bespoke, art-directed SVG studies (640x400) for each Taste Preset.
const TASTE_ART:Record<string,string>={
  'cobalt-room':`
    <defs>
      <linearGradient id="cr-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8fafc"/><stop offset="1" stop-color="#dce7ff"/></linearGradient>
      <linearGradient id="cr-beam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0047ff" stop-opacity=".95"/><stop offset="1" stop-color="#3f7bf6" stop-opacity=".75"/></linearGradient>
    </defs>
    <rect width="640" height="400" fill="url(#cr-bg)"/>
    <polygon points="360,0 640,0 640,400 220,400" fill="#e9f0ff"/>
    <rect x="0" y="292" width="640" height="108" fill="#ffffff"/>
    <line x1="0" y1="292" x2="640" y2="292" stroke="#cfe0ff" stroke-width="1.5"/>
    <ellipse cx="350" cy="316" rx="118" ry="18" fill="#0047ff" opacity=".16"/>
    <rect x="242" y="102" width="156" height="196" rx="78" fill="url(#cr-beam)"/>
    <circle cx="320" cy="180" r="36" fill="#f8fafc" opacity=".92"/>
    <rect x="44" y="42" width="84" height="4" fill="#0047ff"/>
  `,
  'swiss':`
    <rect width="640" height="400" fill="#f1f5f9"/>
    <g stroke="#cbd5e1" stroke-width="1">
      <line x1="80" y1="0" x2="80" y2="400"/><line x1="160" y1="0" x2="160" y2="400"/><line x1="240" y1="0" x2="240" y2="400"/>
      <line x1="320" y1="0" x2="320" y2="400"/><line x1="400" y1="0" x2="400" y2="400"/><line x1="480" y1="0" x2="480" y2="400"/><line x1="560" y1="0" x2="560" y2="400"/>
      <line x1="0" y1="80" x2="640" y2="80"/><line x1="0" y1="160" x2="640" y2="160"/><line x1="0" y1="240" x2="640" y2="240"/><line x1="0" y1="320" x2="640" y2="320"/>
    </g>
    <rect x="80" y="80" width="160" height="240" fill="#0f172a"/>
    <circle cx="400" cy="200" r="120" fill="#0047ff"/>
    <rect x="320" y="80" width="160" height="40" fill="#0f172a"/>
    <rect x="80" y="320" width="480" height="16" fill="#0f172a"/>
    <circle cx="160" cy="160" r="28" fill="#f1f5f9"/>
  `,
  'editorial':`
    <defs>${grainDef}</defs>
    <rect width="640" height="400" fill="#f8f7f4"/>
    <rect x="36" y="32" width="568" height="336" fill="none" stroke="#1e293b" stroke-opacity=".18" stroke-width="1"/>
    <line x1="320" y1="32" x2="320" y2="368" stroke="#1e293b" stroke-opacity=".14" stroke-width="1"/>
    <rect x="64" y="64" width="224" height="272" fill="#e2e8f0"/>
    <path d="M64 252 Q176 190 288 242 L288 336 L64 336 Z" fill="#94a3b8"/>
    <circle cx="176" cy="156" r="46" fill="#1e293b"/>
    <rect x="352" y="82" width="176" height="14" fill="#1e293b"/>
    <rect x="352" y="110" width="212" height="14" fill="#1e293b"/>
    <rect x="352" y="148" width="196" height="4" fill="#94a3b8"/>
    <rect x="352" y="164" width="168" height="4" fill="#94a3b8"/>
    <rect x="352" y="180" width="184" height="4" fill="#94a3b8"/>
    <rect x="352" y="294" width="88" height="42" fill="#1e293b" opacity=".08"/>
    <rect width="640" height="400" filter="url(#g)"/>
  `,
  'brutalist':`
    <defs>${grainDef}</defs>
    <rect width="640" height="400" fill="#e4e4e7"/>
    <polygon points="0,280 640,210 640,400 0,400" fill="#d4d4d8"/>
    <polygon points="140,70 360,70 360,340 140,340" fill="#18181b"/>
    <polygon points="360,70 430,108 430,340 360,340" fill="#52525b"/>
    <polygon points="360,340 590,340 520,275 430,275" fill="#18181b" opacity=".32"/>
    <rect x="180" y="114" width="44" height="140" fill="#e4e4e7"/>
    <rect x="248" y="114" width="44" height="140" fill="#71717a"/>
    <rect width="640" height="400" filter="url(#g)"/>
  `,
  'luxury':`
    <defs>
      <linearGradient id="lx-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#faf8f5"/><stop offset="1" stop-color="#ece7df"/></linearGradient>
      <linearGradient id="lx-stone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e7e1d8"/><stop offset="1" stop-color="#cfc7bc"/></linearGradient>
    </defs>
    <rect width="640" height="400" fill="url(#lx-bg)"/>
    <rect x="0" y="286" width="640" height="114" fill="#e9e3da"/>
    <rect x="190" y="238" width="260" height="62" rx="4" fill="url(#lx-stone)"/>
    <ellipse cx="320" cy="238" rx="92" ry="14" fill="#292524" opacity=".12"/>
    <path d="M266 234 C266 150 286 106 320 106 C354 106 374 150 374 234 Z" fill="#292524"/>
    <circle cx="320" cy="96" r="22" fill="#d6d3d1"/>
    <line x1="90" y1="342" x2="550" y2="342" stroke="#292524" stroke-opacity=".14" stroke-width="1"/>
  `,
  'minimal':`
    <defs>
      <radialGradient id="mn-bg" cx=".5" cy=".42" r=".65"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#eef2f6"/></radialGradient>
    </defs>
    <rect width="640" height="400" fill="url(#mn-bg)"/>
    <ellipse cx="320" cy="296" rx="112" ry="14" fill="#0f172a" opacity=".09"/>
    <circle cx="320" cy="196" r="88" fill="#0f172a"/>
    <circle cx="292" cy="164" r="24" fill="#ffffff" opacity=".12"/>
  `,
  'retro-tech':`
    <defs>${grainDef}</defs>
    <rect width="640" height="400" fill="#e7e5e4"/>
    <rect x="96" y="64" width="448" height="272" rx="18" fill="#f5f5f4" stroke="#a8a29e" stroke-width="2"/>
    <g fill="#1c1917" opacity=".72">
      ${Array.from({length:7},(_,r)=>Array.from({length:7},(_,c)=>`<circle cx="${152+c*18}" cy="${114+r*18}" r="3.4"/>`).join('')).join('')}
    </g>
    <circle cx="432" cy="176" r="64" fill="#e7e5e4" stroke="#1c1917" stroke-width="3"/>
    <circle cx="432" cy="176" r="42" fill="#1c1917"/>
    <line x1="432" y1="176" x2="462" y2="148" stroke="#ea580c" stroke-width="4" stroke-linecap="round"/>
    <rect x="148" y="272" width="76" height="24" rx="4" fill="#1c1917"/>
    <rect x="238" y="272" width="42" height="24" rx="4" fill="#ea580c"/>
    <rect x="294" y="272" width="42" height="24" rx="4" fill="#a8a29e"/>
    <rect width="640" height="400" filter="url(#g)"/>
  `,
  'risograph':`
    <defs>
      <pattern id="rs-dots" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.4" fill="#0047ff"/></pattern>
      <pattern id="rs-dots-c" width="10" height="10" patternUnits="userSpaceOnUse" x="5" y="5"><circle cx="5" cy="5" r="2.2" fill="#ff5c5c"/></pattern>
      ${grainDef}
    </defs>
    <rect width="640" height="400" fill="#faf7f0"/>
    <circle cx="256" cy="204" r="126" fill="#0047ff" opacity=".82"/>
    <circle cx="384" cy="196" r="126" fill="#ff5c5c" opacity=".78" style="mix-blend-mode:multiply"/>
    <rect x="70" y="48" width="210" height="90" fill="url(#rs-dots)" opacity=".42"/>
    <rect x="360" y="262" width="210" height="90" fill="url(#rs-dots-c)" opacity=".45"/>
    <rect width="640" height="400" filter="url(#g)"/>
  `,
  'cinematic':`
    <defs>
      <linearGradient id="cn-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#060a18"/><stop offset=".6" stop-color="#0b132b"/><stop offset="1" stop-color="#1c2c54"/></linearGradient>
      <radialGradient id="cn-flare" cx=".68" cy=".46" r=".42"><stop offset="0" stop-color="#7dd3fc" stop-opacity=".85"/><stop offset=".45" stop-color="#3a86ff" stop-opacity=".35"/><stop offset="1" stop-color="#0b132b" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="640" height="400" fill="url(#cn-bg)"/>
    <rect width="640" height="400" fill="url(#cn-flare)"/>
    <rect x="0" y="184" width="640" height="3" fill="#93c5fd" opacity=".55"/>
    <circle cx="436" cy="186" r="54" fill="none" stroke="#e2e8f0" stroke-opacity=".45" stroke-width="2"/>
    <rect x="164" y="138" width="118" height="170" fill="#050814" opacity=".85"/>
    <rect x="0" y="0" width="640" height="42" fill="#020617"/>
    <rect x="0" y="358" width="640" height="42" fill="#020617"/>
  `,
  'architectural':`
    <defs>
      <linearGradient id="ar-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93c5fd"/><stop offset="1" stop-color="#e0edff"/></linearGradient>
    </defs>
    <rect width="640" height="400" fill="#f8fafc"/>
    <rect x="260" y="0" width="380" height="270" fill="url(#ar-sky)"/>
    <polygon points="0,0 320,0 240,400 0,400" fill="#f1f5f9"/>
    <polygon points="240,400 320,0 356,0 294,400" fill="#cbd5e1"/>
    <polygon points="294,270 640,270 640,400 240,400" fill="#e2e8f0"/>
    <polygon points="356,90 540,90 480,270 318,270" fill="#ffffff" opacity=".55"/>
    <rect x="520" y="0" width="120" height="400" fill="#334155"/>
  `,
  'kinetic':`
    <defs>
      <linearGradient id="kn-trail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0047ff" stop-opacity="0"/><stop offset="1" stop-color="#38bdf8" stop-opacity=".95"/></linearGradient>
    </defs>
    <rect width="640" height="400" fill="#0f172a"/>
    <rect x="40" y="136" width="360" height="14" rx="7" fill="url(#kn-trail)"/>
    <rect x="80" y="176" width="350" height="48" rx="24" fill="url(#kn-trail)" opacity=".85"/>
    <rect x="20" y="250" width="380" height="14" rx="7" fill="url(#kn-trail)" opacity=".7"/>
    <circle cx="438" cy="200" r="64" fill="#0047ff"/>
    <circle cx="438" cy="200" r="34" fill="#f8fafc"/>
    <circle cx="372" cy="200" r="54" fill="none" stroke="#38bdf8" stroke-opacity=".45" stroke-width="2"/>
  `,
  'monochrome':`
    <defs>
      <linearGradient id="mc-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f4f5"/><stop offset="1" stop-color="#a1a1aa"/></linearGradient>
      <radialGradient id="mc-orb" cx=".35" cy=".32" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#52525b"/><stop offset="1" stop-color="#09090b"/></radialGradient>
      ${grainDef}
    </defs>
    <rect width="640" height="400" fill="url(#mc-bg)"/>
    <polygon points="0,0 290,0 180,400 0,400" fill="#09090b"/>
    <circle cx="376" cy="200" r="112" fill="url(#mc-orb)"/>
    <rect width="640" height="400" filter="url(#g)"/>
  `,
  'botanical':`
    <rect width="640" height="400" fill="#f0fdf4"/>
    <rect x="224" y="64" width="192" height="272" rx="96" fill="#ffffff" stroke="#0047ff" stroke-opacity=".28" stroke-width="2"/>
    <path d="M320 326 C320 250 320 190 320 120" stroke="#047857" stroke-width="4" stroke-linecap="round"/>
    <path d="M320 248 C258 232 238 184 268 148 C298 166 318 206 320 248 Z" fill="#10b981" opacity=".86"/>
    <path d="M320 218 C378 198 398 152 372 118 C340 138 322 178 320 218 Z" fill="#059669" opacity=".82"/>
    <circle cx="320" cy="116" r="20" fill="#0047ff"/>
    <line x1="120" y1="336" x2="520" y2="336" stroke="#0f172a" stroke-opacity=".14" stroke-width="1.5"/>
  `,
  'bauhaus':`
    <rect width="640" height="400" fill="#f8fafc"/>
    <rect x="64" y="56" width="170" height="288" fill="#0047ff"/>
    <circle cx="380" cy="156" r="100" fill="#eab308"/>
    <polygon points="270,344 430,196 576,344" fill="#0f172a"/>
    <circle cx="149" cy="156" r="44" fill="#f8fafc"/>
    <rect x="492" y="56" width="84" height="84" fill="#ef4444"/>
  `,
  'noir-glass':`
    <defs>
      <linearGradient id="ng-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#020617"/><stop offset="1" stop-color="#0b1536"/></linearGradient>
      <linearGradient id="ng-prism" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#60a5fa" stop-opacity=".42"/><stop offset="1" stop-color="#1d4ed8" stop-opacity=".14"/></linearGradient>
    </defs>
    <rect width="640" height="400" fill="url(#ng-bg)"/>
    <rect x="176" y="72" width="180" height="256" rx="22" fill="url(#ng-prism)" stroke="#60a5fa" stroke-width="2"/>
    <rect x="284" y="108" width="180" height="220" rx="22" fill="#020617" fill-opacity=".62" stroke="#1d4ed8" stroke-width="2"/>
    <line x1="176" y1="140" x2="356" y2="140" stroke="#93c5fd" stroke-opacity=".35" stroke-width="1"/>
    <circle cx="356" cy="108" r="5" fill="#60a5fa"/>
  `,
  'base-signal':`
    <defs>
      <linearGradient id="bs-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0052ff"/><stop offset="1" stop-color="#3b82f6"/></linearGradient>
    </defs>
    <rect width="640" height="400" fill="#ffffff"/>
    <g stroke="#dbeafe" stroke-width="1">
      ${Array.from({length:15},(_,i)=>`<line x1="${40+i*40}" y1="0" x2="${40+i*40}" y2="400"/>`).join('')}
      ${Array.from({length:9},(_,i)=>`<line x1="0" y1="${40+i*40}" x2="640" y2="${40+i*40}"/>`).join('')}
    </g>
    <rect x="200" y="80" width="240" height="240" rx="48" fill="url(#bs-grad)"/>
    <circle cx="320" cy="200" r="70" fill="none" stroke="#ffffff" stroke-width="14"/>
    <rect x="320" y="193" width="84" height="14" rx="7" fill="#ffffff"/>
  `
};

await fs.mkdir(tastesDir,{recursive:true});

// 1. Core sample SVGs & raster brand landscapes
const out:Record<string,string>={
  'samples/bloom.svg':frame(1200,900,nest(sky,0,0,1200,900)+star(980,170,46,BRAND.palette.coral),BRAND.palette.cobalt),
  'samples/orbit.svg':frame(1200,900,nest(land,0,180,1200,720),'#6a9ee6'),
  'samples/studio.svg':frame(1200,900,night,BRAND.palette.night),
};
for(const [f,s] of Object.entries(out))await fs.writeFile(pub+f,s);
await sharp(Buffer.from(out['samples/bloom.svg'])).png().toFile(pub+'brand/sky-halftone.png');
await sharp(Buffer.from(out['samples/orbit.svg'])).png().toFile(pub+'brand/sky-print.png');

const scrim=(w:number,h:number)=>`<defs><linearGradient id="og-scrim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a35c4" stop-opacity=".72"/><stop offset=".56" stop-color="#0d47ff" stop-opacity=".34"/><stop offset="1" stop-color="#0d47ff" stop-opacity="0"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#og-scrim)"/>`;

// 2. Open Graph card (1200x630) — editorial serif wordmark + coral asterisk
const ogSvg=frame(
  1200,
  630,
  nest(sky,0,0,1200,630)+
  scrim(1200,630)+
  star(1040,118,44,BRAND.palette.coral)+
  `<text x="86" y="128" font-family="ui-monospace, Menlo, monospace" font-weight="600" font-size="18" letter-spacing="3.2" fill="#ffffff" fill-opacity=".94">IMAGES ON VENICE’S MODELS</text>`+
  lockup(84,214,150)+
  `<text x="86" y="404" font-family="system-ui, -apple-system, sans-serif" font-weight="500" font-size="30" fill="#ffffff">Make the picture. Change one thing.</text>`,
  BRAND.palette.cobalt
);
await sharp(Buffer.from(ogSvg)).png().toFile(pub+'brand/og.png');

// 3. X / Social Header (1500x500)
const xHeaderSvg=frame(
  1500,
  500,
  nest(sky,0,0,1500,500)+
  scrim(1500,500)+
  star(1320,104,38,BRAND.palette.coral)+
  lockup(110,138,150)+
  `<text x="114" y="324" font-family="system-ui, -apple-system, sans-serif" font-weight="500" font-size="28" fill="#ffffff">Make and edit images on Venice’s models</text>`,
  BRAND.palette.cobalt
);
await sharp(Buffer.from(xHeaderSvg)).png().toFile(pub+'brand/x-header.png');

// 4. Social Avatar / App Icon (512x512)
// On a cobalt square the solid cobalt icon would vanish, so the profile picture uses the white-line mark.
await sharp(Buffer.from(frame(512,512,nest(bare(mark),86,104,340,304),BRAND.palette.cobalt))).resize(512,512).png().toFile(pub+'brand/avatar.png');

// 5. 16 Taste Preset SVG previews
for(const preset of TASTE_PRESETS){
  const art=TASTE_ART[preset.id];
  if(!art)throw new Error(`Missing taste artwork for preset: ${preset.id}`);
  const svg=frame(640,400,art,preset.palette[2]);
  await fs.writeFile(path.join(tastesDir,`${preset.id}.svg`),svg);
}

console.log(`Generated brand assets + ${TASTE_PRESETS.length} taste previews.`);
