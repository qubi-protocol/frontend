import type { Metadata } from 'next';
import { ActionLink, PageFrame, PageIntro } from '@/components/site';
import { Card, CardContent } from '@/components/ui/card';
import { IntegrationJourney } from '@/integration-journey';
import { fixtureId, verifierId } from '@/lib/evidence';

export const metadata: Metadata = { title: 'SDK and CLI for developers', description: 'Choose how to integrate qubi with file storage, an API, or file transfer. Try the Node.js SDK or qubi CLI.' };

const sdkImport = `import { keygen } from '@qubi-protocol/sdk';

const owner = keygen('authority');
const recipient = keygen('recipient');`;
const quickTest = `npx --package @qubi-protocol/sdk@0.1.2 qubi --help
npx --package @qubi-protocol/sdk@0.1.2 qubi demo`;

export default function DevelopersPage() {
  return (
    <PageFrame page="/developers/">
      <PageIntro label="Integration guide" title="Bring qubi into your workflow" description="Choose how your team sends files, then see where to add approval, sealing, and recovery.">
        <ActionLink href="#architecture">Plan your integration <span aria-hidden="true">↓</span></ActionLink>
        <ActionLink href="https://www.npmjs.com/package/@qubi-protocol/sdk" secondary>SDK on npm <span aria-hidden="true">↗</span></ActionLink>
      </PageIntro>
      <section className="section container" id="architecture" aria-label="Integration journey">
        <IntegrationJourney />
      </section>
      <section className="section container" id="quickstart" aria-labelledby="quickstart-title">
        <div className="section-heading">
          <div><p className="eyebrow">Node.js 26 · ESM</p><h2 id="quickstart-title">SDK and CLI</h2><p>The npm package includes the SDK and the <code>qubi</code> command.</p></div>
        </div>
        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          <Card className="min-w-0"><CardContent className="code-card">
            <h3 className="text-lg font-semibold">Install and import</h3>
            <pre><code>npm install @qubi-protocol/sdk@0.1.2</code></pre>
            <pre><code>{sdkImport}</code></pre>
            <p className="text-sm text-muted-foreground">The owner signs approvals. The recipient’s public key is used to seal its recovery route.</p>
          </CardContent></Card>
          <Card className="min-w-0"><CardContent className="code-card">
            <h3 className="text-lg font-semibold">Run the command line</h3>
            <pre><code>{quickTest}</code></pre>
            <p className="text-sm text-muted-foreground">From the source checkout, <code>npm run qubi -- demo</code> runs the same example.</p>
            <a className="text-link" href="https://github.com/qubi-protocol/protocol/blob/main/docs/CLI.md">CLI commands and configuration <span aria-hidden="true">↗</span></a>
          </CardContent></Card>
        </div>
        <div className="architecture-note mt-4"><span>Application scope</span><p>qubi protects the data it seals. Your SSH sessions, TLS handshakes, and wallet signatures have their own cryptographic settings.</p></div>
        <details className="technical-details">
          <summary>Pinned V14 proof profile</summary>
          <p>The public verifier authenticates ML-DSA-65 records and reconstructs the exact journal from the approval, ML-KEM-768 capsule, AES key wrap, authenticated body, and public key preprocessing. The pinned RISC Zero 3.1.0 verifier checks a composite STARK receipt for the specified guest image and journal digest.</p>
          <dl><dt>Guest image</dt><dd><code>{fixtureId}</code></dd><dt>Verifier parameters</dt><dd><code>{verifierId}</code></dd></dl>
          <a className="text-link" href="https://dev.risczero.com/api/security-model">RISC Zero security model <span aria-hidden="true">↗</span></a>
        </details>
      </section>
    </PageFrame>
  );
}
