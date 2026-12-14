import type {Metadata} from 'next';
import {redirect} from 'next/navigation';
import {cookies,headers} from 'next/headers';
import {isMetadataClient,redirectMatches} from '../../../../../../packages/platform/accounts';
import {resolveClient} from '../../../../../../packages/platform/client-metadata';
import {fetchPublicJson} from '../../../../../../packages/platform/storage';
import {MCP_PATH,SESSION_COOKIE,accounts,allow,siteOrigin} from '../../../../../../packages/platform/site';
import {creditsLeft} from '../../../../../../packages/agents/creative';
import {Door} from '../../../components/AgentNav';
export const metadata:Metadata={title:'Connect an app — Blew',robots:{index:false}};
export const dynamic='force-dynamic';
type Query=Record<string,string|string[]|undefined>;
export default async function Page({searchParams}:{searchParams:Promise<Query>}){
  const raw=await searchParams,q=(k:string)=>typeof raw[k]==='string'?raw[k] as string:'';
  const origin=siteOrigin((await headers()).get('host')),
    // This page is open to anyone, so reading an app’s document from the internet is held to thirty a minute for the whole server.
    client=await resolveClient(accounts(),q('client_id'),url=>{if(!allow('client-document',30))throw new Error('Too many lookups');return fetchPublicJson(url);});
  // Never redirect to an address the app didn't register.
  if(!origin||!client||!redirectMatches(client.redirects,q('redirect_uri')))return <Door><h1>This link doesn’t work</h1><p>The app that sent you here isn’t registered with Blew, or its return address has changed. Remove the connection in that app and add it again.</p></Door>;
  const back=(params:Record<string,string>)=>{const u=new URL(q('redirect_uri'));for(const [k,v] of Object.entries({...params,iss:origin,...(q('state')?{state:q('state')}:{})}))u.searchParams.set(k,v);return u.href;};
  const resource=q('resource')||origin+MCP_PATH;
  const problem=q('response_type')!=='code'?'unsupported_response_type':q('code_challenge_method')!=='S256'||!/^[\w-]{43}$/.test(q('code_challenge'))?'invalid_request':resource!==origin+MCP_PATH?'invalid_target':'';
  if(problem)redirect(back({error:problem}));
  const account=await accounts().session((await cookies()).get(SESSION_COOKIE)?.value);
  if(!account){
    const p=new URLSearchParams(Object.entries(raw).filter((e):e is [string,string]=>typeof e[1]==='string'));
    redirect('/sign-in?next='+encodeURIComponent('/oauth/authorize?'+p));
  }
  const to=new URL(q('redirect_uri')),local=to.protocol!=='https:';
  const hidden={client_id:client.id,redirect_uri:q('redirect_uri'),code_challenge:q('code_challenge'),resource,...(q('state')?{state:q('state')}:{})};
  return <Door>
    <form className="door-form" method="post" action="/api/account/consent">
      <h1>Connect {client.name}?</h1>
      <p>It will work in the account of {account.email}.{isMetadataClient(client.id)&&<> This app is published at <strong>{new URL(client.id).hostname}</strong>.</>}</p>
      {Object.entries(hidden).map(([k,v])=><input key={k} type="hidden" name={k} value={v}/>)}
      <input type="hidden" name="allow_design" value="1"/>
      <ul className="door-list">
        <li><b>Design posts and see your files</b><span>Posts, photos, images and videos in this account.</span></li>
        <li><label><input type="checkbox" name="allow_generate" value="1" defaultChecked/><span><b>Generate images and video</b><span>Spends your credits, {await creditsLeft({account,scopes:[],origin})} left. Your assistant is told to ask you before each one.</span></span></label></li>
      </ul>
      <p className="door-to">You’ll go back to <strong>{local?(to.protocol==='http:'?to.hostname:to.protocol.slice(0,-1)):to.hostname}</strong>.{local&&' That’s an app on this computer, so continue only if you just started this yourself.'}</p>
      <button className="ag-btn">Connect</button>
      <a className="door-link" href={back({error:'access_denied'})}>Cancel</a>
    </form>
  </Door>;
}
