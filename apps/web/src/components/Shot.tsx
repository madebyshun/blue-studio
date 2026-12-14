import type {Shot as Media} from '../../../../packages/agents/references';
/** The picture itself, or a clip's cover, served by X. */
export default function Shot({shot,alt,gone}:{shot:Media;alt:string;gone?:()=>void}){
  return <img src={shot.src} width={shot.w} height={shot.h} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={gone}/>;
}
