// Only the samples of a WAV file (Uint8Array in, Uint8Array out), never what a service appended after them.
// Anything that is not a WAV file is returned as it is: raw samples. The same as `pcm` in sound.py.
export function soundOnly(bytes) {
  const name = (at) => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (name(0) !== 'RIFF') return bytes;
  if (name(8) !== 'WAVE') throw new Error('not a WAV file');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 12; at + 8 <= bytes.length; ) {
    const start = at + 8;
    let size = view.getUint32(at + 4, true);
    if (name(at) === 'data') {
      if (size === 0 || size === 0xffffffff) size = bytes.length - start;
      return bytes.subarray(start, start + size);
    }
    at = start + size + (size % 2);
  }
  throw new Error('this WAV file has no sound');
}
