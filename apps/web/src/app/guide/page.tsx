import type {Metadata} from 'next';
import Link from 'next/link';
import InfoPage from '../../components/InfoPage';

export const metadata:Metadata={
  title:'Studio guide — Blue Studio',
  description:'From a first brief and taste preset to images, 3-step video direction, and an export-ready creative pack.'
};

export default function Guide(){
  return (
    <InfoPage
      eyebrow="BLUE STUDIO GUIDE"
      title="Your private blue room for design, art, and motion."
      intro="A calm workspace to think, research, and direct visuals without AI slop. Pick a format, choose a taste preset, generate variants, and assemble short films."
    >
      <section>
        <h2>Start with a format and a taste preset.</h2>
        <p>Open a project and choose a creative mode (Web, Marketing, App UI, Art &amp; Poster, or Short Film) paired with a curated Taste Preset such as Swiss, Editorial, Brutalist, Luxury, or Cobalt Room. You can refine the brief at any time.</p>
        <p>Need a starting point? <Link href="/studio?demo=1">Explore the launch demo</Link> to inspect real images, versions, scenes, and a 15-second film produced in Blue Studio. Importing the demo never starts a paid AI request.</p>
      </section>
      <section>
        <h2>Generate variants. Keep your originals.</h2>
        <p>Use the floating prompt dock to generate 1 to 4 variants in one pass, or click <strong>Use as reference</strong> on any asset to iterate locally with Edit. Your original stays linked to every new version.</p>
        <p>Before any paid generation, Blue Studio shows the selected Venice model and conservative budget reservation. Approve when ready. Uncertain outcomes stay protected until reconciled rather than blindly retrying.</p>
      </section>
      <section>
        <h2>Direct short films in 3 steps.</h2>
        <p>In Storyboard, follow the 3-step Video Director flow: (1) assign a First Frame (and optional Last Frame anchor) plus camera movement, (2) review shots and quotes, and (3) animate through Venice and render a deterministic H.264 MP4 locally with exact captions.</p>
      </section>
      <section>
        <h2>Export your pack.</h2>
        <p>Use Render film for a finished MP4, or Export pack for a ZIP containing your brief, directions, storyboard, copy, images, and videos. Watch the save indicator and wait for “Saved locally” before closing your browser.</p>
      </section>
      <section>
        <h2>About this local preview.</h2>
        <p>This alpha runs locally on your machine. Projects remain private to your local browser workspace. All generative AI is routed through Venice and privacy depends on the selected model. <Link href="/privacy">Read how your data is handled.</Link></p>
      </section>
    </InfoPage>
  );
}
