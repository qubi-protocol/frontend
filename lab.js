import { API_BASE_URL } from './config.mjs';
import { publicJournal, sha256 } from './journal.mjs';

const asset = (path) => new URL(path, import.meta.url);
const get = (id) => document.getElementById(id);
const sdkButton = get('run-demo');
const form = get('verification-form');
const checkButton = get('run-verify');
const statusLabel = get('service-label');
const statusFrame = get('service-state');
const receiptDetails = get('verify-details');
const receiptHashes = get('verify-hashes');
const fixtureId = '92dda4eb733a5a76f12ba0b73d9283181991eb5343fb4998097b9c9b15d1df29';
const verifierId = '845fdbd075885618df947dbd97d955440b1eb3b06cdd7146f1b87deed50a2023';
const labels = { live: 'Live', pinned: 'Pinned', archived: 'Recorded', browser: 'Browser' };
const symbols = { running: '·', pass: '✓', fail: '×', recorded: '○', error: '!' };
const results = { status: null, base: '' };

function ui(prefix) {
  const output = get(`${prefix}-output`);
  const badge = get(`${prefix}-badge`);
  const summary = get(`${prefix}-summary`);
  const progress = get(`${prefix}-progress`);
  const trace = get(`${prefix}-trace`);
  return {
    begin(message, count) {
      output.setAttribute('aria-busy', 'true');
      badge.dataset.tone = '';
      badge.textContent = 'Running';
      summary.textContent = message;
      progress.max = count;
      progress.value = 0;
      trace.replaceChildren();
    },
    step(label, status, mode, detail) {
      const item = document.createElement('li');
      item.dataset.status = status;
      const symbol = document.createElement('span');
      symbol.className = 'trace-symbol';
      symbol.setAttribute('aria-hidden', 'true');
      symbol.textContent = symbols[status] ?? '·';
      const description = document.createElement('div');
      const state = document.createElement('span');
      state.className = 'visually-hidden';
      state.textContent = `${status}. `;
      description.append(state, document.createTextNode(label));
      if (detail) {
        const extra = document.createElement('small');
        extra.textContent = detail;
        description.append(extra);
      }
      item.append(symbol, description);
      if (labels[mode]) {
        const type = document.createElement('span');
        type.className = 'trace-mode';
        type.textContent = labels[mode];
        item.append(type);
      }
      trace.append(item);
      if (status !== 'running') progress.value += 1;
      return item;
    },
    count(count) { progress.max = count; },
    finish(label, tone, message) {
      output.setAttribute('aria-busy', 'false');
      badge.dataset.tone = tone;
      badge.textContent = label;
      summary.textContent = message;
    },
  };
}

const sdkView = ui('demo');
const proofView = ui('verify');
let sdkRunning = false;

function reportSdkRun(detail) {
  window.dispatchEvent(new CustomEvent('qubi:sdk-run', { detail }));
}

function revealOutput(control, outputId) {
  const output = get(outputId);
  const button = control.getBoundingClientRect();
  const panel = output.getBoundingClientRect();
  if (button.top < window.innerHeight && panel.top >= button.bottom && panel.top + 120 > window.innerHeight) {
    output.scrollIntoView({ block: 'start' });
  }
}

async function jsonRequest(url, options = {}, timeoutMs = 5000) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  const type = response.headers.get('content-type') ?? '';
  if (!type.toLowerCase().includes('application/json')) throw new Error('Expected a JSON response.');
  const value = await response.json();
  if (!response.ok) throw new Error(value.error?.message ?? `Service returned HTTP ${response.status}.`);
  return value;
}

function post(path, body) {
  return jsonRequest(`${results.base}${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }, 15000);
}

const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const sameOrigin = '';
const configured = API_BASE_URL.trim().replace(/\/+$/, '');
const candidates = [...new Set(isLocal
  ? ['http://localhost:3001', configured, sameOrigin]
  : [configured, sameOrigin])];

function sdkAvailable() {
  return results.status?.capabilities?.sdkDemo === 'live';
}

function displayService() {
  if (sdkAvailable()) {
    statusFrame.dataset.tone = 'ready';
    statusLabel.textContent = 'SDK service connected';
  } else if (results.status) {
    statusFrame.dataset.tone = 'offline';
    statusLabel.textContent = 'Evidence service only';
  } else {
    statusFrame.dataset.tone = 'offline';
    statusLabel.textContent = 'Offline evidence available';
  }
  sdkButton.replaceChildren(document.createTextNode(sdkAvailable() ? 'Run SDK demo ' : 'Check SDK connection '));
  const arrow = document.createElement('span');
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = '→';
  sdkButton.append(arrow);
}

async function connect() {
  for (const base of candidates) {
    try {
      const status = await jsonRequest(`${base}/api/status`, { cache: 'no-store' }, 1800);
      if (status.service === 'qubi-public-evidence' && status.status === 'ready') {
        results.status = status;
        results.base = base;
        return;
      }
    } catch {
      continue;
    }
  }
  results.status = null;
  results.base = '';
}

function validCheck(check) {
  return typeof check?.label === 'string'
    && Object.hasOwn(symbols, check.status) && Object.hasOwn(labels, check.mode);
}

async function runSdk({ scroll = true } = {}) {
  if (sdkRunning) return;
  sdkRunning = true;
  sdkButton.disabled = true;
  sdkView.begin('Requesting the SDK trace from the service.', 1);
  reportSdkRun({ state: 'running' });
  if (scroll) revealOutput(sdkButton, 'demo-output');
  let pending;
  try {
    await initialConnection;
    if (!sdkAvailable()) await connect();
    if (!sdkAvailable()) {
      const message = 'The live Express service is unavailable. Try again or inspect the saved receipt checks below.';
      sdkView.finish('Unavailable', 'mismatch', message);
      reportSdkRun({ state: 'error', message });
      return;
    }
    pending = sdkView.step('Run the synthetic export', 'running', 'live');
    const run = await post('/api/demo', { scenario: 'seal-audit-recover' });
    pending.remove();
    if (run.status !== 'complete' || run.scenario !== 'seal-audit-recover'
      || !Array.isArray(run.checks) || !run.checks.length || !run.checks.every(validCheck)) {
      throw new Error('Unexpected SDK response.');
    }
    sdkView.count(run.checks.length);
    for (const check of run.checks) sdkView.step(check.label, check.status, check.mode, check.detail);
    const passed = run.checks.every(({ status }) => status === 'pass')
      && run.evidence?.exactRecovery === true && run.evidence?.tamperedDeliveryRejected === true;
    const runtime = Number.isFinite(run.durationMs) ? ` · ${Math.round(run.durationMs).toLocaleString()} ms server time` : '';
    const sdkVersion = run.evidence?.sdkVersion;
    const sdk = typeof sdkVersion === 'string' ? `qubi SDK ${sdkVersion}` : 'The SDK';
    const message = passed
      ? `The test recipients recovered the approved bytes. ${sdk} rejected the altered package${runtime}.`
      : 'The service returned a failed SDK check. See the trace.';
    sdkView.finish(passed ? 'Completed' : 'Check failed', passed ? 'pass' : 'error', message);
    reportSdkRun({ state: passed ? 'success' : 'error', checks: run.checks, evidence: run.evidence, message });
  } catch (error) {
    pending?.remove();
    sdkView.finish('Service error', 'error', error.message);
    reportSdkRun({ state: 'error', message: error.message });
  } finally {
    displayService();
    sdkRunning = false;
    sdkButton.disabled = false;
  }
}

function setFingerprints(evidence) {
  const fields = [
    ['Delivery journal SHA-256', evidence?.deliveryJournalSha256],
    ['Receipt journal SHA-256', evidence?.receiptJournalSha256],
    ['Serialized receipt SHA-256', evidence?.receiptSha256],
  ].filter(([, value]) => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value));
  receiptHashes.replaceChildren();
  for (const [label, value] of fields) {
    const term = document.createElement('dt');
    const definition = document.createElement('dd');
    const hash = document.createElement('code');
    term.textContent = label;
    hash.textContent = value;
    definition.append(hash);
    receiptHashes.append(term, definition);
  }
  receiptDetails.hidden = fields.length === 0;
  receiptDetails.open = false;
}

function addBackendChecks(run, selection) {
  if (run.delivery !== selection.delivery || run.receipt !== selection.receipt
    || run.profile?.id !== 'v14' || !Array.isArray(run.checks) || !run.checks.length
    || !run.checks.every(validCheck) || !['match', 'mismatch'].includes(run.status)) {
    throw new Error('Unexpected evidence response.');
  }
  proofView.count(run.checks.length + 1);
  proofView.step('Load public evidence from the service', 'pass', 'live');
  for (const check of run.checks) proofView.step(check.label, check.status, check.mode, check.detail);
  setFingerprints(run.evidence);
  return run.status === 'match';
}

async function checkBrowser(selection) {
  proofView.count(4);
  const [fixture, pins] = await Promise.all([
    jsonRequest(asset('./evidence/v14-public.json')),
    jsonRequest(asset('./evidence/v14-pins.json')),
  ]);
  if (fixture.profile?.image_id !== fixtureId || fixture.profile?.parameters !== verifierId) {
    throw new Error('The archived fixture uses a different proof profile.');
  }
  const receipt = pins.receipts[selection.receipt];
  proofView.step('Load archived V14 fixture and pins', 'pass', 'browser');
  const journal = publicJournal(fixture[selection.delivery].record);
  proofView.step('Rebuild the journal from public bytes', 'pass', 'browser', `${journal.length.toLocaleString()} bytes`);
  const deliveryJournalSha256 = await sha256(journal);
  const accepted = deliveryJournalSha256 === pins.receiptJournalSha256;
  proofView.step('Compare the archived statement fingerprint', accepted ? 'pass' : 'fail', 'browser');
  proofView.step('Native STARK replay', 'recorded', 'archived', accepted
    ? 'The isolated public verifier accepted this exact pairing.'
    : 'The isolated public verifier rejected this crossed pairing.');
  setFingerprints({
    deliveryJournalSha256,
    receiptJournalSha256: pins.receiptJournalSha256,
    receiptSha256: receipt.sha256,
  });
  return accepted;
}

async function runVerification(event) {
  event.preventDefault();
  const selection = Object.fromEntries(new FormData(form));
  checkButton.disabled = true;
  receiptDetails.hidden = true;
  proofView.begin('Checking the selected receipt and delivery.', 4);
  revealOutput(checkButton, 'verify-output');
  let usedService = false;
  try {
    let accepted;
    if (results.status?.profile?.guestImageId === fixtureId && results.status?.profile?.verifierParameters === verifierId) {
      try {
        const pending = proofView.step('Request public checks', 'running', 'live');
        const run = await post('/api/verify', selection);
        pending.remove();
        accepted = addBackendChecks(run, selection);
        usedService = true;
      } catch {
        proofView.begin('The service check was unavailable. Comparing locally using the archive.', 4);
      }
    }
    if (accepted === undefined) accepted = await checkBrowser(selection);
    proofView.finish(accepted ? 'Statement match' : 'Statement mismatch', accepted ? 'pass' : 'mismatch',
      `${accepted ? 'The receipt belongs to this delivery.' : 'The receipt belongs to the primary slot. The selected delivery is different.'} ${usedService ? 'The service checked the public input and reports the archived native result.' : 'The browser compared a pinned fingerprint. Native verification is recorded evidence.'}`);
  } catch (error) {
    proofView.finish('Check failed', 'error', error.message);
  } finally {
    checkButton.disabled = false;
  }
}

const initialConnection = connect().then(() => {
  displayService();
  if (sdkRunning) return;
  sdkButton.disabled = false;
  get('demo-summary').textContent = sdkAvailable()
    ? 'The live service is ready. Run the synthetic export.'
    : 'The SDK needs a live service. Public receipt checks are available below.';
});
sdkButton.addEventListener('click', () => runSdk());
window.addEventListener('qubi:run-mission', () => runSdk({ scroll: false }));
form.addEventListener('submit', runVerification);
