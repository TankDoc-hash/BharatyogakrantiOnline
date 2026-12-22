/**
 * GET /api/scholarship/config
 * Returns non-secret client configuration so the form can upload videos,
 * Income Certificate, and Aadhaar documents directly to Google Apps Script
 * (bypassing Vercel's 4.5 MB serverless body limit).
 */

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  res.setHeader('Cache-Control', 'no-store, max-age=0');

  const appsScriptUrl = (process.env.GOOGLE_APPS_SCRIPT_URL || '').trim();
  return res.status(200).json({
    ok: true,
    configured: Boolean(appsScriptUrl),
    appsScriptUrl,
  });
};
