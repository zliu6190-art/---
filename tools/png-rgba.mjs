import fs from "node:fs";
import zlib from "node:zlib";

const pngSignature = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a
]);

const crcTable = buildCrcTable();

export function readPngFile(filePath) {
  return decodePng(fs.readFileSync(filePath));
}

export function writePngFile(filePath, image) {
  fs.writeFileSync(filePath, encodePng(image));
}

export function decodePng(buffer) {
  if (!Buffer.isBuffer(buffer)) {
    buffer = Buffer.from(buffer);
  }

  if (!buffer.subarray(0, 8).equals(pngSignature)) {
    throw new Error("Unsupported PNG signature.");
  }

  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlaceMethod = 0;
  const idatChunks = [];

  let offset = 8;
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const data = buffer.subarray(dataStart, dataEnd);
    const crc = buffer.readUInt32BE(dataEnd);
    const expectedCrc = crc32(buffer.subarray(offset + 4, dataEnd));

    if (crc !== expectedCrc) {
      throw new Error(`Corrupt PNG chunk ${type}.`);
    }

    switch (type) {
      case "IHDR":
        width = data.readUInt32BE(0);
        height = data.readUInt32BE(4);
        bitDepth = data.readUInt8(8);
        colorType = data.readUInt8(9);
        interlaceMethod = data.readUInt8(12);
        break;
      case "IDAT":
        idatChunks.push(data);
        break;
      case "IEND":
        offset = buffer.length;
        continue;
      default:
        break;
    }

    offset = dataEnd + 4;
  }

  if (bitDepth !== 8) {
    throw new Error(`Unsupported PNG bit depth ${bitDepth}.`);
  }

  if (![2, 6].includes(colorType)) {
    throw new Error(`Unsupported PNG color type ${colorType}.`);
  }

  if (interlaceMethod !== 0) {
    throw new Error("Interlaced PNG is not supported.");
  }

  const compressed = Buffer.concat(idatChunks);
  const decompressed = zlib.inflateSync(compressed);
  const bytesPerPixel = colorType === 6 ? 4 : 3;
  const stride = width * bytesPerPixel;
  const rgba = new Uint8Array(width * height * 4);

  let sourceOffset = 0;
  const priorRow = new Uint8Array(stride);

  for (let row = 0; row < height; row += 1) {
    const filterType = decompressed[sourceOffset];
    sourceOffset += 1;

    const currentRow = decompressed.subarray(sourceOffset, sourceOffset + stride);
    sourceOffset += stride;

    const unfiltered = unfilterRow(filterType, currentRow, priorRow, bytesPerPixel);

    if (colorType === 6) {
      rgba.set(unfiltered, row * width * 4);
    } else {
      for (let column = 0; column < width; column += 1) {
        const sourceIndex = column * 3;
        const targetIndex = (row * width + column) * 4;
        rgba[targetIndex] = unfiltered[sourceIndex];
        rgba[targetIndex + 1] = unfiltered[sourceIndex + 1];
        rgba[targetIndex + 2] = unfiltered[sourceIndex + 2];
        rgba[targetIndex + 3] = 255;
      }
    }

    priorRow.set(unfiltered);
  }

  return { width, height, pixels: rgba };
}

export function encodePng(image) {
  const width = image.width;
  const height = image.height;
  const pixels = image.pixels;

  if (!(pixels instanceof Uint8Array)) {
    throw new Error("PNG encoder expects pixels as Uint8Array.");
  }

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);

  for (let row = 0; row < height; row += 1) {
    const targetOffset = row * (stride + 1);
    raw[targetOffset] = 0;
    Buffer.from(pixels.buffer, pixels.byteOffset + row * stride, stride).copy(
      raw,
      targetOffset + 1
    );
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.writeUInt8(8, 8);
  ihdr.writeUInt8(6, 9);
  ihdr.writeUInt8(0, 10);
  ihdr.writeUInt8(0, 11);
  ihdr.writeUInt8(0, 12);

  const idat = zlib.deflateSync(raw);

  return Buffer.concat([
    pngSignature,
    buildChunk("IHDR", ihdr),
    buildChunk("IDAT", idat),
    buildChunk("IEND", Buffer.alloc(0))
  ]);
}

export function applyChromaKey(image, options) {
  const result = {
    width: image.width,
    height: image.height,
    pixels: new Uint8Array(image.pixels)
  };
  const pixels = result.pixels;
  const total = result.width * result.height;
  const keyColor = options.keyColor ?? [32, 252, 32];
  const tolerance = Number(options.tolerance ?? 52);
  const featherTolerance = Number(options.featherTolerance ?? tolerance + 20);
  const removed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const toleranceSquared = tolerance * tolerance;
  const featherSquared = featherTolerance * featherTolerance;

  const enqueueIfBackground = (index) => {
    if (removed[index]) {
      return;
    }

    if (colorDistanceSquared(pixels, index, keyColor) > toleranceSquared) {
      return;
    }

    removed[index] = 1;
    queue[tail] = index;
    tail += 1;
  };

  for (let x = 0; x < result.width; x += 1) {
    enqueueIfBackground(x);
    enqueueIfBackground((result.height - 1) * result.width + x);
  }

  for (let y = 0; y < result.height; y += 1) {
    enqueueIfBackground(y * result.width);
    enqueueIfBackground(y * result.width + result.width - 1);
  }

  while (head < tail) {
    const index = queue[head];
    head += 1;
    const x = index % result.width;
    const y = Math.floor(index / result.width);

    if (x > 0) {
      enqueueIfBackground(index - 1);
    }
    if (x < result.width - 1) {
      enqueueIfBackground(index + 1);
    }
    if (y > 0) {
      enqueueIfBackground(index - result.width);
    }
    if (y < result.height - 1) {
      enqueueIfBackground(index + result.width);
    }
  }

  for (let index = 0; index < total; index += 1) {
    const pixelOffset = index * 4;
    if (removed[index]) {
      pixels[pixelOffset + 3] = 0;
      continue;
    }

    const distanceSquared = colorDistanceSquared(pixels, index, keyColor);
    if (distanceSquared > featherSquared || !touchesRemovedPixel(index, removed, result.width, result.height)) {
      continue;
    }

    const distance = Math.sqrt(distanceSquared);
    const alphaRatio = clamp((distance - tolerance) / Math.max(featherTolerance - tolerance, 1), 0, 1);
    const nextAlpha = Math.min(pixels[pixelOffset + 3], Math.round(alphaRatio * 255));

    if (nextAlpha >= pixels[pixelOffset + 3]) {
      continue;
    }

    pixels[pixelOffset + 3] = nextAlpha;

    if (nextAlpha > 0) {
      const alpha = nextAlpha / 255;
      pixels[pixelOffset] = unspillChannel(pixels[pixelOffset], keyColor[0], alpha);
      pixels[pixelOffset + 1] = unspillChannel(pixels[pixelOffset + 1], keyColor[1], alpha);
      pixels[pixelOffset + 2] = unspillChannel(pixels[pixelOffset + 2], keyColor[2], alpha);
    }
  }

  return result;
}

function unfilterRow(filterType, currentRow, priorRow, bytesPerPixel) {
  const output = new Uint8Array(currentRow.length);

  for (let index = 0; index < currentRow.length; index += 1) {
    const raw = currentRow[index];
    const left = index >= bytesPerPixel ? output[index - bytesPerPixel] : 0;
    const up = priorRow[index] ?? 0;
    const upLeft = index >= bytesPerPixel ? priorRow[index - bytesPerPixel] ?? 0 : 0;

    switch (filterType) {
      case 0:
        output[index] = raw;
        break;
      case 1:
        output[index] = (raw + left) & 0xff;
        break;
      case 2:
        output[index] = (raw + up) & 0xff;
        break;
      case 3:
        output[index] = (raw + Math.floor((left + up) / 2)) & 0xff;
        break;
      case 4:
        output[index] = (raw + paethPredictor(left, up, upLeft)) & 0xff;
        break;
      default:
        throw new Error(`Unsupported PNG filter type ${filterType}.`);
    }
  }

  return output;
}

function paethPredictor(left, up, upLeft) {
  const estimate = left + up - upLeft;
  const distanceLeft = Math.abs(estimate - left);
  const distanceUp = Math.abs(estimate - up);
  const distanceUpLeft = Math.abs(estimate - upLeft);

  if (distanceLeft <= distanceUp && distanceLeft <= distanceUpLeft) {
    return left;
  }
  if (distanceUp <= distanceUpLeft) {
    return up;
  }
  return upLeft;
}

function colorDistanceSquared(pixels, index, keyColor) {
  const offset = index * 4;
  const r = pixels[offset] - keyColor[0];
  const g = pixels[offset + 1] - keyColor[1];
  const b = pixels[offset + 2] - keyColor[2];
  return r * r + g * g + b * b;
}

function touchesRemovedPixel(index, removed, width, height) {
  const x = index % width;
  const y = Math.floor(index / width);

  for (let deltaY = -1; deltaY <= 1; deltaY += 1) {
    for (let deltaX = -1; deltaX <= 1; deltaX += 1) {
      if (deltaX === 0 && deltaY === 0) {
        continue;
      }

      const nextX = x + deltaX;
      const nextY = y + deltaY;

      if (nextX < 0 || nextX >= width || nextY < 0 || nextY >= height) {
        continue;
      }

      if (removed[nextY * width + nextX]) {
        return true;
      }
    }
  }

  return false;
}

function unspillChannel(observed, background, alpha) {
  return clamp(Math.round((observed - background * (1 - alpha)) / alpha), 0, 255);
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function buildChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const typeBuffer = Buffer.from(type, "ascii");
  const crcBuffer = Buffer.alloc(4);
  const crc = crc32(Buffer.concat([typeBuffer, data]));
  crcBuffer.writeUInt32BE(crc >>> 0, 0);

  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

function crc32(buffer) {
  let crc = 0xffffffff;

  for (const value of buffer) {
    crc = crcTable[(crc ^ value) & 0xff] ^ (crc >>> 8);
  }

  return (crc ^ 0xffffffff) >>> 0;
}

function buildCrcTable() {
  const table = new Uint32Array(256);

  for (let index = 0; index < 256; index += 1) {
    let value = index;

    for (let step = 0; step < 8; step += 1) {
      value = (value & 1) !== 0 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }

    table[index] = value >>> 0;
  }

  return table;
}
