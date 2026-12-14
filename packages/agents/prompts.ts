// Ready-made starts an app can show in its menu (MCP prompts). Each one is a short brief for the assistant:
// which tools to call and in what order. Nothing here runs a model or spends credits by itself.
type Arg={name:string;description:string;required?:boolean};
type Start={name:string;title:string;description:string;arguments:Arg[];text:(a:Record<string,string>)=>string};
const PRICE='Every paid tool returns a price first. Tell me the price in credits and wait for my yes before approve_quote.';
export const PROMPTS:Start[]=[
  {name:'picture',title:'Make a picture',description:'One picture from an idea, with the price shown first.',
    arguments:[{name:'idea',description:'What the picture shows',required:true},{name:'shape',description:'wide, square or story'}],
    text:a=>`Make a picture with Blew: ${a.idea}\n\n1. Call get_guide with topic image and write the prompt the way it says.\n2. Call create_image${a.shape?` with format ${a.shape}`:''}. ${PRICE}\n3. After my yes, call approve_quote with wait_seconds 20 and show me the picture.\n4. Ask if I want one thing changed. If so, use edit_image on that picture rather than starting over.`},
  {name:'change_a_photo',title:'Change one thing in a photo',description:'Bring in a photo and change one thing, keeping the rest.',
    arguments:[{name:'change',description:'The one thing to change',required:true},{name:'photo',description:'A public https link to the photo, if there is one'}],
    text:a=>`Change one thing in my photo with Blew: ${a.change}\n\n1. ${a.photo?`Call add_photo with url ${a.photo}.`:'Call list_creations and ask which picture I mean. If it is not there, call add_photo and give me the upload link.'}\n2. Call edit_image with the image_id and only that change. ${PRICE}\n3. After my yes, call approve_quote with wait_seconds 20 and show me the result next to what changed.`},
  {name:'launch_post',title:'Draw a launch post',description:'A post in three sizes from one piece of news, using only facts given.',
    arguments:[{name:'news',description:'The news, in your own words',required:true},{name:'brand',description:'Brand name and color, such as Acme #2255ff'}],
    text:a=>`Draw a launch post with Blew for this news: ${a.news}${a.brand?`\nBrand: ${a.brand}`:''}\n\n1. Call find_references with a brief of the news and show me two or three real posts worth learning from, with links.\n2. Call draft_post with the news${a.brand?' and the brand':'; ask me for the brand name and color first'}. Use only facts and numbers that are in the news.\n3. Show me the three sizes and read every word back to me. Change words with revise_post.\nThis is free. Never invent figures, customers or investors.`},
  {name:'brand_kit',title:'Make a logo and brand kit',description:'A logo, brand board, profile picture and X cover from a name and one line.',
    arguments:[{name:'name',description:'The brand name',required:true},{name:'what',description:'What the business does, in a sentence',required:true}],
    text:a=>`Make a brand kit with Blew for ${a.name}. What it does: ${a.what}\n\n1. Call draft_brand with the name and that sentence.\n2. Read the line it wrote back to me and ask if it is true. Act on the checks in the result before showing the board.\n3. Show me the board, then offer one change at a time with create_brand_kit.\nThis is free. Remind me to check the logo against existing trademarks.`},
  {name:'clip',title:'Turn a picture into a clip',description:'A five second clip from a still, with a real camera move.',
    arguments:[{name:'idea',description:'What should happen in the shot',required:true}],
    text:a=>`Turn one of my pictures into a five second clip with Blew: ${a.idea}\n\n1. Call list_creations and ask which picture to animate.\n2. Call get_guide with topic video, then write the motion as one camera move, what moves in the scene, and the light.\n3. Call create_video. A clip costs far more than a picture. ${PRICE}\n4. After my yes, call approve_quote, then check_creation every 20 seconds until it is ready. Do not approve twice because it is slow.`}
];
export const promptList=()=>PROMPTS.map(({text,...p})=>p);
/** Returns the filled-in start, or a message naming what is missing. */
export function promptFor(name:unknown,given:unknown):{description:string;messages:{role:'user';content:{type:'text';text:string}}[]}|string{
  const p=PROMPTS.find(x=>x.name===name);
  if(!p)return `Unknown prompt: ${String(name)}`;
  const raw=(given&&typeof given==='object'&&!Array.isArray(given)?given:{}) as Record<string,unknown>,a:Record<string,string>={};
  for(const arg of p.arguments){
    const v=typeof raw[arg.name]==='string'?(raw[arg.name] as string).replace(/\p{C}/gu,' ').trim().slice(0,600):'';
    if(!v&&arg.required)return `Missing argument: ${arg.name}`;
    if(v)a[arg.name]=v;
  }
  return {description:p.description,messages:[{role:'user',content:{type:'text',text:p.text(a)}}]};
}
