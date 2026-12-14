import type {Metadata} from 'next';
import {Door} from '../../../components/AgentNav';
import Upload from './Upload';
export const metadata:Metadata={title:'Add a photo — Blew',robots:{index:false}};
export default async function Page({params}:{params:Promise<{token:string}>}){return <Door><Upload token={(await params).token}/></Door>;}
