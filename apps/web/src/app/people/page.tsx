import type {Metadata} from 'next';
import {notFound,redirect} from 'next/navigation';
import {cookies,headers} from 'next/headers';
import {money} from '../../../../../packages/platform/people';
import {SESSION_COOKIE,accounts,mailReady,operates,operatorEmail,publicOrigin} from '../../../../../packages/platform/site';
import {store} from '../../../../../packages/storage/db';
import AgentNav,{AgentFoot} from '../../components/AgentNav';
import People from './People';

export const metadata:Metadata={title:'Let people in — Blew',robots:{index:false}};
export const dynamic='force-dynamic';
/** The operator's page for opening Create to people on the list. For anyone else it does not exist. */
export default async function Page(){
  const db=accounts(),me=await db.session((await cookies()).get(SESSION_COOKIE)?.value);
  if(!operates(me,(await headers()).get('host'))){
    if(!me)redirect('/sign-in?next=/people');
    // For the server's own log: why the door stayed shut. No address is written.
    console.warn('people: refused,',operatorEmail()?'signed in with another email than the operator’s':process.env.BLUE_STUDIO_OPERATOR_EMAIL?'the operator setting holds no email address':'the operator setting is empty');
    notFound();
  }
  const [line,waiting,m]=await Promise.all([db.line(),db.next(50),money(db,store())]);
  return <main className="ag wall-page">
    <div className="wall-top"><AgentNav/></div>
    <People line={line} waiting={waiting} money={m} mail={mailReady()&&!!publicOrigin()} mine={me?.waiting?me.email:''}/>
    <AgentFoot/>
  </main>;
}
