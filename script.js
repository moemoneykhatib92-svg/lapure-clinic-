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

  "hero.eyebrow": "عيادة تجميل وعناية بالبشرة — تأسست 2020",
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
  "treat.c1.meta": "45–75 دقيقة",
  "treat.c2.title": "الحقن وتحديد الملامح",
  "treat.c2.text": "وصفات مضادّة للتجاعيد وفيلر جلدي يُحقن بتحفّظ، بأولوية للتشريح ودائمًا للنعومة.",
  "treat.c2.meta": "30–60 دقيقة",
  "treat.c3.title": "الليزر وتجديد البشرة",
  "treat.c3.text": "التصبغات والاحمرار وملمس البشرة تُعالج بأجهزة ليزر طبية وبروتوكول آمن على مراحل.",
  "treat.c3.meta": "45–90 دقيقة",
  "treat.c4.title": "زراعة الشعر",
  "treat.c4.text": "تصميم دقيق لخط الشعر وزراعة بكثافة طبيعية، بإشراف الطبيب.",
  "treat.c5.title": "نحت وتقليل الدهون",
  "treat.c5.text": "نحت جسم غير جراحي يستهدف مناطق الدهون العنيدة، يخطّطه الطبيب بعد تقييم كامل.",
  "treat.c6.title": "تجديد الندبات وآثار التمدد",
  "treat.c6.text": "جلسات ميكرونيدلينغ وليزر تُخفّف الندبات الجراحية وندبات حب الشباب وآثار التمدد، على مراحل.",
  "treat.also": "متوفّر أيضًا",
  "treat.l1": "برامج حب الشباب والوردية",
  "treat.l2": "تفتيح البشرة والكلف",
  "treat.l3": "الميكرونيدلينغ بالترددات الراديوية",
  "treat.l5": "مراجعة روتين العناية الموصوف",
  "treat.l6": "استشارة بشرة ما بعد انقطاع الطمث",

  "results.eyebrow": "قبل وبعد",
  "results.title": "نتائج من العيادة.",
  "results.note": "منشورات حقيقية من العيادة. تختلف النتائج من شخص لآخر.",

  "bar.call": "اتصل",
  "bar.wa": "واتساب",
  "bar.book": "احجز",

  "dev.eyebrow": "الأجهزة",
  "dev.title": "أجهزة العيادة.<br />تقنية تستحقها.",
  "dev.note": "نستخدم أجهزة طبية معتمدة فقط. هذه هي الأجهزة الموجودة في عيادتنا.",
  "dev.d1.name": "FRAX PRO",
  "dev.d1.sub": "تقنية ليزر كسري متقدمة.",
  "dev.d1.a1": "تجديد البشرة",
  "dev.d1.a2": "تخفيف الندبات",
  "dev.d1.a3": "تحسين التجاعيد",
  "dev.d1.a4": "تنشيط البشرة",
  "dev.d1.a5": "تحسين ملمس البشرة",
  "dev.d2.name": "MESOJECT",
  "dev.d2.sub": "تقنية ميزوثيرابي متقدمة بدون إبر.",
  "dev.d2.a1": "تنشيط البشرة",
  "dev.d2.a2": "ترطيب عميق",
  "dev.d2.a3": "تخفيف الخطوط الدقيقة",
  "dev.d2.a4": "تحسين ملمس البشرة",
  "dev.d2.a5": "إحياء البشرة",
  "dev.d3.name": "Light evo",
  "dev.d3.sub": "إزالة الشعر بالليزر بشكل احترافي. بشرة ناعمة. تقنية ليزر متقدمة.",
  "dev.d3.a1": "إزالة شعر فعّالة",
  "dev.d3.a2": "جلسات علاج سريعة",
  "dev.d3.a3": "نظام تبريد للبشرة",
  "dev.d3.a4": "علاجات للوجه والجسم",
  "dev.d3.a5": "أداء احترافي",
  "dev.d4.name": "7D Altramage",
  "dev.d4.sub": "شد الوجه بدون جراحة",
  "dev.d4.a1": "شدّ البشرة",
  "dev.d4.a2": "تخفيف التجاعيد",
  "dev.d4.a3": "تحديد خط الفك",
  "dev.d4.a4": "نحت الجسم",
  "dev.d4.a5": "أعماق علاج متعددة",
  "dev.d5.name": "HYDRA BEAUTY – MASTER BEAUTY",
  "dev.d5.a1": "تنظيف عميق للبشرة",
  "dev.d5.a2": "ترطيب مكثف",
  "dev.d5.a3": "تنظيف المسام",
  "dev.d5.a4": "تنشيط البشرة",
  "dev.d5.a5": "تقشير لطيف",
  "dev.d5.a6": "إشراقة للبشرة",
  "dev.d6.name": "Crystal Pro",
  "dev.d6.sub": "جهاز طبي للتبريد الذكي (تجميد الدهون) لنحت الجسم بدون جراحة.",
  "dev.d6.a1": "يعالج حتى أربع مناطق في الجلسة",
  "dev.d6.a2": "يبرّد الخلايا الدهنية حتى -12°م",
  "dev.d6.a3": "تقنية تبريد موحّد",
  "dev.d6.a4": "يتخلّص الجسم من الخلايا الدهنية تدريجيًا عبر الجهاز اللمفي",
  "dev.d6.a5": "نحت الجسم بدون جراحة",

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
  "book.lede": "الاستشارة الأولى 45 دقيقة مع طبيب، تُحتسب من قيمة أي علاج تحجزه خلال 30 يومًا.",
  "book.visit": "الزيارة",
  "book.visit.text": "مجمع الحجر الأسود، 101<br />عمّان، الأردن",
  "book.hours": "ساعات العمل",
  "book.hours.text": "السبت–الخميس &nbsp;10:00 صباحًا–7:00 مساءً<br />الجمعة &nbsp;مغلق",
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
  "contact.callNote": "السبت–الخميس، 10:00 صباحًا–7:00 مساءً",
  "contact.email": "البريد الإلكتروني",
  "contact.emailNote": "نرد خلال يوم عمل واحد.",
  "contact.follow": "تابعنا",
  "contact.igMeta": "@la.pureclinic · 24.7 ألف متابع",
  "contact.fbMeta": "LaPure clinic · 6 آلاف متابع",

  "cert.eyebrow": "الشهادات",
  "cert.title": "شهادات.<br />وتدريب. وتوثيق.",
  "cert.note": "شهادات ودورات أكملها د. معاذ الخطيب.",
  "cert.c1.title": "المؤتمر الدولي الأردني للتجميل (IJAC)",
  "cert.c1.source": "الأكاديمية العالمية للصحة · جامعة ماركوني",
  "cert.c2.title": "الأساس التشريحي لممارسة طب التجميل",
  "cert.c2.source": "جامعة العلوم التطبيقية الخاصة (ASU)",
  "cert.c3.title": "ورشة عملية: مجموعة حقن ميرز",
  "cert.c3.source": "Merz Aesthetics",
  "cert.c4.title": "تحديد خط الفك بفيلر KySense",
  "cert.c4.source": "KySense",
  "cert.c5.title": "تقييم تشريح الوجه وتجديد الوجه الكامل",
  "cert.c5.source": "Merz Aesthetics",
  "cert.c6.title": "جلول حمض الهيالورونيك الحيوية",
  "cert.c6.source": "Renée",

  "faq.eyebrow": "الأسئلة الشائعة",
  "faq.title": "أسئلة،<br /><em>لها جواب.</em>",
  "faq.note": "إجابات قصيرة عن أكثر الأسئلة التي نسمعها. لأي شيء آخر، استخدم الدردشة أو واتساب.",

  "footer.address": "عيادة تجميل وعناية بالبشرة<br />مجمع الحجر الأسود، 101<br />عمّان، الأردن",
  "footer.legal": "عيادة مرخّصة · د. معاذ الخطيب",
  "footer.rights": "جميع الحقوق محفوظة.",
  "footer.bottom": "النتائج تختلف من شخص لآخر. جميع العلاجات تخضع للاستشارة ومدى ملاءمتها طبيًا.",

  "chat.launcher": "تحدّث معنا",
  "chat.title": "الدردشة مع LaPure",
  "chat.sub": "نرد هنا خلال ساعات الدوام.",
  "chat.welcome": "مرحبًا! كيف يمكننا مساعدتك اليوم؟",
  "chat.namePlaceholder": "اسمك (اختياري)",
  "chat.placeholder": "اكتب رسالتك…",
  "chat.send": "إرسال",
  "chat.error": "تعذّر الاتصال. تحقق من اتصالك وحاول مرة أخرى.",
  "chat.rate": "أرسلت رسائل كثيرة. انتظر دقيقة وحاول مرة أخرى.",
};

const STRINGS = {
  en: {
    title: "LaPure — Medical Clinic, Amman",
    desc: "LaPure Medical Clinic in Amman — doctor-led skin, injectables, laser and body treatments. Considered results, natural outcomes, and time to be heard.",
    open: "Open menu",
    close: "Close menu",
    error: "Please check the highlighted fields and try again.",
    sending: "Sending your request…",
    failed: "We could not send your request. Please call us on +962 77 506 0100, or send it on WhatsApp below.",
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
    sending: "جارٍ إرسال طلبك…",
    failed: "لم نتمكّن من إرسال طلبك. يرجى الاتصال على ‎+962 77 506 0100‎ أو إرساله عبر واتساب أدناه.",
    success: (name) =>
      `شكرًا ${name}. تم استلام طلبك — وسيتواصل معك فريقنا خلال يوم عمل واحد.`,
    switchTo: "English",
    switchLabel: "Switch to English",
  },
};

let lang = "en";
const strings = () => STRINGS[lang];

// Editable site content, loaded from content.json (saved by admin.html).
let CONTENT = null;
const cmsText = (key, fallback) => {
  const entry = CONTENT && CONTENT.texts ? CONTENT.texts[key] : null;
  if (!entry) return fallback;
  const value = lang === "ar" ? entry.ar || entry.en : entry.en;
  return value || fallback;
};

// FAQ questions: the admin panel edits the list in content.json. This default
// list shows when content.json has no FAQ list yet.
const DEFAULT_FAQ = [
  {
    q: { en: "How do I book an appointment?", ar: "كيف أحجز موعدًا؟" },
    a: {
      en: "Send the appointment form on this page, message us on WhatsApp on +962 77 506 0100, or use the Chat with us button. We reply within one working day.",
      ar: "أرسل نموذج الموعد من هذه الصفحة، أو راسلنا على واتساب على ‎+962 77 506 0100‎، أو استخدم زر «تحدّث معنا». نرد خلال يوم عمل واحد.",
    },
  },
  {
    q: { en: "What are the clinic working hours?", ar: "ما هي ساعات عمل العيادة؟" },
    a: {
      en: "Saturday to Thursday, 10:00 AM to 7:00 PM. Friday is closed.",
      ar: "من السبت إلى الخميس، من 10:00 صباحًا حتى 7:00 مساءً. الجمعة مغلق.",
    },
  },
  {
    q: { en: "Where is the clinic?", ar: "أين تقع العيادة؟" },
    a: {
      en: "Black Stone Complex, 101, Amman, Jordan. Use the Open in maps link in the Contact section for directions.",
      ar: "مجمع الحجر الأسود، 101، عمّان، الأردن. استخدم رابط «افتح في الخرائط» في قسم تواصل معنا للاتجاهات.",
    },
  },
  {
    q: { en: "How long is the first consultation?", ar: "كم تستغرق الاستشارة الأولى؟" },
    a: {
      en: "About 45 minutes with the doctor. The consultation fee is counted from the price of any treatment you book within 30 days.",
      ar: "نحو 45 دقيقة مع الطبيب. تُحتسب قيمة الاستشارة من قيمة أي علاج تحجزه خلال 30 يومًا.",
    },
  },
  {
    q: { en: "Who does the consultations and treatments?", ar: "من يقوم بالاستشارات والعلاجات؟" },
    a: {
      en: "Dr. Moath Alkhatib, licensed doctor in aesthetic medicine and dermatology. He does every consultation and every treatment himself.",
      ar: "د. معاذ الخطيب، طبيب مرخّص في طب التجميل والجلدية. ينفّذ بنفسه كل استشارة وكل علاج.",
    },
  },
  {
    q: { en: "Can I ask a question in the chat?", ar: "هل يمكنني طرح سؤال في الدردشة؟" },
    a: {
      en: "Yes. Press Chat with us at the bottom of the page. During working hours we usually answer within minutes. Outside working hours, the chat sends the working hours.",
      ar: "نعم. اضغط «تحدّث معنا» في أسفل الصفحة. خلال ساعات العمل نرد عادة خلال دقائق. خارج ساعات العمل، ترسل لك الدردشة ساعات العمل.",
    },
  },
  {
    q: { en: "Do all treatments give the same result?", ar: "هل تعطي كل العلاجات النتيجة نفسها؟" },
    a: {
      en: "No. Results differ from person to person. Every treatment needs a consultation first to check that it suits you.",
      ar: "لا. تختلف النتائج من شخص لآخر. كل علاج يحتاج استشارة أولًا للتأكد من ملاءمته لك.",
    },
  },
];

// The FAQ list is built from content.json, so the admin panel can add, edit,
// reorder and remove questions. The text is written as plain text, not HTML.
const renderFaq = () => {
  const host = document.getElementById("faqList");
  if (!host) return;
  const openNow = new Set(
    Array.from(host.querySelectorAll("details"))
      .map((el, index) => (el.open ? index : -1))
      .filter((index) => index >= 0)
  );
  const source = CONTENT && Array.isArray(CONTENT.faq) ? CONTENT.faq : DEFAULT_FAQ;
  const pick = (entry) => {
    if (!entry || typeof entry !== "object") return "";
    const value = lang === "ar" ? entry.ar || entry.en : entry.en || entry.ar;
    return typeof value === "string" ? value.trim() : "";
  };
  host.textContent = "";
  source.forEach((item, index) => {
    const question = pick(item && item.q);
    const answer = pick(item && item.a);
    if (!question) return;
    const details = document.createElement("details");
    details.className = "faq-item";
    if (openNow.has(index)) details.open = true;
    const summary = document.createElement("summary");
    summary.textContent = question;
    details.append(summary);
    if (answer) {
      const text = document.createElement("p");
      text.textContent = answer;
      details.append(text);
    }
    host.append(details);
  });
};

// Before/after results: the admin panel edits this list in content.json. This
// default list shows when content.json has no results list yet.
const DEFAULT_RESULTS = [
  {
    src: "images/social/fb-6.jpg",
    alt: { en: "Before and after lip filler at LaPure", ar: "قبل وبعد فيلر الشفاه في LaPure" },
    caption: { en: "Lip filler — before and after", ar: "فيلر الشفاه — قبل وبعد" },
  },
  {
    src: "images/social/fb-3.jpg",
    alt: { en: "Before and after Frax Pro laser for acne scarring at LaPure", ar: "قبل وبعد ليزر Frax Pro لآثار حب الشباب في LaPure" },
    caption: { en: "Frax Pro laser — acne scarring, before and after", ar: "ليزر Frax Pro — آثار حب الشباب، قبل وبعد" },
  },
  {
    src: "images/social/fb-5.jpg",
    alt: { en: "Before and after body contouring with Cristal Pro at LaPure", ar: "قبل وبعد نحت الجسم بجهاز Cristal Pro في LaPure" },
    caption: { en: "Cristal Pro — body contouring, before and after", ar: "Cristal Pro — نحت الجسم، قبل وبعد" },
  },
];

let resultIndex = 0;

// Accept a file path from the site or a full image URL from another site.
const resultSrc = (value) => {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^\/\//.test(raw)) return "https:" + raw;
  if (/^www\./i.test(raw)) return "https://" + raw;
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return "";
  return raw;
};

// A picture from another site loads through the site image service. The service
// also handles links that block hotlinks, plain http links, and page links.
const RESULT_IMAGE_ORIGIN = /(^|\.)freebuff\.site$/i.test(location.hostname)
  ? ""
  : "https://lapure-clinic-31c711.freebuff.site";

// On GitHub Pages the site keeps its own copy of each result picture in
// images/results/. That copy loads from the same site, so results show even
// when the live site is slow or blocked on this network.
const resultLocal = (value) => {
  const match = /^\/api\/result-image\/([A-Za-z0-9-]+)$/.exec(value);
  return match && RESULT_IMAGE_ORIGIN ? "images/results/" + match[1] + ".jpg" : "";
};

const resultDisplay = (value) => {
  // Pictures uploaded in the admin panel live on the site itself.
  if (/^\/api\//.test(value)) {
    const local = resultLocal(value);
    return local || RESULT_IMAGE_ORIGIN + value;
  }
  if (/^https?:\/\//i.test(value)) {
    return RESULT_IMAGE_ORIGIN + "/api/image?url=" + encodeURIComponent(value);
  }
  return value;
};

let resultsFallback = false;

// Report what the results section does on this device, so a phone that shows
// no results can tell the server where it failed.
const DIAG_API = "https://lapure-clinic-31c711.freebuff.site/api/diag";
const reportDiag = (kind, data) => {
  try {
    const script = document.querySelector('script[src*="script.js"]');
    const payload = JSON.stringify(
      Object.assign(
        {
          kind,
          href: location.href,
          ua: navigator.userAgent,
          script: script ? script.getAttribute("src") : "",
        },
        data || {}
      )
    );
    fetch(DIAG_API, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch (error) {
    /* reporting must never break the page */
  }
};
const resultFailures = [];
let diagStateSent = false;
reportDiag("boot", {
  slidesAtStart: document.querySelectorAll("#results .results-slide").length,
});

const renderResults = (useBuiltIn = false) => {
  const stage = document.getElementById("resultsStage");
  const dots = document.getElementById("resultsDots");
  if (!stage || !dots) return;
  resultsFallback = useBuiltIn;
  const pick = (entry) => {
    if (!entry || typeof entry !== "object") return "";
    const value = lang === "ar" ? entry.ar || entry.en : entry.en || entry.ar;
    return typeof value === "string" ? value.trim() : "";
  };
  const source = !useBuiltIn && CONTENT && Array.isArray(CONTENT.results) ? CONTENT.results : DEFAULT_RESULTS;
  const items = source
    .map((item) => ({
      src: resultSrc(item && item.src),
      alt: pick(item && item.alt),
      caption: pick(item && item.caption),
    }))
    .filter((item) => item.src);

  stage.textContent = "";
  dots.textContent = "";
  const block = document.getElementById("results");

  if (!items.length) {
    if (block) block.hidden = true;
    return;
  }
  if (block) block.hidden = false;
  if (resultIndex < 0 || resultIndex >= items.length) resultIndex = 0;

  items.forEach((item, index) => {
    const active = index === resultIndex;
    const figure = document.createElement("figure");
    figure.className = "results-slide" + (active ? " is-active" : "");
    figure.setAttribute("aria-hidden", active ? "false" : "true");
    const img = document.createElement("img");
    const displaySrc = resultDisplay(item.src);
    img.src = displaySrc;
    img.dataset.source = item.src;
    img.dataset.displaySrc = displaySrc;
    img.alt = item.alt;
    img.loading = active ? "eager" : "lazy";
    img.referrerPolicy = "no-referrer";
    const caption = document.createElement("figcaption");
    caption.textContent = item.caption;
    figure.append(img, caption);
    stage.append(figure);

    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "device-dot" + (active ? " is-active" : "");
    dot.setAttribute("data-results-dot", String(index));
    dot.setAttribute("aria-label", `Show result ${index + 1}`);
    dot.setAttribute("aria-pressed", active ? "true" : "false");
    dots.append(dot);

    // On phones a picture can fail to load because of a weak connection.
    // Retry a few times before removing it, so a new result still shows.
    img.addEventListener("error", () => {
      if (!figure.isConnected) return;
      const attempt = Number(img.dataset.retried || "0");
      if (attempt < 3) {
        img.dataset.retried = String(attempt + 1);
        const delay = 800 * (attempt + 1);
        setTimeout(() => {
          if (!figure.isConnected) return;
          const base = (img.getAttribute("src") || img.dataset.displaySrc || "").split("?")[0];
          if (!base) return;
          img.src = base + "?_r=" + Date.now();
        }, delay);
        return;
      }
      const raw = img.dataset.source || "";
      const failure = { src: raw, tries: attempt };
      resultFailures.push(failure);
      fetch(raw, { cache: "no-store" })
        .then((res) => {
          failure.status = res.status;
          failure.type = res.headers.get("content-type") || "";
        })
        .catch((err) => {
          failure.net = String((err && err.message) || err);
        });
      // On another site the local copy may not be there yet. Try the live
      // site picture before giving up on this result.
      if (/^\/api\//.test(raw) && RESULT_IMAGE_ORIGIN && img.dataset.tried !== "live" && !/^https?:\/\//i.test(img.getAttribute("src") || "")) {
        img.dataset.tried = "live";
        img.dataset.retried = "0";
        img.src = RESULT_IMAGE_ORIGIN + raw;
        return;
      }
      if (/^https?:\/\//i.test(raw) && img.dataset.tried !== "direct" && img.getAttribute("src") !== raw) {
        img.dataset.tried = "direct";
        img.src = raw;
        return;
      }
      figure.remove();
      dot.remove();
      const left = stage.querySelectorAll(".results-slide");
      if (!left.length) {
        // If the pictures from content.json all fail to load on this device,
        // show the built-in clinic pictures so the section still appears.
        if (!resultsFallback) {
          const report = {
            contentLoaded: Boolean(CONTENT),
            contentResults: CONTENT && Array.isArray(CONTENT.results) ? CONTENT.results.length : -1,
            stamp: contentStamp,
            failures: resultFailures.slice(0, 12),
          };
          setTimeout(() => reportDiag("results-fallback", report), 1200);
          renderResults(true);
          return;
        }
        if (block) block.hidden = true;
        return;
      }
      const activeNow = Array.from(left).findIndex((slide) => slide.classList.contains("is-active"));
      showResult(activeNow >= 0 ? activeNow : 0);
    });
  });

  if (!useBuiltIn && CONTENT && !diagStateSent) {
    diagStateSent = true;
    setTimeout(() => {
      const slides = Array.from(stage.querySelectorAll(".results-slide"));
      const active = stage.querySelector(".results-slide.is-active img");
      reportDiag("results-state", {
        slides: slides.length,
        loaded: slides.filter((s) => {
          const i = s.querySelector("img");
          return i && i.complete && i.naturalWidth > 0;
        }).length,
        activeSrc: active ? active.getAttribute("src") : "",
        activeLoaded: Boolean(active && active.complete && active.naturalWidth > 0),
        failures: resultFailures.slice(0, 6),
      });
    }, 3000);
  }
};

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

const i18nAttrs = Array.from(document.querySelectorAll("[data-i18n-placeholder], [data-i18n-label]")).map((el) => ({
  el,
  placeholderKey: el.getAttribute("data-i18n-placeholder"),
  enPlaceholder: el.getAttribute("placeholder") || "",
  labelKey: el.getAttribute("data-i18n-label"),
  enLabel: el.getAttribute("aria-label") || "",
}));

const langToggle = document.getElementById("langToggle");
const langLabel = document.getElementById("langLabel");
const metaDesc = document.querySelector('meta[name="description"]');

const applyLang = (next, persist = true) => {
  lang = next === "ar" ? "ar" : "en";
  const copy = strings();

  i18nNodes.forEach(({ el, key, en }) => {
    const value = cmsText(key, lang === "ar" && AR[key] ? AR[key] : en);
    if (el.tagName === "OPTION") {
      const holder = document.createElement("textarea");
      holder.innerHTML = value;
      el.textContent = holder.value;
    } else el.innerHTML = value;
  });

  i18nAttrs.forEach(({ el, placeholderKey, enPlaceholder, labelKey, enLabel }) => {
    if (placeholderKey) {
      const value = cmsText(placeholderKey, lang === "ar" && AR[placeholderKey] ? AR[placeholderKey] : enPlaceholder);
      el.setAttribute("placeholder", value);
    }
    if (labelKey) {
      const value = cmsText(labelKey, lang === "ar" && AR[labelKey] ? AR[labelKey] : enLabel);
      el.setAttribute("aria-label", value);
    }
  });

  applyWaText();
  renderFaq();
  renderResults();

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
  { src: "images/social/ig-1.jpg", pos: "50% 25%", alt: "A LaPure post about hair loss and Exosome treatment" },
  { src: "images/social/ig-5.jpg", pos: "50% 50%", alt: "A defined cupid's bow after lip enhancement at LaPure" },
  { src: "images/social/ig-6.jpg", pos: "50% 50%", alt: "Acne scarring assessment chart from a LaPure skin consultation" },
  { src: "images/social/ig-7.jpg", pos: "50% 50%", alt: "Hydrated, balanced lip volume after filler at LaPure" },
  { src: "images/social/ig-11.jpg", pos: "50% 45%", alt: "A client with a brightening facial mask at LaPure" },
  { src: "images/social/fb-2.jpg", pos: "50% 50%", alt: "Facebook: LaPure Cristal Pro post about stubborn fat" },
  { src: "images/social/fb-3.jpg", pos: "50% 40%", alt: "Facebook: LaPure Fraz Pro before and after acne scarring" },
  { src: "images/social/fb-4.jpg", pos: "50% 30%", alt: "Facebook: LaPure post on fractional laser and skin concerns" },
  { src: "images/social/fb-5.jpg", pos: "50% 50%", alt: "Facebook: LaPure Cristal Pro post about targeted fat" },
  { src: "images/social/fb-6.jpg", pos: "50% 45%", alt: "Facebook: LaPure before and after of cheek skin texture" },
  { src: "images/social/fb-7.jpg", pos: "50% 50%", alt: "Facebook: LaPure HIFU post about non-surgical skin tightening" },
  { src: "images/social/fb-8.jpg", pos: "50% 50%", alt: "Facebook: LaPure Fraz Pro laser post and treatment photos" }
];

const igTiles = Array.from(document.querySelectorAll("#social .social-tile"));
let slideshowStarted = false;

// Live social photos: the booking service checks the clinic's Instagram and
// Facebook through the Meta Graph API every 10 minutes and keeps the newest
// 12 photos. The page asks for that list when it opens and then once a minute
// while the tab is visible.
const SOCIAL_ORIGIN = /(^|\.)freebuff\.site$/i.test(location.hostname)
  ? ""
  : "https://lapure-clinic-31c711.freebuff.site";
const SOCIAL_API = SOCIAL_ORIGIN + "/api/social";
const SOCIAL_CHECK_MS = 60 * 1000;

let socialSynced = [];
let socialSeen = null;
let socialPhotos = [];
let socialDeck = [];
let socialShown = new Set();
let socialFetching = false;
let socialFetchedAt = 0;
let socialInView = true;
let socialCalm = false;

const photoKey = (src) => {
  const value = String(src || "").trim();
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      const host = url.hostname.replace(/^www\./i, "");
      const path = url.pathname.replace(/\/+$/, "");
      const search = url.search;
      return (host + path + search).toLowerCase();
    } catch (error) {
      return value.toLowerCase();
    }
  }
  return value.replace(/^\.?\//, "").replace(/\/+$/, "").toLowerCase();
};

const localSocialPhotos = () =>
  CONTENT && Array.isArray(CONTENT.photos) && CONTENT.photos.length > 1 ? CONTENT.photos : IG_PHOTOS;

// Newest social photos replace the section pool when the service has them.
// The content.json pool stays in use until then.
const mergeSocialPhotos = () => {
  const source = socialSynced.length ? socialSynced : localSocialPhotos();
  const seen = new Set();
  socialPhotos = source.filter((photo) => {
    const key = photoKey(photo && photo.src);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  socialDeck = [];
};

const shufflePhotos = (list) => {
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
  if (!socialDeck.length) socialDeck = shufflePhotos(socialPhotos);
  let index = socialDeck.findIndex((photo) => !socialShown.has(photo.src));
  if (index < 0) {
    socialDeck = shufflePhotos(socialPhotos);
    index = socialDeck.findIndex((photo) => !socialShown.has(photo.src));
  }
  if (index < 0) return null;
  return socialDeck.splice(index, 1)[0];
};

const setTileLink = (tile, photo) => {
  const onFacebook = photo.platform === "fb" || String(photo.src || "").indexOf("images/social/fb-") === 0;
  tile.href = photo.link || (onFacebook ? "https://www.facebook.com/La.pureclinic/" : "https://www.instagram.com/la.pureclinic/");
  tile.setAttribute("aria-label", onFacebook ? "LaPure on Facebook" : "LaPure on Instagram");
};

const changeTile = (tile, picked) => {
  if (tile.dataset.busy === "1") return;
  const current = tile.querySelector("img.is-active");
  const back = tile.querySelector("img:not(.is-active)");
  if (!current || !back) return;

  const photo = picked || nextPhoto();
  if (!photo) return;

  let revealed = false;
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    back.classList.add("is-active");
    back.setAttribute("aria-hidden", "false");
    current.classList.remove("is-active");
    current.setAttribute("aria-hidden", "true");
    socialShown.delete(current.getAttribute("src"));
    socialShown.add(photo.src);
    current.removeAttribute("src");
    current.setAttribute("alt", "");
    setTileLink(tile, photo);
    tile.dataset.busy = "0";
  };

  tile.dataset.busy = "1";
  back.style.objectPosition = photo.pos || "50% 50%";
  back.alt = photo.alt || "";
  back.onload = reveal;
  back.onerror = () => {
    tile.dataset.busy = "0";
    back.onload = null;
    back.onerror = null;
  };
  back.src = photo.src;
  if (back.complete && back.naturalWidth) reveal();
};

const applySocialPhotos = (list) => {
  const incoming = (Array.isArray(list) ? list : [])
    .filter((photo) => photo && typeof photo.src === "string" && photo.src)
    .map((photo) => ({
      src: /^\/api\//.test(photo.src) ? SOCIAL_ORIGIN + photo.src : photo.src,
      pos: photo.pos || "50% 50%",
      alt: photo.alt || "",
      link: photo.link || "",
      platform: photo.platform === "fb" ? "fb" : "ig",
    }));
  const keys = new Set(incoming.map((photo) => photoKey(photo.src)));
  const added = incoming.filter((photo) => !socialSeen || !socialSeen.has(photoKey(photo.src)));
  socialSeen = keys;
  if (!added.length && incoming.length === socialSynced.length) return;

  socialSynced = incoming;
  mergeSocialPhotos();
  added.slice(0, 8).forEach((photo) => {
    const preload = new Image();
    preload.src = photo.src;
  });
  // Show the newest photo now. Then it joins the slideshow pool.
  if (added.length && slideshowStarted && !socialCalm && !document.hidden && socialInView) {
    changeTile(igTiles[Math.floor(Math.random() * igTiles.length)], added[0]);
  }
};

const checkSocialPhotos = async () => {
  if (socialFetching) return;
  if (socialFetchedAt && Date.now() - socialFetchedAt < SOCIAL_CHECK_MS) return;
  socialFetching = true;
  socialFetchedAt = Date.now();
  try {
    const response = await fetch(SOCIAL_API, { cache: "no-store", headers: { accept: "application/json" } });
    if (!response.ok) return;
    const data = await response.json();
    if (data && Array.isArray(data.photos)) applySocialPhotos(data.photos);
  } catch (error) {
    /* no social service here — the content.json photos stay */
  } finally {
    socialFetching = false;
  }
};

const startSocialUpdates = () => {
  checkSocialPhotos();
  setInterval(() => {
    if (!document.hidden) checkSocialPhotos();
  }, 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkSocialPhotos();
  });
};

const startSocialSlideshow = () => {
  mergeSocialPhotos();
  if (slideshowStarted || igTiles.length < 2) return;
  const settings = (CONTENT && CONTENT.settings) || {};
  if (settings.slideshow === false) return;

  const intervalMs = Math.max(1500, Number(settings.intervalMs) || 3600);
  slideshowStarted = true;
  socialCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  socialShown = new Set(
    igTiles
      .map((tile) => tile.querySelector("img.is-active"))
      .filter(Boolean)
      .map((img) => img.getAttribute("src"))
  );

  if (!socialCalm) {
    socialInView = true;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          socialInView = entry.isIntersecting;
        });
      }).observe(document.getElementById("social"));
    }

    setInterval(() => {
      if (document.hidden || !socialInView) return;
      changeTile(igTiles[Math.floor(Math.random() * igTiles.length)]);
    }, intervalMs);

    setTimeout(() => {
      socialPhotos.forEach((photo) => {
        const preload = new Image();
        preload.src = photo.src;
      });
    }, 2500);
  }
};

/* ---------- Devices slideshow: one device at a time ---------- */

/* ---------- Before & after slider ---------- */

// A result picture can stay unloaded on some phones until its slide is shown.
// Load the picture now and give it a new address once, so the phone really
// asks the server for it (setting the same address again does nothing).
const loadResultSlide = (slide) => {
  if (!slide) return;
  const img = slide.querySelector("img");
  if (!img) return;
  const wanted = img.dataset.displaySrc || img.getAttribute("src") || "";
  if (!wanted) return;
  if (img.complete && img.naturalWidth > 0) return;
  if (img.dataset.loadAsked === wanted) return;
  img.dataset.loadAsked = wanted;
  img.loading = "eager";
  const sep = wanted.includes("?") ? "&" : "?";
  img.src = wanted + sep + "_l=" + Date.now();
};

const showResult = (index) => {
  const slides = Array.from(document.querySelectorAll("#results .results-slide"));
  const dots = Array.from(document.querySelectorAll("#results .device-dot"));
  if (!slides.length) return;
  resultIndex = (index + slides.length) % slides.length;
  slides.forEach((slide, n) => {
    const on = n === resultIndex;
    slide.classList.toggle("is-active", on);
    slide.setAttribute("aria-hidden", on ? "false" : "true");
  });
  loadResultSlide(slides[resultIndex]);
  loadResultSlide(slides[(resultIndex + 1) % slides.length]);
  dots.forEach((dot, n) => {
    const on = n === resultIndex;
    dot.classList.toggle("is-active", on);
    dot.setAttribute("aria-pressed", on ? "true" : "false");
  });
};

const resultDotsHost = document.getElementById("resultsDots");
if (resultDotsHost) {
  document.querySelectorAll("#results [data-results]").forEach((button) => {
    button.addEventListener("click", () => {
      showResult(resultIndex + (button.getAttribute("data-results") === "prev" ? -1 : 1));
    });
  });
  resultDotsHost.addEventListener("click", (event) => {
    const dot = event.target.closest("[data-results-dot]");
    if (!dot) return;
    showResult(Number(dot.getAttribute("data-results-dot")) || 0);
  });
}

/* ---------- Devices slideshow: one device at a time ---------- */

const deviceSlides = Array.from(document.querySelectorAll("#devices .device-slide"));
const deviceDots = Array.from(document.querySelectorAll("#devices .device-dot"));
let deviceIndex = 0;
let deviceTimer = null;
let devicesInView = true;

const showDevice = (index) => {
  if (!deviceSlides.length) return;
  deviceIndex = (index + deviceSlides.length) % deviceSlides.length;
  deviceSlides.forEach((slide, n) => {
    const on = n === deviceIndex;
    slide.classList.toggle("is-active", on);
    slide.setAttribute("aria-hidden", on ? "false" : "true");
  });
  deviceDots.forEach((dot, n) => {
    const on = n === deviceIndex;
    dot.classList.toggle("is-active", on);
    dot.setAttribute("aria-pressed", on ? "true" : "false");
  });
};

const startDeviceTimer = () => {
  if (!deviceSlides.length) return;
  clearInterval(deviceTimer);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  deviceTimer = setInterval(() => {
    if (document.hidden || !devicesInView) return;
    showDevice(deviceIndex + 1);
  }, 5000);
};

if (deviceSlides.length) {
  document.querySelectorAll("#devices [data-device]").forEach((button) => {
    button.addEventListener("click", () => {
      showDevice(deviceIndex + (button.getAttribute("data-device") === "prev" ? -1 : 1));
      startDeviceTimer();
    });
  });
  deviceDots.forEach((dot) => {
    dot.addEventListener("click", () => {
      showDevice(Number(dot.getAttribute("data-device-dot")) || 0);
      startDeviceTimer();
    });
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        devicesInView = entry.isIntersecting;
      });
    }).observe(document.getElementById("devices"));
  }
  startDeviceTimer();
}

/* ---------- Reveal on scroll ---------- */

const revealTargets = document.querySelectorAll(
  ".hero-copy, .hero-media, .value, .card, .split-media, .split-copy, .person, .team-cta, .quotes blockquote, .social-tile, .social-follow, .book-copy, .booking-form, .treatment-list, .contact-whatsapp, .contact-card, .cert-card"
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

  // Safety net: also show anything already on screen. This covers anchor
  // links and jumps that skip past the observer.
  let revealQueued = false;
  const revealInView = () => {
    revealQueued = false;
    revealTargets.forEach((el) => {
      if (el.classList.contains("is-visible")) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        el.classList.add("is-visible");
        observer.unobserve(el);
      }
    });
  };
  const queueReveal = () => {
    if (revealQueued) return;
    revealQueued = true;
    requestAnimationFrame(revealInView);
  };
  window.addEventListener("scroll", queueReveal, { passive: true });
  window.addEventListener("resize", queueReveal, { passive: true });
  window.addEventListener("hashchange", () => {
    revealInView();
    setTimeout(revealInView, 450);
  });
  window.addEventListener("load", revealInView);
  revealInView();
}

/* ---------- Appointment request — sent to the booking API ---------- */

// The site form and the admin panel always use the live booking service.
const SITE_URL = "https://lapure-clinic-31c711.freebuff.site";
const HOSTED_ON_FREEBUFF = /(^|\.)freebuff\.site$/i.test(location.hostname);
const BOOKINGS_API = SITE_URL + "/api/bookings";

const form = document.getElementById("bookingForm");
const note = document.getElementById("formNote");
const defaultNote = note ? note.textContent : "";

if (form) {
  ["name", "phone", "email"].forEach((id) => {
    const field = document.getElementById(id);
    if (!field) return;
    field.addEventListener("input", () => {
      field.classList.remove("has-error");
      field.setAttribute("aria-invalid", "false");
      if (note.classList.contains("is-success")) {
        note.classList.remove("is-success");
        note.textContent = cmsText("form.note", defaultNote);
      }
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const required = ["name", "phone", "email"];
    let valid = true;

    required.forEach((id) => {
      const field = document.getElementById(id);
      const value = field.value.trim();
      const isEmail = id === "email";
      const ok = isEmail ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) : value.length > 1;
      field.classList.toggle("has-error", !ok);
      field.setAttribute("aria-invalid", ok ? "false" : "true");
      if (!ok && valid) field.focus();
      if (!ok) valid = false;
    });

    if (!valid) {
      note.textContent = strings().error;
      note.classList.remove("is-success");
      return;
    }

    const payload = {
      name: document.getElementById("name").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      email: document.getElementById("email").value.trim(),
      interest: document.getElementById("interest").value,
      message: document.getElementById("message").value.trim(),
    };

    const button = form.querySelector('button[type="submit"]');
    note.textContent = strings().sending;
    note.classList.remove("is-success");
    if (button) button.disabled = true;

    let sent = false;
    try {
      const response = await fetch(BOOKINGS_API, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      sent = response.ok;
    } catch (error) {
      sent = false;
    }

    if (button) button.disabled = false;

    if (!sent) {
      note.textContent = strings().failed;
      return;
    }

    note.textContent = strings().success(payload.name.split(" ")[0]);
    note.classList.add("is-success");
    form.reset();
  });
}

document.getElementById("year").textContent = new Date().getFullYear();

/* ---------- Editable content (content.json) ---------- */

const applyCmsImages = () => {
  if (!CONTENT || !CONTENT.images) return;
  document.querySelectorAll("[data-cms-img]").forEach((img) => {
    const src = CONTENT.images[img.getAttribute("data-cms-img")];
    if (src && img.getAttribute("src") !== src) img.src = src;
  });
};

/* ---------- Live chat ---------- */

const chatWidget = document.getElementById("chatWidget");
const chatLauncher = document.getElementById("chatLauncher");
const chatPanel = document.getElementById("chatPanel");
const chatClose = document.getElementById("chatClose");
const chatLog = document.getElementById("chatLog");
const chatForm = document.getElementById("chatForm");
const chatName = document.getElementById("chatName");
const chatInput = document.getElementById("chatInput");
const chatError = document.getElementById("chatError");
const chatSendBtn = chatForm ? chatForm.querySelector('button[type="submit"]') : null;

// Live chat always talks to the live site, even from the preview site or GitHub Pages,
// so every visitor message reaches the clinic admin panel in one place.
// The local dev server keeps its own test chats.
const CHAT_ORIGIN = /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)
  ? ""
  : "https://lapure-clinic-31c711.freebuff.site";
const CHAT_API = CHAT_ORIGIN + "/api/chat";
const CHAT_POLL_MS = 2000;
const CHAT_ID_KEY = "lapure-chat-id";
const CHAT_NAME_KEY = "lapure-chat-name";
const CHAT_HISTORY_KEY = "lapure-chat-history";

const chatCopy = (key, en, ar) => cmsText(key, lang === "ar" ? (AR[key] || ar) : en);

const newChatId = () => {
  if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
  return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 14);
};

let chatId = "";
let chatMessages = [];
let chatOpen = false;
let chatBusy = false;
let chatTimer = null;
let chatClinicSeen = "";

try {
  chatId = localStorage.getItem(CHAT_ID_KEY) || "";
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(chatId)) chatId = "";
  if (!chatId) {
    chatId = newChatId();
    localStorage.setItem(CHAT_ID_KEY, chatId);
  }
  if (chatName) chatName.value = localStorage.getItem(CHAT_NAME_KEY) || "";
} catch (error) {
  if (!chatId) chatId = newChatId();
}

// Saved chat history: the messages stay on this phone, so the visitor sees the
// old conversation at once when they come back, even before the page connects.
const chatHistoryRead = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(CHAT_HISTORY_KEY) || "null");
    if (saved && saved.id === chatId && Array.isArray(saved.messages)) {
      return saved.messages
        .filter((message) => message && typeof message.text === "string" && message.id)
        .slice(-200);
    }
  } catch (error) {
    /* storage may be off or the saved copy is not valid JSON */
  }
  return [];
};

const chatHistoryWrite = () => {
  try {
    localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify({ id: chatId, messages: chatMessages.slice(-200) }));
  } catch (error) {
    /* storage may be off */
  }
};

const chatSetError = (text) => {
  if (chatError) chatError.textContent = text || "";
};

// Notification sound for new clinic replies. Browsers allow sound only after
// the visitor touches or clicks the page, so the audio starts on first input.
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

const renderChat = () => {
  if (!chatLog) return;
  chatLog.textContent = "";

  const line = (sender, text, when) => {
    const bubble = document.createElement("div");
    bubble.className = "chat-msg chat-msg--" + (sender === "clinic" ? "clinic" : "visitor");
    const copy = document.createElement("span");
    copy.textContent = text;
    bubble.append(copy);
    if (when) {
      const date = new Date(when);
      if (!Number.isNaN(date.getTime())) {
        const time = document.createElement("span");
        time.className = "chat-msg-time";
        time.textContent = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        bubble.append(time);
      }
    }
    chatLog.append(bubble);
  };

  if (!chatMessages.length) {
    line("clinic", chatCopy("chat.welcome", "Hello! How can we help you today?", "مرحبًا! كيف يمكننا مساعدتك اليوم؟"), "");
  }
  chatMessages.forEach((message) => line(message.sender, message.text, message.createdAt));
  chatLog.scrollTop = chatLog.scrollHeight;
};

const loadChatMessages = async (silent) => {
  if (!chatId) return;
  try {
    const response = await fetch(`${CHAT_API}/messages?threadId=${encodeURIComponent(chatId)}`, { cache: "no-store" });
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json();
    const next = Array.isArray(data.messages) ? data.messages : [];
    const changed = next.length !== chatMessages.length || next.some((message, index) => message.id !== chatMessages[index].id);
    if (changed) {
      chatMessages = next;
      chatHistoryWrite();
      renderChat();
      const latestClinic = [...next].reverse().find((message) => message.sender === "clinic");
      if (latestClinic) {
        if (!chatClinicSeen) chatClinicSeen = latestClinic.id;
        else if (latestClinic.id !== chatClinicSeen) {
          chatClinicSeen = latestClinic.id;
          playChatSound();
        }
      }
    }
    if (!silent) chatSetError("");
  } catch (error) {
    if (!silent) {
      chatSetError(chatCopy("chat.error", "Could not connect. Check your connection and try again.", "تعذّر الاتصال. تحقق من اتصالك وحاول مرة أخرى."));
    }
  }
};

const stopChatPolling = () => {
  if (chatTimer) {
    clearInterval(chatTimer);
    chatTimer = null;
  }
};

// Check for clinic replies while the page is visible, even when the chat
// window is closed, so the notification sound plays when a reply arrives.
const startChatPolling = () => {
  stopChatPolling();
  chatTimer = setInterval(() => {
    if (document.hidden) return;
    loadChatMessages(true);
  }, CHAT_POLL_MS);
};

const openChat = () => {
  if (!chatWidget || !chatPanel) return;
  chatSoundReady();
  chatOpen = true;
  chatWidget.classList.add("is-open");
  chatPanel.hidden = false;
  chatLauncher.setAttribute("aria-expanded", "true");
  renderChat();
  loadChatMessages(true);
  startChatPolling();
  window.setTimeout(() => {
    if (chatInput) chatInput.focus();
  }, 50);
};

const closeChat = () => {
  if (!chatWidget || !chatPanel) return;
  chatOpen = false;
  chatWidget.classList.remove("is-open");
  chatPanel.hidden = true;
  chatLauncher.setAttribute("aria-expanded", "false");
  chatLauncher.focus();
};

const sendChatMessage = async (event) => {
  event.preventDefault();
  if (chatBusy || !chatInput) return;
  const text = chatInput.value.trim();
  if (!text) return;
  const nameValue = chatName ? chatName.value.trim() : "";
  chatBusy = true;
  if (chatSendBtn) chatSendBtn.disabled = true;
  chatSetError("");
  try {
    const response = await fetch(`${CHAT_API}/send`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ threadId: chatId, text, name: nameValue, lang }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const failure = new Error(data.error || "send failed");
      failure.status = response.status;
      throw failure;
    }
    chatMessages = Array.isArray(data.messages) ? data.messages : chatMessages;
    chatHistoryWrite();
    const seenClinic = [...chatMessages].reverse().find((message) => message.sender === "clinic");
    if (seenClinic) chatClinicSeen = seenClinic.id;
    chatInput.value = "";
    if (chatName) {
      try {
        localStorage.setItem(CHAT_NAME_KEY, nameValue);
      } catch (error) {
        /* storage may be off */
      }
    }
    renderChat();
    chatInput.focus();
  } catch (error) {
    chatSetError(
      error.status === 429
        ? chatCopy("chat.rate", "Too many messages. Wait a minute and try again.", "أرسلت رسائل كثيرة. انتظر دقيقة وحاول مرة أخرى.")
        : chatCopy("chat.error", "Could not send your message. Check your connection and try again.", "تعذّر إرسال رسالتك. تحقق من اتصالك وحاول مرة أخرى.")
    );
  } finally {
    chatBusy = false;
    if (chatSendBtn) chatSendBtn.disabled = false;
  }
};

if (chatWidget && chatLauncher && chatPanel && chatClose && chatForm) {
  document.addEventListener("pointerdown", chatSoundReady, { passive: true });
  document.addEventListener("keydown", chatSoundReady);
  chatLauncher.addEventListener("click", () => (chatOpen ? closeChat() : openChat()));
  chatClose.addEventListener("click", closeChat);
  chatForm.addEventListener("submit", sendChatMessage);
  if (chatInput) {
    chatInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        chatForm.requestSubmit();
      }
    });
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && chatOpen) closeChat();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) loadChatMessages(true);
  });
  const savedChat = chatHistoryRead();
  if (savedChat.length) {
    chatMessages = savedChat;
    const seenClinic = [...savedChat].reverse().find((message) => message.sender === "clinic");
    if (seenClinic) chatClinicSeen = seenClinic.id;
    renderChat();
  }
  startChatPolling();
  loadChatMessages(true);
  langToggle.addEventListener("click", () => {
    renderChat();
    chatSetError("");
  });
}

let contentStamp = "";
// Add a changing query string so mobile browsers (which can ignore
// cache: "no-store") always ask the server for the newest content.json.
const bustCache = (url) => url + (url.includes("?") ? "&" : "?") + "_=" + Date.now();
const loadContent = async () => {
  // On a hosted copy (such as GitHub Pages) the static content.json can lag
  // behind the live site. Read from the live site there so admin changes show.
  const contentUrl = HOSTED_ON_FREEBUFF ? "content.json" : (SITE_URL + "/content.json");
  try {
    const response = await fetch(bustCache(contentUrl), { cache: "no-store" });
    if (!response.ok) throw new Error(String(response.status));
    CONTENT = await response.json();
    contentStamp = String((CONTENT && CONTENT.updatedAt) || "");
    reportDiag("content-ok", {
      stamp: contentStamp,
      results: CONTENT && Array.isArray(CONTENT.results) ? CONTENT.results.length : -1,
    });
    applyLang(lang, false);
    applyCmsImages();
  } catch (error) {
    /* content.json missing — the text already in the page stays */
    reportDiag("content-fail", { url: contentUrl, error: String((error && error.message) || error) });
    try {
      const response = await fetch(bustCache("content.json"), { cache: "no-store" });
      if (response.ok) {
        CONTENT = await response.json();
        contentStamp = String((CONTENT && CONTENT.updatedAt) || "");
        applyLang(lang, false);
        applyCmsImages();
      }
    } catch (fallbackError) {
      /* leave the page text as it is */
    }
  }
  startSocialSlideshow();
  startSocialUpdates();

  // Check for new admin saves while the page is open, so new results show
  // on every device without a reload.
  let refreshTimer = null;
  const scheduleRefresh = (delay = 0) => {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      refreshTimer = null;
      refreshContent();
    }, delay);
  };
  const refreshContent = async () => {
    if (!contentStamp) return;
    // Do not skip when the tab is hidden: mobile browsers can report the
    // page as hidden for a moment when it becomes visible again.
    try {
      const response = await fetch(bustCache(contentUrl), { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      const stamp = String((data && data.updatedAt) || "");
      if (!stamp || stamp === contentStamp) return;
      contentStamp = stamp;
      CONTENT = data;
      // Reset the active result so a removed result does not leave a blank slide.
      resultIndex = 0;
      applyLang(lang, false);
      applyCmsImages();
    } catch (error) {
      /* keep the current content and try again next time */
    }
  };
  setInterval(() => {
    if (!document.hidden) refreshContent();
  }, 15000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) scheduleRefresh(300);
  });
  // Mobile browsers can restore the page from the back/forward cache, which
  // keeps the old DOM and pauses timers. Refresh when the page is shown again.
  window.addEventListener("pageshow", () => scheduleRefresh(300));
  window.addEventListener("focus", () => scheduleRefresh(300));
  window.addEventListener("online", () => scheduleRefresh(300));
  // Page Lifecycle API: refresh after the page is frozen and resumed on mobile.
  document.addEventListener("freeze", () => {});
  document.addEventListener("resume", () => scheduleRefresh(300));
};

loadContent();
