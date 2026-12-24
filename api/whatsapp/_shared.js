/**
 * Shared by the WhatsApp send and status functions.
 * The leading underscore keeps Vercel from publishing this file as an endpoint.
 */

const crypto = require('crypto');

// Marks our own messages in Meta's status reports: "lead:<Zoho Lead ID>"
const CALLBACK_PREFIX = 'lead:';

// API names checked in Zoho CRM on 24 December 2026
const FIELD = {
  status: 'WhatsApp_Message_Status',
  sentTime: 'WhatsApp_Sent_Time',
  receivedTime: 'WhatsApp_Received_Time',
  messageId: 'WhatsApp_Message_ID',
  error: 'WhatsApp_Error',
};

const MAX_TEXT_LENGTH = 255;

function env(name) {
  return (process.env[name] || '').trim();
}

/** Compare two strings without revealing through timing how much of them matches. */
function safeEqual(a, b) {
  const hash = value => crypto.createHash('sha256').update(String(value)).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
}

/** Zoho returns an empty pick list as null or "-None-". */
function currentStatus(lead) {
  const status = lead[FIELD.status];
  return status && status !== '-None-' ? status : '';
}

function describeMetaError(error) {
  if (!error) return 'WhatsApp gave no reason';
  const details = (error.error_data && error.error_data.details) || error.message || error.title || '';
  return `${error.code || 'Error'}: ${details}`.slice(0, MAX_TEXT_LENGTH);
}

module.exports = { CALLBACK_PREFIX, FIELD, MAX_TEXT_LENGTH, env, safeEqual, currentStatus, describeMetaError };
