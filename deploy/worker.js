// LaPure — serves the static site and the booking API (D1).
// The admin key comes from the Worker secret ADMIN_KEY. Never put it in code.
// The approval email goes out from MAIL_FROM through Gmail SMTP.
// The Gmail app password comes from the Worker secret SMTP_PASS. Never put it in code.

import { smtpSendMail } from "./smtp.js";

const STATUSES = new Set(["pending", "approved", "declined"]);
const MAIL_FROM = "moemoneykhatib92@gmail.com";
const MAIL_FROM_NAME = "LaPure Medical Clinic";
const SMTP_HOST = "smtp.gmail.com";
const APPROVAL_SUBJECT = "Your appointment at LaPure Medical Clinic is approved";
const MAX = { name: 120, phone: 40, email: 160, interest: 80, message: 1000, note: 500 };

let schemaReady = false;

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });

const corsHeaders = (request) => ({
  "access-control-allow-origin": request.headers.get("origin") || "*",
  "access-control-allow-headers": "content-type, x-admin-key",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-max-age": "86400",
  vary: "Origin",
});

const ensureSchema = async (env) => {
  if (schemaReady) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      interest TEXT,
      message TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      note TEXT,
      decided_at TEXT
    )`
  ).run();
  await env.DB.prepare(
    `CREATE INDEX IF NOT EXISTS bookings_status_idx ON bookings (status, created_at)`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS mails (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      email TEXT NOT NULL
    )`
  ).run();
  await env.DB.prepare(
    `CREATE UNIQUE INDEX IF NOT EXISTS mails_email_idx ON mails (email)`
  ).run();
  const bookingColumns = await env.DB.prepare(`PRAGMA table_info(bookings)`).all();
  const hasEmailedAt = (bookingColumns.results || []).some((column) => column.name === "emailed_at");
  if (!hasEmailedAt) {
    await env.DB.prepare(`ALTER TABLE bookings ADD COLUMN emailed_at TEXT`).run();
  }
  const mailColumns = await env.DB.prepare(`PRAGMA table_info(mails)`).all();
  const hasMailName = (mailColumns.results || []).some((column) => column.name === "name");
  if (!hasMailName) {
    await env.DB.prepare(`ALTER TABLE mails ADD COLUMN name TEXT`).run();
  }
  schemaReady = true;
};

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

const adminOk = (request, env) => {
  const key = request.headers.get("x-admin-key") || "";
  const expected = env.ADMIN_KEY || "";
  if (!key || !expected) return false;
  return key === expected;
};

const toBooking = (row) => ({
  id: row.id,
  createdAt: row.created_at,
  name: row.name,
  phone: row.phone,
  email: row.email,
  interest: row.interest || "",
  message: row.message || "",
  status: row.status,
  note: row.note || "",
  decidedAt: row.decided_at || "",
  emailedAt: row.emailed_at || "",
});

const readJson = async (request) => {
  try {
    return await request.json();
  } catch (error) {
    return null;
  }
};

const createBooking = async (request, env, headers) => {
  const body = await readJson(request);
  if (!body || typeof body !== "object") return json({ error: "Bad request" }, 400, headers);

  const booking = {
    name: clean(body.name, MAX.name),
    phone: clean(body.phone, MAX.phone),
    email: clean(body.email, MAX.email),
    interest: clean(body.interest, MAX.interest),
    message: clean(body.message, MAX.message),
  };

  if (booking.name.length < 2 || booking.phone.length < 5 || !isEmail(booking.email)) {
    return json({ error: "Check the name, phone and email." }, 400, headers);
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO bookings (id, created_at, name, phone, email, interest, message, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`
  )
    .bind(id, createdAt, booking.name, booking.phone, booking.email, booking.interest, booking.message)
    .run();

  return json({ ok: true, id }, 201, headers);
};

const listBookings = async (env, headers) => {
  const result = await env.DB.prepare(`SELECT * FROM bookings ORDER BY created_at DESC LIMIT 500`).all();
  const rows = (result.results || []).map(toBooking);
  return json({ bookings: rows }, 200, headers);
};

const approvalErrorText = (error) => {
  const stage = error && error.stage;
  const code = error && error.code;
  if (code === 535 || stage === "auth") {
    return "Gmail refused the login. Check the app password in the site secret SMTP_PASS. Use a Gmail app password, not the normal account password.";
  }
  if (stage === "connect") return "The site could not reach smtp.gmail.com. Try again in a minute.";
  return "The email could not be sent. Check the internet connection and the Gmail app password.";
};

const setStatus = async (request, env, headers) => {
  const body = await readJson(request);
  const id = clean(body && body.id, 80);
  const status = clean(body && body.status, 20);
  const note = clean(body && body.note, MAX.note);
  if (!id || !STATUSES.has(status)) return json({ error: "Bad request" }, 400, headers);

  const row = await env.DB.prepare(`SELECT * FROM bookings WHERE id = ?`).bind(id).first();
  if (!row) return json({ error: "Not found" }, 404, headers);
  const booking = toBooking(row);

  const decidedAt = status === "pending" ? "" : new Date().toISOString();
  await env.DB.prepare(`UPDATE bookings SET status = ?, note = ?, decided_at = ? WHERE id = ?`)
    .bind(status, note, decidedAt, id)
    .run();

  if (status !== "approved" || booking.emailedAt) {
    return json({ ok: true, status }, 200, headers);
  }
  if (!isEmail(booking.email)) {
    return json({ ok: true, status, emailError: "This booking has no valid email address." }, 200, headers);
  }
  if (!env.SMTP_PASS) {
    return json(
      { ok: true, status, emailError: "Mail is not set up yet. Add the Gmail app password as the site secret SMTP_PASS." },
      200,
      headers
    );
  }

  try {
    booking.status = status;
    await deliverApprovalEmail(env, booking.email, approvalText(booking), approvalHtml(booking));
  } catch (error) {
    console.error("Approval email failed:", error && error.stage, error && error.code, error && error.message);
    return json({ ok: true, status, emailError: approvalErrorText(error) }, 200, headers);
  }

  const emailedAt = new Date().toISOString();
  await env.DB.prepare(`UPDATE bookings SET emailed_at = ? WHERE id = ?`).bind(emailedAt, id).run();
  return json({ ok: true, status, emailedAt }, 200, headers);
};

const approvalText = (booking) => {
  const lines = [
    `Hello ${booking.name},`,
    "",
    "This email confirms that your appointment at LaPure Medical Clinic has been approved.",
    "",
  ];
  if (booking.interest) lines.push(`Treatment you asked about: ${booking.interest}`, "");
  lines.push(
    `We will contact you on ${booking.phone} to set the date and time.`,
    "",
    "If you need to change anything, reply to this email.",
    "",
    MAIL_FROM_NAME
  );
  return lines.join("\r\n");
};

const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const approvalHtml = (booking) => {
  const rows = [`<p>Hello ${escapeHtml(booking.name)},</p>`];
  rows.push("<p>This email confirms that your appointment at LaPure Medical Clinic has been approved.</p>");
  if (booking.interest) rows.push(`<p>Treatment you asked about: ${escapeHtml(booking.interest)}</p>`);
  rows.push(`<p>We will contact you on ${escapeHtml(booking.phone)} to set the date and time.</p>`);
  rows.push("<p>If you need to change anything, reply to this email.</p>");
  rows.push("<p>LaPure Medical Clinic</p>");
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body>${rows.join("")}</body></html>`;
};

// Gmail SMTP: try port 465 (TLS) first, then port 587 (STARTTLS).
const deliverApprovalEmail = async (env, to, text, html) => {
  const { connect } = await import("cloudflare:sockets");
  const user = String(env.SMTP_USER || MAIL_FROM).trim();
  const pass = String(env.SMTP_PASS || "").replace(/\s+/g, "");
  const attempts = [
    { port: 465, secure: "on" },
    { port: 587, secure: "starttls" },
  ];
  let lastError = null;
  for (const attempt of attempts) {
    try {
      await smtpSendMail({
        connect,
        host: SMTP_HOST,
        port: attempt.port,
        secure: attempt.secure,
        user,
        pass,
        from: MAIL_FROM,
        fromName: MAIL_FROM_NAME,
        to,
        subject: APPROVAL_SUBJECT,
        text,
        html,
      });
      return;
    } catch (error) {
      lastError = error;
      const stage = error && error.stage;
      const canRetry = stage === "connect" || stage === "greeting";
      if (!canRetry) break;
    }
  }
  throw lastError || new Error("Mail failed.");
};

const sendApprovalEmail = async (request, env, headers) => {
  const body = await readJson(request);
  const id = clean(body && body.id, 80);
  if (!id) return json({ error: "Bad request" }, 400, headers);

  const row = await env.DB.prepare(`SELECT * FROM bookings WHERE id = ?`).bind(id).first();
  if (!row) return json({ error: "Booking not found." }, 404, headers);
  const booking = toBooking(row);
  if (booking.status !== "approved") {
    return json({ error: "Approve this booking before you send the email." }, 400, headers);
  }
  if (!isEmail(booking.email)) {
    return json({ error: "This booking has no valid email address." }, 400, headers);
  }
  if (!env.SMTP_PASS) {
    return json(
      { error: `Mail is not set up yet. Add the Gmail app password as the site secret SMTP_PASS.` },
      503,
      headers
    );
  }

  try {
    await deliverApprovalEmail(env, booking.email, approvalText(booking), approvalHtml(booking));
  } catch (error) {
    const stage = error && error.stage;
    const code = error && error.code;
    console.error("Approval email failed:", stage, code, error && error.message);
    return json({ error: approvalErrorText(error) }, 502, headers);
  }

  const emailedAt = new Date().toISOString();
  await env.DB.prepare(`UPDATE bookings SET emailed_at = ? WHERE id = ?`).bind(emailedAt, id).run();
  return json({ ok: true, emailedAt }, 200, headers);
};

const deleteBooking = async (request, env, headers) => {
  const body = await readJson(request);
  const id = clean(body && body.id, 80);
  if (!id) return json({ error: "Bad request" }, 400, headers);
  await env.DB.prepare(`DELETE FROM bookings WHERE id = ?`).bind(id).run();
  return json({ ok: true }, 200, headers);
};

const listMails = async (env, headers) => {
  const result = await env.DB.prepare(`SELECT * FROM mails ORDER BY created_at DESC LIMIT 500`).all();
  const rows = (result.results || []).map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    email: row.email,
    name: row.name || "",
  }));
  return json({ mails: rows }, 200, headers);
};

const addMail = async (request, env, headers) => {
  const body = await readJson(request);
  const raw = clean(body && body.email, MAX.email).toLowerCase();
  const name = clean(body && body.name, MAX.name);
  const email = raw.includes("@") ? raw : raw + MAIL_DOMAIN;
  if (!isMailUser(email)) {
    return json(
      { error: "Mail users must end with @lapure.com. Use letters, numbers, dots, dashes or underscores for the name." },
      400,
      headers
    );
  }
  const existing = await env.DB.prepare(`SELECT id FROM mails WHERE email = ?`).bind(email).first();
  if (existing) return json({ error: "This mail is already in the list." }, 409, headers);
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO mails (id, created_at, email, name) VALUES (?, ?, ?, ?)`)
    .bind(id, createdAt, email, name)
    .run();
  return json({ ok: true, mail: { id, createdAt, email, name } }, 201, headers);
};

const deleteMail = async (request, env, headers) => {
  const body = await readJson(request);
  const id = clean(body && body.id, 80);
  if (!id) return json({ error: "Bad request" }, 400, headers);
  await env.DB.prepare(`DELETE FROM mails WHERE id = ?`).bind(id).run();
  return json({ ok: true }, 200, headers);
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);

    const headers = corsHeaders(request);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });

    try {
      await ensureSchema(env);
    } catch (error) {
      return json({ error: "Storage is not ready." }, 503, headers);
    }

    const path = url.pathname;
    const admin = adminOk(request, env);

    if (path === "/api/bookings" && request.method === "POST") {
      return createBooking(request, env, headers);
    }

    if (!admin) return json({ error: "Wrong admin key." }, 401, headers);

    if (path === "/api/bookings" && request.method === "GET") {
      return listBookings(env, headers);
    }

    if (path === "/api/bookings/status" && request.method === "POST") {
      return setStatus(request, env, headers);
    }

    if (path === "/api/bookings/approve-email" && request.method === "POST") {
      return sendApprovalEmail(request, env, headers);
    }

    if (path === "/api/bookings/delete" && request.method === "POST") {
      return deleteBooking(request, env, headers);
    }

    if (path === "/api/mails" && request.method === "GET") {
      return listMails(env, headers);
    }

    if (path === "/api/mails/add" && request.method === "POST") {
      return addMail(request, env, headers);
    }

    if (path === "/api/mails/delete" && request.method === "POST") {
      return deleteMail(request, env, headers);
    }

    return json({ error: "Not found" }, 404, headers);
  },
};
