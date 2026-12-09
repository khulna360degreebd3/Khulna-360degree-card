/**
 * Bengali numeral and date formatting helpers.
 */
const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
const BN_MONTHS = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
];
const BN_WEEKDAYS = [
  "রবিবার",
  "সোমবার",
  "মঙ্গলবার",
  "বুধবার",
  "বৃহস্পতিবার",
  "শুক্রবার",
  "শনিবার",
];

export function toBanglaDigits(str) {
  return String(str).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

export function formatDateToBangla(dateStr, autoConvert) {
  if (!dateStr) return { line1: "", line2: "" };
  const parts = dateStr.split("-");
  if (parts.length !== 3) return { line1: dateStr, line2: "" };
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dt = new Date(year, month, day);
  if (Number.isNaN(dt.getTime())) return { line1: dateStr, line2: "" };

  if (!autoConvert) {
    const dd = String(day).padStart(2, "0");
    const enMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const enWeekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return {
      line1: `${dd} ${enMonths[dt.getMonth()]} ${year}`,
      line2: enWeekdays[dt.getDay()],
    };
  }

  const bnDay = toBanglaDigits(String(day).padStart(2, "0"));
  const bnYear = toBanglaDigits(String(year));
  const bnMonth = BN_MONTHS[dt.getMonth()] || "";
  const bnWeekday = BN_WEEKDAYS[dt.getDay()] || "";
  return {
    line1: `${bnDay} ${bnMonth} ${bnYear}`,
    line2: bnWeekday,
  };
}

export function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
