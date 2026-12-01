# what-the-code

Official E-Certificate Portal for **WHAT THE CODE?! 2K26 — Vibe Coding Workshop** organized by **Developers Club, JCET Hubballi** (1–2 December 2026).

## Features
- **Private Mobile Lookup**: Students enter their registered 10-digit mobile number (matched via salted SHA-256 hashes — raw CSV is kept out of the repo).
- **HD Certificate Export**: Generates crisp `2048×1364` **PNG** and full-bleed landscape **PDF** certificates with auto-scaled names and unique Certificate IDs (`WTC26-001` – `WTC26-106`).
- **Certificate Verification**: Verify any Certificate ID in the **Verify ID** tab or via direct link (`?verify=WTC26-001`).
- **One-Click Add to LinkedIn & Social Share**: Pre-filled LinkedIn certification link, mobile Web Share, ready-to-post caption copy, and confetti celebration.

## Updating Participants
Place your updated `E - Certificate - Form responses 1.csv` locally in this folder and run:

```bash
python3 scripts/build-data.py
```

Then commit and push the updated `data/participants.js`.
