# Virtual try-on

Upload a photo of yourself and a photo of a garment, choose top, bottom or full outfit, and see yourself wearing it in about 30 to 60 seconds. Arabic first, with an English switch.

It is built as a **service that online stores call** (`POST /api/v1/tryon`, one API key per store), plus a demo page that uses it.

![The try-on page in Arabic: two photo uploads, the part selector and the privacy note](docs/img/screenshot-ar.png)

## What makes it work in practice

- **Your face stays yours.** Image models often change the face a little. After the outfit is generated, a face lock pastes the original face and hair back. Every result reports what happened (`face`, `face_skipped_low_match`, `face_skipped_no_head`, `face_failed`), and the page shows "original face kept" only when it really applied.
- **Cost and time are measured, not guessed.** Each try-on logs model, seconds, estimated cost and the face-lock outcome. Example response: `31.4 s`, `$0.097`.
- **Limits protect the bill.** Each store key has a per-minute limit and a monthly cap. The whole service also has a daily cap, plus a spending limit set at the provider.
- **Privacy is a feature.** Photos are sent inline, not saved by us, never logged, and set to expire right away at the provider. The page asks people to use only their own photo.
- **Phone friendly.** Photos are resized in the browser to 1536 px before upload: faster on mobile data, and under the 4.5 MB request limit.
- **Clear errors.** Every failure has a code and a plain message: missing file, bad image, `slow_down`, `monthly_cap`, `capped`. See [docs/API.md](docs/API.md).

## How it was chosen

Several image models and prompt versions were compared on the same photos before building, scored by hand on a 12-point checklist. The winner, Seedream 5.0 Pro on fal with prompt v9, is the only model in production. A face lock with SAM-3 runs on the same provider, so there is one key and one bill.

## Run it locally

```sh
cp .env.example .env.local   # then fill FAL_KEY and a STORE_KEYS entry (never commit .env.local)
npm install
npm run dev                  # http://localhost:3000, a phone on the same Wi-Fi can open http://<your-ip>:3000
```

One try-on from the terminal (uses the first key in `STORE_KEYS`):

```sh
npm run try -- path/to/person.jpg path/to/garment.jpg full result.jpg
```

## API

```http
POST /api/v1/tryon
X-Api-Key: <store key>
Content-Type: multipart/form-data   person, garment, part (top | bottom | full), lang (ar | en)
```

```json
{ "image": "data:image/jpeg;base64,…", "seconds": 31.4, "lock": "face", "costUsd": 0.097 }
```

`GET /api/v1/health` reports whether the service is open. Full reference: [docs/API.md](docs/API.md).

## Stack

Next.js (App Router), TypeScript, Tailwind 4 · fal.ai: Seedream 5.0 Pro for the image, SAM-3 for the face lock · deployed on Vercel.

Built with Claude Code, directed by me: decisions first, then small steps checked on a real phone.

---
Built by [Nourhan Farhat](https://github.com/Nourhan997), AI Product Engineer.
