import type {MetadataRoute} from 'next';
import {PICTURED} from '../../../../packages/agents/references';
import {publicOrigin} from '../../../../packages/platform/site';

// Only pages meant for visitors. Empty until the site has a public https address.
export default function sitemap():MetadataRoute.Sitemap{
  const origin=publicOrigin();
  if(!origin)return [];
  return [...['/','/create','/models','/inspiration','/kit','/mcp','/docs','/stats','/changelog','/privacy'].map(path=>({url:origin+path})),...PICTURED.map(r=>({url:`${origin}/post/${r.id}`,lastModified:r.date}))];
}
