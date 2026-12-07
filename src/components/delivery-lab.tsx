'use client';

import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode, type Ref } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DeliveryMission } from '@/mission';
import { connect, modeLabels, runDemo, statusSymbols, verifyInBrowser, verifyViaService, type Check, type Connection, type Fingerprints, type SdkRun, type Selection } from '@/lib/evidence';

type Trace = {
  badge: string;
  message: string;
  busy?: boolean;
  tone?: 'pass' | 'mismatch' | 'error';
  checks?: Check[];
  fingerprints?: Fingerprints;
};

const initialProof: Trace = { badge: 'Ready', message: 'The browser can compare the public statement. Native STARK results come from the archived replay.' };
const pendingSdk: Check = { label: 'Run the synthetic export', status: 'running', mode: 'live' };
const pendingVerification: Check = { label: 'Request public checks', status: 'running', mode: 'live' };

function revealOutput(button: HTMLButtonElement | null, output: HTMLDivElement | null) {
  if (!button || !output) return;
  const control = button.getBoundingClientRect();
  const panel = output.getBoundingClientRect();
  if (control.top < window.innerHeight && panel.top >= control.bottom && panel.top + 120 > window.innerHeight) {
    output.scrollIntoView({ block: 'start' });
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'The check could not be completed.';
}

function Hashes({ values }: { values: Fingerprints }) {
  const fields = [
    ['Delivery journal SHA-256', values.deliveryJournalSha256],
    ['Receipt journal SHA-256', values.receiptJournalSha256],
    ['Serialized receipt SHA-256', values.receiptSha256],
  ].filter(([, value]) => value);
  if (!fields.length) return null;
  return (
    <details className="trace-details" id="verify-details">
      <summary>Statement and receipt fingerprints</summary>
      <dl id="verify-hashes">
        {fields.map(([label, digest]) => <Fragment key={label}><dt>{label}</dt><dd><code>{digest}</code></dd></Fragment>)}
      </dl>
    </details>
  );
}

function TracePanel({ type, trace, panel }: { type: 'demo' | 'verify'; trace: Trace; panel: Ref<HTMLDivElement> }) {
  const title = type === 'demo' ? 'SDK trace' : 'Public check';
  const progress = trace.checks?.filter(({ status }) => status !== 'running').length ?? 0;
  return (
    <div className="workbench-output" id={`${type}-output`} ref={panel} aria-busy={trace.busy ?? false}>
      <div className="output-heading"><h3>{title}</h3><Badge variant="outline" className="output-badge" id={`${type}-badge`} data-tone={trace.tone}>{trace.badge}</Badge></div>
      <progress id={`${type}-progress`} aria-label={`${title} progress`} value={progress} max={Math.max(progress, type === 'demo' ? 5 : 4)} />
      <p className="output-summary" id={`${type}-summary`} role="status">{trace.message}</p>
      <ol className="trace" id={`${type}-trace`} aria-label={`${title} checks`}>
        {trace.checks?.map(({ label, status, mode, detail }) => (
          <li key={label} data-status={status}>
            <span className="trace-symbol" aria-hidden="true">{statusSymbols[status]}</span>
            <div><span className="sr-only">{status}. </span>{label}{detail && <small>{detail}</small>}</div>
            <Badge variant="outline" className="trace-mode">{modeLabels[mode]}</Badge>
          </li>
        ))}
      </ol>
      {trace.fingerprints && <Hashes values={trace.fingerprints} />}
    </div>
  );
}

export function DeliveryLab({ children }: { children: ReactNode }) {
  const [connection, setConnection] = useState<Connection | null>();
  const [sdk, setSdk] = useState<SdkRun>({ state: 'idle' });
  const [proof, setProof] = useState<Trace>(initialProof);
  const pendingConnection = useRef<Promise<Connection | null> | null>(null);
  const liveInFlight = useRef(false);
  const proofInFlight = useRef(false);
  const demoButton = useRef<HTMLButtonElement>(null);
  const verifyButton = useRef<HTMLButtonElement>(null);
  const demoPanel = useRef<HTMLDivElement>(null);
  const verifyPanel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    pendingConnection.current ??= connect();
    pendingConnection.current.then((current) => { if (active) setConnection(current); });
    return () => { active = false; };
  }, []);

  async function runLive(scroll: boolean) {
    if (liveInFlight.current) return;
    liveInFlight.current = true;
    setSdk({ state: 'running', message: 'Requesting the SDK trace from the service.' });
    if (scroll) revealOutput(demoButton.current, demoPanel.current);
    try {
      let current = connection ?? await pendingConnection.current;
      if (!current?.sdkLive) {
        current = await connect();
        setConnection(current);
      }
      if (!current?.sdkLive) {
        setSdk({ state: 'error', message: 'The live API is unavailable. Try again or inspect the saved receipt checks below.' });
        return;
      }
      setSdk({ state: 'running', checks: [pendingSdk], message: 'Requesting the SDK trace from the service.' });
      setSdk(await runDemo(current));
    } catch (error) {
      setSdk({ state: 'error', message: errorMessage(error) });
    } finally {
      liveInFlight.current = false;
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (proofInFlight.current) return;
    const data = new FormData(event.currentTarget);
    const delivery = data.get('delivery');
    const receipt = data.get('receipt');
    if ((delivery !== 'primary' && delivery !== 'alternate') || (receipt !== 'generic' && receipt !== 'grouped')) return;
    const selection: Selection = { delivery, receipt };
    proofInFlight.current = true;
    setProof({ badge: 'Running', busy: true, message: 'Checking the selected receipt and delivery.' });
    revealOutput(verifyButton.current, verifyPanel.current);
    try {
      const current = connection ?? await pendingConnection.current;
      let finished;
      let steps: Check[] = [];
      let remote = false;
      if (current?.proofProfile) {
        try {
          setProof((view) => ({ ...view, checks: [pendingVerification] }));
          finished = await verifyViaService(current, selection);
          steps = finished.checks;
          remote = true;
        } catch {
          setProof((view) => ({ ...view, checks: [], message: 'The service check was unavailable. Comparing locally using the archive.' }));
        }
      }
      finished ??= await verifyInBrowser(selection, (check) => {
        steps = [...steps, check];
        setProof((view) => ({ ...view, checks: steps }));
      });
      const { accepted, fingerprints } = finished;
      const binding = accepted ? 'The receipt belongs to this delivery.' : 'The receipt belongs to the primary slot. The selected delivery is different.';
      const source = remote ? 'The service checked the public input and reports the archived native result.' : 'The browser compared a pinned fingerprint. Native verification is recorded evidence.';
      setProof({ badge: accepted ? 'Statement match' : 'Statement mismatch', tone: accepted ? 'pass' : 'mismatch', message: `${binding} ${source}`, checks: steps, fingerprints });
    } catch (error) {
      setProof({ badge: 'Check failed', tone: 'error', message: errorMessage(error) });
    } finally {
      proofInFlight.current = false;
    }
  }

  const service = connection === undefined ? 'Checking service' : connection?.sdkLive ? 'SDK service connected' : connection ? 'Evidence service only' : 'Offline evidence available';
  const sdkTrace: Trace = {
    badge: { idle: 'Ready', running: 'Running', success: 'Completed', error: 'Check failed' }[sdk.state],
    busy: sdk.state === 'running',
    tone: sdk.state === 'success' ? 'pass' : sdk.state === 'error' ? 'error' : undefined,
    message: sdk.message ?? (connection?.sdkLive ? 'The live service is ready. Run the synthetic export.' : 'Connect the service to run the SDK.'),
    checks: sdk.checks,
  };

  return (
    <>
      <section className="container" id="mission" aria-label="Interactive delivery mission">
        <div id="qubi-mission"><DeliveryMission run={sdk} onRun={() => void runLive(false)} /></div>
      </section>
      <section className="section container" id="demo" aria-labelledby="demo-title">
        <div className="section-heading">
          <div><p className="eyebrow">Protocol SDK</p><h2 id="demo-title">Inspect the live SDK trace</h2><p>Follow the checks the API runs with the published qubi SDK.</p></div>
          <p className="service-state" id="service-state" data-tone={connection === undefined ? 'idle' : connection?.sdkLive ? 'ready' : 'offline'}><span className="tiny-dot" aria-hidden="true" /><span id="service-label" role="status">{service}</span></p>
        </div>
        <div className="workbench">
          <div className="workbench-controls">
            <h3>Synthetic export</h3>
            <div className="demo-file" aria-hidden="true"><span>[ ]</span><div><b>approved files</b><small>Generated demo data</small></div></div>
            <p>The live API seals the sample files with the qubi SDK. The audit uses generated fixture keys to check recovery.</p>
            <Button ref={demoButton} id="run-demo" className="mt-auto min-h-11 w-full" type="button" disabled={connection === undefined || sdkTrace.busy} onClick={() => void runLive(true)}>
              {connection?.sdkLive ? 'Run SDK demo' : 'Check SDK connection'} <span aria-hidden="true">→</span>
            </Button>
          </div>
          <TracePanel type="demo" trace={sdkTrace} panel={demoPanel} />
        </div>
      </section>
      <section className="section container" id="evidence" aria-labelledby="evidence-title">
        <div className="section-heading">
          <div><p className="eyebrow">V14 research evidence</p><h2 id="evidence-title">Which delivery matches?</h2><p>Pick one saved receipt and a valid delivery. Both receipts belong to the primary slot.</p></div>
        </div>
        <div className="workbench evidence-workbench">
          <form className="workbench-controls" id="verification-form" autoComplete="off" onSubmit={(event) => void verify(event)}>
            <label htmlFor="receipt-select">Saved receipt</label>
            <select id="receipt-select" name="receipt" defaultValue="generic">
              <option value="generic">Generic joint compiler</option><option value="grouped">qubi shared-round compiler</option>
            </select>
            <fieldset>
              <legend>Delivery to check</legend>
              <label className="choice"><input type="radio" name="delivery" value="primary" defaultChecked /><span><strong>Primary delivery</strong><small>Enrolled slot 0</small></span></label>
              <label className="choice"><input type="radio" name="delivery" value="alternate" /><span><strong>Other valid delivery</strong><small>Enrolled slot 1</small></span></label>
            </fieldset>
            <Button ref={verifyButton} id="run-verify" className="mt-auto min-h-11 w-full" type="submit" disabled={proof.busy}>Check receipt binding <span aria-hidden="true">→</span></Button>
          </form>
          <TracePanel type="verify" trace={proof} panel={verifyPanel} />
        </div>
        {children}
      </section>
    </>
  );
}
