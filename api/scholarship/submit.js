/**
 * POST /api/scholarship/submit
 * Adds a completed Bharat Yoga Kranti online scholarship application to Zoho CRM.
 *
 * app.js calls this after the application is saved in Google Sheets + Drive, and
 * passes the reference ID issued there (AYK-BYK-OS2007-00001, ...), so the Sheet
 * row and the Zoho Lead carry the same ID.
 *
 * The record is sent via:
 *   1. Zoho Flow Webhook (ZOHO_FLOW_WEBHOOK_URL), OR
 *   2. Zoho CRM v8.0 REST API (ZOHO_CLIENT_ID + ZOHO_CLIENT_SECRET + ZOHO_REFRESH_TOKEN)
 */

const { isZohoConfigured, createScholarshipLead } = require('../zoho/client');

const WEBSITE_BUCKET = 'Bharatyogakrantionline';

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

function normalizeInput(body) {
  const text = key => String(body[key] || '').trim();
  const driveUrl = key => (/^https:\/\/(drive|docs)\.google\.com\/\S{1,220}$/.test(text(key)) ? text(key) : '');
  const input = {
    applicationId: text('applicationId'),
    firstName: text('firstName'),
    lastName: text('lastName'),
    age: text('age'),
    whatsapp: text('whatsapp'),
    email: text('email'),
    city: text('city'),
    state: text('state'),
    declarationsAccepted: body.declarationsAccepted === true,
    folderUrl: driveUrl('folderUrl'),
    videoUrl: driveUrl('videoUrl'),
    incomeCertificateUrl: driveUrl('incomeCertificateUrl'),
    aadhaarFrontUrl: driveUrl('aadhaarFrontUrl'),
    aadhaarBackUrl: driveUrl('aadhaarBackUrl'),
    utm_source: text('utm_source'),
    utm_medium: text('utm_medium'),
    utm_campaign: text('utm_campaign'),
    pageUrl: text('pageUrl'),
  };
  return input;
}

function buildSummaryText(input, submittedAtIST) {
  return [
    `Application Reference ID: ${input.applicationId}`,
    `Programme: Bharat Yoga Kranti — 100% Fully Funded Online Scholarship (200-Hour TTC – Online)`,
    `Submitted At: ${submittedAtIST}`,
    '',
    `First Name: ${input.firstName}`,
    `Last Name: ${input.lastName}`,
    `Age: ${input.age}`,
    `WhatsApp: ${input.whatsapp}`,
    `Email: ${input.email}`,
    `City: ${input.city}`,
    `State: ${input.state}`,
    '',
    input.folderUrl ? `Video & Documents (Google Drive): ${input.folderUrl}` : null,
    `Declarations Confirmed: All 5 accepted`,
    input.utm_source ? `UTM Source: ${input.utm_source}` : null,
    input.utm_medium ? `UTM Medium: ${input.utm_medium}` : null,
    input.utm_campaign ? `UTM Campaign: ${input.utm_campaign}` : null,
    input.pageUrl ? `Source Page: ${input.pageUrl}` : null,
  ]
    .filter(line => line !== null)
    .join('\n')
    .slice(0, 32000);
}

function validateInput(input) {
  const requiredFields = [
    ['applicationId', 'Application reference ID'],
    ['firstName', 'First name'],
    ['lastName', 'Last name'],
    ['whatsapp', 'WhatsApp number'],
    ['email', 'Email address'],
    ['city', 'City'],
    ['state', 'State'],
  ];
  for (const [key, label] of requiredFields) {
    if (!input[key]) return `${label} is required.`;
  }

  if (!/^[A-Z0-9-]{5,40}$/i.test(input.applicationId)) {
    return 'Application reference ID is not valid.';
  }
  if (!/^\d{10}$/.test(input.whatsapp)) {
    return 'WhatsApp number must be exactly 10 digits.';
  }
  const age = Number(input.age);
  if (!Number.isInteger(age) || age < 18 || age > 45) {
    return 'This programme is open to applicants aged 18 to 45 years.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    return 'Please enter a valid email address.';
  }
  if (!input.declarationsAccepted) {
    return 'All declaration checkboxes must be accepted before submitting.';
  }
  return null;
}

async function sendToZohoFlow(webhookUrl, input, now) {
  const submittedAtIST = formatIstTimestamp(now);

  // Keep these key names: the Zoho Flow maps them to the Lead's fields.
  const flowPayload = {
    applicationId: input.applicationId,
    submittedAt: now.toISOString(),
    submittedAtIST,
    firstName: input.firstName,
    lastName: input.lastName,
    fullName: `${input.firstName} ${input.lastName}`,
    age: input.age,
    mobile: input.whatsapp, // the form asks for one number
    whatsapp: input.whatsapp,
    email: input.email,
    city: input.city,
    state: input.state,
    folderUrl: input.folderUrl,
    videoUrl: input.videoUrl,
    incomeCertificateUrl: input.incomeCertificateUrl,
    aadhaarFrontUrl: input.aadhaarFrontUrl,
    aadhaarBackUrl: input.aadhaarBackUrl,
    leadSource: 'Bharat Yoga Kranti Online Scholarship',
    leadStatus: 'Scholarship Application Received',
    Website_Bucket: WEBSITE_BUCKET,
    declarationsAccepted: 'Yes (All 5 confirmed)',
    fullSummary: buildSummaryText(input, submittedAtIST),
    utm_source: input.utm_source,
    utm_medium: input.utm_medium,
    utm_campaign: input.utm_campaign,
    pageUrl: input.pageUrl,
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

    const input = normalizeInput(body);
    const validationError = validateInput(input);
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

    const now = new Date();
    const zohoResult = flowWebhookUrl
      ? await sendToZohoFlow(flowWebhookUrl, input, now)
      : await createScholarshipLead(input, buildSummaryText(input, formatIstTimestamp(now)));

    return res.status(200).json({
      ok: true,
      applicationId: input.applicationId,
      submittedAt: now.toISOString(),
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
