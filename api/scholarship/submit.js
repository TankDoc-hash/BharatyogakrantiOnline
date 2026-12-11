/**
 * POST /api/scholarship/submit
 * Validates a Bharat Yoga Kranti online scholarship application, generates a
 * collision-resistant Unique Application Reference ID (BYK-YYMMDD-XXXXXX),
 * and sends the complete record to Zoho CRM via:
 *   1. Zoho Flow Webhook (ZOHO_FLOW_WEBHOOK_URL) — easiest 1-URL setup, OR
 *   2. Zoho CRM v8.0 REST API (ZOHO_CLIENT_ID + ZOHO_CLIENT_SECRET + ZOHO_REFRESH_TOKEN)
 */

const crypto = require('crypto');
const { isZohoConfigured, createScholarshipLead } = require('../zoho/client');

const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateUniqueApplicationId() {
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const yy = String(istNow.getUTCFullYear()).slice(-2);
  const mm = String(istNow.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(istNow.getUTCDate()).padStart(2, '0');

  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }

  return `BYK-${yy}${mm}${dd}-${suffix}`;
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

  const cleanMobile = String(body.mobile).replace(/\D/g, '');
  if (cleanMobile.length < 10 || cleanMobile.length > 15) {
    return 'Please enter a valid mobile number.';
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
    leadSource: 'Bharat Yoga Kranti Online Scholarship',
    leadStatus: 'Scholarship Application Received',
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

    const applicationId = generateUniqueApplicationId();
    const now = new Date();
    const submittedAt = now.toISOString();

    const zohoResult = flowWebhookUrl
      ? await sendToZohoFlow(flowWebhookUrl, applicationId, body, now)
      : await createScholarshipLead(applicationId, body, submittedAt);

    return res.status(200).json({
      ok: true,
      applicationId,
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
