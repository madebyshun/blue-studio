'use client';
import Link from 'next/link';
import {useState} from 'react';

const CLIENTS=['Claude','ChatGPT','Claude Code','Codex','Cursor','Other apps','Command line'] as const;
type Client=typeof CLIENTS[number];
type Guide={steps:[string,string][];code:string};
// Prompts to paste into the assistant once it is connected. The first one is free and changes nothing.
const CHECK='Use Blew to find three funding posts and two image models. Don’t create anything.';
const FIRST:[string,string,string][]=[
  ['A launch post','Free','Use Blew to make a launch post for [your product]. Our color is [#hex]. Show me two real posts for reference first, then use my exact words: “[your headline]”.'],
  ['A logo and X profile','Free','Use Blew to make a logo, a profile picture and an X cover for [your name]. Write the one line first and show me the brand board.'],
  ['A picture','Credits','Use Blew to make a picture of [your subject]. Tell me which model it will use and what it costs in credits, and wait for my yes before it runs.']
];
function Copy({text,label='Copy',className}:{text:string;label?:string;className?:string}){
  const [note,setNote]=useState('');
  async function copy(){try{await navigator.clipboard.writeText(text);setNote('Copied');}catch{setNote('Select and copy');}setTimeout(()=>setNote(''),2400);}
  return <button className={className} onClick={copy} aria-live="polite">{note||label}</button>;
}
export default function Connect({origin,open,shut}:{origin:string;open:boolean;shut?:boolean}){
  const [client,setClient]=useState<Client>(open?'Claude':'Claude Code');
  const url=origin+'/api/v1/mcp',hosted=client==='Claude'||client==='ChatGPT';
  const add='https://claude.ai/customize/connectors?'+new URLSearchParams({modal:'add-custom-connector',connectorName:'Blew',connectorUrl:url});
  const signIn:[string,string]=['Sign in with your email.','A browser page opens. There is no password and no API key to paste.'];
  const {steps,code}=({
    Claude:{code:url,steps:[['Open the connector form.','Press Add to Claude. It opens Customize, then Connectors, with the name and address filled in.'],['Review and continue.','Choose Continue, then Sign in now, and add the connector.'],signIn,['Turn it on in a chat.','In a new chat, open the + menu, choose Connectors and enable Blew.']]},
    ChatGPT:{code:url,steps:[['Open Plugins in ChatGPT.','Press the plus button and choose to add a custom MCP server. A work account may need an admin’s approval.'],['Paste the address there, not in a chat.','Name it Blew and choose OAuth. In a chat the address is only text, so nothing connects.'],signIn,['Start a new chat.','Mention Blew and ask it to find a post. If ChatGPT is writing code with Codex, use the Codex steps instead.']]},
    'Claude Code':{code:'claude mcp add --transport http --scope user blew '+url,steps:[['Run this in your terminal.','It adds Blew for every project on this computer.'],['Type /mcp in a session.','Pick blew and choose to authenticate.'],signIn]},
    Codex:{code:`codex mcp add blew --url ${url}\ncodex mcp login blew`,steps:[['In the app: open Settings, then MCP servers.',`Choose Add server, then Streamable HTTP. Name it blew, paste ${url} and press Authenticate.`],['Or in a terminal: run both lines.','If the terminal doesn’t know the word codex, use the app’s settings. Codex can’t add a server to itself from a chat.'],signIn,['Start a new session.','The Blew tools are listed there.']]},
    Cursor:{code:JSON.stringify({mcpServers:{'blew':{url}}},null,2),steps:[['Add this to .cursor/mcp.json.','Use the file in your project, or the one in your home folder for every project.'],['Open Cursor’s MCP settings.','Find blew and connect.'],signIn]},
    'Other apps':{code:url,steps:[['Add a remote MCP server.','Name it blew and paste this address. Choose Streamable HTTP and OAuth if the app asks.'],signIn,['Check the tools.','If they do not appear, restart the session.']]},
    'Command line':{code:`curl -fsSL ${origin}/cli/blew.mjs -o blew.mjs\nnode blew.mjs login --server ${origin}`,steps:[['Run both lines.','For scripts and people who like a terminal. Needs Node 20.'],signIn]}
  } satisfies Record<Client,Guide>)[client];
  const install=`curl -fsSL ${origin}/mcp/install.sh | sh -s -- ${origin}`;
  const agent=`Add the Blew MCP server to this coding agent with its own MCP command, not an install script. The server is ${url} (remote, Streamable HTTP, OAuth sign-in). In Claude Code: claude mcp add --transport http --scope user blew ${url}. In Codex: codex mcp add blew --url ${url}. Then tell me how to sign in.`;
  return <>
    <section className="mc-connect" aria-label="Connect" id="connect">
      {shut&&<p className="mc-shut" role="note"><b>Connecting isn’t open yet.</b> Every assistant signs in with a code sent by email, and Blew can’t send those yet, so it would stop at that step. The same posts and tools are free on this site today: <Link href="/inspiration">see the posts</Link>.</p>}
      <div className="mc-tabs" role="tablist" aria-label="Your assistant">{CLIENTS.map(c=><button key={c} role="tab" aria-selected={c===client} onClick={()=>setClient(c)}>{c}</button>)}</div>
      <div className="mc-panel" role="tabpanel">
        {hosted&&!open?<p>{client} connects from the internet, and this server runs on your computer. Once it has a public https address, the {client==='Claude'?'Add to Claude button':'address to paste'} appears here. Claude Code, Codex, Cursor and the command line work now.</p>:
        <><ol className="mc-steps">{steps.map(([what,how])=><li key={what}><b>{what}</b><span>{how}</span></li>)}</ol>
          <pre>{code}</pre><div className="mc-do">{client==='Claude'&&<a className="ag-btn" href={add} target="_blank" rel="noreferrer">Add to Claude</a>}<Copy text={code} className={'ag-btn'+(client==='Claude'?' quiet':'')}/></div></>}
      </div>
    </section>
    <div className="mc-try" id="try">
      <div><em>Step 2 · Free</em><h3>Check it works</h3><p>Paste this into your assistant. It searches and spends nothing. You should get three links to real posts and two model names with prices.</p><blockquote>{CHECK}</blockquote><Copy text={CHECK} label="Copy prompt"/></div>
      <div><em>In a coding agent</em><h3>Let the agent add it</h3><p>Paste this instead of running a command yourself. The agent uses its own MCP command and then tells you how to sign in.</p><blockquote className="small">{agent}</blockquote><Copy text={agent} label="Copy message"/><p>Or add it to every coding agent on this computer in one go: Claude Code, Codex, Gemini CLI, Qwen Code, Copilot CLI, Droid, opencode and Amp. The script only calls each agent’s own command and writes no key:</p><blockquote className="small code">{install}</blockquote><Copy text={install} label="Copy command"/></div>
      {FIRST.map(([title,price,prompt])=><div key={title}><em>{price==='Free'?'Step 3 · Free':'Step 3 · Shows a price first'}</em><h3>{title}</h3><blockquote>{prompt}</blockquote><Copy text={prompt} label="Copy prompt"/></div>)}
    </div>
  </>;
}
