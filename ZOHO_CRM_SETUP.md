# Connecting Bharat Yoga Kranti Online Scholarship to Zoho CRM (India `.in`)

When an applicant submits the form, the application is first saved to Google Sheets + Drive exactly as before (see `GOOGLE_SHEETS_SETUP.md`). `app.js` then calls `/api/scholarship/submit`, which adds a separate **Lead** in Zoho CRM carrying the same reference number (`AYK-BYK-OS2007-00001`). If Zoho is unavailable, the applicant still sees the confirmation and the Google copy is safe; the error is in the Vercel function logs.

## Connection used

- **`ZOHO_FLOW_WEBHOOK_URL`** (Vercel environment variable): used whenever it is set. The Zoho Flow receives the application and creates the Lead. A 200 from the webhook means Flow received it; failures inside the Flow appear only in Zoho Flow's History.
- **Zoho CRM API credentials** (below): used when no webhook is set.

`Mobile` is a unique field on Leads, so a second application with the same number cannot create a second Lead. With the API, the existing Lead is updated. With the Flow, use its "Create or update" action to get the same result.

## Quick Setup in Vercel

### Option A: Reuse Your Existing Akshar Yoga Zoho CRM OAuth Credentials
If you already generated `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, and `ZOHO_REFRESH_TOKEN` for your `aksharyoga` Zoho CRM org (e.g. from your other Akshar Yoga Vercel project):

1. Open your **Vercel Project → Settings → Environment Variables**.
2. Add these variables (use **Secret** for the first 3):
   - `ZOHO_CLIENT_ID` = `<your Zoho Self Client ID>`
   - `ZOHO_CLIENT_SECRET` = `<your Zoho Self Client Secret>`
   - `ZOHO_REFRESH_TOKEN` = `<your Zoho Refresh Token>`
   - `ZOHO_ACCOUNTS_DOMAIN` = `https://accounts.zoho.in`
   - `ZOHO_API_DOMAIN` = `https://zohoapis.in`
   - `ZOHO_REFERENCE_ID_FIELD` = *(optional — if you create a custom Single Line field in Zoho CRM Leads for the Unique Application ID, put its exact **API Name** here; even without it, the Unique Reference ID is always recorded at the top of the Lead's `Description`)*
3. Trigger a **Redeploy** in Vercel.

### Option B: Generate a Fresh Self Client Refresh Token
1. Go to https://api-console.zoho.in/ → **Add Client → Self Client**.
2. Under **Generate Code**, enter this Scope:
   ```text
   ZohoCRM.modules.ALL,ZohoCRM.settings.fields.READ
   ```
   Choose **Time Duration: 10 minutes**, add a description (`Bharat Yoga Kranti Online Scholarship`), and click **Create**.
3. Run the helper script locally to exchange the code for a permanent Refresh Token and inspect your module's field API names:
   ```bash
   node scripts/zoho-setup.js --client-id="YOUR_CLIENT_ID" --client-secret="YOUR_CLIENT_SECRET" --code="YOUR_GRANT_CODE"
   ```
4. Copy the printed environment variables into **Vercel → Project Settings → Environment Variables** and redeploy.

## What Gets Stored in Zoho CRM (`Leads` Module)
- **First_Name / Last_Name:** as typed in the form
- **Email, City, State**
- **Phone / Mobile:** WhatsApp number
- **Company:** `Bharatyogakranti online`
- **Website_Bucket:** `Bharatyogakrantionline`
- **Description:** reference number, submission time, all the details above, age, Google Drive folder link, declarations and UTM attribution
- **Application Video, Income Certificate, Aadhaar Front, Aadhaar Back:** Google Drive link to each file. With the Zoho Flow, map them from `videoUrl`, `incomeCertificateUrl`, `aadhaarFrontUrl` and `aadhaarBackUrl`.
- **Custom Reference ID field (optional):** filled if `ZOHO_REFERENCE_ID_FIELD` is set (API connection only)

Videos, income certificates and Aadhaar files are not copied to Zoho; they stay in Google Drive.
