// LaPure — navigation, language switch, reveal animations, appointment request

const header = document.getElementById("siteHeader");
const nav = document.getElementById("primaryNav");
const navToggle = document.getElementById("navToggle");

// Header border appears once the page scrolls
const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

// Mobile navigation
const closeNav = () => {
  nav.classList.remove("is-open");
  navToggle.setAttribute("aria-expanded", "false");
  navToggle.setAttribute("aria-label", strings().open);
};

navToggle.addEventListener("click", () => {
  const open = nav.classList.toggle("is-open");
  navToggle.setAttribute("aria-expanded", String(open));
  navToggle.setAttribute("aria-label", open ? strings().close : strings().open);
});

nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeNav));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeNav();
});

/* ---------- Language ---------- */

const AR = {
  "topbar.info":
    'عمّان، الأردن &nbsp;·&nbsp; السبت–الخميس &nbsp;·&nbsp; <a href="tel:+96265922459">+962 6 592 2459</a> &nbsp;·&nbsp; <a href="tel:+962775060100">+962 77 506 0100</a>',
  "brand.sub": "عيادة طبية",

  "nav.treatments": "العلاجات",
  "nav.approach": "نهجنا",
  "nav.team": "الأطباء",
  "nav.gallery": "معرض الصور",
  "nav.contact": "تواصل معنا",
  "nav.book": "احجز استشارة",
  "nav.consultations": "الاستشارات",

  "social.eyebrow": "على وسائل التواصل",
  "social.title": "العيادة،<br />يومًا بيوم.",
  "social.note": "أحدث الأعمال والنتائج وكواليس العمل من صفحتينا على إنستغرام وفيسبوك.",
  "social.follow": "تابع <strong>@la.pureclinic</strong> للنتائج اليومية والعروض ونصائح ما بعد العلاج.",
  "social.ig": "إنستغرام",
  "social.fb": "فيسبوك",
  "social.waBook": "احجز موعدك",

  "hero.eyebrow": "عيادة تجميل وعناية بالبشرة — تأسست 2014",
  "hero.title": "بشرة مصقولة<br />إلى <em>أنقى</em> صورها.",
  "hero.lede":
    "رعاية طبية بإشراف طبيب، لبشرة تبقى تشبهك. نمنحك الوقت لفهم ملامحك ومخاوفك وإيقاعك — ثم نعالج ما يحتاج العلاج فقط.",
  "hero.doctor": "بقلم <strong>د. معاذ الخطيب</strong> &nbsp;·&nbsp; طب التجميل والجلدية",
  "hero.cta1": "احجز استشارة",
  "hero.cta2": "استكشف العلاجات",
  "hero.stat1": "سنوات الخبرة",
  "hero.stat2": "أطباء استشاريون",
  "hero.stat3": "تقييم المرضى",
  "hero.figcaption": "مجمع الحجر الأسود، عمّان",

  "values.1.title": "بإشراف طبي",
  "values.1.text": "كل خطة يُعدّها وينفّذها طبيب مرخّص.",
  "values.2.title": "طبيعي بالتصميم",
  "values.2.text": "نتائج ملحوظة، لكن لا أحد يستطيع أن يشير إليها.",
  "values.3.title": "بلا استعجال",
  "values.3.text": "استشارة أولى مدتها خمس وأربعون دقيقة. بلا ضغط وبلا بيع إضافي.",
  "values.4.title": "بسرّية تامة",
  "values.4.text": "غرف خاصة، وسجلات خاصة، ونهج يضع الخصوصية أولًا.",

  "treat.eyebrow": "العلاجات",
  "treat.title": "قائمة قصيرة،<br />منفّذة بإتقان.",
  "treat.note": "نُبقي قائمتنا قصيرة عن قصد. كل علاج موجود لأنه فعّال، لا لأنه يُباع.",
  "treat.c1.title": "صحة البشرة والجلسات",
  "treat.c1.text": "جلسات تنظيف طبية وتقشير وروتين منزلي مصمّم حول حاجز بشرتك، لا حول آخر صيحة.",
  "treat.c1.meta": "من 120 د.أ &nbsp;·&nbsp; 45–75 دقيقة",
  "treat.c2.title": "الحقن وتحديد الملامح",
  "treat.c2.text": "وصفات مضادّة للتجاعيد وفيلر جلدي يُحقن بتحفّظ، بأولوية للتشريح ودائمًا للنعومة.",
  "treat.c2.meta": "من 280 د.أ &nbsp;·&nbsp; 30–60 دقيقة",
  "treat.c3.title": "الليزر وتجديد البشرة",
  "treat.c3.text": "التصبغات والاحمرار وملمس البشرة تُعالج بأجهزة ليزر طبية وبروتوكول آمن على مراحل.",
  "treat.c3.meta": "من 340 د.أ &nbsp;·&nbsp; 45–90 دقيقة",
  "treat.also": "متوفّر أيضًا",
  "treat.l1": "<span>برامج حب الشباب والوردية</span><span>من 150 د.أ</span>",
  "treat.l2": "<span>تفتيح البشرة والكلف</span><span>من 180 د.أ</span>",
  "treat.l3": "<span>الميكرونيدلينغ بالترددات الراديوية</span><span>من 420 د.أ</span>",
  "treat.l4": "<span>تجديد الندبات وآثار التمدد</span><span>من 320 د.أ</span>",
  "treat.l5": "<span>مراجعة روتين العناية الموصوف</span><span>95 د.أ</span>",
  "treat.l6": "<span>استشارة بشرة ما بعد انقطاع الطمث</span><span>150 د.أ</span>",

  "approach.eyebrow": "نهجنا",
  "approach.title": "تدخّل أقل.<br />وعي أكبر.",
  "approach.lede":
    "معظم البشرات لا تحتاج منتجات أكثر أو علاجات أقوى. تحتاج تشخيصًا دقيقًا وشخصًا يقول «لا». هذه فلسفتنا كاملة.",
  "approach.s1.title": "نستمع أولًا",
  "approach.s1.text":
    "استشارة كاملة تشمل التاريخ الصحي والأدوية ونمط الحياة وما ترغب فعلًا برؤيته في المرآة.",
  "approach.s2.title": "تشخيص دقيق",
  "approach.s2.text": "تقييم سريري، وعند الحاجة تصوير فيزيا واختبار حساسية قبل البدء بأي إجراء.",
  "approach.s3.title": "علاج على مراحل",
  "approach.s3.text": "خطة مكتوبة بجدول زمني واقعي وتكلفة صادقة — تُراجع في كل زيارة.",
  "approach.link": "ابدأ باستشارة",

  "team.eyebrow": "طبيبك",
  "team.title": "طبيب واحد،<br />من الزيارة الأولى.",
  "team.p1.name": "د. معاذ الخطيب",
  "team.p1.role": "المؤسس والمدير الطبي · طب التجميل",
  "team.p1.text":
    "تقوم LaPure على ممارسة طبيب واحد: كل استشارة وكل خطة وكل علاج ينفّذها د. الخطيب بنفسه، فلا يضيع شيء بين الزيارات.",
  "team.p1.meta": "بكالوريوس طب · طب التجميل والجلدية",
  "team.cta": "احجز موعدك",

  "reviews.eyebrow": "تقييمات جوجل",
  "reviews.title": "ماذا يقول المرضى<br />على <em>جوجل</em>.",
  "reviews.count": "25 تقييمًا على جوجل",
  "reviews.cta": "اقرأ كل التقييمات",
  "reviews.write": "اكتب تقييمًا",
  "reviews.note":
    "التقييمات معروضة كما نُشرت على جوجل. يتغيّر التقييم وعدده على جوجل، لا على هذه الصفحة.",
  "reviews.q1":
    "«لا أستطيع أن أكون أكثر سعادة بالنتيجة. الدكتور معاذ الخطيب طبيب استثنائي ومتمكّن من عمله. من أول استشارة كان مهنيًا وواضحًا وصادقًا، وجعلني أثق تمامًا أنني في الأيدي الصحيحة…»",
  "reviews.q1.by": "عزام هبا <span>· تقييم على جوجل</span>",
  "reviews.q2":
    "«تجربة رائعة! الطبيب مهني ومنتبه جدًا. العيادة جميلة جدًا ونظيفة وجوّها مرحّب. كل من يعمل فيها لطيف ومرحّب. أحببت تجربتي وسأعود بالتأكيد. أنصح بها بشدة!»",
  "reviews.q2.by": "زين دبّاس <span>· تقييم على جوجل</span>",
  "reviews.q3":
    "«من أفضل التجارب التي مررت بها مع طبيب. ما لمسني حقًا لم يكن الاستشارة نفسها فقط، بل الصدق والنزاهة وراءها…»",
  "reviews.q3.by": "نوّار نهار <span>· تقييم على جوجل</span>",

  "book.eyebrow": "الاستشارات",
  "book.title": "لنبدأ<br />بحوار.",
  "book.lede": "الاستشارة الأولى 45 دقيقة مع طبيب، 95 د.أ، تُحتسب من قيمة أي علاج تحجزه خلال 30 يومًا.",
  "book.visit": "الزيارة",
  "book.visit.text": "مجمع الحجر الأسود، 101<br />عمّان، الأردن",
  "book.hours": "ساعات العمل",
  "book.hours.text": "السبت–الخميس &nbsp;10:00–19:00<br />الجمعة &nbsp;مغلق",
  "book.contact": "التواصل",
  "book.wa": "واتساب: ‎+962 77 506 0100‎",

  "form.title": "اطلب موعدًا",
  "form.name": "الاسم الكامل",
  "form.phone": "الهاتف",
  "form.email": "البريد الإلكتروني",
  "form.interest": "أرغب في",
  "form.opt1": "استشارة أولى",
  "form.opt2": "صحة البشرة والجلسات",
  "form.opt3": "الحقن وتحديد الملامح",
  "form.opt4": "الليزر وتجديد البشرة",
  "form.opt5": "برنامج حب الشباب والوردية",
  "form.opt6": "شيء آخر",
  "form.messageLabel": "هل هناك ما يجب أن نعرفه؟",
  "form.optional": "(اختياري)",
  "form.submit": "اطلب الموعد",
  "form.note": "نرد خلال يوم عمل واحد. بياناتك لا تُشارك مع أي جهة.",
  "form.altLead": "تفضّل أن تكتب؟",
  "form.altLink": "احجز موعدك على واتساب",

  "contact.waTitle": "تواصل معنا على واتساب",
  "contact.waText":
    "راسل العيادة على ‎+962 77 506 0100‎. خلال ساعات العمل نرد عادة خلال دقائق.",
  "contact.waChat": "محادثة على واتساب",
  "contact.waBook": "احجز موعدك",

  "contact.eyebrow": "تواصل معنا",
  "contact.title": "تعال لزيارتنا.",
  "contact.visit": "الزيارة",
  "contact.visit.text": "مجمع الحجر الأسود، 101<br />عمّان، الأردن",
  "contact.maps": "افتح في الخرائط",
  "contact.call": "اتصل بنا",
  "contact.callNote": "السبت–الخميس، 10:00–19:00",
  "contact.email": "البريد الإلكتروني",
  "contact.emailNote": "نرد خلال يوم عمل واحد.",
  "contact.follow": "تابعنا",
  "contact.igMeta": "@la.pureclinic · 24.7 ألف متابع",
  "contact.fbMeta": "LaPure clinic · 6 آلاف متابع",

  "footer.address": "عيادة تجميل وعناية بالبشرة<br />مجمع الحجر الأسود، 101<br />عمّان، الأردن",
  "footer.legal": "عيادة مرخّصة · د. معاذ الخطيب",
  "footer.rights": "جميع الحقوق محفوظة.",
  "footer.bottom": "النتائج تختلف من شخص لآخر. جميع العلاجات تخضع للاستشارة ومدى ملاءمتها طبيًا.",
};

const STRINGS = {
  en: {
    title: "LaPure — Medical Clinic, Amman",
    desc: "LaPure Medical Clinic in Amman — doctor-led skin, injectables, laser and body treatments. Considered results, natural outcomes, and time to be heard.",
    open: "Open menu",
    close: "Close menu",
    error: "Please check the highlighted fields and try again.",
    success: (name) =>
      `Thank you, ${name}. Your request has been received — our team will call you within one working day.`,
    switchTo: "العربية",
    switchLabel: "Switch to Arabic",
  },
  ar: {
    title: "LaPure — عيادة طبية، عمّان",
    desc: "عيادة LaPure الطبية في عمّان — علاجات بشرة وحقن وليزر وتحديد ملامح بإشراف طبي، ونتائج طبيعية ووقت كافٍ للاستماع إليك.",
    open: "افتح القائمة",
    close: "أغلق القائمة",
    error: "يرجى التحقق من الحقول المحددة والمحاولة مرة أخرى.",
    success: (name) =>
      `شكرًا ${name}. تم استلام طلبك — وسيتواصل معك فريقنا خلال يوم عمل واحد.`,
    switchTo: "English",
    switchLabel: "Switch to English",
  },
};

let lang = "en";
const strings = () => STRINGS[lang];

const WA_NUMBER = "962775060100";
const WA_TEXT = {
  chat: {
    en: "Hello LaPure, I have a question.",
    ar: "مرحبًا LaPure، لدي استفسار.",
  },
  book: {
    en: "Hello LaPure, I would like to book an appointment.",
    ar: "مرحبًا LaPure، أرغب في حجز موعد.",
  },
};

const waLinks = Array.from(document.querySelectorAll("[data-wa]"));

const applyWaText = () => {
  waLinks.forEach((link) => {
    const kind = link.getAttribute("data-wa") === "book" ? "book" : "chat";
    link.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(WA_TEXT[kind][lang])}`;
  });
};

const i18nNodes = Array.from(document.querySelectorAll("[data-i18n]")).map((el) => ({
  el,
  key: el.getAttribute("data-i18n"),
  en: el.tagName === "OPTION" ? el.textContent : el.innerHTML,
}));

const langToggle = document.getElementById("langToggle");
const langLabel = document.getElementById("langLabel");
const metaDesc = document.querySelector('meta[name="description"]');

const applyLang = (next, persist = true) => {
  lang = next === "ar" ? "ar" : "en";
  const copy = strings();

  i18nNodes.forEach(({ el, key, en }) => {
    const value = lang === "ar" && AR[key] ? AR[key] : en;
    if (el.tagName === "OPTION") el.textContent = value;
    else el.innerHTML = value;
  });

  applyWaText();

  const root = document.documentElement;
  root.setAttribute("lang", lang);
  root.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");
  document.body.classList.toggle("lang-ar", lang === "ar");

  document.title = copy.title;
  if (metaDesc) metaDesc.setAttribute("content", copy.desc);

  langLabel.textContent = copy.switchTo;
  langToggle.setAttribute("aria-label", copy.switchLabel);
  langToggle.setAttribute("aria-pressed", lang === "ar" ? "true" : "false");
  navToggle.setAttribute("aria-label", nav.classList.contains("is-open") ? copy.close : copy.open);

  if (persist) {
    try {
      localStorage.setItem("lapure-lang", lang);
    } catch (e) {
      /* storage unavailable — language just won't persist */
    }
  }
};

langToggle.addEventListener("click", () => applyLang(lang === "ar" ? "en" : "ar"));

let savedLang = null;
try {
  savedLang = localStorage.getItem("lapure-lang");
} catch (e) {
  savedLang = null;
}
applyLang(savedLang === "ar" ? "ar" : "en", false);

/* ---------- Social gallery: random photo slideshow ---------- */

const IG_PHOTOS = [
  { src: "images/social/ig-1.jpg", pos: "50% 40%", alt: "A LaPure post about hair loss and Exosome treatment" },
  { src: "images/social/ig-2.jpg", pos: "50% 30%", alt: "Dr. Moath Alkhatib in a LaPure video about cosmetic treatment" },
  { src: "images/social/ig-3.jpg", pos: "50% 35%", alt: "Dr. Moath Alkhatib answering a question on a LaPure video" },
  { src: "images/social/ig-4.jpg", pos: "50% 35%", alt: "Dr. Moath Alkhatib talking about beauty standards on camera" },
  { src: "images/social/ig-5.jpg", pos: "50% 50%", alt: "A defined cupid's bow after lip enhancement at LaPure" },
  { src: "images/social/ig-6.jpg", pos: "50% 50%", alt: "Acne scarring assessment chart from a LaPure skin consultation" },
  { src: "images/social/ig-7.jpg", pos: "50% 50%", alt: "Hydrated, balanced lip volume after filler at LaPure" },
  { src: "images/social/ig-8.jpg", pos: "50% 30%", alt: "Dr. Moath Alkhatib in the LaPure studio" },
  { src: "images/social/ig-9.jpg", pos: "50% 40%", alt: "Dr. Moath Alkhatib at the LaPure reception desk" },
  { src: "images/social/ig-10.jpg", pos: "50% 35%", alt: "A guest doctor on a LaPure video" },
  { src: "images/social/ig-11.jpg", pos: "50% 50%", alt: "A client with a brightening facial mask at LaPure" }
];

const igTiles = Array.from(document.querySelectorAll("#social .social-tile"));

if (igTiles.length > 1 && IG_PHOTOS.length > 1) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const shown = new Set(
    igTiles.map((tile) => tile.querySelector("img.is-active").getAttribute("src"))
  );
  let deck = [];

  const shuffle = (list) => {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const swap = out[i];
      out[i] = out[j];
      out[j] = swap;
    }
    return out;
  };

  const nextPhoto = () => {
    if (!deck.length) deck = shuffle(IG_PHOTOS);
    const index = deck.findIndex((photo) => !shown.has(photo.src));
    if (index < 0) return null;
    return deck.splice(index, 1)[0];
  };

  const changeTile = (tile) => {
    if (tile.dataset.busy === "1") return;
    const current = tile.querySelector("img.is-active");
    const back = tile.querySelector("img:not(.is-active)");
    if (!current || !back) return;

    const photo = nextPhoto();
    if (!photo) return;

    let revealed = false;
    const reveal = () => {
      if (revealed) return;
      revealed = true;
      back.classList.add("is-active");
      current.classList.remove("is-active");
      shown.delete(current.getAttribute("src"));
      shown.add(photo.src);
      current.removeAttribute("src");
      current.removeAttribute("alt");
      tile.dataset.busy = "0";
    };

    tile.dataset.busy = "1";
    back.style.objectPosition = photo.pos;
    back.alt = photo.alt;
    back.onload = reveal;
    back.onerror = () => {
      tile.dataset.busy = "0";
      back.onload = null;
      back.onerror = null;
    };
    back.src = photo.src;
    if (back.complete && back.naturalWidth) reveal();
  };

  if (!calm) {
    let inView = true;

    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          inView = entry.isIntersecting;
        });
      }).observe(document.getElementById("social"));
    }

    setInterval(() => {
      if (document.hidden || !inView) return;
      changeTile(igTiles[Math.floor(Math.random() * igTiles.length)]);
    }, 3600);

    setTimeout(() => {
      IG_PHOTOS.forEach((photo) => {
        const preload = new Image();
        preload.src = photo.src;
      });
    }, 2500);
  }
}

/* ---------- Reveal on scroll ---------- */

const revealTargets = document.querySelectorAll(
  ".hero-copy, .hero-media, .value, .card, .split-media, .split-copy, .person, .team-cta, .quotes blockquote, .social-tile, .social-follow, .book-copy, .booking-form, .treatment-list, .contact-whatsapp, .contact-card"
);

if ("IntersectionObserver" in window) {
  revealTargets.forEach((el) => el.classList.add("reveal"));
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -60px 0px" }
  );
  revealTargets.forEach((el) => observer.observe(el));
}

/* ---------- Appointment request — client-side confirmation only ---------- */

const form = document.getElementById("bookingForm");
const note = document.getElementById("formNote");

if (form) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const required = ["name", "phone", "email"];
    let valid = true;

    required.forEach((id) => {
      const field = document.getElementById(id);
      const value = field.value.trim();
      const isEmail = id === "email";
      const ok = isEmail ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) : value.length > 1;
      field.classList.toggle("has-error", !ok);
      if (!ok && valid) field.focus();
      if (!ok) valid = false;
    });

    if (!valid) {
      note.textContent = strings().error;
      note.classList.remove("is-success");
      return;
    }

    const name = document.getElementById("name").value.trim().split(" ")[0];
    note.textContent = strings().success(name);
    note.classList.add("is-success");
    form.reset();
  });
}

document.getElementById("year").textContent = new Date().getFullYear();
