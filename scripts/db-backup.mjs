// A nightly copy of the database: node scripts/db-backup.mjs
// Dumps the structure and the data (accounts included), packs and encrypts them, and puts one file into the private R2 bucket
// blockerino-backups, which keeps it for 30 days. Runs on the owner's computer with the sign-ins of supabase and wrangler that are
// already there, so no password is stored for it. Only the private key in ~/secrets opens a copy: scripts/db-restore.mjs.
import { execSync } from "node:child_process";
import { createCipheriv, generateKeyPairSync, publicEncrypt, randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";

const ROOT = path.resolve(import.meta.dirname, "..");
const SECRETS = path.join(os.homedir(), "secrets");
const PRIVATE = path.join(SECRETS, "blockerino-backup-private.pem"), PUBLIC = path.join(SECRETS, "blockerino-backup-public.pem");
const BUCKET = "blockerino-backups";
const LOG = path.join(ROOT, "builds", "db-backup.log");
const say = (text) => {
	console.log(text);
	fs.appendFileSync(LOG, `${new Date().toISOString()} ${text}\n`);
};
const run = (command) => execSync(command, { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], timeout: 10 * 60_000 }).toString();

const work = fs.mkdtempSync(path.join(os.tmpdir(), "blockerino-db-"));
try {
	if (!fs.existsSync(PUBLIC)) {
		const pair = generateKeyPairSync("rsa", { modulusLength: 4096, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
		fs.writeFileSync(PRIVATE, pair.privateKey, { flag: "wx" });
		fs.writeFileSync(PUBLIC, pair.publicKey, { flag: "wx" });
		say("a new pair of keys was made");
	}
	// the dump tool runs in Docker
	try { run("docker info"); } catch { run("docker desktop start"); }

	const files = { "schema.sql": "", "data.sql": " --data-only --use-copy" };
	const packed = {};
	for (const [name, flags] of Object.entries(files)) {
		const file = path.join(work, name);
		run(`npx supabase db dump --remote${flags} -f "${file}"`);
		packed[name] = fs.readFileSync(file, "utf8");
	}
	if (!/^COPY "auth"\."users"/m.test(packed["data.sql"]) || !/^COPY "public"\."profiles"/m.test(packed["data.sql"]) || !packed["schema.sql"].includes("CREATE TABLE")) throw new Error("the dump is not complete");

	const key = randomBytes(32), iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", key, iv);
	const body = Buffer.concat([cipher.update(gzipSync(JSON.stringify(packed))), cipher.final()]);
	// the wrapped key (512 bytes), the vector (12), the mark of wholeness (16), the body
	const sealed = Buffer.concat([publicEncrypt(fs.readFileSync(PUBLIC), key), iv, cipher.getAuthTag(), body]);
	const name = `${new Date().toISOString().slice(0, 10)}.enc`, out = path.join(work, name);
	fs.writeFileSync(out, sealed);
	run(`npx --yes wrangler@4 r2 object put ${BUCKET}/db/${name} --file "${out}" --remote`);
	say(`ok: ${name}, ${(sealed.length / 1e6).toFixed(2)} MB`);
} catch (error) {
	say(`FAILED: ${String(error.stderr ?? error.message ?? error).trim().slice(-400)}`);
	process.exitCode = 1;
} finally {
	fs.rmSync(work, { recursive: true, force: true });
}
