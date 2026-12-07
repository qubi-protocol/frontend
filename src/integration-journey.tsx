'use client';

import { useId, useState } from 'react';
import { LazyMotion, domMax, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SignalField } from './signal-field';

const install = 'npm install --save-exact @qubi-protocol/sdk@0.1.2';
const demo = 'npm exec --package @qubi-protocol/sdk@0.1.2 -- qubi demo';

const plans = {
  rsa: {
    label: 'RSA wraps my file keys',
    exposure: 'A sufficiently powerful quantum computer could recover RSA private keys from the corresponding public keys.',
    change: 'For new deliveries, seal the file for each approved recipient with qubi’s ML-KEM recovery entries. Keep your existing transport or object store.',
    place: 'Add the SDK where your backend turns data into a file. Seal the export before uploading it or sending it downstream.',
  },
  ecdh: {
    label: 'Elliptic curves establish my connection keys',
    exposure: 'A sufficiently powerful quantum computer could recover secrets from some recorded elliptic-curve key exchanges.',
    change: 'Seal sensitive exports with qubi before sending them. Evaluate a post-quantum migration for TLS or SSH separately.',
    place: 'Add the SDK at the API response, download, or file-push boundary. Send a sealed file through the existing connection.',
  },
  aes: {
    label: 'AES-256 encrypts my files',
    exposure: 'The first question is how recipients get the AES key. RSA or elliptic-curve key delivery can still put a recorded package at risk.',
    change: 'Use qubi for new recoverable deliveries. It uses AES-256-GCM for file contents and ML-KEM for the separate recipient recovery entries.',
    place: 'Integrate where your service creates recipient-specific exports. Let qubi generate the file key and wrap it for the approved recipients.',
  },
} as const;

type Protection = keyof typeof plans;

const stages = ['Find the handoff', 'Add the SDK', 'Verify the result'] as const;

type Stage = (typeof stages)[number];

export function IntegrationJourney() {
  const title = useId();
  const selector = useId();
  const panel = useId();
  const [protection, setProtection] = useState<Protection>('rsa');
  const [stage, setStage] = useState<Stage>('Find the handoff');
  const [withQubi, setWithQubi] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const reduceMotion = useReducedMotion();
  const plan = plans[protection];
  const notes = [
    `Current setup: ${plan.label}.`, plan.place, plan.change,
    `Install: ${install}`, `Run the synthetic check: ${demo}`,
    'Pin the owner approval and accepted batch digest through your trusted application channel. Keep recipient private keys with the recipient.',
    'Integration guide: https://qubi-frontend-six.vercel.app/developers/',
  ].join('\n\n');

  async function copyNotes() {
    try {
      await navigator.clipboard.writeText(notes);
      setCopyStatus('Copied the integration notes.');
    } catch {
      setCopyStatus('Use the text under Integration notes to copy these steps.');
    }
  }

  return (
    <section aria-labelledby={title} className="@container relative isolate overflow-hidden rounded-3xl border border-cyan-200/20 bg-[#0b1526] p-4 text-slate-100 shadow-[0_24px_90px_#03071280] sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,#123f4d,transparent_54%)]" />
      <header className="mb-5 space-y-2">
        <Badge variant="outline" className="border-cyan-300/30 text-cyan-100">Integration planner</Badge>
        <h2 id={title} className="text-2xl font-semibold tracking-tight sm:text-3xl">Where does qubi fit in your stack?</h2>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-300">Pick what protects your data today. Follow the handoff steps and take a short plan back to your engineering team.</p>
      </header>

      <div className="grid min-w-0 gap-4 @3xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.25fr)]">
        <div className="min-w-0 rounded-2xl border border-white/10 bg-slate-950/55 p-4">
          <label htmlFor={selector} className="block text-sm font-medium">What protects your delivery today?</label>
          <select
            id={selector}
            value={protection}
            className="mt-2 min-h-11 w-full rounded-lg border border-slate-400/30 bg-slate-900 px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            onChange={(event) => {
              const value = event.target.value;
              if (value === 'rsa' || value === 'ecdh' || value === 'aes') {
                setProtection(value);
                setWithQubi(false);
                setCopyStatus('');
              }
            }}
          >
            {Object.entries(plans).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <figure className="relative isolate mt-4 min-h-40 overflow-hidden rounded-xl border border-slate-400/20 bg-[#020819]">
            <SignalField scene={withQubi ? 3 : 2} danger={!withQubi} reducedMotion={reduceMotion === true} />
            <figcaption className="absolute left-3 top-3 rounded-md bg-slate-950/85 px-2 py-1 text-xs text-slate-100">Quantum threat illustration</figcaption>
          </figure>
          <LazyMotion features={domMax}>
            <div role="group" aria-label="Threat illustration view" className="mt-3 inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-slate-400/20 bg-slate-950 p-1">
              {[false, true].map((qubi) => (
                <Button
                  key={qubi ? 'qubi' : 'current'}
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-pressed={withQubi === qubi}
                  className="relative isolate min-h-11 text-slate-100 aria-pressed:text-slate-950 aria-pressed:hover:text-slate-950"
                  onClick={() => setWithQubi(qubi)}
                >
                  {withQubi === qubi && <m.span aria-hidden="true" layoutId={reduceMotion ? undefined : `${selector}-view`} transition={{ type: 'spring', stiffness: 480, damping: 38 }} className="absolute inset-0 -z-10 rounded-lg bg-cyan-300" />}
                  {qubi ? 'With qubi' : 'Your setup'}
                </Button>
              ))}
            </div>
          </LazyMotion>
          <div className={`mt-4 border-l-2 pl-3 ${withQubi ? 'border-cyan-300/70' : 'border-amber-300/70'}`} aria-live="polite">
            <p className={`text-xs font-semibold uppercase tracking-wide ${withQubi ? 'text-cyan-200' : 'text-amber-200'}`}>{withQubi ? 'What qubi changes' : 'What a future attacker may learn'}</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">{withQubi ? plan.change : plan.exposure}</p>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-white/10 bg-slate-950/55 p-4">
          <div role="group" aria-label="Integration steps" className="flex flex-wrap gap-2">
            {stages.map((label, index) => (
              <Button key={label} type="button" size="sm" variant={stage === label ? 'default' : 'outline'} aria-pressed={stage === label} aria-controls={panel} className="min-h-11" onClick={() => setStage(label)}>
                {index + 1}. {label}
              </Button>
            ))}
          </div>
          <LazyMotion features={domMax}>
            <div id={panel} aria-live="polite" className="mt-4">
              <m.div key={`${protection}-${stage}`} initial={reduceMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} className="space-y-2 text-sm leading-relaxed text-slate-300">
                {stage === 'Find the handoff' && <p>{plan.place}</p>}
                {stage === 'Add the SDK' && <><p>{plan.change}</p><pre className="max-w-full overflow-x-auto rounded-lg border border-white/10 bg-slate-950 p-3"><code>{install}</code></pre></>}
                {stage === 'Verify the result' && <><p>Run the bundled demo with synthetic files. Check that the approved recipients recover the exact bytes and that a changed delivery fails authentication.</p><pre className="max-w-full overflow-x-auto rounded-lg border border-white/10 bg-slate-950 p-3"><code>{demo}</code></pre></>}
              </m.div>
            </div>
          </LazyMotion>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={copyNotes}>
              Copy notes for your team
            </Button>
            <a className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-cyan-200 underline-offset-4 hover:underline" href="/demo/#mission">Try the mission <span aria-hidden="true">→</span></a>
          </div>
          <p role="status" className="mt-2 text-xs text-slate-300">{copyStatus}</p>
          <details className="text-sm text-slate-300">
            <summary className="flex min-h-11 cursor-pointer items-center text-cyan-200">Integration notes</summary>
            <p className="whitespace-pre-wrap break-words">{notes}</p>
          </details>
        </div>
      </div>
      <p className="mt-4 max-w-3xl text-xs leading-relaxed text-slate-300">Seal new deliveries before they leave your system. Copies an outsider already collected stay encrypted under the scheme they were originally sent with. <a className="text-cyan-200 underline underline-offset-4" href="https://www.nist.gov/cybersecurity-and-privacy/what-post-quantum-cryptography">NIST on long-term capture risk</a></p>
    </section>
  );
}
