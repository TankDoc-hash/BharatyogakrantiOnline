# 002 WhatsApp message to new Leads

**Status:** In progress. The code is built and tested with stand-ins, with sending switched off. No real message has been sent.
**Updated:** 2026-12-24

## Goal

Each new Lead from the scholarship form gets one approved WhatsApp message. The Lead shows when the message was sent and when it reached the phone.

## Current state

- The owner has a WhatsApp Business account with Meta.
- The form collects a 10-digit WhatsApp number without a country code. It is stored in `Phone` and `Mobile` on the Lead.
- `api/whatsapp/send.js` and `api/whatsapp/status.mjs` are written. They do nothing until the settings below are in Vercel.

## Approach

Send through Meta's WhatsApp Cloud API with two small functions added to this Vercel site. A Zoho CRM workflow rule starts it when a Lead is created.

1. The form creates a Lead, as it does today.
2. A Zoho workflow rule calls the new **send function**.
3. The send function reads the Lead and asks Meta to send the message, passing the Lead ID along.
4. Meta delivers the message to the applicant.
5. Meta reports each status, with the Lead ID, to the new **status function**.
6. The status function writes the status and times to the Lead.

Meta returns the Lead ID with every status, so no database is needed.

Not chosen:

- **Zoho CRM's built-in WhatsApp.** Less setup, but Zoho's help pages describe no way to write the times to Lead fields. Better if the delivered time stops mattering or staff need to chat inside the CRM.
- **A WhatsApp provider.** Usually adds a subscription; not checked further.

## Fields on the Lead

`Created Time` already exists. Five fields were created on 24 December 2026. Zoho limits labels to 25 characters, so two are shorter than first planned.

| Field (API name uses underscores) | Type | Filled when |
| --- | --- | --- |
| WhatsApp Message Status | Pick list: Sending, Sent, Delivered, Read, Failed | Each step happens |
| WhatsApp Sent Time | Date and time | WhatsApp reports it as sent |
| WhatsApp Received Time | Date and time | It reaches the phone. If Meta reports only "read", use the read time |
| WhatsApp Message ID | Text | Meta accepts the message |
| WhatsApp Error | Text | Sending or delivery fails |

## Settings

New Vercel environment variables, values never in git: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_SENDING_ENABLED` (`true`, `test` or off), `WHATSAPP_TEST_NUMBERS`, `ZOHO_WORKFLOW_SECRET`. The existing `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET` and `ZOHO_REFRESH_TOKEN` are also needed.

## Steps

Steps 1 and 2 can run at the same time.

**1. Owner: accounts**

- [ ] Get a new number for sending that can receive an SMS or call. The owner chose this on 23 December 2026 over moving the existing WhatsApp Business app number.
- [ ] Check or start Meta business verification
- [ ] Create a Meta app with WhatsApp, and add the number and display name
- [ ] Add a payment method and set the currency to INR, which [Meta requires for eligible India businesses from 1 January 2027](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)
- [ ] Confirm the Zoho CRM plan includes [workflow webhooks](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/actions/articles/webhooks-workflow) (Professional or higher)
- [ ] Approve or edit the wording below

**2. Agent: build, with sending switched off**

- [x] Create the five Lead fields
- [x] Send function: check the workflow secret, read the Lead, add `91` to the number, skip any Lead that already has a WhatsApp status or is over a day old
- [x] Status function: verify Meta's signature, handle repeated and out-of-order reports
- [ ] Update the consent line in `index.html` and `apply.html`, once approved
- [x] Test with simulated Zoho and Meta requests (`npm run test:whatsapp`), and document the setup in [WHATSAPP_SETUP.md](../../WHATSAPP_SETUP.md)

**3. Owner: connect the accounts** (click-by-click in [WHATSAPP_SETUP.md](../../WHATSAPP_SETUP.md))

- [ ] Submit the message as a Utility template in WhatsApp Manager
- [ ] Create a permanent system user token, and a Zoho API client that can read and update Leads
- [ ] Add the keys in Vercel
- [ ] Enter the status function's address in the Meta app, subscribe to message updates, switch the app to Live
- [ ] Create the Zoho rule: Leads, on create, Website Bucket is `Bharatyogakrantionline`, call the send function

**4. Together: test and launch**

- [ ] **Owner:** approve a test to their own number, then submit one application with a number not already in Leads
- [ ] **Agent:** confirm one message, with the right status and times on the Lead
- [ ] **Agent:** confirm a repeated trigger sends nothing and an unreachable number shows Failed
- [ ] **Owner:** give the go-ahead, then **Agent:** switch sending on
- [ ] **Agent:** check the first real applications

## Wording to approve

Message (English, category Utility):

> Namaste {{first name}}, we have received your application for the Bharat Yoga Kranti online scholarship. Your reference number is {{reference number}}. Our team will review it and contact you about the next step. Akshar Yoga Kendraa

Keep it factual. [Promotional content makes it a Marketing message](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization), which costs more. The reference number is read from the Lead's Description.

Consent line. The form now says "I consent to application-related communication." Meta requires consent to [name the business](https://developers.facebook.com/documentation/business-messaging/whatsapp/getting-opt-in). Proposed:

> I agree to receive messages about my application from Akshar Yoga Kendraa, including on WhatsApp.

## Cost

Meta charges for delivered messages: about ₹0.115 each for Utility in India, or about ₹0.86 if reclassified as Marketing. These rates are from a [third-party summary](https://www.nicomtechnology.com/whatsapp-business-api-pricing-india/); confirm them on Meta's rate card before launch.

## Done when

- A new application leads to exactly one WhatsApp message, and the Lead shows its status, sent time and received time.

## Risks and undoing it

- Repeat applicants get no message, because `Mobile` is unique and no new Lead is created. Leads that existed before launch, or came from other sources, get none either.
- If Zoho is unavailable, no message goes out. The application is still safe in Google.
- If workflow webhooks are not available on the Zoho plan, start the message from `api/scholarship/submit.js` instead.
- New Meta numbers have a daily sending limit. Check it before a large campaign.
- To stop messages, turn off `WHATSAPP_SENDING_ENABLED` and redeploy, or switch off the Zoho rule. Applications are unaffected.
