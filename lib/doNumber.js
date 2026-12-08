// DO numbers are compared by their digits only, ignoring "DO-" and leading zeros,
// so "DO-033485" matches "DO-33485". The joker "DO-0" (all zeros) stays "0" and is handled elsewhere.
export function doDigits(v) {
  const d = String(v || '').replace(/^DO-/i, '').trim();
  const stripped = d.replace(/^0+/, '');
  return stripped === '' ? (d === '' ? '' : '0') : stripped;
}
export const sameDO = (a, b) => doDigits(a) !== '' && doDigits(a) === doDigits(b);
