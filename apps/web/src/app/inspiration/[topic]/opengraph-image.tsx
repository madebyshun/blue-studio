import {notFound} from 'next/navigation';
import {LESSONS} from '../../../../../../packages/agents/patterns';
import {PICTURED,TOPICS,type Topic} from '../../../../../../packages/agents/references';
import {TOPIC_KIND} from '../../../../../../packages/agents/topics';
import {LessonCard,WIDE,WordsCard,print} from '../../../components/card';

export const alt='What real posts on this topic have in common',size=WIDE,contentType='image/png';
export function generateStaticParams(){return TOPICS.map(topic=>({topic}));}
export default async function Image({params}:{params:Promise<{topic:string}>}){
  const t=(await params).topic as Topic;
  if(!TOPICS.includes(t))notFound();
  if(LESSONS[t])return print(<LessonCard topic={t}/>,WIDE);
  const posts=PICTURED.filter(r=>r.topic===t),teams=new Set(posts.map(r=>r.name)).size;
  return print(<WordsCard kicker="Blew Inspiration" line={`${posts.length} real ${TOPIC_KIND[t]} posts from ${teams} teams.`} foot="Each with a note on why it works" color="#0d47ff"/>,WIDE);
}
