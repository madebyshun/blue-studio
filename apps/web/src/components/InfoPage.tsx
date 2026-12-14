import AgentNav,{AgentFoot} from './AgentNav';

export default function InfoPage({title,intro,children}:{title:string;intro:string;children:React.ReactNode}){
  return <main className="ag">
    <AgentNav/>
    <div className="mc info"><h1>{title}</h1><p className="home-lead">{intro}</p>{children}</div>
    <AgentFoot/>
  </main>;
}
