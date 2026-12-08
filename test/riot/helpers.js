const assert = require('node:assert/strict');
const near = (a, b, eps) => { const e = eps == null ? 1e-6 * Math.max(1, Math.abs(b)) : eps; assert.ok(Math.abs(a - b) <= e, `expected ${a} ≈ ${b} (±${e})`); };
module.exports = { assert, near };
