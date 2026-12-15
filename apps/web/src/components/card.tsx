import {readFile} from 'node:fs/promises';
import path from 'node:path';
import type {ReactElement,ReactNode} from 'react';
import {ImageResponse} from 'next/og';
import {inkOn} from '../../../../packages/agents/posts';
import {LESSONS,teamsOf,type Pattern} from '../../../../packages/agents/patterns';
import {TOPIC_KIND,topicPath,type Topic} from '../../../../packages/agents/topics';
import {rootDir} from '../../../../packages/storage/config';
import {MARK,MARK_BOX,WORD,WORD_SIZE,type Shape} from './blew-logo';
import Wire,{PAPER} from './Wire';

// Pictures made of words and drawings: what a shared link shows (1200 by 630), and slides for X and Instagram (1080 by 1350).
// They carry our notes and our drawings only, never a brand's picture.
export const WIDE={width:1200,height:630},TALL={width:1080,height:1350};
export const COLOR:Partial<Record<Topic,string>>={funding:'#0d47ff','ui-ux':'#ff6a3d',hiring:'#f4cf4b'};
const PAGE='#fbfaf9',INK='#14120f';

let loaded:Promise<{name:string;data:Buffer;weight:400|500|700;style:'normal'}[]>|undefined;
const font=(dir:string,file:string)=>readFile(path.join(rootDir(),'node_modules/@fontsource',dir,'files',file));
export const fonts=()=>loaded??=(async()=>[
  {name:'Instrument Serif',data:await font('instrument-serif','instrument-serif-latin-400-normal.woff'),weight:400,style:'normal'},
  {name:'DM Sans',data:await font('dm-sans','dm-sans-latin-500-normal.woff'),weight:500,style:'normal'},
  {name:'DM Sans',data:await font('dm-sans','dm-sans-latin-700-normal.woff'),weight:700,style:'normal'}
])();
export const print=async(el:ReactElement,size:{width:number;height:number})=>new ImageResponse(el,{...size,fonts:await fonts()});

const strokes=(list:Shape[],ink:string,fill:string,bold=1)=>list.map((s,i)=>s[0]==='f'?<path key={i} d={s[1]} fill={fill} stroke={ink} strokeWidth={9} strokeLinejoin="round"/>
  :s[0]==='s'||s[0]==='a'?<path key={i} d={s[1]} stroke={ink} strokeWidth={s[0]==='a'?s[2]*bold:s[2]} strokeLinecap="round" strokeLinejoin="round"/>:null);
function Logo({h,color,bg}:{h:number;color:string;bg:string}){
  const [x,y,w,t]=MARK_BOX;
  return <div style={{display:'flex',alignItems:'center'}}>
    <svg width={h*w/t} height={h} viewBox={`${x} ${y} ${w} ${t}`} fill="none">{strokes(MARK,color,bg)}</svg>
    <svg width={h*.62*WORD_SIZE[0]/WORD_SIZE[1]} height={h*.62} viewBox={`0 0 ${WORD_SIZE[0]} ${WORD_SIZE[1]}`} fill="none" style={{marginLeft:h*.24}}>{strokes(WORD,color,bg)}</svg>
  </div>;
}
/** Type size that keeps a line of this length inside the space: long notes get smaller letters, never cut words. */
const sized=(s:string,big:number,small:number,from:number,to:number)=>Math.round(big-(big-small)*Math.min(1,Math.max(0,(s.length-from)/(to-from))));
const serif={fontFamily:'Instrument Serif',fontWeight:400,letterSpacing:'-0.02em'} as const;
const sans={fontFamily:'DM Sans',fontWeight:500} as const;

/** A shared link that is one sentence: the note on a post, a brand, the front page. */
export function WordsCard({kicker,line,foot,color}:{kicker:string;line:string;foot:string;color:string}){
  const ink=inkOn(color);
  return <div style={{display:'flex',flexDirection:'column',justifyContent:'space-between',width:'100%',height:'100%',padding:'56px 64px 52px',background:color,color:ink}}>
    <div style={{display:'flex',...sans,fontSize:30}}>{kicker}</div>
    <div style={{display:'flex',...serif,fontSize:sized(line,112,64,40,190),lineHeight:1.02,maxWidth:1060}}>{line}</div>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><Logo h={54} color={ink} bg={color}/><div style={{display:'flex',...sans,fontSize:28}}>{foot}</div></div>
  </div>;
}
/** A shared link to a topic that has a lesson: the hook, and how each kind is built. */
export function LessonCard({topic}:{topic:Topic}){
  const l=LESSONS[topic]!,color=COLOR[topic]!,ink=inkOn(color),three=l.patterns.length===3;
  return <div style={{display:'flex',width:'100%',height:'100%',background:color,color:ink}}>
    <div style={{display:'flex',flexDirection:'column',justifyContent:'space-between',width:540,padding:'56px 0 52px 60px'}}>
      <div style={{display:'flex',...serif,fontSize:92,lineHeight:.98}}>{l.hook}</div>
      <Logo h={54} color={ink} bg={color}/>
    </div>
    <div style={{display:'flex',flexDirection:three?'column':'row',flexWrap:three?'nowrap':'wrap',alignContent:'center',alignItems:three?'flex-end':'center',justifyContent:three?'center':'flex-end',width:660,paddingRight:52,gap:16}}>{l.patterns.map(p=><Wire key={p.name} kind={p.wire} width={three?270:284} tone={{...PAPER,hi:color}}/>)}</div>
  </div>;
}

// Slides. Four by five, the tallest shape both Instagram and X show in full.
const Page=({bg,ink,children,at,foot}:{bg:string;ink:string;children:ReactNode;at?:string;foot:string})=><div style={{display:'flex',flexDirection:'column',width:'100%',height:'100%',padding:'72px 72px 64px',background:bg,color:ink}}>
  {children}
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginTop:'auto'}}><Logo h={58} color={ink} bg={bg}/><div style={{display:'flex',...sans,fontSize:30}}>{at??foot}</div></div>
</div>;
export function CoverSlide({topic}:{topic:Topic}){
  const l=LESSONS[topic]!,bg=COLOR[topic]!,ink=inkOn(bg);
  return <Page bg={bg} ink={ink} foot="Swipe">
    <div style={{display:'flex',...serif,fontSize:148,lineHeight:.95}}>{l.hook}</div>
    <div style={{display:'flex',...sans,fontSize:40,lineHeight:1.35,marginTop:32,maxWidth:860}}>{l.fact}</div>
    <div style={{display:'flex',flex:1,alignItems:'center',justifyContent:'center'}}><Wire kind={l.cover} width={800} radius={28} tone={{...PAPER,bg:PAGE,hi:bg}}/></div>
  </Page>;
}
export function PatternSlide({p,at,topic}:{p:Pattern;at:string;topic:Topic}){
  const teams=teamsOf(p);
  return <Page bg={PAGE} ink={INK} at={at} foot="">
    <Wire kind={p.wire} width={936} radius={28} tone={{...PAPER,hi:COLOR[topic]!}}/>
    <div style={{display:'flex',...serif,fontSize:100,lineHeight:1,marginTop:48}}>{p.name}</div>
    <div style={{display:'flex',...sans,fontSize:42,lineHeight:1.34,marginTop:24,color:'#4a4540'}}>{p.say}</div>
    <div style={{display:'flex',...sans,fontSize:32,lineHeight:1.35,marginTop:26,color:'#7a736b'}}>{'From posts by '+teams.join(', ')}</div>
  </Page>;
}
export function EndSlide({topic,count}:{topic:Topic;count:number}){
  const bg=COLOR[topic]!,ink=inkOn(bg);
  return <Page bg={bg} ink={ink} foot="Free, no account">
    <div style={{display:'flex',...serif,fontSize:140,lineHeight:.97}}>See them all. Then make yours.</div>
    <div style={{display:'flex',...sans,fontSize:42,lineHeight:1.35,marginTop:44,maxWidth:860}}>{`${count} real ${TOPIC_KIND[topic]} posts, each with a note on why it works. Open one, type your name, save the picture.`}</div>
    <div style={{display:'flex',...sans,fontWeight:700,fontSize:40,marginTop:32}}>{'useblew.xyz'+topicPath(topic)}</div>
    <div style={{display:'flex',flex:1,alignItems:'center',justifyContent:'space-between'}}>{LESSONS[topic]!.patterns.slice(0,2).map(p=><Wire key={p.name} kind={p.wire} width={456} radius={24} tone={{...PAPER,bg:PAGE,hi:bg}}/>)}</div>
  </Page>;
}
/** The whole lesson on one picture, for X, where people save one image instead of swiping. */
export function SheetSlide({topic}:{topic:Topic}){
  const l=LESSONS[topic]!,three=l.patterns.length===3,w=three?400:456;
  return <Page bg={PAGE} ink={INK} foot={'useblew.xyz'+topicPath(topic)}>
    <div style={{display:'flex',...serif,fontSize:108,lineHeight:.96}}>{l.hook}</div>
    <div style={{display:'flex',flexDirection:three?'column':'row',flexWrap:three?'nowrap':'wrap',gap:24,marginTop:44}}>{l.patterns.map(p=><div key={p.name} style={{display:'flex',flexDirection:three?'row':'column',alignItems:three?'center':'flex-start',width:three?936:w}}>
      <Wire kind={p.wire} width={w} tone={{...PAPER,hi:COLOR[topic]!}}/>
      <div style={{display:'flex',flexDirection:'column',marginLeft:three?32:0,marginTop:three?0:14,width:three?500:w}}><div style={{display:'flex',...sans,fontWeight:700,fontSize:three?37:32}}>{p.name}</div><div style={{display:'flex',...sans,fontSize:three?30:23,marginTop:6,color:'#6b645c'}}>{teamsOf(p).slice(0,4).join(', ')}</div></div>
    </div>)}</div>
  </Page>;
}
