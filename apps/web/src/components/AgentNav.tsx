import Link from 'next/link';
import type {ReactNode} from 'react';
import {BlueMark,Wordmark} from './Bloom';
import ThemeToggle from './ThemeToggle';
import './agent.css';

type Here='create'|'models'|'posts'|'kit'|'mcp'|'account';
// On a phone only the first, MCP and Account fit beside the logo. The others are one tap away on the front page.
const LINKS:[Here,string,string,boolean][]=[['create','Create','/create',false],['models','Models','/models',true],['posts','Inspiration','/inspiration',true],['mcp','MCP','/mcp',false],['account','Account','/account',false]];
/** skip: where the “Skip to content” link lands. By default just past this bar; a page with a long toolbar names its content. */
export default function AgentNav({here,children,skip}:{here?:Here;children?:ReactNode;skip?:string}){
  return <><a className="skip" href={skip??'#content'}>Skip to content</a><header className="ag-nav">
    <Link href="/" className="ag-brand"><BlueMark size={32}/><Wordmark/></Link>
    {children}
    <nav aria-label="Primary">{LINKS.map(([id,name,href,wide])=><Link key={id} href={href} className={wide?'ag-wide-only':undefined} aria-current={here===id?'page':undefined}>{name}</Link>)}<ThemeToggle/></nav>
  </header>{!skip&&<span id="content" className="skip-to" tabIndex={-1}/>}</>;
}
export function AgentFoot({note}:{note?:string}){
  return <footer className="ag-foot">
    <p>{note}</p>
    <p><Link href="/">Blew</Link><Link href="/create">Create</Link><Link href="/models">Models</Link><Link href="/inspiration">Inspiration</Link><Link href="/kit">Brand kit</Link><Link href="/docs">API</Link><Link href="/stats">Stats</Link><Link href="/changelog">What’s new</Link><a href="/SKILL.md">SKILL.md</a><Link href="/about-posts">About the posts</Link><Link href="/privacy">Privacy</Link></p>
  </footer>;
}
/** One small task on a page of its own: sign in, connect, upload. */
export function Door({children}:{children:ReactNode}){
  return <main className="ag door"><Link href="/" className="ag-brand"><BlueMark size={32}/><Wordmark/></Link><div className="door-card">{children}</div></main>;
}
