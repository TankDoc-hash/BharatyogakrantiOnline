# 002 WhatsApp message to new Leads

**Status:** Planning
**Updated:** 2026-12-23

## Goal

As soon as an application creates a Lead in Zoho CRM, the applicant receives a predefined WhatsApp message. The Lead shows when it was created, when the message was sent and when it reached the applicant's phone.

## Current state

- The owner has a WhatsApp Business account with Meta.
- The form collects a 10-digit WhatsApp number without a country code. It is stored in `Phone` and `Mobile` on the Lead.
- The form has a required consent box: "I consent to application-related communication." It does not name WhatsApp.
- Nothing in this repository sends WhatsApp messages.

## Approach

Being worked out. Do not start building until this section is filled in and the status is Ready.

Any approach must follow the rules in [AGENTS.md](../../AGENTS.md): Google saving is untouched, and a failed message never affects the applicant's confirmation.
