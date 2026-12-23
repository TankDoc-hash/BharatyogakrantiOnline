# 001 File links on Zoho Leads

**Status:** In progress
**Updated:** 2026-12-23

## Goal

Each new Lead shows a separate Google Drive link for the applicant's video, income certificate, Aadhaar front and Aadhaar back.

## Current state

- The code is live since commit `bf67a61`. `app.js` collects the links and `api/scholarship/submit.js` sends them.
- The four link fields exist on Leads.
- The Zoho Flow does not fill them until its Lead step is mapped.

## Steps

- [x] **Agent:** create the four fields and send the links
- [ ] **Owner:** in Zoho Flow, open the Flow that creates the Lead, choose Retest on the Webhook trigger, and submit one test application with a new mobile number
- [ ] **Owner:** in the Zoho CRM step, map the fields below, save, and switch the Flow on
- [ ] **Owner:** check that the CRM step is "Create or update", matched on Mobile, so repeat applicants are not dropped
- [ ] **Owner:** submit a second test application with another new number
- [ ] **Agent:** check that all four links are on the second test Lead

| Lead field | Webhook key |
| --- | --- |
| Application Video | `videoUrl` |
| Income Certificate | `incomeCertificateUrl` |
| Aadhaar Front | `aadhaarFrontUrl` |
| Aadhaar Back | `aadhaarBackUrl` |

## Done when

- A new application produces a Lead with four links that open for staff who have access to the Drive folder, and for nobody else.

## Risks and undoing it

The Google record does not depend on this. If the mapping causes Flow errors, remove it from the CRM step; applications are still saved in Google.
