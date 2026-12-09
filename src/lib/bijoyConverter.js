/**
 * Unicode Bengali -> Bijoy (ANSI / SutonnyMJ) Converter + Local Font Detector.
 */

const PRE_KARS = {
  "\u09BF": "w", // ি
  "\u09C7": "‡", // ে
  "\u09C8": "‰", // ৈ
};

const POST_KARS = {
  "\u09BE": "v", // া
  "\u09C0": "x", // ী
  "\u09C1": "z", // ু
  "\u09C2": "~", // ূ
  "\u09C3": "„", // ৃ
  "\u09D7": "Š", // ৗ
  "\u0982": "s", // ং
  "\u0983": "t", // ঃ
  "\u0981": "u", // ঁ
};

const CONJUNCTS = {
  "ক্ষ্ম": "¶¥",
  "ক্ষ্ণ": "¶è",
  "ক্ষ": "¶",
  "ক্ত": "³",
  "ক্র": "µ",
  "ক্ল": "K¬",
  "ক্ক": "°",
  "ক্ট": "±",
  "ক্স": "·",
  "ঙ্ক": "¼",
  "ঙ্গ": "½",
  "চ্চ": "”P",
  "চ্ছ": "”Q",
  "জ্জ": "¾",
  "জ্ঞ": "Á",
  "ঞ্চ": "Â",
  "ঞ্ছ": "Ã",
  "ঞ্জ": "Ä",
  "ট্ট": "Æ",
  "ড্ড": "Ç",
  "ণ্ট": "È",
  "ণ্ঠ": "É",
  "ণ্ড": "Ê",
  "ত্ত": "Ë",
  "ত্থ": "Ì",
  "ত্র": "Î",
  "দ্দ": "Ï",
  "দ্ধ": "×",
  "দ্ব": "Ø",
  "দ্ভ": "™¢",
  "দ্ম": "Ù",
  "ন্ট": "›U",
  "ন্ড": "Û",
  "ন্ত": "š—",
  "ন্থ": "š’",
  "ন্দ": "›`",
  "ন্ধ": "Ü",
  "ন্ন": "bœ",
  "ন্ম": "b¥",
  "প্ট": "Þ",
  "প্ত": "ß",
  "প্প": "à",
  "প্স": "á",
  "ব্জ": "â",
  "ব্দ": "ã",
  "ব্ধ": "ä",
  "ব্ব": "eŸ",
  "ভ্র": "å",
  "ম্প": "¤ú",
  "ম্ফ": "ç",
  "ম্ব": "¤^",
  "ম্ভ": "¤¢",
  "ম্ম": "¤§",
  "ল্ক": "é",
  "ল্গ": "ê",
  "ল্ট": "ë",
  "ল্ড": "ì",
  "ল্প": "í",
  "ল্ম": "î",
  "ল্ল": "jø",
  "শ্চ": "ð",
  "শ্ল": "kø",
  "ষ্ক": "®‹",
  "ষ্ট": "ó",
  "ষ্ঠ": "ô",
  "ষ্ণ": "ò",
  "ষ্প": "®ú",
  "ষ্ফ": "®‹",
  "ষ্ম": "®§",
  "স্ক": "¯‹",
  "স্ট": "÷",
  "স্ত": "¯—",
  "স্থ": "¯’",
  "স্ন": "ø",
  "স্প": "¯ú",
  "স্ফ": "ù",
  "স্ব": "¯^",
  "স্ম": "¯§",
  "স্র": "mª",
  "হ্ণ": "nè",
  "হ্ন": "ý",
  "হ্ম": "þ",
  "হ্ল": "n¬",
  "ড়": "o",
  "ঢ়": "p",
  "য়": "q",
  "্য": "¨",
  "্র": "ª",
};

const SINGLE_MAP = {
  "অ": "A",
  "আ": "Av",
  "ই": "B",
  "ঈ": "C",
  "উ": "D",
  "ঊ": "E",
  "ঋ": "F",
  "এ": "G",
  "ঐ": "H",
  "ও": "I",
  "ঔ": "J",
  "ক": "K",
  "খ": "L",
  "গ": "M",
  "ঘ": "N",
  "ঙ": "O",
  "চ": "P",
  "ছ": "Q",
  "জ": "R",
  "ঝ": "S",
  "ঞ": "T",
  "ট": "U",
  "ঠ": "V",
  "ড": "W",
  "ঢ": "X",
  "ণ": "Y",
  "ত": "Z",
  "থ": "_",
  "দ": "`",
  "ধ": "a",
  "ন": "b",
  "প": "c",
  "ফ": "d",
  "ব": "e",
  "ভ": "f",
  "ম": "g",
  "য": "h",
  "র": "i",
  "ল": "j",
  "শ": "k",
  "ষ": "l",
  "স": "m",
  "হ": "n",
  "ড়": "o",
  "ঢ়": "p",
  "য়": "q",
  "ৎ": "r",
  "০": "0",
  "১": "1",
  "২": "2",
  "৩": "3",
  "৪": "4",
  "৫": "5",
  "৬": "6",
  "৭": "7",
  "৮": "8",
  "৯": "9",
  "।": "|",
  "॥": "||",
  "৳": "$",
  "\u09CD": "&",
  "\u200C": "",
  "\u200D": "",
};

const U_KAR_SPECIAL = {
  "গ": "¸",
  "হ": "û",
  "শ": "ï",
  "র": "iæ",
  "্র": "ªæ",
};

function isConsonant(ch) {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (code >= 0x0995 && code <= 0x09b9) || (code >= 0x09dc && code <= 0x09df);
}

const CONJUNCT_KEYS = Object.keys(CONJUNCTS).sort((a, b) => b.length - a.length);

function mapClusterBody(cluster) {
  let out = "";
  let i = 0;
  while (i < cluster.length) {
    let matched = false;
    for (let k = 0; k < CONJUNCT_KEYS.length; k++) {
      const key = CONJUNCT_KEYS[k];
      if (cluster.startsWith(key, i)) {
        out += CONJUNCTS[key];
        i += key.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      const ch = cluster[i];
      if (ch === "\u09CD") {
        const next = cluster[i + 1];
        if (next === "য") {
          out += "¨";
          i += 2;
        } else if (next === "র") {
          out += "ª";
          i += 2;
        } else if (next === "ব") {
          out += "^";
          i += 2;
        } else if (next === "ম") {
          out += "¥";
          i += 2;
        } else if (next === "ন") {
          out += "œ";
          i += 2;
        } else if (next === "ল") {
          out += "¬";
          i += 2;
        } else {
          out += "&";
          i += 1;
        }
      } else {
        out += SINGLE_MAP[ch] !== undefined ? SINGLE_MAP[ch] : ch;
        i += 1;
      }
    }
  }
  return out;
}

function normalizeBengali(text) {
  return String(text || "")
    .replace(/\u09A1\u09BC/g, "ড়")
    .replace(/\u09A2\u09BC/g, "ঢ়")
    .replace(/\u09AF\u09BC/g, "য়");
}

export function convertUnicodeToBijoy(input) {
  const text = normalizeBengali(input);
  let result = "";
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    if (!isConsonant(ch)) {
      result += SINGLE_MAP[ch] !== undefined ? SINGLE_MAP[ch] : (POST_KARS[ch] || PRE_KARS[ch] || ch);
      i += 1;
      continue;
    }

    let hasRef = false;
    if (ch === "র" && text[i + 1] === "\u09CD" && isConsonant(text[i + 2])) {
      hasRef = true;
      i += 2;
    }

    let clusterEnd = i + 1;
    while (
      clusterEnd + 1 < text.length &&
      text[clusterEnd] === "\u09CD" &&
      isConsonant(text[clusterEnd + 1])
    ) {
      clusterEnd += 2;
    }

    const cluster = text.slice(i, clusterEnd);
    i = clusterEnd;

    let preKar = "";
    let postPart = "";

    while (i < text.length) {
      const mod = text[i];
      if (mod === "\u09CB") {
        preKar += "‡";
        postPart += "v";
        i += 1;
      } else if (mod === "\u09CC") {
        preKar += "‡";
        postPart += "Š";
        i += 1;
      } else if (PRE_KARS[mod]) {
        preKar += PRE_KARS[mod];
        i += 1;
      } else if (mod === "\u09C1") {
        if (cluster.endsWith("\u09CDর")) {
          postPart += "æ";
        } else if (U_KAR_SPECIAL[cluster]) {
          postPart += "\x00U_SPECIAL";
        } else {
          postPart += "z";
        }
        i += 1;
      } else if (POST_KARS[mod]) {
        postPart += POST_KARS[mod];
        i += 1;
      } else {
        break;
      }
    }

    let mappedCluster;
    if (postPart.includes("\x00U_SPECIAL")) {
      mappedCluster = U_KAR_SPECIAL[cluster];
      postPart = postPart.replace("\x00U_SPECIAL", "");
    } else {
      mappedCluster = mapClusterBody(cluster);
    }

    const refMark = hasRef ? "©" : "";
    result += preKar + mappedCluster + refMark + postPart;
  }

  return result;
}

export function isFontAvailable(fontName) {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const sample = "Avwg evsjvq Mvb MvB 123";
    ctx.font = "40px monospace";
    const baseWidth = ctx.measureText(sample).width;
    ctx.font = `40px "${fontName}", monospace`;
    const testWidth = ctx.measureText(sample).width;
    return Math.abs(testWidth - baseWidth) > 1.5;
  } catch {
    return false;
  }
}
