import type {Metadata} from 'next';
import Link from 'next/link';
import {LAYOUTS} from '../../../../../packages/agents/posts';
import {PICTURED} from '../../../../../packages/agents/references';
import InfoPage from '../../components/InfoPage';

export const metadata:Metadata={
  title:'What’s new — Blew',
  description:'What changed in Blew, newest first.'
};
// Written by hand when something ships. Counts come from the code, so they cannot go stale.
export default function Changelog(){
  return <InfoPage title="What’s new" intro="What changed, newest first. Blew is still being built, so things move every week.">
    <section>
      <h2>December 16, 2026</h2>
      <p><b>A page for prices.</b> <Link href="/pricing">Pricing</Link> says what is free, what one run of each model costs in credits and in money, and how many pictures, edits or clips a pack makes. The prices are read from the same list the tools use.</p>
      <p><b>Paying in USDC comes first.</b> When buying opens, you pay from your own wallet on Base: press one button, agree in the wallet, and the credits are added about ten seconds later. Sending it by hand works too. Cards come later.</p>
      <h2>December 15, 2026</h2>
      <p><b>Make it yours matches the post beside it.</b> We put all 315 posts on the wall next to the version you can edit and corrected each one. It now opens on the background of the original, in its shape, with the words on the same side, and it keeps that background’s depth when you use your own color. You can also choose the background yourself, and save 16:9 and 4:5 besides wide, square and story.</p>
      <p><b>Letters that look the same everywhere.</b> The words in PNG files and previews are now drawn from letter shapes that come with Blew, instead of whatever fonts a computer has. SVG files stay editable, word by word. If a post uses writing Blew cannot draw in a PNG yet, your assistant is told.</p>
      <p><b>A standard for the wall.</b> Every picture was measured and looked at again: size, shape, number of colors, clutter, and whether it reads on a phone. Photos, portraits, webinar cards and busy screenshots are gone. What stays is words, numbers, shapes, charts, logos and pieces of an interface, from AI, crypto and technology brands, with five posts per brand at most.</p>
      <p><b>Browse by how a post looks.</b> <Link href="/inspiration">Inspiration</Link> can now be sorted into eight looks, from type only to infographics, next to the topics. Every post page shows others that look like it. Posts also start higher up the page, and a phone shows two columns.</p>
      <p><b>What the posts have in common.</b> The <Link href="/inspiration/funding">funding</Link>, <Link href="/inspiration/ui-ux">interface</Link> and <Link href="/inspiration/hiring">hiring</Link> pages now open with the patterns we counted: how each one is built, and which teams used it.</p>
      <p><b>Links that show what is inside.</b> When you share a post, a brand or a topic, the preview now carries the note on what to borrow from it, instead of the same picture every time.</p>
      <p><b>Blew has an address.</b> The site now lives at useblew.xyz. Older links lead there.</p>
      <p><b>Create has a page of its own while it opens.</b> Create is a set of AI creative tools that run on models served by Venice: make, change, animate, cut out and enlarge. It is opening in small groups, and its <Link href="/create">page</Link> shows a real result from each tool, what it cost and which models are switched on. Joining the list takes an email and nothing else.</p>
      <p><b>UI and UX, and 46 more brands.</b> The wall has a new topic for posts that show an <Link href="/inspiration/ui-ux">interface</Link>: one screen, one button, one small change. Airbnb, Klarna and others joined, each post with a note on what to borrow.</p>
      <p><b>A page for every topic and every brand.</b> Launches, funding, hiring and the other topics each have a page of their own, and so does every brand on the wall, with all of its posts and a note on what to borrow from each. The footer now lists every page.</p>
      <p><b>Models on the front page.</b> The list of models and what they cost is now a section of the front page, so the separate Models page is gone. Its old address leads there.</p>
      <h2>December 14, 2026</h2>
      <p><b>A calmer look.</b> Every page now uses one quiet set of colors: warm near-black in dark mode, warm white in light mode. Buttons are rounded and plain, and blue is kept for links and small labels.</p>
      <p><b>A new front page.</b> The front page now says what Blew is for: making posts like the teams you follow, with your name on them. It shows what the models cost, how a real post becomes yours, the price check before anything runs, and an example conversation with an assistant. The wall itself, with search and filters, is under <Link href="/inspiration">Inspiration</Link>.</p>
      <p><b>Opening in small groups.</b> Blew can now take sign-ups before it opens. You join a list with your email, keep making posts, logos and brand kits for free, and get one email when your credits for pictures are ready.</p>
      <p><b>About the posts.</b> A new <Link href="/about-posts">page</Link> says whose the posts on the wall are, what Blew keeps of them, and how to have one taken down.</p>
      <p><b>Light and dark, everywhere.</b> Every page now comes in both. They follow your system setting, and the sun or moon in the top bar switches and remembers your choice.</p>
      <p><b>A calmer Create page.</b> While a picture is being made you see a frame in its shape, the seconds, and a Stop button. If you leave and come back, the page picks the picture up again. A price always matches what is typed now, and Cmd or Ctrl + Enter asks for it.</p>
      <p><b>Easier to get around.</b> On a phone the top bar shows every page. Inspiration keeps your search and filters when you open a post and come back, and you can share a filtered view by its address. Buttons and links are easier to tap, and there is a “Skip to content” link for keyboards.</p>
      <p><b>Safer deleting.</b> Deleting a file asks once more before it is gone for good, and the account page shows your newest files first with the rest one tap away.</p>
      <p><b>Five more shapes.</b> Besides wide, square and story, a picture can now be portrait 4:5, photo 3:2, poster 2:3, print 3:4 or cinema 21:9, on every image model switched on here. An edit now keeps the shape of the picture it started from.</p>
      <p><b>Fewer steps for your assistant.</b> Approving a price can now wait for the picture and hand it over in the same reply. A creation that has not started can be cancelled and its credits come back.</p>
      <p><b>Leave things out, repeat a picture.</b> Say what must not appear in a picture, on the Create page or from your assistant. A seed lets your assistant keep a picture you like and change one detail.</p>
      <p><b>Links that last longer.</b> File links still end after 15 minutes unless you ask; your assistant can now ask for up to a day.</p>
      <p><b>Easier to connect.</b> Apps that publish their own client document sign in without registering first. The install script now covers eight coding agents, and apps that show prompts get five ready-made starts.</p>
      <p><b>Blue Studio is now Blew.</b> Same product, shorter name. If you added the MCP server under the old name it keeps working.</p>
      <p><b>Clips that move.</b> A clip now starts from your picture and lets the camera travel, and the Animate tab has four camera moves to start from.</p>
      <p><b>Bring a picture in by link.</b> Your assistant can fetch a public picture straight into your account, and can read a short guide before it writes a prompt.</p>
      <p><b>A hand-drawn logo.</b> The tile and its asterisk are now drawn with a marker, and so is the name.</p>
      <p><b>Animate a picture.</b> The Create page can turn any of your pictures into a five second clip, with the price shown first.</p>
      <p><b>Cut out a subject.</b> Remove the background of any picture on the Create page or from your assistant, and get a PNG you can place on anything.</p>
      <p><b>Buy credits.</b> The account page can sell credit packs by card or in USDC on Base. It opens when payments are switched on for this server.</p>
      <p><b>Enlarge a picture.</b> Make any picture two or four times larger on the Create page or from your assistant, with the price shown first.</p>
      <p><b>API and stats.</b> <Link href="/docs">Call Blew from your own code</Link> with a personal key, and <Link href="/stats">see what has run on Venice</Link>, by day and by model.</p>
      <p><b>Create.</b> Make a picture or change one thing in a photo, right on the site. Pick a model served by Venice, see the price, then run it. <Link href="/create">Open Create</Link>.</p>
      <p><b>Models.</b> Every model Venice serves, with its price and privacy level, and which ones run here today. <Link href="/#models">Browse models</Link>.</p>
      <p><b>A new front page.</b> Blew now opens on making and editing pictures. The wall of real posts moved to <Link href="/inspiration">Inspiration</Link>.</p>
      <p><b>Draft a brand with Venice.</b> On the brand kit page, say what you do in a sentence. A Venice text model writes your one line and picks a symbol, letters, cover and color to start from.</p>
      <p><b>More image models can be switched on.</b> Blew now sizes pictures the way each Venice model expects, and can price models that charge by resolution.</p>
      <p><b>Let Venice write it.</b> Type one sentence of news on any post page and a Venice text model writes the post in that structure. It may only use the facts and numbers you typed.</p>
      <p><b>What runs on Venice, counted.</b> Tokens, images, edits and clips this server has run on Venice are shown on the home page and the MCP page.</p>
      <p><b>Pick a model.</b> Your assistant can search Venice’s live model catalog with prices and privacy levels, and choose among the models switched on here. <Link href="/mcp">See the new setup steps</Link>.</p>
      <p><b>Start from a brand you like.</b> The brand kit shows the profile pictures of every brand on the wall. Pick one to borrow a color and try your brand on its posts.</p>
      <p><b>Brand kit.</b> Type a name and get a logo, a brand board, a profile picture and an X cover. Save them one by one or as a zip. <Link href="/kit">Open the brand kit</Link>.</p>
      <p><b>Your logo on every post.</b> Choose a logo once, and posts carry it at the top.</p>
      <p><b>{PICTURED.length} real posts, each on its own page.</b> Every page says why the post works, links similar posts by look, and has a prompt to hand to your assistant.</p>
      <p><b>{LAYOUTS.length} post layouts, matched to the wall.</b> Make it yours now opens on the layout and the shape of the post beside it. New: an input box, a product window, a command line, cards, steps with arrows, a bar chart, two names on one line, your name or app icon alone, one quiet line, a soft gradient, a planet edge, a field of dots and a pile of slabs.</p>
      <p><b>Your brand as rules for a coding agent.</b> The brand kit now includes a DESIGN.md, tokens and a stylesheet, so the site your agent builds matches your logo.</p>
      <p><b>Open in Claude or ChatGPT.</b> Every post page can open your assistant with the remake prompt already written.</p>
      <p><b>For assistants.</b> A brand-kit skill, a check that your color stands apart from competitors, and a guard that stops sample words reaching a finished post.</p>
    </section>
    <section>
      <h2>December 13, 2026</h2>
      <p><b>Connect your assistant.</b> Claude, ChatGPT, Codex and Cursor can sign in, search real posts, draw posts with exact words, and make images and video with Venice after showing a price. <Link href="/mcp">See how to connect</Link>.</p>
    </section>
    <section>
      <h2>December 4, 2026</h2>
      <p><b>Blew starts.</b> An image, video and chat studio rebuilt on Venice.</p>
    </section>
  </InfoPage>;
}
