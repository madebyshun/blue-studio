import type {Metadata} from 'next';
import Studio from '../../components/Studio';
export const metadata:Metadata={title:'Workspace — Blue Studio',robots:{index:false,follow:false}};
export default function StudioPage(){return <Studio/>;}
