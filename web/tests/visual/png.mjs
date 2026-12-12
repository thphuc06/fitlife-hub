/** Bộ giải mã PNG tối thiểu (8 bit, RGB hoặc RGBA, không interlace) đủ cho ảnh chụp của Playwright. */
import zlib from 'node:zlib';

export const PNG = {
  decode(buffer) {
    let offset = 8; let width = 0; let height = 0; let colorType = 6; const idat = [];
    while (offset < buffer.length) {
      const length = buffer.readUInt32BE(offset); const type = buffer.toString('ascii', offset + 4, offset + 8); const body = buffer.subarray(offset + 8, offset + 8 + length);
      if (type === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); colorType = body[9]; if (body[8] !== 8 || body[12] !== 0 || (colorType !== 2 && colorType !== 6)) throw new Error('Định dạng PNG không được hỗ trợ'); }
      if (type === 'IDAT') idat.push(body);
      offset += 12 + length;
    }
    const channels = colorType === 6 ? 4 : 3; const stride = width * channels; const raw = zlib.inflateSync(Buffer.concat(idat));
    const out = Buffer.alloc(width * height * 4); const prev = Buffer.alloc(stride); const line = Buffer.alloc(stride);
    for (let y = 0; y < height; y++) {
      const filter = raw[y * (stride + 1)]; raw.copy(line, 0, y * (stride + 1) + 1, (y + 1) * (stride + 1));
      for (let i = 0; i < stride; i++) {
        const a = i >= channels ? line[i - channels] : 0; const b = prev[i]; const c = i >= channels ? prev[i - channels] : 0;
        let add = 0;
        if (filter === 1) add = a; else if (filter === 2) add = b; else if (filter === 3) add = (a + b) >> 1;
        else if (filter === 4) { const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        line[i] = (line[i] + add) & 255;
      }
      for (let x = 0; x < width; x++) { const s = x * channels; const d = (y * width + x) * 4; out[d] = line[s]; out[d + 1] = line[s + 1]; out[d + 2] = line[s + 2]; out[d + 3] = channels === 4 ? line[s + 3] : 255; }
      line.copy(prev);
    }
    return { width, height, data: out };
  },
};
