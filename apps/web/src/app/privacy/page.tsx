import type {Metadata} from 'next';
import Link from 'next/link';
import {methods} from '../../../../../packages/platform/payments';
import InfoPage from '../../components/InfoPage';

// What it says about cards follows the server's settings, so it is read when the page is opened and not when the site is built.
export const dynamic='force-dynamic';
export const metadata:Metadata={
  title:'Privacy — Blew',
  description:'What Blew stores, what goes to Venice, and how to delete it.'
};

export default function Privacy(){
  return <InfoPage title="Privacy" intro="What we store, what leaves Blew, and how to delete it. This describes Blew as it runs today.">
    <section>
      <h2>Your account</h2>
      <p>We store your email, the apps you connected, your credit use, and the posts, photos, images and videos you make. Sign-in codes, tokens and keys are stored only as hashes.</p>
      <p>Create is opening in small groups. If you join its list, we keep your email and the time you joined, as an account with no credits yet. We send one email to say your credits are ready, and no newsletter. Deleting the account takes you off the list.</p>
      <p>Your files are never published or shown to anyone else. File links we give your assistant stop working after 15 minutes. If you ask for a longer one, it lasts at most 24 hours, and deleting the file ends it at once. Your assistant’s own data policy covers the chat.</p>
    </section>
    <section>
      <h2>What goes to Venice</h2>
      <p>When you approve an image, edit or video, your prompt and the picture you chose are sent to Venice. The price shows the model and its reported privacy level before you approve. Images and video are not end-to-end encrypted.</p>
      <p>When you press “Write it with Venice” or “Draft my brand with Venice”, or your assistant calls draft_post, draft_brand or find_references with a brief, the sentence you typed and your brand name are sent to a Venice text model. Blew keeps a count of the tokens used, not the sentence.</p>
      <p>Removing a background or enlarging a picture sends that picture to Venice in the same way.</p>
      <h2>When you buy credits</h2>
      <p>You pay in USDC on Base from your own wallet, and only your wallet can send it. The payment is a public transaction: anyone can see the sending address, the amount and the time. Blew reads Base to find it, keeps the transaction hash and the amount, and does not ask for or store your wallet’s keys. Your wallet company’s own policy covers the wallet.</p>
      {methods().card&&<p>Card payments happen on the page of <a href="https://polar.sh/legal/privacy-policy" target="_blank" rel="noreferrer">Polar</a>, which sells the credits to you and is the name on your receipt. Blew sends Polar the pack you chose, your account number on Blew and your IP address, which Polar uses to work out sales tax. Polar asks you for the rest. Blew never sees your card number; it receives a signed note that says which pack was paid or refunded, and keeps the amount, the date and Polar’s reference.</p>}
      <p>Posts you write yourself are drawn by Blew and don’t go to Venice. Read <a href="https://docs.venice.ai/overview/privacy" target="_blank" rel="noreferrer">how Venice handles requests</a>.</p>
    </section>
    <section>
      <h2>Real posts on the home page</h2>
      <p>The pictures belong to the people who posted them. Your browser loads them straight from X, so X can see your IP address. A clip plays in X’s own player, and only after you press play. We ask X not to use the visit for personalization. We keep links and our own notes, not copies. <Link href="/about-posts">About the posts</Link> says how to have one taken down.</p>
    </section>
    <section>
      <h2>Counting visits</h2>
      <p>Blew counts how many times a few steps happen each day: opening the site, the wall, a post or Create, saving a graphic, asking Venice to write, asking for a sign-in code, a new account, and an approved picture. It also counts how many visits came from a link on X or on Instagram. Each is one number per day. No cookie, address, account or page is kept with it, so it cannot say who did what.</p>
      <p>A mark in your browser’s session storage keeps a reload from counting twice; it never leaves your browser. Browsers that send Do Not Track or Global Privacy Control are not counted.</p>
      <p>Blew also uses Vercel Web Analytics, from the company that hosts this site, to see which pages are opened, from which site, and from what kind of device and country. It sets no cookie. We send it the page’s path only: anything after the question mark, such as a prompt or a search, is removed first. Your account, sign-in and upload pages are never reported, and it stays off for browsers that send Do Not Track or Global Privacy Control.</p>
    </section>
    <section>
      <h2>What you make in your browser</h2>
      <p>The name and color you type stay in your browser. Posts, logos, profile pictures and covers are drawn there, and nothing is uploaded.</p>
    </section>
    <section>
      <h2>Deleting your data</h2>
      <p>Delete single files or the whole account on your <Link href="/account">account page</Link>. After that we keep a hash of your email, so a trial can’t be claimed twice, and a record of used credits without your name. Venice may keep generated media under its own policy.</p>
    </section>
    <section>
      <h2>The local workspace</h2>
      <p>Projects made in the Studio workspace stay on the computer that runs it. A browser cookie identifies them, so clearing cookies can disconnect you from a project. Delete project removes its records and media.</p>
    </section>
    <section><p>Last updated December 15, 2026.</p></section>
  </InfoPage>;
}
