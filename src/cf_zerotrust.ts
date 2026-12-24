export interface CfZtEnv {
  CF_ZT_TOKEN: string;
  CF_ACCOUNT_ID: string;
}

interface CfApiResponse<T = unknown> {
  success: boolean;
  result?: T;
  errors?: unknown[];
}

interface CfPolicyResult {
  name: string;
  decision?: string;
  session_duration?: string;
  exclude?: unknown[];
  require?: unknown[];
}

const ADMIN_FALLBACK_EMAIL = "admin@goldennation.xyz";

export async function syncPolicyWhitelist(
  env: CfZtEnv,
  policyId: string,
  tenantEmail: string | null
): Promise<{ ok: boolean; error?: string }> {
  const baseUrl = `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/access/policies/${policyId}`;
  const headers = {
    Authorization: `Bearer ${env.CF_ZT_TOKEN}`,
    "Content-Type": "application/json",
  };

  const getRes = await fetch(baseUrl, { headers });
  const getData = (await getRes.json()) as CfApiResponse<CfPolicyResult>;
  if (!getData.success || !getData.result) {
    return { ok: false, error: JSON.stringify(getData.errors ?? getData) };
  }

  const emails = [ADMIN_FALLBACK_EMAIL];
  const normalized = tenantEmail?.trim().toLowerCase();
  if (normalized && normalized !== ADMIN_FALLBACK_EMAIL) {
    emails.push(normalized);
  }

  const putRes = await fetch(baseUrl, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      name: getData.result.name,
      decision: getData.result.decision || "allow",
      session_duration: getData.result.session_duration || "24h",
      include: emails.map((email) => ({ email: { email } })),
      exclude: getData.result.exclude || [],
      require: getData.result.require || [],
    }),
  });

  const putData = (await putRes.json()) as CfApiResponse;
  return putData.success
    ? { ok: true }
    : { ok: false, error: JSON.stringify(putData.errors ?? putData) };
}

export async function revokeTenantSession(
  env: CfZtEnv,
  tenantEmail: string
): Promise<{ ok: boolean; error?: string }> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/access/organizations/revoke_user`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.CF_ZT_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email: tenantEmail.trim().toLowerCase() }),
  });

  const data = (await res.json()) as CfApiResponse;
  return data.success
    ? { ok: true }
    : { ok: false, error: JSON.stringify(data.errors ?? data) };
}
