/* Small QR encoder (byte mode, error correction level M). Written as a factory so
   the same source can be copied into a self-contained activity. */
function studioQRFactory() {
  'use strict';
  const ECC_LEN = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26,
    26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28];
  const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16,
    17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];

  function rawModules(v) {
    let n = (16 * v + 128) * v + 64;
    if (v >= 2) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36; }
    return n;
  }
  function mul(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
    return z & 0xff;
  }
  function divisor(degree) {
    const result = new Array(degree).fill(0);
    result[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
      for (let j = 0; j < degree; j++) { result[j] = mul(result[j], root); if (j + 1 < degree) result[j] ^= result[j + 1]; }
      root = mul(root, 2);
    }
    return result;
  }
  function remainder(data, div) {
    const result = div.map(() => 0);
    for (const b of data) {
      const factor = b ^ result.shift();
      result.push(0);
      div.forEach((coefficient, i) => { result[i] ^= mul(coefficient, factor); });
    }
    return result;
  }

  return function makeQR(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    let version = 1, capacity = 0;
    for (; version <= 40; version++) {
      capacity = Math.floor(rawModules(version) / 8) - ECC_LEN[version - 1] * BLOCKS[version - 1];
      if (4 + (version < 10 ? 8 : 16) + bytes.length * 8 <= capacity * 8) break;
    }
    if (version > 40) throw Error('That link is too long for a QR code.');

    const bits = [];
    const put = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
    put(4, 4);
    put(bytes.length, version < 10 ? 8 : 16);
    bytes.forEach(b => put(b, 8));
    put(0, Math.min(4, capacity * 8 - bits.length));
    put(0, (8 - bits.length % 8) % 8);
    for (let pad = 0xec; bits.length < capacity * 8; pad ^= 0xec ^ 0x11) put(pad, 8);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

    const blocks = BLOCKS[version - 1], eccLen = ECC_LEN[version - 1], raw = Math.floor(rawModules(version) / 8);
    const shortBlocks = blocks - raw % blocks, shortLen = Math.floor(raw / blocks);
    const div = divisor(eccLen), parts = [];
    for (let i = 0, k = 0; i < blocks; i++) {
      const chunk = data.slice(k, k + shortLen - eccLen + (i < shortBlocks ? 0 : 1));
      k += chunk.length;
      const ecc = remainder(chunk, div);
      if (i < shortBlocks) chunk.push(0);
      parts.push(chunk.concat(ecc));
    }
    const stream = [];
    for (let i = 0; i < parts[0].length; i++)
      parts.forEach((part, j) => { if (i !== shortLen - eccLen || j >= shortBlocks) stream.push(part[i]); });

    const size = version * 4 + 17;
    const grid = Array.from({length: size}, () => new Array(size).fill(false));
    const fixed = Array.from({length: size}, () => new Array(size).fill(false));
    const set = (x, y, dark) => { grid[y][x] = dark; fixed[y][x] = true; };

    for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
      }
    }
    if (version >= 2) {
      const count = Math.floor(version / 7) + 2;
      const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2;
      const pos = [6];
      for (let p = size - 7; pos.length < count; p -= step) pos.splice(1, 0, p);
      for (let i = 0; i < count; i++) for (let j = 0; j < count; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === count - 1) || (i === count - 1 && j === 0)) continue;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
          set(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
    function drawFormat(mask) {
      let rem = mask;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const f = ((mask << 10) | rem) ^ 0x5412;
      const bit = i => ((f >>> i) & 1) !== 0;
      for (let i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
      set(8, size - 8, true);
    }
    drawFormat(0);
    if (version >= 7) {
      let rem = version;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const v = (version << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const dark = ((v >>> i) & 1) !== 0, a = size - 11 + i % 3, b = Math.floor(i / 3);
        set(a, b, dark); set(b, a, dark);
      }
    }
    let n = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j, upward = ((right + 1) & 2) === 0, y = upward ? size - 1 - vert : vert;
        if (!fixed[y][x] && n < stream.length * 8) { grid[y][x] = ((stream[n >>> 3] >>> (7 - (n & 7))) & 1) !== 0; n++; }
      }
    }
    const masks = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3,
      (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => (x * y) % 2 + (x * y) % 3,
      (x, y) => ((x * y) % 2 + (x * y) % 3) % 2, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2];
    const apply = mask => {
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
        if (!fixed[y][x] && masks[mask](x, y) === 0) grid[y][x] = !grid[y][x];
    };
    function penalty() {
      let score = 0, dark = 0;
      const lines = [];
      for (let i = 0; i < size; i++) {
        lines.push(grid[i].map(Number).join(''));
        lines.push(grid.map(row => Number(row[i])).join(''));
      }
      for (const line of lines) {
        for (const run of line.match(/0{5,}|1{5,}/g) || []) score += run.length - 2;
        for (let i = line.indexOf('10111010000'); i >= 0; i = line.indexOf('10111010000', i + 1)) score += 40;
        for (let i = line.indexOf('00001011101'); i >= 0; i = line.indexOf('00001011101', i + 1)) score += 40;
      }
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        if (grid[y][x]) dark++;
        if (x < size - 1 && y < size - 1 && grid[y][x] === grid[y][x + 1] && grid[y][x] === grid[y + 1][x] && grid[y][x] === grid[y + 1][x + 1]) score += 3;
      }
      return score + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
    }
    let best = 0, bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      drawFormat(mask); apply(mask);
      const score = penalty();
      if (score < bestScore) { best = mask; bestScore = score; }
      apply(mask);
    }
    drawFormat(best); apply(best);
    return grid;
  };
}
globalThis.studioQRFactory = studioQRFactory;
globalThis.StudioQR = studioQRFactory();
