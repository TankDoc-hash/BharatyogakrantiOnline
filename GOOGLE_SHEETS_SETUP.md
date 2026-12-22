# Google Sheets & Google Drive Setup Guide

This project stores all **Bharat Yoga Kranti** scholarship registrations—including the sequential Unique ID (`AYK-BYK-OS2007-00001`), 3 compressed video responses, Income Certificate, and unmasked Aadhaar Front/Back—inside a **Google Sheet + Google Drive folder** via Google Apps Script.

Uploading files directly to the Google Apps Script Web App avoids Vercel's **4.5 MB** serverless body limit.

---

## Step 1: Create the Google Sheet
1. Go to [Google Sheets](https://sheets.google.com) and create a new spreadsheet named **`BYK Online Scholarship Applications`**.
2. Click **Extensions → Apps Script**.
3. Delete any default code inside `Code.gs`.
4. Copy the entire contents of [`google-apps-script/Code.gs`](google-apps-script/Code.gs) and paste it into the editor.
5. Save (**Ctrl + S**).

---

## Step 2: Initialize Sheet & Drive Folder
1. In the Apps Script editor toolbar, choose the function **`initializeSheet`** and click **Run**.
2. When prompted, authorize access to Google Sheets and Google Drive (click *Advanced → Go to ... (unsafe)* if using a personal Gmail account).
3. Verify:
   - Your spreadsheet now has a formatted tab named **`BYK Online Applications`** with 23 headers (`Unique ID` through `Status`).
   - Your Google Drive now contains a folder named **`BYK Online Applications - Documents`**.

> **Privacy Note:** By default, `DRIVE_SHARING_MODE` is set to `'PRIVATE'` so Aadhaar cards and Income Certificates can only be viewed by the Drive owner and people you explicitly share that Drive folder with. Do **not** switch it to `'ANYONE_WITH_LINK'` for public Aadhaar IDs.

---

## Step 3: Deploy as Web App
1. Click **Deploy → New deployment**.
2. Click the gear icon next to *Select type* and choose **Web app**.
3. Configure:
   - **Description:** `BYK Scholarship Form Backend`
   - **Execute as:** **Me** (your Google account)
   - **Who has access:** **Anyone**
4. Click **Deploy** and copy the generated **Web app URL** (`https://script.google.com/macros/s/.../exec`).

---

## Step 4: Connect to Vercel & Local Dev
1. **Vercel:** Go to your project → **Settings → Environment Variables** and add:
   - **Key:** `GOOGLE_APPS_SCRIPT_URL`
   - **Value:** *(paste your Web app URL)*
   - Redeploy your project.
2. **Local dev (optional):** Create a `.env` file in the repo root (copied from `.env.example`) and set `GOOGLE_APPS_SCRIPT_URL=...`, then restart `npm start`.

---

## Notes
- **Unique ID sequence:** Generated atomically via `LockService.getScriptLock()` + `PropertiesService`: `AYK-BYK-OS2007-00001`, `AYK-BYK-OS2007-00002`, etc.
- **Live top-ribbon counter:** Automatically reads the live count of rows from Google Sheet via `GET /api/scholarship/count` (plus base count `100`).
- **If you edit `Code.gs` later:** Always create a **New version** under **Deploy → Manage deployments → Edit** so the Web App URL serves your latest code.
