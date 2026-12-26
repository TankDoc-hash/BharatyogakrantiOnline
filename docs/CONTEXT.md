# Project context

Last checked against the code: 23 December 2026, commit `bf67a61`. If this page and the code disagree, trust the code and correct this page.

## What this is for

Akshar Yoga Kendraa offers a fully funded online 200-hour Yoga teacher training course to people in India who need financial support. This site explains the programme and takes applications. The first batch starts on **15 January 2027**.

Applicants must be 18 to 45. They provide their details, one video of 60 to 90 seconds, one income proof and both sides of their Aadhaar card.

## How an application travels

```mermaid
flowchart TD
  A[Applicant fills in the form] --> B[app.js prepares files in the browser]
  B --> C[Google Apps Script]
  C --> D[(Google Sheet row)]
  C --> E[(Private Drive folder)]
  C --> F[Confirmation with reference number]
  C --> G["/api/scholarship/submit on Vercel"]
  G --> H[Zoho Flow webhook]
  H --> I[(Zoho CRM Lead)]
  G -. only if no webhook is set .-> J[Zoho CRM API] --> I
```

1. The browser compresses the video in real time, so a 90-second video takes about 90 seconds. Videos more than 5 seconds outside the 60 to 90 second range are refused. Continue and Submit stay locked while files are being prepared.
2. `app.js` gets the Apps Script address from `/api/scholarship/config` and sends files straight to Google. This avoids Vercel's 4.5 MB request limit.
3. Apps Script receives `create_application`, one `upload_file` per file, then `finalize_application`. It issues the reference number, such as `AYK-BYK-OS2007-00001`.
4. `app.js` then calls `/api/scholarship/submit` with the same reference number and the Drive links. It makes up to three attempts and never shows the applicant a Zoho error.

If the connection drops during upload, pressing Submit again resumes the same application.

## Outside services

| Service | Used for | Set up in |
| --- | --- | --- |
| Vercel | Hosting and functions; deploys from `main` | `vercel.json` |
| Google Sheets, Drive and Apps Script | Primary record of every application | [GOOGLE_SHEETS_SETUP.md](../GOOGLE_SHEETS_SETUP.md) |
| Zoho Flow and Zoho CRM (India data centre) | One Lead per applicant | [ZOHO_CRM_SETUP.md](../ZOHO_CRM_SETUP.md) |
| Meta WhatsApp Cloud API | Message to new Leads; built, switched off | [WHATSAPP_SETUP.md](../WHATSAPP_SETUP.md) |
| Google Analytics 4 | Page and form events | `trackEvent` in `app.js` |

Environment variables are listed in [.env.example](../.env.example). `ZOHO_FLOW_WEBHOOK_URL` takes priority over the `ZOHO_CLIENT_*` credentials.

## Zoho Leads: what to know

- `Last_Name`, `Company` and `Website_Bucket` are mandatory.
- `Mobile` is unique, so a second application from the same number cannot create a second Lead. The API path updates the existing Lead. The Flow does so only if its CRM step is "Create or update", which has not been confirmed.
- A 200 response from the webhook means the Flow received the data, not that the Lead was created. Failures inside the Flow appear only in its History.
- File links go in `Application_Video`, `Income_Certificate`, `Aadhaar_Front` and `Aadhaar_Back`.
- The five `WhatsApp_*` fields are filled by `api/whatsapp/`. Do not edit them by hand: a status there stops the message from being sent.
- `Applicant_Drive_Folder` also exists on Leads but is not used.

## Decisions

| Date | Decision |
| --- | --- |
| 23 Dec 2026 | Google saving stays exactly as it is. Zoho is an additional entry. |
| 23 Dec 2026 | First name and last name are separate fields. Google still receives one joined full name. |
| 23 Dec 2026 | Each uploaded file has its own link field on the Lead. |
| 23 Dec 2026 | Continue and Submit stay locked, with a spinner, until files are ready. Documents: JPG, PNG, PDF. Video: MP4, MOV, M4V, WebM, 3GP. |
| 25 Dec 2026 | All these formats stay, but Word and other files should not show in the file chooser. In Chrome and Edge on a computer, `app.js` opens a chooser without the "All files" choice; everywhere else the normal one is used. |
| 23 Dec 2026 | New Leads should get a predefined WhatsApp message, with its times recorded on the Lead. See [plan 002](plans/002-whatsapp-lead-messages.md). |
| 24 Dec 2026 | The video is 60 to 90 seconds. Income proof is any one of: income certificate, BPL or ration card, ITR, or self-attested letter (changed from a Gazetted Officer letter on 25 Dec 2026). It keeps the `incomeCertificate` name in the code, the Sheet and Zoho. |
| 24 Dec 2026 | WhatsApp messages go out from a new number. The build was approved with sending switched off. |
| 24 Dec 2026 | Brand order on both pages: Akshar Yoga Kendraa first, then its credentials, then Bharat Yoga Kranti as its flagship national initiative. The name always uses the `.brand-wordmark` style. See [plan 004](plans/004-brand-positioning.md). |

## Known issues

The owner has not asked for changes to these. Raise them; do not change them on your own.

- The site gives the income limit as under 6 lakh a year. The README used to say 7 lakh, and the certificate template states no figure.
- The applications counter adds a base of 100 to the number of completed applications (`BASE_SUBMISSION_COUNT` in `count.js`, `BASE_COUNT` in `app.js`).
- `npm test` is out of date. See [plan 003](plans/003-refresh-tests-and-docs.md).
- `sitemap.xml` and `robots.txt` point to `aksharyoga.com`, not the current live address.
