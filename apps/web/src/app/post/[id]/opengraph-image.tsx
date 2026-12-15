import {notFound} from 'next/navigation';
import {PICTURED} from '../../../../../../packages/agents/references';
import {TOPIC_KIND} from '../../../../../../packages/agents/topics';
import {WIDE,WordsCard,print} from '../../../components/card';

// A shared link to one post shows what to borrow from it, in our words, on the color a remake starts from. The brand's picture is not copied.
export const alt='What to borrow from this post',size=WIDE,contentType='image/png';
export function generateStaticParams(){return PICTURED.map(r=>({id:r.id}));}
export default async function Image({params}:{params:Promise<{id:string}>}){
  const {id}=await params,r=PICTURED.find(x=>x.id===id);
  if(!r)notFound();
  return print(<WordsCard kicker={`Borrow this from ${r.name}`} line={r.borrow} foot={`1 of ${PICTURED.filter(x=>x.topic===r.topic).length} ${TOPIC_KIND[r.topic]} posts`} color={r.start.color}/>,WIDE);
}
