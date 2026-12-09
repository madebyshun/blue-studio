/** Latest intent wins. Tickets belong to one resource and one request generation. */
export class LatestIntent {
  private revision=0;
  private context:string|null=null;
  begin(context:string){this.context=context;return {revision:++this.revision,context};}
  invalidate(){this.context=null;this.revision++;}
  current(ticket:{revision:number;context:string}){return ticket.revision===this.revision&&ticket.context===this.context;}
}
/** Ignore duplicate activation until settled; never automatically retry a mutation. */
export class ActionLatch {
  private active=false;
  isActive(){return this.active;}
  acquire(){if(this.active)return null;this.active=true;let released=false;return ()=>{if(!released){released=true;this.active=false;}};}
}
export function canUseReference(asset:{kind:string;mime:string}){return asset.kind==='image'&&['image/png','image/jpeg','image/webp'].includes(asset.mime);}
