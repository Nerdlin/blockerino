// Opens a nightly copy: node scripts/db-restore.mjs 2027-01-01 <folder>   (or a path of a downloaded .enc file instead of the day)
// Writes schema.sql and data.sql into the folder; it never touches a database by itself.
import { execSync } from "node:child_process";
import { createDecipheriv, privateDecrypt } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gunzipSync } from "node:zlib";

const ROOT = path.resolve(import.meta.dirname, "..");
const [, , source, folder] = process.argv;
if (!source || !folder) throw new Error("usage: node scripts/db-restore.mjs <YYYY-MM-DD or file.enc> <folder>");
fs.mkdirSync(folder, { recursive: true });
let file = source;
if (/^\d{4}-\d\d-\d\d$/.test(source)) {
	file = path.join(folder, `${source}.enc`);
	execSync(`npx --yes wrangler@4 r2 object get blockerino-backups/db/${source}.enc --file "${file}" --remote`, { cwd: ROOT, stdio: ["ignore", "pipe", "inherit"] });
}
const sealed = fs.readFileSync(file);
const key = privateDecrypt(fs.readFileSync(path.join(os.homedir(), "secrets", "blockerino-backup-private.pem")), sealed.subarray(0, 512));
const decipher = createDecipheriv("aes-256-gcm", key, sealed.subarray(512, 524));
decipher.setAuthTag(sealed.subarray(524, 540));
const files = JSON.parse(gunzipSync(Buffer.concat([decipher.update(sealed.subarray(540)), decipher.final()])).toString());
for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(folder, name), text);
console.log(Object.entries(files).map(([name, text]) => `${name} ${(text.length / 1e6).toFixed(2)} MB`).join(", "));
