import type {Metadata} from 'next';
import {redirect} from 'next/navigation';
import {cookies} from 'next/headers';
import {earlyAccess} from '../../../../../packages/platform/accounts';
import {SESSION_COOKIE,accounts,mailReady,publicOrigin} from '../../../../../packages/platform/site';
import {Door} from '../../components/AgentNav';
import SignIn from './SignIn';
export const metadata:Metadata={title:'Sign in — Blew',robots:{index:false}};
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{next?:string}>}){
  const {next}=await searchParams,to=typeof next==='string'&&/^\/(?![/\\])[^\s\\]*$/.test(next)?next:'/account';
  if(await accounts().session((await cookies()).get(SESSION_COOKIE)?.value))redirect(to);
  return <Door><SignIn next={to} early={earlyAccess()} shut={!!publicOrigin()&&!mailReady()}/></Door>;
}
