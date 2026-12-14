import type {Brief} from './pack';
export function motionPlan(b:Brief){
 const camera=['Slow lateral reveal','Close detail, soft focus pull','Locked hero frame with a subtle light shift'];
 const sound=['Establish a quiet rhythmic pulse','Leave space for product sound','Resolve the score, hold the last second'];
 const copy=[b.brand,b.headline,b.detail];
 return {duration:15,unit:'seconds',status:'draft',shots:camera.map((movement,i)=>({
  start:i*5,end:(i+1)*5,copyInEdit:copy[i],audioCue:sound[i],
  prompt:movement+'. Keep the original silhouette, material, colors and label stable. Maintain consistent lighting and location. No new lettering or overlays.'
 })),check:['Confirm dialogue timing before rendering','Inspect transitions, labels and sound sync','Verify proof ID against the approved export']};
}
