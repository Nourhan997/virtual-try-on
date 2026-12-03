export type Lang = "ar" | "en";

// Which language the page opens in. One line to flip.
export const DEFAULT_LANG: Lang = "ar";
export const isLang = (v: unknown): v is Lang => v === "ar" || v === "en";
export const dirOf = (lang: Lang) => (lang === "ar" ? "rtl" : "ltr");

// Error codes the service returns. The messages are what a shopper should read, in the request's `lang`.
export type ErrorCode = "unauthorized" | "bad_request" | "bad_image" | "capped" | "monthly_cap" | "slow_down" | "failed";

// Arabic copy is written gender-neutral: nouns instead of imperatives.
export const strings = {
  ar: {
    appName: "غرفة القياس",
    eyebrow: "تجربة الملابس قبل الشراء",
    headline: "جرّبوا القطعة على صورتكم.",
    sub: "صورة لك وصورة للقطعة، والنتيجة خلال أقل من دقيقة.",
    switchTo: "English",
    youLabel: "صورتك",
    youHint: "واقفة/واقف، بإضاءة جيدة",
    garmentLabel: "القطعة",
    garmentHint: "وحدها أو على عارض",
    add: "إضافة صورة",
    replace: "تغيير",
    partTitle: "ما الذي نُبدّله؟",
    parts: { top: "الجزء العلوي", bottom: "الجزء السفلي", full: "الطقم كاملًا" },
    tryOn: "تجربة القطعة",
    needBoth: "نحتاج الصورتين للبدء",
    ownPhoto: "الرجاء استخدام صورتكم الشخصية فقط.",
    privacy: "تُعالَج صورك ثم تُحذف فورًا. لا نحتفظ بأي شيء.",
    waiting: "جارٍ قياس القطعة…",
    loadingNote: "عادةً أقل من دقيقة",
    elapsed: (s: number) => `${s} ث`,
    resultCaption: "إطلالتك",
    tookSeconds: (s: number) => `خلال ${s} ثانية`,
    faceKept: "الوجه الأصلي محفوظ",
    save: "حفظ الصورة",
    tryAnother: "تجربة قطعة أخرى",
    errors: {
      unauthorized: "مفتاح الخدمة غير صحيح.",
      bad_request: "الطلب غير مكتمل: نحتاج صورتك وصورة القطعة.",
      bad_image: "تعذّرت قراءة إحدى الصورتين. جرّبوا صورة أوضح لشخص واقف، وصورة واضحة للقطعة.",
      capped: "غرفة القياس تستريح الآن 🌙 وصلنا إلى حدّ اليوم. نراكم غدًا!",
      monthly_cap: "وصل هذا المتجر إلى حدّ التجارب لهذا الشهر.",
      slow_down: "تجارب كثيرة في وقت قصير. استراحة بضع دقائق ثم نكمل.",
      failed: "لم تنجح التجربة هذه المرة. حاولوا مرة أخرى بعد لحظات.",
    },
  },
  en: {
    appName: "Fitting Room",
    eyebrow: "Try it on before you buy",
    headline: "Try the piece on your own photo.",
    sub: "One photo of you, one of the piece. The result in under a minute.",
    switchTo: "عربي",
    youLabel: "Your photo",
    youHint: "Standing, in good light",
    garmentLabel: "The garment",
    garmentHint: "On its own or on a model",
    add: "Add photo",
    replace: "Replace",
    partTitle: "What to swap",
    parts: { top: "Top", bottom: "Bottom", full: "Whole outfit" },
    tryOn: "Try it on",
    needBoth: "Add both photos to start",
    ownPhoto: "Please use only your own photo.",
    privacy: "Your photos are processed, then deleted. Nothing is stored.",
    waiting: "Fitting the garment…",
    loadingNote: "Usually under a minute",
    elapsed: (s: number) => `${s}s`,
    resultCaption: "Your look",
    tookSeconds: (s: number) => `in ${s} seconds`,
    faceKept: "Original face kept",
    save: "Save image",
    tryAnother: "Try another",
    errors: {
      unauthorized: "The service key is not valid.",
      bad_request: "The request is incomplete: we need your photo and the garment's photo.",
      bad_image: "We couldn't read one of the photos. Try a clear photo of a person standing, and a clear photo of the garment.",
      capped: "The fitting room is resting 🌙 We've reached today's limit. Come back tomorrow!",
      monthly_cap: "This store has reached its try-on limit for the month.",
      slow_down: "That's a lot of tries in a short time. Take a few minutes, then carry on.",
      failed: "That didn't work this time. Please try again in a moment.",
    },
  },
} satisfies Record<Lang, { errors: Record<ErrorCode, string>; [k: string]: unknown }>;

export type Strings = (typeof strings)["en"];
