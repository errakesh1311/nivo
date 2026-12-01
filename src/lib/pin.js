// Local app lock. The PIN is never stored, only a salted SHA-256 hash.
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(12)));

export async function hashPin(pin, salt) {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  return hex(await crypto.subtle.digest("SHA-256", data));
}

export async function checkPin(pin, lock) {
  if (!lock) return true;
  return (await hashPin(pin, lock.salt)) === lock.hash;
}
