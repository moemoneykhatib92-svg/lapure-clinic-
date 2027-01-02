// LaPure — admin panel for content.json
// The admin key is checked by the booking service. It is never stored in this file.

const SITE_URL = "https://lapure-clinic-31c711.freebuff.site";
// The panel talks to the site that serves it (preview or live), so bookings and
// chat match the page visitors use. Other hosts, such as GitHub Pages, use the live site.
const HOSTED_ON_FREEBUFF = /(^|\.)freebuff\.site$/i.test(location.hostname);
const DEFAULT_API_BASE = HOSTED_ON_FREEBUFF ? location.origin : SITE_URL;

const PANEL_TITLES = {
  dashboard: "Dashboard",
  bookings: "Bookings",
  chat: "Chat",
  mail: "Mail",
  text: "Text",
  faq: "FAQ",
  results: "Before and after",
  photos: "Social photos",
  images: "Page images",
  settings: "Settings",
};

const GROUP_LABELS = {
  topbar: "Top bar",
  brand: "Brand",
  nav: "Navigation",
  social: "Social band",
  hero: "Hero",
  values: "Why patients choose us",
  treat: "Treatments",
  results: "Before and after",
  bar: "Mobile bar",
  dev: "Devices",
  book: "Booking and hours",
  form: "Appointment form",
  approach: "Our approach",
  team: "Clinicians",
  reviews: "Google reviews",
  contact: "Contact",
  faq: "FAQ",
  footer: "Footer",
};

const TOKEN_LABELS = {
  title: "Title",
  text: "Text",
  meta: "Details",
  note: "Note",
  eyebrow: "Eyebrow",
  lede: "Intro",
  cta: "Button",
  name: "Name",
  sub: "Subtitle",
  role: "Role",
  by: "Attribution",
  count: "Count",
  write: "Write button",
  follow: "Follow line",
  wa: "WhatsApp",
  ig: "Instagram",
  fb: "Facebook",
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const isLocalAddress = (address) => /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(String(address || "").trim());

const API_STORAGE_KEY = "lapure-api-v2";
const cleanBase = (value) => String(value || "").trim().replace(/\/+$/, "");

// True when the address is another hosted copy of the site (preview or live).
const isOtherHostedCopy = (address) => {
  if (!HOSTED_ON_FREEBUFF || !/^https?:\/\//i.test(String(address || ""))) return false;
  try {
    const url = new URL(address);
    return /(^|\.)freebuff\.site$/i.test(url.hostname) && url.origin !== location.origin;
  } catch (error) {
    return false;
  }
};

let savedApiBase = "";
try {
  savedApiBase = cleanBase(localStorage.getItem(API_STORAGE_KEY) || "");
  localStorage.removeItem("lapure-api");
  if (isOtherHostedCopy(savedApiBase)) {
    savedApiBase = "";
    localStorage.removeItem(API_STORAGE_KEY);
  } else if (
    savedApiBase &&
    !isLocalAddress(savedApiBase) &&
    !/(^|\.)freebuff\.site$/i.test(savedApiBase)
  ) {
    // Only the live site, a preview or a local server can accept a save.
    savedApiBase = "";
    localStorage.removeItem(API_STORAGE_KEY);
  }
} catch (error) {
  savedApiBase = "";
}

const state = {
  data: null,
  original: null,
  dirty: false,
  pendingPublish: false,
  fileHandle: null,
  adminKey: "",
  // Bookings come from the live site by default, even when the panel is opened locally.
  apiBase: savedApiBase || DEFAULT_API_BASE,
  bookings: [],
  bookingsError: "",
  bookingStatus: "pending",
  mails: [],
  mailsError: "",
  mailSearch: "",
  mailNameTouched: false,
  chatThreads: [],
  chatThreadsError: "",
  chatActiveId: "",
  chatMessages: [],
  chatReplyBusy: false,
  visitStats: null,
  visitStatsError: "",
};
const statusEl = $("#status");

/* ---------- Helpers ---------- */

const clone = (value) => JSON.parse(JSON.stringify(value));

const setStatus = (text, tone) => {
  statusEl.textContent = text;
  statusEl.className = "status" + (tone ? " is-" + tone : "");
};

const markDirty = () => {
  if (state.dirty) return;
  state.dirty = true;
  setStatus("Unsaved changes", "dirty");
};

// Show a clear message on screen after Save, then hide it.
// The error message stays longer, because the user must read it and fix the problem.
let saveToastTimer = null;
const showSavedToast = (text, tone = "", wait = 4000) => {
  let toast = document.getElementById("saveToast");
  if (!toast) {
    toast = make("div", { id: "saveToast", class: "save-toast", role: "status", "aria-live": "polite" });
    document.body.append(toast);
  }
  toast.textContent = text;
  toast.classList.toggle("is-error", tone === "error");
  toast.classList.add("is-visible");
  clearTimeout(saveToastTimer);
  saveToastTimer = setTimeout(() => toast.classList.remove("is-visible"), wait);
};

const prettify = (token) => {
  if (TOKEN_LABELS[token]) return TOKEN_LABELS[token];
  const match = token.match(/^([a-z]+)(\d+)$/);
  if (match) {
    const word = match[1];
    const names = { c: "Card", l: "Extra", s: "Step", q: "Review", opt: "Option", p: "Person", stat: "Stat", value: "Value" };
    return (names[word] || word.charAt(0).toUpperCase() + word.slice(1)) + " " + match[2];
  }
  return token.charAt(0).toUpperCase() + token.slice(1);
};

const fieldLabel = (key) => {
  const parts = key.split(".").slice(1);
  return parts.length ? parts.map(prettify).join(" · ") : prettify(key);
};

const make = (tag, props = {}, children = []) => {
  const el = document.createElement(tag);
  Object.entries(props).forEach(([name, value]) => {
    if (name === "class") el.className = value;
    else if (name === "text") el.textContent = value;
    else if (name.startsWith("on")) el.addEventListener(name.slice(2), value);
    else if (value !== undefined && value !== null) el.setAttribute(name, value);
  });
  children.forEach((child) => el.append(child));
  return el;
};

const rowsForText = (value) => Math.min(6, Math.max(1, Math.ceil(value.length / 46)));

/* ---------- Render ---------- */

const renderStats = () => {
  const { data } = state;
  $("#statText").textContent = Object.keys(data.texts).length;
  $("#statPhotos").textContent = data.photos.length;
  $("#statSlideshow").textContent = data.settings.slideshow === false ? "Off" : "On";
  $("#statInterval").textContent = `Changes every ${(data.settings.intervalMs / 1000).toFixed(1)} s`;
  $("#statUpdated").textContent = data.updatedAt ? new Date(data.updatedAt).toLocaleString() : "Not saved yet";
};

const renderText = () => {
  const host = $("#textGroups");
  host.textContent = "";
  const groups = new Map();

  Object.entries(state.data.texts).forEach(([key, value]) => {
    const group = key.split(".")[0];
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push([key, value]);
  });

  let total = 0;
  groups.forEach((entries, group) => {
    const body = make("div", { class: "group-body" });

    entries.forEach(([key, value]) => {
      total += 1;
      const en = make("textarea", { rows: rowsForText(value.en), "data-key": key, "data-lang": "en" });
      en.value = value.en;
      const ar = make("textarea", { rows: rowsForText(value.ar || ""), "data-key": key, "data-lang": "ar", dir: "rtl" });
      ar.value = value.ar || "";

      body.append(
        make("div", { class: "field-pair", "data-key": key }, [
          make("div", { class: "field-pair-head" }, [
            make("span", { class: "field-label", text: fieldLabel(key) }),
            make("span", { class: "field-key", text: key }),
          ]),
          make("label", {}, [document.createTextNode("English"), en]),
          make("label", { dir: "rtl" }, [document.createTextNode("العربية"), ar]),
        ])
      );
    });

    const details = make("details", { class: "group" }, [
      make("summary", {}, [
        document.createTextNode(GROUP_LABELS[group] || prettify(group)),
        make("span", { class: "group-count", text: String(entries.length) }),
      ]),
      body,
    ]);
    host.append(details);
  });

  $("#textCount").textContent = `${total} text blocks · ${total * 2} fields`;
};

const renderPhotos = () => {
  const grid = $("#photoGrid");
  grid.textContent = "";

  state.data.photos.forEach((photo, index) => {
    const img = make("img", { src: photo.src, alt: "" });
    const srcInput = make("input", { type: "text", "data-index": index, "data-field": "src" });
    srcInput.value = photo.src;
    const altInput = make("input", { type: "text", "data-index": index, "data-field": "alt" });
    altInput.value = photo.alt || "";
    const posInput = make("input", { type: "text", "data-index": index, "data-field": "pos" });
    posInput.value = photo.pos || "50% 50%";

    const actions = make("div", { class: "photo-actions" }, [
      make("button", { type: "button", "data-act": "up", "data-index": index, text: "Up" }),
      make("button", { type: "button", "data-act": "down", "data-index": index, text: "Down" }),
      make("button", { type: "button", "data-act": "remove", "data-index": index, text: "Remove" }),
    ]);

    grid.append(
      make("article", { class: "photo" }, [
        make("div", { class: "photo-img" }, [img]),
        make("div", { class: "photo-body" }, [
          make("label", {}, [document.createTextNode("File"), srcInput]),
          make("label", {}, [document.createTextNode("Alt text"), altInput]),
          make("label", {}, [document.createTextNode("Crop focus"), posInput]),
          actions,
        ]),
      ])
    );
  });
};

const renderImages = () => {
  const grid = $("#imageGrid");
  grid.textContent = "";

  Object.entries(state.data.images).forEach(([slot, src]) => {
    const preview = make("img", { src, alt: "" });
    const input = make("input", { type: "text", "data-slot": slot });
    input.value = src;
    grid.append(
      make("div", { class: "image-slot" }, [
        preview,
        make("label", {}, [document.createTextNode(slot), input]),
      ])
    );
  });
};

const renderSettings = () => {
  $("#slideshowOn").checked = state.data.settings.slideshow !== false;
  $("#intervalInput").value = (state.data.settings.intervalMs / 1000).toFixed(1);
};

// FAQ editor: each question has a question and an answer in English and Arabic.
const renderFaqAdmin = () => {
  const host = $("#faqAdmin");
  if (!host) return;
  host.textContent = "";
  (state.data.faq || []).forEach((item, index) => {
    const qEn = make("input", { type: "text", "data-faq": index, "data-part": "q", "data-lang": "en", placeholder: "Question in English" });
    qEn.value = item.q.en;
    const qAr = make("input", { type: "text", "data-faq": index, "data-part": "q", "data-lang": "ar", dir: "rtl", placeholder: "السؤال بالعربية" });
    qAr.value = item.q.ar;
    const aEn = make("textarea", { rows: 3, "data-faq": index, "data-part": "a", "data-lang": "en", placeholder: "Answer in English" });
    aEn.value = item.a.en;
    const aAr = make("textarea", { rows: 3, "data-faq": index, "data-part": "a", "data-lang": "ar", dir: "rtl", placeholder: "الجواب بالعربية" });
    aAr.value = item.a.ar;

    host.append(
      make("article", { class: "faq-admin-row" }, [
        make("div", { class: "faq-admin-head" }, [
          make("span", { class: "faq-admin-num", text: `Question ${index + 1}` }),
          make("button", { type: "button", class: "btn btn-quiet", "data-faq": index, "data-faq-act": "up", text: "Up" }),
          make("button", { type: "button", class: "btn btn-quiet", "data-faq": index, "data-faq-act": "down", text: "Down" }),
          make("button", { type: "button", class: "btn btn-quiet", "data-faq": index, "data-faq-act": "remove", text: "Remove" }),
        ]),
        make("div", { class: "faq-admin-fields" }, [
          make("label", {}, [document.createTextNode("Question · English"), qEn]),
          make("label", { dir: "rtl" }, [document.createTextNode("السؤال · العربية"), qAr]),
          make("label", {}, [document.createTextNode("Answer · English"), aEn]),
          make("label", { dir: "rtl" }, [document.createTextNode("الجواب · العربية"), aAr]),
        ]),
      ])
    );
  });

  if (!(state.data.faq || []).length) {
    host.append(
      make("div", { class: "empty" }, [
        make("p", { class: "empty-title", text: "No FAQ questions yet." }),
        make("p", { class: "empty-note", text: "Press Add question to write the first one." }),
      ])
    );
  }
};

const onFaqInput = (event) => {
  const field = event.target;
  const index = Number(field.getAttribute("data-faq"));
  const part = field.getAttribute("data-part");
  const lang = field.getAttribute("data-lang");
  if (!part || !lang || Number.isNaN(index) || !state.data || !state.data.faq[index]) return;
  if (!state.data.faq[index][part]) state.data.faq[index][part] = { en: "", ar: "" };
  state.data.faq[index][part][lang] = field.value;
  markDirty();
};

const onFaqAction = (event) => {
  const button = event.target.closest("button[data-faq-act]");
  if (!button || !state.data || !Array.isArray(state.data.faq)) return;
  const index = Number(button.getAttribute("data-faq"));
  const act = button.getAttribute("data-faq-act");
  if (Number.isNaN(index)) return;
  const list = state.data.faq;
  if (act === "remove") list.splice(index, 1);
  if (act === "up" && index > 0) {
    const swap = list[index - 1];
    list[index - 1] = list[index];
    list[index] = swap;
  }
  if (act === "down" && index < list.length - 1) {
    const swap = list[index + 1];
    list[index + 1] = list[index];
    list[index] = swap;
  }
  markDirty();
  renderFaqAdmin();
};

const onAddFaq = () => {
  if (!state.data) return;
  if (!Array.isArray(state.data.faq)) state.data.faq = [];
  state.data.faq.push({ q: { en: "", ar: "" }, a: { en: "", ar: "" } });
  markDirty();
  renderFaqAdmin();
  const rows = $$("#faqAdmin .faq-admin-row");
  const last = rows[rows.length - 1];
  const first = last && last.querySelector("input");
  if (first) first.focus();
};

// Before/after editor: each result has an image path or URL and a caption and
// alt text in English and Arabic.
const resultImageSrc = (value) => {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return "";
  if (/^\/\//.test(raw)) return "https:" + raw;
  if (/^www\./i.test(raw)) return "https://" + raw;
  return raw;
};

// A picture from another site loads through the site image service first
// (it handles hotlink blocks, plain http links and page links), then direct.
const resultPreviewSources = (srcValue) => {
  if (/^\/api\//.test(srcValue)) {
    const full = apiUrl(srcValue);
    return full === srcValue ? [srcValue] : [full];
  }
  if (!/^https?:\/\//i.test(srcValue)) return [srcValue];
  const proxied = apiUrl("/api/image?url=" + encodeURIComponent(srcValue));
  return proxied === srcValue ? [srcValue] : [proxied, srcValue];
};

const showResultPreview = (preview, note, value) => {
  const srcValue = resultImageSrc(value);
  preview.hidden = !srcValue;
  if (note) note.hidden = true;
  if (!srcValue) {
    preview.removeAttribute("src");
    return;
  }
  const sources = resultPreviewSources(srcValue);
  let attempt = 0;
  preview.onload = () => { if (note) note.hidden = true; };
  preview.onerror = () => {
    attempt += 1;
    if (attempt < sources.length) {
      preview.src = sources[attempt];
      return;
    }
    preview.hidden = true;
    if (note) {
      note.textContent = "";
      note.hidden = true;
    }
  };
  preview.src = sources[0];
};

const renderResultsAdmin = () => {
  const host = $("#resultsAdmin");
  if (!host) return;
  host.textContent = "";
  (state.data.results || []).forEach((item, index) => {
    const preview = make("img", { class: "result-admin-preview", alt: "" });
    preview.referrerPolicy = "no-referrer";
    const note = make("p", { class: "result-admin-note", role: "status" });
    note.hidden = true;
    showResultPreview(preview, note, item.src);
    const src = make("input", { type: "text", "data-result": index, "data-part": "src", list: "photoFiles", placeholder: "images/social/fb-6.jpg or https://…" });
    src.value = item.src;
    const capEn = make("input", { type: "text", "data-result": index, "data-part": "caption", "data-lang": "en", placeholder: "Caption in English" });
    capEn.value = item.caption.en;
    const capAr = make("input", { type: "text", "data-result": index, "data-part": "caption", "data-lang": "ar", dir: "rtl", placeholder: "العنوان بالعربية" });
    capAr.value = item.caption.ar;
    const altEn = make("input", { type: "text", "data-result": index, "data-part": "alt", "data-lang": "en", placeholder: "Alt text in English" });
    altEn.value = item.alt.en;
    const altAr = make("input", { type: "text", "data-result": index, "data-part": "alt", "data-lang": "ar", dir: "rtl", placeholder: "النص البديل بالعربية" });
    altAr.value = item.alt.ar;

    host.append(
      make("article", { class: "faq-admin-row" }, [
        make("div", { class: "faq-admin-head" }, [
          make("span", { class: "faq-admin-num", text: `Result ${index + 1}` }),
          make("button", { type: "button", class: "btn btn-quiet", "data-result": index, "data-result-act": "up", text: "Up" }),
          make("button", { type: "button", class: "btn btn-quiet", "data-result": index, "data-result-act": "down", text: "Down" }),
          make("button", { type: "button", class: "btn btn-quiet", "data-result": index, "data-result-act": "remove", text: "Remove" }),
        ]),
        make("div", { class: "result-admin-top" }, [
          preview,
          make("label", {}, [document.createTextNode("Image path, image URL or social link"), src]),
        ]),
        make("label", { class: "result-admin-upload" }, [
          document.createTextNode("Upload a picture from your computer (JPEG, PNG or WebP)"),
          make("input", { type: "file", accept: "image/jpeg,image/png,image/webp", "data-result": index, "data-result-upload": "" }),
        ]),
        note,
        make("div", { class: "faq-admin-fields" }, [
          make("label", {}, [document.createTextNode("Caption · English"), capEn]),
          make("label", { dir: "rtl" }, [document.createTextNode("العنوان · العربية"), capAr]),
          make("label", {}, [document.createTextNode("Alt text · English"), altEn]),
          make("label", { dir: "rtl" }, [document.createTextNode("النص البديل · العربية"), altAr]),
        ]),
      ])
    );
  });

  if (!(state.data.results || []).length) {
    host.append(
      make("div", { class: "empty" }, [
        make("p", { class: "empty-title", text: "No before and after results yet." }),
        make("p", { class: "empty-note", text: "Press Add result to add the first one." }),
      ])
    );
  }
};

const onResultsInput = (event) => {
  const field = event.target;
  const index = Number(field.getAttribute("data-result"));
  const part = field.getAttribute("data-part");
  const lang = field.getAttribute("data-lang");
  if (!part || Number.isNaN(index) || !state.data || !state.data.results[index]) return;
  if (part === "src") {
    state.data.results[index].src = field.value.trim();
    const row = field.closest(".faq-admin-row");
    if (row) {
      clearTimeout(row._previewTimer);
      row._previewTimer = setTimeout(() => {
        const preview = row.querySelector(".result-admin-preview");
        const note = row.querySelector(".result-admin-note");
        if (preview) showResultPreview(preview, note, field.value);
      }, 500);
    }
  } else {
    if (!lang) return;
    if (!state.data.results[index][part]) state.data.results[index][part] = { en: "", ar: "" };
    state.data.results[index][part][lang] = field.value;
  }
  markDirty();
};

// Shrink the chosen picture in the browser, then upload it to the live site.
// The site keeps the file in its database and returns a link for the result.
const resultImageBlob = async (file) => {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("The picture could not be read."));
      image.src = url;
    });
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) throw new Error("The picture has no size.");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    const maxSide = 1600;
    const settings = [
      { side: maxSide, quality: 0.85 },
      { side: maxSide, quality: 0.72 },
      { side: maxSide, quality: 0.6 },
      { side: 1280, quality: 0.7 },
      { side: 1024, quality: 0.65 },
    ];
    for (const setting of settings) {
      const scale = Math.min(1, setting.side / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", setting.quality));
      if (blob && blob.size <= 850 * 1024) return blob;
    }
    throw new Error("The picture is too large. Choose a smaller picture.");
  } finally {
    URL.revokeObjectURL(url);
  }
};

const onResultsUpload = async (event) => {
  const input = event.target.closest("input[data-result-upload]");
  if (!input) return;
  const file = input.files && input.files[0];
  if (!file) return;
  const index = Number(input.getAttribute("data-result"));
  const row = input.closest(".faq-admin-row");
  const note = row && row.querySelector(".result-admin-note");
  const showNote = (text) => {
    if (!note) return;
    note.textContent = text;
    note.hidden = !text;
  };
  const done = () => {
    input.value = "";
  };
  if (!state.data || Number.isNaN(index) || !state.data.results[index]) {
    done();
    return;
  }
  if (!state.adminKey) {
    showNote("Enter the admin key first, then upload the picture.");
    done();
    return;
  }
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
    showNote("Choose a JPEG, PNG or WebP picture.");
    done();
    return;
  }
  showNote("");
  setStatus("Uploading picture…");
  try {
    const blob = await resultImageBlob(file);
    const response = await fetch(apiUrl("/api/result-image"), {
      method: "POST",
      headers: { "content-type": "image/jpeg", "x-admin-key": state.adminKey },
      body: blob,
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.src) throw new Error(result.error || `Upload failed (${response.status}).`);
    state.data.results[index].src = result.src;
    const srcInput = row && row.querySelector('input[data-part="src"]');
    if (srcInput) srcInput.value = result.src;
    const preview = row && row.querySelector(".result-admin-preview");
    if (preview) showResultPreview(preview, note, result.src);
    markDirty();
    setStatus("Picture uploaded. Press Save to publish the result.", "good");
  } catch (error) {
    const message = error && error.message ? error.message : "Try again.";
    showNote(`Could not upload the picture. ${message}`);
    setStatus("Upload failed", "bad");
  }
  done();
};

const onResultsAction = (event) => {
  const button = event.target.closest("button[data-result-act]");
  if (!button || !state.data || !Array.isArray(state.data.results)) return;
  const index = Number(button.getAttribute("data-result"));
  const act = button.getAttribute("data-result-act");
  if (Number.isNaN(index)) return;
  const list = state.data.results;
  if (act === "remove") list.splice(index, 1);
  if (act === "up" && index > 0) {
    const swap = list[index - 1];
    list[index - 1] = list[index];
    list[index] = swap;
  }
  if (act === "down" && index < list.length - 1) {
    const swap = list[index + 1];
    list[index + 1] = list[index];
    list[index] = swap;
  }
  markDirty();
  renderResultsAdmin();
};

const onAddResult = () => {
  if (!state.data) return;
  if (!Array.isArray(state.data.results)) state.data.results = [];
  state.data.results.push({ src: "", alt: { en: "", ar: "" }, caption: { en: "", ar: "" } });
  markDirty();
  renderResultsAdmin();
  const rows = $$("#resultsAdmin .faq-admin-row");
  const last = rows[rows.length - 1];
  const first = last && last.querySelector("input");
  if (first) first.focus();
};

const renderAll = () => {
  renderStats();
  renderText();
  renderFaqAdmin();
  renderResultsAdmin();
  renderPhotos();
  renderImages();
  renderSettings();
};
/* ---------- Loading ---------- */

const normalise = (raw) => {
  const data = raw && typeof raw === "object" ? clone(raw) : {};
  data.texts = data.texts && typeof data.texts === "object" ? data.texts : {};
  data.photos = Array.isArray(data.photos) ? data.photos : [];
  const seenPhotos = new Set();
  data.photos = data.photos.filter((photo) => {
    const key = photoKey(photo && photo.src);
    if (!key || seenPhotos.has(key)) return false;
    seenPhotos.add(key);
    return true;
  });
  const textOr = (value) => (typeof value === "string" ? value : "");
  data.faq = (Array.isArray(data.faq) ? data.faq : []).map((item) => {
    const entry = item && typeof item === "object" ? item : {};
    const q = entry.q && typeof entry.q === "object" ? entry.q : {};
    const a = entry.a && typeof entry.a === "object" ? entry.a : {};
    return {
      q: { en: textOr(q.en), ar: textOr(q.ar) },
      a: { en: textOr(a.en), ar: textOr(a.ar) },
    };
  });
  data.results = (Array.isArray(data.results) ? data.results : []).map((item) => {
    const entry = item && typeof item === "object" ? item : {};
    const alt = entry.alt && typeof entry.alt === "object" ? entry.alt : {};
    const caption = entry.caption && typeof entry.caption === "object" ? entry.caption : {};
    return {
      src: textOr(entry.src).trim(),
      alt: { en: textOr(alt.en), ar: textOr(alt.ar) },
      caption: { en: textOr(caption.en), ar: textOr(caption.ar) },
    };
  });
  data.images = data.images && typeof data.images === "object" ? data.images : {};
  data.settings = data.settings || {};
  if (data.settings.slideshow === undefined) data.settings.slideshow = true;
  const ms = Number(data.settings.intervalMs);
  data.settings.intervalMs = Number.isFinite(ms) && ms >= 1500 ? ms : 3600;
  data.version = data.version || 1;
  return data;
};

// Read the newest content: the live site copy or the local content.json file,
// whichever was saved last. So an old panel tab cannot replace newer edits.
const load = async () => {
  setStatus("Loading content.json…");
  const read = async (address) => {
    const response = await fetch(address, { cache: "no-store" });
    if (!response.ok) throw new Error(`content.json returned ${response.status}`);
    return response.json();
  };
  try {
    let best = null;
    try {
      best = await read("content.json");
    } catch (error) {
      /* this copy may not have the file — try the live site below */
    }
    try {
      const live = await read(apiUrl("/content.json"));
      const liveAt = Date.parse((live && live.updatedAt) || "") || 0;
      const fileAt = Date.parse((best && best.updatedAt) || "") || 0;
      if (live && (!best || liveAt >= fileAt)) best = live;
    } catch (error) {
      /* the live site copy may not be reachable — use the local file */
    }
    if (!best) throw new Error("content.json not found");
    state.data = normalise(best);
    // Recover results that were saved in this browser but never reached the
    // site (for example a save made before the panel could publish).
    let recovered = 0;
    try {
      const local = JSON.parse(localStorage.getItem("lapure-content") || "null");
      if (local && Array.isArray(local.results)) {
        const keyOf = (item) =>
          JSON.stringify([
            String((item && item.src) || ""),
            String((item && item.caption && item.caption.en) || ""),
            String((item && item.caption && item.caption.ar) || ""),
          ]);
        const have = new Set(state.data.results.map(keyOf));
        normalise(local).results.forEach((item) => {
          const key = keyOf(item);
          const empty = !item.src && !item.caption.en && !item.caption.ar;
          if (empty || have.has(key)) return;
          state.data.results.push(item);
          have.add(key);
          recovered += 1;
        });
      }
    } catch (error) {
      /* local backup may be off or bad — ignore it */
    }
    state.original = clone(state.data);
    state.dirty = false;
    $("#app").hidden = false;
    renderAll();
    if (recovered) {
      state.dirty = true;
      renderStats();
      const word = recovered === 1 ? "result" : "results";
      const it = recovered === 1 ? "it" : "them";
      setStatus(`This browser has ${recovered} unsaved ${word}. Press Save to publish ${it}.`, "dirty");
    } else {
      setStatus("Loaded content.json", "good");
    }
  } catch (error) {
    $("#app").hidden = false;
    setStatus(`Could not read content.json (${error.message}). Open this panel from a local web server.`, "bad");
  }
};

/* ---------- Saving ---------- */

const serialise = () => {
  state.data.updatedAt = new Date().toISOString();
  return JSON.stringify(state.data, null, 2) + "\n";
};

const download = () => {
  const blob = new Blob([serialise()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = make("a", { href: url, download: "content.json" });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  setStatus("Downloaded content.json — put it in the project folder", "good");
};

const save = async () => {
  if (!state.data) return;
  const json = serialise();
  try {
    localStorage.setItem("lapure-content", json);
  } catch (error) {
    /* storage may be off — the file is the real copy */
  }

  // Publish to the live site at once when the admin key is active and the
  // site service is online. The server copies any result picture links into
  // the site storage before it stores the content. Otherwise save the
  // content.json file below.
  if (state.adminKey) {
    setStatus("Saving and copying pictures to the site…");
    // Try the panel's site first, then the live site. A saved test address or
    // a dead link must not stop a result from reaching the live site.
    const bases = [];
    const addBase = (value) => {
      const base = cleanBase(value);
      if (base && /^https?:\/\//i.test(base) && !bases.includes(base)) bases.push(base);
    };
    addBase(state.apiBase || location.origin);
    addBase(SITE_URL);
    let response = null;
    let usedBase = "";
    let lastError = "could not reach the site";
    for (const base of bases) {
      let result = null;
      // Try twice when the connection drops, so a weak phone signal does not
      // lose the save.
      for (let attempt = 0; attempt < 2 && !result; attempt += 1) {
        try {
          result = await fetch(base + "/api/content", {
            method: "POST",
            headers: { "content-type": "application/json", "x-admin-key": state.adminKey },
            body: json,
          });
        } catch (error) {
          result = null;
        }
      }
      if (result) {
        response = result;
        usedBase = base;
        if (result.status === 401 || result.ok || result.status === 422) break;
        lastError = `the site returned ${result.status}`;
      } else {
        lastError = "could not reach the site";
      }
    }
    if (response) {
      if (response.status === 401) {
        state.dirty = true;
        state.pendingPublish = false;
        state.adminKey = "";
        try {
          sessionStorage.removeItem("lapure-admin");
          sessionStorage.removeItem("lapure-admin-key");
        } catch (error) {
          /* storage may be off */
        }
        setStatus("Not saved — the admin key is wrong or expired.", "bad");
        showSavedToast(
          "The changes are NOT saved. The admin key is wrong or expired.\nReload the page, enter the admin key again, then press Save.",
          "error",
          15000
        );
        return;
      }
      if (response.ok) {
        // Keep the site picture paths the server returned, so a later save
        // does not copy the same pictures again.
        const result = await response.json().catch(() => ({}));
        if (result.updatedAt) state.data.updatedAt = result.updatedAt;
        if (Array.isArray(result.results) && Array.isArray(state.data.results)) {
          let changed = false;
          result.results.forEach((src, index) => {
            const item = state.data.results[index];
            if (item && typeof src === "string" && src && item.src !== src) {
              item.src = src;
              changed = true;
            }
          });
          if (changed) {
            try {
              localStorage.setItem("lapure-content", JSON.stringify(state.data));
            } catch (error) {
              /* storage may be off */
            }
            renderResultsAdmin();
          }
        }
          state.dirty = false;
          state.pendingPublish = false;
          // Remember the address that worked, so the next save is one step.
          if (usedBase && usedBase !== cleanBase(state.apiBase)) {
            state.apiBase = usedBase;
            const apiInput = $("#apiBase");
            if (apiInput) apiInput.value = usedBase;
          }
          renderStats();
          setStatus("Published to the live site", "good");
          showSavedToast("Your changes have been saved and published.");
          return;
        }
        // The server refused the content because some result pictures could not
        // be copied. Show its list and do not say the changes are saved.
        if (response.status === 422) {
          const result = await response.json().catch(() => ({}));
          const failed = Array.isArray(result.failed) ? result.failed : [];
          state.dirty = true;
          const list = failed
            .map((item) => `Result ${item.index}: ${item.error || "The picture could not be loaded."}`)
            .join("\n");
          const count = failed.length === 1 ? "1 picture" : `${failed.length} pictures`;
          setStatus(`Not saved — ${count} could not be copied to the site.`, "bad");
          showSavedToast(
            `The changes are NOT saved.\n${list}\nFix or remove ${failed.length === 1 ? "this result" : "these results"}, then press Save again.`,
            "error",
            15000
          );
          return;
        }
    }
    // The panel has the admin key, but the save did not reach the site. Do not
    // save a local file here: visitors would never see the change. Show the
    // real reason instead, and keep the changes unsaved.
    state.dirty = true;
    if (response) {
      const result = await response.json().catch(() => ({}));
      setStatus(`Not saved — the site returned ${response.status}.`, "bad");
      showSavedToast(
        `The changes are NOT saved.\n${result.error || `The site returned ${response.status}.`}\nPress Save again. If it still fails, tell Freebuff this message.`,
        "error",
        15000
      );
    } else {
      state.pendingPublish = true;
      setStatus("Not saved — could not reach the site.", "bad");
      showSavedToast(
        "The changes are NOT saved.\nCould not reach the site. Check your internet connection, then press Save again.",
        "error",
        15000
      );
    }
    return;
  }

  if ("showSaveFilePicker" in window) {
    try {
      if (!state.fileHandle) {
        state.fileHandle = await window.showSaveFilePicker({
          suggestedName: "content.json",
          types: [{ description: "JSON file", accept: { "application/json": [".json"] } }],
        });
      }
      const writable = await state.fileHandle.createWritable();
      await writable.write(json);
      await writable.close();
      state.dirty = false;
      renderStats();
      setStatus("Saved to content.json only — NOT on the live site yet", "bad");
      showSavedToast("Saved to a file only. This is NOT on the live site yet.");
      return;
    } catch (error) {
      if (error && error.name === "AbortError") {
        setStatus("Save cancelled — changes are still in this browser", "dirty");
        return;
      }
    }
  }

  download();
  state.dirty = false;
  renderStats();
  setStatus("Downloaded content.json only — NOT on the live site yet", "bad");
  showSavedToast("Downloaded a file only. This is NOT on the live site yet.");
};

/* ---------- Text edits ---------- */

const onTextInput = (event) => {
  const field = event.target;
  const key = field.getAttribute("data-key");
  if (!key || !state.data) return;
  const lang = field.getAttribute("data-lang");
  if (!state.data.texts[key]) state.data.texts[key] = { en: "", ar: "" };
  state.data.texts[key][lang] = field.value;
  markDirty();
};

/* ---------- Photo edits ---------- */

// The same picture can come from Facebook and Instagram with a different address.
// Compare the address without the site prefix, query string or letter case.
const photoKey = (src) => {
  let value = String(src || "").trim();
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      return (url.hostname.replace(/^www\./i, "") + url.pathname).replace(/\/+$/, "").toLowerCase();
    } catch (error) {
      return value.toLowerCase();
    }
  }
  return value.replace(/^\.?\//, "").replace(/\/+$/, "").toLowerCase();
};

const onPhotoInput = (event) => {
  const field = event.target;
  const index = Number(field.getAttribute("data-index"));
  const name = field.getAttribute("data-field");
  if (!name || !state.data || Number.isNaN(index)) return;
  state.data.photos[index][name] = field.value;
  if (name === "src") {
    const preview = field.closest(".photo").querySelector("img");
    preview.src = field.value;
  }
  markDirty();
};

const onPhotoAction = (event) => {
  const button = event.target.closest("button[data-act]");
  if (!button) return;
  const index = Number(button.getAttribute("data-index"));
  const act = button.getAttribute("data-act");
  const photos = state.data.photos;

  if (act === "remove") photos.splice(index, 1);
  if (act === "up" && index > 0) {
    const swap = photos[index - 1];
    photos[index - 1] = photos[index];
    photos[index] = swap;
  }
  if (act === "down" && index < photos.length - 1) {
    const swap = photos[index + 1];
    photos[index + 1] = photos[index];
    photos[index] = swap;
  }
  markDirty();
  renderPhotos();
  renderStats();
};

const onAddPhoto = (event) => {
  event.preventDefault();
  const src = $("#newPhotoSrc").value.trim();
  if (!src) return;
  const note = $("#addPhotoNote");
  const key = photoKey(src);
  if (state.data.photos.some((photo) => photoKey(photo.src) === key)) {
    if (note) note.textContent = "This picture is already in the social photos list.";
    return;
  }
  if (note) note.textContent = "";
  state.data.photos.push({
    src,
    alt: $("#newPhotoAlt").value.trim(),
    pos: $("#newPhotoPos").value.trim() || "50% 50%",
  });
  $("#newPhotoSrc").value = "";
  $("#newPhotoAlt").value = "";
  $("#newPhotoPos").value = "50% 50%";
  markDirty();
  renderPhotos();
  renderStats();
};

/* ---------- Image and setting edits ---------- */

const onImageInput = (event) => {
  const slot = event.target.getAttribute("data-slot");
  if (!slot || !state.data) return;
  state.data.images[slot] = event.target.value;
  event.target.closest(".image-slot").querySelector("img").src = event.target.value;
  markDirty();
};

const onSettingsInput = () => {
  state.data.settings.slideshow = $("#slideshowOn").checked;
  const seconds = Number($("#intervalInput").value);
  const clamped = Number.isFinite(seconds) ? Math.min(60, Math.max(1.5, seconds)) : 3.6;
  state.data.settings.intervalMs = Math.round(clamped * 1000);
  markDirty();
  renderStats();
};

const onIntervalChange = () => {
  onSettingsInput();
  $("#intervalInput").value = (state.data.settings.intervalMs / 1000).toFixed(1);
};

/* ---------- Bookings ---------- */

const apiUrl = (path) => (state.apiBase || location.origin).replace(/\/+$/, "") + path;

const bookingNote = () => $("#bookingsNote");

const bookingCounts = () => {
  const counts = { pending: 0, approved: 0, declined: 0 };
  state.bookings.forEach((booking) => {
    if (counts[booking.status] !== undefined) counts[booking.status] += 1;
  });
  return counts;
};

const renderBookingStats = () => {
  const counts = bookingCounts();
  $("#countPending").textContent = counts.pending;
  $("#countApproved").textContent = counts.approved;
  $("#countDeclined").textContent = counts.declined;
  if ($("#statBookings")) $("#statBookings").textContent = counts.pending;
  if ($("#statApproved")) $("#statApproved").textContent = `${counts.approved} approved in total`;
  renderBookingChart();
};

// Doughnut chart on the Dashboard: how many bookings are new, approved or declined.
const renderBookingChart = () => {
  const donut = $("#bookingDonut");
  const legend = $("#bookingLegend");
  const note = $("#bookingChartNote");
  const totalEl = $("#bookingDonutTotal");
  if (!donut || !legend || !note || !totalEl) return;
  legend.textContent = "";

  const setChartNote = (text, tone) => {
    note.textContent = text;
    note.className = "booking-note" + (tone ? " is-" + tone : "");
  };

  if (state.bookingsError) {
    donut.style.background = "rgba(29, 42, 35, 0.08)";
    totalEl.textContent = "—";
    setChartNote(state.bookingsError, "bad");
    return;
  }

  const counts = bookingCounts();
  const parts = [
    { key: "pending", label: "New requests", count: counts.pending, color: "#a8845c" },
    { key: "approved", label: "Approved", count: counts.approved, color: "#4d6b4f" },
    { key: "declined", label: "Declined", count: counts.declined, color: "#a14634" },
  ];
  const total = parts.reduce((sum, part) => sum + part.count, 0);
  totalEl.textContent = String(total);

  if (!total) {
    donut.style.background = "rgba(29, 42, 35, 0.08)";
  } else {
    const stops = [];
    let run = 0;
    parts.forEach((part) => {
      if (!part.count) return;
      const start = (run / total) * 360;
      run += part.count;
      const end = (run / total) * 360;
      stops.push(`${part.color} ${start.toFixed(2)}deg ${end.toFixed(2)}deg`);
    });
    donut.style.background = `conic-gradient(${stops.join(", ")})`;
  }

  parts.forEach((part) => {
    const percent = total ? Math.round((part.count / total) * 100) : 0;
    legend.append(
      make("div", { class: "status-legend-row" }, [
        make("span", { class: "status-dot", style: `background:${part.color}` }),
        make("span", { class: "status-legend-name", text: part.label }),
        make("span", { class: "status-legend-count", text: `${part.count}` }),
        make("span", { class: "status-legend-percent", text: `${percent}%` }),
      ])
    );
  });

  if (!total) {
    setChartNote("No booking requests yet. Requests from the site show here.", "good");
  } else {
    setChartNote(`${total} booking request${total === 1 ? "" : "s"} in total.`, "good");
  }
};

const STATUS_LABELS = { pending: "New request", approved: "Approved", declined: "Declined" };

const prettyAppointment = (date, time) => {
  if (!date || !time) return "";
  const value = new Date(`${date}T${time}:00`);
  if (Number.isNaN(value.getTime())) return `${date} ${time}`;
  return value.toLocaleString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const WA_WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WA_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// The admin panel may run on a 24-hour clock. Always write the time as 2:15 PM.
const whatsappWhen = (date, time) => {
  const [year, month, day] = date.split("-").map(Number);
  const [hourText, minute] = time.split(":");
  const value = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(value.getTime())) return `${date} ${time}`;
  const hour = Number(hourText);
  const suffix = hour >= 12 ? "PM" : "AM";
  const weekday = WA_WEEKDAYS[value.getUTCDay()];
  return `${weekday}, ${day} ${WA_MONTHS[month - 1]} ${year} at ${hour % 12 || 12}:${minute} ${suffix}`;
};

// Turn a local phone number like 0791234567 into the WhatsApp number 962791234567.
const waNumber = (phone) => {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (!digits) return "";
  if (digits.startsWith("962")) return digits.length >= 12 && digits.length <= 15 ? digits : "";
  if (digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length >= 7 && digits.length <= 9) digits = "962" + digits;
  return digits.length >= 10 && digits.length <= 15 ? digits : "";
};

const waMessage = (booking) => {
  const when = whatsappWhen(booking.appointmentDate, booking.appointmentTime);
  return (
    `Hello ${booking.name}, your appointment at LaPure Medical Clinic is confirmed for ${when}. ` +
    "If you need to change your appointment, reply to this message or call us on +962 6 592 2459 or +962 77 506 0100."
  );
};

const initialsOf = (name) => {
  const letters = String(name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
  return letters || "?";
};

const setNote = (text, tone) => {
  const note = bookingNote();
  note.textContent = text;
  note.className = "booking-note" + (tone ? " is-" + tone : "");
};

const bookingCard = (booking) => {
  const when = booking.createdAt ? new Date(booking.createdAt).toLocaleString() : "";
  const actions = [];

  if (booking.status !== "approved") {
    actions.push(make("button", { type: "button", class: "btn btn-solid", "data-booking": booking.id, "data-next": "approved", text: "Approve" }));
  }
  if (booking.status !== "declined") {
    actions.push(make("button", { type: "button", class: "btn btn-quiet", "data-booking": booking.id, "data-next": "declined", text: "Decline" }));
  }
  if (booking.status === "approved") {
    actions.push(
      make("button", {
        type: "button",
        class: booking.emailedAt ? "btn btn-quiet" : "btn btn-solid",
        "data-booking": booking.id,
        "data-act": "email",
        text: booking.emailedAt ? "Send approval email again" : "Send approval email",
      })
    );
    if (booking.appointmentDate && booking.appointmentTime) {
      const number = waNumber(booking.phone);
      if (number) {
        actions.push(
          make("a", {
            class: "btn btn-wa",
            href: `https://wa.me/${number}?text=${encodeURIComponent(waMessage(booking))}`,
            target: "_blank",
            rel: "noopener",
            text: "Send WhatsApp",
          })
        );
      }
    }
  }
  if (booking.status !== "pending") {
    actions.push(make("button", { type: "button", class: "btn btn-quiet", "data-booking": booking.id, "data-next": "pending", text: "Back to requests" }));
  }
  actions.push(make("button", { type: "button", class: "btn btn-quiet", "data-booking": booking.id, "data-act": "delete", text: "Delete" }));

  const facts = [
    make("div", { class: "fact" }, [
      make("span", { class: "fact-label", text: "Phone" }),
      make("a", { href: `tel:${booking.phone.replace(/\s+/g, "")}`, text: booking.phone }),
    ]),
    make("div", { class: "fact" }, [
      make("span", { class: "fact-label", text: "Email" }),
      make("a", { href: `mailto:${booking.email}`, text: booking.email }),
    ]),
  ];
  if (booking.interest) {
    facts.push(make("div", { class: "fact" }, [
      make("span", { class: "fact-label", text: "Interested in" }),
      make("span", { text: booking.interest }),
    ]));
  }
  if (booking.appointmentDate && booking.appointmentTime) {
    facts.push(make("div", { class: "fact" }, [
      make("span", { class: "fact-label", text: "Appointment" }),
      make("span", { text: prettyAppointment(booking.appointmentDate, booking.appointmentTime) }),
    ]));
  }
  if (booking.emailedAt) {
    facts.push(make("div", { class: "fact" }, [
      make("span", { class: "fact-label", text: "Approval email" }),
      make("span", { text: `Sent ${new Date(booking.emailedAt).toLocaleString()}` }),
    ]));
  }
  if (booking.reminderResponse === "confirmed") {
    facts.push(make("div", { class: "fact" }, [
      make("span", { class: "fact-label", text: "Reminder" }),
      make("span", { text: "Patient confirmed the visit" }),
    ]));
  } else if (booking.reminderResponse === "cancelled") {
    facts.push(make("div", { class: "fact" }, [
      make("span", { class: "fact-label", text: "Reminder" }),
      make("span", { text: "Patient cancelled from the reminder link" }),
    ]));
  } else if (booking.reminderSentAt) {
    facts.push(make("div", { class: "fact" }, [
      make("span", { class: "fact-label", text: "Reminder" }),
      make("span", { text: `Sent ${new Date(booking.reminderSentAt).toLocaleString()}` }),
    ]));
  }

  const body = [
    make("div", { class: "booking-head" }, [
      make("span", { class: "booking-avatar", "aria-hidden": "true", text: initialsOf(booking.name) }),
      make("div", { class: "booking-who" }, [
        make("h3", { text: booking.name }),
        make("p", { class: "booking-when", text: when }),
      ]),
      make("span", { class: `badge badge--${booking.status}`, text: STATUS_LABELS[booking.status] || booking.status }),
    ]),
    make("div", { class: "booking-facts" }, facts),
  ];

  if (booking.message) {
    body.push(make("div", { class: "booking-message" }, [
      make("span", { class: "booking-message-label", text: "Patient note" }),
      make("p", { text: booking.message }),
    ]));
  }
  body.push(make("div", { class: "booking-actions" }, actions));

  return make("article", { class: `booking booking--${booking.status}` }, body);
};

const renderBookings = () => {
  const list = $("#bookingList");
  list.textContent = "";

  $$(".tabs .tab").forEach((tab) => {
    tab.classList.toggle("is-active", tab.getAttribute("data-status") === state.bookingStatus);
  });

  const rows = state.bookings.filter((booking) => booking.status === state.bookingStatus);

  if (state.bookingsError) {
    list.append(make("div", { class: "empty empty--error" }, [
      make("p", { class: "empty-title", text: "Bookings could not load." }),
      make("p", { class: "empty-note", text: state.bookingsError }),
    ]));
  } else if (!rows.length) {
    const label = { pending: "requests", approved: "approved bookings", declined: "declined bookings" }[state.bookingStatus];
    list.append(make("div", { class: "empty" }, [
      make("p", { class: "empty-title", text: `No ${label} yet.` }),
      make("p", { class: "empty-note", text: "Requests sent from the appointment form on the site show here." }),
    ]));
  }

  rows.forEach((booking) => list.append(bookingCard(booking)));
  renderBookingStats();
};

const loadBookings = async () => {
  if (!state.adminKey) return;
  setNote("Loading bookings…", "loading");
  state.bookingsError = "";
  try {
    const response = await fetch(apiUrl("/api/bookings"), {
      headers: { "x-admin-key": state.adminKey },
      cache: "no-store",
    });
    if (response.status === 401) {
      state.bookings = [];
      state.bookingsError = "The site refused the admin key. Check the key and the site address.";
      renderBookings();
      setNote(state.bookingsError, "bad");
      return;
    }
    if (!response.ok) throw new Error(`The site returned ${response.status}`);
    const data = await response.json();
    state.bookings = Array.isArray(data.bookings) ? data.bookings : [];
    renderBookings();
    const counts = bookingCounts();
    setNote(`${counts.pending} new requests, ${counts.approved} approved. Loaded from ${state.apiBase || location.origin}.`, "good");
  } catch (error) {
    state.bookings = [];
    state.bookingsError = isLocalAddress(state.apiBase)
      ? `Could not reach the local server (${error.message}). Start it in the project folder with: bun local-server.js`
      : `Could not reach the site (${error.message}). Check your connection and the site address.`;
    renderBookings();
    setNote(state.bookingsError, "bad");
  }
};

const changeBooking = async (id, status, appointment) => {
  try {
    const payload = { id, status };
    if (appointment && appointment.appointmentDate) {
      payload.appointmentDate = appointment.appointmentDate;
      payload.appointmentTime = appointment.appointmentTime;
    }
    const response = await fetch(apiUrl("/api/bookings/status"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-key": state.adminKey },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `The site returned ${response.status}`);
    const booking = state.bookings.find((row) => row.id === id);
    if (booking) {
      booking.status = status;
      booking.decidedAt = status === "pending" ? "" : new Date().toISOString();
      if (data.emailedAt) booking.emailedAt = data.emailedAt;
      if (data.appointmentDate) booking.appointmentDate = data.appointmentDate;
      if (data.appointmentTime) booking.appointmentTime = data.appointmentTime;
    }
    renderBookings();
    if (status === "approved") {
      if (data.emailedAt) {
        setNote(`Approved. Approval email sent to ${booking ? booking.email : "the customer"}.`, "good");
      } else if (data.emailError) {
        setNote(`Approved, but the email did not send. ${data.emailError}`, "bad");
      } else {
        loadBookings();
      }
    } else {
      loadBookings();
    }
  } catch (error) {
    setNote(`Could not change that booking (${error.message}).`, "bad");
  }
};

const removeBooking = async (id) => {
  if (!window.confirm("Delete this booking? This cannot be undone.")) return;
  try {
    const response = await fetch(apiUrl("/api/bookings/delete"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-key": state.adminKey },
      body: JSON.stringify({ id }),
    });
    if (!response.ok) throw new Error(`The site returned ${response.status}`);
    state.bookings = state.bookings.filter((row) => row.id !== id);
    renderBookings();
  } catch (error) {
    setNote(`Could not delete that booking (${error.message}).`, "bad");
  }
};

const sendApprovalEmail = async (id, appointment) => {
  const booking = state.bookings.find((row) => row.id === id);
  if (!booking) return;
  setNote(`Sending the approval email to ${booking.email}…`, "loading");
  try {
    const payload = { id };
    if (appointment && appointment.appointmentDate) {
      payload.appointmentDate = appointment.appointmentDate;
      payload.appointmentTime = appointment.appointmentTime;
    }
    const response = await fetch(apiUrl("/api/bookings/approve-email"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-key": state.adminKey },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `The site returned ${response.status}`);
    booking.emailedAt = data.emailedAt || new Date().toISOString();
    if (data.appointmentDate) booking.appointmentDate = data.appointmentDate;
    if (data.appointmentTime) booking.appointmentTime = data.appointmentTime;
    renderBookings();
    setNote(`Approval email sent to ${booking.email}.`, "good");
  } catch (error) {
    setNote(`Could not send the email. ${error.message}`, "bad");
  }
};

/* ---------- Appointment date and time pop-up ---------- */

let scheduleTarget = null;

const openSchedule = (booking, action) => {
  scheduleTarget = { id: booking.id, action };
  const modal = $("#scheduleModal");
  $("#scheduleTitle").textContent = action === "approve" ? "Approve booking and send email" : "Send approval email";
  $("#scheduleWho").textContent = `${booking.name} · ${booking.email}`;
  $("#scheduleDate").value = booking.appointmentDate || "";
  $("#scheduleTime").value = booking.appointmentTime || "";
  $("#scheduleError").textContent = "";
  $("#scheduleConfirm").textContent = action === "approve" ? "Approve and send email" : "Send email";
  modal.hidden = false;
  $("#scheduleDate").focus();
};

const closeSchedule = () => {
  scheduleTarget = null;
  $("#scheduleModal").hidden = true;
};

const onScheduleSubmit = (event) => {
  event.preventDefault();
  const target = scheduleTarget;
  if (!target) return;
  const appointmentDate = $("#scheduleDate").value;
  const appointmentTime = $("#scheduleTime").value.slice(0, 5);
  if (!appointmentDate || !appointmentTime) {
    $("#scheduleError").textContent = "Choose the appointment date and time first.";
    return;
  }
  closeSchedule();
  const appointment = { appointmentDate, appointmentTime };
  if (target.action === "email") sendApprovalEmail(target.id, appointment);
  else changeBooking(target.id, "approved", appointment);
};

const onBookingAction = (event) => {
  const button = event.target.closest("button[data-booking]");
  if (!button) return;
  const id = button.getAttribute("data-booking");
  const act = button.getAttribute("data-act");
  if (act === "delete") return removeBooking(id);
  const booking = state.bookings.find((row) => row.id === id);
  if (act === "email") {
    if (booking) openSchedule(booking, "email");
    return;
  }
  const next = button.getAttribute("data-next");
  if (!next) return;
  if (next === "approved" && booking) return openSchedule(booking, "approve");
  changeBooking(id, next);
};

// Chat always reads the live site, so messages from every copy of the site show
// in one list. A local server keeps its own test chats.
const LIVE_CHAT_URL = "https://lapure-clinic-31c711.freebuff.site";
const chatUrl = (path) => (isLocalAddress(state.apiBase) ? state.apiBase : LIVE_CHAT_URL) + path;

const onApiBase = () => {
  const input = $("#apiBase");
  state.apiBase = cleanBase(input.value) || DEFAULT_API_BASE;
  input.value = state.apiBase;
  try {
    if (isOtherHostedCopy(state.apiBase)) localStorage.removeItem(API_STORAGE_KEY);
    else localStorage.setItem(API_STORAGE_KEY, state.apiBase);
  } catch (error) {
    /* storage may be off */
  }
  loadBookings();
  loadChatThreads(true);
  if (state.chatActiveId) openChatThread(state.chatActiveId, true);
};

/* ---------- Mail ---------- */

const MAIL_DOMAIN = "@lapure.com";

// The admin types a name or a full address. Only @lapure.com is allowed.
const mailAddressFrom = (value) => {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return { error: "Type a mail name." };
  const at = raw.indexOf("@");
  const name = at === -1 ? raw : raw.slice(0, at);
  const domain = at === -1 ? MAIL_DOMAIN : raw.slice(at);
  if (domain !== MAIL_DOMAIN) return { error: "Mail users must end with @lapure.com." };
  if (!/^[a-z0-9][a-z0-9._-]{0,59}$/.test(name)) {
    return { error: "Use letters, numbers, dots, dashes or underscores for the name." };
  }
  return { email: name + MAIL_DOMAIN };
};

// Make a mail name from an employee name: "Sara Ali" becomes "sara.ali".
const mailNameFrom = (value) => {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, ".")
    .replace(/\.{2,}/g, ".")
    .replace(/^[._-]+/, "")
    .slice(0, 60)
    .replace(/[._-]+$/, "");
};

const setMailCount = (text) => {
  const el = $("#mailCount");
  if (el) el.textContent = text;
};

const mailNote = () => $("#mailsNote");

const setMailNote = (text, tone) => {
  const note = mailNote();
  note.textContent = text;
  note.className = "booking-note" + (tone ? " is-" + tone : "");
};

const renderMails = () => {
  const list = $("#mailList");
  const stat = $("#statMails");
  list.textContent = "";

  if (state.mailsError) {
    setMailCount("");
    if (stat) stat.textContent = "—";
    list.append(make("div", { class: "empty empty--error" }, [
      make("p", { class: "empty-title", text: "Mail users could not load." }),
      make("p", { class: "empty-note", text: state.mailsError }),
    ]));
    return;
  }

  const total = state.mails.length;
  if (stat) stat.textContent = total;

  if (!total) {
    setMailCount("0 mail users");
    list.append(make("div", { class: "empty" }, [
      make("p", { class: "empty-title", text: "No mail users yet." }),
      make("p", { class: "empty-note", text: "Add the first employee mail above." }),
    ]));
    return;
  }

  const query = state.mailSearch.trim().toLowerCase();
  const rows = query
    ? state.mails.filter((mail) => `${mail.name || ""} ${mail.email}`.toLowerCase().includes(query))
    : state.mails;
  setMailCount(query ? `${rows.length} of ${total} mail users` : `${total} mail users`);

  if (!rows.length) {
    list.append(make("div", { class: "empty" }, [
      make("p", { class: "empty-title", text: "No mail user matches that search." }),
      make("p", { class: "empty-note", text: "Try another employee name or mail address." }),
    ]));
    return;
  }

  rows.forEach((mail) => {
    const when = mail.createdAt ? new Date(mail.createdAt).toLocaleString() : "";
    const employee = mail.name || "";
    const who = [];
    if (employee) who.push(make("p", { class: "mail-name", text: employee }));
    who.push(make("a", { href: `mailto:${mail.email}`, text: mail.email }));
    if (when) who.push(make("p", { class: "booking-when", text: `Added ${when}` }));

    list.append(make("article", { class: "mail-row" }, [
      make("span", { class: "booking-avatar", "aria-hidden": "true", text: initialsOf(employee || mail.email) }),
      make("div", { class: "mail-who" }, who),
      make("div", { class: "mail-actions" }, [
        make("button", {
          type: "button",
          class: "btn btn-quiet",
          "data-mail": mail.id,
          "data-act": "copy",
          "data-email": mail.email,
          text: "Copy",
        }),
        make("button", {
          type: "button",
          class: "btn btn-quiet",
          "data-mail": mail.id,
          "data-act": "delete",
          text: "Delete",
        }),
      ]),
    ]));
  });
};

const loadMails = async () => {
  if (!state.adminKey) return;
  setMailNote("Loading mail users…", "loading");
  state.mailsError = "";
  try {
    const response = await fetch(apiUrl("/api/mails"), {
      headers: { "x-admin-key": state.adminKey },
      cache: "no-store",
    });
    if (response.status === 401) {
      state.mails = [];
      state.mailsError = "The site refused the admin key. Check the key and the site address.";
      renderMails();
      setMailNote(state.mailsError, "bad");
      return;
    }
    if (!response.ok) throw new Error(`The site returned ${response.status}`);
    const data = await response.json();
    state.mails = Array.isArray(data.mails) ? data.mails : [];
    renderMails();
    setMailNote(`${state.mails.length} mail users in the list. Loaded from ${state.apiBase || location.origin}.`, "good");
  } catch (error) {
    state.mails = [];
    state.mailsError = isLocalAddress(state.apiBase)
      ? `Could not reach the local server (${error.message}). Start it in the project folder with: bun local-server.js`
      : `Could not reach the site (${error.message}). Check your connection and the site address.`;
    renderMails();
    setMailNote(state.mailsError, "bad");
  }
};

const onMailNameInput = () => {
  if (state.mailNameTouched) return;
  const input = $("#newMail");
  if (input) input.value = mailNameFrom($("#newMailName").value);
};

const onMailFieldInput = () => {
  const input = $("#newMail");
  state.mailNameTouched = Boolean(input && input.value.trim());
};

const onAddMail = async (event) => {
  event.preventDefault();
  const nameInput = $("#newMailName");
  const input = $("#newMail");
  const employee = nameInput.value.replace(/\s+/g, " ").trim();
  if (employee.length < 2) {
    setMailNote("Type the employee name.", "bad");
    nameInput.focus();
    return;
  }
  const typed = input.value.trim() || mailNameFrom(employee);
  const parsed = mailAddressFrom(typed);
  if (parsed.error) {
    setMailNote(parsed.error, "bad");
    input.focus();
    return;
  }
  const button = $("#addMailForm button[type=\"submit\"]");
  if (button) button.disabled = true;
  try {
    const response = await fetch(apiUrl("/api/mails/add"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-key": state.adminKey },
      body: JSON.stringify({ email: parsed.email, name: employee }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `The site returned ${response.status}`);
    if (data.mail) state.mails.unshift({ name: employee, ...data.mail });
    state.mailsError = "";
    nameInput.value = "";
    input.value = "";
    state.mailNameTouched = false;
    state.mailSearch = "";
    if ($("#mailSearch")) $("#mailSearch").value = "";
    renderMails();
    setMailNote(`${parsed.email} added for ${employee}.`, "good");
    nameInput.focus();
  } catch (error) {
    setMailNote(`Could not add that mail user (${error.message}).`, "bad");
  }
  if (button) button.disabled = false;
};

const copyText = async (text) => {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = make("textarea", { readonly: "", "aria-hidden": "true" });
  area.value = text;
  area.style.position = "fixed";
  area.style.top = "-1000px";
  area.style.opacity = "0";
  document.body.append(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  if (!ok) throw new Error("Copy is not available in this browser");
};

const copyMail = async (email) => {
  try {
    await copyText(email);
    setMailNote(`${email} copied.`, "good");
  } catch (error) {
    setMailNote("Could not copy the address. Select it and copy it by hand.", "bad");
  }
};

const removeMail = async (id) => {
  const mail = state.mails.find((row) => row.id === id);
  const label = mail ? mail.email : "this mail user";
  if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;
  try {
    const response = await fetch(apiUrl("/api/mails/delete"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-key": state.adminKey },
      body: JSON.stringify({ id }),
    });
    if (!response.ok) throw new Error(`The site returned ${response.status}`);
    state.mails = state.mails.filter((row) => row.id !== id);
    renderMails();
    setMailNote(`${label} deleted.`, "good");
  } catch (error) {
    setMailNote(`Could not delete that mail user (${error.message}).`, "bad");
  }
};

const onMailAction = (event) => {
  const button = event.target.closest("button[data-mail]");
  if (!button) return;
  const act = button.getAttribute("data-act");
  if (act === "delete") removeMail(button.getAttribute("data-mail"));
  if (act === "copy") copyMail(button.getAttribute("data-email") || "");
};

/* ---------- Live chat ---------- */

const setChatNote = (text, tone) => {
  const note = $("#chatListNote");
  if (!note) return;
  note.textContent = text;
  note.className = "booking-note" + (tone ? " is-" + tone : "");
};

// Notification sound for new visitor messages in the admin panel.
let chatAudio = null;
const chatSoundReady = () => {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!chatAudio) chatAudio = new Ctx();
    if (chatAudio.state === "suspended") chatAudio.resume();
    return chatAudio;
  } catch (error) {
    return null;
  }
};
const playChatSound = () => {
  const ctx = chatSoundReady();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + 0.01;
    [
      [880, 0, 0.16],
      [1320, 0.16, 0.24],
    ].forEach(([freq, offset, length]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start + offset);
      gain.gain.exponentialRampToValueAtTime(0.2, start + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + length);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + offset);
      osc.stop(start + offset + length + 0.03);
    });
  } catch (error) {
    /* sound is optional */
  }
};

// Play once for each new visitor message. The first list only marks the
// conversations that are already there, so opening the panel stays quiet.
const chatSoundKeys = new Set();
let chatSoundArmed = false;
const noteChatIncoming = (threads) => {
  let fresh = false;
  threads.forEach((thread) => {
    const key = `${thread.id}|${thread.lastAt}|${thread.lastText}`;
    if (chatSoundKeys.has(key)) return;
    chatSoundKeys.add(key);
    if (thread.lastSender === "visitor") fresh = true;
  });
  if (!chatSoundArmed) {
    chatSoundArmed = true;
    return;
  }
  if (fresh) playChatSound();
};

document.addEventListener("pointerdown", chatSoundReady, { passive: true });
document.addEventListener("keydown", chatSoundReady);

const prettyChatTime = (value) => {
  const date = new Date(value || "");
  if (Number.isNaN(date.getTime())) return "";
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};

const renderChatBadge = () => {
  const badge = $("#navChatCount");
  if (!badge) return;
  const total = state.chatThreads.reduce((sum, thread) => sum + (Number(thread.unread) || 0), 0);
  badge.textContent = total > 99 ? "99+" : String(total);
  badge.hidden = total === 0;
};

// Doughnut chart on the Dashboard: chats that need a reply and chats answered.
const renderChatChart = () => {
  const donut = $("#chatDonut");
  const legend = $("#chatLegend");
  const note = $("#chatChartNote");
  const totalEl = $("#chatDonutTotal");
  if (!donut || !legend || !note || !totalEl) return;
  legend.textContent = "";

  const setChartNote = (text, tone) => {
    note.textContent = text;
    note.className = "booking-note" + (tone ? " is-" + tone : "");
  };

  if (state.chatThreadsError) {
    donut.style.background = "rgba(29, 42, 35, 0.08)";
    totalEl.textContent = "—";
    setChartNote(state.chatThreadsError, "bad");
    return;
  }

  let waiting = 0;
  let answered = 0;
  state.chatThreads.forEach((thread) => {
    if (Number(thread.unread) > 0) waiting += 1;
    else answered += 1;
  });
  const parts = [
    { label: "Needs reply", count: waiting, color: "#a8845c" },
    { label: "Answered", count: answered, color: "#4d6b4f" },
  ];
  const total = waiting + answered;
  totalEl.textContent = String(total);

  if (!total) {
    donut.style.background = "rgba(29, 42, 35, 0.08)";
  } else {
    const stops = [];
    let run = 0;
    parts.forEach((part) => {
      if (!part.count) return;
      const start = (run / total) * 360;
      run += part.count;
      const end = (run / total) * 360;
      stops.push(`${part.color} ${start.toFixed(2)}deg ${end.toFixed(2)}deg`);
    });
    donut.style.background = `conic-gradient(${stops.join(", ")})`;
  }

  parts.forEach((part) => {
    const percent = total ? Math.round((part.count / total) * 100) : 0;
    legend.append(
      make("div", { class: "status-legend-row" }, [
        make("span", { class: "status-dot", style: `background:${part.color}` }),
        make("span", { class: "status-legend-name", text: part.label }),
        make("span", { class: "status-legend-count", text: `${part.count}` }),
        make("span", { class: "status-legend-percent", text: `${percent}%` }),
      ])
    );
  });

  if (!total) {
    setChartNote("No conversations yet. Messages from the site show here.", "good");
  } else {
    setChartNote(`${total} conversation${total === 1 ? "" : "s"} in total.`, "good");
  }
};

const renderChatThreads = () => {
  const list = $("#chatThreadList");
  if (!list) return;
  list.textContent = "";
  renderChatBadge();
  renderChatChart();

  if (state.chatThreadsError) {
    list.append(make("p", { class: "chat-thread-empty", text: state.chatThreadsError }));
    return;
  }
  if (!state.chatThreads.length) {
    list.append(make("p", { class: "chat-thread-empty", text: "No conversations yet. Messages from the site show here." }));
    return;
  }

  state.chatThreads.forEach((thread) => {
    const unread = Number(thread.unread) || 0;
    const top = make("span", { class: "chat-thread-top" }, [
      make("span", { class: "chat-thread-name", text: thread.name || "Visitor" }),
      unread
        ? make("span", { class: "chat-thread-unread", text: String(unread) })
        : make("span", { class: "chat-thread-time", text: prettyChatTime(thread.lastAt) }),
    ]);
    list.append(
      make(
        "button",
        {
          type: "button",
          class: "chat-thread" + (thread.id === state.chatActiveId ? " is-active" : ""),
          "data-thread": thread.id,
        },
        [top, make("span", { class: "chat-thread-last", text: (thread.lastSender === "clinic" ? "You: " : "") + (thread.lastText || "") })]
      )
    );
  });
};

const renderChatMessages = () => {
  const box = $("#chatMessages");
  const form = $("#chatReplyForm");
  if (!box || !form) return;
  box.textContent = "";
  const deleteButton = $("#deleteChat");
  if (deleteButton) deleteButton.hidden = !state.chatActiveId;

  const thread = state.chatThreads.find((row) => row.id === state.chatActiveId);
  if (!state.chatActiveId) {
    $("#chatWho").textContent = "Choose a conversation";
    $("#chatMeta").textContent = "Messages from the Chat with us button on the site show here.";
    form.hidden = true;
    box.append(
      make("div", { class: "empty chat-empty" }, [
        make("p", { class: "empty-title", text: "No conversation open." }),
        make("p", { class: "empty-note", text: "Pick a visitor on the left to read and answer their messages." }),
      ])
    );
    return;
  }

  $("#chatWho").textContent = thread && thread.name ? thread.name : "Visitor";
  $("#chatMeta").textContent = thread && thread.createdAt ? `Chat started ${new Date(thread.createdAt).toLocaleString()}` : "";
  form.hidden = false;

  if (!state.chatMessages.length) {
    box.append(
      make("div", { class: "empty chat-empty" }, [
        make("p", { class: "empty-note", text: "No messages in this conversation yet." }),
      ])
    );
    return;
  }

  state.chatMessages.forEach((message) => {
    box.append(
      make("div", { class: "chat-bubble chat-bubble--" + (message.sender === "clinic" ? "clinic" : "visitor") }, [
        make("span", { text: message.text }),
        make("span", { class: "chat-bubble-time", text: prettyChatTime(message.createdAt) }),
      ])
    );
  });
  box.scrollTop = box.scrollHeight;
};

const loadChatThreads = async (silent) => {
  if (!state.adminKey || !$("#chatThreadList")) return;
  if (!silent) setChatNote("Loading conversations…", "loading");
  try {
    const response = await fetch(chatUrl("/api/chat/threads"), {
      headers: { "x-admin-key": state.adminKey },
      cache: "no-store",
    });
    if (response.status === 401) {
      state.chatThreads = [];
      state.chatThreadsError = "The site refused the admin key. Check the key and the site address.";
      renderChatThreads();
      setChatNote(state.chatThreadsError, "bad");
      return;
    }
    if (!response.ok) throw new Error(`The site returned ${response.status}`);
    const data = await response.json();
    const nextThreads = Array.isArray(data.threads) ? data.threads : [];
    noteChatIncoming(nextThreads);
    state.chatThreads = nextThreads;
    state.chatThreadsError = "";
    renderChatThreads();
    const count = state.chatThreads.length;
    setChatNote(`${count} conversation${count === 1 ? "" : "s"}. New messages show here at once.`, "good");
  } catch (error) {
    state.chatThreadsError = isLocalAddress(state.apiBase)
      ? `Could not reach the local server (${error.message}). Start it in the project folder with: bun local-server.js`
      : `Could not reach the site (${error.message}). Check your connection and the site address.`;
    renderChatThreads();
    setChatNote(state.chatThreadsError, "bad");
  }
};

const openChatThread = async (id, silent) => {
  if (!id || !state.adminKey) return;
  const switching = state.chatActiveId !== id;
  state.chatActiveId = id;
  if (switching) {
    state.chatMessages = [];
    renderChatThreads();
    renderChatMessages();
  }
  try {
    const response = await fetch(chatUrl(`/api/chat/thread?threadId=${encodeURIComponent(id)}`), {
      headers: { "x-admin-key": state.adminKey },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`The site returned ${response.status}`);
    const data = await response.json();
    if (state.chatActiveId !== id) return;
    const next = Array.isArray(data.messages) ? data.messages : [];
    const changed =
      next.length !== state.chatMessages.length || next.some((message, index) => message.id !== state.chatMessages[index].id);
    const row = state.chatThreads.find((item) => item.id === id);
    if (row) {
      if (data.thread && data.thread.name) row.name = data.thread.name;
      if (row.unread) {
        row.unread = 0;
        renderChatThreads();
      }
    }
    if (changed || switching) {
      state.chatMessages = next;
      renderChatMessages();
    }
  } catch (error) {
    if (!silent) setChatNote(`Could not load the conversation (${error.message}).`, "bad");
  }
};

const sendChatReply = async (event) => {
  event.preventDefault();
  const input = $("#chatReplyInput");
  const threadId = state.chatActiveId;
  if (!input || !threadId || state.chatReplyBusy) return;
  const text = input.value.trim();
  if (!text) return;
  state.chatReplyBusy = true;
  const button = $("#chatReplyForm button[type=\"submit\"]");
  if (button) button.disabled = true;
  try {
    const response = await fetch(chatUrl("/api/chat/reply"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-key": state.adminKey },
      body: JSON.stringify({ threadId, text }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `The site returned ${response.status}`);
    state.chatMessages = Array.isArray(data.messages) ? data.messages : state.chatMessages;
    input.value = "";
    renderChatMessages();
    input.focus();
    loadChatThreads(true);
  } catch (error) {
    setChatNote(`Could not send the reply (${error.message}).`, "bad");
  } finally {
    state.chatReplyBusy = false;
    if (button) button.disabled = false;
  }
};

const deleteChatThread = async () => {
  const threadId = state.chatActiveId;
  if (!threadId || !state.adminKey) return;
  const row = state.chatThreads.find((item) => item.id === threadId);
  const label = row && row.name ? row.name : "this conversation";
  if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;
  const button = $("#deleteChat");
  if (button) button.disabled = true;
  try {
    const response = await fetch(chatUrl("/api/chat/delete"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-key": state.adminKey },
      body: JSON.stringify({ threadId }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `The site returned ${response.status}`);
    state.chatThreads = state.chatThreads.filter((item) => item.id !== threadId);
    state.chatActiveId = "";
    state.chatMessages = [];
    renderChatThreads();
    renderChatMessages();
    setChatNote("Conversation deleted.", "good");
  } catch (error) {
    setChatNote(`Could not delete the conversation (${error.message}).`, "bad");
  } finally {
    if (button) button.disabled = false;
  }
};

let chatTimer = null;

const refreshChatNow = () => {
  if (document.hidden || !state.adminKey) return;
  loadChatThreads(true);
  const panel = $('.panel[data-panel="chat"]');
  if (panel && panel.classList.contains("is-active") && state.chatActiveId) openChatThread(state.chatActiveId, true);
};

// Show a list that came in on the live stream right away.
const applyChatList = (data) => {
  if (!data || !Array.isArray(data.threads)) return;
  const next = data.threads;
  const changed =
    next.length !== state.chatThreads.length ||
    next.some((thread, index) => {
      const row = state.chatThreads[index];
      return (
        !row ||
        row.id !== thread.id ||
        row.lastAt !== thread.lastAt ||
        row.lastText !== thread.lastText ||
        row.lastSender !== thread.lastSender ||
        row.unread !== thread.unread ||
        row.name !== thread.name
      );
    });
  if (!changed) return;
  noteChatIncoming(next);
  state.chatThreads = next;
  state.chatThreadsError = "";
  renderChatThreads();
  const count = state.chatThreads.length;
  setChatNote(`${count} conversation${count === 1 ? "" : "s"}. New messages show here at once.`, "good");
  const panel = $('.panel[data-panel="chat"]');
  if (panel && panel.classList.contains("is-active") && state.chatActiveId) openChatThread(state.chatActiveId, true);
};

// Slow backup check in case the live stream drops.
const startChatPolling = () => {
  if (chatTimer) return;
  chatTimer = setInterval(refreshChatNow, 15000);
};

let chatStream = null;

// Keep a live connection open so new messages show at once.
const startChatStream = () => {
  if (chatStream || !state.adminKey) return;
  const controller = new AbortController();
  chatStream = controller;
  fetch(chatUrl("/api/chat/events"), {
    headers: { "x-admin-key": state.adminKey },
    cache: "no-store",
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok || !response.body) throw new Error(`The site returned ${response.status}`);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let cut = buffer.indexOf("\n\n");
        while (cut >= 0) {
          const chunk = buffer.slice(0, cut);
          buffer = buffer.slice(cut + 2);
          const dataLine = chunk.split("\n").find((line) => line.indexOf("data:") === 0);
          if (dataLine) {
            try {
              applyChatList(JSON.parse(dataLine.slice(5).trim()));
            } catch (error) {
              refreshChatNow();
            }
          }
          cut = buffer.indexOf("\n\n");
        }
      }
    })
    .catch(() => {
      /* offline or closed; the timer below reconnects */
    })
    .finally(() => {
      if (chatStream === controller) chatStream = null;
      if (state.adminKey) window.setTimeout(startChatStream, 250);
    });
};

/* ---------- Visit stats (dashboard) ---------- */

const shortWeekDate = (dateStr) => {
  const value = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(value.getTime())) return dateStr;
  return value.toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });
};

const weekLabel = (start) => {
  const value = new Date(`${start}T00:00:00Z`);
  if (Number.isNaN(value.getTime())) return start;
  const end = new Date(value.getTime() + 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return `${shortWeekDate(start)} – ${shortWeekDate(end)}`;
};

const renderVisitStats = () => {
  const weeksHost = $("#statsWeeks");
  const totalsHost = $("#statsTotals");
  const note = $("#statsNote");
  if (!weeksHost || !totalsHost || !note) return;
  weeksHost.textContent = "";
  totalsHost.textContent = "";

  const setStatsNote = (text, tone) => {
    note.textContent = text;
    note.className = "booking-note" + (tone ? " is-" + tone : "");
  };

  if (state.visitStatsError) {
    setStatsNote(state.visitStatsError, "bad");
    return;
  }
  if (!state.visitStats) {
    setStatsNote("Loading stats…", "loading");
    return;
  }

  const { weeks, totals } = state.visitStats;
  [
    ["Bookings", totals.bookings],
    ["Forms sent", totals.forms],
    ["Chats started", totals.chats],
  ].forEach(([label, value]) => {
    totalsHost.append(
      make("div", { class: "stats-total" }, [
        make("span", { class: "stats-total-value", text: String(value) }),
        make("span", { class: "stats-total-label", text: `${label} · last 8 weeks` }),
      ])
    );
  });

  const max = Math.max(1, ...weeks.map((week) => Math.max(week.bookings, week.forms, week.chats)));
  const cell = (value) =>
    make("td", {}, [
      make("span", { class: "stats-num", text: String(value) }),
      make("span", { class: "stats-bar", "aria-hidden": "true" }, [
        make("span", { style: `width:${Math.round((value / max) * 100)}%` }),
      ]),
    ]);

  const table = make("table", { class: "stats-table" }, [
    make("thead", {}, [
      make("tr", {}, [
        make("th", { scope: "col", text: "Week" }),
        make("th", { scope: "col", text: "Bookings" }),
        make("th", { scope: "col", text: "Forms sent" }),
        make("th", { scope: "col", text: "Chats started" }),
      ]),
    ]),
    make(
      "tbody",
      {},
      weeks
        .slice()
        .reverse()
        .map((week, index) =>
          make("tr", { class: index === 0 ? "is-current" : "" }, [
            make("th", { scope: "row", text: weekLabel(week.start) + (index === 0 ? " (this week)" : "") }),
            cell(week.bookings),
            cell(week.forms),
            cell(week.chats),
          ])
        )
    ),
  ]);
  weeksHost.append(table);
  setStatsNote(`Stats read from ${state.apiBase || location.origin}.`, "good");
};

const loadVisitStats = async () => {
  if (!state.adminKey || !$("#statsWeeks")) return;
  const firstLoad = !state.visitStats;
  if (firstLoad) renderVisitStats();
  try {
    const response = await fetch(apiUrl("/api/stats"), {
      headers: { "x-admin-key": state.adminKey },
      cache: "no-store",
    });
    if (response.status === 401) {
      state.visitStats = null;
      state.visitStatsError = "The site refused the admin key. Check the key and the site address.";
      renderVisitStats();
      return;
    }
    if (!response.ok) throw new Error(`The site returned ${response.status}`);
    const data = await response.json();
    state.visitStats = {
      weeks: Array.isArray(data.weeks) ? data.weeks : [],
      totals: data.totals || { forms: 0, bookings: 0, chats: 0 },
    };
    state.visitStatsError = "";
    renderVisitStats();
  } catch (error) {
    state.visitStats = null;
    state.visitStatsError = isLocalAddress(state.apiBase)
      ? `Could not reach the local server (${error.message}). Start it in the project folder with: bun local-server.js`
      : `Could not reach the site (${error.message}). Check your connection and the site address.`;
    renderVisitStats();
  }
};

/* ---------- Import, export, reset ---------- */

const onExport = () => {
  if (state.data) download();
};

const onImportFile = async (event) => {
  const file = event.target.files && event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    state.data = normalise(JSON.parse(text));
    state.dirty = true;
    renderAll();
    setStatus("Imported " + file.name + " — press Save to write it", "dirty");
  } catch (error) {
    setStatus("That file is not valid JSON", "bad");
  }
};

const onReset = () => {
  if (!state.original) return;
  state.data = clone(state.original);
  state.dirty = true;
  renderAll();
  setStatus("Reset to the loaded version — press Save to write it", "dirty");
};

/* ---------- Lock ---------- */

const unlock = () => {
  $("#lock").hidden = true;
  $("#app").hidden = false;
  $("#apiBase").value = state.apiBase;
  load();
  loadBookings();
  loadMails();
  loadChatThreads();
  loadVisitStats();
  startChatPolling();
  startChatStream();
};

const onUnlock = async (event) => {
  event.preventDefault();
  const value = $("#adminKey").value.trim();
  const baseInput = $("#lockApiBase");
  const base = cleanBase(baseInput ? baseInput.value : "") || DEFAULT_API_BASE;
  const error = $("#lockError");
  const button = $("#lockForm button[type=\"submit\"]");
  if (!value) return;
  error.textContent = "";

  if (!/^https?:\/\/[^\s/]+/i.test(base)) {
    error.textContent = "Enter the full site address, starting with https://";
    if (baseInput) baseInput.select();
    return;
  }

  state.apiBase = base;
  if (button) button.disabled = true;

  let message = "";
  try {
    const response = await fetch(apiUrl("/api/bookings"), {
      headers: { "x-admin-key": value },
      cache: "no-store",
    });
    if (response.status === 401) {
      message = isLocalAddress(base)
        ? "Wrong key for the local server. The local key is local-admin (or your ADMIN_KEY)."
        : "Wrong key for the live site. To see local test bookings, set the site address to http://127.0.0.1:4181 and use local-admin.";
    } else if (!response.ok) {
      message = `The site returned ${response.status}. Try again later.`;
    }
  } catch (fetchError) {
    message = `Could not reach ${base}. Check your connection and the site address.`;
  }
  if (button) button.disabled = false;

  if (message) {
    error.textContent = message;
    $("#adminKey").select();
    return;
  }

  try {
    if (isOtherHostedCopy(base)) localStorage.removeItem(API_STORAGE_KEY);
    else localStorage.setItem(API_STORAGE_KEY, base);
  } catch (storageError) {
    /* storage may be off */
  }
  try {
    sessionStorage.setItem("lapure-admin", "1");
    sessionStorage.setItem("lapure-admin-key", value);
  } catch (storageError) {
    /* session storage may be off */
  }
  state.adminKey = value;
  unlock();
};

/* ---------- Navigation ---------- */

const showPanel = (name) => {
  $$(".side-nav button").forEach((button) => {
    button.classList.toggle("is-active", button.getAttribute("data-panel") === name);
  });
  $$(".panel[data-panel]").forEach((panel) => {
    panel.classList.toggle("is-active", panel.getAttribute("data-panel") === name);
  });
  $("#panelTitle").textContent = PANEL_TITLES[name] || "Admin";
  if (name === "bookings") loadBookings();
  if (name === "chat") {
    loadChatThreads();
    if (state.chatActiveId) openChatThread(state.chatActiveId, true);
  }
  if (name === "mail") loadMails();
  if (name === "dashboard") {
    loadVisitStats();
    if (state.adminKey) loadBookings();
  }
};

/* ---------- Boot ---------- */

const boot = async () => {
  $("#lockApiBase").value = state.apiBase;
  $("#lockForm").addEventListener("submit", onUnlock);

  $$(".side-nav button").forEach((button) => {
    button.addEventListener("click", () => showPanel(button.getAttribute("data-panel")));
  });

  $("#saveBtn").addEventListener("click", save);
  $("#exportBtn").addEventListener("click", onExport);
  $("#importBtn").addEventListener("click", () => $("#importFile").click());
  $("#importFile").addEventListener("change", onImportFile);
  $("#resetBtn").addEventListener("click", onReset);

  $("#addMailForm").addEventListener("submit", onAddMail);
  $("#newMailName").addEventListener("input", onMailNameInput);
  $("#newMail").addEventListener("input", onMailFieldInput);
  $("#mailSearch").addEventListener("input", (event) => {
    state.mailSearch = event.target.value;
    renderMails();
  });
  $("#reloadMails").addEventListener("click", loadMails);
  $("#mailList").addEventListener("click", onMailAction);

  $("#reloadBookings").addEventListener("click", loadBookings);
  $("#apiBase").addEventListener("change", onApiBase);
  $("#bookingList").addEventListener("click", onBookingAction);

  $("#reloadChats").addEventListener("click", () => loadChatThreads());
  $("#chatThreadList").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-thread]");
    if (button) openChatThread(button.getAttribute("data-thread"));
  });
  $("#chatReplyForm").addEventListener("submit", sendChatReply);
  $("#deleteChat").addEventListener("click", deleteChatThread);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      refreshChatNow();
      startChatStream();
    }
  });
  $("#chatReplyInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      $("#chatReplyForm").requestSubmit();
    }
  });
  $("#scheduleForm").addEventListener("submit", onScheduleSubmit);
  $("#scheduleCancel").addEventListener("click", closeSchedule);
  $("#scheduleModal").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeSchedule();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("#scheduleModal").hidden) closeSchedule();
  });
  $$(".tabs .tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      state.bookingStatus = tab.getAttribute("data-status");
      renderBookings();
    });
  });

  $("#textGroups").addEventListener("input", onTextInput);
  $("#textSearch").addEventListener("input", (event) => {
    const query = event.target.value.trim().toLowerCase();
    $$(".field-pair").forEach((row) => {
      const values = $$("textarea", row).map((field) => field.value).join(" ");
      const hit = !query || `${row.textContent} ${values}`.toLowerCase().includes(query);
      row.classList.toggle("is-hidden", !hit);
    });
    $$(".group").forEach((group) => {
      const visible = $$(".field-pair:not(.is-hidden)", group).length;
      group.classList.toggle("is-hidden", visible === 0);
      if (query && visible) group.open = true;
    });
  });

  $("#photoGrid").addEventListener("input", onPhotoInput);
  $("#photoGrid").addEventListener("click", onPhotoAction);
  $("#addPhotoForm").addEventListener("submit", onAddPhoto);

  $("#faqAdmin").addEventListener("input", onFaqInput);
  $("#faqAdmin").addEventListener("click", onFaqAction);
  $("#addFaq").addEventListener("click", onAddFaq);

  $("#resultsAdmin").addEventListener("input", onResultsInput);
  $("#resultsAdmin").addEventListener("change", onResultsUpload);
  $("#resultsAdmin").addEventListener("click", onResultsAction);
  $("#addResult").addEventListener("click", onAddResult);

  $("#imageGrid").addEventListener("input", onImageInput);
  $("#slideshowOn").addEventListener("change", onSettingsInput);
  $("#intervalInput").addEventListener("input", onSettingsInput);
  $("#intervalInput").addEventListener("change", onIntervalChange);

  window.addEventListener("beforeunload", (event) => {
    if (!state.dirty) return;
    event.preventDefault();
    event.returnValue = "";
  });

  let open = false;
  try {
    state.adminKey = sessionStorage.getItem("lapure-admin-key") || "";
    open = sessionStorage.getItem("lapure-admin") === "1" && Boolean(state.adminKey);
  } catch (error) {
    open = false;
  }
  if (!open) {
    $("#adminKey").focus();
    return;
  }
  // Check the stored key before opening the panel. An old or wrong key must
  // not let the panel look open and then fail on Save.
  try {
    const check = await fetch(apiUrl("/api/bookings"), {
      headers: { "x-admin-key": state.adminKey },
      cache: "no-store",
    });
    if (check.status === 401) throw new Error("Wrong admin key.");
    state.pendingPublish = false;
    unlock();
  } catch (error) {
    state.adminKey = "";
    try {
      sessionStorage.removeItem("lapure-admin");
      sessionStorage.removeItem("lapure-admin-key");
    } catch (storageError) {
      /* storage may be off */
    }
    $("#app").hidden = true;
    $("#lock").hidden = false;
    $("#lockError").textContent = "Enter the admin key again to open the panel.";
    $("#adminKey").focus();
  }
  // When the connection comes back, send a save that failed on the network.
  window.addEventListener("online", () => {
    if (state.pendingPublish && state.adminKey && state.data) save();
  });
};

boot();
