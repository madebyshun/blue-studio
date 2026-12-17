import {PICTURED,type Reference} from './references';
import type {Topic} from './topics';

// What the posts of one topic have in common, counted by looking at every picture. One source for three places:
// the lesson on a topic's page, the picture a shared link shows, and the slides made for X and Instagram (scripts/content.tsx).
// Every pattern names the posts it was counted from, so a claim can be checked and a test fails when the wall moves on.
export const WIRES=['number','backers','object','letter','control','crop','inside','many','badge','drawing','place'] as const;
export type Wire=typeof WIRES[number];
export type Pattern={wire:Wire;name:string;say:string;ids:string[]};
/** hook: the line that opens it. whole: true when the patterns together cover every post of the topic. */
export type Lesson={cover:Wire;hook:string;fact:string;whole:boolean;patterns:Pattern[]};
/** {all}: posts the lesson counts. {wire}: posts in that pattern. {-wire}: every counted post outside it. */
const counted=(l:Lesson):Lesson=>{
  const of=(w:string)=>l.patterns.filter(p=>p.wire===w).reduce((n,p)=>n+p.ids.length,0),all=l.patterns.reduce((n,p)=>n+p.ids.length,0);
  const say=(t:string)=>t.replace(/\{(-?)(\w+)\}/g,(_,not,w)=>String(w==='all'?all:not?all-of(w):of(w)));
  return {...l,hook:say(l.hook),fact:say(l.fact)};
};
const WRITTEN:Partial<Record<Topic,Lesson>>={
  funding:{cover:'backers',hook:'How {all} rounds were announced.',fact:'{-letter} of {all} open with a number. They differ in what stands next to it.',whole:true,patterns:[
    {wire:'number',name:'The number, alone',say:'One figure and almost nothing else. If the number is the news, let it be the picture.',ids:['2044096990729122119','1597258458323378176','1892609235789422724','2077746648193941833','2062595323470717093','1882106655258894390','2077956112410632214']},
    {wire:'backers',name:'The number and the names',say:'The figure leads. Investors sit small, beside it or under it.',ids:['2112574570553393254','2123059725097177228','2131027278750437635','1963981711647379653','1998366234459742285','1988247741022318658','2105289745928528159','1983209114122760489','1892260204567265554','1770843544388771914','1919764286412362093','1888984591605596493','1864324443448717715','1978499565406843393','1828811322848629239','1927718863166394806','2121273623658819687','1978131248301453768','2057097346086047982','1989013643900362942']},
    {wire:'object',name:'The number and one thing',say:'A column, a stack, the product itself. One thing carries the mood so the words can stay plain.',ids:['2125615579964833827','2100230847907459094','2038617491480453621','1937552137749401620','2105316745783206208','1978810823087722810']},
    {wire:'letter',name:'No number at first',say:'Only the name and the round, with room around them. The caption gives the sum.',ids:['1856336614651507155','2097188835897586083','1907777136632717537','2019428751529111627','1968805891211178254']}
  ]},
  'ui-ux':{cover:'control',hook:'Stop posting the whole screenshot.',fact:'{control} interface posts here show one small piece and never the full screen.',whole:false,patterns:[
    {wire:'control',name:'One small piece, alone',say:'A button, a search bar, an empty state. Show the one part you want people to notice.',ids:['2110606384761069955','2066939366568804508','2001658927302267296','1991144898129469678','1927338377944109259','1909693769164669025','1902763536360649073','1790011306478563629','1773097913205555567','1702000633421746233','1945963253835936204','1542576171371507712','2082360592766046502','2092980293464404242','2042279561254314382']},
    {wire:'crop',name:'Cut it off at the edge',say:'Let the screen run out of the frame. What stays is big enough to read.',ids:['1945899836768731701','2085414324391326166','2033497332835107061','2104967910418763947','2118395393528467881','1815461631545274529']},
    {wire:'inside',name:'One good thing inside',say:'Keep the panels, fill the canvas with something finished. The work sells the tool.',ids:['2097052461374607835','2079748705868259728']},
    {wire:'many',name:'Many screens as one pattern',say:'Several screens share one frame, laid out like tiles. It reads as a system, not a page.',ids:['1540067077905682432','1846223342929383685','2024862232740540533','2079585427779162332']}
  ]},
  hiring:{cover:'badge',hook:'{all} hiring posts. No list of perks.',fact:'None of the {all} pictures lists perks or requirements. Each one makes a single point instead.',whole:true,patterns:[
    {wire:'badge',name:'A number people can read',say:'Open roles as a notification badge. Or five company numbers under one mission line.',ids:['1493977362781937664','2122691516778881077']},
    {wire:'place',name:'The place you would go',say:'NASA put its logo in a field of stars. One picture of the work says more than the role list.',ids:['2029239783025721563']}
  ]}
};
export const LESSONS=Object.fromEntries(Object.entries(WRITTEN).map(([t,l])=>[t,counted(l)])) as Partial<Record<Topic,Lesson>>;
const byId=new Map(PICTURED.map(r=>[r.id,r]));
export const postsOf=(p:Pattern)=>p.ids.map(id=>byId.get(id)).filter((r):r is Reference=>!!r);
/** The teams behind a pattern, each once, in the order given. */
export const teamsOf=(p:Pattern)=>[...new Set(postsOf(p).map(r=>r.name))];
