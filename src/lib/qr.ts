/**
 * Minimal ISO/IEC 18004 QR Code matrix generator (Byte mode, Error Correction Level H, Versions 1-10).
 * Level H provides 30% error recovery redundancy so center logo overlays remain scannable.
 * Zero external runtime dependencies; safe for both browser and Node environments.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGenerator(ecLen: number): Uint8Array {
  let poly: number[] = [1];
  for (let i = 0; i < ecLen; i++) {
    const next: number[] = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= gfMul(poly[j], 1);
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return Uint8Array.from(poly);
}

function computeRsRemainder(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = buildRsGenerator(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    for (let j = 0; j < ecLen; j++) {
      rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return rem;
}

interface VersionSpecH {
  version: number;
  size: number;
  dataCodewords: number;
  ecPerBlock: number;
  g1Blocks: number;
  g1Data: number;
  g2Blocks: number;
  g2Data: number;
  align: number[];
}

const QR_VERSIONS_H: VersionSpecH[] = [
  { version: 1, size: 21, dataCodewords: 9, ecPerBlock: 17, g1Blocks: 1, g1Data: 9, g2Blocks: 0, g2Data: 0, align: [] },
  { version: 2, size: 25, dataCodewords: 16, ecPerBlock: 28, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0, align: [6, 18] },
  { version: 3, size: 29, dataCodewords: 26, ecPerBlock: 22, g1Blocks: 2, g1Data: 13, g2Blocks: 0, g2Data: 0, align: [6, 22] },
  { version: 4, size: 33, dataCodewords: 36, ecPerBlock: 16, g1Blocks: 4, g1Data: 9, g2Blocks: 0, g2Data: 0, align: [6, 26] },
  { version: 5, size: 37, dataCodewords: 46, ecPerBlock: 22, g1Blocks: 2, g1Data: 11, g2Blocks: 2, g2Data: 12, align: [6, 30] },
  { version: 6, size: 41, dataCodewords: 60, ecPerBlock: 28, g1Blocks: 4, g1Data: 15, g2Blocks: 0, g2Data: 0, align: [6, 34] },
  { version: 7, size: 45, dataCodewords: 66, ecPerBlock: 26, g1Blocks: 4, g1Data: 13, g2Blocks: 1, g2Data: 14, align: [6, 22, 38] },
  { version: 8, size: 49, dataCodewords: 86, ecPerBlock: 26, g1Blocks: 4, g1Data: 14, g2Blocks: 2, g2Data: 15, align: [6, 24, 42] },
  { version: 9, size: 53, dataCodewords: 100, ecPerBlock: 24, g1Blocks: 4, g1Data: 12, g2Blocks: 4, g2Data: 13, align: [6, 26, 46] },
  { version: 10, size: 57, dataCodewords: 122, ecPerBlock: 28, g1Blocks: 6, g1Data: 15, g2Blocks: 2, g2Data: 16, align: [6, 28, 50] },
];

function encodeUtf8Bytes(input: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(input);
  }
  const bytes: number[] = [];
  for (let i = 0; i < input.length; i++) {
    bytes.push(input.charCodeAt(i) & 0xff);
  }
  return Uint8Array.from(bytes);
}

function appendBits(target: number[], value: number, bitLen: number) {
  for (let i = bitLen - 1; i >= 0; i--) {
    target.push((value >>> i) & 1);
  }
}

function buildCodewords(bytes: Uint8Array, spec: VersionSpecH): number[] {
  const bits: number[] = [];
  const charCountBits = spec.version <= 9 ? 8 : 16;

  // Mode indicator 0100 (Byte mode)
  appendBits(bits, 0b0100, 4);
  appendBits(bits, bytes.length, charCountBits);
  for (let i = 0; i < bytes.length; i++) {
    appendBits(bits, bytes[i], 8);
  }

  const maxBits = spec.dataCodewords * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  appendBits(bits, 0, terminatorLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCw: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    dataCw.push(b);
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataCw.length < spec.dataCodewords) {
    dataCw.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  const totalBlocks = spec.g1Blocks + spec.g2Blocks;

  for (let b = 0; b < totalBlocks; b++) {
    const len = b < spec.g1Blocks ? spec.g1Data : spec.g2Data;
    const block = Uint8Array.from(dataCw.slice(offset, offset + len));
    offset += len;
    dataBlocks.push(block);
    ecBlocks.push(computeRsRemainder(block, spec.ecPerBlock));
  }

  const interleaved: number[] = [];
  const maxDataLen = Math.max(spec.g1Data, spec.g2Data);
  for (let i = 0; i < maxDataLen; i++) {
    for (let b = 0; b < totalBlocks; b++) {
      if (i < dataBlocks[b].length) interleaved.push(dataBlocks[b][i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < totalBlocks; b++) {
      interleaved.push(ecBlocks[b][i]);
    }
  }

  return interleaved;
}

function drawFinder(modules: Uint8Array, isFunc: Uint8Array, size: number, top: number, left: number) {
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = top + dr;
      const c = left + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const idx = r * size + c;
      const inSquare = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      const dark =
        inSquare &&
        (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
      modules[idx] = dark ? 1 : 0;
      isFunc[idx] = 1;
    }
  }
}

function drawAlignment(modules: Uint8Array, isFunc: Uint8Array, size: number, centerR: number, centerC: number) {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const r = centerR + dr;
      const c = centerC + dc;
      const idx = r * size + c;
      const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
      modules[idx] = dark ? 1 : 0;
      isFunc[idx] = 1;
    }
  }
}

function computeFormatBitsH(mask: number): number {
  const data = (0b10 << 3) | mask; // ECC Level H = 10
  let rem = data << 10;
  const gen = 0x537;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= gen << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function computeVersionBits(version: number): number {
  let rem = version << 12;
  const gen = 0x1f25;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) {
      rem ^= gen << (i - 12);
    }
  }
  return (version << 12) | rem;
}

function writeFormatAndVersion(modules: Uint8Array, isFunc: Uint8Array, size: number, version: number, mask: number) {
  const fmt = computeFormatBitsH(mask);

  // Copy 1 around top-left finder (bits 0..14, LSB to MSB per ISO/IEC 18004 Fig 25)
  for (let i = 0; i <= 5; i++) {
    const bit = (fmt >>> i) & 1;
    modules[i * size + 8] = bit;
    isFunc[i * size + 8] = 1;
  }
  modules[7 * size + 8] = (fmt >>> 6) & 1;
  isFunc[7 * size + 8] = 1;
  modules[8 * size + 8] = (fmt >>> 7) & 1;
  isFunc[8 * size + 8] = 1;
  modules[8 * size + 7] = (fmt >>> 8) & 1;
  isFunc[8 * size + 7] = 1;
  for (let i = 9; i < 15; i++) {
    const bit = (fmt >>> i) & 1;
    modules[8 * size + (14 - i)] = bit;
    isFunc[8 * size + (14 - i)] = 1;
  }

  // Copy 2 along top-right (bits 0..7) and bottom-left (bits 8..14) finders
  for (let i = 0; i < 8; i++) {
    const bit = (fmt >>> i) & 1;
    modules[8 * size + (size - 1 - i)] = bit;
    isFunc[8 * size + (size - 1 - i)] = 1;
  }
  for (let i = 8; i < 15; i++) {
    const bit = (fmt >>> i) & 1;
    modules[(size - 15 + i) * size + 8] = bit;
    isFunc[(size - 15 + i) * size + 8] = 1;
  }

  if (version >= 7) {
    const verBits = computeVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = (verBits >>> i) & 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      modules[a * size + b] = bit;
      isFunc[a * size + b] = 1;
      modules[b * size + a] = bit;
      isFunc[b * size + a] = 1;
    }
  }
}

function maskCondition(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function evaluatePenalty(modules: Uint8Array, size: number): number {
  let penalty = 0;

  // Rule 1: adjacent runs >= 5
  for (let r = 0; r < size; r++) {
    let runColor = modules[r * size];
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      const cur = modules[r * size + c];
      if (cur === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = cur;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c++) {
    let runColor = modules[c];
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      const cur = modules[r * size + c];
      if (cur === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = cur;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r * size + c];
      if (
        v === modules[r * size + c + 1] &&
        v === modules[(r + 1) * size + c] &&
        v === modules[(r + 1) * size + c + 1]
      ) {
        penalty += 3;
      }
    }
  }

  return penalty;
}

/**
 * Generates a square boolean matrix (`true` = dark module) for the supplied payload string.
 */
export function generateQrMatrix(payload: string): boolean[][] {
  const bytes = encodeUtf8Bytes(payload);
  const spec =
    QR_VERSIONS_H.find((v) => {
      const headerBits = 4 + (v.version <= 9 ? 8 : 16);
      return bytes.length * 8 + headerBits <= v.dataCodewords * 8;
    }) || QR_VERSIONS_H[QR_VERSIONS_H.length - 1];

  const size = spec.size;
  const baseModules = new Uint8Array(size * size);
  const isFunc = new Uint8Array(size * size);

  // Finder patterns
  drawFinder(baseModules, isFunc, size, 0, 0);
  drawFinder(baseModules, isFunc, size, 0, size - 7);
  drawFinder(baseModules, isFunc, size, size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const bit = i % 2 === 0 ? 1 : 0;
    baseModules[6 * size + i] = bit;
    isFunc[6 * size + i] = 1;
    baseModules[i * size + 6] = bit;
    isFunc[i * size + 6] = 1;
  }

  // Alignment patterns
  for (let i = 0; i < spec.align.length; i++) {
    for (let j = 0; j < spec.align.length; j++) {
      const r = spec.align[i];
      const c = spec.align[j];
      const overlapsTopLeft = r <= 8 && c <= 8;
      const overlapsTopRight = r <= 8 && c >= size - 8;
      const overlapsBottomLeft = r >= size - 8 && c <= 8;
      if (!overlapsTopLeft && !overlapsTopRight && !overlapsBottomLeft) {
        drawAlignment(baseModules, isFunc, size, r, c);
      }
    }
  }

  // Dark module
  baseModules[(4 * spec.version + 9) * size + 8] = 1;
  isFunc[(4 * spec.version + 9) * size + 8] = 1;

  // Reserve format/version positions before placing data
  writeFormatAndVersion(baseModules, isFunc, size, spec.version, 0);

  // Place data + EC bits in zigzag column order
  const codewords = buildCodewords(bytes, spec);
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;

  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = rightCol - dc;
        const idx = r * size + c;
        if (!isFunc[idx]) {
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          baseModules[idx] = bit;
        }
      }
    }
    upward = !upward;
  }

  // Select best mask (0-7)
  let bestMask = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestGrid = baseModules;

  for (let mask = 0; mask < 8; mask++) {
    const trial = new Uint8Array(baseModules);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        if (!isFunc[idx] && maskCondition(mask, r, c)) {
          trial[idx] ^= 1;
        }
      }
    }
    writeFormatAndVersion(trial, isFunc, size, spec.version, mask);
    const score = evaluatePenalty(trial, size);
    if (score < bestScore) {
      bestScore = score;
      bestMask = mask;
      bestGrid = trial;
    }
  }

  void bestMask;
  const matrix: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      row.push(bestGrid[r * size + c] === 1);
    }
    matrix.push(row);
  }
  return matrix;
}
