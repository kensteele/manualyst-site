// png.mjs: reads the pixels of a committed PNG (8 bits a channel, RGB or RGBA, not interlaced, as a headless
// Chrome screenshot is), so a test can look at a picture without an image library.
import { inflateSync } from "node:zlib";

/** {width, height, channels, data}: data is the rows' bytes without their filters. */
export function readPng(buf) {
  if (buf.toString("latin1", 1, 4) !== "PNG") throw new Error("not a PNG");
  let width, height, channels;
  const idat = [];
  for (let at = 8; at < buf.length; ) {
    const length = buf.readUInt32BE(at), type = buf.toString("latin1", at + 4, at + 8), body = buf.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      channels = { 2: 3, 6: 4 }[body[9]];
      if (body[8] !== 8 || !channels || body[12]) throw new Error("only an 8-bit RGB or RGBA PNG without interlacing");
    } else if (type === "IDAT") idat.push(body);
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(idat)), stride = width * channels, data = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? data[y * stride + x - channels] : 0, b = y ? data[(y - 1) * stride + x] : 0, c = x >= channels && y ? data[(y - 1) * stride + x - channels] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const guess = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
      data[y * stride + x] = raw[y * (stride + 1) + 1 + x] + guess;
    }
  }
  return { width, height, channels, data };
}
