// LaPure — local server: static site + booking API with a local JSON file.
// Start: bun local-server.js   then open http://127.0.0.1:4181/
// The admin key comes from the ADMIN_KEY environment variable.
// If it is not set, the local-only key "local-admin" is used.

import fs from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import tls from "node:tls";
import { Readable, Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import { smtpSendMail } from "./deploy/smtp.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.LAPURE_PORT || 4181);
const DATA_FILE = path.join(ROOT, "deploy", "local-bookings.json");
const MAILS_FILE = path.join(ROOT, "deploy", "local-mails.json");
const CHAT_FILE = path.join(ROOT, "deploy", "local-chat.json");
const ADMIN_KEY = process.env.ADMIN_KEY || "local-admin";
const STATUSES = new Set(["pending", "approved", "declined"]);
const MAX = { name: 120, phone: 40, email: 160, interest: 80, message: 1000, note: 500 };
const MAIL_FROM = "moemoneykhatib92@gmail.com";
const MAIL_FROM_NAME = "LaPure Medical Clinic";
const SMTP_HOST = process.env.SMTP_HOST || "smtp.gmail.com";
const APPROVAL_SUBJECT = "Your appointment at LaPure Medical Clinic is approved";

// Gives the shared SMTP client a socket with readable/writable streams.
const wrapNodeSocket = (raw, hostname) => ({
  readable: Readable.toWeb(raw),
  writable: Writable.toWeb(raw),
  opened: new Promise((resolve, reject) => {
    raw.once("secureConnect", () => resolve({ remoteAddress: raw.remoteAddress }));
    raw.once("connect", () => resolve({ remoteAddress: raw.remoteAddress }));
    raw.once("error", reject);
  }),
  close: async () => {
    raw.destroy();
  },
  startTls: () => wrapNodeSocket(tls.connect({ socket: raw, servername: hostname }), hostname),
});

const nodeConnect = ({ hostname, port }, options = {}) => {
  const raw =
    options.secureTransport === "on"
      ? tls.connect({ host: hostname, port, servername: hostname })
      : net.connect({ host: hostname, port });
  raw.on("error", () => {});
  return wrapNodeSocket(raw, hostname);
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

const deliverApprovalEmail = async (to, text, html) => {
  const user = String(process.env.SMTP_USER || MAIL_FROM).trim();
  const pass = String(process.env.SMTP_PASS || "").replace(/\s+/g, "");
  const attempts = [
    { port: 465, secure: "on" },
    { port: 587, secure: "starttls" },
  ];
  let lastError = null;
  for (const attempt of attempts) {
    try {
      await smtpSendMail({
        connect: nodeConnect,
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

const CHAT_ID_RE = /^[A-Za-z0-9_-]{16,64}$/;
const cleanChatText = (value, max) =>
  typeof value === "string"
    ? value.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max)
    : "";

const readChat = async () => {
  try {
    const data = JSON.parse(await fs.readFile(CHAT_FILE, "utf8"));
    return {
      threads: Array.isArray(data.threads) ? data.threads : [],
      messages: Array.isArray(data.messages) ? data.messages : [],
    };
  } catch (error) {
    return { threads: [], messages: [] };
  }
};

const writeChat = async (chat) => {
  await fs.mkdir(path.dirname(CHAT_FILE), { recursive: true });
  await fs.writeFile(CHAT_FILE, JSON.stringify(chat, null, 2) + "\n");
};

const chatMessagesFor = (chat, threadId) =>
  chat.messages
    .filter((message) => message.threadId === threadId)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
    .slice(-200)
    .map((message) => ({ id: message.id, sender: message.sender, text: message.text, createdAt: message.createdAt }));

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
      emailedAt: "",
      appointmentDate: "",
      appointmentTime: "",
    };
    rows.unshift(record);
    await writeBookings(rows);
    return json({ ok: true, id: record.id }, 201);
  }

  if (pathname === "/api/chat/send" && request.method === "POST") {
    const body = await readBody(request);
    if (!body || typeof body !== "object") return json({ error: "Bad request" }, 400);
    const threadId = String(body.threadId || "").trim();
    if (!CHAT_ID_RE.test(threadId)) return json({ error: "Bad request" }, 400);
    const text = cleanChatText(body.text, 1000);
    if (!text) return json({ error: "Write a message first." }, 400);
    const name = clean(body.name, 80);
    const chat = await readChat();
    const now = new Date().toISOString();
    const minuteAgo = new Date(Date.now() - 60000).toISOString();
    const recent = chat.messages.filter(
      (message) => message.threadId === threadId && message.sender === "visitor" && message.createdAt > minuteAgo
    ).length;
    if (recent >= 20) return json({ error: "Too many messages. Wait a minute and try again." }, 429);
    let thread = chat.threads.find((item) => item.id === threadId);
    if (thread) {
      if (name) thread.name = name;
      thread.lastAt = now;
      thread.lastSender = "visitor";
    } else {
      thread = { id: threadId, name, createdAt: now, lastAt: now, lastSender: "visitor", adminReadAt: "" };
      chat.threads.push(thread);
    }
    chat.messages.push({ id: crypto.randomUUID(), threadId, sender: "visitor", text, createdAt: now });
    await writeChat(chat);
    return json({ ok: true, messages: chatMessagesFor(chat, threadId) }, 200);
  }

  if (pathname === "/api/chat/messages" && request.method === "GET") {
    const threadId = String(new URL(request.url).searchParams.get("threadId") || "").trim();
    if (!CHAT_ID_RE.test(threadId)) return json({ error: "Bad request" }, 400);
    const chat = await readChat();
    return json({ messages: chatMessagesFor(chat, threadId) }, 200);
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
    const picked = readAppointment(body);
    if (picked.error) return json({ error: picked.error }, 400);
    const rows = await readBookings();
    const row = rows.find((item) => item.id === id);
    if (!row) return json({ error: "Not found" }, 404);
    const appointmentDate = picked.date || row.appointmentDate || "";
    const appointmentTime = picked.time || row.appointmentTime || "";
    const appointment = { appointmentDate, appointmentTime };
    row.status = status;
    row.note = note;
    row.decidedAt = status === "pending" ? "" : new Date().toISOString();
    row.appointmentDate = appointmentDate;
    row.appointmentTime = appointmentTime;

    if (status !== "approved" || row.emailedAt) {
      await writeBookings(rows);
      return json({ ok: true, status, ...appointment }, 200);
    }
    if (!isEmail(row.email)) {
      await writeBookings(rows);
      return json({ ok: true, status, ...appointment, emailError: "This booking has no valid email address." }, 200);
    }
    if (!process.env.SMTP_PASS) {
      await writeBookings(rows);
      return json(
        { ok: true, status, ...appointment, emailError: "Mail is not set up yet. Add the Gmail app password as the site secret SMTP_PASS." },
        200
      );
    }
    try {
      await deliverApprovalEmail(row.email, approvalText(row), approvalHtml(row));
    } catch (error) {
      console.error("Approval email failed:", error && error.stage, error && error.code, error && error.message);
      const stage = error && error.stage;
      const code = error && error.code;
      let text = "The email could not be sent. Check the internet connection and the Gmail app password.";
      if (code === 535 || stage === "auth") {
        text = "Gmail refused the login. Check the app password in SMTP_PASS. Use a Gmail app password, not the normal account password.";
      } else if (stage === "connect") {
        text = "The site could not reach smtp.gmail.com. Try again in a minute.";
      }
      await writeBookings(rows);
      return json({ ok: true, status, ...appointment, emailError: text }, 200);
    }
    row.emailedAt = new Date().toISOString();
    await writeBookings(rows);
    return json({ ok: true, status, ...appointment, emailedAt: row.emailedAt }, 200);
  }

  if (pathname === "/api/bookings/approve-email" && request.method === "POST") {
    const body = await readBody(request);
    const id = clean(body && body.id, 80);
    if (!id) return json({ error: "Bad request" }, 400);
    const picked = readAppointment(body);
    if (picked.error) return json({ error: picked.error }, 400);
    const rows = await readBookings();
    const row = rows.find((item) => item.id === id);
    if (!row) return json({ error: "Booking not found." }, 404);
    if (row.status !== "approved") return json({ error: "Approve this booking before you send the email." }, 400);
    if (!isEmail(row.email)) return json({ error: "This booking has no valid email address." }, 400);
    if (picked.date) {
      row.appointmentDate = picked.date;
      row.appointmentTime = picked.time;
      await writeBookings(rows);
    }
    const appointment = { appointmentDate: row.appointmentDate || "", appointmentTime: row.appointmentTime || "" };
    if (!process.env.SMTP_PASS) {
      return json({ error: "Mail is not set up yet. Add the Gmail app password as the site secret SMTP_PASS." }, 503);
    }
    try {
      await deliverApprovalEmail(row.email, approvalText(row), approvalHtml(row));
    } catch (error) {
      console.error("Approval email failed:", error && error.stage, error && error.code, error && error.message);
      const stage = error && error.stage;
      const code = error && error.code;
      let text = "The email could not be sent. Check the internet connection and the Gmail app password.";
      if (code === 535 || stage === "auth") {
        text = "Gmail refused the login. Check the app password in SMTP_PASS. Use a Gmail app password, not the normal account password.";
      } else if (stage === "connect") {
        text = "The site could not reach smtp.gmail.com. Try again in a minute.";
      }
      return json({ error: text }, 502);
    }
    row.emailedAt = new Date().toISOString();
    await writeBookings(rows);
    return json({ ok: true, emailedAt: row.emailedAt, ...appointment }, 200);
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

  if (pathname === "/api/chat/threads" && request.method === "GET") {
    const chat = await readChat();
    const threads = chat.threads
      .map((thread) => {
        const messages = chat.messages
          .filter((message) => message.threadId === thread.id)
          .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
        const last = messages[messages.length - 1];
        const unread = messages.filter(
          (message) => message.sender === "visitor" && (!thread.adminReadAt || message.createdAt > thread.adminReadAt)
        ).length;
        return {
          id: thread.id,
          name: thread.name || "",
          createdAt: thread.createdAt,
          lastAt: thread.lastAt,
          lastSender: thread.lastSender === "clinic" ? "clinic" : "visitor",
          lastText: last ? last.text : "",
          unread,
        };
      })
      .sort((a, b) => String(b.lastAt).localeCompare(String(a.lastAt)))
      .slice(0, 100);
    return json({ threads }, 200);
  }

  if (pathname === "/api/chat/thread" && request.method === "GET") {
    const threadId = String(new URL(request.url).searchParams.get("threadId") || "").trim();
    if (!CHAT_ID_RE.test(threadId)) return json({ error: "Bad request" }, 400);
    const chat = await readChat();
    const thread = chat.threads.find((item) => item.id === threadId);
    if (!thread) return json({ error: "Conversation not found." }, 404);
    thread.adminReadAt = new Date().toISOString();
    await writeChat(chat);
    return json(
      {
        thread: { id: thread.id, name: thread.name || "", createdAt: thread.createdAt, lastAt: thread.lastAt },
        messages: chatMessagesFor(chat, threadId),
      },
      200
    );
  }

  if (pathname === "/api/chat/reply" && request.method === "POST") {
    const body = await readBody(request);
    if (!body || typeof body !== "object") return json({ error: "Bad request" }, 400);
    const threadId = String(body.threadId || "").trim();
    if (!CHAT_ID_RE.test(threadId)) return json({ error: "Bad request" }, 400);
    const text = cleanChatText(body.text, 1000);
    if (!text) return json({ error: "Write a reply first." }, 400);
    const chat = await readChat();
    const thread = chat.threads.find((item) => item.id === threadId);
    if (!thread) return json({ error: "Conversation not found." }, 404);
    const now = new Date().toISOString();
    chat.messages.push({ id: crypto.randomUUID(), threadId, sender: "clinic", text, createdAt: now });
    thread.lastAt = now;
    thread.lastSender = "clinic";
    thread.adminReadAt = now;
    await writeChat(chat);
    return json({ ok: true, messages: chatMessagesFor(chat, threadId) }, 200);
  }

  if (pathname === "/api/chat/delete" && request.method === "POST") {
    const body = await readBody(request);
    if (!body || typeof body !== "object") return json({ error: "Bad request" }, 400);
    const threadId = String(body.threadId || "").trim();
    if (!CHAT_ID_RE.test(threadId)) return json({ error: "Bad request" }, 400);
    const chat = await readChat();
    const exists = chat.threads.some((item) => item.id === threadId);
    if (!exists) return json({ error: "Conversation not found." }, 404);
    chat.threads = chat.threads.filter((item) => item.id !== threadId);
    chat.messages = chat.messages.filter((message) => message.threadId !== threadId);
    await writeChat(chat);
    return json({ ok: true }, 200);
  }

  if (pathname === "/api/chat/events" && request.method === "GET") {
    const encoder = new TextEncoder();
    const signalChat = async () => {
      const chat = await readChat();
      const threads = chat.threads
        .map((thread) => {
          const messages = chat.messages
            .filter((message) => message.threadId === thread.id)
            .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
          const last = messages[messages.length - 1];
          const unread = messages.filter(
            (message) => message.sender === "visitor" && (!thread.adminReadAt || message.createdAt > thread.adminReadAt)
          ).length;
          return {
            id: thread.id,
            name: thread.name || "",
            createdAt: thread.createdAt,
            lastAt: thread.lastAt,
            lastSender: thread.lastSender === "clinic" ? "clinic" : "visitor",
            lastText: last ? last.text : "",
            unread,
          };
        })
        .sort((a, b) => String(b.lastAt).localeCompare(String(a.lastAt)))
        .slice(0, 100);
      return JSON.stringify({ threads });
    };
    const stream = new ReadableStream({
      async start(controller) {
        let closed = false;
        let timer = null;
        const close = () => {
          if (closed) return;
          closed = true;
          if (timer) clearTimeout(timer);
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
        const endAt = Date.now() + 20000;
        let last = await signalChat();
        send(`data: ${last}\n\n`);
        const tick = async () => {
          if (closed) return;
          if (Date.now() > endAt) return close();
          try {
            const next = await signalChat();
            if (next !== last) {
              last = next;
              send(`data: ${next}\n\n`);
            }
          } catch (error) {
            /* file busy or missing; try again */
          }
          if (!closed) timer = setTimeout(tick, 900);
        };
        timer = setTimeout(tick, 900);
      },
    });
    return new Response(stream, {
      headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store, no-transform" },
    });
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
