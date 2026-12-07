import Image from 'next/image';
import Link from 'next/link';
import { ActionLink, PageFrame } from '@/components/site';
import { Card, CardContent } from '@/components/ui/card';

export default function Home() {
  return (
    <PageFrame page="/">
      <section className="hero container" aria-labelledby="hero-title">
        <div>
          <p className="eyebrow"><span className="tiny-dot" aria-hidden="true" />Post-quantum delivery research</p>
          <h1 id="hero-title">Private files.<br /><span className="hero-accent">Public routes.</span></h1>
          <p className="lede">Send a private file through a relay anyone can watch. Explore what someone could intercept, then run qubi to see what the recipient can recover.</p>
          <div className="hero-actions">
            <ActionLink href="/demo/#mission">Launch the mission <span aria-hidden="true">↗</span></ActionLink>
            <ActionLink href="/developers/#architecture" secondary>Explore integration</ActionLink>
          </div>
        </div>
        <figure className="hero-artboard isolate">
          <div className="diagram-grid" aria-hidden="true" />
          <div className="signal-orbit" aria-hidden="true" />
          <Image unoptimized preload src="/assets/qubi-logo.png" alt="Cyan ribbon Q, the qubi logo" width={1254} height={1254} />
        </figure>
      </section>

      <section className="evidence-banner container" aria-labelledby="evidence-counts">
        <div>
          <p className="eyebrow">Recorded research</p>
          <h2 id="evidence-counts">qubi has logged over <strong>1.06 billion VM cycles</strong>, <strong>1,200+ recorded checks and model cases</strong>, and <strong>22 verified proof receipts</strong>.</h2>
          <p>VM cycles measure classical guest execution. The check count includes model cases.</p>
        </div>
        <Link className="text-link" href="/demo/#evidence">Inspect the evidence <span aria-hidden="true">↗</span></Link>
      </section>

      <section className="section container" aria-labelledby="paths-title">
        <div className="section-heading"><h2 id="paths-title">Follow the file</h2></div>
        <div className="grid gap-4 md:grid-cols-2">
          <Card><CardContent><h3 className="text-xl font-semibold">Fly the delivery</h3><p className="mt-2 text-muted-foreground">Watch an approved settlement file pass a listening post. Run the live SDK to check that the intended recipients get the original bytes.</p><Link className="text-link" href="/demo/#mission">Take the controls <span aria-hidden="true">→</span></Link></CardContent></Card>
          <Card><CardContent><h3 className="text-xl font-semibold">Use qubi in your workflow</h3><p className="mt-2 text-muted-foreground">Choose where to seal your files, then try the same flow from a terminal or bring the SDK into your Node app.</p><Link className="text-link" href="/developers/">Open the developer guide <span aria-hidden="true">→</span></Link></CardContent></Card>
        </div>
      </section>
    </PageFrame>
  );
}
