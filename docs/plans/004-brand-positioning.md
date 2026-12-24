# 004 Brand positioning on both pages

**Status:** In progress
**Updated:** 2026-12-25

## Goal

Visitors see Akshar Yoga Kendraa first, then its credentials, then Bharat Yoga Kranti as its flagship national initiative, on `index.html` and `apply.html`. Requested by the client after the meeting with Grand Master ji.

## Current state

Before this change, a dark top bar with the credentials and the applications counter came before the header. The hero showed "Akshar Yoga / Kendraa" in a different style from the header (mixed case, gold italic). There was no Bharat Yoga Kranti logo.

## Approach

- The top bar is removed. The header (logo and name) comes first. The hero opens with the name, then the credentials line.
- One wordmark style, the `.brand-wordmark` class in `styles.css`: "AKSHAR YOGA KENDRAA" (no ®, at the client's request), serif, bold, upper case, the same letter spacing, dark green. Used in the header, mobile menu, hero, institution label, form header, confirmation, ticker and footer.
- Inside sentences, captions and the copyright line the name uses `.brand-name`, the same type and colour. Two places stay plain text because the content checks match them word for word: the WhatsApp consent line and the "Team Akshar Yoga Kendraa" sign-off.
- On dark backgrounds (footer, Bharat Yoga Kranti section, portrait caption) the name is ivory, because dark green would not show.
- The Bharat Yoga Kranti logo also sits in the header, next to the YCB logo (not beside the brand name: the owner found that looked odd). To make room, the full menu now appears from 1700px wide (the menu button is used below that). On phones the three logos move from the header to beside the credentials line.
- On phones the founder's portrait is taller and its caption more compact, so the caption no longer covers his face.
- Bharat Yoga Kranti has the line "Flagship national initiative of Akshar Yoga Kendraa" in the hero, the Bharat Yoga Kranti section, the apply page and the footer. Its official logo (`images/bharat-yoga-kranti-logo.png`) appears in the header and, large, in the Bharat Yoga Kranti section; the owner asked for it not to be repeated in the hero block.
- The applications counter moves from the top bar to below the Apply button (main page) and below the heading (apply page). `app.js` finds it by class, so no script change.

## Steps

- [x] **Agent:** `index.html`, `apply.html`, `styles.css`, logo image
- [x] **Agent:** checked at 360px, 414px and 1366px wide; `npm test` failures unchanged at 85
- [x] **Owner:** approve the preview and merge to `main` (25 Dec 2026)
- [ ] **Owner:** confirm whether the residential landing page needs the same change

## Done when

- Both pages show the name first, the credentials second and Bharat Yoga Kranti as the flagship initiative, with its logo
- The client approves

## Risks and undoing it

Layout only; the form fields and saving are untouched. To undo, revert the commit.
