import { pageToMarkdown, sanitizeSlug } from './markdownEngine';
import type { NotePage } from './types';

export interface ZipEntryInput {
  name: string;
  content: string | Uint8Array;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint16LE(view: DataView, offset: number, value: number): void {
  view.setUint16(offset, value & 0xffff, true);
}

function writeUint32LE(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value >>> 0, true);
}

export function createZipBytes(entries: ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes =
      typeof entry.content === 'string' ? encoder.encode(entry.content) : entry.content;
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lView = new DataView(localHeader.buffer);
    writeUint32LE(lView, 0, 0x04034b50);
    writeUint16LE(lView, 4, 20);
    writeUint16LE(lView, 6, 0x0800);
    writeUint16LE(lView, 8, 0);
    writeUint16LE(lView, 10, 0);
    writeUint16LE(lView, 12, 0x5421);
    writeUint32LE(lView, 14, crc);
    writeUint32LE(lView, 18, dataBytes.length);
    writeUint32LE(lView, 22, dataBytes.length);
    writeUint16LE(lView, 26, nameBytes.length);
    writeUint16LE(lView, 28, 0);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cView = new DataView(centralHeader.buffer);
    writeUint32LE(cView, 0, 0x02014b50);
    writeUint16LE(cView, 4, 20);
    writeUint16LE(cView, 6, 20);
    writeUint16LE(cView, 8, 0x0800);
    writeUint16LE(cView, 10, 0);
    writeUint16LE(cView, 12, 0);
    writeUint16LE(cView, 14, 0x5421);
    writeUint32LE(cView, 16, crc);
    writeUint32LE(cView, 20, dataBytes.length);
    writeUint32LE(cView, 24, dataBytes.length);
    writeUint16LE(cView, 28, nameBytes.length);
    writeUint16LE(cView, 30, 0);
    writeUint16LE(cView, 32, 0);
    writeUint16LE(cView, 34, 0);
    writeUint16LE(cView, 36, 0);
    writeUint32LE(cView, 38, 0);
    writeUint32LE(cView, 42, offset);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = new Uint8Array(22);
  const eView = new DataView(eocd.buffer);
  writeUint32LE(eView, 0, 0x06054b50);
  writeUint16LE(eView, 4, 0);
  writeUint16LE(eView, 6, 0);
  writeUint16LE(eView, 8, entries.length);
  writeUint16LE(eView, 10, entries.length);
  writeUint32LE(eView, 12, centralSize);
  writeUint32LE(eView, 16, offset);
  writeUint16LE(eView, 20, 0);

  const totalLength = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalLength);
  let cursor = 0;

  for (const part of localParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  output.set(eocd, cursor);

  return output;
}

export function createMarkdownVaultZip(pages: NotePage[]): Uint8Array {
  const usedNames = new Map<string, number>();
  const entries: ZipEntryInput[] = pages.map((page) => {
    const folder = page.isDaily ? 'daily-notes' : 'notes';
    const base = sanitizeSlug(page.title);
    const key = `${folder}/${base}`;
    const count = usedNames.get(key) ?? 0;
    usedNames.set(key, count + 1);
    const suffix = count === 0 ? '' : `-${count + 1}`;
    return {
      name: `${key}${suffix}.md`,
      content: pageToMarkdown(page),
    };
  });

  return createZipBytes(entries);
}
