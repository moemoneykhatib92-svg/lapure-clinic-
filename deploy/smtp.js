// LaPure — small SMTP client for the appointment approval email.
// It works over any socket with readable/writable streams,
// like the connect() function from cloudflare:sockets.

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export class SmtpError extends Error {
  constructor(message, stage, code = 0) {
    super(message);
    this.name = "SmtpError";
    this.stage = stage;
    this.code = code;
  }
}

const base64 = (text) => {
  const bytes = encoder.encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
};

const wrap76 = (value) => value.replace(/(.{76})/g, "$1\r\n");

const encodeHeader = (value) =>
  /^[\x20-\x7E]*$/.test(value) ? value : `=?UTF-8?B?${base64(value)}?=`;

const ADDRESS = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;

const withTimeout = (promise, ms, stage) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new SmtpError(`SMTP ${stage} timed out.`, stage)), ms);
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error instanceof SmtpError ? error : new SmtpError(String((error && error.message) || error), stage));
      }
    );
  });

const openSession = (socket) => {
  const reader = socket.readable.getReader();
  const writer = socket.writable.getWriter();
  let buffer = "";

  const readLine = async () => {
    for (;;) {
      const index = buffer.indexOf("\r\n");
      if (index !== -1) {
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        return line;
      }
      const { value, done } = await reader.read();
      if (done) throw new SmtpError("SMTP connection closed.", "read");
      buffer += decoder.decode(value, { stream: true });
    }
  };

  const readReply = async () => {
    const lines = [];
    for (;;) {
      const line = await readLine();
      lines.push(line);
      if (lines.length > 200) break;
      if (!/^\d{3}-/.test(line)) break;
    }
    const code = Number((lines[0] || "").slice(0, 3)) || 0;
    return { code, lines, text: lines.join(" ") };
  };

  const write = async (data) => {
    await writer.write(encoder.encode(data));
  };

  const command = async (line, timeoutMs, stage) => {
    await withTimeout(write(line + "\r\n"), timeoutMs, stage);
    return withTimeout(readReply(), timeoutMs, stage);
  };

  const sendData = async (content) => {
    const stuffed = content.replace(/(^|\r\n)\./g, "$1..");
    await write(stuffed + "\r\n.\r\n");
    return readReply();
  };

  const detach = () => {
    try {
      reader.releaseLock();
    } catch (error) {
      /* already released */
    }
    try {
      writer.releaseLock();
    } catch (error) {
      /* already released */
    }
  };

  return { readReply, command, sendData, detach };
};

export const buildMessage = ({ from, fromName, to, subject, text, html }) => {
  const domain = String(from).split("@")[1] || "gmail.com";
  const headers = [
    `From: "${fromName}" <${from}>`,
    `To: <${to}>`,
    `Reply-To: "${fromName}" <${from}>`,
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${domain}>`,
    `Organization: ${encodeHeader(fromName)}`,
    "MIME-Version: 1.0",
  ];
  if (html) {
    const boundary = `lapure-${crypto.randomUUID()}`;
    headers.push(
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      "",
      `--${boundary}`,
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      wrap76(base64(text)),
      `--${boundary}`,
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      wrap76(base64(html)),
      `--${boundary}--`
    );
    return headers.join("\r\n");
  }
  headers.push(
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(base64(text))
  );
  return headers.join("\r\n");
};

// Sends one plain text email.
// options: connect, host, port, secure ("on" | "starttls"), user, pass, from, fromName, to, subject, text, html, timeoutMs
export async function smtpSendMail(options) {
  const {
    connect,
    host,
    port,
    secure = "on",
    user,
    pass,
    from,
    fromName = "LaPure Medical Clinic",
    to,
    subject,
    text,
    html,
    timeoutMs = 20000,
  } = options || {};

  if (typeof connect !== "function") throw new SmtpError("No socket connector.", "connect");
  if (!ADDRESS.test(String(from || ""))) throw new SmtpError("Bad sender address.", "from");
  if (!ADDRESS.test(String(to || ""))) throw new SmtpError("Bad recipient address.", "rcpt");
  if (!user || !pass) throw new SmtpError("Missing SMTP login.", "auth");
  if (/[\r\n]/.test(subject)) throw new SmtpError("Bad subject.", "message");

  const fail = (reply, stage, label) => {
    throw new SmtpError(`${label} (${reply.text})`, stage, reply.code);
  };

  let socket;
  let session;
  try {
    socket = connect({ hostname: host, port }, { secureTransport: secure });
    if (socket && socket.opened) await withTimeout(socket.opened, timeoutMs, "connect");
    session = openSession(socket);

    const greeting = await withTimeout(session.readReply(), timeoutMs, "greeting");
    if (greeting.code !== 220) fail(greeting, "greeting", "Server refused the connection.");

    let ehlo = await session.command("EHLO lapure-clinic", timeoutMs, "ehlo");
    if (ehlo.code !== 250) fail(ehlo, "ehlo", "Server refused EHLO.");

    if (secure === "starttls") {
      if (!ehlo.lines.some((line) => line.toUpperCase().includes("STARTTLS"))) {
        throw new SmtpError("Server has no STARTTLS.", "starttls");
      }
      const ready = await session.command("STARTTLS", timeoutMs, "starttls");
      if (ready.code !== 220) fail(ready, "starttls", "Server refused STARTTLS.");
      session.detach();
      socket = socket.startTls();
      if (socket && socket.opened) await withTimeout(socket.opened, timeoutMs, "starttls");
      session = openSession(socket);
      ehlo = await session.command("EHLO lapure-clinic", timeoutMs, "starttls");
      if (ehlo.code !== 250) fail(ehlo, "starttls", "Server refused EHLO after STARTTLS.");
    }

    const auth = await session.command("AUTH LOGIN", timeoutMs, "auth");
    if (auth.code !== 334) fail(auth, "auth", "Server refused AUTH LOGIN.");
    const userReply = await session.command(base64(user), timeoutMs, "auth");
    if (userReply.code !== 334) fail(userReply, "auth", "Server refused the user name.");
    const passReply = await session.command(base64(pass), timeoutMs, "auth");
    if (passReply.code !== 235) fail(passReply, "auth", "Gmail refused the login.");

    const mailFrom = await session.command(`MAIL FROM:<${from}>`, timeoutMs, "from");
    if (mailFrom.code !== 250) fail(mailFrom, "from", "Server refused the sender.");

    const rcptTo = await session.command(`RCPT TO:<${to}>`, timeoutMs, "rcpt");
    if (rcptTo.code !== 250 && rcptTo.code !== 251) fail(rcptTo, "rcpt", "Server refused the recipient.");

    const data = await session.command("DATA", timeoutMs, "data");
    if (data.code !== 354) fail(data, "data", "Server refused DATA.");

    const message = buildMessage({ from, fromName, to, subject, text, html });
    const sent = await withTimeout(session.sendData(message), timeoutMs, "data");
    if (sent.code !== 250) fail(sent, "data", "Server refused the message.");

    try {
      await session.command("QUIT", 3000, "quit");
    } catch (error) {
      /* the message is already sent */
    }
    return { ok: true };
  } finally {
    if (session) session.detach();
    if (socket) {
      try {
        await socket.close();
      } catch (error) {
        /* already closed */
      }
    }
  }
}
