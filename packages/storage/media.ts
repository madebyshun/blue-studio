import fs from 'node:fs/promises';
import path from 'node:path';
import {assetDir} from './db';

// Where pictures, clips and posts are kept. On this computer and on a server with a disk: files in the data folder.
// On Vercel there is no disk to keep, so they go to a private Vercel Blob store (BLOB_READ_WRITE_TOKEN is set there).
// A file is only ever named by its own random file name, never by a path a visitor could choose.
const NAME=/^[a-f0-9]{32}\.[a-z0-9]{2,5}$/;
const check=(name:string)=>{if(!NAME.test(name))throw new Error('Invalid file name');return name;};
const TYPES:Record<string,string>={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',mp4:'video/mp4'};
export const blobStore=(env:Record<string,string|undefined>=process.env)=>!!env.BLOB_READ_WRITE_TOKEN;
const blob=()=>import('@vercel/blob');
const key=(name:string)=>'media/'+name;

export async function putMedia(name:string,bytes:Buffer|string){
  check(name);
  if(!blobStore()){await fs.writeFile(path.join(assetDir(),name),bytes,{mode:0o600});return;}
  await (await blob()).put(key(name),bytes,{access:'private',addRandomSuffix:false,allowOverwrite:true,contentType:TYPES[name.split('.').pop()!]??'application/octet-stream'});
}
/** The file's bytes, or null when it is not there. */
export async function getMedia(name:string):Promise<Buffer|null>{
  check(name);
  if(!blobStore())return fs.readFile(path.join(assetDir(),name)).catch(()=>null);
  const found=await (await blob()).get(key(name),{access:'private'}).catch(()=>null);
  if(!found||!found.stream)return null;
  return Buffer.from(await new Response(found.stream).arrayBuffer());
}
/** The bytes, or an error when the file is gone. For code that cannot go on without it. */
export async function mediaBytes(name:string){const b=await getMedia(name);if(!b)throw new Error('File not found');return b;}
export async function removeMedia(name:string){
  check(name);
  if(!blobStore()){await fs.unlink(path.join(assetDir(),name)).catch(()=>{});return;}
  await (await blob()).del(key(name)).catch(()=>{});
}
