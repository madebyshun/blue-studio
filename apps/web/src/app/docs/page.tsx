import type {Metadata} from 'next';
import Link from 'next/link';
import {headers} from 'next/headers';
import {toolsFor} from '../../../../../packages/agents/tools';
import {siteOrigin} from '../../../../../packages/platform/site';
import AgentNav,{AgentFoot} from '../../components/AgentNav';

export const metadata:Metadata={
  title:'API — call Blew from your own code — Blew',
  description:'One address, one key. Find a model, get a price, make or edit a picture, and fetch the result, with curl examples and every tool’s parameters.'
};
export const dynamic='force-dynamic';

type Schema={type?:string;description?:string;enum?:unknown[];default?:unknown;items?:Schema;anyOf?:Schema[];const?:unknown;properties?:Record<string,Schema>;required?:string[];minimum?:number;maximum?:number;maxLength?:number};
/** A parameter's type in plain words, read from the same schema the server checks requests against. */
function kind(p:Schema):string{
  if(p.enum)return p.enum.length>8?`one of ${p.enum.slice(0,8).join(', ')}, …`:`one of ${p.enum.join(', ')}`;
  if(p.const!==undefined)return String(p.const);
  if(p.anyOf)return [...new Set(p.anyOf.map(kind))].join(' or ');
  if(p.type==='array')return `list of ${p.items?kind(p.items):'values'}`;
  if(p.type==='object')return 'object';
  if(p.type==='integer'||p.type==='number')return p.minimum!==undefined&&p.maximum!==undefined?`number, ${p.minimum} to ${p.maximum}`:'number';
  if(p.type==='string')return p.maxLength?`text, up to ${p.maxLength} characters`:'text';
  return p.type??'value';
}
const COST:Record<string,string>={create_image:'Returns a price',edit_image:'Returns a price',upscale_image:'Returns a price',create_video:'Returns a price',approve_quote:'Spends credits',remove_background:'Returns a price'};

export default async function Docs(){
  const origin=siteOrigin((await headers()).get('host'))??'http://localhost:3107',url=origin+'/api/v1/mcp';
  // Every tool an account can call, in the order the server lists them.
  const tools=toolsFor({} as never) as {name:string;title:string;description:string;inputSchema:Schema}[];
  const call=(name:string,args:object,id=1)=>`curl -s ${url} \\\n  -H "Authorization: Bearer $BLEW_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify({jsonrpc:'2.0',id,method:'tools/call',params:{name,arguments:args}})}'`;
  return <main className="ag wall-page">
    <div className="wall-top"><AgentNav/></div>
    <div className="dc">
      <header><h1>API</h1>
        <p>Everything the Create page does can be called from your own code: find a model, get a price, make or edit a picture, fetch the file. It is the same address an assistant connects to, so the price check and the credit rules are the same.</p></header>
      <nav aria-label="On this page"><a href="#start">Start</a><a href="#picture">Make a picture</a><a href="#rules">Rules</a><a href="#tools">All {tools.length} tools</a></nav>

      <section id="start"><h2>One address, one key</h2>
        <p>Send JSON-RPC 2.0 over HTTPS to one address. Make a personal key on <Link href="/account">your account page</Link> and send it as a bearer token. A key can spend credits, so keep it out of code you share.</p>
        <pre>{`POST ${url}\nAuthorization: Bearer bsk_…\nContent-Type: application/json`}</pre>
        <p>A first call that costs nothing: list the image models that run here.</p>
        <pre>{call('find_models',{task:'image',runs_here:true})}</pre>
        <p>The answer is in <code>result.content[0].text</code>, as a JSON string. When a call is refused, <code>result.isError</code> is true and the text says why in plain words.</p>
      </section>

      <section id="picture"><h2>Make a picture in two or three calls</h2>
        <p><b>1. Ask for a price.</b> Nothing runs and nothing is charged. The quote is good for five minutes.</p>
        <pre>{call('create_image',{prompt:'A still mountain lake at dawn, thin mist, one small rowboat',format:'wide',count:1})}</pre>
        <p><b>2. Accept it.</b> Pass the <code>quote_id</code> you were given. Credits are reserved now. Sending the same quote twice charges once.</p>
        <pre>{call('approve_quote',{quote_id:'…',wait_seconds:20},2)}</pre>
        <p>With <code>wait_seconds</code> the reply already holds the files when the picture is done in time. Leave it out for video.</p>
        <p><b>3. Fetch the result, if it was still running.</b> The call waits up to 25 seconds. Repeat it while <code>state</code> is <code>running</code>; never accept a second quote because the first is slow. <code>cancel_creation</code> stops one that has not started and returns its credits.</p>
        <pre>{call('check_creation',{creation_id:'…',wait_seconds:20},3)}</pre>
        <p>Each file comes with a link that works for 15 minutes; pass <code>link_minutes</code>, up to 1440, for one that lasts as long as a day. <code>list_creations</code> gives fresh links. In <code>create_image</code>, <code>format</code> is one of wide, square, story, portrait (4:5), photo (3:2), poster (2:3), print (3:4) or cinema (21:9); <code>avoid</code> lists what must not appear and <code>seed</code> repeats a picture. To edit, call <code>edit_image</code> with the picture’s id and the one thing to change; to enlarge, call <code>upscale_image</code>. Both follow the same three steps.</p>
      </section>

      <section id="rules"><h2>Rules the server keeps</h2>
        <ul>
          <li><b>Price first.</b> A paid tool only returns a quote. Only <code>approve_quote</code> spends, and the server checks your credits again at that moment.</li>
          <li><b>One credit covers one US cent of Venice’s price.</b> If Venice refuses a request, the credits come back. If the outcome is unclear, they stay reserved until it is checked, and the work is not started again.</li>
          <li><b>Models.</b> Pass <code>model</code> only with an id that <code>find_models</code> shows with <code>runs_here</code> true. Any other id is refused before a price is asked for.</li>
          <li><b>Limits.</b> 90 calls a minute for each account, and three creations running at once. Past the limit the answer is HTTP 429.</li>
          <li><b>Without a key</b> the answer is HTTP 401. Keys and sign-in tokens are stored only as hashes.</li>
        </ul>
      </section>

      <section id="tools"><h2>All {tools.length} tools</h2>
        <p>Read from the same definitions the server checks each request against, so this list cannot drift from what runs.</p>
        {tools.map(t=>{
          const props=Object.entries(t.inputSchema.properties??{}),required=new Set(t.inputSchema.required??[]);
          return <article key={t.name} id={t.name}>
            <h3><code>{t.name}</code><span>{COST[t.name]??'Free'}</span></h3>
            <p>{t.description}</p>
            {props.length>0?<table><thead><tr><th>Parameter</th><th>Type</th><th>What it is</th></tr></thead><tbody>{props.map(([name,p])=><tr key={name}>
              <td><code>{name}</code>{required.has(name)&&p.default===undefined?<small>required</small>:null}</td>
              <td>{kind(p)}{p.default!==undefined&&typeof p.default!=='object'?<small>default {String(p.default)}</small>:null}</td>
              <td>{p.description??''}</td></tr>)}</tbody></table>:<p className="dc-none">No parameters.</p>}
          </article>;
        })}
      </section>

      <section><h2>Also for machines</h2>
        <p><a href="/llms.txt">llms.txt</a> describes the site for assistants, <a href="/SKILL.md">SKILL.md</a> says which tool to pick, and <Link href="/mcp">the MCP page</Link> has setup steps for Claude, ChatGPT, Codex and Cursor.</p>
      </section>
    </div>
    <AgentFoot note="Pictures are made by models served by Venice. Venice does not endorse Blew."/>
  </main>;
}
