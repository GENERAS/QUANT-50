import crypto from "node:crypto";
import http from "node:http";
import { getAuth, getDb } from "../lib/firebaseAdmin.js";

let inMemoryKeys = { apiKey: null, apiSecret: null, loadedAt: null };

function getMasterKey() {
  const raw = process.env.MASTER_ENCRYPTION_KEY;
  if (!raw) throw new Error("MASTER_ENCRYPTION_KEY missing");
  return crypto.createHash("sha256").update(raw).digest();
}

function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getMasterKey(), iv);
  const enc = Buffer.concat([cipher.update(String(text), "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    cipher: enc.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
  };
}

function decrypt(cipher, iv, authTag) {
  const decipher = crypto.createDecipheriv("aes-256-gcm", getMasterKey(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(authTag, "base64"));
  const dec = Buffer.concat([decipher.update(Buffer.from(cipher, "base64")), decipher.final()]);
  return dec.toString("utf8");
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8") || "{}";
  return JSON.parse(raw);
}

function send(res, status, body, origin = "*") {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  });
  res.end(payload);
}

export async function decryptKeysInMemory() {
  if (inMemoryKeys.apiKey && inMemoryKeys.apiSecret) return { ...inMemoryKeys };
  const snap = await getDb().doc("encrypted_vault/binance").get();
  if (!snap.exists) throw new Error("encrypted_vault/binance missing");
  const data = snap.data() || {};
  const apiKey = decrypt(data.apiKeyCipher, data.iv, data.authTag);
  const apiSecret = decrypt(data.secretCipher, data.iv, data.authTag);
  inMemoryKeys = { apiKey, apiSecret, loadedAt: Date.now() };
  return { ...inMemoryKeys };
}

export function clearInMemoryKeys() {
  inMemoryKeys = { apiKey: null, apiSecret: null, loadedAt: null };
}

export async function saveEncryptedKeys(apiKey, apiSecret) {
  const iv = crypto.randomBytes(12);
  const key = getMasterKey();
  const c1 = crypto.createCipheriv("aes-256-gcm", key, iv);
  const apiKeyCipher = Buffer.concat([c1.update(String(apiKey), "utf8"), c1.final()]);
  const authTag = c1.getAuthTag();
  const c2 = crypto.createCipheriv("aes-256-gcm", key, iv);
  c2.setAuthTag(authTag);
  const secretCipher = Buffer.concat([c2.update(String(apiSecret), "utf8"), c2.final()]);
  await getDb().doc("encrypted_vault/binance").set({
    apiKeyCipher: apiKeyCipher.toString("base64"),
    secretCipher: secretCipher.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    updatedAt: new Date().toISOString(),
  }, { merge: false });
  clearInMemoryKeys();
}

export function startVaultServer(port = Number(process.env.VAULT_PORT || 4000)) {
  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin || "*";
    if (req.method === "OPTIONS") return send(res, 204, {}, origin);
    if (req.method !== "POST" || req.url !== "/api/vault/save-keys") {
      return send(res, 404, { error: "not_found" }, origin);
    }
    try {
      const authHeader = req.headers.authorization || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
      if (!token) return send(res, 401, { error: "missing_token" }, origin);
      await getAuth().verifyIdToken(token);
      const body = await readJson(req);
      const apiKey = String(body.apiKey || "").trim();
      const apiSecret = String(body.apiSecret || "").trim();
      if (!apiKey || !apiSecret) return send(res, 400, { error: "missing_keys" }, origin);
      await saveEncryptedKeys(apiKey, apiSecret);
      return send(res, 200, { ok: true }, origin);
    } catch {
      return send(res, 401, { error: "unauthorized" }, origin);
    }
  });
  server.listen(port, "127.0.0.1");
  return server;
}

export const securityVault = { decryptKeysInMemory, clearInMemoryKeys, saveEncryptedKeys, startVaultServer };
export default securityVault;
