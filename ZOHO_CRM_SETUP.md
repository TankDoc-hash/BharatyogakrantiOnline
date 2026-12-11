# Connecting Bharat Yoga Kranti Online Scholarship to Zoho CRM (India `.in`)

Every submitted application generates a unique **Application Reference Number** (`BYK-YYMMDD-XXXXXX`) on the server, saves the complete application into your **Zoho CRM** (`https://one.zoho.in/zohoone/aksharyoga/home/`) via **Zoho CRM v8.0 REST API**, and displays the Unique Application Reference Number on the **Namaste!** confirmation screen.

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
- **First_Name / Last_Name:** Applicant's full name (split cleanly)
- **Email:** Applicant email address
- **Phone / Mobile:** Applicant mobile & WhatsApp number
- **City / State / Zip_Code:** City/District, State, and PIN code
- **Lead_Source:** `Bharat Yoga Kranti Online Scholarship` (+ UTM source if present)
- **Lead_Status:** `Scholarship Application Received`
- **Description:** Structured record starting with **Application Reference ID (`BYK-YYMMDD-XXXXXX`)**, Date of Birth, Gender, Qualification, Occupation, Annual Family Income, Previous Yoga Experience, both scholarship questionnaire responses, Preferred Batch, all 5 declaration confirmations, and UTM attribution.
- **Custom Reference ID field (optional):** Populated automatically if `ZOHO_REFERENCE_ID_FIELD` is set.
