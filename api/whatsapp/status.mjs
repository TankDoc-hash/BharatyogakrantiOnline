/**
 * /api/whatsapp/status
 * Receives Meta's reports about our WhatsApp messages and records them on the Zoho Lead.
 *
 * GET   Meta's one-time address check (WHATSAPP_VERIFY_TOKEN)
 * POST  Status reports, signed by Meta with WHATSAPP_APP_SECRET
 *
 * Reports can arrive twice, late or out of order, so each one is merged into what the
 * Lead already shows. A non-200 answer makes Meta send the report again, for up to 7 days.
 *
 * This is an .mjs file with GET and POST exports because the signature covers the
 * unparsed body, which Vercel only gives to this type of function.
 *
 * Setup: WHATSAPP_SETUP.md
 */

import crypto from 'node:crypto';
import zoho from '../zoho/client.js';
import shared from './_shared.js';

const { getLead, updateLead } = zoho;
const { CALLBACK_PREFIX, FIELD, env, safeEqual, currentStatus, describeMetaError } = shared;

const RANK = { '': 0, Sending: 1, Sent: 2, Delivered: 3, Read: 4 };
const STATUS_NAME = { sent: 'Sent', delivered: 'Delivered', read: 'Read', failed: 'Failed' };

function reply(status, text) {
  return new Response(text, { status, headers: { 'Content-Type': 'text/plain' } });
}

/** Unix seconds to Zoho's date-time format, in Indian time. */
function toZohoTime(unixSeconds) {
  const ist = new Date((Number(unixSeconds) + 5.5 * 60 * 60) * 1000);
  return `${ist.toISOString().slice(0, 19)}+05:30`;
}

function earlier(current, candidate) {
  return !current || Date.parse(candidate) < Date.parse(current) ? candidate : current;
}

/** Work out which Lead fields these reports change. */
export function changesFor(lead, reports) {
  const next = {
    [FIELD.status]: currentStatus(lead),
    [FIELD.sentTime]: lead[FIELD.sentTime] || null,
    [FIELD.receivedTime]: lead[FIELD.receivedTime] || null,
    [FIELD.messageId]: lead[FIELD.messageId] || null,
    [FIELD.error]: lead[FIELD.error] || null,
  };
  const before = { ...next };

  for (const report of reports) {
    // A report about an older message to the same Lead
    if (next[FIELD.messageId] && next[FIELD.messageId] !== report.id) continue;

    const firstReport = !next[FIELD.messageId];
    const status = STATUS_NAME[report.status];
    const time = toZohoTime(report.timestamp);
    next[FIELD.messageId] = report.id;

    if (status === 'Failed') {
      if (!next[FIELD.receivedTime]) {
        next[FIELD.status] = 'Failed';
        next[FIELD.error] = describeMetaError(report.errors && report.errors[0]);
      }
      continue;
    }

    if (status === 'Sent') {
      next[FIELD.sentTime] = earlier(next[FIELD.sentTime], time);
    } else {
      // Meta skips "delivered" when the chat is open, so "read" also counts as received
      next[FIELD.receivedTime] = earlier(next[FIELD.receivedTime], time);
    }

    // "Failed" stands unless the message arrived after all, or our own send call got no answer
    const failed = next[FIELD.status] === 'Failed';
    if (failed && status === 'Sent' && !firstReport) continue;
    if (failed || RANK[status] > RANK[next[FIELD.status]]) {
      next[FIELD.status] = status;
      next[FIELD.error] = null;
    }
  }

  // Two reports saved at the same moment can leave the status behind the received time
  if (next[FIELD.receivedTime] && !['Delivered', 'Read'].includes(next[FIELD.status])) {
    next[FIELD.status] = 'Delivered';
    next[FIELD.error] = null;
  }

  return Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== before[key]));
}

/** Our own messages' reports, grouped by Lead ID. */
function reportsByLead(payload) {
  const groups = new Map();
  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      const value = change.value || {};
      const phoneNumberId = value.metadata && value.metadata.phone_number_id;
      if (change.field !== 'messages' || phoneNumberId !== env('WHATSAPP_PHONE_NUMBER_ID')) continue;

      for (const report of value.statuses || []) {
        const callback = String(report.biz_opaque_callback_data || '');
        const leadId = callback.startsWith(CALLBACK_PREFIX) ? callback.slice(CALLBACK_PREFIX.length) : '';
        if (!/^\d{10,25}$/.test(leadId) || !Object.hasOwn(STATUS_NAME, report.status)) continue;
        if (!report.id || !(Number(report.timestamp) > 0)) continue;
        groups.set(leadId, [...(groups.get(leadId) || []), report]);
      }
    }
  }
  return groups;
}

async function recordReports(leadId, reports) {
  // The second pass catches another report that was saved between our read and our write
  for (let pass = 0; pass < 2; pass += 1) {
    const lead = await getLead(leadId, Object.values(FIELD));
    if (!lead) return;
    const changes = changesFor(lead, reports);
    if (Object.keys(changes).length === 0) return;
    await updateLead(leadId, changes);
  }
}

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const verifyToken = env('WHATSAPP_VERIFY_TOKEN');
  if (
    !verifyToken ||
    params.get('hub.mode') !== 'subscribe' ||
    !safeEqual(params.get('hub.verify_token') || '', verifyToken)
  ) {
    return reply(403, 'Forbidden');
  }
  return reply(200, params.get('hub.challenge') || '');
}

export async function POST(request) {
  const appSecret = env('WHATSAPP_APP_SECRET');
  if (!appSecret) return reply(503, 'Not configured');

  const rawBody = Buffer.from(await request.arrayBuffer());
  const expected = `sha256=${crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex')}`;
  if (!safeEqual(request.headers.get('x-hub-signature-256') || '', expected)) {
    return reply(401, 'Invalid signature');
  }

  let payload;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return reply(400, 'Invalid JSON');
  }

  let failed = false;
  for (const [leadId, reports] of reportsByLead(payload)) {
    try {
      await recordReports(leadId, reports);
    } catch (err) {
      failed = true;
      console.error(`[WhatsApp status] Lead ${leadId} not updated:`, err.code || 'ERROR', err.message);
    }
  }
  return failed ? reply(500, 'Try again') : reply(200, 'OK');
}
