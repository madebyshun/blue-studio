import type {MetadataRoute} from 'next';
import {publicOrigin} from '../../../../packages/platform/site';

export default function robots():MetadataRoute.Robots{
  const origin=publicOrigin();
  return {rules:{userAgent:'*',allow:'/',disallow:['/api/','/account','/sign-in','/oauth/','/upload/','/studio','/tools','/guide','/agents']},...(origin?{sitemap:origin+'/sitemap.xml'}:{})};
}
