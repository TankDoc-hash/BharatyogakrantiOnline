# 003 Refresh the content checks

**Status:** Proposed
**Updated:** 2026-12-23

## Goal

`npm test` passes on a correct site and fails when something real breaks, so agents can rely on it.

## Current state

`scripts/test-forms.js` gives 98 passes and 85 failures at commit `bf67a61`. It looks for fields that were removed, such as date of birth, gender and occupation, and it forbids words the form now needs, such as "Aadhaar" and "18 to 45". It checks wording only, not behaviour.

## Approach

Rewrite the expected wording from the current pages, and add checks for the mistakes most likely here. Keep it free of dependencies. Do not change the site to make a check pass.

## Steps

- [ ] **Owner:** agree to the work
- [ ] **Agent:** remove checks for old fields and wording in `scripts/test-forms.js`
- [ ] **Agent:** check that `index.html` and `apply.html` have the same field names and file fields
- [ ] **Agent:** check that `submit.js` still sends every key the Zoho Flow uses, with `fetch` replaced by a stand-in so nothing leaves the computer
- [ ] **Agent:** check that `submit.js` rejects a wrong phone number, age or missing name
- [ ] **Agent:** update the `npm test` notes in `AGENTS.md`, `README.md` and `docs/CONTEXT.md`

## Done when

- `npm test` passes on `main`, and removing a field from one page makes it fail.

## Risks and undoing it

Only test code and documentation change, so the live site is unaffected.
