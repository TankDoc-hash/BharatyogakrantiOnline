/**
 * GET /api/scholarship/count
 * Returns the current Bharat Yoga Kranti online scholarship submission count
 * without incrementing the sequence counter.
 *
 * Reads from the backing store in priority order:
 *   1. Google Apps Script Web App (`GOOGLE_APPS_SCRIPT_URL`) — live Sheet row count
 *   2. Upstash Redis / Vercel KV key `ayk_os_application_seq`
 *   3. Local `.sequence-counter.json` (outside Vercel)
 *   4. Falls back to `BASE_SUBMISSION_COUNT + SEQUENCE_START_OFFSET`
 */

const fs = require('fs');
const path = require('path');

const REDIS_COUNTER_KEY = 'ayk_os_application_seq';
const BASE_SUBMISSION_COUNT = 100;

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

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  res.setHeader('Cache-Control', 'no-store, max-age=0');

  const offset =
    BASE_SUBMISSION_COUNT +
    Math.max(0, parseInt(process.env.SEQUENCE_START_OFFSET || '0', 10) || 0);

  try {
    // 1. Live Google Sheet count via Google Apps Script Web App
    const appsScriptUrl = (process.env.GOOGLE_APPS_SCRIPT_URL || '').trim();
    if (appsScriptUrl) {
      const separator = appsScriptUrl.includes('?') ? '&' : '?';
      const gsRes = await fetch(`${appsScriptUrl}${separator}action=count`, {
        method: 'GET',
        redirect: 'follow',
      });
      const gsJson = await gsRes.json().catch(() => ({}));
      if (gsRes.ok && gsJson && gsJson.ok && typeof gsJson.count === 'number') {
        return res.status(200).json({
          ok: true,
          count: offset + Math.max(0, Math.floor(gsJson.count)),
          source: 'google_sheets',
        });
      }
      console.warn(
        '[Submission Count] Google Sheets read failed:',
        gsRes.status,
        gsJson.error || ''
      );
    }

    // 2. Atomic Redis / Vercel KV GET
    const redis = getRedisRestConfig();
    if (redis) {
      const response = await fetch(
        `${redis.url}/get/${encodeURIComponent(REDIS_COUNTER_KEY)}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${redis.token}` },
        }
      );
      const json = await response.json().catch(() => ({}));
      if (response.ok) {
        const raw = json.result;
        const parsed =
          raw === null || raw === undefined
            ? 0
            : Math.max(0, parseInt(String(raw), 10) || 0);
        return res.status(200).json({
          ok: true,
          count: offset + parsed,
          source: 'redis',
        });
      }
      console.warn(
        '[Submission Count] Redis read failed:',
        response.status,
        json.error || ''
      );
    }

    // 2. Local filesystem counter (outside Vercel)
    if (!process.env.VERCEL) {
      const counterPath = path.join(
        __dirname,
        '..',
        '..',
        '.sequence-counter.json'
      );
      if (fs.existsSync(counterPath)) {
        const parsed = JSON.parse(fs.readFileSync(counterPath, 'utf8'));
        const last =
          typeof parsed.last === 'number' && Number.isFinite(parsed.last)
            ? Math.max(0, Math.floor(parsed.last))
            : 0;
        return res.status(200).json({
          ok: true,
          count: offset + last,
          source: 'local_file',
        });
      }
    }

    return res.status(200).json({
      ok: true,
      count: offset,
      source: 'default',
    });
  } catch (err) {
    console.error('[Submission Count Error]', err.message);
    return res.status(200).json({
      ok: true,
      count: offset,
      source: 'fallback',
    });
  }
};
