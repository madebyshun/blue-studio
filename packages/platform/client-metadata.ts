import {isMetadataClient,type Accounts,type Client} from './accounts';
import {fetchPublicJson} from './storage';

/**
 * Finds the app behind a client_id. A registered app is looked up. An app that gives the https address of its own
 * metadata document is read from that address (public hosts only, no redirects, 10 KB), checked and kept for an hour.
 * If the address stops answering, the last good copy is used. Returns undefined when the app cannot be trusted.
 */
export async function resolveClient(store:Accounts,id:string,fetchDoc:(url:string)=>Promise<unknown>=fetchPublicJson):Promise<Client|undefined>{
  if(!isMetadataClient(id))return store.client(id);
  const kept=await store.metadataClient(id);
  if(kept?.fresh)return kept.client;
  try{return await store.adopt(id,await fetchDoc(id));}
  catch{return kept?.client;}
}
