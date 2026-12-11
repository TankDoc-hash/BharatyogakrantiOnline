/**
 * POST /api/scholarship/submit
 * Validates a Bharat Yoga Kranti online scholarship application, generates a
 * collision-resistant Unique Application Reference ID (BYK-YYMMDD-XXXX),
 * and stores the complete record into Zoho CRM v8.0.
 */

const crypto = require('crypto');
const { createScholarshipLead } = require('../zoho/client');

const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateUniqueApplicationId() {
  // Format IST date as YYMMDD
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const yy = String(istNow.getUTCFullYear()).slice(-2);
  const mm = String(istNow.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(istNow.getUTCDate()).padStart(2, '0');

  // 4 cryptographically random unambiguous characters + 2-digit sequence/random suffix
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }

  return `BYK-${yy}${mm}${dd}-${suffix}`;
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

    const applicationId = generateUniqueApplicationId();
    const submittedAt = new Date().toISOString();

    const zohoResult = await createScholarshipLead(applicationId, body, submittedAt);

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

    if (err.code === 'ZOHO_NOT_CONFIGURED') {
      return res.status(503).json({
        ok: false,
        code: 'ZOHO_NOT_CONFIGURED',
        error:
          'Zoho CRM is not configured yet on this deployment. Add ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, and ZOHO_REFRESH_TOKEN in Vercel Environment Variables.',
      });
    }

    return res.status(502).json({
      ok: false,
      code: err.code || 'ZOHO_SYNC_FAILED',
      error:
        'Could not save your application to Zoho CRM right now. Please try again in a moment.',
      details: process.env.NODE_ENV === 'development' ? err.message : undefined,
    });
  }
};
