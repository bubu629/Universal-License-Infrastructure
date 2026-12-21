#!/usr/bin/env node
// Usage: LS_API_KEY=your_read_only_key node tools/ls-exporter.mjs > ls_backup.json

const API_KEY = process.env.LS_API_KEY;
if (!API_KEY) {
  console.error("Error: Please set LS_API_KEY environment variable.");
  console.error("Example: LS_API_KEY=eyJ... node tools/ls-exporter.mjs > ls_backup.json");
  process.exit(1);
}

const headers = {
  Accept: "application/vnd.api+json",
  Authorization: `Bearer ${API_KEY}`,
};

async function fetchAll(endpoint) {
  let results = [];
  let url = `https://api.lemonsqueezy.com/v1/${endpoint}?page[size]=100`;
  while (url) {
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`LS API error ${res.status}: ${await res.text()}`);
    const json = await res.json();
    results = results.concat(json.data || []);
    url = json.links?.next || null;
  }
  return results;
}

async function run() {
  console.error("Fetching license keys from Lemon Squeezy...");
  const keys = await fetchAll("license-keys");
  console.error(`Found ${keys.length} license keys. Fetching active device instances...`);
  const instances = await fetchAll("license-key-instances");

  const instancesByKeyId = new Map();
  for (const inst of instances) {
    const keyId = String(inst.attributes.license_key_id);
    if (!instancesByKeyId.has(keyId)) instancesByKeyId.set(keyId, []);
    instancesByKeyId.get(keyId).push({
      instance_id: inst.id,
      device_name: inst.attributes.name,
      created_at: inst.attributes.created_at,
    });
  }

  const exported = keys.map((k) => ({
    ls_id: k.id,
    license_key: k.attributes.key,
    status: k.attributes.status,
    activation_limit: k.attributes.activation_limit,
    activation_usage: k.attributes.activation_usage,
    expires_at: k.attributes.expires_at,
    created_at: k.attributes.created_at,
    order_id: k.attributes.order_id,
    instances: instancesByKeyId.get(String(k.id)) || [],
  }));

  console.log(JSON.stringify({ exported_at: new Date().toISOString(), count: exported.length, keys: exported }, null, 2));
  console.error(`Done! Exported ${exported.length} keys and ${instances.length} device instances.`);
}

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
