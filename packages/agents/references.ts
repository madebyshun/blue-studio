import data from './references.json';
import shots from './reference-media.json';
import {carry} from './layouts';
import {FRAMES as SHAPES,KINDS,LAYOUTS,SAMPLES,SIZES,STYLES,type Kind,type Layout,type Post,type Size,type Style} from './posts';

// Real posts, kept as links. Blew stores no copy of the text or media. The gallery shows posts with a
// picture in reference-media.json, loaded from X’s own address. X refuses to serve clips to other sites, so those play in X’s embed. Agents can search every post: link plus our notes.
export {TOPICS,TOPIC_NAMES,type Topic} from './topics';
import {TOPICS,TOPIC_NAMES,type Topic} from './topics';
import {FRAMES,FRAME_NAMES,type Frame} from './frames';
export const MEDIA=['video','image','link','text'] as const;
export type Media=typeof MEDIA[number];
export type Shot={src:string;w:number;h:number;avatar?:string};
/** What Make it yours opens on. ground is the background measured from the picture, join the sign between two names. */
export type Start={kind:Kind;style:Style;layout:Layout;color:string;ground?:string;align?:'left'|'center';join?:'×'|'+'|'|'};
export type Reference={id:string;handle:string;name:string;date:string;topic:Topic;media:Media;frame?:Frame;look:string[];notice:string;borrow:string;start:Start;shot?:Shot};

export const REFERENCES=(data as Reference[]).map(r=>{const shot=(shots as Record<string,Shot>)[r.id];return shot?{...r,shot}:r;}).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
export const PICTURED=REFERENCES.filter(r=>r.shot);
export type BrandEntry={name:string;avatar?:string;posts:Reference[];colors:string[]};
/** Every brand on the wall, most posts first. Two accounts of one brand count once. Colors are the ones its posts start from. */
export const BRANDS:BrandEntry[]=[...PICTURED.reduce((m,r)=>{
  const b=m.get(r.name)??{name:r.name,avatar:r.shot?.avatar,posts:[],colors:[]};
  b.posts.push(r);if(!b.colors.includes(r.start.color))b.colors.push(r.start.color);
  return m.set(r.name,b);
},new Map<string,BrandEntry>()).values()].sort((a,b)=>b.posts.length-a.posts.length||a.name.localeCompare(b.name));
/** A brand's page address: its name in lower-case letters and digits. The test checks no two brands share one. */
export const brandSlug=(name:string)=>name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const brandPath=(name:string)=>'/brand/'+brandSlug(name);
export const postUrl=(r:Pick<Reference,'handle'|'id'>)=>`https://x.com/${r.handle}/status/${r.id}`;
const fromX=(url?:string)=>url===undefined||url.startsWith('https://pbs.twimg.com/');
export const validShot=(s:Shot)=>s.w>0&&s.h>0&&fromX(s.src)&&fromX(s.avatar);
export function validReference(r:Reference){
  return /^\d{8,20}$/.test(r.id)&&/^\w{1,15}$/.test(r.handle)&&/^\d{4}-\d\d-\d\d$/.test(r.date)&&TOPICS.includes(r.topic)&&MEDIA.includes(r.media)
    &&r.look.length>0&&(r.frame?FRAMES.includes(r.frame):!r.shot)&&!!r.notice&&!!r.borrow&&KINDS.includes(r.start.kind)&&STYLES.includes(r.start.style)&&LAYOUTS.includes(r.start.layout)&&/^#[0-9a-f]{6}$/.test(r.start.color)&&(r.start.ground?/^#[0-9a-f]{6}$/.test(r.start.ground):!r.shot)&&(!r.start.align||['left','center'].includes(r.start.align))&&(!r.start.join||['×','+','|'].includes(r.start.join))&&(!r.shot||validShot(r.shot));
}

// Sample words for the layouts that draw more than a headline. All of them are in PLACEHOLDERS in tools.ts, so none can reach a finished post.
const SAY:Partial<Record<Layout,Partial<Post>>>={
  prompt:{headline:'Type what you need here',detail:'Say what people can ask for.',points:['First button','Second button']},
  window:{points:['First task','Second task','Third task']},
  code:{headline:'npx your-product init',detail:'Say what one command sets up.',points:['First result','Second result']},
  tiles:{headline:'Four things are new',detail:'Say what they add up to.',points:['First feature','Second feature','Third feature','Fourth feature']},
  flow:{headline:'From idea to live',detail:'Say what happens at the end.',points:['First step','Second step','Third step']},
  bars:{headline:'Compared on one task',detail:'Replace with numbers you measured.',label:'Benchmark',points:['Yours 40','Second 30','Third 20','Fourth 10']}
};
/** The size Blew makes that is closest to the shape of the post. */
export function sizeOf(shot?:Pick<Shot,'w'|'h'>):Size{
  if(!shot)return 'wide';
  const off=(s:Size)=>Math.abs(Math.log(shot.w/shot.h*SHAPES[s][1]/SHAPES[s][0]));
  return SIZES.reduce((a,b)=>off(b)<off(a)?b:a);
}
/** The background and the side the words stand on. With another brand color the background keeps its depth and takes the new hue. */
export const look=({ground,align,color:from}:Start,color=from):Pick<Post,'ground'|'align'>=>({...(ground?{ground:carry(ground,from,color)}:{}),...(align?{align}:{})});
/** A post with the structure of a reference and placeholder words for the user to replace. */
export function starter(r:Pick<Reference,'start'|'topic'>,name='Your brand',color=r.start.color):Post{
  const {kind,style,layout,align,join}=r.start,words:Partial<Post>=layout==='pair'||layout==='lockup'||layout==='halves'?{headline:`${name} ${join??(layout==='pair'?'×':'|')} Partner`,detail:'Say what the two of you made.'}:
    layout==='ledger'&&kind==='funding'?{points:['Lead investor','Second investor','Third investor'],detail:'Replace with your round.'}:
    layout==='ledger'?{points:['First point','Second point','Third point']}:
    r.topic==='ui-ux'?{headline:'One thing is easier now',detail:'Say what changed on the screen.',label:'Interface'}:
    r.topic==='event'?{headline:'Save the date',detail:'Day, place and city',label:'Event'}:
    r.topic==='brand'?{headline:'We have a new look',detail:'Say what changed and why.',label:'New identity'}:{};
  // A post built around a figure keeps its own line under the number.
  const {headline,...more}=SAY[layout]??{},own=kind==='funding'||kind==='metric'?more:{...more,...(headline?{headline}:{})};
  const made:Post={...SAMPLES[kind],...words,...own,layout,...look(r.start,color),brand:{name,color,style}};
  if(layout==='bars'&&kind==='update')delete made.figure;
  // A list only where the layout draws one, and nothing under a name that fills the picture: the posts on the wall have neither.
  if(kind==='update'&&!['prompt','window','code','tiles','flow','bars','ledger'].includes(layout))delete made.points;
  if(layout==='mark')delete made.detail;
  return made;
}

const SAME:[RegExp,string][]=[
  [/\b(tuyen dung|tuyen|job|jobs|recruit\w*|career\w*)\b/g,' hiring '],[/\b(goi von|raise\w*|series|round|investor\w*)\b/g,' funding '],
  [/\b(ra mat|introduc\w*|announc\w*|release)\b/g,' launch '],[/\b(cap nhat|changelog|feature\w*|tinh nang)\b/g,' update '],
  [/\b(giao dien|interface\w*|ux|ui|app design|web design|screen\w*)\b/g,' ui ux '],[/\b(cot moc|users|arr|anniversary|nguoi dung)\b/g,' milestone '],[/\b(thuong hieu|rebrand\w*|identity|logo)\b/g,' brand '],
  [/\b(su kien|conference|meetup|hackathon|poster)\b/g,' event '],[/\b(hop tac|integration\w*|collab\w*)\b/g,' partnership '],
  [/\b(toi|den|black)\b/g,' dark '],[/\b(trang|white|minimalist)\b/g,' light minimal '],[/\b(anh chup|photo\w*)\b/g,' photographic '],[/\b(bieu do|graph\w*)\b/g,' chart '],[/\b(so lieu|number\w*|metric\w*)\b/g,' number ']
];
const STOP=new Set(['the','and','for','with','post','posts','bai','dang','cho','mot','some','find','like','real','new','our','about']);
const fold=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/[^a-z0-9]+/g,' ').trim();

/**
 * The order of the open wall: newest first, but no look twice within three posts, no brand twice within eight and no two
 * dark posts in a row, as long as something else is left. Four dark product shots together read as one post.
 */
export function mixed(list:Reference[]):Reference[]{
  const left=[...list],out:Reference[]=[];
  while(left.length){
    const looks=out.slice(-2).map(r=>r.frame),names=out.slice(-8).map(r=>r.name);
    const dark=out.at(-1)?.start.style==='night',fresh=(r:Reference)=>!looks.includes(r.frame)&&!names.includes(r.name);
    let i=left.findIndex(r=>fresh(r)&&!(dark&&r.start.style==='night'));
    if(i<0)i=left.findIndex(fresh);
    if(i<0)i=left.findIndex(r=>r.frame!==looks.at(-1)&&r.name!==names.at(-1));
    out.push(left.splice(Math.max(0,i),1)[0]);
  }
  return out;
}
/** Posts from other brands that look most like this one: the same look first, then shared words and style. */
export function alike(r:Reference,count=6):Reference[]{
  const score=(x:Reference)=>x.look.filter(l=>r.look.includes(l)).length*2+(x.start.style===r.start.style?2:0)+(x.start.layout===r.start.layout?1:0)+(x.topic===r.topic?1:0);
  const names=new Set([r.name]);
  return PICTURED.filter(x=>x.frame===r.frame&&x.name!==r.name).map(x=>({x,n:score(x)})).sort((a,b)=>b.n-a.n)
    .filter(({x})=>!names.has(x.name)&&!!names.add(x.name)).slice(0,count).map(({x})=>x);
}
export function findReferences({query='',topic,media,frame}:{query?:string;topic?:Topic;media?:Media;frame?:Frame}={}){
  const plain=fold(query);
  const words=[...new Set(SAME.reduce((s,[from,to])=>s.replace(from,all=>all+to),plain).split(/\s+/).filter(w=>w.length>1&&!STOP.has(w)))];
  return REFERENCES.filter(r=>(!topic||r.topic===topic)&&(!media||r.media===media)&&(!frame||r.frame===frame)).map(r=>{
    const strong=` ${fold([r.topic,r.name,r.handle,r.frame?FRAME_NAMES[r.frame]:'',...r.look].join(' '))} `,weak=` ${fold(r.notice+' '+r.borrow)} `;
    return {r,score:words.reduce((n,w)=>n+(strong.includes(' '+w+' ')?3:strong.includes(' '+w)&&w.length>3?2:weak.includes(' '+w)&&w.length>3?1:0),0)};
  }).filter(x=>!words.length||x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.r);
}
