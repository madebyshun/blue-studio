// Check a post on X and print a gallery entry to fill in:
// npx tsx scripts/add-reference.ts https://x.com/linear/status/123 launch
import {REFERENCES,TOPICS} from '../packages/agents/references';
import {FRAMES} from '../packages/agents/frames';
import {LIMITS,LOOK_FOR,NEVER} from '../packages/agents/wall-standard';
import removed from '../packages/agents/removed.json';
async function main(){
  const [url='',topic='launch']=process.argv.slice(2);
  const m=url.match(/^https:\/\/(?:x|twitter)\.com\/(\w{1,15})\/status\/(\d+)/);
  if(!m||!TOPICS.includes(topic as never))throw new Error(`Usage: add-reference <x.com post link> <${TOPICS.join('|')}>`);
  if(REFERENCES.some(r=>r.id===m[2]))throw new Error('That post is already in the gallery');
  if((removed as string[]).includes(m[2]))throw new Error('That post was taken down on request. It stays off the wall.');
  const r=await fetch('https://publish.x.com/oembed?'+new URLSearchParams({url:`https://x.com/${m[1]}/status/${m[2]}`,omit_script:'1',dnt:'true'}),{signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw new Error('X does not return this post. It may be deleted or private.');
  const {html,author_name,author_url}=await r.json() as {html:string;author_name:string;author_url:string};
  const day=new Date((html.match(/>([A-Z][a-z]+ \d{1,2}, \d{4})<\/a>/)?.[1]??'')+' UTC');
  console.log(JSON.stringify({id:m[2],handle:author_url.split('/').pop(),name:author_name,date:Number.isNaN(+day)?'YYYY-MM-DD':day.toISOString().slice(0,10),topic,media:html.includes('pic.twitter.com')?'video or image':'link or text',frame:FRAMES.join(' | '),look:['what it looks like'],notice:'What is on screen.',borrow:'What to take from it.',start:{kind:'launch',style:'night',layout:'giant',color:'#0d47ff'}}));
  const same=REFERENCES.filter(x=>x.name===author_name&&x.shot).length;
  if(same>=LIMITS.perBrand)console.log(`\n${author_name} already has ${same} posts. Take one off before adding another.`);
  console.log('\nLook at the post at 170 pixels wide. It goes on the wall only when every line is true:\n'+LOOK_FOR.map(([n,s])=>`- ${n}. ${s}`).join('\n')+'\nNever: '+NEVER.join('; ')+'.');
  console.log('\nThen pick one frame, fill in look, notice, borrow and start, add the line to packages/agents/references.json and run npm run wall:check.');
}
main().catch(e=>{console.error(e.message);process.exit(1);});
