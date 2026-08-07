// Stable numeric code per unit -- becomes the M-Pesa PayBill Account Number once that
// feature is switched on by the Super Admin. 10 digits, shaped like the spec's example.
export function generateUnitCode() {
  let code = "";
  for (let i = 0; i < 10; i++) code += Math.floor(Math.random() * 10);
  return code;
}