import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import sharp from 'sharp';
const briefs=[
 ['Blew','Design for agents','One brief. Three formats.','cobalt-room','#0047FF'],
 ['Tape','Market hours','The weekly signal / 01','swiss','#171613'],
 ['Forma','Open studio','Saigon / Design week','minimal','#FF592E'],
 ['Quadra','After hours','Research notes / Volume 01','editorial','#DCE7FF'],
 ['Tape','Closing notes','The weekly signal / 02','swiss','#171613']
];
const input=briefs.map(([brand,headline,detail,preset,color],id)=>JSON.stringify({jsonrpc:'2.0',id,method:'tools/call',params:{name:'preview_social_pack',arguments:{brand,headline,detail,preset,color}}})).join('\n')+'\n';
const out=spawnSync(process.execPath,['output/blue-studio-mcp.mjs'],{input,encoding:'utf8'});
const pages=await Promise.all(out.stdout.trim().split('\n').map(async line=>Promise.all(JSON.parse(JSON.parse(line).result.content[0].text).files.map(async f=>(await sharp(Buffer.from(f.svg)).resize(900).png().toBuffer()).toString('base64')))));
const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','24','-i','-','-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart','output/Blue-Studio-MCP.mp4'],{stdio:['pipe','ignore','inherit']});
const ease=t=>1-(1-Math.min(1,Math.max(0,t)))**4;
const text=(x,y,size,str,color='#121315',serif=false)=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-family="${serif?'Georgia':'Helvetica'}" font-weight="${serif?400:700}" font-style="${serif?'italic':'normal'}" letter-spacing="${-size*.045}">${str}</text>`;
for(let frame=0;frame<384;frame++){
 const t=frame/24;
 const k=Math.floor(t/2),u=t%2;
 const bg=k===0||k===7?'#0047ff':'#f1f0eb',fg=bg==='#0047ff'?'white':'#151515';
 let body=text(60,73,32,'Blew',fg)+text(932,73,26,'MCP     /     0'+(k+1),fg);
 const img=(i,j,x,y,w,deg=0)=>`<image transform="translate(${x} ${y}) rotate(${deg})" width="${w}" height="${w*[.525,1,1.77778][j]}" xlink:href="data:image/png;base64,${pages[i][j]}"/>`;
 if(k===0||k===7){
  body+=Array.from({length:36},(_,i)=>`<ellipse cx="780" cy="397" rx="338" ry="155" stroke="white" fill="none" stroke-width="3" transform="rotate(${i*5+u*32} 780 397)"/>`).join('');
  body+=text(50,856,135,k?'Blew':'Your agent,',fg)+text(50,1000-18*ease(u),124,k?'for agents.':'art directed.',fg,true);
 }else if(k===1){
  body+=text(54,274,112,'One brief.')+text(60,394,43,'preview_social_pack','#0047ff');
  ['Brand     /     Tape','Title        /     Market hours','Style       /     Swiss'].forEach((a,i)=>{body+=text(60,542+i*110,65,a.slice(0,Math.ceil((u-i*.26)*40)<0?0:Math.ceil((u-i*.26)*40)))});
  body+=text(60,1000,32,'01   /   Local MCP call');
 }else{
  const i=[0,0,1,2,3,4,0][k];
  body+=text(55,210,95,['','','Three formats.','New identity.','Same tool.','Next issue.','Ready to edit.'][k]);
  const offset=d=>(1-ease((u-d)*1.6))*1050;
  body+=img(i,0,53,264+offset(0),550)+img(i,1,53,575+offset(.12),442)+img(i,2,643,264+offset(.23),423);
  body+=text(60,1080,26,briefs[i][0]+'    /    '+briefs[i][3]+'    /    SVG');
 }
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1120" height="1120"><rect width="1120" height="1120" fill="${bg}"/>${body}</svg>`;
 const png=await sharp(Buffer.from(svg)).png({compressionLevel:1}).toBuffer();
 if(!ff.stdin.write(png))await once(ff.stdin,'drain');
}
ff.stdin.end();
if((await once(ff,'close'))[0])throw Error('encode failed');
