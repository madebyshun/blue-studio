import type {MetadataRoute} from 'next';
import {BRANDS,PICTURED,TOPICS,brandPath} from '../../../../packages/agents/references';
import {topicPath} from '../../../../packages/agents/topics';
import {publicOrigin} from '../../../../packages/platform/site';

// Only pages meant for visitors. Empty until the site has a public https address.
export default function sitemap():MetadataRoute.Sitemap{
  const origin=publicOrigin();
  if(!origin)return [];
  return [...['/','/create','/inspiration','/kit','/mcp','/pricing','/docs','/stats','/changelog','/about-posts','/privacy',...TOPICS.map(topicPath),...BRANDS.map(b=>brandPath(b.name))].map(path=>({url:origin+path})),...PICTURED.map(r=>({url:`${origin}/post/${r.id}`,lastModified:r.date}))];
}
