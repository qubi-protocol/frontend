import type { Metadata } from 'next';
import { ActionLink, PageFrame, PageIntro } from '@/components/site';
import { DeliveryLab } from '@/components/delivery-lab';
import { Card, CardContent } from '@/components/ui/card';

export const metadata: Metadata = {
  title: 'The midnight transmission',
  description: 'Fly a private settlement export through an untrusted relay and run the published qubi SDK on synthetic data.',
};

function RecordedEvidence() {
  return (
    <div className="mt-4 grid min-w-0 gap-4 md:grid-cols-[1.2fr_.8fr]">
      <Card className="min-w-0"><CardContent>
        <h3 className="text-lg font-semibold">Recorded paired measurements</h3>
        <p className="mt-2 text-sm text-muted-foreground">Both arms compiled to the same guest and proved the same private delivery.</p>
        <div className="table-wrap">
          <table>
            <caption className="sr-only">V14 metrics for generic and qubi proof compilers</caption>
            <thead><tr><th scope="col">Metric</th><th scope="col">Generic</th><th scope="col">qubi</th></tr></thead>
            <tbody>
              <tr><th scope="row">Guest cycles</th><td>2,130,095</td><td>2,130,095</td></tr>
              <tr><th scope="row">Receipt bytes</th><td>3,051,165</td><td>3,051,165</td></tr>
              <tr><th scope="row">Native verification</th><td>307.6 ms</td><td>305.7 ms</td></tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">These timings came from two runs of the same guest image.</p>
      </CardContent></Card>
      <Card><CardContent>
        <h3 className="text-lg font-semibold">What the evidence establishes</h3>
        <p className="mt-2 text-sm text-muted-foreground">Two native receipts verified for their exact delivery. The verifier rejected both for the other valid slot.</p>
        <h4 className="mt-4 text-sm font-semibold text-amber-200">Open research</h4>
        <p className="mt-2 text-sm text-muted-foreground">The exact verifier still needs a concrete quantum soundness bound and a transcript privacy argument. The shared circuit had the same cost as the matched generic compiler.</p>
        <a className="text-link" href="/evidence/v14-report.json">Read the raw V14 report <span aria-hidden="true">↗</span></a>
      </CardContent></Card>
    </div>
  );
}

export default function DemoPage() {
  return (
    <PageFrame page="/demo/">
      <PageIntro label="Interactive mission" title="The midnight transmission" description="You have two private files to deliver through a relay anyone can watch. Get them to the approved crew with every byte intact.">
        <ActionLink href="#mission">Take the controls <span aria-hidden="true">↓</span></ActionLink>
        <ActionLink href="#evidence" secondary>Open receipt checks</ActionLink>
      </PageIntro>
      <DeliveryLab><RecordedEvidence /></DeliveryLab>
      <noscript><p className="noscript">Enable JavaScript to run the walkthrough and the live checks. The recorded proof measurements and project links remain available.</p></noscript>
    </PageFrame>
  );
}
