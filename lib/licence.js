// Licence code generation -- unambiguous characters only (no 0/O/1/I).
const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function segment(len) {
  let s = "";
  for (let i = 0; i < len; i++) s += CHARS[Math.floor(Math.random() * CHARS.length)];
  return s;
}

export function generateLicenceCode() {
  return `EFP-${segment(5)}-${segment(5)}`;
}