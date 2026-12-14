import crypto from "node:crypto";
import http from "node:http";
import { getAuth, getDb } from "../lib/firebaseAdmin.js";

const ALLOWED_ORIGINS = new Set([
  "https://quant50.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5174",
]);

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

function corsOrigin(req) {
  const origin = String(req.headers.origin || "");
  return ALLOWED_ORIGINS.has(origin) ? origin : "https://quant50.vercel.app";
}

function corsHeaders(req) {
  return {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": corsOrigin(req),
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Private-Network": "true",
    Vary: "Origin",
  };
}

function send(res, status, body, req) {
  res.writeHead(status, corsHeaders(req));
  res.end(JSON.stringify(body));
}

export async function decryptKeysInMemory() {
  if (inMemoryKeys.apiKey && inMemoryKeys.apiSecret) return { ...inMemoryKeys };
  const snap = await getDb().doc("encrypted_vault/binance").get();
  if (!snap.exists) throw new Error("encrypted_vault/binance missing");
  const data = snap.data() || {};
  const apiKey = data.apiKeyIv
    ? decrypt(data.apiKeyCipher, data.apiKeyIv, data.apiKeyAuthTag)
    : decrypt(data.apiKeyCipher, data.iv, data.authTag);
  const apiSecret = data.secretIv
    ? decrypt(data.secretCipher, data.secretIv, data.secretAuthTag)
    : decrypt(data.secretCipher, data.iv, data.authTag);
  inMemoryKeys = { apiKey, apiSecret, loadedAt: Date.now() };
  return { ...inMemoryKeys };
}

export function clearInMemoryKeys() {
  inMemoryKeys = { apiKey: null, apiSecret: null, loadedAt: null };
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label}_timeout`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function saveEncryptedKeys(apiKey, apiSecret) {
  const key = getMasterKey();
  const apiKeyIv = crypto.randomBytes(12);
  const secretIv = crypto.randomBytes(12);
  const c1 = crypto.createCipheriv("aes-256-gcm", key, apiKeyIv);
  const apiKeyCipher = Buffer.concat([c1.update(String(apiKey), "utf8"), c1.final()]);
  const apiKeyAuthTag = c1.getAuthTag();
  const c2 = crypto.createCipheriv("aes-256-gcm", key, secretIv);
  const secretCipher = Buffer.concat([c2.update(String(apiSecret), "utf8"), c2.final()]);
  const secretAuthTag = c2.getAuthTag();
  await withTimeout(getDb().doc("encrypted_vault/binance").set({
    apiKeyCipher: apiKeyCipher.toString("base64"),
    apiKeyIv: apiKeyIv.toString("base64"),
    apiKeyAuthTag: apiKeyAuthTag.toString("base64"),
    secretCipher: secretCipher.toString("base64"),
    secretIv: secretIv.toString("base64"),
    secretAuthTag: secretAuthTag.toString("base64"),
    updatedAt: new Date().toISOString(),
  }, { merge: false }), 10000, "firestore_vault_write");
  clearInMemoryKeys();
}

async function isAuthorizedVaultRequest(req) {
  const authHeader = String(req.headers.authorization || "");
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) throw new Error("missing_token");
  const decoded = await withTimeout(getAuth().verifyIdToken(token), 10000, "firebase_auth_verify");
  const email = String(decoded.email || "").toLowerCase();
  const allowed = decoded.admin === true || email === "generaskagiraneza@gmail.com";
  if (!allowed) throw new Error(`forbidden:${email || "no-email"}`);
  return decoded;
}

export function startVaultServer(port = Number(process.env.VAULT_PORT || 4000), getStatus) {
  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === "OPTIONS") return send(res, 204, {}, req);
      if (req.method === "GET" && req.url === "/api/status") {
        const payload = typeof getStatus === "function"
          ? getStatus()
          : { online: true, timestamp: new Date().toISOString() };
        return send(res, 200, payload, req);
      }
      if (req.method !== "POST" || !["/api/vault/save-keys", "/api/vault/test-connection"].includes(req.url)) {
        return send(res, 404, { error: "not_found" }, req);
      }
      console.error(`[vault] ${req.method} ${req.url} start origin=${String(req.headers.origin || "")}`);
      try {
        await isAuthorizedVaultRequest(req);
      } catch (err) {
        console.error(`[vault] 401 ${req.url}: ${String(err?.message || err)}`);
        return send(res, 401, { error: "unauthorized", reason: String(err?.message || err) }, req);
      }
      if (req.url === "/api/vault/save-keys") {
        const body = await readJson(req);
        const apiKey = String(body.apiKey || "").trim();
        const apiSecret = String(body.apiSecret || "").trim();
        if (!apiKey || !apiSecret) return send(res, 400, { error: "missing_keys" }, req);
        await saveEncryptedKeys(apiKey, apiSecret);
        console.error(`[vault] 200 ${req.url}: saved`);
        return send(res, 200, { ok: true }, req);
      }
      await withTimeout(getDb().doc("bot_settings/control_panel").set({ commands: { testConnection: true } }, { merge: true }), 10000, "firestore_test_command_write");
      console.error(`[vault] 200 ${req.url}: queued`);
      return send(res, 200, { ok: true, queued: true }, req);
    } catch (err) {
      console.error(`[vault] 500 ${req.url}: ${String(err?.message || err)}`);
      return send(res, 500, { error: "server_error", reason: String(err?.message || err) }, req);
    }
  });
  server.listen(port, "127.0.0.1");
  return server;
}

export const securityVault = { decryptKeysInMemory, clearInMemoryKeys, saveEncryptedKeys, startVaultServer };
export default securityVault;
