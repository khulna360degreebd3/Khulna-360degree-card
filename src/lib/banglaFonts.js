/**
 * Unified Bengali Font Registry for Khulna 360degree Photo Card Studio.
 * Combines 10 verified Google Fonts Bengali families (CORS-safe for Canvas PNG export),
 * 4 popular Bangladeshi newsroom system fonts, and SutonnyMJ (ANSI/Bijoy).
 */

export const BANGLA_FONTS = [
  {
    id: "Noto Serif Bengali",
    label: "Noto Serif Bengali — ক্লাসিক সংবাদপত্র (ডিফল্ট শিরোনাম)",
    cssFamily: '"Noto Serif Bengali", "Tiro Bangla", serif',
    headlineWeight: 800,
    subWeight: 700,
    dateWeight: 700,
    urlWeight: 600,
    isGoogle: true,
    isAnsi: false,
  },
  {
    id: "Hind Siliguri",
    label: "Hind Siliguri — মডার্ন নিউজ (ডিফল্ট সাব-হেডিং)",
    cssFamily: '"Hind Siliguri", "Noto Sans Bengali", sans-serif',
    headlineWeight: 700,
    subWeight: 700,
    dateWeight: 700,
    urlWeight: 600,
    isGoogle: true,
    isAnsi: false,
  },
  {
    id: "Noto Sans Bengali",
    label: "Noto Sans Bengali — বোল্ড হেডলাইন",
    cssFamily: '"Noto Sans Bengali", "Hind Siliguri", sans-serif',
    headlineWeight: 800,
    subWeight: 700,
    dateWeight: 700,
    urlWeight: 600,
    isGoogle: true,
    isAnsi: false,
  },
  {
    id: "Anek Bangla",
    label: "Anek Bangla — নিউজ হেডলাইন বোল্ড",
    cssFamily: '"Anek Bangla", "Hind Siliguri", sans-serif',
    headlineWeight: 800,
    subWeight: 700,
    dateWeight: 700,
    urlWeight: 600,
    isGoogle: true,
    isAnsi: false,
  },
  {
    id: "Baloo Da 2",
    label: "Baloo Da 2 — মোটা ডিসপ্লে",
    cssFamily: '"Baloo Da 2", "Hind Siliguri", sans-serif',
    headlineWeight: 800,
    subWeight: 700,
    dateWeight: 700,
    urlWeight: 600,
    isGoogle: true,
    isAnsi: false,
  },
  {
    id: "Alkatra",
    label: "Alkatra — স্টাইলিশ ক্যালিগ্রাফি",
    cssFamily: '"Alkatra", "Noto Serif Bengali", serif',
    headlineWeight: 700,
    subWeight: 600,
    dateWeight: 600,
    urlWeight: 500,
    isGoogle: true,
    isAnsi: false,
  },
  {
    id: "Tiro Bangla",
    label: "Tiro Bangla — সম্পাদকীয় সেরিফ",
    cssFamily: '"Tiro Bangla", "Noto Serif Bengali", serif',
    headlineWeight: 400,
    subWeight: 400,
    dateWeight: 400,
    urlWeight: 400,
    isGoogle: true,
    isAnsi: false,
  },
  {
    id: "Mina",
    label: "Mina — জিওমেট্রিক বাংলা",
    cssFamily: '"Mina", "Hind Siliguri", sans-serif',
    headlineWeight: 700,
    subWeight: 700,
    dateWeight: 700,
    urlWeight: 400,
    isGoogle: true,
    isAnsi: false,
  },
  {
    id: "Atma",
    label: "Atma — আকর্ষণীয় ডিসপ্লে",
    cssFamily: '"Atma", "Baloo Da 2", cursive',
    headlineWeight: 700,
    subWeight: 600,
    dateWeight: 600,
    urlWeight: 500,
    isGoogle: true,
    isAnsi: false,
  },
  {
    id: "Galada",
    label: "Galada — ক্যালিগ্রাফিক স্ক্রিপ্ট",
    cssFamily: '"Galada", "Noto Serif Bengali", cursive',
    headlineWeight: 400,
    subWeight: 400,
    dateWeight: 400,
    urlWeight: 400,
    isGoogle: true,
    isAnsi: false,
  },
  {
    id: "SolaimanLipi",
    label: "SolaimanLipi — সোলাইমান লিপি (পিসি ফন্ট)",
    cssFamily: '"SolaimanLipi", "Noto Serif Bengali", serif',
    headlineWeight: 700,
    subWeight: 700,
    dateWeight: 700,
    urlWeight: 400,
    isGoogle: false,
    isAnsi: false,
  },
  {
    id: "Kalpurush",
    label: "Kalpurush — কালপুরুষ (পিসি ফন্ট)",
    cssFamily: '"Kalpurush", "Noto Serif Bengali", serif',
    headlineWeight: 700,
    subWeight: 700,
    dateWeight: 700,
    urlWeight: 400,
    isGoogle: false,
    isAnsi: false,
  },
  {
    id: "Nikosh",
    label: "Nikosh — নিকষ (পিসি ফন্ট)",
    cssFamily: '"Nikosh", "Noto Serif Bengali", serif',
    headlineWeight: 700,
    subWeight: 700,
    dateWeight: 700,
    urlWeight: 400,
    isGoogle: false,
    isAnsi: false,
  },
  {
    id: "Siyam Rupali",
    label: "Siyam Rupali — সিয়াম রূপালী (পিসি ফন্ট)",
    cssFamily: '"Siyam Rupali", "Hind Siliguri", sans-serif',
    headlineWeight: 700,
    subWeight: 700,
    dateWeight: 700,
    urlWeight: 400,
    isGoogle: false,
    isAnsi: false,
  },
  {
    id: "SutonnyMJ",
    label: "SutonnyMJ (ANSI / বিজয়)",
    cssFamily: '"SutonnyMJ", "Noto Serif Bengali", sans-serif',
    headlineWeight: 700,
    subWeight: 700,
    dateWeight: 700,
    urlWeight: 400,
    isGoogle: false,
    isAnsi: true,
  },
];

export const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?" +
  [
    "family=Alkatra:wght@400;500;600;700",
    "family=Anek+Bangla:wght@400;500;600;700;800",
    "family=Atma:wght@400;500;600;700",
    "family=Baloo+Da+2:wght@400;500;600;700;800",
    "family=Galada",
    "family=Hind+Siliguri:wght@400;500;600;700",
    "family=Mina:wght@400;700",
    "family=Noto+Sans+Bengali:wght@400;500;600;700;800",
    "family=Noto+Serif+Bengali:wght@400;500;600;700;800",
    "family=Tiro+Bangla:ital@0;1",
    "display=swap",
  ].join("&");

const FONT_MAP = new Map(BANGLA_FONTS.map((f) => [f.id, f]));

export function getFontSpec(fontKey) {
  return FONT_MAP.get(fontKey) || FONT_MAP.get("Hind Siliguri");
}

/**
 * Force browser to download & activate the exact Bengali unicode-range subset
 * before HTML5 Canvas draws with it.
 */
export async function ensureCanvasFontLoaded(fontKey, weight) {
  if (typeof document === "undefined" || !document.fonts || !document.fonts.load) {
    return;
  }
  const spec = getFontSpec(fontKey);
  if (!spec || spec.isAnsi) return;
  const w = weight || spec.headlineWeight || 700;
  try {
    await Promise.all([
      document.fonts.load(`${w} 48px "${spec.id}"`, "খুলনা ৩৬০ ডিগ্রি ০১২৩৪৫৬৭৮৯"),
      document.fonts.load(`400 32px "${spec.id}"`, "খুলনা ৩৬০ ডিগ্রি ০১২৩৪৫৬৭৮৯"),
    ]);
  } catch {
    // ignore load error and fall back gracefully
  }
}
