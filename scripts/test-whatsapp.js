/**
 * Tests the WhatsApp send and status functions through the local server,
 * with stand-ins for Zoho and Meta. Nothing leaves this computer.
 *
 * Run: npm run test:whatsapp
 */

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { test, beforeEach, after } = require('node:test');

const PORT = 3917;
const LEAD_ID = '1000000000000000001';
Object.assign(process.env, {
  PORT: String(PORT),
  ZOHO_CLIENT_ID: 'test',
  ZOHO_CLIENT_SECRET: 'test',
  ZOHO_REFRESH_TOKEN: 'test',
  ZOHO_ACCOUNTS_DOMAIN: 'https://zoho-accounts.invalid',
  ZOHO_API_DOMAIN: 'https://zoho-api.invalid',
  ZOHO_WORKFLOW_SECRET: 'workflow-secret',
  WHATSAPP_ACCESS_TOKEN: 'token',
  WHATSAPP_PHONE_NUMBER_ID: '555',
  WHATSAPP_APP_SECRET: 'app-secret',
  WHATSAPP_VERIFY_TOKEN: 'verify-token',
  WHATSAPP_TEMPLATE_NAME: '',
  WHATSAPP_TEST_NUMBERS: '9000000001',
});

let lead;
let sentMessages;
let metaAnswer;
let zohoDown;
let afterZohoRead;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const realFetch = global.fetch;

global.fetch = async (url, options = {}) => {
  const address = String(url);
  if (address.startsWith(`http://localhost:${PORT}`)) return realFetch(url, options);
  if (address.startsWith('https://zoho-accounts.invalid')) return json({ access_token: 'x', expires_in: 3600 });
  if (address.startsWith('https://graph.facebook.com')) {
    sentMessages.push(JSON.parse(options.body));
    return metaAnswer();
  }
  if (address.startsWith(`https://zoho-api.invalid/crm/v8/Leads/${LEAD_ID}`)) {
    if (zohoDown) return json({ code: 'NO_PERMISSION', message: 'no' }, 403);
    if (options.method === 'GET') {
      if (!lead) return new Response(null, { status: 204 });
      const answer = json({ data: [{ ...lead }] });
      if (afterZohoRead) afterZohoRead();
      return answer;
    }
    const body = JSON.parse(options.body);
    assert.deepEqual(body.trigger, [], 'updates must not start Zoho workflows');
    Object.assign(lead, body.data[0]);
    return json({ data: [{ status: 'success', code: 'SUCCESS' }] });
  }
  throw new Error(`Unexpected request: ${address}`);
};

const server = require('./local-server');

beforeEach(() => {
  process.env.WHATSAPP_SENDING_ENABLED = 'true';
  sentMessages = [];
  metaAnswer = () => json({ messages: [{ id: 'wamid.1' }] });
  zohoDown = false;
  afterZohoRead = null;
  lead = {
    id: LEAD_ID,
    First_Name: 'Asha',
    Mobile: '9000000001',
    Description: 'Application Reference ID: AYK-BYK-OS2007-00099\nProgramme: Test',
    Website_Bucket: 'Bharatyogakrantionline',
    Created_Time: new Date().toISOString(),
    WhatsApp_Message_Status: null,
    WhatsApp_Sent_Time: null,
    WhatsApp_Received_Time: null,
    WhatsApp_Message_ID: null,
    WhatsApp_Error: null,
  };
});

after(() => server.close());

const BASE = `http://localhost:${PORT}/api/whatsapp`;

async function send(secret = 'workflow-secret', leadId = LEAD_ID) {
  const res = await fetch(`${BASE}/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-workflow-secret': secret },
    body: JSON.stringify({ leadId }),
  });
  return { status: res.status, body: await res.json() };
}

function report(status, timestamp, extra = {}) {
  return { id: 'wamid.1', status, timestamp: String(timestamp), biz_opaque_callback_data: `lead:${LEAD_ID}`, ...extra };
}

async function deliver(reports, { secret = 'app-secret', phoneNumberId = '555' } = {}) {
  const body = JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: phoneNumberId }, statuses: reports } }] }],
  });
  const signature = crypto.createHmac('sha256', secret).update(body).digest('hex');
  const res = await fetch(`${BASE}/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': `sha256=${signature}` },
    body,
  });
  return res.status;
}

const T = 1798000000; // 2026-12-23 09:56:40 IST
const TIME = '2026-12-23T09:56:40+05:30';

test('sends one template message with the name and reference number', async () => {
  assert.deepEqual((await send()).body, { ok: true, sent: true });
  assert.equal(sentMessages.length, 1);
  const [message] = sentMessages;
  assert.equal(message.to, '919000000001');
  assert.equal(message.template.name, 'byk_application_received');
  assert.deepEqual(message.template.components[0].parameters.map(p => p.text), ['Asha', 'AYK-BYK-OS2007-00099']);
  assert.equal(message.biz_opaque_callback_data, `lead:${LEAD_ID}`);
  assert.equal(lead.WhatsApp_Message_Status, 'Sending');
  assert.equal(lead.WhatsApp_Message_ID, 'wamid.1');
});

test('a repeated call from Zoho does not send again', async () => {
  await send();
  assert.equal((await send()).body.reason, 'already_handled');
  assert.equal(sentMessages.length, 1);
});

test('sends nothing when switched off or not set', async () => {
  for (const value of ['', 'false', 'no']) {
    process.env.WHATSAPP_SENDING_ENABLED = value;
    assert.equal((await send()).body.reason, 'sending_disabled');
  }
  assert.equal(sentMessages.length, 0);
  assert.equal(lead.WhatsApp_Message_Status, null);
});

test('test mode reaches only the listed numbers', async () => {
  process.env.WHATSAPP_SENDING_ENABLED = 'test';
  lead.Mobile = '9000000002';
  assert.equal((await send()).body.reason, 'not_a_test_number');
  assert.equal(lead.WhatsApp_Message_Status, null);
  lead.Mobile = '9000000001';
  assert.equal((await send()).body.sent, true);
  assert.equal(sentMessages.length, 1);
});

test('refuses callers without the secret, and bad Lead IDs', async () => {
  assert.equal((await send('wrong')).status, 401);
  assert.equal((await send('')).status, 401);
  assert.equal((await send('workflow-secret', '../Contacts')).status, 400);
  assert.equal(sentMessages.length, 0);
});

test('skips other Leads, old Leads and deleted Leads', async () => {
  lead.Website_Bucket = 'Something else';
  assert.equal((await send()).body.reason, 'not_a_scholarship_lead');
  lead.Website_Bucket = 'Bharatyogakrantionline';
  lead.Created_Time = '2026-12-01T10:00:00+05:30';
  assert.equal((await send()).body.reason, 'lead_too_old');
  lead = null;
  assert.equal((await send()).body.reason, 'lead_not_found');
  assert.equal(sentMessages.length, 0);
});

test('an invalid number is marked Failed and not sent', async () => {
  lead.Mobile = '12345';
  assert.equal((await send()).body.reason, 'invalid_number');
  assert.equal(lead.WhatsApp_Message_Status, 'Failed');
  assert.equal(sentMessages.length, 0);
});

test('sends nothing when the Lead cannot be read, so Zoho tries again', async () => {
  zohoDown = true;
  assert.equal((await send()).status, 502);
  assert.equal(sentMessages.length, 0);
});

test("a refusal by Meta is shown on the Lead", async () => {
  metaAnswer = () => json({ error: { code: 132001, message: 'Template name does not exist' } }, 404);
  assert.equal((await send()).body.reason, 'send_failed');
  assert.equal(lead.WhatsApp_Message_Status, 'Failed');
  assert.equal(lead.WhatsApp_Error, '132001: Template name does not exist');
});

test('no answer from Meta is marked Failed, then corrected by a later report', async () => {
  metaAnswer = () => { throw new Error('timeout'); };
  await send();
  assert.equal(lead.WhatsApp_Message_Status, 'Failed');
  assert.equal(await deliver([report('sent', T)]), 200);
  assert.equal(lead.WhatsApp_Message_Status, 'Sent');
  assert.equal(lead.WhatsApp_Error, null);
  assert.equal(lead.WhatsApp_Sent_Time, TIME);
});

test('records sent, delivered and read', async () => {
  await send();
  await deliver([report('sent', T)]);
  assert.equal(lead.WhatsApp_Message_Status, 'Sent');
  await deliver([report('delivered', T + 5)]);
  assert.equal(lead.WhatsApp_Message_Status, 'Delivered');
  await deliver([report('read', T + 60)]);
  assert.equal(lead.WhatsApp_Message_Status, 'Read');
  assert.equal(lead.WhatsApp_Sent_Time, TIME);
  assert.equal(lead.WhatsApp_Received_Time, '2026-12-23T09:56:45+05:30');
});

test('handles reports that are out of order or repeated', async () => {
  await deliver([report('read', T + 60)]);
  assert.equal(lead.WhatsApp_Received_Time, '2026-12-23T09:57:40+05:30');
  await deliver([report('delivered', T + 5)]);
  await deliver([report('sent', T)]);
  await deliver([report('sent', T)]);
  assert.equal(lead.WhatsApp_Message_Status, 'Read');
  assert.equal(lead.WhatsApp_Sent_Time, TIME);
  assert.equal(lead.WhatsApp_Received_Time, '2026-12-23T09:56:45+05:30');
});

test('two reports saved at the same moment still end as Delivered', async () => {
  await send();
  let raced = false;
  afterZohoRead = () => {
    if (raced) return;
    raced = true;
    Object.assign(lead, { WhatsApp_Message_Status: 'Delivered', WhatsApp_Received_Time: '2026-12-23T09:56:45+05:30' });
  };
  await deliver([report('sent', T)]);
  assert.equal(lead.WhatsApp_Message_Status, 'Delivered');
  assert.equal(lead.WhatsApp_Sent_Time, TIME);
});

test('a delivery failure shows its reason, and a late sent report does not hide it', async () => {
  await send();
  const errors = [{ code: 131026, title: 'Undeliverable', error_data: { details: 'Message undeliverable' } }];
  await deliver([report('failed', T + 5, { errors })]);
  await deliver([report('sent', T)]);
  assert.equal(lead.WhatsApp_Message_Status, 'Failed');
  assert.equal(lead.WhatsApp_Error, '131026: Message undeliverable');
});

test('ignores forged, foreign and older reports', async () => {
  await send();
  assert.equal(await deliver([report('read', T)], { secret: 'wrong' }), 401);
  assert.equal(await deliver([report('read', T)], { phoneNumberId: '999' }), 200);
  assert.equal(await deliver([report('read', T, { biz_opaque_callback_data: 'order-1' })]), 200);
  assert.equal(await deliver([report('read', T, { id: 'wamid.old' })]), 200);
  assert.equal(lead.WhatsApp_Message_Status, 'Sending');
});

test('asks Meta to try again when Zoho cannot be updated', async () => {
  zohoDown = true;
  assert.equal(await deliver([report('sent', T)]), 500);
});

test("answers Meta's address check only with the right token", async () => {
  const check = token => fetch(`${BASE}/status?hub.mode=subscribe&hub.verify_token=${token}&hub.challenge=4242`);
  const good = await check('verify-token');
  assert.equal(good.status, 200);
  assert.equal(await good.text(), '4242');
  assert.equal((await check('wrong')).status, 403);
});
