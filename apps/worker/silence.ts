import {execFile} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';

const run=promisify(execFile);
/** Clips are sold as silent, but a model listed without audio can still return a soundtrack. Pictures are copied, not re-encoded.
 *  A clip is already paid for by the time it gets here, so any problem returns the original bytes. */
export async function silence(bytes:Buffer,ffmpeg='ffmpeg'){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'blue-clip-'));
  try{
    const from=path.join(dir,'in.mp4'),to=path.join(dir,'out.mp4');
    await fs.writeFile(from,bytes,{mode:0o600});
    await run(ffmpeg,['-v','error','-i',from,'-map','0:v:0','-c','copy','-an','-movflags','+faststart',to],{timeout:60_000});
    const out=await fs.readFile(to);
    return out.length?out:bytes;
  }catch{
    console.warn('Could not remove the soundtrack from a clip. Check that FFmpeg is installed.');
    return bytes;
  }finally{await fs.rm(dir,{recursive:true,force:true});}
}
