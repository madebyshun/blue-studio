// What fills the picture of a post. Every pictured post has exactly one, given by looking at it, so the wall can be
// browsed by how a post looks and not only by what it announces. The free words in a post's `look` stay for search.
export const FRAMES=['type','logo','chart','interface','drawing','glow','pattern','pair'] as const;
export type Frame=typeof FRAMES[number];
export const FRAME_NAMES:Record<Frame,string>={type:'Type first',logo:'One mark',chart:'Infographic',interface:'Interface',drawing:'Drawing',glow:'Light and color',pattern:'Lines and patterns',pair:'Logos together'};
/** One line on when to reach for it. */
export const FRAME_SAY:Record<Frame,string>={
  type:'Words or one number carry the whole picture.',
  logo:'A logo, icon or wordmark with room around it.',
  chart:'Numbers, tables or steps, drawn out.',
  interface:'The product itself, or one piece of it.',
  drawing:'Drawn or painted, often with a character.',
  glow:'Beams, blur and gradients with little on top.',
  pattern:'Thin lines, dots and repeated shapes.',
  pair:'Two or more marks side by side.'
};
/** The post that stands for each look in the filter row. */
export const FRAME_FACE:Record<Frame,string>={type:'1785739361679782373',logo:'2069835537968746748',chart:'1923045713006518563',interface:'2110606384761069955',drawing:'2038617491480453621',glow:'1932800009860272494',pattern:'2023826549045133665',pair:'1963634059986227326'};
