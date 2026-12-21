// LaPure — local server: static site + booking API with a local JSON file.
// Start: bun local-server.js   then open http://127.0.0.1:4181/
// The admin key comes from the ADMIN_KEY environment variable.
// If it is not set, the local-only key "local-admin" is used.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.LAPURE_PORT || 4181);
const DATA_FILE = path.join(ROOT, "deploy", "local-bookings.json");
const MAILS_FILE = path.join(ROOT, "deploy", "local-mails.json");
const ADMIN_KEY = process.env.ADMIN_KEY || "local-admin";
const STATUSES = new Set(["pending", "approved", "declined"]);
const MAX = { name: 120, phone: 40, email: 160, interest: 80, message: 1000, note: 500 };

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const clean = (value, max) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

const MAIL_DOMAIN = "@lapure.com";

// Mail users must end with @lapure.com. A bare name is accepted and gets the domain.
const isMailUser = (value) => {
  if (!value.endsWith(MAIL_DOMAIN)) return false;
  const name = value.slice(0, -MAIL_DOMAIN.length);
  return /^[a-z0-9][a-z0-9._-]{0,59}$/.test(name);
};

const readBody = async (request) => {
  try {
    return await request.json();
  } catch (error) {
    return null;
  }
};

const readBookings = async () => {
  try {
    const rows = JSON.parse(await fs.readFile(DATA_FILE, "utf8"));
    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    return [];
  }
};

const writeBookings = async (rows) => {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(rows, null, 2) + "\n");
};

const readMails = async () => {
  try {
    const rows = JSON.parse(await fs.readFile(MAILS_FILE, "utf8"));
    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    return [];
  }
};

const writeMails = async (rows) => {
  await fs.mkdir(path.dirname(MAILS_FILE), { recursive: true });
  await fs.writeFile(MAILS_FILE, JSON.stringify(rows, null, 2) + "\n");
};

const handleApi = async (request, pathname) => {
  const admin = request.headers.get("x-admin-key") === ADMIN_KEY;

  if (pathname === "/api/bookings" && request.method === "POST") {
    const body = await readBody(request);
    if (!body || typeof body !== "object") return json({ error: "Bad request" }, 400);

    const booking = {
      name: clean(body.name, MAX.name),
      phone: clean(body.phone, MAX.phone),
      email: clean(body.email, MAX.email),
      interest: clean(body.interest, MAX.interest),
      message: clean(body.message, MAX.message),
    };
    if (booking.name.length < 2 || booking.phone.length < 5 || !isEmail(booking.email)) {
      return json({ error: "Check the name, phone and email." }, 400);
    }

    const rows = await readBookings();
    const record = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      ...booking,
      status: "pending",
      note: "",
      decidedAt: "",
    };
    rows.unshift(record);
    await writeBookings(rows);
    return json({ ok: true, id: record.id }, 201);
  }

  if (!admin) return json({ error: "Wrong admin key." }, 401);

  if (pathname === "/api/bookings" && request.method === "GET") {
    return json({ bookings: await readBookings() }, 200);
  }

  if (pathname === "/api/bookings/status" && request.method === "POST") {
    const body = await readBody(request);
    const id = clean(body && body.id, 80);
    const status = clean(body && body.status, 20);
    const note = clean(body && body.note, MAX.note);
    if (!id || !STATUSES.has(status)) return json({ error: "Bad request" }, 400);
    const rows = await readBookings();
    const row = rows.find((item) => item.id === id);
    if (!row) return json({ error: "Not found" }, 404);
    row.status = status;
    row.note = note;
    row.decidedAt = status === "pending" ? "" : new Date().toISOString();
    await writeBookings(rows);
    return json({ ok: true }, 200);
  }

  if (pathname === "/api/bookings/delete" && request.method === "POST") {
    const body = await readBody(request);
    const id = clean(body && body.id, 80);
    if (!id) return json({ error: "Bad request" }, 400);
    const rows = await readBookings();
    await writeBookings(rows.filter((item) => item.id !== id));
    return json({ ok: true }, 200);
  }

  if (pathname === "/api/mails" && request.method === "GET") {
    return json({ mails: await readMails() }, 200);
  }

  if (pathname === "/api/mails/add" && request.method === "POST") {
    const body = await readBody(request);
    const raw = clean(body && body.email, MAX.email).toLowerCase();
    const name = clean(body && body.name, MAX.name);
    const email = raw.includes("@") ? raw : raw + MAIL_DOMAIN;
    if (!isMailUser(email)) {
      return json(
        { error: "Mail users must end with @lapure.com. Use letters, numbers, dots, dashes or underscores for the name." },
        400
      );
    }
    const rows = await readMails();
    if (rows.some((item) => item.email === email)) {
      return json({ error: "This mail is already in the list." }, 409);
    }
    const record = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), email, name };
    rows.unshift(record);
    await writeMails(rows);
    return json({ ok: true, mail: record }, 201);
  }

  if (pathname === "/api/mails/delete" && request.method === "POST") {
    const body = await readBody(request);
    const id = clean(body && body.id, 80);
    if (!id) return json({ error: "Bad request" }, 400);
    const rows = await readMails();
    await writeMails(rows.filter((item) => item.id !== id));
    return json({ ok: true }, 200);
  }

  return json({ error: "Not found" }, 404);
};

const serveStatic = async (pathname) => {
  let rel = decodeURIComponent(pathname);
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.resolve(ROOT, "." + rel);
  const blocked = ["deploy", ".git", ".freebuff", ".cloud-attachments", "node_modules"].map((name) =>
    path.join(ROOT, name)
  );
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return new Response("Not found", { status: 404 });
  if (blocked.some((dir) => file === dir || file.startsWith(dir + path.sep))) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const data = await fs.readFile(file);
    const type = MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
    return new Response(data, { headers: { "content-type": type, "cache-control": "no-store" } });
  } catch (error) {
    return new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } });
  }
};

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: PORT,
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const headers = new Headers({
        "access-control-allow-origin": request.headers.get("origin") || "*",
        "access-control-allow-headers": "content-type, x-admin-key",
        "access-control-allow-methods": "GET, POST, OPTIONS",
        vary: "Origin",
      });
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
      const response = await handleApi(request, url.pathname);
      headers.forEach((value, key) => response.headers.set(key, value));
      return response;
    }
    return serveStatic(url.pathname);
  },
});

console.log(`LaPure local site:  http://127.0.0.1:${server.port}/`);
console.log(`LaPure admin panel: http://127.0.0.1:${server.port}/admin.html`);
console.log(`Bookings are saved in: ${path.relative(ROOT, DATA_FILE)}`);
if (!process.env.ADMIN_KEY) console.log("Admin key: local-admin (set ADMIN_KEY to change it)");
