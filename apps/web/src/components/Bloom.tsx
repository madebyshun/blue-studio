import {MARK,MARK_BOX,WORD,WORD_SIZE,type Shape} from './blew-logo';

/** Draws a list of hand-drawn shapes. `ink` is the line, `fill` the inside of outlines, `star` the asterisk (the line color unless given). */
function Shapes({list,ink,fill,star=ink,bold=1}:{list:Shape[];ink:string;fill:string;star?:string;bold?:number}){
  return <>{list.map((s,i)=>
    s[0]==='s'?<path key={i} d={s[1]} fill="none" style={{stroke:ink}} strokeWidth={s[2]} strokeLinecap="round" strokeLinejoin="round"/>
    :s[0]==='a'?<path key={i} d={s[1]} fill="none" style={{stroke:star}} strokeWidth={s[2]*bold} strokeLinecap="round" strokeLinejoin="round"/>
    :s[0]==='f'?<path key={i} d={s[1]} style={{fill,stroke:ink}} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round"/>
    :s[0]==='c'?<circle key={i} cx={s[1]} cy={s[2]} r={s[3]} style={{fill:ink}}/>
    :<ellipse key={i} cx={s[1]} cy={s[2]} rx={s[3]} ry={s[4]} fill="none" style={{stroke:ink}} strokeWidth={s[5]}/>)}</>;
}

/**
 * Blew mark: a tile drawn by hand with a marker, and the asterisk inside it.
 * `size` is its height; it is slightly wider than tall. The line and fill colors are CSS variables
 * (--mark-ink, --mark-fill), so a dark or cobalt background can recolor it with one rule.
 */
export function BlueMark({size=30,ink='var(--mark-ink,#10162b)',fill='var(--mark-fill,#4f8dff)'}:{size?:number;ink?:string;fill?:string}){
  const [x,y,w,h]=MARK_BOX;
  return <svg width={Math.round(size*w/h)} height={size} viewBox={`${x} ${y} ${w} ${h}`} fill="none" aria-hidden="true" className="blue-mark"><Shapes list={MARK} ink={ink} fill={fill}/></svg>;
}

/** The same tile in solid cobalt with a white asterisk, square, for a tab icon where an outline would be too thin. */
export function BlueIcon({size=30}:{size?:number}){
  const [x,y,w,h]=MARK_BOX;
  return <svg width={size} height={size} viewBox={`${x} ${y-(w-h)/2} ${w} ${w}`} fill="none" aria-hidden="true" className="blue-mark"><Shapes list={MARK} ink="#0d47ff" fill="#0d47ff" star="#fff" bold={1.6}/></svg>;
}

/** Wordmark, hand-lettered. It takes the text color and scales with the font size around it. */
export function Wordmark({className='',color='currentColor'}:{className?:string;color?:string}){
  return <span className={'blue-wordmark '+className}><svg viewBox={`0 0 ${WORD_SIZE[0]} ${WORD_SIZE[1]}`} role="img" aria-label="Blew" fill="none"><Shapes list={WORD} ink={color} fill="none"/></svg></span>;
}

export default BlueMark;
