import sharp from 'sharp';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {dispatch} from '../packages/agents/mcp.ts';
import {editorial,example} from '../packages/agents/editorial.ts';
const dir='apps/web/public/mcp/';
const y=JSON.parse(fs.readFileSync('packages/agents/yuzu.json'));
const args={brand:'YUZU',prompt:'Launch a sparkling yuzu drink for summer picnics',headline:'Citrus on ice',detail:'Sparkling yuzu / Shop the six-pack',fact:'Sparkling yuzu sold in a six-pack.',inline:true};
const response=await dispatch(new Request('http://localhost',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'run_agency',arguments:args}})}));
const {result}=await response.json();
fs.writeFileSync(dir+'campaign.json',JSON.stringify(JSON.parse(result.content[0].text).handoff));
const shots=y.photos.map(s=>Buffer.from(s,'base64'));
const name=['Court Citrus','Arctic Monolith','Izakaya Flash'];
const frames=[];
const txt=(x,y,n,v,serif=false)=>'<text x="'+x+'" y="'+y+'" fill="white" font-size="'+n+'" font-family="'+(serif?'Georgia':'Helvetica')+'" font-weight="'+(serif?400:700)+'" letter-spacing="'+(-.04*n)+'">'+v+'</text>';
const layer=(body)=>({input:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900">'+body+'</svg>'),left:0,top:0});
async function slide(bg,body,images=[]){
 const input=typeof bg==='string'?sharp({create:{width:1440,height:900,channels:3,background:bg}}):sharp(bg).resize(1440,900);
 const out='output/mcp-frame-'+frames.length+'.png';
 await input.composite([...images,layer(txt(62,77,34,'Blew   /   MCP')+txt(1300,77,30,'0'+(frames.length+1))+body)]).png().toFile(out);frames.push(out);
}
const tile=async(input,left,top,w)=>({input:await sharp(input).resize(w).png().toBuffer(),left,top});
await slide('#103afa',txt(60,280,117,'One brief.')+txt(60,402,124,'Three directions.',true)+txt(60,715,43,'“Launch a sparkling yuzu drink')+txt(60,770,43,'for summer picnics.”'),[await tile(shots[0],930,204,500)]);
await slide('#181819',txt(60,194,78,'Start with a layout study.')+txt(60,817,37,'10 layouts evaluated   /   3 shortlisted   /   1 reference image'),await Promise.all(result.content.slice(1).map((r,i)=>tile(Buffer.from(r.data,'base64'),60+445*i,265,420))));
for(const [i,photo] of shots.entries()){
 await sharp(photo).resize(1080).webp({quality:90}).toFile(dir+i+'.webp');
 await slide(photo,'<rect width="1440" height="106" fill="black" opacity=".38"/><rect y="738" width="1440" height="162" fill="black" opacity=".58"/>'+txt(60,844,87,name[i],true)+txt(1010,832,31,'Venice  /  Saved shoot'));
}
const art=editorial({...example('drink'),composition:y.ideas[1]},'drink',y.photos[1]);
await slide('#1c222b',txt(60,193,75,'One direction across three formats.'),await Promise.all(art.map((f,i)=>tile(Buffer.from(f.svg),[60,666,1080][i],[388,330,255][i],[578,385,307][i]))));
await slide('#103afa',txt(53,390,160,'Blew')+txt(60,536,127,'for agents.',true)+txt(60,800,46,'Connect MCP    /    Edit the draft    /    Export the pack'));
const res=spawnSync('ffmpeg',['-v','error','-y','-framerate','1/5','-i','output/mcp-frame-%d.png','-vf',"zoompan=z='1+0.00028*mod(on,120)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=120:s=1440x900:fps=24,format=yuv420p",'-c:v','libx264','-preset','fast','-crf','17','-movflags','+faststart',dir+'demo.mp4']);
if(res.status)throw Error(String(res.stderr));
