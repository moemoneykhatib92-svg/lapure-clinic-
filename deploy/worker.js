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
const REMINDER_SUBJECT = "Reminder: your appointment at LaPure Medical Clinic is tomorrow";
const SITE_ORIGIN = "https://lapure-clinic-31c711.freebuff.site";
// Jordan time is UTC+3 all year. Clinic hours: Saturday to Thursday, 10:00-19:00.
const JORDAN_OFFSET_MS = 3 * 60 * 60 * 1000;
const REMINDER_CHECK_GAP_MS = 5 * 60 * 1000;
const AUTO_REPLY_GAP_MS = 12 * 60 * 60 * 1000;
const MAX = { name: 120, phone: 40, email: 160, interest: 80, message: 1000, note: 500 };

// Social photos: the Worker checks the clinic's Instagram and Facebook through
// the Meta Graph API and keeps the newest photos in D1.
// Secrets: SOCIAL_TOKEN (Page access token), FB_PAGE_ID, IG_USER_ID.
const GRAPH_API = "https://graph.facebook.com/v27.0";
const SOCIAL_CHECK_MS = 10 * 60 * 1000;
const SOCIAL_KEEP_PER_PLATFORM = 30;
const SOCIAL_SEND_PER_PLATFORM = 6;
const SOCIAL_SEND_TOTAL = 12;
const SOCIAL_IMAGE_HOSTS = ["cdninstagram.com", "fbcdn.net", "fbsbx.com"];
const SOCIAL_PAGE_LINKS = {
  ig: "https://www.instagram.com/la.pureclinic/",
  fb: "https://www.facebook.com/La.pureclinic/",
};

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
  "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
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
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS social_photos (
      id TEXT PRIMARY KEY,
      platform TEXT NOT NULL,
      source_url TEXT NOT NULL,
      link TEXT,
      alt TEXT,
      posted_at TEXT,
      synced_at TEXT NOT NULL
    )`
  ).run();
  await env.DB.prepare(
    `CREATE INDEX IF NOT EXISTS social_photos_platform_idx ON social_photos (platform, posted_at)`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS social_meta (
      key TEXT PRIMARY KEY,
      value TEXT
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS site_content (
      id TEXT PRIMARY KEY,
      json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS result_images (
      id TEXT PRIMARY KEY,
      content_type TEXT NOT NULL,
      bytes BLOB NOT NULL,
      size INTEGER NOT NULL,
      created_at TEXT NOT NULL
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS save_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      at TEXT NOT NULL,
      status INTEGER NOT NULL,
      key_ok INTEGER NOT NULL,
      note TEXT
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS diag_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      at TEXT NOT NULL,
      ua TEXT,
      note TEXT
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS image_hits (
      bucket TEXT PRIMARY KEY,
      at INTEGER NOT NULL,
      hits INTEGER NOT NULL
    )`
  ).run();
  await env.DB.prepare(
    `CREATE INDEX IF NOT EXISTS image_hits_at_idx ON image_hits (at)`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS chat_threads (
      id TEXT PRIMARY KEY,
      name TEXT,
      created_at TEXT NOT NULL,
      last_at TEXT NOT NULL,
      last_sender TEXT NOT NULL DEFAULT 'visitor',
      admin_read_at TEXT
    )`
  ).run();
  await env.DB.prepare(
    `CREATE INDEX IF NOT EXISTS chat_threads_last_idx ON chat_threads (last_at)`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      sender TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`
  ).run();
  await env.DB.prepare(
    `CREATE INDEX IF NOT EXISTS chat_messages_thread_idx ON chat_messages (thread_id, created_at)`
  ).run();
  const bookingColumns = await env.DB.prepare(`PRAGMA table_info(bookings)`).all();
  const bookingColumnNames = new Set((bookingColumns.results || []).map((column) => column.name));
  if (!bookingColumnNames.has("emailed_at")) {
    await env.DB.prepare(`ALTER TABLE bookings ADD COLUMN emailed_at TEXT`).run();
  }
  if (!bookingColumnNames.has("appointment_date")) {
    await env.DB.prepare(`ALTER TABLE bookings ADD COLUMN appointment_date TEXT`).run();
  }
  if (!bookingColumnNames.has("appointment_time")) {
    await env.DB.prepare(`ALTER TABLE bookings ADD COLUMN appointment_time TEXT`).run();
  }
  if (!bookingColumnNames.has("reminder_sent_at")) {
    await env.DB.prepare(`ALTER TABLE bookings ADD COLUMN reminder_sent_at TEXT`).run();
  }
  if (!bookingColumnNames.has("reminder_token")) {
    await env.DB.prepare(`ALTER TABLE bookings ADD COLUMN reminder_token TEXT`).run();
  }
  if (!bookingColumnNames.has("reminder_response")) {
    await env.DB.prepare(`ALTER TABLE bookings ADD COLUMN reminder_response TEXT`).run();
  }
  if (!bookingColumnNames.has("reminder_answered_at")) {
    await env.DB.prepare(`ALTER TABLE bookings ADD COLUMN reminder_answered_at TEXT`).run();
  }
  const chatThreadColumns = await env.DB.prepare(`PRAGMA table_info(chat_threads)`).all();
  const chatThreadColumnNames = new Set((chatThreadColumns.results || []).map((column) => column.name));
  if (!chatThreadColumnNames.has("auto_reply_at")) {
    await env.DB.prepare(`ALTER TABLE chat_threads ADD COLUMN auto_reply_at TEXT`).run();
  }
  if (!chatThreadColumnNames.has("lang")) {
    await env.DB.prepare(`ALTER TABLE chat_threads ADD COLUMN lang TEXT`).run();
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
  appointmentDate: row.appointment_date || "",
  appointmentTime: row.appointment_time || "",
  reminderSentAt: row.reminder_sent_at || "",
  reminderResponse: row.reminder_response || "",
});

const isDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const isTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

// The admin picks a date and a time in the panel. Both are optional in the body.
const readAppointment = (body) => {
  const dateRaw = body && typeof body.appointmentDate === "string" ? body.appointmentDate.trim() : "";
  const timeRaw = body && typeof body.appointmentTime === "string" ? body.appointmentTime.trim().slice(0, 5) : "";
  if (!dateRaw && !timeRaw) return { date: "", time: "" };
  if (!isDate(dateRaw) || !isTime(timeRaw)) return { error: "Choose a valid appointment date and time." };
  return { date: dateRaw, time: timeRaw };
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const formatTime12 = (time) => {
  const [hourText, minute] = time.split(":");
  const hour = Number(hourText);
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${minute} ${suffix}`;
};

const formatAppointment = (date, time) => {
  const [year, month, day] = date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday}, ${day} ${MONTHS[month - 1]} ${year} at ${formatTime12(time)}`;
};

const WEEKDAYS_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

const formatTime12Ar = (time) => {
  const [hourText, minute] = time.split(":");
  const hour = Number(hourText);
  const suffix = hour >= 12 ? "مساءً" : "صباحًا";
  return `${hour % 12 || 12}:${minute} ${suffix}`;
};

const formatAppointmentAr = (date, time) => {
  const [year, month, day] = date.split("-").map(Number);
  const weekday = WEEKDAYS_AR[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday}، ${day} ${MONTHS_AR[month - 1]} ${year} الساعة ${formatTime12Ar(time)}`;
};

const CONTACT_EN = "If you need to change your appointment, reply to this email or call us on +962 6 592 2459 or +962 77 506 0100.";
const CONTACT_AR = "إذا أردت تغيير موعدك، أرسل ردًا على هذا البريد الإلكتروني أو اتصل بنا على ‎+962 6 592 2459 أو ‎+962 77 506 0100.";

const readJson = async (request) => {
  try {
    return await request.json();
  } catch (error) {
    return null;
  }
};

// Jordan date and clock from a moment in time (Jordan is UTC+3 all year).
const jordanParts = (ms = Date.now()) => {
  const date = new Date(ms + JORDAN_OFFSET_MS);
  return {
    date: date.toISOString().slice(0, 10),
    weekday: date.getUTCDay(),
    hour: date.getUTCHours(),
  };
};

const addDays = (dateStr, days) => {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
};

// The clinic is open Saturday to Thursday, 10:00-19:00 Jordan time. Friday is closed.
const clinicOpenNow = () => {
  const now = jordanParts();
  return now.weekday !== 5 && now.hour >= 10 && now.hour < 19;
};

const randomToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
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

  const picked = readAppointment(body);
  if (picked.error) return json({ error: picked.error }, 400, headers);

  const row = await env.DB.prepare(`SELECT * FROM bookings WHERE id = ?`).bind(id).first();
  if (!row) return json({ error: "Not found" }, 404, headers);
  const booking = toBooking(row);
  const appointmentDate = picked.date || booking.appointmentDate;
  const appointmentTime = picked.time || booking.appointmentTime;
  const appointment = { appointmentDate, appointmentTime };

  const decidedAt = status === "pending" ? "" : new Date().toISOString();
  const dateChanged = appointmentDate !== booking.appointmentDate || appointmentTime !== booking.appointmentTime;
  await env.DB.prepare(
    `UPDATE bookings SET status = ?, note = ?, decided_at = ?, appointment_date = ?, appointment_time = ?,
       reminder_sent_at = CASE WHEN ? = 1 THEN NULL ELSE reminder_sent_at END,
       reminder_response = CASE WHEN ? = 1 THEN NULL ELSE reminder_response END,
       reminder_answered_at = CASE WHEN ? = 1 THEN NULL ELSE reminder_answered_at END
     WHERE id = ?`
  )
    .bind(status, note, decidedAt, appointmentDate, appointmentTime, dateChanged ? 1 : 0, dateChanged ? 1 : 0, dateChanged ? 1 : 0, id)
    .run();

  if (status !== "approved" || booking.emailedAt) {
    return json({ ok: true, status, ...appointment }, 200, headers);
  }
  if (!isEmail(booking.email)) {
    return json({ ok: true, status, ...appointment, emailError: "This booking has no valid email address." }, 200, headers);
  }
  if (!env.SMTP_PASS) {
    return json(
      { ok: true, status, ...appointment, emailError: "Mail is not set up yet. Add the Gmail app password as the site secret SMTP_PASS." },
      200,
      headers
    );
  }

  try {
    booking.status = status;
    booking.appointmentDate = appointmentDate;
    booking.appointmentTime = appointmentTime;
    await deliverApprovalEmail(env, booking.email, approvalText(booking), approvalHtml(booking));
  } catch (error) {
    console.error("Approval email failed:", error && error.stage, error && error.code, error && error.message);
    return json({ ok: true, status, ...appointment, emailError: approvalErrorText(error) }, 200, headers);
  }

  const emailedAt = new Date().toISOString();
  await env.DB.prepare(`UPDATE bookings SET emailed_at = ? WHERE id = ?`).bind(emailedAt, id).run();
  return json({ ok: true, status, ...appointment, emailedAt }, 200, headers);
};

const approvalText = (booking) => {
  const lines = [
    `Hello ${booking.name},`,
    "",
    "This email confirms that your appointment at LaPure Medical Clinic has been approved.",
    "",
  ];
  if (booking.interest) lines.push(`Treatment you asked about: ${booking.interest}`, "");
  if (booking.appointmentDate && booking.appointmentTime) {
    lines.push(`Your appointment: ${formatAppointment(booking.appointmentDate, booking.appointmentTime)}`, "");
  } else {
    lines.push(`We will contact you on ${booking.phone} to set the date and time.`, "");
  }
  lines.push(CONTACT_EN, "", MAIL_FROM_NAME, "", "----------------------------------------", "");
  lines.push(`مرحبًا ${booking.name}،`, "");
  lines.push("نؤكد لك أن موعدك في عيادة LaPure الطبية قد تمت الموافقة عليه.", "");
  if (booking.interest) lines.push(`العلاج الذي استفسرت عنه: ${booking.interest}`, "");
  if (booking.appointmentDate && booking.appointmentTime) {
    lines.push(`موعدك: ${formatAppointmentAr(booking.appointmentDate, booking.appointmentTime)}`, "");
  } else {
    lines.push(`سنتواصل معك على ${booking.phone} لتحديد التاريخ والوقت.`, "");
  }
  lines.push(CONTACT_AR, "", "عيادة LaPure الطبية");
  return lines.join("\r\n");
};

const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const BRAND_HTML =
  '<div style="text-align:center;padding:4px 0 18px;">' +
  '<div style="font-family:Georgia,\'Times New Roman\',serif;font-size:34px;letter-spacing:4px;color:#2b2320;">LaPure</div>' +
  '<div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:2px;color:#9a7d4a;margin-top:4px;">MEDICAL CLINIC &middot; عيادة طبية</div>' +
  "</div>";

const approvalHtml = (booking) => {
  const p = 'style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#332c28;"';
  const strong = 'style="font-size:15px;color:#332c28;"';
  const en = [`<p ${p}>Hello ${escapeHtml(booking.name)},</p>`];
  en.push(`<p ${p}>This email confirms that your appointment at LaPure Medical Clinic has been approved.</p>`);
  if (booking.interest) en.push(`<p ${p}>Treatment you asked about: ${escapeHtml(booking.interest)}</p>`);
  if (booking.appointmentDate && booking.appointmentTime) {
    en.push(`<p ${p}><strong>Your appointment:</strong> ${escapeHtml(formatAppointment(booking.appointmentDate, booking.appointmentTime))}</p>`);
  } else {
    en.push(`<p ${p}>We will contact you on ${escapeHtml(booking.phone)} to set the date and time.</p>`);
  }
  en.push(`<p ${p}>${escapeHtml(CONTACT_EN)}</p>`);
  en.push(`<p ${p}>LaPure Medical Clinic</p>`);

  const ar = [`<p ${p}>مرحبًا ${escapeHtml(booking.name)}،</p>`];
  ar.push(`<p ${p}>نؤكد لك أن موعدك في عيادة LaPure الطبية قد تمت الموافقة عليه.</p>`);
  if (booking.interest) ar.push(`<p ${p}>العلاج الذي استفسرت عنه: ${escapeHtml(booking.interest)}</p>`);
  if (booking.appointmentDate && booking.appointmentTime) {
    ar.push(`<p ${p}><strong>موعدك:</strong> ${escapeHtml(formatAppointmentAr(booking.appointmentDate, booking.appointmentTime))}</p>`);
  } else {
    ar.push(`<p ${p}>سنتواصل معك على ${escapeHtml(booking.phone)} لتحديد التاريخ والوقت.</p>`);
  }
  ar.push(`<p ${p}>${escapeHtml(CONTACT_AR)}</p>`);
  ar.push(`<p ${p}>عيادة LaPure الطبية</p>`);

  return (
    '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
    '<body style="margin:0;padding:24px 12px;background:#f6f3ed;font-family:Arial,Helvetica,sans-serif;">' +
    '<div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e6e0d3;border-radius:10px;padding:26px 30px;">' +
    BRAND_HTML +
    `<hr style="border:0;border-top:1px solid #e6e0d3;margin:0 0 20px;">` +
    `<div dir="ltr" lang="en">${en.join("")}</div>` +
    `<hr style="border:0;border-top:1px solid #e6e0d3;margin:22px 0;">` +
    `<div dir="rtl" lang="ar" style="text-align:right;">${ar.join("")}</div>` +
    `<hr style="border:0;border-top:1px solid #e6e0d3;margin:22px 0 14px;">` +
    `<p style="margin:0;text-align:center;font-size:12px;color:#8a8076;">LaPure Medical Clinic &middot; عيادة LaPure الطبية</p>` +
    "</div></body></html>"
  );
};

// Gmail SMTP: try port 465 (TLS) first, then port 587 (STARTTLS).
const deliverApprovalEmail = async (env, to, text, html, subject = APPROVAL_SUBJECT) => {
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
        subject,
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
  const picked = readAppointment(body);
  if (picked.error) return json({ error: picked.error }, 400, headers);

  const row = await env.DB.prepare(`SELECT * FROM bookings WHERE id = ?`).bind(id).first();
  if (!row) return json({ error: "Booking not found." }, 404, headers);
  const booking = toBooking(row);
  if (booking.status !== "approved") {
    return json({ error: "Approve this booking before you send the email." }, 400, headers);
  }
  if (!isEmail(booking.email)) {
    return json({ error: "This booking has no valid email address." }, 400, headers);
  }

  if (picked.date) {
    const dateChanged = picked.date !== booking.appointmentDate || picked.time !== booking.appointmentTime;
    booking.appointmentDate = picked.date;
    booking.appointmentTime = picked.time;
    await env.DB.prepare(
      `UPDATE bookings SET appointment_date = ?, appointment_time = ?,
         reminder_sent_at = CASE WHEN ? = 1 THEN NULL ELSE reminder_sent_at END,
         reminder_response = CASE WHEN ? = 1 THEN NULL ELSE reminder_response END,
         reminder_answered_at = CASE WHEN ? = 1 THEN NULL ELSE reminder_answered_at END
       WHERE id = ?`
    )
      .bind(picked.date, picked.time, dateChanged ? 1 : 0, dateChanged ? 1 : 0, dateChanged ? 1 : 0, id)
      .run();
  }
  const appointment = { appointmentDate: booking.appointmentDate, appointmentTime: booking.appointmentTime };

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
  return json({ ok: true, emailedAt, ...appointment }, 200, headers);
};

/* ---------- Appointment reminder: one email one day before the visit ---------- */

const reminderLinks = (token) => ({
  confirm: `${SITE_ORIGIN}/api/bookings/visit?token=${token}&action=confirm`,
  cancel: `${SITE_ORIGIN}/api/bookings/visit?token=${token}&action=cancel`,
});

const reminderText = (booking, token) => {
  const links = reminderLinks(token);
  const lines = [
    `Hello ${booking.name},`,
    "",
    "This is a reminder that your appointment at LaPure Medical Clinic is tomorrow.",
    `Your appointment: ${formatAppointment(booking.appointmentDate, booking.appointmentTime)}`,
    "",
    "Please tell us if you will come:",
    `Confirm the appointment: ${links.confirm}`,
    `Cancel the appointment: ${links.cancel}`,
    "",
    CONTACT_EN,
    "",
    MAIL_FROM_NAME,
    "",
    "----------------------------------------",
    "",
    `مرحبًا ${booking.name}،`,
    "",
    "هذا تذكير بأن موعدك في عيادة LaPure الطبية غدًا.",
    `موعدك: ${formatAppointmentAr(booking.appointmentDate, booking.appointmentTime)}`,
    "",
    "يرجى إخبارنا إذا كنت ستحضر:",
    `تأكيد الموعد: ${links.confirm}`,
    `إلغاء الموعد: ${links.cancel}`,
    "",
    CONTACT_AR,
    "",
    "عيادة LaPure الطبية",
  ];
  return lines.join("\r\n");
};

const reminderHtml = (booking, token) => {
  const links = reminderLinks(token);
  const p = 'style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#332c28;"';
  const button =
    'style="display:inline-block;margin:0 8px 8px 0;padding:11px 20px;border-radius:6px;font-size:14px;text-decoration:none;"';
  const en = [
    `<p ${p}>Hello ${escapeHtml(booking.name)},</p>`,
    `<p ${p}>This is a reminder that your appointment at LaPure Medical Clinic is tomorrow.</p>`,
    `<p ${p}><strong>Your appointment:</strong> ${escapeHtml(formatAppointment(booking.appointmentDate, booking.appointmentTime))}</p>`,
    `<p ${p}>Please tell us if you will come:</p>`,
    `<p>${`<a href="${escapeHtml(links.confirm)}" ${button}background:#2b2320;color:#ffffff;">Confirm the appointment</a>`}` +
      `<a href="${escapeHtml(links.cancel)}" ${button}border:1px solid #9a7d4a;color:#2b2320;">Cancel the appointment</a></p>`,
    `<p style="margin:14px 0 0;font-size:12px;line-height:1.6;color:#8a8076;word-break:break-all;">If the buttons do not open, copy this link: ${escapeHtml(links.confirm)}</p>`,
  ];
  const ar = [
    `<p ${p}>مرحبًا ${escapeHtml(booking.name)}،</p>`,
    `<p ${p}>هذا تذكير بأن موعدك في عيادة LaPure الطبية غدًا.</p>`,
    `<p ${p}><strong>موعدك:</strong> ${escapeHtml(formatAppointmentAr(booking.appointmentDate, booking.appointmentTime))}</p>`,
    `<p ${p}>يرجى إخبارنا إذا كنت ستحضر:</p>`,
    `<p><a href="${escapeHtml(links.confirm)}" ${button}background:#2b2320;color:#ffffff;">تأكيد الموعد</a>` +
      `<a href="${escapeHtml(links.cancel)}" ${button}border:1px solid #9a7d4a;color:#2b2320;">إلغاء الموعد</a></p>`,
  ];
  return (
    '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
    '<body style="margin:0;padding:24px 12px;background:#f6f3ed;font-family:Arial,Helvetica,sans-serif;">' +
    '<div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e6e0d3;border-radius:10px;padding:26px 30px;">' +
    BRAND_HTML +
    '<hr style="border:0;border-top:1px solid #e6e0d3;margin:0 0 20px;">' +
    `<div dir="ltr" lang="en">${en.join("")}</div>` +
    '<hr style="border:0;border-top:1px solid #e6e0d3;margin:22px 0;">' +
    `<div dir="rtl" lang="ar" style="text-align:right;">${ar.join("")}</div>` +
    '<hr style="border:0;border-top:1px solid #e6e0d3;margin:22px 0 14px;">' +
    '<p style="margin:0;text-align:center;font-size:12px;color:#8a8076;">LaPure Medical Clinic &middot; عيادة LaPure الطبية</p>' +
    "</div></body></html>"
  );
};

// Sends the reminder emails for visits that are tomorrow (Jordan date). Runs on
// API traffic, at most once every few minutes, and never sends twice for the
// same booking.
let reminderCheckedAt = 0;
const runReminders = async (env) => {
  if (!env.SMTP_PASS) return;
  if (Date.now() - reminderCheckedAt < 60 * 1000) return;
  reminderCheckedAt = Date.now();
  try {
    const meta = await env.DB.prepare(`SELECT value FROM social_meta WHERE key = 'reminder_check'`).first();
    const last = meta && meta.value ? Date.parse(meta.value) : 0;
    if (last && Date.now() - last < REMINDER_CHECK_GAP_MS) return;
    await env.DB.prepare(
      `INSERT INTO social_meta (key, value) VALUES ('reminder_check', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    )
      .bind(new Date().toISOString())
      .run();

    const tomorrow = addDays(jordanParts().date, 1);
    const result = await env.DB.prepare(
      `SELECT * FROM bookings
       WHERE status = 'approved' AND appointment_date = ? AND appointment_time <> '' AND reminder_sent_at IS NULL
       LIMIT 20`
    )
      .bind(tomorrow)
      .all();
    for (const row of result.results || []) {
      const booking = toBooking(row);
      if (!isEmail(booking.email)) continue;
      let token = row.reminder_token || "";
      if (!token) {
        token = randomToken();
        await env.DB.prepare(`UPDATE bookings SET reminder_token = ? WHERE id = ?`).bind(token, booking.id).run();
      }
      try {
        await deliverApprovalEmail(
          env,
          booking.email,
          reminderText(booking, token),
          reminderHtml(booking, token),
          REMINDER_SUBJECT
        );
        await env.DB.prepare(`UPDATE bookings SET reminder_sent_at = ? WHERE id = ?`)
          .bind(new Date().toISOString(), booking.id)
          .run();
      } catch (error) {
        console.error("Reminder email failed:", error && error.stage, error && error.code, error && error.message);
      }
    }
  } catch (error) {
    console.error("Reminder check failed:", error && error.message);
  }
};

// A small page for the confirm and cancel links in the reminder email.
const visitPage = (heading, en, ar, good) =>
  '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<meta name="robots" content="noindex"><title>' +
  escapeHtml(heading) +
  '</title><style>body{margin:0;padding:32px 16px;background:#f6f3ed;font-family:Arial,Helvetica,sans-serif;color:#2b2320;}' +
  '.card{max-width:520px;margin:0 auto;background:#fff;border:1px solid #e6e0d3;border-radius:10px;padding:28px 26px;text-align:center;}' +
  '.brand{font-family:Georgia,\'Times New Roman\',serif;font-size:32px;letter-spacing:4px;}' +
  '.sub{font-size:11px;letter-spacing:2px;color:#9a7d4a;margin:4px 0 22px;}' +
  'h1{font-size:22px;margin:0 0 14px;}p{font-size:15px;line-height:1.6;margin:0 0 12px;}' +
  '.ar{direction:rtl;text-align:right;border-top:1px solid #e6e0d3;margin-top:20px;padding-top:18px;}' +
  '.tag{display:inline-block;padding:4px 12px;border-radius:20px;font-size:12px;background:' +
  (good ? '#e7f2e9;color:#245c33;' : '#f7e6e3;color:#8a2d20;') +
  '}</style></head><body><div class="card"><div class="brand">LaPure</div>' +
  '<div class="sub">MEDICAL CLINIC &middot; عيادة طبية</div>' +
  '<h1>' +
  escapeHtml(heading) +
  '</h1><div dir="ltr"><p>' +
  escapeHtml(en) +
  '</p></div><div class="ar" lang="ar"><p>' +
  escapeHtml(ar) +
  '</p></div></div></body></html>';

// The visitor confirmed or cancelled the visit from the reminder email.
const reminderAction = async (env, url) => {
  const respond = (heading, en, ar, good, status = 200) =>
    new Response(visitPage(heading, en, ar, good), {
      status,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    });
  const token = clean(url.searchParams.get("token"), 80);
  const rawAction = url.searchParams.get("action");
  const action = rawAction === "confirm" || rawAction === "cancel" ? rawAction : "";
  if (!/^[a-f0-9]{32,64}$/.test(token) || !action) {
    return respond("Link not valid", "This link is not valid. Please call the clinic.", "هذا الرابط غير صالح. يرجى الاتصال بالعيادة.", false, 400);
  }
  const row = await env.DB.prepare(`SELECT * FROM bookings WHERE reminder_token = ?`).bind(token).first();
  if (!row) {
    return respond("Link not valid", "This link is not valid. Please call the clinic.", "هذا الرابط غير صالح. يرجى الاتصال بالعيادة.", false, 404);
  }
  const booking = toBooking(row);
  const whenEn = booking.appointmentDate && booking.appointmentTime ? formatAppointment(booking.appointmentDate, booking.appointmentTime) : "";
  const whenAr = booking.appointmentDate && booking.appointmentTime ? formatAppointmentAr(booking.appointmentDate, booking.appointmentTime) : "";
  const callEn = "Call us on +962 6 592 2459 or +962 77 506 0100.";
  const callAr = "اتصل بنا على ‎+962 6 592 2459 أو ‎+962 77 506 0100.";
  const now = new Date().toISOString();

  if (booking.reminderResponse === "confirmed") {
    return respond("Appointment confirmed", `Your appointment is already confirmed: ${whenEn}`, `موعدك مؤكد بالفعل: ${whenAr}`, true);
  }
  if (booking.reminderResponse === "cancelled" || booking.status !== "approved") {
    return respond("Appointment cancelled", `Your appointment is cancelled. To book a new time, ${callEn}`, `تم إلغاء موعدك. لحجز وقت جديد، ${callAr}`, false);
  }
  if (action === "confirm") {
    await env.DB.prepare(`UPDATE bookings SET reminder_response = 'confirmed', reminder_answered_at = ? WHERE id = ?`)
      .bind(now, booking.id)
      .run();
    return respond("Thank you. Your appointment is confirmed.", `Your appointment: ${whenEn}. If you need to change it, ${callEn}`, `موعدك: ${whenAr}. إذا أردت تغييره، ${callAr}`, true);
  }
  await env.DB.prepare(`UPDATE bookings SET status = 'declined', decided_at = ?, reminder_response = 'cancelled', reminder_answered_at = ? WHERE id = ?`)
    .bind(now, now, booking.id)
    .run();
  return respond("Appointment cancelled", `Your appointment is cancelled. To book a new time, ${callEn}`, `تم إلغاء موعدك. لحجز وقت جديد، ${callAr}`, false);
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

/* ---------- Social photos: newest pictures from Instagram and Facebook ---------- */

const socialConfigured = (env) =>
  Boolean(String(env.SOCIAL_TOKEN || "").trim() && (String(env.IG_USER_ID || "").trim() || String(env.FB_PAGE_ID || "").trim()));

const socialAlt = (text, platform) => {
  const value = String(text || "").replace(/\s+/g, " ").trim();
  if (!value) {
    return platform === "ig"
      ? "Instagram photo from LaPure Medical Clinic"
      : "Facebook photo from LaPure Medical Clinic";
  }
  return value.length > 140 ? value.slice(0, 139).trimEnd() + "…" : value;
};

const toIso = (value) => {
  const time = Date.parse(value || "");
  return Number.isFinite(time) ? new Date(time).toISOString() : new Date().toISOString();
};

const graphGet = async (path, token) => {
  const response = await fetch(GRAPH_API + path, {
    headers: { authorization: `Bearer ${token}`, accept: "application/json" },
  });
  let body = null;
  try {
    body = await response.json();
  } catch (error) {
    body = null;
  }
  if (!response.ok) {
    const message = (body && body.error && body.error.message) || `Social API error ${response.status}`;
    throw new Error(String(message).slice(0, 200));
  }
  return body || {};
};

const readInstagramPhotos = async (env, token) => {
  const params = new URLSearchParams({
    fields: "id,caption,media_type,media_url,permalink,timestamp",
    limit: String(SOCIAL_KEEP_PER_PLATFORM),
  });
  const data = await graphGet(`/${encodeURIComponent(String(env.IG_USER_ID).trim())}/media?${params}`, token);
  return (data.data || [])
    .filter((post) => post && post.id && post.media_url && (post.media_type === "IMAGE" || post.media_type === "CAROUSEL_ALBUM"))
    .slice(0, SOCIAL_KEEP_PER_PLATFORM)
    .map((post) => ({
      id: `ig:${post.id}`,
      platform: "ig",
      sourceUrl: post.media_url,
      link: post.permalink || SOCIAL_PAGE_LINKS.ig,
      alt: socialAlt(post.caption, "ig"),
      postedAt: toIso(post.timestamp),
      syncedAt: new Date().toISOString(),
    }));
};

const readFacebookPhotos = async (env, token) => {
  const params = new URLSearchParams({
    fields: "id,name,images,link,created_time",
    type: "uploaded",
    limit: String(SOCIAL_KEEP_PER_PLATFORM),
  });
  const data = await graphGet(`/${encodeURIComponent(String(env.FB_PAGE_ID).trim())}/photos?${params}`, token);
  return (data.data || [])
    .map((photo) => {
      const images = Array.isArray(photo && photo.images) ? photo.images.slice() : [];
      images.sort((a, b) => (Number(b.width) || 0) - (Number(a.width) || 0));
      return { photo, sourceUrl: images[0] && images[0].source };
    })
    .filter((item) => item.photo && item.photo.id && item.sourceUrl)
    .slice(0, SOCIAL_KEEP_PER_PLATFORM)
    .map(({ photo, sourceUrl }) => ({
      id: `fb:${photo.id}`,
      platform: "fb",
      sourceUrl,
      link: photo.link || SOCIAL_PAGE_LINKS.fb,
      alt: socialAlt(photo.name, "fb"),
      postedAt: toIso(photo.created_time),
      syncedAt: new Date().toISOString(),
    }));
};

const saveSocialPhotos = async (env, photos) => {
  for (let start = 0; start < photos.length; start += 20) {
    const chunk = photos.slice(start, start + 20);
    const statements = chunk.map((photo) =>
      env.DB.prepare(
        `INSERT INTO social_photos (id, platform, source_url, link, alt, posted_at, synced_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           source_url = excluded.source_url,
           link = excluded.link,
           alt = excluded.alt,
           posted_at = excluded.posted_at,
           synced_at = excluded.synced_at`
      ).bind(photo.id, photo.platform, photo.sourceUrl, photo.link, photo.alt, photo.postedAt, photo.syncedAt)
    );
    await env.DB.batch(statements);
  }
};

const pruneSocialPhotos = async (env, platform) => {
  await env.DB.prepare(
    `DELETE FROM social_photos
     WHERE platform = ? AND id NOT IN (
       SELECT id FROM social_photos WHERE platform = ? ORDER BY posted_at DESC, synced_at DESC LIMIT ?
     )`
  )
    .bind(platform, platform, SOCIAL_KEEP_PER_PLATFORM)
    .run();
};

const readSocialMeta = async (env) => {
  const row = await env.DB.prepare(`SELECT value FROM social_meta WHERE key = 'sync'`).first();
  if (!row || !row.value) return null;
  try {
    return JSON.parse(row.value);
  } catch (error) {
    return null;
  }
};

const writeSocialMeta = async (env, value) => {
  await env.DB.prepare(
    `INSERT INTO social_meta (key, value) VALUES ('sync', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  )
    .bind(JSON.stringify(value))
    .run();
};

// Checks the clinic pages for new photos. It runs at most once per 10 minutes
// unless an admin asks for a check now. It keeps old rows when a check fails.
const refreshSocial = async (env, force = false) => {
  if (!socialConfigured(env)) return { configured: false, refreshed: false, counts: {}, errors: [] };

  const meta = await readSocialMeta(env);
  const lastAt = meta && meta.at ? Date.parse(meta.at) : 0;
  if (!force && lastAt && Date.now() - lastAt < SOCIAL_CHECK_MS) {
    return { configured: true, refreshed: false, counts: {}, errors: [] };
  }

  const token = String(env.SOCIAL_TOKEN || "").trim();
  const jobs = [];
  if (String(env.IG_USER_ID || "").trim()) jobs.push({ platform: "ig", run: readInstagramPhotos });
  if (String(env.FB_PAGE_ID || "").trim()) jobs.push({ platform: "fb", run: readFacebookPhotos });

  const results = await Promise.allSettled(jobs.map((job) => job.run(env, token)));
  const counts = {};
  const errors = [];
  for (let index = 0; index < results.length; index += 1) {
    const platform = jobs[index].platform;
    const result = results[index];
    if (result.status !== "fulfilled") {
      counts[platform] = 0;
      errors.push(String((result.reason && result.reason.message) || "Social check failed.").slice(0, 200));
      continue;
    }
    try {
      await saveSocialPhotos(env, result.value);
      await pruneSocialPhotos(env, platform);
      counts[platform] = result.value.length;
    } catch (error) {
      counts[platform] = 0;
      errors.push("Could not save the newest photos.");
    }
  }

  try {
    await writeSocialMeta(env, { at: new Date().toISOString(), ok: errors.length === 0, errors });
  } catch (error) {
    /* the photos are saved; the next check may run a bit sooner */
  }
  return { configured: true, refreshed: true, counts, errors };
};

const socialPhotoUrl = (origin, id) => `${origin}/api/social/image?id=${encodeURIComponent(id)}`;

const newestFirst = (a, b) =>
  String(b.posted_at || "").localeCompare(String(a.posted_at || "")) ||
  String(b.synced_at || "").localeCompare(String(a.synced_at || ""));

// The picture part of a photo link, without the changing sign-in part, so the
// same picture link twice counts as one picture.
const socialSourceKey = (value) => {
  try {
    const url = new URL(value);
    return (url.hostname.toLowerCase() + url.pathname).replace(/\/+$/, "").toLowerCase();
  } catch (error) {
    return "";
  }
};

// Pick the photos for the social section: 12 in total, the newest from
// Instagram and the newest from Facebook, with 6 from each platform when both
// have photos. The rest of the 12 comes from the newest leftovers, so a page
// with fewer photos still gives 12 mixed photos. A photo never shows twice.
const pickSocialPhotos = (rows) => {
  const seenIds = new Set();
  const seenPictures = new Set();
  const fresh = [];
  for (const row of rows.slice().sort(newestFirst)) {
    if (!row || !row.id || seenIds.has(row.id)) continue;
    seenIds.add(row.id);
    const picture = socialSourceKey(row.source_url);
    if (picture) {
      if (seenPictures.has(picture)) continue;
      seenPictures.add(picture);
    }
    fresh.push(row);
  }

  const byPlatform = { ig: [], fb: [] };
  for (const row of fresh) {
    if (byPlatform[row.platform]) byPlatform[row.platform].push(row);
  }
  const chosen = [];
  const rest = [];
  for (const platform of ["ig", "fb"]) {
    chosen.push(...byPlatform[platform].slice(0, SOCIAL_SEND_PER_PLATFORM));
    rest.push(...byPlatform[platform].slice(SOCIAL_SEND_PER_PLATFORM));
  }
  rest.sort(newestFirst);
  for (const row of rest) {
    if (chosen.length >= SOCIAL_SEND_TOTAL) break;
    chosen.push(row);
  }
  return chosen.sort(newestFirst).slice(0, SOCIAL_SEND_TOTAL);
};

const listSocialPhotos = async (request, env, headers) => {
  try {
    await refreshSocial(env, false);
  } catch (error) {
    console.error("Social refresh failed:", error && error.message);
  }

  const rows = [];
  for (const platform of ["ig", "fb"]) {
    const result = await env.DB.prepare(
      `SELECT id, platform, source_url, link, alt, posted_at, synced_at FROM social_photos
       WHERE platform = ? ORDER BY posted_at DESC, synced_at DESC LIMIT ?`
    )
      .bind(platform, SOCIAL_KEEP_PER_PLATFORM)
      .all();
    rows.push(...(result.results || []));
  }
  const chosen = pickSocialPhotos(rows);

  const origin = new URL(request.url).origin;
  const photos = chosen.map((row) => ({
    src: socialPhotoUrl(origin, row.id),
    platform: row.platform,
    link: row.link || "",
    alt: row.alt || "",
    postedAt: row.posted_at || "",
  }));

  return json({ photos, configured: socialConfigured(env) }, 200, {
    ...headers,
    "cache-control": "public, max-age=60",
  });
};

const allowedImageUrl = (value) => {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (!SOCIAL_IMAGE_HOSTS.some((allowed) => host === allowed || host.endsWith("." + allowed))) return null;
    return url;
  } catch (error) {
    return null;
  }
};

// Serves a social photo through the site, so an expiring photo link from
// Instagram or Facebook never breaks the picture on the page.
const getSocialImage = async (request, env, headers, url) => {
  const id = clean(url.searchParams.get("id"), 120);
  if (!id) return json({ error: "Bad request" }, 400, headers);

  let row = await env.DB.prepare(`SELECT source_url FROM social_photos WHERE id = ?`).bind(id).first();
  if (!row) return json({ error: "Not found" }, 404, headers);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const source = allowedImageUrl(row.source_url);
    if (!source) break;
    try {
      const upstream = await fetch(source.toString(), {
        headers: { accept: "image/*", "user-agent": "LaPureSite/1.0" },
        cf: { cacheEverything: true, cacheTtl: 86400 },
      });
      const type = (upstream.headers.get("content-type") || "").toLowerCase();
      if (upstream.ok && type.startsWith("image/")) {
        return new Response(upstream.body, {
          status: 200,
          headers: {
            "content-type": type,
            "cache-control": "public, max-age=86400",
            "x-content-type-options": "nosniff",
          },
        });
      }
    } catch (error) {
      /* try a fresh photo link below */
    }
    if (attempt === 0) {
      try {
        await refreshSocial(env, true);
      } catch (error) {
        break;
      }
      row = await env.DB.prepare(`SELECT source_url FROM social_photos WHERE id = ?`).bind(id).first();
      if (!row) break;
    }
  }
  return json({ error: "Not found" }, 404, headers);
};

const refreshSocialAdmin = async (env, headers) => {
  if (!socialConfigured(env)) {
    return json(
      { error: "Social updates are not set up. Add the site secrets SOCIAL_TOKEN, FB_PAGE_ID and IG_USER_ID." },
      400,
      headers
    );
  }
  const result = await refreshSocial(env, true);
  return json({ ok: result.errors.length === 0, counts: result.counts, errors: result.errors }, 200, headers);
};

/* ---------- Live chat: visitors on the site and clinic staff in the admin panel ---------- */

// A visitor starts a chat with a random ID kept in their browser. Staff read and
// answer it in the admin panel with the admin key. The admin panel checks for new
// messages every few seconds.
const CHAT_LIMITS = { text: 1000, name: 80, perMinute: 20 };
const chatThreadIdOk = (value) => /^[A-Za-z0-9_-]{16,64}$/.test(value);

const cleanChatText = (value, max) =>
  typeof value === "string"
    ? value.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max)
    : "";

const chatMessageList = async (env, threadId) => {
  const result = await env.DB.prepare(
    `SELECT id, sender, text, created_at FROM (
       SELECT id, sender, text, created_at, rowid AS seq FROM chat_messages
       WHERE thread_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 200
     ) ORDER BY created_at ASC, seq ASC`
  )
    .bind(threadId)
    .all();
  return (result.results || []).map((row) => ({
    id: row.id,
    sender: row.sender === "clinic" ? "clinic" : "visitor",
    text: row.text,
    createdAt: row.created_at,
  }));
};

// Public: a visitor sends a message.
const chatSendVisitor = async (request, env, headers) => {
  const body = await readJson(request);
  if (!body || typeof body !== "object") return json({ error: "Bad request" }, 400, headers);
  const threadId = String(body.threadId || "").trim();
  if (!chatThreadIdOk(threadId)) return json({ error: "Bad request" }, 400, headers);
  const text = cleanChatText(body.text, CHAT_LIMITS.text);
  if (!text) return json({ error: "Write a message first." }, 400, headers);
  const name = clean(body.name, CHAT_LIMITS.name);
  const lang = body.lang === "ar" ? "ar" : "en";

  const now = new Date().toISOString();
  const minuteAgo = new Date(Date.now() - 60 * 1000).toISOString();
  const recent = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM chat_messages WHERE thread_id = ? AND sender = 'visitor' AND created_at > ?`
  )
    .bind(threadId, minuteAgo)
    .first();
  if (recent && Number(recent.n) >= CHAT_LIMITS.perMinute) {
    return json({ error: "Too many messages. Wait a minute and try again." }, 429, headers);
  }

  await env.DB.prepare(
    `INSERT INTO chat_threads (id, name, created_at, last_at, last_sender, admin_read_at, lang)
     VALUES (?, ?, ?, ?, 'visitor', NULL, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = CASE WHEN excluded.name <> '' THEN excluded.name ELSE chat_threads.name END,
       last_at = excluded.last_at,
       last_sender = 'visitor',
       lang = excluded.lang`
  )
    .bind(threadId, name, now, now, lang)
    .run();
  await env.DB.prepare(
    `INSERT INTO chat_messages (id, thread_id, sender, text, created_at) VALUES (?, ?, 'visitor', ?, ?)`
  )
    .bind(crypto.randomUUID(), threadId, text, now)
    .run();

  const autoReply = await chatAutoReply(env, threadId, lang, now);
  return json({ ok: true, messages: await chatMessageList(env, threadId), autoReply }, 200, headers);
};

// Outside clinic hours, the chat answers once with the clinic hours.
// It repeats only after 12 hours, so a visitor gets one clear answer.
const CHAT_AUTO_REPLY = {
  en: "Thank you for your message. The clinic is closed now. Working hours are Saturday to Thursday, 10:00 AM to 7:00 PM. We will reply when we open.",
  ar: "شكرًا لرسالتك. العيادة مغلقة الآن. ساعات العمل من السبت إلى الخميس، من 10:00 صباحًا حتى 7:00 مساءً. سنرد عليك عند فتح العيادة.",
};

const chatAutoReply = async (env, threadId, lang, now) => {
  if (clinicOpenNow()) return false;
  const row = await env.DB.prepare(`SELECT auto_reply_at FROM chat_threads WHERE id = ?`).bind(threadId).first();
  const last = row && row.auto_reply_at ? Date.parse(row.auto_reply_at) : 0;
  if (last && Date.now() - last < AUTO_REPLY_GAP_MS) return false;
  const at = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO chat_messages (id, thread_id, sender, text, created_at) VALUES (?, ?, 'clinic', ?, ?)`
  )
    .bind(crypto.randomUUID(), threadId, CHAT_AUTO_REPLY[lang === "ar" ? "ar" : "en"], at)
    .run();
  await env.DB.prepare(
    `UPDATE chat_threads SET last_at = ?, last_sender = 'clinic', auto_reply_at = ? WHERE id = ?`
  )
    .bind(at, at, threadId)
    .run();
  return true;
};

// Public: a visitor reads their own conversation. The random thread ID is the key.
const chatMessagesVisitor = async (env, headers, url) => {
  const threadId = String(url.searchParams.get("threadId") || "").trim();
  if (!chatThreadIdOk(threadId)) return json({ error: "Bad request" }, 400, headers);
  return json({ messages: await chatMessageList(env, threadId) }, 200, headers);
};

// The list of conversations, newest first, with unread counts.
const chatThreadsList = async (env) => {
  const result = await env.DB.prepare(
    `SELECT t.id, t.name, t.created_at, t.last_at, t.last_sender, t.admin_read_at,
       (SELECT text FROM chat_messages m WHERE m.thread_id = t.id ORDER BY m.created_at DESC, m.rowid DESC LIMIT 1) AS last_text,
       (SELECT COUNT(*) FROM chat_messages m WHERE m.thread_id = t.id AND m.sender = 'visitor'
          AND (t.admin_read_at IS NULL OR m.created_at > t.admin_read_at)) AS unread
     FROM chat_threads t ORDER BY t.last_at DESC LIMIT 100`
  ).all();
  return (result.results || []).map((row) => ({
    id: row.id,
    name: row.name || "",
    createdAt: row.created_at,
    lastAt: row.last_at,
    lastSender: row.last_sender === "clinic" ? "clinic" : "visitor",
    lastText: row.last_text || "",
    unread: Number(row.unread) || 0,
  }));
};

// Admin: the list of conversations, newest first, with unread counts.
const adminChatThreads = async (env, headers) => {
  return json({ threads: await chatThreadsList(env) }, 200, headers);
};

// Admin: one conversation with all its messages. Opens it and marks it as read.
const adminChatThread = async (env, headers, url) => {
  const threadId = String(url.searchParams.get("threadId") || "").trim();
  if (!chatThreadIdOk(threadId)) return json({ error: "Bad request" }, 400, headers);
  const row = await env.DB.prepare(`SELECT id, name, created_at, last_at FROM chat_threads WHERE id = ?`)
    .bind(threadId)
    .first();
  if (!row) return json({ error: "Conversation not found." }, 404, headers);
  await env.DB.prepare(`UPDATE chat_threads SET admin_read_at = ? WHERE id = ?`)
    .bind(new Date().toISOString(), threadId)
    .run();
  return json(
    {
      thread: { id: row.id, name: row.name || "", createdAt: row.created_at, lastAt: row.last_at },
      messages: await chatMessageList(env, threadId),
    },
    200,
    headers
  );
};

// Admin: staff answer a conversation.
const adminChatReply = async (request, env, headers) => {
  const body = await readJson(request);
  if (!body || typeof body !== "object") return json({ error: "Bad request" }, 400, headers);
  const threadId = String(body.threadId || "").trim();
  if (!chatThreadIdOk(threadId)) return json({ error: "Bad request" }, 400, headers);
  const text = cleanChatText(body.text, CHAT_LIMITS.text);
  if (!text) return json({ error: "Write a reply first." }, 400, headers);
  const row = await env.DB.prepare(`SELECT id FROM chat_threads WHERE id = ?`).bind(threadId).first();
  if (!row) return json({ error: "Conversation not found." }, 404, headers);
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO chat_messages (id, thread_id, sender, text, created_at) VALUES (?, ?, 'clinic', ?, ?)`
  )
    .bind(crypto.randomUUID(), threadId, text, now)
    .run();
  await env.DB.prepare(
    `UPDATE chat_threads SET last_at = ?, last_sender = 'clinic', admin_read_at = ? WHERE id = ?`
  )
    .bind(now, now, threadId)
    .run();
  return json({ ok: true, messages: await chatMessageList(env, threadId) }, 200, headers);
};

// Admin: delete a conversation and all its messages.
const adminChatDelete = async (request, env, headers) => {
  const body = await readJson(request);
  if (!body || typeof body !== "object") return json({ error: "Bad request" }, 400, headers);
  const threadId = String(body.threadId || "").trim();
  if (!chatThreadIdOk(threadId)) return json({ error: "Bad request" }, 400, headers);
  const row = await env.DB.prepare(`SELECT id FROM chat_threads WHERE id = ?`).bind(threadId).first();
  if (!row) return json({ error: "Conversation not found." }, 404, headers);
  await env.DB.prepare(`DELETE FROM chat_messages WHERE thread_id = ?`).bind(threadId).run();
  await env.DB.prepare(`DELETE FROM chat_threads WHERE id = ?`).bind(threadId).run();
  return json({ ok: true }, 200, headers);
};

// Admin: a live stream for the Chat panel. The panel keeps this open and gets a
// signal as soon as a visitor writes, so new messages show at once.
const CHAT_EVENT_MS = 400;
const CHAT_STREAM_MS = 60000;
const CHAT_BEAT_MS = 8000;

// The stream sends the whole conversation list, so the panel can show it at once.
const chatSignal = async (env) => JSON.stringify({ threads: await chatThreadsList(env) });

const adminChatEvents = async (request, env, headers) => {
  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch (error) {
          /* already closed */
        }
      };
      const send = (text) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(text));
        } catch (error) {
          closed = true;
        }
      };
      request.signal.addEventListener("abort", close);
      const endAt = Date.now() + CHAT_STREAM_MS;
      let last = "";
      let beatAt = Date.now();
      try {
        last = await chatSignal(env);
        send(`data: ${last}\n\n`);
        while (!closed && Date.now() < endAt) {
          await new Promise((resolve) => setTimeout(resolve, CHAT_EVENT_MS));
          if (closed) break;
          const next = await chatSignal(env);
          if (next !== last) {
            last = next;
            beatAt = Date.now();
            send(`data: ${next}\n\n`);
          } else if (Date.now() - beatAt > CHAT_BEAT_MS) {
            beatAt = Date.now();
            send(": keep-alive\n\n");
          }
        }
      } catch (error) {
        /* stream closed by the browser or a storage error */
      }
      close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store, no-transform",
      ...headers,
    },
  });
};

/* ---------- Simple visit stats for the admin dashboard ---------- */

// Counts for the last 8 weeks, oldest first. Weeks start on Monday.
// forms: appointment form requests sent; bookings: approved visits by
// appointment date; chats: conversations started.
const STATS_WEEKS = 8;
const DAY_MS = 24 * 60 * 60 * 1000;

const dayNumber = (dateStr) => {
  const [year, month, day] = dateStr.split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / DAY_MS);
};

const mondayOf = (dateStr) => {
  const number = dayNumber(dateStr);
  const weekday = new Date(number * DAY_MS).getUTCDay();
  return new Date((number - ((weekday + 6) % 7)) * DAY_MS).toISOString().slice(0, 10);
};

const adminStats = async (env, headers) => {
  const monday = mondayOf(jordanParts().date);
  const weeks = [];
  const byStart = new Map();
  for (let index = STATS_WEEKS - 1; index >= 0; index -= 1) {
    const start = new Date(dayNumber(monday) * DAY_MS - index * 7 * DAY_MS).toISOString().slice(0, 10);
    const row = { start, forms: 0, bookings: 0, chats: 0 };
    weeks.push(row);
    byStart.set(start, row);
  }
  const add = (dateStr, key) => {
    if (!dateStr) return;
    const row = byStart.get(mondayOf(dateStr));
    if (row) row[key] += 1;
  };

  const bookings = await env.DB.prepare(`SELECT created_at, status, appointment_date FROM bookings`).all();
  for (const row of bookings.results || []) {
    const created = Date.parse(row.created_at || "");
    if (Number.isFinite(created)) add(jordanParts(created).date, "forms");
    if (row.status === "approved" && row.appointment_date) add(row.appointment_date, "bookings");
  }
  const threads = await env.DB.prepare(`SELECT created_at FROM chat_threads`).all();
  for (const row of threads.results || []) {
    const created = Date.parse(row.created_at || "");
    if (Number.isFinite(created)) add(jordanParts(created).date, "chats");
  }

  const totals = weeks.reduce(
    (sum, row) => ({ forms: sum.forms + row.forms, bookings: sum.bookings + row.bookings, chats: sum.chats + row.chats }),
    { forms: 0, bookings: 0, chats: 0 }
  );
  return json({ weeks, totals }, 200, headers);
};

/* ---------- Content published from the admin panel ---------- */

// The admin panel can publish content.json to the site database. The site then
// serves that copy while it is newer than the content.json file in the deploy.
// A newer deploy file (newer updatedAt) wins, so a deploy can replace live edits.
const serveContent = async (request, env) => {
  const asset = await env.ASSETS.fetch(request);
  // Other hosted copies of the site (such as GitHub Pages) read this file from
  // another origin, so the response must allow cross-origin reads.
  const allowCors = (response) => {
    const headers = new Headers(response.headers);
    headers.set("access-control-allow-origin", "*");
    headers.set("cache-control", "no-store");
    headers.set("vary", "Origin");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  };
  try {
    await ensureSchema(env);
    const row = await env.DB.prepare(`SELECT json FROM site_content WHERE id = 'main'`).first();
    if (row && row.json) {
      let liveAt = 0;
      try {
        liveAt = Date.parse((JSON.parse(row.json) || {}).updatedAt || "") || 0;
      } catch (error) {
        liveAt = 0;
      }
      let fileAt = 0;
      try {
        const fileData = await asset.clone().json();
        fileAt = Date.parse((fileData && fileData.updatedAt) || "") || 0;
      } catch (error) {
        fileAt = 0;
      }
      if (liveAt > 0 && liveAt >= fileAt) {
        return new Response(row.json, {
          status: 200,
          headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "no-store",
            "access-control-allow-origin": "*",
            "vary": "Origin",
          },
        });
      }
    }
  } catch (error) {
    /* fall back to the content.json file */
  }
  return allowCors(asset);
};

// Small log of every save attempt, so a save that never shows on the site
// can be traced from the server side. Keeps the newest 100 rows only.
const logSaveAttempt = async (env, status, keyOk, note) => {
  try {
    const now = new Date().toISOString();
    await env.DB.prepare(`INSERT INTO save_log (at, status, key_ok, note) VALUES (?, ?, ?, ?)`)
      .bind(now, status, keyOk ? 1 : 0, String(note || "").slice(0, 300))
      .run();
    await env.DB.prepare(
      `DELETE FROM save_log WHERE id NOT IN (SELECT id FROM save_log ORDER BY id DESC LIMIT 100)`
    ).run();
  } catch (error) {
    /* logging must never stop a save */
  }
};

const listSaveLog = async (env, headers) => {
  try {
    const rows = await env.DB.prepare(`SELECT at, status, key_ok, note FROM save_log ORDER BY id DESC LIMIT 50`).all();
    return json({ entries: (rows && rows.results) || [] }, 200, headers);
  } catch (error) {
    return json({ error: "Could not read the save log." }, 500, headers);
  }
};

// Small report log from the page, so a phone that does not show the results
// can tell the server what failed. Keeps the newest 300 rows only.
const logDiag = async (request, env, headers) => {
  try {
    await ensureSchema(env);
    let note = "";
    try {
      note = await request.text();
    } catch (error) {
      note = "";
    }
    note = String(note || "").slice(0, 1500);
    const ua = String(request.headers.get("user-agent") || "").slice(0, 400);
    await env.DB.prepare(`INSERT INTO diag_log (at, ua, note) VALUES (?, ?, ?)`)
      .bind(new Date().toISOString(), ua, note)
      .run();
    await env.DB.prepare(
      `DELETE FROM diag_log WHERE id NOT IN (SELECT id FROM diag_log ORDER BY id DESC LIMIT 300)`
    ).run();
    return json({ ok: true }, 200, headers);
  } catch (error) {
    return json({ error: "Could not write the report." }, 500, headers);
  }
};

const listDiag = async (env, headers) => {
  try {
    await ensureSchema(env);
    const rows = await env.DB.prepare(`SELECT at, ua, note FROM diag_log ORDER BY id DESC LIMIT 60`).all();
    return json({ entries: (rows && rows.results) || [] }, 200, headers);
  } catch (error) {
    return json({ error: "Could not read the report log." }, 500, headers);
  }
};

const saveContent = async (request, env, headers) => {
  const finish = async (payload, status, note = "") => {
    await logSaveAttempt(env, status, true, note);
    return json(payload, status, headers);
  };
  let body = "";
  try {
    body = await request.text();
  } catch (error) {
    return finish({ error: "Bad request." }, 400, "body read failed");
  }
  if (body.length > 2000000) return finish({ error: "Content is too large." }, 413, "too large");
  let data;
  try {
    data = JSON.parse(body);
  } catch (error) {
    return finish({ error: "Content is not valid JSON." }, 400, "bad json");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return finish({ error: "Content is not valid." }, 400, "not an object");
  }
  // Copy every before/after picture that is a link from another site into the
  // site database before storing the content. If a picture cannot be copied,
  // do not store the content, so other visitors never get a broken picture.
  const failed = [];
  if (Array.isArray(data.results)) {
    for (let index = 0; index < data.results.length; index += 1) {
      const item = data.results[index];
      const src = item && typeof item.src === "string" ? item.src.trim() : "";
      if (!/^https?:\/\//i.test(src)) continue;
      const copied = await copyResultImage(env, src);
      if (copied.src) {
        item.src = copied.src;
      } else {
        failed.push({ index: index + 1, error: copied.error || "The picture could not be loaded." });
      }
    }
  }
  if (failed.length) {
    const note = failed.map((item) => `result ${item.index}: ${item.error || "copy failed"}`).join("; ");
    return finish({ error: "Some result pictures could not be copied.", failed }, 422, note);
  }
  const savedResults = Array.isArray(data.results) ? data.results.map((item) => (item && typeof item.src === "string" ? item.src : "")) : undefined;
  const now = new Date().toISOString();
  // Always use the server time for updatedAt, so the live copy is never older
  // than the deployed file because of a slow or wrong clock on the admin device.
  data.updatedAt = now;
  await env.DB.prepare(
    `INSERT INTO site_content (id, json, updated_at) VALUES ('main', ?, ?)
     ON CONFLICT(id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at`
  )
    .bind(JSON.stringify(data), now)
    .run();
  return finish({ ok: true, updatedAt: data.updatedAt, results: savedResults }, 200, `saved, ${Array.isArray(data.results) ? data.results.length : 0} results`);
};

const resetContent = async (env, headers) => {
  await env.DB.prepare(`DELETE FROM site_content WHERE id = 'main'`).run();
  return json({ ok: true }, 200, headers);
};

/* ---------- Pictures uploaded from the admin panel ---------- */

// Uploaded before/after pictures live in the site database, so the slideshow
// does not depend on another site or a social media link.
const RESULT_IMAGE_MAX_BYTES = 900 * 1024;

const resultImageType = (bytes) => {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return "";
};

// Use the file bytes to name the image type, because some sites send a wrong
// content-type (for example AVIF bytes named image/jpeg).
const imageSniffType = (bytes) => {
  if (!bytes || bytes.length < 12) return "";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "image/gif";
  const head = String.fromCharCode(...bytes.slice(0, 12));
  if (head.startsWith("RIFF") && head.slice(8, 12) === "WEBP") return "image/webp";
  if (head.slice(4, 8) === "ftyp" && /^avi[fs]$/.test(head.slice(8, 12))) return "image/avif";
  return "";
};

const resultImageBytes = (value) => {
  if (!value) return new Uint8Array(0);
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (Array.isArray(value)) return Uint8Array.from(value);
  return new Uint8Array(0);
};

const uploadResultImage = async (request, env, headers) => {
  const declared = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (declared !== "image/jpeg" && declared !== "image/png" && declared !== "image/webp") {
    return json({ error: "Upload a JPEG, PNG or WebP picture." }, 415, headers);
  }
  const length = Number(request.headers.get("content-length") || 0);
  if (length > RESULT_IMAGE_MAX_BYTES) {
    return json({ error: "The picture is too large. Use a picture under 900 KB." }, 413, headers);
  }
  let bytes;
  try {
    bytes = new Uint8Array(await request.arrayBuffer());
  } catch (error) {
    return json({ error: "Bad request." }, 400, headers);
  }
  if (!bytes.byteLength) return json({ error: "The file is empty." }, 400, headers);
  if (bytes.byteLength > RESULT_IMAGE_MAX_BYTES) {
    return json({ error: "The picture is too large. Use a picture under 900 KB." }, 413, headers);
  }
  const type = resultImageType(bytes);
  if (!type) return json({ error: "The file is not a JPEG, PNG or WebP picture." }, 415, headers);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO result_images (id, content_type, bytes, size, created_at) VALUES (?, ?, ?, ?, ?)`
  )
    .bind(id, type, bytes, bytes.byteLength, now)
    .run();
  return json({ ok: true, id, src: `/api/result-image/${id}` }, 200, headers);
};

// Fetch a picture link and store it in the site database.
// Returns { src, type } on success, or { error, status } on failure.
const copyResultImage = async (env, url) => {
  const target = imageTarget(url);
  if (!target) return { error: "Bad image link.", status: 400 };
  const image = await fetchImage(target, env);
  if (!image || !image.body || !image.body.byteLength) {
    return { error: "The picture could not be loaded.", status: 415 };
  }
  const bytes = resultImageBytes(image.body);
  if (bytes.byteLength > RESULT_IMAGE_MAX_BYTES) {
    return { error: "The picture is too large. Upload it from your computer instead.", status: 413 };
  }
  const type = imageSniffType(bytes) || image.type;
  if (type === "image/avif") {
    // Many phones cannot show AVIF pictures. Ask the clinic to upload the
    // picture from the admin panel, which stores it as JPEG.
    return { error: "The picture is in AVIF format, which some phones cannot show. Upload the picture from your computer instead.", status: 415 };
  }
  if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) {
    return { error: "The link is not a picture.", status: 415 };
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO result_images (id, content_type, bytes, size, created_at) VALUES (?, ?, ?, ?, ?)`
  )
    .bind(id, type, bytes, bytes.byteLength, now)
    .run();
  return { id, src: `/api/result-image/${id}`, type };
};

// Copy a picture from another site into the site database, so a result that
// was added as a link shows from every network and device.
const importResultImage = async (request, env, headers) => {
  let body = {};
  try {
    body = await request.json();
  } catch (error) {
    return json({ error: "Bad request." }, 400, headers);
  }
  const copied = await copyResultImage(env, body && body.url);
  if (!copied.src) {
    return json({ error: copied.error || "The picture could not be loaded." }, copied.status || 415, headers);
  }
  return json({ ok: true, id: copied.id, src: copied.src, type: copied.type }, 200, headers);
};

const getResultImage = async (env, headers, id) => {
  const cleanId = String(id || "").replace(/[^a-zA-Z0-9-]/g, "");
  if (!cleanId) return json({ error: "Not found." }, 404, headers);
  let row;
  try {
    row = await env.DB.prepare(`SELECT content_type, bytes FROM result_images WHERE id = ?`).bind(cleanId).first();
  } catch (error) {
    return json({ error: "Not found." }, 404, headers);
  }
  const bytes = resultImageBytes(row && row.bytes);
  if (!row || !bytes.byteLength) return json({ error: "Not found." }, 404, headers);
  const type = resultImageType(bytes) || row.content_type || "application/octet-stream";
  return new Response(bytes, {
    status: 200,
    headers: {
      "content-type": type,
      "content-length": String(bytes.byteLength),
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "access-control-allow-origin": "*",
    },
  });
};

/* ---------- Picture import from another site ---------- */

const IMAGE_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
// Facebook and Instagram show their pages to search crawlers without a login.
// The crawler address lets the image service read the main picture of a post.
const SOCIAL_IMAGE_UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const SOCIAL_MEDIA_HOST = /(^|\.)(facebook\.com|fb\.com|fb\.me|lookaside\.fbsbx\.com|fbcdn\.net|instagram\.com|instagr\.am|cdninstagram\.com)$/i;
const IMAGE_MAX_BYTES = 12 * 1024 * 1024;
const IMAGE_HTML_READ_BYTES = 400 * 1024;
const SOCIAL_HTML_READ_BYTES = 1024 * 1024;
const IMAGE_RATE_LIMIT = 60;
const IMAGE_RATE_WINDOW_MS = 60 * 1000;

// Read a response body and stop as soon as it passes the byte cap. The
// content-length header can be missing or wrong, so the stream is the check.
const readLimited = async (response, max) => {
  if (!response.body) return new Uint8Array(0);
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > max) {
        try {
          await reader.cancel();
        } catch (error) {
          /* the body is already closed */
        }
        return null;
      }
      chunks.push(value);
    }
  } catch (error) {
    return null;
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
};

// Read only the first part of a body (up to max bytes) and cancel the rest.
// Web pages use this: the main picture tag is near the top, and the rest of a
// big page is not needed.
const readPrefix = async (response, max) => {
  if (!response.body) return new Uint8Array(0);
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (total < max) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
  } catch (error) {
    if (!chunks.length) return null;
  }
  try {
    await reader.cancel();
  } catch (error) {
    /* the body is already closed */
  }
  const bytes = new Uint8Array(Math.min(total, max));
  let offset = 0;
  for (const chunk of chunks) {
    if (offset >= bytes.length) break;
    const room = bytes.length - offset;
    bytes.set(chunk.byteLength > room ? chunk.subarray(0, room) : chunk, offset);
    offset += Math.min(chunk.byteLength, room);
  }
  return bytes;
};

// Simple fixed-window limit for the public image route: one short count per
// visitor IP (hashed) per minute, kept in D1 so all edge copies share it.
const imageClientId = async (request) => {
  const ip = (request.headers.get("cf-connecting-ip") || "local").split(",")[0].trim();
  try {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
    return Array.from(new Uint8Array(digest))
      .slice(0, 8)
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  } catch (error) {
    return "anon";
  }
};

const imageAllowed = async (request, env) => {
  try {
    const minute = Math.floor(Date.now() / IMAGE_RATE_WINDOW_MS);
    const bucket = `${await imageClientId(request)}:${minute}`;
    await env.DB.prepare(`INSERT OR IGNORE INTO image_hits (bucket, at, hits) VALUES (?, ?, 0)`)
      .bind(bucket, minute)
      .run();
    await env.DB.prepare(`UPDATE image_hits SET hits = hits + 1 WHERE bucket = ?`).bind(bucket).run();
    const row = await env.DB.prepare(`SELECT hits FROM image_hits WHERE bucket = ?`).bind(bucket).first();
    if (Math.random() < 0.02) {
      await env.DB.prepare(`DELETE FROM image_hits WHERE at < ?`).bind(minute - 10).run();
    }
    return !row || Number(row.hits) <= IMAGE_RATE_LIMIT;
  } catch (error) {
    /* never break the image service because of the counter */
    return true;
  }
};

const imageHostBlocked = (hostname) => {
  const host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (host === "localhost" || host === "::1" || host === "0.0.0.0") return true;
  if (/^127\./.test(host) || /^10\./.test(host) || /^0\./.test(host)) return true;
  if (/^192\.168\./.test(host) || /^169\.254\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (/\.(local|localhost|internal)$/.test(host)) return true;
  return false;
};

const imageTarget = (value) => {
  try {
    const target = new URL(String(value || "").trim());
    if (target.protocol !== "http:" && target.protocol !== "https:") return null;
    if (imageHostBlocked(target.hostname)) return null;
    return target;
  } catch (error) {
    return null;
  }
};

// Fetch an image from any site. A page link (HTML) is accepted too: the
// preview picture of that page is found and fetched once.
const fetchOembedImage = async (target, env) => {
  try {
    const host = target.hostname.toLowerCase();
    let endpoint = "";
    if (/(^|\.)tiktok\.com$/.test(host)) {
      endpoint = `https://www.tiktok.com/oembed?url=${encodeURIComponent(target.toString())}`;
    }
    if (!endpoint) return null;
    const response = await fetch(endpoint, {
      headers: { accept: "application/json", "user-agent": IMAGE_UA },
      cf: { cacheEverything: true, cacheTtl: 3600 },
    });
    if (!response.ok) return null;
    const data = await response.json();
    const thumb = data && typeof data.thumbnail_url === "string" ? data.thumbnail_url : "";
    const nextTarget = imageTarget(thumb);
    if (!nextTarget) return null;
    return await fetchImage(nextTarget, env, 1);
  } catch (error) {
    return null;
  }
};

// Fetch an image from any site. A page link (HTML) is accepted too: the
// preview picture of that page is found and fetched once. Links from
// Facebook, Instagram and TikTok are handled without a login or a token.
const fetchImage = async (target, env, depth = 0) => {
  try {
    const host = target.hostname.toLowerCase();
    const isFacebook = /(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(host);
    const socialHost = SOCIAL_MEDIA_HOST.test(host);
    // Facebook photo page links do not expose their picture in the page HTML.
    // When a Page access token is set, resolve the photo to its CDN image.
    if (depth === 0 && isFacebook && target.searchParams.get("fbid")) {
      const token = String(env && env.SOCIAL_TOKEN ? env.SOCIAL_TOKEN : "").trim();
      const fbid = target.searchParams.get("fbid");
      if (token) {
        const metaResponse = await fetch(
          `https://graph.facebook.com/v18.0/${encodeURIComponent(fbid)}?fields=images&access_token=${encodeURIComponent(token)}`,
          { cf: { cacheEverything: true, cacheTtl: 3600 } }
        );
        if (metaResponse.ok) {
          const meta = await metaResponse.json();
          const images = Array.isArray(meta && meta.images) ? meta.images : [];
          images.sort((a, b) => ((b && b.width ? b.width : 0) * (b && b.height ? b.height : 0)) - ((a && a.width ? a.width : 0) * (a && a.height ? a.height : 0)));
          const source = images.length ? images[0].source : "";
          if (source) {
            const nextTarget = imageTarget(source);
            if (nextTarget) {
              const image = await fetchImage(nextTarget, env, depth + 1);
              if (image) return image;
            }
          }
        }
      }
      // No token: the public crawler picture of the photo has the photo ID.
      const crawler = imageTarget(`https://lookaside.fbsbx.com/lookaside/crawler/media/?media_id=${encodeURIComponent(fbid)}`);
      if (crawler) {
        const image = await fetchImage(crawler, env, depth + 1);
        if (image) return image;
      }
    }
    if (depth === 0) {
      const oembed = await fetchOembedImage(target, env);
      if (oembed) return oembed;
    }
    const upstream = await fetch(target.toString(), {
      redirect: "follow",
      headers: {
        accept: "image/jpeg,image/png,image/webp,image/*;q=0.8,*/*;q=0.5",
        "user-agent": socialHost ? SOCIAL_IMAGE_UA : IMAGE_UA,
        "accept-language": "en-US,en;q=0.9,ar;q=0.8",
      },
      cf: { cacheEverything: true, cacheTtl: 86400 },
    });
    if (!upstream.ok) return null;
    const type = (upstream.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const length = Number(upstream.headers.get("content-length") || 0);
    if (type.startsWith("image/")) {
      if (length && length > IMAGE_MAX_BYTES) return null;
      const bytes = await readLimited(upstream, IMAGE_MAX_BYTES);
      if (!bytes || !bytes.byteLength) return null;
      return { type, body: bytes };
    }
    if (depth > 0) return null;
    if (type !== "text/html" && type !== "application/xhtml+xml") return null;
    const pageBytes = await readPrefix(upstream, socialHost ? SOCIAL_HTML_READ_BYTES : IMAGE_HTML_READ_BYTES);
    if (!pageBytes || !pageBytes.byteLength) return null;
    const html = new TextDecoder().decode(pageBytes);
    let candidate = "";
    const meta = /<meta[^>]+(?:property|name)\s*=\s*["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["'][^>]*>/i.exec(html);
    if (meta) {
      const content = /content\s*=\s*["']([^"']+)["']/i.exec(meta[0]);
      if (content) candidate = content[1];
    }
    if (!candidate) {
      const link = /<link[^>]+rel\s*=\s*["']image_src["'][^>]*>/i.exec(html);
      if (link) {
        const href = /href\s*=\s*["']([^"']+)["']/i.exec(link[0]);
        if (href) candidate = href[1];
      }
    }
    // Facebook photo pages keep the picture link inside the page data, not in
    // a picture meta tag.
    if (!candidate && socialHost) {
      const plain = html.replace(/\\\//g, "/");
      const lookaside = /https:\/\/lookaside\.fbsbx\.com\/lookaside\/crawler\/media\/\?media_id=\d+/.exec(plain);
      if (lookaside) candidate = lookaside[0];
    }
    if (!candidate) return null;
    let next;
    try {
      next = new URL(candidate.replace(/&amp;/g, "&"), upstream.url || target.toString());
    } catch (error) {
      return null;
    }
    const nextTarget = imageTarget(next.toString());
    if (!nextTarget) return null;
    if (nextTarget.hostname === target.hostname && nextTarget.pathname === target.pathname) return null;
    return await fetchImage(nextTarget, env, depth + 1);
  } catch (error) {
    return null;
  }
};

const proxyImage = async (request, env, headers, url) => {
  if (!(await imageAllowed(request, env))) {
    return json({ error: "Too many picture requests. Try again in a minute." }, 429, {
      ...headers,
      "retry-after": "60",
    });
  }
  const target = imageTarget(url.searchParams.get("url"));
  if (!target) return json({ error: "Bad image link." }, 400, headers);
  const image = await fetchImage(target, env);
  if (!image) return json({ error: "The image could not be loaded." }, 415, headers);
  return new Response(image.body, {
    status: 200,
    headers: {
      "content-type": imageSniffType(image.body) || image.type,
      "cache-control": "public, max-age=86400",
      "x-content-type-options": "nosniff",
      "access-control-allow-origin": "*",
    },
  });
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/content.json" && request.method === "GET") {
      return serveContent(request, env);
    }
    if (!url.pathname.startsWith("/api/")) {
      const asset = await env.ASSETS.fetch(request);
      // Pages and files that change after a deploy must not stay cached on a
      // phone or in an old admin tab.
      if (/^\/(admin\.html|admin\.js|admin\.css|script\.js|styles\.css|content\.json)?$/.test(url.pathname)) {
        const fresh = new Headers(asset.headers);
        fresh.set("cache-control", "no-cache");
        return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers: fresh });
      }
      return asset;
    }

    const headers = corsHeaders(request);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });

    try {
      await ensureSchema(env);
    } catch (error) {
      return json({ error: "Storage is not ready." }, 503, headers);
    }

    // Send the reminder emails for visits that are tomorrow. This is throttled
    // and runs in the background, so it does not slow down the request.
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(runReminders(env));
    }

    const path = url.pathname;
    const admin = adminOk(request, env);

    if (path === "/api/bookings" && request.method === "POST") {
      return createBooking(request, env, headers);
    }

    if (path === "/api/social" && request.method === "GET") {
      return listSocialPhotos(request, env, headers);
    }

    if (path === "/api/social/image" && request.method === "GET") {
      return getSocialImage(request, env, headers, url);
    }

    if (path === "/api/diag" && request.method === "POST") {
      return logDiag(request, env, headers);
    }

    if (path === "/api/image" && request.method === "GET") {
      return proxyImage(request, env, headers, url);
    }

    if (path.startsWith("/api/result-image/") && request.method === "GET") {
      return getResultImage(env, headers, decodeURIComponent(path.slice("/api/result-image/".length)));
    }

    if (path === "/api/bookings/visit" && request.method === "GET") {
      return reminderAction(env, url);
    }

    if (path === "/api/chat/send" && request.method === "POST") {
      return chatSendVisitor(request, env, headers);
    }

    if (path === "/api/chat/messages" && request.method === "GET") {
      return chatMessagesVisitor(env, headers, url);
    }

    if (!admin) {
      if (path === "/api/content" && request.method === "POST") {
        await logSaveAttempt(env, 401, false, "wrong admin key");
      }
      return json({ error: "Wrong admin key." }, 401, headers);
    }

    if (path === "/api/save-log" && request.method === "GET") {
      return listSaveLog(env, headers);
    }

    if (path === "/api/diag-log" && request.method === "GET") {
      return listDiag(env, headers);
    }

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

    if (path === "/api/social/refresh" && request.method === "POST") {
      return refreshSocialAdmin(env, headers);
    }

    if (path === "/api/chat/threads" && request.method === "GET") {
      return adminChatThreads(env, headers);
    }

    if (path === "/api/chat/thread" && request.method === "GET") {
      return adminChatThread(env, headers, url);
    }

    if (path === "/api/chat/reply" && request.method === "POST") {
      return adminChatReply(request, env, headers);
    }

    if (path === "/api/chat/delete" && request.method === "POST") {
      return adminChatDelete(request, env, headers);
    }

    if (path === "/api/chat/events" && request.method === "GET") {
      return adminChatEvents(request, env, headers);
    }

    if (path === "/api/stats" && request.method === "GET") {
      return adminStats(env, headers);
    }

    if (path === "/api/result-image" && request.method === "POST") {
      return uploadResultImage(request, env, headers);
    }

    if (path === "/api/result-import" && request.method === "POST") {
      return importResultImage(request, env, headers);
    }

    if (path === "/api/content" && request.method === "POST") {
      return saveContent(request, env, headers);
    }

    if (path === "/api/content" && request.method === "DELETE") {
      return resetContent(env, headers);
    }

    return json({ error: "Not found" }, 404, headers);
  },
};
