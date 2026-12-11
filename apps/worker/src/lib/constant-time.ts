/** So hết mọi byte để thời gian không phụ thuộc vị trí sai đầu tiên. */
export const constantTimeEqual = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.reduce((diff, byte, i) => diff | (byte ^ (b[i] ?? 0)), 0) === 0
