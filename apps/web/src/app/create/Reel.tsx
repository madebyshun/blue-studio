'use client';
import {useState} from 'react';

// Every picture in the strip came out of Blew, on a model served by Venice.
const STRIP:[file:string,alt:string][]=[
  ['cloud-sea','A lone tree on a hilltop above a sea of clouds at sunrise'],['meadow-door','A white door standing open in a green meadow'],['firefly-field','Fireflies over a field of blue flowers at dusk'],
  ['crt-hill','An old monitor on top of a round green hill'],['poppies','Orange poppies against a pale sky'],['mirror-lake','A small boat on a still lake below blue mountains'],['meadow-dusk','An old computer on a desk under a pink sunset sky'],
  ['moon-hill','A person sitting cross-legged in front of a full moon'],['yellow-cabin','A small yellow cabin under a large cloud'],['forest-light','Sunlight falling through a misty forest'],['cursor-cloud','A cloud in the shape of a mouse pointer over green hills'],
  ['lighthouse','A lighthouse on a headland at sunset'],['chrome-chair','A chrome chair among daisies'],['pixel-hill','A green hill breaking into floating squares'],['monitor-garden','Old monitors stacked in a meadow, each showing sky'],
  ['field-sky','A person on a grassy hilltop under a wide sky'],['phone-meadow','A cream telephone on a stool in tall grass'],['swing','An empty swing above a sunlit hill'],['meadow-monitor','An old computer overgrown with wildflowers'],['clock','An alarm clock growing on a stem in foggy grass']
];
/** A slow strip of real results, edge to edge. It can be stopped, and it stands still for people who ask for less motion. */
export default function Reel(){
  const [still,setStill]=useState(false);
  return <div className={still?'cl-reel still':'cl-reel'}>
    <div className="cl-run">{[0,1].map(copy=><ul key={copy} aria-hidden={copy===1||undefined}>{STRIP.map(([file,alt])=><li key={file}><img src={`/brand/samples/strip/${file}.webp`} width={300} height={400} alt={copy?'':alt}/></li>)}</ul>)}</div>
    <button type="button" aria-pressed={still} onClick={()=>setStill(!still)} aria-label="Pause the moving pictures"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">{still?<path d="M4.5 2.8v10.4L13 8z"/>:<path d="M4 3h3v10H4zM9 3h3v10H9z"/>}</svg></button>
  </div>;
}
