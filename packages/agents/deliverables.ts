import {tokens,blindQuestions} from './director';
import type {Brief} from './pack';
import {collection,styleDNA,type Ref} from './directions';
import {colors,editorial} from './editorial';
import photos from './photos.json';
export const defaults={
 drink:['Citrus soda fans planning a picnic','Shop the six-pack','Meet sparkling yuzu'],
 audio:['Commuters shopping for over-ear audio','Explore A01','Your commute, remixed'],
 bag:['Shoppers building an evening wardrobe','Shop the edit','Carry cherry red'],
 dew:['Skincare shoppers exploring botanical serums','Discover the serum','A drop of green'],
 arch:['Architects and design students','Reserve a seat','Step inside'],
 pace:['City runners joining their first group run','Join the run','Saturday starts here']
};
export const services={
 Designer:['Moodboard','Art direction','Typography','Material studies','Mockup'],
 Agency:['Client presentation','Brand guidelines','Campaign concepts','Creative proposal','Client handoff'],
 Marketer:['Social campaign','Ad creative','Product launch','A/B variations','Content calendar']
};
export type Role=keyof typeof services;
export function campaign(id:Ref){
 const [audience,cta,alternative]=defaults[id];return {audience,cta,alternative};
}
export type Intent=ReturnType<typeof campaign>;
const safe=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const cell=(s:string)=>'"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""').replace(/[\r\n]+/g,' ')+'"';
export function plan(b:Brief,intent:Intent){
 const id=b.reference!,entry=collection.find(v=>v.id===id)!;
 const {audience,cta,alternative}=intent;
 const hooks=[b.headline,alternative];
 const calendar=[
 ['D−3','Story','Teaser',alternative,'Replies'],
 ['D−1','Post','Product detail',b.detail,'Saves'],
 ['D0','Link','Launch',b.headline,'Landing visits'],
 ['D+1','Ad A','Headline test',b.headline,'Outbound CTR'],
 ['D+1','Ad B','Headline test',alternative,'Outbound CTR'],
 ['D+3','Story','Reintroduce',b.detail,'Link taps'],
 ['D+5','Post','Recap',alternative,'Conversions']
 ].map(([day,channel,goal,copy,kpi])=>[day,channel,goal,audience,copy,cta,kpi]);
 return {audience,cta,hooks,calendar,style:styleDNA(id),direction:b.composition?.art||entry.prompt,sector:entry.medium};
}
export function deliver(b:Brief,intent:Intent,role:Role,photo?:string){
 const id=b.reference!,p=plan(b,intent),d=p.style;
 const ref=photo||photos[id],hero='data:image/jpeg;base64,'+ref;
 const [brand,headline,detail,audience,cta,alt]=[b.brand,b.headline,b.detail,intent.audience,intent.cta,intent.alternative].map(safe);
 const tone=b.composition?.paper||b.color||colors[id];
 const family=b.composition?({serif:'Georgia',sans:'Helvetica',mono:'Courier New'}[b.composition.font]):['bag','dew','arch'].includes(id)?'Georgia':'Helvetica';
 const palette=[tone,...d.palette];
 const swatches=palette.map(c=>`<div><i style="background:${c}"></i>${c}</div>`).join('');
 const copy=(title:string,body:string)=>`<div><h3>${title}</h3><p>${body}</p></div>`;
 const slide=(name:string,body:string)=>`<section><header><b>${brand}</b><span>${name}</span></header>${body}</section>`;
 const cover=slide('01 &nbsp; / &nbsp; '+p.sector,`<div class="split"><div><h1>${headline}</h1><p>${detail}</p>${b.fact?'<p>'+safe(b.fact)+'</p>':''}<strong>${cta} ↗</strong></div><img src="${hero}" alt="Campaign visual"></div>`);
 const board=slide('02 &nbsp; / &nbsp; Art direction',`<div class="board"><img src="${hero}"><div class="crop"><img src="${hero}"></div><div class="crop"><img src="${hero}"></div></div><div class="sw">${swatches}</div><div class="grid">${copy('Composition',d.composition)}${copy('Material studies',d.materials)}${copy('Lighting',d.light)}</div><p>${safe(p.direction)}</p>`);
 const type=slide('03 &nbsp; / &nbsp; Guidelines',`<h1>${headline}</h1><div class="grid">${copy('Display',family+' · '+(family==='Georgia'?'Editorial serif':'Bold sans')+'<br>Keep the headline to two lines where possible.')}${copy('Supporting type','Helvetica / Arial<br>Keep the product and action readable at phone size.')}${copy('Color',tone+' is the accent. Check contrast before publishing.')}</div><div class="sw">${swatches}</div>`);
 const mock=slide('04 &nbsp; / &nbsp; Applications',`<div class="mock"><img src="campaign-1200x630.png"><img src="campaign-1080x1920.png"></div>`);
 const concept=slide('02 &nbsp; / &nbsp; Campaign concepts',`<h2>Two ways in</h2><div class="grid">${copy('Audience',audience)}${copy('01 / Hero',headline+'<br>'+safe(p.direction))}${copy('02 / Detail',alt+'<br>Open on '+d.materials.toLowerCase()+'. Reveal the full product in the second frame.')}</div><p>Both directions lead to “${cta}”.</p>`);
 const proposal=slide('05 &nbsp; / &nbsp; Proposal & handoff',`<h2>From review to release</h2><div class="grid">${copy('01 / Approve','Choose one headline and confirm the offer, dates and destination for “'+cta+'”.')}${copy('02 / Produce','One creative direction, three placements. Agree budget, timing and revision rounds before production.')}${copy('03 / Deliver','Use PNG for publishing and SVG for edits. Keep the six files with this presentation.')}</div><p>Client review required for product likeness, copy and usage rights. ${photo?'Client-supplied image.':'AI-generated concept photography.'}</p>`);
 const html=(body:string)=>`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${brand} / ${role}</title><style>
 *{box-sizing:border-box}body{background:#ddd;margin:0;color:#171716;font:clamp(14px,1.55vw,24px)/1.4 Arial}section{background:#fcfbf7;padding:4vw;margin:auto auto 16px;min-height:60vw;page-break-after:always}header,.split,.grid,.sw,.mock{display:flex;gap:3vw;justify-content:space-between}header{border-bottom:1px solid;padding-bottom:1vw;align-items:center;margin-bottom:3vw}header b{font-size:1.6em;letter-spacing:-.06em}header span,h3,.sw{font: .83em monospace}h1,h2{font:500 7vw/.98 ${family},Arial;letter-spacing:-.06em;overflow-wrap:anywhere;margin:3vw 0}h2{font-size:5vw}.split{align-items:center}.split img{width:55%;height:38vw;object-fit:cover}.grid>div,.sw>div{flex:1;min-width:0;overflow-wrap:anywhere}i{display:block;height:6vw;margin:1em 0 .5em}.board{display:grid;gap:1vw;grid-template-columns:2fr 1fr 1fr;overflow:hidden}.board img{object-fit:cover;width:100%;height:24vw}.crop{overflow:hidden;height:24vw}.crop img{transform:scale(2.2);transform-origin:42% 80%}.crop:last-child img{transform:scale(3);transform-origin:66% 28%}.mock{align-items:center;justify-content:center;background:#ebeae6;padding:3vw}.mock img{width:61%;box-shadow:0 1vw 2vw #0002}.mock img+img{width:25%;border:5px solid #181818;border-radius:2vw}strong{display:inline-block;background:#181818;color:white;padding:1em;border-radius:3em}@page{size:landscape;margin:0}@media print{section{margin:0;break-inside:avoid}*{print-color-adjust:exact}}@media screen and (max-width:620px){.grid,.split{display:block}.split img{width:100%;height:auto;margin-top:20px}.sw{font-size:9px;gap:1vw}}
 </style>${body}</html>`;
 const docs:Record<string,string>={};
 const color=tokens(b.color||tone,tone);
 docs['Design-review.json']=JSON.stringify({providedFact:b.fact||null,color,concept:b.composition||null,blindQuestions,review:'Pending human review. Show only the artwork first.'},null,2);
 docs['Brand-tokens.css']=':root {\n'+Object.entries(color).filter(([k])=>k!=='scale').map(([key,value])=>'  --'+key+': '+value+';').join('\n')+'\n'+color.scale.map((c,i)=>'  --brand-'+(i?i*100:50)+': '+c+';').join('\n')+'\n}';
 const ads:ReturnType<typeof editorial>=[];
 if(role==='Designer'){
   docs['Art-direction.html']=html(cover+board+type+mock);
   docs['Palette.css']=':root {\n'+palette.map((c,i)=>'  --color-'+i+': '+c+';').join('\n')+'\n}';
 }else if(role==='Agency'){
   docs['Client-presentation.html']=html(cover+concept+type+mock+proposal);
   docs['Handoff.txt']=[b.brand,b.detail,'Target: '+intent.audience,'Approve A or B: '+p.hooks.join(' / '),'Action: '+intent.cta,'Keep all files together. Open Client-presentation.html and print landscape for PDF. Confirm rights, links, offer and product details before launch.'].join('\n');
 }else{
   docs['Calendar.csv']='\ufeff'+[['Day','Channel','Goal','Audience','Copy','Action','KPI'],...p.calendar].map(row=>row.map(cell).join(',')).join('\r\n');
   docs['Launch.txt']=[b.brand,b.headline,b.detail,intent.cta,'','Target: '+intent.audience,'Compare outbound click-through rate with the same creative, spend, audience and destination. Only the headline changes.'].join('\n');
   for(const [i,hook] of p.hooks.entries()){
     const ad=editorial({...b,headline:hook,detail:intent.cta},id,photo)[1];
     ads.push({...ad,name:i?'Ad-B.svg':'Ad-A.svg'});
   }
 }
 return {docs:Object.fromEntries(Object.entries(docs).sort(([a],[b])=>Number(b.endsWith('.html'))-Number(a.endsWith('.html')))),ads};
}
