import type {CSSProperties,ReactNode} from 'react';
import {inkOn} from '../../../../packages/agents/posts';
import type {Wire as Kind} from '../../../../packages/agents/patterns';

export type Tone={bg:string;ink:string;soft:string;hi:string};
export const PAPER:Tone={bg:'#f1eee9',ink:'#14120f',soft:'#d6d0c8',hi:'#0d47ff'};
// A drawing of how a post is built, made of plain boxes on an 800 by 500 sheet. Ours from start to finish: no brand's picture is in it.
// unit: 'px' for a picture of a fixed size; 'cqw' with width 100 to fill a box on a page (the box needs container-type: inline-size).
// Inline styles and simple shapes only, because the same drawing is shown on a page and printed into pictures by next/og.
export default function Wire({kind,width,tone=PAPER,radius=20,unit='px'}:{kind:Kind;width:number;tone?:Tone;radius?:number;unit?:'px'|'cqw'}){
  const k=width/800,px=(n:number)=>Math.round(n*k*1000)/1000+unit,{bg,ink,soft,hi}=tone;
  let n=0;
  const box=(x:number,y:number,w:number,h:number,fill:string,more:CSSProperties={},inside?:ReactNode)=><div key={n++} style={{position:'absolute',display:'flex',left:px(x),top:px(y),width:px(w),height:px(h),background:fill,borderRadius:px(8),...more}}>{inside}</div>;
  const text=(x:number,y:number,w:number,size:number,words:string,more:CSSProperties={})=><div key={n++} style={{position:'absolute',display:'flex',justifyContent:'center',left:px(x),top:px(y),width:px(w),fontFamily:'DM Sans',fontWeight:700,fontSize:px(size),lineHeight:1,letterSpacing:'-0.05em',color:ink,...more}}>{words}</div>;
  const art=(x:number,y:number,w:number,h:number,box_:string,inside:ReactNode)=><svg key={n++} viewBox={box_} fill="none" style={{position:'absolute',left:px(x),top:px(y),width:px(w),height:px(h)}}>{inside}</svg>;
  const cursor=(x:number,y:number,s:number)=>art(x,y,s,s,'0 0 24 24',<path d="M4 2l16 9.5-7 1.9-3.6 6.6z" fill={ink} stroke={bg} strokeWidth={1.6} strokeLinejoin="round"/>);
  const DRAW:Record<Kind,()=>ReactNode[]>={
    number:()=>[text(0,145,800,210,'$00M')],
    backers:()=>[text(40,165,430,150,'$00M'),box(48,330,190,16,soft),box(500,0,2,500,soft,{borderRadius:0}),box(502,170,298,2,soft,{borderRadius:0}),box(502,335,298,2,soft,{borderRadius:0}),
      box(560,70,180,32,hi),box(548,240,90,22,ink),box(660,240,90,22,ink),box(540,405,62,18,soft),box(620,405,62,18,soft),box(700,405,62,18,soft)],
    object:()=>[text(30,130,420,140,'$00M'),box(62,290,220,18,soft),art(470,70,280,360,'0 0 280 360',<><path d="M140 200l120 50-120 50-120-50z" fill={ink}/><path d="M140 145l105 44-105 44-105-44z" fill={soft}/><path d="M140 92l90 38-90 38-90-38z" fill={ink}/><circle cx={140} cy={58} r={44} fill={hi}/></>)],
    letter:()=>[text(0,160,800,150,'Series A'),box(320,346,160,16,soft)],
    control:()=>[box(130,150,540,180,'#ffffff',{borderRadius:px(90),border:`${px(5)} solid ${ink}`}),box(176,196,88,88,hi,{borderRadius:px(20)}),art(176,196,88,88,'0 0 24 24',<path d="M12 6v12M6 12h12" stroke="#ffffff" strokeWidth={2.6} strokeLinecap="round"/>),box(296,220,250,40,ink,{borderRadius:px(20)}),cursor(540,270,150)],
    crop:()=>[box(190,56,420,40,ink,{borderRadius:px(20)}),box(130,150,540,420,'#ffffff',{borderRadius:px(34),border:`${px(5)} solid ${ink}`}),box(176,200,170,28,ink),box(576,192,44,44,hi,{borderRadius:px(30)}),
      ...[0,1,2].flatMap(i=>[box(176,268+i*84,50,50,soft,{borderRadius:px(14)}),box(246,282+i*84,[260,190,230][i],22,soft)])],
    inside:()=>[box(70,50,660,400,'#ffffff',{borderRadius:px(22),border:`${px(4)} solid ${ink}`}),box(74,96,652,3,soft,{borderRadius:0}),box(200,99,3,347,soft,{borderRadius:0}),box(600,99,3,347,soft,{borderRadius:0}),
      ...[0,1,2].map(i=>box(94+i*22,66,12,12,soft,{borderRadius:px(9)})),...[0,1,2,3].map(i=>box(94,126+i*38,[84,66,78,56][i],14,soft)),...[0,1,2].map(i=>box(622,126+i*38,[82,60,74][i],14,soft)),
      box(300,130,200,284,hi,{borderRadius:px(14)}),box(350,180,100,100,'#ffffff',{borderRadius:px(60)}),box(330,330,140,22,'#ffffff'),box(330,364,90,14,'#ffffff')],
    many:()=>[0,1,2,3,4].flatMap(c=>[0,1,2].map(r=>{const x=-70+c*190,y=-120+r*260+(c%2?-90:0),on=(c+r)%3===1;return box(x,y,170,240,on?hi:'#ffffff',{borderRadius:px(22)},
      <div style={{display:'flex',flexDirection:'column',padding:px(18)}}><div style={{display:'flex',width:px(134),height:px(96),borderRadius:px(12),background:on?'#ffffff':soft}}/><div style={{display:'flex',width:px(104),height:px(14),marginTop:px(20),borderRadius:px(8),background:on?'#ffffff':ink}}/><div style={{display:'flex',width:px(70),height:px(12),marginTop:px(12),borderRadius:px(8),background:on?'#ffffff':soft}}/></div>);})),
    badge:()=>[box(290,140,220,220,ink,{borderRadius:px(56)}),art(340,190,120,120,'0 0 24 24',<path d="M4 8h16v11H4zM9 8V5.6h6V8M4 12.6h16" stroke={bg} strokeWidth={1.7} strokeLinejoin="round"/>),box(448,96,116,82,hi,{borderRadius:px(44),alignItems:'center',justifyContent:'center',color:inkOn(hi),fontFamily:'DM Sans',fontWeight:700,fontSize:px(52)},'3')],
    drawing:()=>[art(90,60,620,380,'0 0 620 380',<g stroke={ink} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round"><circle cx={110} cy={110} r={40}/><path d="M110 150c-6 50 0 80 4 110m0 0c-20 40-40 56-62 74m62-74c22 30 30 50 34 80M112 180c-34 10-54 30-66 56m66-56c34 0 56-14 76-40"/><circle cx={310} cy={90} r={40} fill={hi} stroke={ink}/><path d="M310 130c6 50 2 84-4 120m0 0c-26 34-30 60-34 90m34-90c30 24 46 44 60 84M308 164c-36-6-54-26-64-54m64 54c36-4 58-24 70-50"/><circle cx={510} cy={110} r={40}/><path d="M510 150c-4 50 2 80 0 110m0 0c-24 30-30 54-30 80m30-80c26 26 44 44 70 60M510 184c-30 14-50 14-76 2m76-2c36 8 54 30 64 58"/><path d="M196 34l10-24M222 44l22-14M410 30l18-18M602 60l16-14" stroke={hi}/></g>)],
    place:()=>[art(0,0,800,500,'0 0 800 500',<g fill={soft}>{Array.from({length:70},(_,i)=><circle key={i} cx={(i*137.5)%800} cy={(i*89.3)%500} r={2+(i*7)%5}/>)}</g>),box(250,140,300,220,'#ffffff',{borderRadius:px(34),boxShadow:`0 ${px(10)} ${px(30)} rgba(20,18,15,.12)`}),box(300,186,200,30,ink),box(300,230,150,30,ink),box(300,294,84,30,hi,{borderRadius:px(20)})]
  };
  return <div aria-hidden="true" style={{position:'relative',display:'flex',flexShrink:0,width:px(800),height:px(500),borderRadius:radius,overflow:'hidden',background:bg}}>{DRAW[kind]()}</div>;
}
