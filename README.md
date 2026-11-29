# Clipboard Guard

**DataShield for copy and paste.** When you paste into ChatGPT, Claude or Gemini, Clipboard Guard spots names, phone numbers, PAN, Aadhaar, emails and client names, and masks them before the AI tool sees them. 100% local.

```
Contact Priya Sharma on +91 98765 43210, PAN ABCPS1234K, re: Tata Motors renewal
            ↓ paste
Contact [PERSON_1] on [PHONE_1], PAN [PAN_1], re: [CLIENT_1] renewal
```

## Install (Chrome or Edge, 1 minute)

1. Open `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick this `clipboard-guard` folder.
4. Pin the green shield to the toolbar. Click it, then **Settings & client list** to add your client names.

## What it catches

| Type | How |
|---|---|
| Names | DataShield v3 name engine (Indian + common Western names, "Dear X", "Regards, X", labels such as `Employee:`), then standalone first/last names of anyone found |
| Phone | Indian mobiles (+91 / 0 / bare 10-digit), landlines with STD code, international `+` numbers |
| PAN | `AAAAA9999A` with a valid entity-type letter |
| Aadhaar | 12 digits in 4-4-4 groups, or ungrouped with a valid Verhoeff checksum, or labelled "Aadhaar" |
| Client names | Your own list: clients, project codenames, deal names. Any capitalisation |
| Also | Email, credit/debit card (Luhn), GSTIN, IFSC, labelled bank account numbers |

The same value always gets the same token for the whole browser session, so a conversation stays coherent across several pastes.

## Features

- **Two modes**: mask automatically with a toast showing what was masked, or show a preview first with *Paste masked / Paste original / Cancel*.
- **Restore real names**: paste the AI's reply into the popup and it swaps `[PERSON_1]` etc. back to the real values, then copies the result.
- **Counters**: "142 items masked across 37 pastes", useful for showing that the lab is safe.
- **Never-mask list** for false positives, per-detector and per-site switches.
- Covers ChatGPT, Claude, Gemini, Microsoft Copilot (consumer and Microsoft 365 Copilot at copilot.cloud.microsoft, m365.cloud.microsoft, microsoft365.com, office.com) and Perplexity.

## Privacy

- Detection runs inside the page. No servers, no analytics, no network calls. The only permission is `storage`.
- The token map (`[PERSON_1]` ↔ real name) is in `chrome.storage.session`: memory only, cleared when the browser closes. "Forget this session" wipes it immediately.
- Only counts are written to disk, never the values.

## Demo and tests

- `node serve.js`, then open http://localhost:8787/demo.html. The page runs the same script the extension injects, with a plain textarea and a rich editor.
- `node test.js` runs the detector tests (masking coverage, no false positives on clean business text, stable tokens, unmask round-trip).
- `node make-icons.js` regenerates the icons.

## Files

| File | Purpose |
|---|---|
| `manifest.json` | Chrome MV3 manifest |
| `names.js` | Person-name detector (from DataShield, tuned for corporate text) |
| `detector.js` | Masking engine: all detectors, overlap resolution, token map, unmask |
| `content.js` | Intercepts paste on AI sites, inserts masked text, toast and preview UI |
| `background.js` | Gives content scripts access to session-only storage |
| `popup.*`, `options.*`, `ui.css` | Toolbar popup and settings page |

## Limits

- It guards **pasting text**. Typed text, uploaded files and screenshots are not scanned.
- Name detection is heuristic. Put client and project names in the client list rather than relying on auto-detection, and use preview mode for highly sensitive material.

## License

MIT. See [LICENSE](LICENSE).
