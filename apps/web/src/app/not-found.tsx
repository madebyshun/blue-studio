import type {Metadata} from 'next';
import Link from 'next/link';
import InfoPage from '../components/InfoPage';

export const metadata:Metadata={title:'Page not found — Blew'};
export default function NotFound(){
  return <InfoPage title="This page isn’t here" intro="The link may be old, or the post may have left the wall.">
    <section><p><Link className="ag-btn" href="/">Go to the front page</Link></p></section>
  </InfoPage>;
}
