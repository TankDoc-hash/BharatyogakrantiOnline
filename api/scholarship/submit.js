/**
 * POST /api/scholarship/submit
 * Validates a Bharat Yoga Kranti online scholarship application, generates a
 * sequential Unique Application Reference ID (AYK-OS00001, AYK-OS00002, ...),
 * and sends the complete record to Zoho CRM via:
 *   1. Zoho Flow Webhook (ZOHO_FLOW_WEBHOOK_URL) — easiest 1-URL setup, OR
 *   2. Zoho CRM v8.0 REST API (ZOHO_CLIENT_ID + ZOHO_CLIENT_SECRET + ZOHO_REFRESH_TOKEN)
 *
 * Persistent Sequential Counter on Vercel:
 *   Connect Upstash Redis / Vercel KV in Vercel Dashboard -> Storage
 *   (auto-injects KV_REST_API_URL + KV_REST_API_TOKEN or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN)
 *   for 100% atomic, never-resetting sequential IDs across all serverless instances.
 */

const fs = require('fs');
const path = require('path');
const { isZohoConfigured, createScholarshipLead } = require('../zoho/client');

const SEQUENCE_PREFIX = 'AYK-OS';
const SEQUENCE_PAD_LENGTH = 5;
const REDIS_COUNTER_KEY = 'ayk_os_application_seq';
const WEBSITE_BUCKET = 'Bharatyogakrantionline';

let inMemorySequence = 0;

function formatSequentialId(num) {
  return `${SEQUENCE_PREFIX}${String(num).padStart(SEQUENCE_PAD_LENGTH, '0')}`;
}

function getRedisRestConfig() {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '');
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ''
  ).trim();
  return url && token ? { url, token } : null;
}

async function getNextSequenceNumber() {
  const offset = Math.max(0, parseInt(process.env.SEQUENCE_START_OFFSET || '0', 10) || 0);

  // 1. Atomic Redis / Vercel KV INCR (production-grade persistent sequence across all serverless instances)
  const redis = getRedisRestConfig();
  if (redis) {
    const res = await fetch(`${redis.url}/incr/${encodeURIComponent(REDIS_COUNTER_KEY)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${redis.token}` },
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && typeof json.result === 'number' && Number.isFinite(json.result)) {
      return { seq: offset + json.result, persistence: 'redis_atomic' };
    }
    throw new Error(
      `Sequence counter store failed (HTTP ${res.status}): ${json.error || 'unexpected response'}`
    );
  }

  // 2. Local filesystem counter (for local dev testing outside Vercel)
  if (!process.env.VERCEL) {
    try {
      const counterPath = path.join(__dirname, '..', '..', '.sequence-counter.json');
      let current = 0;
      if (fs.existsSync(counterPath)) {
        const parsed = JSON.parse(fs.readFileSync(counterPath, 'utf8'));
        if (typeof parsed.last === 'number' && Number.isFinite(parsed.last)) {
          current = parsed.last;
        }
      }
      const next = current + 1;
      fs.writeFileSync(counterPath, JSON.stringify({ last: next }, null, 2), 'utf8');
      return { seq: offset + next, persistence: 'local_file' };
    } catch {
      // Fall through to in-memory counter if filesystem is read-only
    }
  }

  // 3. Fallback in-memory counter (warns in logs until Upstash Redis / Vercel KV is connected)
  inMemorySequence += 1;
  console.warn(
    '[Sequence Counter] Upstash Redis / Vercel KV not connected — using ephemeral in-memory counter. Connect Upstash Redis in Vercel Storage for permanent sequential IDs across cold starts.'
  );
  return { seq: offset + inMemorySequence, persistence: 'ephemeral_memory' };
}

function formatIstTimestamp(date) {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = ist.getUTCFullYear();
  const hh = String(ist.getUTCHours()).padStart(2, '0');
  const min = String(ist.getUTCMinutes()).padStart(2, '0');
  const ss = String(ist.getUTCSeconds()).padStart(2, '0');
  return `${dd}-${mm}-${yyyy} ${hh}:${min}:${ss} IST`;
}

function splitName(fullName) {
  const cleaned = String(fullName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return { firstName: '', lastName: 'Scholarship Applicant' };
  const parts = cleaned.split(' ');
  if (parts.length === 1) return { firstName: '', lastName: parts[0] };
  const lastName = parts.pop();
  return { firstName: parts.join(' '), lastName };
}

function buildSummaryText(applicationId, body, submittedAtIST) {
  return [
    `Application Reference ID: ${applicationId}`,
    `Programme: Bharat Yoga Kranti — 100% Fully Funded Online Scholarship (200-Hour TTC – Online)`,
    `Submitted At: ${submittedAtIST}`,
    '',
    `Full Name: ${body.fullName || ''}`,
    `Date of Birth: ${body.dob || ''}`,
    `Gender: ${body.gender || ''}`,
    `Mobile: ${body.mobile || ''}`,
    body.whatsapp ? `WhatsApp: ${body.whatsapp}` : null,
    `Email: ${body.email || ''}`,
    `City / District: ${body.city || ''}`,
    `State: ${body.state || ''}`,
    body.pinCode ? `PIN Code: ${body.pinCode}` : null,
    '',
    `Highest Qualification: ${body.qualification || ''}`,
    `Current Occupation: ${body.occupation || ''}`,
    `Annual Family Income: ${body.income || ''}`,
    `Previous Yoga Experience: ${body.experience || ''}`,
    `Preferred Batch: ${body.preferredBatch || ''}`,
    `Preferred Time Slot: ${body.timeSlot || ''}`,
    '',
    `1. Why would you like to apply for this scholarship?`,
    `${body.whyScholarship || ''}`,
    '',
    `2. Why would you like to become a Yoga teacher?`,
    `${body.whyTeacher || ''}`,
    '',
    `Declarations Confirmed: All 5 accepted`,
  ]
    .filter(line => line !== null)
    .join('\n');
}

function validatePayload(body) {
  const requiredFields = [
    ['fullName', 'Full name'],
    ['dob', 'Date of birth'],
    ['gender', 'Gender'],
    ['mobile', 'Mobile number'],
    ['email', 'Email address'],
    ['state', 'State'],
    ['city', 'City / District'],
    ['qualification', 'Highest educational qualification'],
    ['occupation', 'Current occupation'],
    ['income', 'Annual family income'],
    ['experience', 'Previous Yoga experience'],
    ['whyScholarship', 'Why would you like to apply for this scholarship?'],
    ['whyTeacher', 'Why would you like to become a Yoga teacher?'],
    ['preferredBatch', 'Preferred batch'],
    ['timeSlot', 'Preferred time slot'],
  ];

  for (const [key, label] of requiredFields) {
    if (!body[key] || !String(body[key]).trim()) {
      return `${label} is required.`;
    }
  }

  const email = String(body.email).trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Please enter a valid email address.';
  }

  const mobile = String(body.mobile || '').trim();
  if (!/^\d{10}$/.test(mobile)) {
    return 'Mobile number must be exactly 10 digits.';
  }

  const whatsapp = String(body.whatsapp || '').trim();
  if (whatsapp && !/^\d{10}$/.test(whatsapp)) {
    return 'WhatsApp number must be exactly 10 digits.';
  }

  const requiredDeclarations = [
    'declAccurate',
    'declComplete',
    'declDiscipline',
    'declSelection',
    'declConsent',
  ];
  for (const decl of requiredDeclarations) {
    if (!body[decl]) {
      return 'All declaration checkboxes must be accepted before submitting.';
    }
  }

  return null;
}

async function sendToZohoFlow(webhookUrl, applicationId, body, now) {
  const submittedAt = now.toISOString();
  const submittedAtIST = formatIstTimestamp(now);
  const { firstName, lastName } = splitName(body.fullName);

  const flowPayload = {
    applicationId,
    submittedAt,
    submittedAtIST,
    firstName,
    lastName,
    fullName: String(body.fullName || '').trim(),
    dob: String(body.dob || '').trim(),
    gender: String(body.gender || '').trim(),
    mobile: String(body.mobile || '').trim(),
    whatsapp: String(body.whatsapp || body.mobile || '').trim(),
    email: String(body.email || '').trim(),
    city: String(body.city || '').trim(),
    state: String(body.state || '').trim(),
    pinCode: String(body.pinCode || '').trim(),
    qualification: String(body.qualification || '').trim(),
    occupation: String(body.occupation || '').trim(),
    income: String(body.income || '').trim(),
    experience: String(body.experience || '').trim(),
    whyScholarship: String(body.whyScholarship || '').trim(),
    whyTeacher: String(body.whyTeacher || '').trim(),
    preferredBatch: String(body.preferredBatch || '').trim(),
    timeSlot: String(body.timeSlot || '').trim(),
    leadSource: 'Bharat Yoga Kranti Online Scholarship',
    leadStatus: 'Scholarship Application Received',
    Website_Bucket: WEBSITE_BUCKET,
    declarationsAccepted: 'Yes (All 5 confirmed)',
    fullSummary: buildSummaryText(applicationId, body, submittedAtIST),
    utm_source: String(body.utm_source || '').trim(),
    utm_medium: String(body.utm_medium || '').trim(),
    utm_campaign: String(body.utm_campaign || '').trim(),
    pageUrl: String(body.pageUrl || '').trim(),
  };

  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(flowPayload),
  });

  const rawText = await res.text().catch(() => '');
  if (!res.ok) {
    const err = new Error(
      `Zoho Flow webhook returned HTTP ${res.status}${rawText ? `: ${rawText.slice(0, 200)}` : ''}`
    );
    err.code = `ZOHO_FLOW_HTTP_${res.status}`;
    throw err;
  }

  return {
    synced: true,
    via: 'zoho_flow_webhook',
    status: res.status,
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  try {
    const body =
      typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};

    const validationError = validatePayload(body);
    if (validationError) {
      return res.status(400).json({ ok: false, error: validationError });
    }

    const flowWebhookUrl = (process.env.ZOHO_FLOW_WEBHOOK_URL || '').trim();
    if (!flowWebhookUrl && !isZohoConfigured()) {
      return res.status(503).json({
        ok: false,
        code: 'ZOHO_NOT_CONFIGURED',
        error:
          'Zoho CRM is not connected yet. Set ZOHO_FLOW_WEBHOOK_URL (recommended) or Zoho OAuth credentials in Vercel Environment Variables.',
      });
    }

    const { seq, persistence } = await getNextSequenceNumber();
    const applicationId = formatSequentialId(seq);
    const now = new Date();
    const submittedAt = now.toISOString();

    const zohoResult = flowWebhookUrl
      ? await sendToZohoFlow(flowWebhookUrl, applicationId, body, now)
      : await createScholarshipLead(applicationId, body, submittedAt);

    return res.status(200).json({
      ok: true,
      applicationId,
      sequencePersistence: persistence,
      submittedAt,
      zoho: zohoResult,
    });
  } catch (err) {
    console.error(
      '[Scholarship Zoho CRM Submission Error]',
      err.code || 'ERROR',
      err.message,
      err.details ? JSON.stringify(err.details) : ''
    );

    return res.status(502).json({
      ok: false,
      code: err.code || 'ZOHO_SYNC_FAILED',
      error:
        'Could not save your application to Zoho CRM right now. Please try again in a moment.',
      details: process.env.NODE_ENV === 'development' ? err.message : undefined,
    });
  }
};
