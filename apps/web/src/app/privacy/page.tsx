import type {Metadata} from 'next';
import InfoPage from '../../components/InfoPage';

export const metadata:Metadata={
  title:'Privacy & your data — Blue Studio',
  description:'How the Blue Studio local preview stores projects and routes creative generation through Venice.'
};

export default function Privacy(){
  return (
    <InfoPage
      eyebrow="PRIVACY & YOUR DATA"
      title="A quiet room where you know where your work goes."
      intro="This page describes the current Blue Studio local preview accurately — separate from any future hosted cloud release."
    >
      <section>
        <h2>Your local workspace.</h2>
        <p>Your project brief, conversations, directions, storyboard, and media are stored locally on the computer running Blue Studio. A browser cookie identifies your local workspace; it is not a cloud account, and clearing that cookie can disconnect your browser from local projects.</p>
        <p>Blue Studio does not automatically publish your work or add it to a public gallery. Showcase artwork on the landing page is curated example media, never a user feed.</p>
      </section>
      <section>
        <h2>AI processing through Venice.</h2>
        <p>When you approve an AI task, Blue Studio sends the relevant prompt, project context, and any selected reference image to Venice. Your selected model and its reported privacy tier are visible before you approve. Image and video generation are not claimed to be end-to-end encrypted.</p>
        <p>Venice’s request handling is documented in the <a href="https://docs.venice.ai/overview/privacy" target="_blank" rel="noreferrer">Venice privacy documentation</a>, which is separate from how Blue Studio stores files locally.</p>
      </section>
      <section>
        <h2>Keys and generation caps.</h2>
        <p>Your Venice API key stays server-side in <code>.env.local</code> and is never sent to the browser. Blue Studio maintains a local budget ledger to enforce generation caps; displayed reservations are conservative caps, not final provider invoices.</p>
      </section>
      <section>
        <h2>Deleting a project.</h2>
        <p>Use Delete project in the Brief tab to remove active local records and media. Active or uncertain jobs must be resolved first. The budget ledger retains job identifiers and protected reserves so deletion cannot reset test spend limits.</p>
      </section>
      <section>
        <h2>Before public launch.</h2>
        <p>A hosted release at <code>tryblue.studio</code> will require production authentication, private cloud object storage with expiring signed URLs, distributed worker queues, billing, and reviewed legal terms.</p>
        <p className="info-note">Last updated December 6, 2026. Factual description of the local preview’s data handling.</p>
      </section>
    </InfoPage>
  );
}
