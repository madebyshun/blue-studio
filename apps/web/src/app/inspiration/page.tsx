import type {Metadata} from 'next';
import Landing from '../../components/Landing';
import Count from '../../components/Count';

export const metadata:Metadata={
  title:'Inspiration — see what brands actually post — Blew',
  description:'Real launch, UI and UX, funding, hiring and brand posts from teams you know, each with a note on why it works. Open one and make it yours.'
};
export default function Page(){return <><Landing/><Count step="wall"/></>;}
