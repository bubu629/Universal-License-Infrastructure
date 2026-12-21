#!/usr/bin/env node

const [pubKeyB64, token] = process.argv.slice(2);
if (!pubKeyB64 || !token) {
  console.error("Usage: node tools/verify-offline.mjs <SIGNING_PUBLIC_KEY> <OFFLINE_TOKEN>");
  process.exit(1);
}

function fromBase64Url(str) {
  const pad = "=".repeat((4 - (str.length % 4)) % 4);
  const bin = atob((str + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function verify() {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid token format");
  const [headerB64, payloadB64, sigB64] = parts;

  const key = await crypto.subtle.importKey(
    "spki",
    fromBase64Url(pubKeyB64),
    { name: "Ed25519" },
    false,
    ["verify"]
  );

  const validSig = await crypto.subtle.verify(
    "Ed25519",
    key,
    fromBase64Url(sigB64),
    new TextEncoder().encode(`${headerB64}.${payloadB64}`)
  );

  if (!validSig) {
    console.error("INVALID SIGNATURE");
    process.exit(1);
  }

  const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64)));
  const expired = Boolean(payload.exp && payload.exp < Math.floor(Date.now() / 1000));
  console.log(JSON.stringify({ verified: !expired, expired, payload }, null, 2));
}

verify().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
