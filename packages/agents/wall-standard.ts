import type {Frame} from './frames';

// What a post has to pass before it goes on the wall. LIMITS are measured by scripts/check-wall.ts and held by a test.
// LOOK_FOR is judged by looking at the picture at the size of a phone. A post that misses one point stays off.
export const LIMITS={
  /** Short side of the picture X serves, in pixels. Smaller ones blur on a post page. */
  short:600,
  /** Width over height, from a 9:16 story to a 21:9 banner: the shapes Blew can make. */
  shape:[.55,2.35] as readonly [number,number],
  /** Families of color beside black, white and grey. */
  hues:2,
  /** Share of the picture, in percent, that is edges once fine grain is smoothed away. Patterns are allowed more. */
  clutter:16.5,
  /** Posts from one brand, so no name takes over. */
  perBrand:5,
  /** Share of the wall one look may take. */
  perLook:.34
} as const;
export const LOOK_FOR:readonly [name:string,say:string][]=[
  ['One idea','You get it in two seconds with the caption hidden.'],
  ['Reads small','The main words can be read when the picture is 170 pixels wide, its size on a phone.'],
  ['Whole at rest','A film opens on a finished frame. No half-written sentence, no empty screen.'],
  ['Calm','Clear margins, things lined up, and about a third of the picture left alone.'],
  ['Plain type','Two typefaces at most. No outline, bevel and glow stacked on the same letters.'],
  ['More than a logo','A logo alone needs color, light, shape or movement around it.'],
  ['Blew could build it','Words, numbers, shapes, charts, logos or one piece of an interface.'],
  ['Something new','Not the same idea as another post from that brand.']
];
export const NEVER:readonly string[]=['faces, people cut out, people talking to a camera','speaker, webinar, award, giveaway and “claim now” cards','3D coins, stock globes and other clip art','phones standing on a background','the whole app in one screenshot, or a page of terminal text','rankings and tables whose labels cannot be read small'];
export type Measure={w:number;h:number;hues:number;clutter:number};
/** Why a picture misses the measured half of the standard. Empty when it passes. */
export function misses(m:Measure,frame?:Frame){
  const out:string[]=[],shape=m.w/m.h;
  if(Math.min(m.w,m.h)<LIMITS.short)out.push(`too small: ${m.w} by ${m.h}`);
  if(shape<LIMITS.shape[0]||shape>LIMITS.shape[1])out.push(`odd shape: ${shape.toFixed(2)}`);
  if(m.hues>LIMITS.hues)out.push(`${m.hues} families of color`);
  if(frame!=='pattern'&&m.clutter>LIMITS.clutter)out.push(`cluttered: ${m.clutter}`);
  return out;
}
