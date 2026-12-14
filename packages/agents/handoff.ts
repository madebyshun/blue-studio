import {z} from 'zod';
import {agencyInput} from './agency';
import {spec} from './director';
import {brief} from './pack';
import {searchDirections} from './directions';

export const workspace=z.strictObject({
 version:z.literal(1),input:agencyInput,ideas:z.array(spec).min(1).max(3)
}).refine(v=>!!v.input.brief.reference&&!!v.input.brief.composition&&v.ideas.some(c=>JSON.stringify(c)===JSON.stringify(v.input.brief.composition)));
export const quick=z.strictObject({
 prompt:z.string().trim().min(3).max(600),brand:brief.shape.brand,
 reference:brief.shape.reference,headline:brief.shape.headline.optional(),
 detail:brief.shape.detail.optional(),fact:brief.shape.fact,
 role:agencyInput.shape.role.default('Agency'),audience:agencyInput.shape.audience.optional(),
 cta:agencyInput.shape.cta.optional(),alternative:agencyInput.shape.alternative.optional(),
 liveResearch:z.boolean().optional(),inline:z.boolean().optional()
});
export function fromPrompt(data:z.output<typeof quick>){
 const reference=data.reference||searchDirections(data.prompt)[0]?.id;
 if(!reference)return null;
 const cta=data.cta||'Explore the collection';
 const headline=data.headline||'Introducing '+data.brand;
 return {brief:{brand:data.brand,headline,detail:data.detail||cta,fact:data.fact,reference},
  role:data.role,notes:data.prompt,cta,audience:data.audience||'Prospective customers',
  alternative:data.alternative||(headline==='Discover '+data.brand?'Meet ':'Discover ')+data.brand,
  liveResearch:data.liveResearch,inline:data.inline??true};
}
