import Link from 'next/link';
import type {ReactNode} from 'react';
import {BlueMark,Wordmark} from './Bloom';
import ThemeToggle from './ThemeToggle';
import {TOPICS,TOPIC_NAMES,topicPath} from '../../../../packages/agents/topics';
import './agent.css';

type Here='create'|'models'|'posts'|'kit'|'mcp'|'pricing'|'account';
// The models are a section of the front page, so they have no link of their own here.
const LINKS:[Here,string,string,boolean][]=[['create','Create','/create',false],['posts','Inspiration','/inspiration',true],['mcp','MCP','/mcp',false],['pricing','Pricing','/pricing',false],['account','Account','/account',false]];
/** skip: where the “Skip to content” link lands. By default just past this bar; a page with a long toolbar names its content. */
export default function AgentNav({here,children,skip}:{here?:Here;children?:ReactNode;skip?:string}){
  return <><a className="skip" href={skip??'#content'}>Skip to content</a><header className="ag-nav">
    <Link href="/" className="ag-brand"><BlueMark size={32}/><Wordmark/></Link>
    {children}
    <nav aria-label="Primary">{LINKS.map(([id,name,href,wide])=><Link key={id} href={href} className={wide?'ag-wide-only':undefined} aria-current={here===id?'page':undefined}>{name}</Link>)}<ThemeToggle/></nav>
  </header>{!skip&&<span id="content" className="skip-to" tabIndex={-1}/>}</>;
}
// The footer is the site's map: every page a visitor can open, in four columns, the way details.so lays its own out.
export function AgentFoot({note}:{note?:string}){
  return <footer className="ag-foot">
    {note&&<p className="ag-foot-note">{note}</p>}
    <div className="ag-foot-cols">
      <nav aria-label="Blew"><b>Blew</b><Link href="/">Overview</Link><Link href="/create">Create</Link><Link href="/inspiration">Inspiration</Link><Link href="/kit">Brand kit</Link><Link href="/mcp">MCP</Link><Link href="/pricing">Pricing</Link><Link href="/account">Account</Link></nav>
      <nav aria-label="Posts by topic"><b>Posts by topic</b>{TOPICS.map(t=><Link key={t} href={topicPath(t)} prefetch={false}>{TOPIC_NAMES[t]}</Link>)}</nav>
      <nav aria-label="For builders"><b>For builders</b><Link href="/docs">API</Link><a href="/SKILL.md">SKILL.md</a><a href="/llms.txt">llms.txt</a><Link href="/stats">Stats</Link><Link href="/changelog">What’s new</Link></nav>
      <nav aria-label="About"><b>About</b><Link href="/about-posts">About the posts</Link><Link href="/privacy">Privacy</Link></nav>
    </div>
    <p className="ag-foot-line">Make posts like the teams you&nbsp;follow.</p>
    <p className="ag-foot-small">Pictures and edits run on models served by Venice. Posts on the wall belong to their authors.</p>
  </footer>;
}
/** One small task on a page of its own: sign in, connect, upload. */
export function Door({children}:{children:ReactNode}){
  return <main className="ag door"><Link href="/" className="ag-brand"><BlueMark size={32}/><Wordmark/></Link><div className="door-card">{children}</div></main>;
}
