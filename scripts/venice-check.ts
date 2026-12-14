import { catalog, estimate, request, ProviderError } from '../packages/venice/client';
import { configured } from '../packages/storage/config';
import { store, uid, now } from '../packages/storage/db';
import { briefSchema } from '../packages/domain/types';

// One explicitly requested live call. Never print credentials or raw provider errors.
if (!configured()) throw new Error('Set VENICE_API_KEY in .env.local first');
const modelId = process.env.VENICE_TEXT_MODEL;
const model = (await catalog()).find(m => m.id === modelId && m.type === 'text');
if (!model) throw new Error('Configured Venice text model is not available');
const prompt = 'Reply with exactly: Blew connection OK';
const price = await estimate('chat', model, {prompt});
const db = store(), owner = 'venice-connection-check', at = now();
const project = await db.save({...briefSchema.parse({title:'Venice connection check',brief:'Developer integration check'}),id:uid(),owner,createdAt:at,updatedAt:at,directions:[],shots:[],messages:[],sample:false});
const quote = await db.quote(owner,project.id,'chat',model.id,{prompt},price.capMicros);
const job = await db.approve(quote.id,owner);
// Claim this exact job, never another queued creative request.
await db.updateJob(job.id,'submitting');
try {
 const response = await request('/chat/completions', {
  model:model.id,messages:[{role:'user',content:prompt}],max_tokens:128,
  temperature:0,stream:false,store:false,
  venice_parameters:{disable_thinking:true,include_venice_system_prompt:false,enable_web_search:'off'},
 });
 const data = await response.json();
 const content = data.choices?.[0]?.message?.content;
 if (typeof content !== 'string' || !content.trim()) throw new Error('No text returned');
 await db.updateJob(job.id,'ready',{result:'Connection check succeeded'});
 const usage = data.usage || {};
 console.log(JSON.stringify({ok:true,model:model.id,reply:content.slice(0,200),promptTokens:usage.prompt_tokens,completionTokens:usage.completion_tokens,reserveUSD:price.capMicros/1e6,totalProtectedUSD:await db.protectedMicros()/1e6},null,2));
} catch (error) {
 const rejected = error instanceof ProviderError && !error.uncertain && error.status >= 400 && error.status < 500 && error.status !== 429;
 await db.updateJob(job.id,rejected?'failed':'unknown',{error:rejected?'Provider rejected connection check':'Outcome needs reconciliation; do not automatically retry'});
 if (rejected) await db.release(job.id);
 console.error(rejected ? `Venice rejected the check (HTTP ${(error as ProviderError).status}).` : 'Connection check outcome uncertain; budget retained. No automatic retry.');
 process.exitCode = 1;
}
