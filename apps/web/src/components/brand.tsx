'use client';
import {useEffect,useState,useSyncExternalStore} from 'react';
import {FACES,MARKS,loadFace,missing,type Face,type FaceName,type Mark} from '../../../../packages/agents/marks';
import type {Post} from '../../../../packages/agents/posts';

// The name, color and logo a visitor picks, kept in their browser so every page can draw with it. Never sent anywhere.
export type Brand={name:string;color?:string;mark?:Mark;face?:FaceName};
export const NAME_MAX=24;
const KEY='bs-brand',NONE:Brand={name:''},listeners=new Set<()=>void>();
let raw:string|null=null,now=NONE;
/** The brand saved in this browser, read now. On a page's first render useBrand still answers with an empty one. */
export const savedBrand=():Brand=>read();
/** A name and color carried by a link, as in /kit?name=Fern&color=979749. Anything that is not a usable name or a 6-digit hex is left out. */
export function linkedBrand(search:string):{name?:string;color?:string}{
  const at=new URLSearchParams(search),tidy=(v:string)=>v.replace(/\p{C}/gu,'').trim();
  // Tidied again after the cut, which can leave half an emoji or a space at the end.
  const name=tidy(tidy(at.get('name')??'').slice(0,NAME_MAX)),hex=/^#?([0-9a-f]{6})$/i.exec(at.get('color')??'')?.[1];
  return {...(name?{name}:{}),...(hex?{color:'#'+hex.toLowerCase()}:{})};
}
function read(){
  try{
    const stored=localStorage.getItem(KEY);
    if(stored!==raw){raw=stored;const v=stored?JSON.parse(stored):{};now={name:typeof v.name==='string'?v.name.slice(0,NAME_MAX):'',color:typeof v.color==='string'&&/^#[0-9a-f]{6}$/i.test(v.color)?v.color:undefined,mark:MARKS.includes(v.mark)?v.mark:undefined,face:FACES.includes(v.face)?v.face:undefined};}
  }catch{}
  return now;
}
function listen(done:()=>void){listeners.add(done);addEventListener('storage',done);return()=>{listeners.delete(done);removeEventListener('storage',done);};}
export function useBrand(){
  const brand=useSyncExternalStore(listen,read,()=>NONE);
  const set=(next:Brand)=>{now=next;raw=JSON.stringify(next);try{localStorage.setItem(KEY,raw);}catch{}listeners.forEach(l=>l());};
  return [brand,set] as const;
}
export const uri=(svg:string)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
export const MIXED=['#0d47ff','#ff5a36','#0f3d2e','#f5b800','#7a3bff','#e0245e','#111216','#25a36f'];

/** Name and color, shared by every page: type it once and posts, logos and covers all use it. */
export function BrandBar(){
  const [brand,set]=useBrand();
  return <div className="maker">
    <input aria-label="Your brand name" placeholder="Your brand" value={brand.name} maxLength={NAME_MAX} onChange={e=>set({...brand,name:e.target.value.replace(/\p{C}/gu,'')})} autoComplete="organization"/>
    <label><input type="color" value={brand.color??'#0d47ff'} onChange={e=>set({...brand,color:e.target.value})}/><span><i>Your </i>color</span></label>
  </div>;
}

/** The letter outlines a brand's logo needs, once they have loaded. */
export function useLetters(brand:{mark?:Mark;face?:FaceName}){
  const [loaded,set]=useState<{face:FaceName;letters:Face}>(),face=brand.face??'grotesk';
  useEffect(()=>{if(!brand.mark)return;let live=true;loadFace(face).then(letters=>{if(live)set({face,letters});});return()=>{live=false;};},[brand.mark,face]);
  return brand.mark&&loaded?.face===face?loaded.letters:undefined;
}
/** A post that can be drawn right now: without its logo while the letters load, or when the name has letters the logo style lacks. */
export function drawable(post:Post,letters?:Face):[Post,Face|undefined]{
  if(!post.brand.mark||letters&&!missing(letters,post.brand.name).length)return [post,post.brand.mark?letters:undefined];
  const {mark:_mark,face:_face,...brand}=post.brand;
  return [{...post,brand},undefined];
}
/** Put the visitor's logo on a post. */
export const withLogo=(post:Post,brand:Brand):Post=>brand.mark?{...post,brand:{...post.brand,mark:brand.mark,face:brand.face}}:post;
