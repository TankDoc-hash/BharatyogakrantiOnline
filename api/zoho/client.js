/**
 * Zoho CRM v8.0 REST API Client (OAuth 2.0 Refresh Token)
 * Target Org: Akshar Yoga Kendraa (Zoho India DC: accounts.zoho.in / zohoapis.in)
 * Target Module: Leads
 *
 * Required Vercel Environment Variables:
 *   - ZOHO_CLIENT_ID
 *   - ZOHO_CLIENT_SECRET
 *   - ZOHO_REFRESH_TOKEN
 *
 * Optional Environment Variables:
 *   - ZOHO_ACCOUNTS_DOMAIN      (default: https://accounts.zoho.in)
 *   - ZOHO_API_DOMAIN           (default: https://zohoapis.in)
 *   - ZOHO_REFERENCE_ID_FIELD   (optional verified custom field API name on Leads for the Unique Application ID)
 */

let cachedAccessToken = null;
let cachedTokenExpiresAt = 0;

const SERVERLESS_RETRY_CAP_MS = 5000;
const WEBSITE_BUCKET = 'Bharatyogakrantionline';
// Company is mandatory on the Leads layouts; same value as the existing website leads
const LEAD_COMPANY = 'Bharatyogakranti online';

function getZohoConfig() {
  return {
    clientId: (process.env.ZOHO_CLIENT_ID || '').trim(),
    clientSecret: (process.env.ZOHO_CLIENT_SECRET || '').trim(),
    refreshToken: (process.env.ZOHO_REFRESH_TOKEN || '').trim(),
    accountsDomain: (process.env.ZOHO_ACCOUNTS_DOMAIN || 'https://accounts.zoho.in')
      .trim()
      .replace(/\/$/, ''),
    apiDomain: (process.env.ZOHO_API_DOMAIN || 'https://zohoapis.in')
      .trim()
      .replace(/\/$/, ''),
    referenceIdField: (process.env.ZOHO_REFERENCE_ID_FIELD || '').trim(),
  };
}

function isZohoConfigured() {
  const cfg = getZohoConfig();
  return Boolean(cfg.clientId && cfg.clientSecret && cfg.refreshToken);
}

function parseJsonSafe(rawText) {
  if (!rawText) return {};
  try {
    return JSON.parse(rawText);
  } catch {
    return { _rawText: rawText.slice(0, 500) };
  }
}

async function getAccessToken(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedAccessToken && now < cachedTokenExpiresAt) {
    return cachedAccessToken;
  }

  const cfg = getZohoConfig();
  const params = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    refresh_token: cfg.refreshToken,
  });

  const tokenRes = await fetch(`${cfg.accountsDomain}/oauth/v2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });

  const rawText = await tokenRes.text();
  const tokenData = parseJsonSafe(rawText);

  if (!tokenRes.ok || !tokenData.access_token) {
    const errMsg =
      tokenData.error_description ||
      tokenData.error ||
      tokenData._rawText ||
      `Zoho OAuth token refresh failed with HTTP ${tokenRes.status}`;
    const err = new Error(errMsg);
    err.code = tokenData.error || 'ZOHO_OAUTH_ERROR';
    err.details = { httpStatus: tokenRes.status, raw: tokenData._rawText || undefined };
    throw err;
  }

  const expiresInSec = Number(tokenData.expires_in_sec || tokenData.expires_in || 3600);
  cachedAccessToken = tokenData.access_token;
  cachedTokenExpiresAt = now + Math.max(60, expiresInSec - 300) * 1000;
  return cachedAccessToken;
}

function getRetryAfterMs(res) {
  const header = res.headers && typeof res.headers.get === 'function'
    ? res.headers.get('retry-after')
    : null;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, SERVERLESS_RETRY_CAP_MS);
  }
  return 2000;
}

async function callZohoRecordEndpoint(url, payload, attempt = 1, forceTokenRefresh = false, method = 'POST') {
  const accessToken = await getAccessToken(forceTokenRefresh);
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Zoho-oauthtoken ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: payload ? JSON.stringify(payload) : undefined,
  });

  const rawText = await res.text();
  const json = parseJsonSafe(rawText);

  if (attempt === 1) {
    // 401 INVALID_TOKEN -> force refresh access token once
    if (res.status === 401 && json.code === 'INVALID_TOKEN') {
      return callZohoRecordEndpoint(url, payload, 2, true, method);
    }
    // 429 Rate Limit -> honor Retry-After (bounded for Vercel serverless timeout) and retry once
    if (res.status === 429) {
      await new Promise(resolve => setTimeout(resolve, getRetryAfterMs(res)));
      return callZohoRecordEndpoint(url, payload, 2, false, method);
    }
    // 5xx Transient Server Error -> wait (bounded for Vercel 10s serverless limit) and retry once
    if (res.status >= 500) {
      await new Promise(resolve => setTimeout(resolve, SERVERLESS_RETRY_CAP_MS));
      return callZohoRecordEndpoint(url, payload, 2, false, method);
    }
  }

  return { res, json, rawText };
}

/**
 * Create a new scholarship application record in Zoho CRM v8.0 (Leads module).
 * Uses standard Leads field API names only; never invents custom field API names.
 * If a unique field triggers DUPLICATE_DATA, falls back to /crm/v8/Leads/upsert
 * using the conflicting field's API name (or Email) so submissions are never lost.
 */
async function createScholarshipLead(input, description) {
  if (!isZohoConfigured()) {
    const err = new Error(
      'Zoho CRM environment variables (ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN) are not configured on the server.'
    );
    err.code = 'ZOHO_NOT_CONFIGURED';
    throw err;
  }

  const cfg = getZohoConfig();

  const record = {
    First_Name: input.firstName.slice(0, 40),
    Last_Name: input.lastName.slice(0, 80),
    Company: LEAD_COMPANY,
    Email: input.email.slice(0, 100),
    Phone: input.whatsapp,
    Mobile: input.whatsapp,
    City: input.city.slice(0, 255),
    State: input.state.slice(0, 120),
    Website_Bucket: WEBSITE_BUCKET,
    Description: description,
    // Private Google Drive links (custom Website fields on Leads)
    Application_Video: input.videoUrl,
    Income_Certificate: input.incomeCertificateUrl,
    Aadhaar_Front: input.aadhaarFrontUrl,
    Aadhaar_Back: input.aadhaarBackUrl,
  };

  // Only populate a custom Reference ID field when explicitly configured with a verified API name
  if (cfg.referenceIdField) {
    record[cfg.referenceIdField] = input.applicationId;
  }

  const leadsUrl = `${cfg.apiDomain}/crm/v8/Leads`;
  const createPayload = {
    data: [record],
    trigger: ['approval', 'workflow', 'blueprint'],
  };

  let { res, json, rawText } = await callZohoRecordEndpoint(leadsUrl, createPayload);
  let firstItem = Array.isArray(json.data) ? json.data[0] : null;

  // If Zoho rejects direct insert due to a unique constraint (DUPLICATE_DATA), gracefully upsert
  const isDuplicateError =
    firstItem && firstItem.status === 'error' && firstItem.code === 'DUPLICATE_DATA';

  if (isDuplicateError) {
    const dupField =
      firstItem.details && typeof firstItem.details.api_name === 'string'
        ? firstItem.details.api_name
        : 'Email';
    const checkFields = [dupField];
    if (dupField !== 'Email' && record.Email) {
      checkFields.push('Email');
    }

    const upsertPayload = {
      data: [record],
      duplicate_check_fields: checkFields,
      trigger: ['approval', 'workflow', 'blueprint'],
    };
    const upsertResult = await callZohoRecordEndpoint(
      `${leadsUrl}/upsert`,
      upsertPayload
    );
    res = upsertResult.res;
    json = upsertResult.json;
    rawText = upsertResult.rawText;
    firstItem = Array.isArray(json.data) ? json.data[0] : null;
  }

  const isConfirmedSuccess =
    res.ok &&
    firstItem &&
    firstItem.status === 'success' &&
    Boolean(firstItem.details && firstItem.details.id);

  if (!isConfirmedSuccess) {
    const code = (firstItem && firstItem.code) || json.code || `HTTP_${res.status}`;
    const message =
      (firstItem && firstItem.message) ||
      json.message ||
      (rawText ? rawText.slice(0, 300) : '') ||
      'Zoho CRM did not confirm record creation.';
    const err = new Error(`Zoho CRM error (${code}): ${message}`);
    err.code = code;
    err.details = (firstItem && firstItem.details) || json.details || {
      httpStatus: res.status,
      raw: rawText ? rawText.slice(0, 300) : undefined,
    };
    throw err;
  }

  return {
    synced: true,
    module: 'Leads',
    action: firstItem.action || 'insert',
    code: firstItem.code || 'SUCCESS',
    zohoId: firstItem.details.id,
  };
}

function zohoRequestError(action, { res, json, rawText }) {
  const item = Array.isArray(json.data) ? json.data[0] : null;
  const code = (item && item.code) || json.code || `HTTP_${res.status}`;
  const message = (item && item.message) || json.message || rawText.slice(0, 300);
  const err = new Error(`Zoho CRM could not ${action} (${code}): ${message}`);
  err.code = code;
  return err;
}

/** Read the given fields of one Lead. Returns null if the Lead no longer exists. */
async function getLead(leadId, fields) {
  const url = `${getZohoConfig().apiDomain}/crm/v8/Leads/${leadId}?fields=${fields.join(',')}`;
  const result = await callZohoRecordEndpoint(url, null, 1, false, 'GET');
  if (result.res.status === 204 || result.res.status === 404) return null;

  const lead = Array.isArray(result.json.data) ? result.json.data[0] : null;
  if (!result.res.ok || !lead) throw zohoRequestError('read the Lead', result);
  return lead;
}

/** Update fields on one Lead without starting any workflow, approval or blueprint. */
async function updateLead(leadId, fields) {
  const url = `${getZohoConfig().apiDomain}/crm/v8/Leads/${leadId}`;
  const result = await callZohoRecordEndpoint(url, { data: [fields], trigger: [] }, 1, false, 'PUT');
  const item = Array.isArray(result.json.data) ? result.json.data[0] : null;
  if (!result.res.ok || !item || item.status !== 'success') {
    throw zohoRequestError('update the Lead', result);
  }
}

module.exports = {
  getZohoConfig,
  isZohoConfigured,
  createScholarshipLead,
  getLead,
  updateLead,
};
