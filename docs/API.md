# Fitting Room service API

Base URL: the deployment (locally `http://localhost:3000`). Every connector (the demo page, the Odoo module) calls this and nothing else.

## `GET /api/v1/health`

No key. Returns `{ ok, model, provider, prompt }`. `ok` is `false` when the daily cap is reached or the server has no `FAL_KEY`.

## `POST /api/v1/tryon`

Header `X-Api-Key: <store key>`. Body `multipart/form-data`:

| field | | |
|---|---|---|
| `person` | image file, ≤ 4 MB | the shopper's own photo, standing, good light |
| `garment` | image file, ≤ 4 MB | the product photo (alone or on a model) |
| `part` | `top` · `bottom` · `full` | default `full` |
| `lang` | `ar` · `en` | language of the error `message`, default `ar` |

Shrink photos to 1536 px on the long side before sending (see `lib/resize.ts`).

**200**

```json
{ "image": "data:image/jpeg;base64,…", "seconds": 31.4, "lock": "face", "costUsd": 0.097 }
```

`lock` is what happened to the face: `face` (original face and hair pasted back), `face_skipped_low_match`, `face_skipped_no_head`, `face_failed`, `off`. Show a small "original face kept" mark when it is `face`.

**Errors** `{ "error": code, "message": text }`

| status | code | |
|---|---|---|
| 401 | `unauthorized` | missing or unknown key |
| 400 | `bad_request` | a file is missing |
| 400 / 422 | `bad_image` | not an image, too big, or the model rejected it |
| 429 | `slow_down` | the store's per-minute limit |
| 429 | `monthly_cap` | the store's monthly cap |
| 429 | `capped` | the service's global daily cap |
| 502 | `failed` | provider error; try again |

Nothing is stored on our side. Photos travel inline to fal with `X-Fal-Store-IO: 0` and immediate expiry. No image is ever logged.

## Example

```sh
curl -s http://localhost:3000/api/v1/tryon \
  -H "X-Api-Key: $KEY" \
  -F person=@person.jpg -F garment=@garment.jpg -F part=full -F lang=ar \
  | jq -r .image | sed 's/^data:image\/jpeg;base64,//' | base64 -d > result.jpg
```
