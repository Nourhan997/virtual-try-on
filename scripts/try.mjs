// One try-on against a running service, from the terminal. Never commits or stores photos beyond the output file you name.
//   npm run try -- <person> <garment> [part] [out.jpg] [url]
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const [person, garment, part = "full", out = "result.jpg", base = "http://localhost:3000"] = process.argv.slice(2);
if (!person || !garment) {
  console.error("usage: npm run try -- <person> <garment> [top|bottom|full] [out.jpg] [url]");
  process.exit(1);
}
const key = (process.env.STORE_KEYS ?? "").split(",")[0]?.split(":")[1];
if (!key) {
  console.error("STORE_KEYS is not set in .env.local");
  process.exit(1);
}
const mime = (p) => (path.extname(p).toLowerCase() === ".png" ? "image/png" : "image/jpeg");
const form = new FormData();
form.set("person", new Blob([await readFile(person)], { type: mime(person) }), path.basename(person));
form.set("garment", new Blob([await readFile(garment)], { type: mime(garment) }), path.basename(garment));
form.set("part", part);
form.set("lang", "en");

const t0 = Date.now();
const res = await fetch(`${base}/api/v1/tryon`, { method: "POST", headers: { "X-Api-Key": key }, body: form });
const json = await res.json();
const wall = ((Date.now() - t0) / 1000).toFixed(1);
if (!res.ok) {
  console.error(`${res.status} ${json.error}: ${json.message} (${wall}s)`);
  process.exit(1);
}
await writeFile(out, Buffer.from(json.image.slice(json.image.indexOf(",") + 1), "base64"));
console.log(`ok — ${json.seconds}s server / ${wall}s wall — lock=${json.lock} — est. $${json.costUsd.toFixed(3)} — saved ${out}`);
