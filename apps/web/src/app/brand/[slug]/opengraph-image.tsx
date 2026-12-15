import {notFound} from 'next/navigation';
import {BRANDS,brandSlug} from '../../../../../../packages/agents/references';
import {WIDE,WordsCard,print} from '../../../components/card';

export const alt='What to borrow from this brand’s posts',size=WIDE,contentType='image/png';
export function generateStaticParams(){return BRANDS.map(b=>({slug:brandSlug(b.name)}));}
export default async function Image({params}:{params:Promise<{slug:string}>}){
  const {slug}=await params,b=BRANDS.find(x=>brandSlug(x.name)===slug);
  if(!b)notFound();
  const n=b.posts.length;
  return print(<WordsCard kicker={`${b.name} on X, ${n===1?'one post':n+' posts'} worth studying`} line={b.posts[0].borrow} foot="See why it works" color={b.colors[0]}/>,WIDE);
}
