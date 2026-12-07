import { publicJournal, sha256 } from './journal';

export const fixtureId = '92dda4eb733a5a76f12ba0b73d9283181991eb5343fb4998097b9c9b15d1df29';
export const verifierId = '845fdbd075885618df947dbd97d955440b1eb3b06cdd7146f1b87deed50a2023';

export const modeLabels = { live: 'Live', pinned: 'Pinned', archived: 'Recorded', browser: 'Browser' };
export const statusSymbols = { running: '·', pass: '✓', fail: '×', recorded: '○' };
export type Check = { label: string; status: keyof typeof statusSymbols; mode: keyof typeof modeLabels; detail?: string };
export type Selection = { delivery: 'primary' | 'alternate'; receipt: 'generic' | 'grouped' };
export type Connection = { base: string; sdkLive: boolean; proofProfile: boolean };
export type SdkEvidence = { sdkVersion?: string; verifiedOpens?: number; exactRecovery?: boolean; tamperedDeliveryRejected?: boolean };
export type SdkRun = { state: 'idle' | 'running' | 'success' | 'error'; checks?: Check[]; evidence?: SdkEvidence; message?: string };
export type Fingerprints = { deliveryJournalSha256?: string; receiptJournalSha256?: string; receiptSha256?: string };

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function fieldText(value: unknown) {
  return typeof value === 'string' ? value : undefined;
}

function hexDigest(value: unknown) {
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value) ? value : undefined;
}

function readChecks(value: unknown): Check[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error('The service returned no checks.');
  return value.map((entry: unknown) => {
    const { label, status, mode, detail } = record(entry);
    if (typeof label !== 'string' || typeof status !== 'string' || !Object.hasOwn(statusSymbols, status)
      || typeof mode !== 'string' || !Object.hasOwn(modeLabels, mode)) {
      throw new Error('The service returned an unexpected check.');
    }
    return { label, status: status as Check['status'], mode: mode as Check['mode'], detail: fieldText(detail) };
  });
}

async function request(url: string, options: RequestInit = {}, timeout = 5000) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) });
  if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    throw new Error('Expected a JSON response.');
  }
  const value = record(await response.json());
  if (!response.ok) throw new Error(fieldText(record(value.error).message) ?? `Service returned HTTP ${response.status}.`);
  return value;
}

export async function connect(): Promise<Connection | null> {
  const configured = (process.env.NEXT_PUBLIC_QUBI_API_ORIGIN ?? 'https://qubi-backend.vercel.app').trim().replace(/\/+$/, '');
  const onLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const origins = new Set(onLoopback ? ['http://localhost:3001', configured, ''] : [configured, '']);
  for (const base of origins) {
    try {
      const status = await request(`${base}/api/status`, { cache: 'no-store' }, 1800);
      if (status.service === 'qubi-public-evidence' && status.status === 'ready') {
        const profile = record(status.profile);
        return {
          base,
          sdkLive: record(status.capabilities).sdkDemo === 'live',
          proofProfile: profile.id === 'v14' && profile.guestImageId === fixtureId && profile.verifierParameters === verifierId,
        };
      }
    } catch {
      continue;
    }
  }
  return null;
}

function post(connection: Connection, endpoint: 'demo' | 'verify', body: object) {
  return request(`${connection.base}/api/${endpoint}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }, 15000);
}

export async function runDemo(connection: Connection): Promise<SdkRun> {
  const response = await post(connection, 'demo', { scenario: 'seal-audit-recover' });
  if (response.status !== 'complete' || response.scenario !== 'seal-audit-recover') throw new Error('Unexpected SDK response.');
  const checks = readChecks(response.checks);
  const result = record(response.evidence);
  const evidence = {
    sdkVersion: fieldText(result.sdkVersion),
    verifiedOpens: typeof result.verifiedOpens === 'number' && Number.isSafeInteger(result.verifiedOpens) ? result.verifiedOpens : undefined,
    exactRecovery: result.exactRecovery === true,
    tamperedDeliveryRejected: result.tamperedDeliveryRejected === true,
  };
  const passed = checks.every(({ status, mode }) => status === 'pass' && mode === 'live')
    && evidence.exactRecovery && evidence.tamperedDeliveryRejected;
  const runtime = typeof response.durationMs === 'number' && Number.isFinite(response.durationMs)
    ? ` · ${Math.round(response.durationMs).toLocaleString()} ms server time` : '';
  const sdk = evidence.sdkVersion ? `qubi SDK ${evidence.sdkVersion}` : 'The SDK';
  return {
    state: passed ? 'success' : 'error', checks, evidence,
    message: passed ? `The test recipients recovered the approved bytes. ${sdk} rejected the altered package${runtime}.`
      : 'The service returned a failed SDK check. See the trace.',
  };
}

export async function verifyViaService(connection: Connection, selection: Selection) {
  const response = await post(connection, 'verify', selection);
  if (response.delivery !== selection.delivery || response.receipt !== selection.receipt
    || record(response.profile).id !== 'v14' || (response.status !== 'match' && response.status !== 'mismatch')) {
    throw new Error('Unexpected evidence response.');
  }
  const evidence = record(response.evidence);
  const fingerprints: Fingerprints = {
    deliveryJournalSha256: hexDigest(evidence.deliveryJournalSha256),
    receiptJournalSha256: hexDigest(evidence.receiptJournalSha256),
    receiptSha256: hexDigest(evidence.receiptSha256),
  };
  const checks: Check[] = [{ label: 'Load public evidence from the service', status: 'pass', mode: 'live' }, ...readChecks(response.checks)];
  return { accepted: response.status === 'match', checks, fingerprints };
}

export async function verifyInBrowser(selection: Selection, addCheck: (check: Check) => void) {
  const [fixture, pins] = await Promise.all([request('/evidence/v14-public.json'), request('/evidence/v14-pins.json')]);
  const profile = record(fixture.profile);
  const receiptJournalSha256 = hexDigest(pins.receiptJournalSha256);
  const receiptSha256 = hexDigest(record(record(pins.receipts)[selection.receipt]).sha256);
  if (profile.image_id !== fixtureId || profile.parameters !== verifierId || !receiptJournalSha256 || !receiptSha256) {
    throw new Error('The archived fixture or receipt pins are invalid.');
  }
  addCheck({ label: 'Load archived V14 fixture and pins', status: 'pass', mode: 'browser' });
  const journal = publicJournal(record(record(fixture[selection.delivery]).record));
  addCheck({ label: 'Rebuild the journal from public bytes', status: 'pass', mode: 'browser', detail: `${journal.length.toLocaleString()} bytes` });
  const deliveryJournalSha256 = await sha256(journal);
  const accepted = deliveryJournalSha256 === receiptJournalSha256;
  addCheck({ label: 'Compare the archived statement fingerprint', status: accepted ? 'pass' : 'fail', mode: 'browser' });
  addCheck({ label: 'Native STARK replay', status: 'recorded', mode: 'archived', detail: accepted
    ? 'The isolated public verifier accepted this exact pairing.' : 'The isolated public verifier rejected this crossed pairing.' });
  return { accepted, fingerprints: { deliveryJournalSha256, receiptJournalSha256, receiptSha256 } };
}
