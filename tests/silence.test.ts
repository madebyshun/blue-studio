import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {silence} from '../apps/worker/silence';

const hasFfmpeg=(()=>{try{execFileSync('ffmpeg',['-version'],{stdio:'ignore'});return true;}catch{return false;}})();
test('a clip that arrives with sound is saved without it, same picture',{skip:!hasFfmpeg},async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'silence-test-'));
  try{
    const file=path.join(dir,'a.mp4'),out=path.join(dir,'b.mp4');
    execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc=size=64x64:rate=12:duration=1','-f','lavfi','-i','sine=duration=1','-shortest','-pix_fmt','yuv420p',file]);
    fs.writeFileSync(out,await silence(fs.readFileSync(file)));
    const probe=(f:string)=>execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_type','-of','csv=p=0',f]).toString().trim().split('\n').sort();
    const picture=(f:string)=>execFileSync('ffmpeg',['-v','error','-i',f,'-map','0:v','-f','md5','-']).toString();
    assert.deepEqual(probe(file),['audio','video']);assert.deepEqual(probe(out),['video']);
    assert.equal(picture(out),picture(file));
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('a paid clip survives when FFmpeg is missing or the file is odd',async()=>{
  const bytes=Buffer.from('not a video');
  assert.equal(await silence(bytes),bytes);
  assert.equal(await silence(bytes,'/nowhere/ffmpeg'),bytes);
});
