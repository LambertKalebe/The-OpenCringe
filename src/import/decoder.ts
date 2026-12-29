/**
 * Decodificador incremental de UTF-8 (e UTF-16 com BOM).
 * Não há garantia de TextDecoder com {stream: true} no Hermes desta versão.
 */
export interface TextStream {
  push(bytes: Uint8Array): string;
  finish(): string;
}

const REPLACEMENT = 0xfffd;
const BLOCK = 8192;

export function createTextStream(): TextStream {
  const units = new Uint16Array(BLOCK);
  let encoding: 'utf8' | 'utf16le' | 'utf16be' | null = null;
  let held: Uint8Array | null = null;

  // Estado do UTF-8: bytes que faltam, valor parcial e faixa aceita no próximo byte.
  let needed = 0;
  let point = 0;
  let lower = 0x80;
  let upper = 0xbf;
  // Byte solto do UTF-16.
  let half = -1;

  function utf8(bytes: Uint8Array): string {
    let out = '';
    let n = 0;
    for (let i = 0; i < bytes.length; i++) {
      // Cada volta grava no máximo 3 unidades.
      if (n > BLOCK - 4) {
        out += String.fromCharCode.apply(null, units.subarray(0, n) as unknown as number[]);
        n = 0;
      }
      const byte = bytes[i];
      if (needed > 0) {
        if (byte >= lower && byte <= upper) {
          lower = 0x80;
          upper = 0xbf;
          point = (point << 6) | (byte & 0x3f);
          if (--needed === 0) {
            if (point > 0xffff) {
              units[n++] = 0xd7c0 + (point >> 10);
              units[n++] = 0xdc00 | (point & 0x3ff);
            } else {
              units[n++] = point;
            }
          }
          continue;
        }
        needed = 0;
        lower = 0x80;
        upper = 0xbf;
        units[n++] = REPLACEMENT;
      }
      if (byte < 0x80) {
        units[n++] = byte;
      } else if (byte >= 0xc2 && byte <= 0xdf) {
        needed = 1;
        point = byte & 0x1f;
      } else if (byte >= 0xe0 && byte <= 0xef) {
        needed = 2;
        point = byte & 0x0f;
        if (byte === 0xe0) lower = 0xa0;
        if (byte === 0xed) upper = 0x9f;
      } else if (byte >= 0xf0 && byte <= 0xf4) {
        needed = 3;
        point = byte & 0x07;
        if (byte === 0xf0) lower = 0x90;
        if (byte === 0xf4) upper = 0x8f;
      } else {
        units[n++] = REPLACEMENT;
      }
    }
    return out + String.fromCharCode.apply(null, units.subarray(0, n) as unknown as number[]);
  }

  function utf16(bytes: Uint8Array, littleEndian: boolean): string {
    let out = '';
    let n = 0;
    for (let i = 0; i < bytes.length; i++) {
      if (half < 0) {
        half = bytes[i];
        continue;
      }
      units[n++] = littleEndian ? half | (bytes[i] << 8) : (half << 8) | bytes[i];
      half = -1;
      if (n === BLOCK) {
        out += String.fromCharCode.apply(null, units as unknown as number[]);
        n = 0;
      }
    }
    return out + String.fromCharCode.apply(null, units.subarray(0, n) as unknown as number[]);
  }

  function decode(bytes: Uint8Array): string {
    return encoding === 'utf8' ? utf8(bytes) : utf16(bytes, encoding === 'utf16le');
  }

  function start(bytes: Uint8Array): string {
    const [x, y, z] = bytes;
    let skip = 0;
    encoding = 'utf8';
    if (x === 0xff && y === 0xfe) { encoding = 'utf16le'; skip = 2; }
    else if (x === 0xfe && y === 0xff) { encoding = 'utf16be'; skip = 2; }
    else if (x === 0xef && y === 0xbb && z === 0xbf) skip = 3;
    return decode(bytes.subarray(skip));
  }

  return {
    push(bytes) {
      if (encoding) return decode(bytes);
      if (held) {
        const joined: Uint8Array = new Uint8Array(held.length + bytes.length);
        joined.set(held);
        joined.set(bytes, held.length);
        bytes = joined;
        held = null;
      }
      if (bytes.length < 3) {
        held = bytes.slice();
        return '';
      }
      return start(bytes);
    },
    finish() {
      const text = held ? start(held) : '';
      held = null;
      const broken = needed > 0 || half >= 0;
      needed = 0;
      half = -1;
      return broken ? text + '\uFFFD' : text;
    },
  };
}
