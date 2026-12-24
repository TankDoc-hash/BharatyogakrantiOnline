/**
 * POST /api/whatsapp/send
 * Sends the "application received" WhatsApp message to one new Zoho Lead.
 *
 * Called by a Zoho CRM workflow rule when a scholarship Lead is created:
 *   Header: x-workflow-secret: <ZOHO_WORKFLOW_SECRET>
 *   Body:   {"leadId": "<Lead ID>"}
 *
 * WHATSAPP_SENDING_ENABLED decides who gets messages:
 *   true  every new scholarship Lead
 *   test  only the numbers in WHATSAPP_TEST_NUMBERS
 *   anything else, or not set: nobody
 *
 * Setup: WHATSAPP_SETUP.md
 */

const { isZohoConfigured, getLead, updateLead } = require('../zoho/client');
const { CALLBACK_PREFIX, FIELD, MAX_TEXT_LENGTH, env, safeEqual, currentStatus, describeMetaError } =
  require('./_shared');

const GRAPH_API_VERSION = 'v27.0';
const DEFAULT_TEMPLATE_NAME = 'byk_application_received';
const TEMPLATE_LANGUAGE = 'en';
const WEBSITE_BUCKET = 'Bharatyogakrantionline';
const SEND_TIMEOUT_MS = 15000;
// Protects older Leads if the Zoho rule is ever set to run on edits too
const MAX_LEAD_AGE_MS = 24 * 60 * 60 * 1000;

/** Indian mobile number as Meta expects it: country code and number, digits only. */
function toWhatsappNumber(value) {
  const digits = String(value || '').replace(/\D/g, '').replace(/^0+/, '');
  if (/^[6-9]\d{9}$/.test(digits)) return `91${digits}`;
  if (/^91[6-9]\d{9}$/.test(digits)) return digits;
  return '';
}

function isTestNumber(number) {
  return env('WHATSAPP_TEST_NUMBERS').split(',').map(toWhatsappNumber).filter(Boolean).includes(number);
}

/** Meta rejects template values that contain line breaks, tabs or long runs of spaces. */
function templateValue(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function reasonToSkip(lead) {
  if (!lead) return 'lead_not_found';
  if (lead.Website_Bucket !== WEBSITE_BUCKET) return 'not_a_scholarship_lead';
  if (currentStatus(lead) || lead[FIELD.messageId]) return 'already_handled';
  if (!(Date.now() - Date.parse(lead.Created_Time) < MAX_LEAD_AGE_MS)) return 'lead_too_old';
  return '';
}

async function sendTemplate(leadId, to, values) {
  const res = await fetch(
    `https://graph.facebook.com/${GRAPH_API_VERSION}/${env('WHATSAPP_PHONE_NUMBER_ID')}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env('WHATSAPP_ACCESS_TOKEN')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'template',
        template: {
          name: env('WHATSAPP_TEMPLATE_NAME') || DEFAULT_TEMPLATE_NAME,
          language: { code: TEMPLATE_LANGUAGE },
          components: [
            { type: 'body', parameters: values.map(text => ({ type: 'text', text })) },
          ],
        },
        biz_opaque_callback_data: `${CALLBACK_PREFIX}${leadId}`,
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    }
  );

  const json = await res.json().catch(() => ({}));
  const messageId = json.messages && json.messages[0] && json.messages[0].id;
  if (!res.ok || !messageId) {
    const err = new Error(describeMetaError(json.error || { code: `HTTP ${res.status}` }));
    err.isMetaAnswer = true;
    throw err;
  }
  return messageId;
}

async function markFailed(leadId, reason) {
  await updateLead(leadId, {
    [FIELD.status]: 'Failed',
    [FIELD.error]: reason.slice(0, MAX_TEXT_LENGTH),
  });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const secret = env('ZOHO_WORKFLOW_SECRET');
  if (!secret) return res.status(503).json({ ok: false, error: 'Not configured' });
  if (!safeEqual(req.headers['x-workflow-secret'] || '', secret)) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }

  let leadId;
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    leadId = String(body.leadId || '').trim();
  } catch {
    leadId = '';
  }
  if (!/^\d{10,25}$/.test(leadId)) {
    return res.status(400).json({ ok: false, error: 'leadId is not valid' });
  }

  const mode = env('WHATSAPP_SENDING_ENABLED').toLowerCase();
  const skipped = reason => {
    console.log(`[WhatsApp send] Lead ${leadId} skipped: ${reason}`);
    return res.status(200).json({ ok: true, sent: false, reason });
  };
  if (mode !== 'true' && mode !== 'test') return skipped('sending_disabled');

  if (!isZohoConfigured() || !env('WHATSAPP_ACCESS_TOKEN') || !env('WHATSAPP_PHONE_NUMBER_ID')) {
    return res.status(503).json({ ok: false, error: 'Not configured' });
  }

  try {
    const lead = await getLead(leadId, [
      'First_Name',
      'Mobile',
      'Description',
      'Website_Bucket',
      'Created_Time',
      FIELD.status,
      FIELD.messageId,
    ]);
    const reason = reasonToSkip(lead);
    if (reason) return skipped(reason);

    const to = toWhatsappNumber(lead.Mobile);
    if (mode === 'test' && !isTestNumber(to)) return skipped('not_a_test_number');

    const reference = /Application Reference ID:\s*([A-Z0-9-]{5,40})/i.exec(lead.Description || '');
    if (!to || !reference) {
      await markFailed(leadId, to ? 'No reference number on the Lead' : 'Not a valid Indian mobile number');
      return skipped(to ? 'no_reference_number' : 'invalid_number');
    }

    // Saved before sending, so that a repeated call from Zoho cannot send a second message.
    // If this fails, nothing is sent and Zoho tries again.
    await updateLead(leadId, { [FIELD.status]: 'Sending' });

    let messageId;
    try {
      messageId = await sendTemplate(leadId, to, [
        templateValue(lead.First_Name) || 'applicant',
        reference[1],
      ]);
    } catch (err) {
      // Without an answer from Meta the message may still have gone out, so it is not sent again.
      // If it did, Meta's status report corrects the Lead.
      const failure = err.isMetaAnswer ? err.message : 'No answer from WhatsApp. Not sent again.';
      console.error(`[WhatsApp send] Lead ${leadId} failed:`, err.message);
      await markFailed(leadId, failure);
      return res.status(200).json({ ok: false, sent: false, reason: 'send_failed' });
    }

    // Only the ID: Meta's first status report may already have moved the status on.
    // The report also carries the ID, so a failure here loses nothing.
    await updateLead(leadId, { [FIELD.messageId]: messageId }).catch(err => {
      console.error(`[WhatsApp send] Lead ${leadId} message ID not saved:`, err.message);
    });
    return res.status(200).json({ ok: true, sent: true });
  } catch (err) {
    console.error(`[WhatsApp send] Lead ${leadId} error:`, err.code || 'ERROR', err.message);
    return res.status(502).json({ ok: false, error: 'Could not process the Lead' });
  }
};
