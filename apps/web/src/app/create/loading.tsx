import AgentNav from '../../components/AgentNav';

/** Shown while the page waits for Venice's model list. Same frame as the page, so nothing jumps when it arrives. */
export default function Loading(){
  return <main className="ag wall-page"><AgentNav here="create"/><div className="pg-wait" role="status"><span className="unseen">Loading</span></div></main>;
}
