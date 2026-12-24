# AGENTS.md

Instructions for AI coding agents. Read this first, then:

- [docs/CONTEXT.md](docs/CONTEXT.md): what the project is, how the parts connect, decisions made, known issues
- [docs/plans/README.md](docs/plans/README.md): what is being worked on now and what is next

## Project in brief

Landing page and application form for Akshar Yoga Kendraa's fully funded online 200-hour Yoga teacher training scholarship (Bharat Yoga Kranti). Plain HTML, CSS and JavaScript with a few Vercel functions. No framework, no build step, no npm dependencies.

**A push to `main` deploys straight to the live site**, https://bharatyogakrantionline.vercel.app, where real people are applying.

## Commands

```bash
npm start                      # local site and API on http://localhost:3001 (needs Node 18+)
node --check app.js            # syntax check; run it on every .js file you change
npm run test:whatsapp          # WhatsApp functions, with stand-ins for Zoho and Meta; must all pass
npm test                       # content checks; out of date, see below
```

`npm test` checks for wording from an older version of the form. As of commit `bf67a61` it gives 98 passes and 85 failures. Compare the failures before and after your change: do not add new ones, and do not change the site to satisfy an old check. Repairing it is [plan 003](docs/plans/003-refresh-tests-and-docs.md).

Without a `.env` file the form cannot submit locally. If you add one from `.env.example`, use a **test** Apps Script deployment and a **test** Flow. The live values write to the real Sheet, Drive and CRM.

## Where things are

| Path | What it does |
| --- | --- |
| `index.html` | Landing page, with the application form in a pop-up |
| `apply.html` | The same form on its own page |
| `app.js` | All browser code: navigation, form steps, file preparation, upload, submission counter |
| `styles.css` | All styles |
| `api/scholarship/config.js` | Gives the browser the Apps Script address |
| `api/scholarship/count.js` | Number of applications for the counter under the Apply button |
| `api/scholarship/submit.js` | Adds the finished application to Zoho CRM |
| `api/zoho/client.js` | Zoho CRM API client. The form uses it only when no Flow webhook is set; the WhatsApp functions always use it |
| `api/whatsapp/send.js` | Sends the WhatsApp message for a new Lead, when Zoho calls it |
| `api/whatsapp/status.mjs` | Receives Meta's delivery reports and updates the Lead |
| `google-apps-script/Code.gs` | Saves applications to Google Sheets and Drive. Runs in Google, not on Vercel |
| `scripts/` | Local server, content checks, Zoho token helper |

## Rules

1. **Do not change how applications are saved to Google.** The Sheet and Drive are the primary record; Zoho is an additional entry. This is the owner's standing rule. It covers `Code.gs`, the three Apps Script calls in `app.js` and the Sheet's columns.
2. **A failure in Zoho or any later integration must not block or alarm the applicant.** Log it and still show the confirmation.
3. **Change the form in both `index.html` and `apply.html`.** They hold separate copies of the same fields. Element ids differ; `name` and `data-*` attributes must match.
4. **Keep the key names sent to the Zoho Flow** (`flowPayload` in `submit.js`). The Flow maps fields by these names. Adding keys is safe; renaming or removing them is not.
5. **Do not invent Zoho field API names.** Check them in the CRM first.
6. **Treat applicants' data as sensitive.** The form collects Aadhaar cards, income certificates, videos and phone numbers. Never put real applicant data in code, tests, logs, commits, issues or docs, and keep Drive files private.
7. **This repository is public.** Never commit `.env`, tokens, webhook addresses or Drive and Sheet links. Secrets belong in Vercel's environment variables.
8. **Do not submit test applications to the live form, message real Leads or edit CRM records** unless the owner has asked for it.
9. **Do not change facts on the site** (dates, fees, income limit, timings, recognition claims) without the owner's confirmation.

## Making a change

1. Run `git fetch` and start from the latest `origin/main`. Several people and agents push here.
2. Find or add the matching plan in `docs/plans/`.
3. Make the smallest change that does the job, in the style of the surrounding code: plain JavaScript, 2-space indent, single quotes, semicolons. `styles.css` uses CRLF line endings and the other text files use LF; keep each as it is.
4. For form changes, try every step in a browser on both pages at phone and desktop widths.
5. Get the owner's go-ahead before anything reaches `main`, because that publishes it. Otherwise push a branch.
6. Never force-push or rewrite history on `main`.

A change to `Code.gs` in git does nothing by itself. Someone must paste it into the Apps Script editor and deploy a new version.

## Keeping these files useful

In the same commit as your change, update the plan's status and, if a fact or decision changed, `docs/CONTEXT.md`. Correct or remove outdated lines instead of adding new ones beside them. Markdown files and `docs/` are left out of the live site by `.vercelignore`, but anyone can read them on GitHub.
