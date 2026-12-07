'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { domAnimation, LazyMotion, MotionConfig, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import type { Check, SdkRun } from './lib/evidence';
import { Button } from './components/ui/button';
import { SignalField } from './signal-field';
import './mission.css';

const stages = [
  {
    name: 'Approve', icon: 'approval', sceneLabel: 'Owner approval', sceneDetail: 'File contents and recovery list',
    title: 'Flight control approves the cargo',
    explanation: 'As the operator, you approve the settlement export and choose which partners can recover it. The approval lets someone checking the delivery tell which contents and recipients you authorized.',
    technical: 'ML-DSA-65 signs the owner’s inventory. The inventory commits to the approved file bytes and recipient public keys.',
  },
  {
    name: 'Seal', icon: 'lock', sceneLabel: 'Sealed package', sceneDetail: 'Encrypted file and recovery entries',
    title: 'Seal the cargo for the crew',
    explanation: 'qubi locks the file with a fresh key and adds a recovery entry for each approved recipient. Send the sealed package over your existing API or file store.',
    technical: 'ML-KEM-768 establishes a shared secret for each recipient. HKDF-SHA384 derives the wrapping key, AES-256-KW wraps the file key, and AES-256-GCM encrypts and authenticates the file.',
  },
  {
    name: 'Intercept', icon: 'intercept', sceneLabel: 'Delivery exposed', sceneDetail: 'An outsider has the encrypted package',
    title: 'A listening post sees the delivery',
    explanation: 'A third party gets access to the sealed package in transit or in storage. Choose what they try.',
  },
  {
    name: 'Recover', icon: 'recovery', sceneLabel: 'Recipient recovery', sceneDetail: 'Original bytes restored by the intended partner',
    title: 'The crew opens the cargo',
    explanation: 'Your partner opens their recovery entry with their private key and checks the sealed file before reading it. The live fixture compares each recovered file with the originally approved bytes.',
    technical: 'The recipient decapsulates the ML-KEM-768 secret, derives the wrapping key, unwraps the file key, and authenticates the ciphertext with AES-256-GCM.',
  },
] as const;

const interceptions = [
  {
    id: 'copy',
    label: 'Copy now, decrypt later',
    title: 'An attacker can keep the ciphertext.',
    explanation: 'Someone can archive an encrypted delivery and wait for a future quantum computer. A powerful enough machine could undo RSA or elliptic-curve key establishment that originally protected some deliveries. qubi uses ML-KEM-768 to protect the recovery entries in this fixture.',
    technical: 'ML-KEM-768 relies on a lattice problem with no known practical quantum solution. The live SDK run checks implementation behavior using synthetic data. A quantum attack is outside this test.',
  },
  {
    id: 'change',
    label: 'Flip a bit',
    title: 'The altered package should be rejected.',
    explanation: 'The relay changes part of the encrypted package and supplies a matching digest. The recipient still checks the package with their key. The altered package should fail that check.',
    technical: 'The live fixture changes one byte in the encrypted package’s authentication tag and updates the batch digest. The local audit rejects the package when AES-256-GCM authentication fails.',
  },
] as const;

type StageIndex = 0 | 1 | 2 | 3;

const glyphs = {
  approval: 'M7 3h7l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm6 0v5h5M8 14l3 3 4-5',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3m-11 0h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Zm6 4v2',
  intercept: 'M3 8V4h5m8 0h5v4m0 8v4h-5M8 20H3v-4m5-4h8m-4-4v8',
  recovery: 'M15.5 12a4.5 4.5 0 1 0-4.18-2.85L4 16.5V21h4v-3h3v-3l2.68-2.68a4.5 4.5 0 0 0 1.82.68ZM17 7h.01',
  next: 'M4 12h14m-5-5 5 5-5 5',
  run: 'm8 5 11 7-11 7Z',
};

function Glyph({ name }: { name: keyof typeof glyphs }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={glyphs[name]} /></svg>;
}

function StageNav({ current, onSelect }: { current: StageIndex; onSelect: (stage: StageIndex) => void }) {
  return (
    <nav className="qm-nav" aria-label="Delivery stages">
      <ol>
        {stages.map((stage, index) => (
          <li key={stage.name}>
            <button
              type="button"
              className="qm-stage-button"
              aria-current={current === index ? 'step' : undefined}
              aria-controls="qm-briefing"
              onClick={() => onSelect(index as StageIndex)}
            >
              <Glyph name={stage.icon} />
              <span><small aria-hidden="true">0{index + 1}</small>{stage.name}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Checks({ checks }: { checks?: Check[] }) {
  if (!Array.isArray(checks) || checks.length === 0) return null;

  return (
    <details className="qm-trace">
      <summary>View SDK checks</summary>
      <ol>
        {checks.map((check, index) => (
          <li key={`${check.label}-${index}`}>
            <span className="qm-check-status" data-status={check.status}>{check.status === 'pass' ? 'Passed' : 'Failed'}</span>
            <div><b>{check.label}</b>{check.detail && <p>{check.detail}</p>}</div>
          </li>
        ))}
      </ol>
    </details>
  );
}

function LiveRun({ run, onRun }: { run: SdkRun; onRun: () => void }) {
  const { state, evidence, message, checks } = run;
  const summary = {
    idle: 'Run the fixture to see what the SDK checks.',
    running: 'Waiting for the SDK to seal, audit, recover, and check for tampering.',
    success: message || 'The service returned the run results.',
    error: message || 'The service could not complete the run. Try again.',
  }[state];

  return (
    <section className="qm-live" aria-labelledby="qm-live-title">
      <div className="qm-live-heading">
        <div>
          <h3 id="qm-live-title"><span className="qm-dot" data-state={state} aria-hidden="true" /> Live handoff</h3>
          <p>The SDK creates fresh keys and checks a synthetic export on the server.</p>
        </div>
        <Button className="qm-action qm-action-primary" type="button" aria-disabled={state === 'running'} onClick={onRun}>
          <Glyph name="run" />
          {state === 'running' ? 'Handoff running' : state === 'success' ? 'Run handoff again' : 'Launch live handoff'}
        </Button>
      </div>
      <div className="qm-live-result" data-state={state}>
        <p role="status" aria-atomic="true">{summary}</p>
        {state === 'success' && evidence && (
          <dl className="qm-results">
            {evidence.sdkVersion && <div><dt>SDK version</dt><dd>{evidence.sdkVersion}</dd></div>}
            {Number.isInteger(evidence.verifiedOpens) && <div><dt>Verified recipient opens</dt><dd>{evidence.verifiedOpens}</dd></div>}
            {typeof evidence.exactRecovery === 'boolean' && <div><dt>Exact byte recovery</dt><dd>{evidence.exactRecovery ? 'Confirmed' : 'Failed'}</dd></div>}
            {typeof evidence.tamperedDeliveryRejected === 'boolean' && <div><dt>Altered delivery</dt><dd>{evidence.tamperedDeliveryRejected ? 'Rejected' : 'Accepted'}</dd></div>}
          </dl>
        )}
        <Checks checks={checks} />
      </div>
      <p className="qm-scope">This SDK audit uses private fixture keys. <a href="#evidence">Inspect the separate public proof experiment <span aria-hidden="true">↗</span></a></p>
    </section>
  );
}

function Mission({ run, onRun }: { run: SdkRun; onRun: () => void }) {
  const [current, setCurrent] = useState<StageIndex>(0);
  const [interceptionId, setInterceptionId] = useState<(typeof interceptions)[number]['id']>('copy');
  const briefingHeading = useRef<HTMLHeadingElement>(null);
  const focusBriefing = useRef(false);
  const reducedMotion = useReducedMotion() === true;
  const stage = stages[current];
  const interception = interceptions.find(({ id }) => id === interceptionId) ?? interceptions[0];
  const isInterception = current === 2;
  const sceneDetail = isInterception ? interception.label : stage.sceneDetail;
  const introAnimation = reducedMotion ? false : { opacity: 0, y: 8 };
  const transition = { duration: reducedMotion ? 0 : 0.24, ease: 'easeOut' } as const;

  useLayoutEffect(() => {
    if (focusBriefing.current) {
      briefingHeading.current?.focus();
      focusBriefing.current = false;
    }
  }, [current]);

  function showNextStage() {
    focusBriefing.current = true;
    setCurrent((current + 1) as StageIndex);
  }

  return (
    <section className="qm-shell" aria-labelledby="qm-title">
      <header className="qm-title">
        <h2 id="qm-title">Settlement export</h2>
        <p>Choose a stage to follow the delivery.</p>
      </header>
      <StageNav current={current} onSelect={setCurrent} />
      <div className="qm-stage">
        <figure className="qm-visual" data-interception={isInterception}>
          <div className="qm-field" aria-hidden="true">
            <SignalField scene={current} danger={isInterception && interceptionId === 'change'} reducedMotion={reducedMotion} />
          </div>
          <figcaption className="qm-caption">
            <span className="qm-canvas-label"><span className="qm-dot" aria-hidden="true" />Illustrated stage</span>
            <m.div key={`${current}-${sceneDetail}`} className="qm-scene-label" initial={introAnimation} animate={{ opacity: 1, y: 0 }} transition={transition}>
              <Glyph name={stage.icon} />
              <div><b>{stage.sceneLabel}</b><small>{sceneDetail}</small></div>
            </m.div>
          </figcaption>
        </figure>
        <section className="qm-briefing" id="qm-briefing" aria-labelledby="qm-briefing-title">
          <div>
            <h3 id="qm-briefing-title" ref={briefingHeading} tabIndex={-1}>{stage.title}</h3>
            <m.p key={current} initial={introAnimation} animate={{ opacity: 1, y: 0 }} transition={transition}>{stage.explanation}</m.p>
          </div>
          {isInterception && (
            <>
              <fieldset className="qm-choices">
                <legend>Interception scenario</legend>
                {interceptions.map(({ id, label }) => (
                  <label key={id}>
                    <input type="radio" name="qm-interception" value={id} checked={interceptionId === id} onChange={() => setInterceptionId(id)} />
                    <span>{label}</span>
                  </label>
                ))}
              </fieldset>
              <m.div className="qm-outcome" initial={introAnimation} animate={{ opacity: 1, y: 0 }} transition={transition} aria-live="polite">
                <h4>{interception.title}</h4><p>{interception.explanation}</p>
              </m.div>
            </>
          )}
          <details key={current} className="qm-technical">
            <summary>Technical details</summary>
            <p>{isInterception ? interception.technical : 'technical' in stage ? stage.technical : null}</p>
            {isInterception && interceptionId === 'copy' && <a href="https://csrc.nist.gov/pubs/fips/203/final">NIST standard for ML-KEM <span aria-hidden="true">↗</span></a>}
          </details>
          {current < stages.length - 1 && (
            <button className="qm-action qm-action-next" type="button" onClick={showNextStage}>
              Next: {stages[current + 1].name} <Glyph name="next" />
            </button>
          )}
        </section>
      </div>
      <LiveRun run={run} onRun={onRun} />
    </section>
  );
}

export function DeliveryMission({ run, onRun }: { run: SdkRun; onRun: () => void }) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>
        <Mission run={run} onRun={onRun} />
      </LazyMotion>
    </MotionConfig>
  );
}
