/**
 * GET /api/scholarship/count
 * Returns the current Bharat Yoga Kranti online scholarship submission count
 * without incrementing the sequence counter.
 *
 * Reads from the same backing store as /api/scholarship/submit:
 *   1. Upstash Redis / Vercel KV key `ayk_os_application_seq`
 *   2. Local `.sequence-counter.json` (outside Vercel)
 *   3. Falls back to `SEQUENCE_START_OFFSET` (default 0)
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
    // 1. Atomic Redis / Vercel KV GET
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
