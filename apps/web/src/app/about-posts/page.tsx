import type {Metadata} from 'next';
import Link from 'next/link';
import {BRANDS,PICTURED} from '../../../../../packages/agents/references';
import InfoPage from '../../components/InfoPage';

export const metadata:Metadata={
  title:'About the posts — Blew',
  description:'Whose the posts on the Inspiration wall are, what Blew keeps of them, and how to have one taken down.'
};
// The contact address is set on the server, so it is read when the page is asked for, not when the site is built.
export const dynamic='force-dynamic';
const contact=()=>{const e=(process.env.BLUE_STUDIO_CONTACT_EMAIL??'').trim();return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(e)?e:undefined;};

export default function AboutPosts(){
  const mail=contact();
  return <InfoPage title="About the posts" intro="The Inspiration wall shows real posts from X as study material. This page says whose they are, what we keep, and how to have one taken down.">
    <section>
      <h2>What the wall is</h2>
      <p>Each tile is a public post by the team named on it: a launch, a funding round, a hire, a new look. We choose every post ourselves and add a short note on what is on screen and what is worth borrowing. Today the wall has {PICTURED.length} posts from {BRANDS.length} teams. See it on <Link href="/inspiration">Inspiration</Link>.</p>
    </section>
    <section>
      <h2>Whose they are</h2>
      <p>The posts, pictures, clips, names and logos belong to the people who posted them. Blew keeps a link to the post, the name and handle of its author, its date, and our own notes. We don’t keep copies of the pictures or clips: your browser loads them from X, and a clip plays in X’s own player. Every post page links to the original.</p>
    </section>
    <section>
      <h2>Not an endorsement</h2>
      <p>A team being on the wall says nothing about whether it uses Blew, works with Blew or approves of it. The notes are our own reading of a post, not the author’s words.</p>
    </section>
    <section>
      <h2>What remaking means</h2>
      <p>When you make a post from one on the wall, Blew starts from a layout of the same kind with placeholder words. It does not copy the post’s words, artwork or logo, and assistants connected to Blew are told to borrow the structure only. What you publish is yours to check.</p>
    </section>
    <section>
      <h2>Taking a post down</h2>
      {mail?<p>If a post is yours or your team’s and you would rather it wasn’t here, write to <a href={'mailto:'+mail}>{mail}</a> with its link. We will remove it, and you don’t need to give a reason.</p>
        :<p>If a post is yours or your team’s and you would rather it wasn’t here, we will remove it, and you don’t need to give a reason. The address to write to is listed here once Blew is open to the public.</p>}
      <p>A post that is deleted or made private on X stops showing by itself, because the picture was never copied.</p>
    </section>
    <section><p>See also <Link href="/privacy">Privacy</Link>. Last updated December 14, 2026.</p></section>
  </InfoPage>;
}
