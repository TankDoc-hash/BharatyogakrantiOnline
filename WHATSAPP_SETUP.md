# WhatsApp message to new Leads: setup

When a scholarship Lead is created in Zoho CRM, the site sends one WhatsApp message to the applicant and records its status and times on the Lead. The design and reasons are in [plan 002](docs/plans/002-whatsapp-lead-messages.md).

**Nothing is sent until `WHATSAPP_SENDING_ENABLED` is set.** Do not paste any key or token into chat, a document or this repository, which is public. They belong only in Vercel.

## 1. Meta

1. In [Meta for Developers](https://developers.facebook.com/apps), create an app with the WhatsApp product, linked to the Akshar Yoga Kendraa business.
2. Under WhatsApp, API Setup, add the sending number and display name, and confirm it by SMS or call. Copy the **Phone number ID** (not the phone number).
3. Add a payment method in WhatsApp Manager, with the currency set to INR.
4. In WhatsApp Manager, Message templates, create:
   - Name `byk_application_received`, category **Utility**, language **English** (code `en`, not English US or UK)
   - Variable type **Number**. Samples: `Asha` and `AYK-BYK-OS2007-00099`
   - Body:
     ```text
     Namaste {{1}}, we have received your application for the Bharat Yoga Kranti online scholarship. Your reference number is {{2}}. Our team will review it and contact you about the next step. Akshar Yoga Kendraa
     ```
5. In Meta Business Settings, System users, create a system user. Assign it the app and the WhatsApp account, then generate a token that does not expire, with `whatsapp_business_messaging` and `whatsapp_business_management`.
6. In the app's Settings, Basic, copy the **App secret**.

## 2. Zoho API client

Create the client and refresh token as in [ZOHO_CRM_SETUP.md, Option B](ZOHO_CRM_SETUP.md). This narrower scope is enough:

```text
ZohoCRM.modules.leads.ALL,ZohoCRM.settings.fields.READ
```

The form keeps using the Zoho Flow webhook, because `ZOHO_FLOW_WEBHOOK_URL` takes priority.

## 3. Vercel environment variables

Project Settings, Environment Variables. Redeploy after any change.

| Name | Value |
| --- | --- |
| `WHATSAPP_ACCESS_TOKEN` | System user token |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone number ID |
| `WHATSAPP_APP_SECRET` | App secret |
| `WHATSAPP_VERIFY_TOKEN` | A long random password you make up |
| `ZOHO_WORKFLOW_SECRET` | Another long random password you make up |
| `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REFRESH_TOKEN` | From step 2 |
| `WHATSAPP_TEST_NUMBERS` | 10-digit numbers for testing, separated by commas |
| `WHATSAPP_SENDING_ENABLED` | `test` at first |
| `WHATSAPP_TEMPLATE_NAME` | Only if the template has a different name |

`WHATSAPP_SENDING_ENABLED`: `true` messages every new scholarship Lead, `test` messages only the test numbers, and anything else messages nobody.

## 4. Connect Meta's status reports

1. In the Meta app, WhatsApp, Configuration, set the callback URL to `https://bharatyogakrantionline.vercel.app/api/whatsapp/status` and the verify token to `WHATSAPP_VERIFY_TOKEN`.
2. Subscribe to the **messages** field.
3. Switch the app to **Live**.

## 5. Zoho CRM workflow rule

1. Setup, Automation, Actions, Webhooks, new webhook:
   - Module **Leads**, method **POST**, URL `https://bharatyogakrantionline.vercel.app/api/whatsapp/send`
   - Header `x-workflow-secret` with the value of `ZOHO_WORKFLOW_SECRET`
   - Body: Raw, JSON. Insert the Lead ID merge field between the quotes: `{"leadId": "<Lead ID merge field>"}`
2. Setup, Automation, Workflow Rules, new rule on **Leads**:
   - When: a record is **created** (not edited)
   - Condition: **Website Bucket** is `Bharatyogakrantionline`
   - Instant action: the webhook above

## 6. Test, then switch on

1. With `WHATSAPP_SENDING_ENABLED` set to `test`, submit one application using a test number that is not already on a Lead.
2. Check that one message arrives, and that the Lead shows Delivered or Read, a sent time and a received time.
3. Set `WHATSAPP_SENDING_ENABLED` to `true` and redeploy.

## Lead fields

| Field | API name |
| --- | --- |
| WhatsApp Message Status | `WhatsApp_Message_Status` |
| WhatsApp Sent Time | `WhatsApp_Sent_Time` |
| WhatsApp Received Time | `WhatsApp_Received_Time` |
| WhatsApp Message ID | `WhatsApp_Message_ID` |
| WhatsApp Error | `WhatsApp_Error` |

## If something looks wrong

The reasons for skipped and failed messages are in Vercel, Logs.

| What you see | Likely cause |
| --- | --- |
| No WhatsApp status on a new Lead | Sending is off, the number is not a test number, or the Zoho rule did not run |
| Log says `Unauthorized` or status 401 on `send` | The Zoho header does not match `ZOHO_WORKFLOW_SECRET` |
| Failed, `132001` | Template not approved yet, or its name or language differs |
| Status stays at Sending | Meta is not sending reports: check the callback, the messages field, Live mode, and that the app is subscribed to the WhatsApp account |
| Failed, "No answer from WhatsApp" | Meta did not answer in time. It is not sent again, to avoid two messages |

A failed message is not retried. The code can be tested without any account: `npm run test:whatsapp`.
