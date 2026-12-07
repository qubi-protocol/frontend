const fieldWidths = {
  recipient: 1184, plan: 32, seed_matrix: 160, seed_commitment: 128, file_matrix: 98,
  file_commitment: 97, artifact: 32, prepared: 3488, capsule: 1088, wrap: 40, body: 61,
};

function uint32(value: unknown) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 0xffff_ffff) {
    throw new Error('Invalid archived public field');
  }
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value);
  return bytes;
}

function frame(tag: string, fields: Uint8Array[]) {
  const prefix = new TextEncoder().encode(`qubi/v13/${tag}\0`);
  const size = fields.reduce((total, bytes) => total + 4 + bytes.length, prefix.length);
  const encoded = new Uint8Array(size);
  encoded.set(prefix);
  let offset = prefix.length;
  for (const bytes of fields) {
    encoded.set(uint32(bytes.length), offset);
    encoded.set(bytes, offset + 4);
    offset += 4 + bytes.length;
  }
  return encoded;
}

export function publicJournal(record: Record<string, unknown>) {
  function bytes(name: keyof typeof fieldWidths) {
    const member = record[name];
    if (!Array.isArray(member) || member.length !== fieldWidths[name]
      || !member.every((value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 255)) {
      throw new Error(`Invalid archived ${name}`);
    }
    return Uint8Array.from(member);
  }
  const enrollment = frame('enrollment', [
    bytes('recipient'), bytes('plan'), uint32(record.epoch), uint32(record.limit),
    bytes('seed_matrix'), bytes('seed_commitment'),
  ]);
  const approval = frame('approval', [
    enrollment, uint32(record.slot), bytes('artifact'), bytes('file_matrix'), bytes('file_commitment'),
  ]);
  return frame('receipt', [approval, bytes('capsule'), bytes('wrap'), bytes('body'), bytes('prepared')]);
}

export async function sha256(bytes: Uint8Array<ArrayBuffer>) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
