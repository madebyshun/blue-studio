// Slides for X and Instagram from the lessons in packages/agents/patterns.ts:
//   npx tsx scripts/content.tsx <folder> [topic]
// Each topic gives one tall sheet for X, and a cover, one slide per pattern and an end slide for Instagram.
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import {CoverSlide,EndSlide,PatternSlide,SheetSlide,LessonCard,TALL,WIDE,print} from '../apps/web/src/components/card';
import {LESSONS} from '../packages/agents/patterns';
import {PICTURED} from '../packages/agents/references';
import type {Topic} from '../packages/agents/topics';

async function main(){
  const [out,only]=process.argv.slice(2);
  if(!out)throw new Error('Say which folder to write to: npx tsx scripts/content.tsx drafts/content');
  for(const [key,l] of Object.entries(LESSONS)){
    const topic=key as Topic,dir=path.join(out,topic),count=PICTURED.filter(r=>r.topic===topic).length;
    if(only&&only!==topic)continue;
    fs.mkdirSync(dir,{recursive:true});
    const save=async(name:string,el:React.ReactElement,size=TALL)=>fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(await (await print(el,size)).arrayBuffer()));
    const total=l.patterns.length;
    await save('x-sheet',<SheetSlide topic={topic}/>);
    await save('ig-1',<CoverSlide topic={topic}/>);
    for(const [i,p] of l.patterns.entries())await save('ig-'+(i+2),<PatternSlide p={p} topic={topic} at={`${i+1} of ${total}`}/>);
    await save('ig-'+(total+2),<EndSlide topic={topic} count={count}/>);
    await save('link',<LessonCard topic={topic}/>,WIDE);
    console.log(topic,total+4,'pictures in',dir);
  }
}
main().catch(e=>{console.error(e);process.exit(1);});
