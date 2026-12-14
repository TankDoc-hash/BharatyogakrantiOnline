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

function splitFullName(fullName) {
  const cleaned = String(fullName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return { First_Name: '', Last_Name: 'Scholarship Applicant' };
  }
  const parts = cleaned.split(' ');
  if (parts.length === 1) {
    return { First_Name: '', Last_Name: parts[0].slice(0, 80) };
  }
  const lastName = parts.pop().slice(0, 80);
  const firstName = parts.join(' ').slice(0, 40);
  return { First_Name: firstName, Last_Name: lastName };
}

function buildApplicationDescription(applicationId, input, submittedAt) {
  const lines = [
    `Application Reference ID: ${applicationId}`,
    `Programme: Bharat Yoga Kranti — 100% Fully Funded Online Scholarship (200-Hour TTC – Online)`,
    `Submitted At (UTC): ${submittedAt}`,
    '',
    '--- Personal Details ---',
    `Full Name: ${input.fullName || ''}`,
    `Date of Birth: ${input.dob || ''}`,
    `Gender: ${input.gender || ''}`,
    `Mobile Number: ${input.mobile || ''}`,
    input.whatsapp ? `WhatsApp Number: ${input.whatsapp}` : null,
    `Email Address: ${input.email || ''}`,
    `City / District: ${input.city || ''}`,
    `State: ${input.state || ''}`,
    input.pinCode ? `PIN Code: ${input.pinCode}` : null,
    '',
    '--- Educational & Financial Background ---',
    `Highest Educational Qualification: ${input.qualification || ''}`,
    `Current Occupation: ${input.occupation || ''}`,
    `Annual Family Income: ${input.income || ''}`,
    `Previous Yoga Experience: ${input.experience || ''}`,
    '',
    '--- Scholarship Questionnaire ---',
    `1. Why would you like to apply for this scholarship?`,
    `${input.whyScholarship || ''}`,
    '',
    `2. Why would you like to become a Yoga teacher?`,
    `${input.whyTeacher || ''}`,
    '',
    '--- Batch Selection & Declarations ---',
    `Preferred Batch: ${input.preferredBatch || ''}`,
    `Preferred Time Slot: ${input.timeSlot || ''}`,
    `Information Accurate: ${input.declAccurate ? 'Yes' : 'No'}`,
    `Commit to 200-Hour Programme: ${input.declComplete ? 'Yes' : 'No'}`,
    `Discipline & Conduct Agreed: ${input.declDiscipline ? 'Yes' : 'No'}`,
    `Subject to Scholarship Selection: ${input.declSelection ? 'Yes' : 'No'}`,
    `Communication Consent: ${input.declConsent ? 'Yes' : 'No'}`,
    input.utm_source || input.utm_medium || input.utm_campaign ? '' : null,
    input.utm_source ? `UTM Source: ${input.utm_source}` : null,
    input.utm_medium ? `UTM Medium: ${input.utm_medium}` : null,
    input.utm_campaign ? `UTM Campaign: ${input.utm_campaign}` : null,
    input.utm_content ? `UTM Content: ${input.utm_content}` : null,
    input.utm_term ? `UTM Term: ${input.utm_term}` : null,
    input.pageUrl ? `Source Page: ${input.pageUrl}` : null,
  ].filter(line => line !== null);

  return lines.join('\n').slice(0, 32000);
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

async function callZohoRecordEndpoint(url, payload, attempt = 1, forceTokenRefresh = false) {
  const accessToken = await getAccessToken(forceTokenRefresh);
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Zoho-oauthtoken ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const rawText = await res.text();
  const json = parseJsonSafe(rawText);

  if (attempt === 1) {
    // 401 INVALID_TOKEN -> force refresh access token once
    if (res.status === 401 && json.code === 'INVALID_TOKEN') {
      return callZohoRecordEndpoint(url, payload, 2, true);
    }
    // 429 Rate Limit -> honor Retry-After (bounded for Vercel serverless timeout) and retry once
    if (res.status === 429) {
      await new Promise(resolve => setTimeout(resolve, getRetryAfterMs(res)));
      return callZohoRecordEndpoint(url, payload, 2, false);
    }
    // 5xx Transient Server Error -> wait (bounded for Vercel 10s serverless limit) and retry once
    if (res.status >= 500) {
      await new Promise(resolve => setTimeout(resolve, SERVERLESS_RETRY_CAP_MS));
      return callZohoRecordEndpoint(url, payload, 2, false);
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
async function createScholarshipLead(applicationId, input, submittedAt) {
  if (!isZohoConfigured()) {
    const err = new Error(
      'Zoho CRM environment variables (ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN) are not configured on the server.'
    );
    err.code = 'ZOHO_NOT_CONFIGURED';
    throw err;
  }

  const cfg = getZohoConfig();
  const { First_Name, Last_Name } = splitFullName(input.fullName);

  const record = {
    First_Name,
    Last_Name,
    Email: String(input.email || '').trim().slice(0, 100),
    Phone: String(input.mobile || '').trim().slice(0, 30),
    Mobile: String(input.whatsapp || input.mobile || '').trim().slice(0, 30),
    City: String(input.city || '').trim().slice(0, 100),
    State: String(input.state || '').trim().slice(0, 100),
    Lead_Source: input.utm_source
      ? `Bharat Yoga Kranti Online Scholarship (${String(input.utm_source).trim().slice(0, 50)})`
      : 'Bharat Yoga Kranti Online Scholarship',
    Lead_Status: 'Scholarship Application Received',
    Website_Bucket: WEBSITE_BUCKET,
    Description: buildApplicationDescription(applicationId, input, submittedAt),
  };

  if (input.pinCode) {
    record.Zip_Code = String(input.pinCode).trim().slice(0, 30);
  }

  // Only populate a custom Reference ID field when explicitly configured with a verified API name
  if (cfg.referenceIdField) {
    record[cfg.referenceIdField] = applicationId;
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

module.exports = {
  getZohoConfig,
  isZohoConfigured,
  createScholarshipLead,
};
