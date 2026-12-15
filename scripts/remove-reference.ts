// Take a post off the wall, for example when its author asks:
// npm run reference:remove -- https://x.com/linear/status/123     (or just the number)
// It removes the post's line from the three data files and notes the id, so it is not added again by mistake.
// The site shows the change after the next build.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const at=(name:string)=>fileURLToPath(new URL('../packages/agents/'+name,import.meta.url));

/** Drops the lines that match from a file that keeps one entry per line, and keeps the commas right. */
export function dropLines(text:string,match:(line:string)=>boolean){
  const lines=text.split('\n'),kept=lines.filter(l=>!match(l)),removed=lines.length-kept.length;
  const entries=kept.map((l,i)=>({l,i})).filter(x=>/^\s+["{]/.test(x.l));
  entries.forEach((x,n)=>{const bare=x.l.replace(/,\s*$/,'');kept[x.i]=n===entries.length-1?bare:bare+',';});
  return {text:kept.join('\n'),removed};
}
function main(){
  const arg=process.argv[2]??'',id=arg.match(/status\/(\d{5,25})/)?.[1]??(/^\d{5,25}$/.test(arg)?arg:'');
  if(!id)throw new Error('Usage: npm run reference:remove -- <x.com post link or its number>');
  const posts=dropLines(fs.readFileSync(at('references.json'),'utf8'),l=>l.includes(`"id": "${id}"`));
  const media=dropLines(fs.readFileSync(at('reference-media.json'),'utf8'),l=>l.trimStart().startsWith(`"${id}":`));
  const size=dropLines(fs.readFileSync(at('reference-measures.json'),'utf8'),l=>l.trimStart().startsWith(`"${id}":`));
  if(!posts.removed&&!media.removed)throw new Error('No post with that number is on the wall.');
  JSON.parse(posts.text);JSON.parse(media.text);JSON.parse(size.text);
  const gone:string[]=JSON.parse(fs.readFileSync(at('removed.json'),'utf8'));
  if(!gone.includes(id))gone.push(id);
  fs.writeFileSync(at('references.json'),posts.text);
  fs.writeFileSync(at('reference-media.json'),media.text);
  fs.writeFileSync(at('reference-measures.json'),size.text);
  fs.writeFileSync(at('removed.json'),JSON.stringify(gone,null,1)+'\n');
  console.log(`Removed post ${id}. Build and restart the site for the wall to show it.`);
}
if(process.argv[1]===fileURLToPath(import.meta.url)){try{main();}catch(e){console.error((e as Error).message);process.exit(1);}}
