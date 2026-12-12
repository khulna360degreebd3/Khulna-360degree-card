"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { formatDateToBangla, todayIso, toBanglaDigits } from "@/lib/banglaDate";
import { BANGLA_FONTS, ensureCanvasFontLoaded, getFontSpec } from "@/lib/banglaFonts";
import { isFontAvailable } from "@/lib/bijoyConverter";
import { CARD_HEIGHT, CARD_HEIGHT_NO_AD, CARD_WIDTH, renderCard } from "@/lib/cardRenderer";

const LOCAL_ADS_KEY = "khulna_360_local_ads_v1";

const SUB_SWATCHES = [
  { color: "#FFE066", title: "হলুদ" },
  { color: "#FFFFFF", title: "সাদা" },
  { color: "#A5F3FC", title: "হালকা নীল" },
  { color: "#FCA5A5", title: "হালকা গোলাপি" },
];

const HEADLINE_SWATCHES = [
  { color: "#FFFFFF", title: "সাদা" },
  { color: "#FFE066", title: "হলুদ" },
  { color: "#FEF08A", title: "হালকা হলুদ" },
  { color: "#F8FAFC", title: "অফ-হোয়াইট" },
];

const INITIAL_STATE = {
  mode: "news",
  photoFitMode: "cover",
  zoom: 100,
  offsetX: 0,
  offsetY: 0,
  speakerName: "",
  speakerTitle: "",
  subHeadline: "",
  subFontSize: 30,
  subFont: "Hind Siliguri",
  subColor: "#FFE066",
  headline: "",
  headlineFontSize: 58,
  headlineFont: "Hind Siliguri",
  headlineColor: "#FFFFFF",
  twoToneEnabled: false,
  highlightColor: "#FFE066",
  headlineShadowEnabled: true,
  headlineShadowColor: "#000000",
  headlineShadowBlur: 8,
  headlineShadowOffsetX: 0,
  headlineShadowOffsetY: 3,
  headlineShadowOpacity: 55,
  websiteUrl: "Khulna360degree",
  footerHandle: "Khulna360degree",
  showFooterLeft: true,
  showFooterRight: true,
  urlFontSize: 36,
  urlFont: "Noto Serif Bengali",
  selectedAdId: "none",
  dateValue: "",
  autoBanglaDate: true,
  showWeekday: false,
  customDateText: "",
  dateFont: "Noto Serif Bengali",
};

function loadAsset(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function readLocalFallbackAds() {
  try {
    const raw = localStorage.getItem(LOCAL_ADS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalFallbackAds(list) {
  try {
    localStorage.setItem(LOCAL_ADS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export default function PhotoCardStudio({ adminEmail = "" }) {
  const router = useRouter();
  const [cardState, setCardState] = useState(INITIAL_STATE);
  const [savedAds, setSavedAds] = useState([]);
  const [dbMode, setDbMode] = useState("checking");
  const [sutonnyInstalled, setSutonnyInstalled] = useState(false);
  const [usedSutonnyFallback, setUsedSutonnyFallback] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [assetsVersion, setAssetsVersion] = useState(0);

  const canvasRef = useRef(null);
  const photoInputRef = useRef(null);
  const adUploadInputRef = useRef(null);
  const toastTimerRef = useRef(null);
  const panStateRef = useRef({
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const assetsRef = useRef({
    brandLogo: null,
    redNewsBg: null,
    photoImg: null,
    customAdImg: null,
  });

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg("");
    }, 2800);
  }, []);

  const updateField = useCallback((patch) => {
    setCardState((prev) => ({ ...prev, ...patch }));
  }, []);

  // Initialize running date, brand assets, saved ads, DB health, and fonts
  useEffect(() => {
    let active = true;
    setCardState((prev) => ({ ...prev, dateValue: prev.dateValue || todayIso() }));

    async function bootstrap() {
      const [brandLogo, redNewsBg] = await Promise.all([
        loadAsset("/assets/khulna360-logo.png"),
        loadAsset("/assets/red-news-bg.jpg"),
      ]);
      if (!active) return;
      assetsRef.current.brandLogo = brandLogo;
      assetsRef.current.redNewsBg = redNewsBg;
      setAssetsVersion((v) => v + 1);

      try {
        const res = await fetch("/api/ads");
        if (!res.ok) throw new Error("Failed");
        const data = await res.json();
        if (active) setSavedAds(Array.isArray(data.ads) ? data.ads : []);
      } catch {
        if (active) setSavedAds(readLocalFallbackAds());
      }

      try {
        const hRes = await fetch("/api/health");
        if (hRes.ok) {
          const info = await hRes.json();
          if (active) setDbMode(info.db === "mongodb" ? "mongodb" : "local");
        }
      } catch {
        if (active) setDbMode("local");
      }

      if (document.fonts && document.fonts.ready) {
        await Promise.all([
          ensureCanvasFontLoaded("Noto Serif Bengali", 800),
          ensureCanvasFontLoaded("Hind Siliguri", 700),
          ensureCanvasFontLoaded("Noto Sans Bengali", 800),
          ensureCanvasFontLoaded("Anek Bangla", 800),
          ensureCanvasFontLoaded("Baloo Da 2", 800),
        ]);
        await document.fonts.ready;
        if (active) {
          setSutonnyInstalled(isFontAvailable("SutonnyMJ"));
          setAssetsVersion((v) => v + 1);
        }
      }
    }

    bootstrap();

    const handleFontDone = () => {
      if (active) setAssetsVersion((v) => v + 1);
    };
    if (document.fonts && document.fonts.addEventListener) {
      document.fonts.addEventListener("loadingdone", handleFontDone);
    }

    return () => {
      active = false;
      if (document.fonts && document.fonts.removeEventListener) {
        document.fonts.removeEventListener("loadingdone", handleFontDone);
      }
    };
  }, []);

  // Force-load newly selected Bengali fonts before Canvas draws
  useEffect(() => {
    let active = true;
    async function loadSelectedFonts() {
      await Promise.all([
        ensureCanvasFontLoaded(cardState.subFont, getFontSpec(cardState.subFont).subWeight),
        ensureCanvasFontLoaded(cardState.headlineFont, getFontSpec(cardState.headlineFont).headlineWeight),
        ensureCanvasFontLoaded(cardState.urlFont, getFontSpec(cardState.urlFont).urlWeight),
        ensureCanvasFontLoaded(cardState.dateFont, getFontSpec(cardState.dateFont).dateWeight),
      ]);
      if (active) {
        setAssetsVersion((v) => v + 1);
      }
    }
    loadSelectedFonts();
    return () => {
      active = false;
    };
  }, [cardState.subFont, cardState.headlineFont, cardState.urlFont, cardState.dateFont]);

  // Render canvas whenever state or assets change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const formatted = formatDateToBangla(cardState.dateValue, cardState.autoBanglaDate);
    let dateLine1 = formatted.line1;
    let dateLine2 = formatted.line2;
    if (cardState.customDateText.trim()) {
      const parts = cardState.customDateText.trim().split("|");
      dateLine1 = parts[0].trim();
      dateLine2 = parts[1] ? parts[1].trim() : formatted.line2;
    }

    const result = renderCard(
      canvas,
      { ...cardState, dateLine1, dateLine2 },
      assetsRef.current,
      sutonnyInstalled
    );
    setUsedSutonnyFallback(Boolean(result?.usedSutonnyFallback));
  }, [cardState, sutonnyInstalled, assetsVersion]);

  const readValidatedImageFile = useCallback(
    (file, onDataUrl) => {
      if (!file) return;
      const validTypes = ["image/png", "image/jpeg", "image/webp"];
      if (!validTypes.includes(file.type)) {
        showToast("শুধুমাত্র PNG, JPG বা WEBP ফাইল ব্যবহার করুন।");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        showToast("ছবির সাইজ ১০ এমবি-এর কম হতে হবে।");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => onDataUrl(reader.result);
      reader.readAsDataURL(file);
    },
    [showToast]
  );

  const handleNewsPhotoUpload = useCallback(
    (file) => {
      readValidatedImageFile(file, (dataUrl) => {
        const img = new Image();
        img.onload = () => {
          assetsRef.current.photoImg = img;
          setCardState((prev) => ({
            ...prev,
            photoFitMode: prev.photoFitMode || "cover",
            zoom: 100,
            offsetX: 0,
            offsetY: 0,
          }));
          setAssetsVersion((v) => v + 1);
          showToast("নতুন ছবি অটো-ফিট করা হয়েছে");
        };
        img.src = dataUrl;
      });
    },
    [readValidatedImageFile, showToast]
  );

  const selectAd = useCallback(
    (adId, adsList = savedAds) => {
      if (adId === "none") {
        assetsRef.current.customAdImg = null;
        updateField({ selectedAdId: "none" });
        return;
      }
      const found = adsList.find((item) => item.id === adId);
      if (!found) {
        assetsRef.current.customAdImg = null;
        updateField({ selectedAdId: "none" });
        return;
      }
      const img = new Image();
      img.onload = () => {
        assetsRef.current.customAdImg = img;
        setAssetsVersion((v) => v + 1);
      };
      img.src = found.url;
      updateField({ selectedAdId: adId });
    },
    [savedAds, updateField]
  );

  const handleUploadCustomAd = useCallback(
    (file) => {
      readValidatedImageFile(file, async (dataUrl) => {
        const cleanName = file.name.replace(/\.[^.]+$/, "").slice(0, 50) || "Custom Banner";
        try {
          const res = await fetch("/api/ads", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: cleanName, dataUrl }),
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || "Upload failed");
          }
          const { ad } = await res.json();
          const nextAds = [ad, ...savedAds];
          setSavedAds(nextAds);
          selectAd(ad.id, nextAds);
          showToast("কাস্টম বিজ্ঞাপন ব্যানার MongoDB-তে সংরক্ষিত হয়েছে");
        } catch {
          const localAd = {
            id: "local_" + Date.now(),
            name: cleanName,
            url: dataUrl,
            createdAt: new Date().toISOString(),
            isLocal: true,
          };
          const nextAds = [localAd, ...savedAds];
          setSavedAds(nextAds);
          writeLocalFallbackAds(nextAds.filter((a) => a.isLocal));
          selectAd(localAd.id, nextAds);
          showToast("কাস্টম ব্যানার লোকাল স্টোরেজে সংরক্ষিত হয়েছে");
        }
      });
    },
    [readValidatedImageFile, savedAds, selectAd, showToast]
  );

  const handleDeleteAd = useCallback(
    async (adId) => {
      const target = savedAds.find((a) => a.id === adId);
      if (!target) return;

      if (!target.isLocal) {
        try {
          await fetch(`/api/ads/${encodeURIComponent(adId)}`, { method: "DELETE" });
        } catch {
          // ignore network errors
        }
      }

      const nextAds = savedAds.filter((a) => a.id !== adId);
      setSavedAds(nextAds);
      writeLocalFallbackAds(nextAds.filter((a) => a.isLocal));

      if (cardState.selectedAdId === adId) {
        selectAd("none", nextAds);
      }
      showToast("বিজ্ঞাপন ব্যানার মুছে ফেলা হয়েছে");
    },
    [savedAds, cardState.selectedAdId, selectAd, showToast]
  );

  const handleModeSwitch = (mode) => {
    setCardState((prev) => {
      let nextFontSize = prev.headlineFontSize;
      if (mode === "quote" && prev.headlineFontSize === 58) nextFontSize = 48;
      if (mode === "news" && prev.headlineFontSize === 48) nextFontSize = 58;
      return { ...prev, mode, headlineFontSize: nextFontSize };
    });
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        showToast("কার্ড এক্সপোর্ট করা যায়নি!");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const now = new Date();
      const stamp = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
        "-",
        String(now.getHours()).padStart(2, "0"),
        String(now.getMinutes()).padStart(2, "0"),
        String(now.getSeconds()).padStart(2, "0"),
      ].join("");
      a.href = url;
      a.download = `khulna-360degree-${cardState.mode}-${stamp}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("ফটো কার্ড PNG হিসেবে ডাউনলোড হচ্ছে!");
    }, "image/png");
  };

  const handleCanvasPointerDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    panStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: cardState.offsetX,
      origY: cardState.offsetY,
    };
    canvas.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e) => {
    if (!panStateRef.current.dragging || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scale = CARD_WIDTH / rect.width;
    const dx = Math.round((e.clientX - panStateRef.current.startX) * scale);
    const dy = Math.round((e.clientY - panStateRef.current.startY) * scale);
    updateField({
      offsetX: Math.max(-450, Math.min(450, panStateRef.current.origX + dx)),
      offsetY: Math.max(-450, Math.min(450, panStateRef.current.origY + dy)),
    });
  };

  const handleCanvasPointerEnd = () => {
    panStateRef.current.dragging = false;
  };

  const handleCanvasWheel = (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 5 : -5;
    setCardState((prev) => ({
      ...prev,
      zoom: Math.max(50, Math.min(250, prev.zoom + delta)),
    }));
  };

  const headlineLength = cardState.headline.replace(/\*/g, "").length;
  const activeHeight = cardState.selectedAdId === "none" ? CARD_HEIGHT_NO_AD : CARD_HEIGHT;
  const adLabelText =
    dbMode === "mongodb"
      ? "বিজ্ঞাপন নির্বাচন করুন (MongoDB সংযুক্ত)"
      : "বিজ্ঞাপন নির্বাচন করুন (ডাটাবেজ সংরক্ষিত)";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-scroll">
          <header className="studio-header">
            <div className="studio-logo-box">
              <img
                src="/assets/sidebar-logo.png?v=3"
                alt="KHULNA 360degree"
                className="studio-logo-img"
              />
            </div>
            {adminEmail && (
              <div className="admin-bar">
                <span className="admin-email" title={adminEmail}>
                  <span className="admin-dot" />
                  {adminEmail}
                </span>
                <button
                  type="button"
                  className="logout-btn"
                  onClick={async () => {
                    await signOut({ redirect: false });
                    router.push("/login");
                    router.refresh();
                  }}
                >
                  লগআউট
                </button>
              </div>
            )}
          </header>

          <div className="mode-tabs" role="tablist" aria-label="কার্ডের ধরন">
            <button
              type="button"
              className={`mode-tab${cardState.mode === "news" ? " active" : ""}`}
              onClick={() => handleModeSwitch("news")}
              role="tab"
              aria-selected={cardState.mode === "news"}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <line x1="7" y1="9" x2="17" y2="9" />
                <line x1="7" y1="13" x2="13" y2="13" />
              </svg>
              নিউজ ফটো কার্ড
            </button>
            <button
              type="button"
              className={`mode-tab${cardState.mode === "quote" ? " active" : ""}`}
              onClick={() => handleModeSwitch("quote")}
              role="tab"
              aria-selected={cardState.mode === "quote"}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              উক্তি / বক্তব্য কার্ড
            </button>
          </div>

          {/* Section 1: Headline & Details */}
          <section className="control-section">
            <div className="section-heading">
              <span className="step-badge">১</span>
              <h2>শিরোনাম ও বিবরণ</h2>
            </div>

            {cardState.mode === "quote" && (
              <div className="two-col">
                <div className="field-group">
                  <label className="field-label" htmlFor="speakerNameInput">বক্তার নাম</label>
                  <input
                    id="speakerNameInput"
                    type="text"
                    className="text-input"
                    value={cardState.speakerName}
                    onChange={(e) => updateField({ speakerName: e.target.value })}
                    placeholder="যেমন: শেখ সালাহউদ্দিন"
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="speakerTitleInput">পদবি / পরিচয়</label>
                  <input
                    id="speakerTitleInput"
                    type="text"
                    className="text-input"
                    value={cardState.speakerTitle}
                    onChange={(e) => updateField({ speakerTitle: e.target.value })}
                    placeholder="যেমন: সভাপতি, খুলনা..."
                  />
                </div>
              </div>
            )}

            <div className="field-group">
              <label className="field-label" htmlFor="subHeadlineInput">উপ-শিরোনাম (Sub Headline)</label>
              <input
                id="subHeadlineInput"
                type="text"
                className="text-input"
                value={cardState.subHeadline}
                onChange={(e) => updateField({ subHeadline: e.target.value })}
                placeholder="সাবহেডিং এখানে লিখুন"
              />
            </div>

            <div className="slider-row">
              <div className="slider-header">
                <span>উপ-শিরোনাম ফন্ট সাইজ (Sub Font Size)</span>
                <span className="slider-value">{cardState.subFontSize}px</span>
              </div>
              <input
                type="range"
                min={18}
                max={72}
                value={cardState.subFontSize}
                onChange={(e) => updateField({ subFontSize: Number(e.target.value) })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="subFontSelect">উপ-শিরোনাম ফন্ট (Sub Font)</label>
              <select
                id="subFontSelect"
                className="select-input"
                value={cardState.subFont}
                onChange={(e) => updateField({ subFont: e.target.value })}
              >
                {BANGLA_FONTS.map((font) => (
                  <option key={font.id} value={font.id}>
                    {font.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="headlineInput">মূল শিরোনাম (Headline)</label>
              <textarea
                id="headlineInput"
                className="textarea-input"
                rows={3}
                value={cardState.headline}
                onChange={(e) => updateField({ headline: e.target.value })}
                placeholder="মূল হেডলাইন এখানে লিখুন"
              />
              <div className="textarea-meta">
                <span className="hint-text">টিপস: নির্দিষ্ট শব্দ রঙিন করতে *শব্দ* লিখুন</span>
                <span className="char-count">{toBanglaDigits(headlineLength)} অক্ষর</span>
              </div>
            </div>

            <div className="slider-row">
              <div className="slider-header">
                <span>মূল শিরোনাম ফন্ট সাইজ (Headline Font Size)</span>
                <span className="slider-value">{cardState.headlineFontSize}px</span>
              </div>
              <input
                type="range"
                min={28}
                max={110}
                value={cardState.headlineFontSize}
                onChange={(e) => updateField({ headlineFontSize: Number(e.target.value) })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="headlineFontSelect">মূল শিরোনাম ফন্ট (Headline Font)</label>
              <select
                id="headlineFontSelect"
                className="select-input"
                value={cardState.headlineFont}
                onChange={(e) => updateField({ headlineFont: e.target.value })}
              >
                {BANGLA_FONTS.map((font) => (
                  <option key={font.id} value={font.id}>
                    {font.label}
                  </option>
                ))}
              </select>
            </div>

            {usedSutonnyFallback && (
              <div className="sutonny-notice">
                SutonnyMJ ফন্টটি আপনার পিসিতে পাওয়া যায়নি; স্বয়ংক্রিয়ভাবে Unicode বাংলা ফন্টে রেন্ডার করা হয়েছে।
              </div>
            )}

            <div className="two-col color-section">
              <div>
                <label className="field-label">উপ-শিরোনামের রং</label>
                <div className="swatch-bar">
                  {SUB_SWATCHES.map((s) => (
                    <button
                      key={s.color}
                      type="button"
                      className={`swatch${cardState.subColor.toLowerCase() === s.color.toLowerCase() ? " active" : ""}`}
                      style={{ background: s.color }}
                      title={s.title}
                      onClick={() => updateField({ subColor: s.color })}
                    />
                  ))}
                  <label className="swatch swatch-picker" title="কাস্টম রং">
                    <input
                      type="color"
                      value={cardState.subColor}
                      onChange={(e) => updateField({ subColor: e.target.value })}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="field-label">মূল শিরোনামের রং</label>
                <div className="swatch-bar">
                  {HEADLINE_SWATCHES.map((s) => (
                    <button
                      key={s.color}
                      type="button"
                      className={`swatch${cardState.headlineColor.toLowerCase() === s.color.toLowerCase() ? " active" : ""}`}
                      style={{ background: s.color }}
                      title={s.title}
                      onClick={() => updateField({ headlineColor: s.color })}
                    />
                  ))}
                  <label className="swatch swatch-picker" title="কাস্টম রং">
                    <input
                      type="color"
                      value={cardState.headlineColor}
                      onChange={(e) => updateField({ headlineColor: e.target.value })}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="highlight-row">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={cardState.twoToneEnabled}
                  onChange={(e) => updateField({ twoToneEnabled: e.target.checked })}
                />
                <span>২য় লাইন হাইলাইট</span>
              </label>
              <div className="highlight-color-wrap">
                <span>হাইলাইট রং:</span>
                <input
                  type="color"
                  className="mini-color-picker"
                  value={cardState.highlightColor}
                  onChange={(e) => updateField({ highlightColor: e.target.value })}
                />
              </div>
            </div>

            <div className="subcard">
              <div className="highlight-row" style={{ padding: 0, background: "transparent", border: "none" }}>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={cardState.headlineShadowEnabled}
                    onChange={(e) => updateField({ headlineShadowEnabled: e.target.checked })}
                  />
                  <span>শিরোনামে শ্যাডো (Text Shadow)</span>
                </label>
                <div className="highlight-color-wrap">
                  <span>শ্যাডো রং:</span>
                  <input
                    type="color"
                    className="mini-color-picker"
                    value={cardState.headlineShadowColor}
                    disabled={!cardState.headlineShadowEnabled}
                    onChange={(e) => updateField({ headlineShadowColor: e.target.value })}
                  />
                </div>
              </div>

              {cardState.headlineShadowEnabled && (
                <>
                  <div className="two-col">
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>ব্লার (Blur)</span>
                        <span className="slider-value">{cardState.headlineShadowBlur}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={30}
                        value={cardState.headlineShadowBlur}
                        onChange={(e) => updateField({ headlineShadowBlur: Number(e.target.value) })}
                      />
                    </div>
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>গাঢ়ত্ব (Opacity)</span>
                        <span className="slider-value">{cardState.headlineShadowOpacity}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={cardState.headlineShadowOpacity}
                        onChange={(e) => updateField({ headlineShadowOpacity: Number(e.target.value) })}
                      />
                    </div>
                  </div>

                  <div className="two-col">
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>ডানে-বামে (X)</span>
                        <span className="slider-value">{cardState.headlineShadowOffsetX}px</span>
                      </div>
                      <input
                        type="range"
                        min={-15}
                        max={15}
                        value={cardState.headlineShadowOffsetX}
                        onChange={(e) => updateField({ headlineShadowOffsetX: Number(e.target.value) })}
                      />
                    </div>
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>উপরে-নিচে (Y)</span>
                        <span className="slider-value">{cardState.headlineShadowOffsetY}px</span>
                      </div>
                      <input
                        type="range"
                        min={-15}
                        max={20}
                        value={cardState.headlineShadowOffsetY}
                        onChange={(e) => updateField({ headlineShadowOffsetY: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>

          <div className="divider" />

          {/* Section 2: Photo */}
          <section className="control-section">
            <div className="section-heading">
              <span className="step-badge">২</span>
              <h2>{cardState.mode === "quote" ? "বক্তার ছবি" : "সংবাদের ছবি"}</h2>
            </div>

            <label className="field-label">ছবি আপলোড করুন</label>
            <div
              className={`dropzone${dragActive ? " dragover" : ""}`}
              tabIndex={0}
              role="button"
              aria-label="ছবি আপলোড করুন"
              onClick={() => photoInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  photoInputRef.current?.click();
                }
              }}
              onDragEnter={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setDragActive(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const file = e.dataTransfer?.files?.[0];
                if (file) handleNewsPhotoUpload(file);
              }}
            >
              <input
                ref={photoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleNewsPhotoUpload(file);
                  e.target.value = "";
                }}
              />
              <svg className="dropzone-icon" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              <div className="dropzone-title">ক্লিক করুন অথবা ছবি এখানে ড্রপ করুন</div>
              <div className="dropzone-sub">PNG, JPG, WEBP (সর্বোচ্চ ১০ এমবি)</div>
            </div>

            <div className="subcard">
              <div className="subcard-title">ছবি এডজাস্টমেন্ট (Zoom &amp; Drag)</div>

              <div className="slider-row">
                <div className="slider-header">
                  <span>জুম (Zoom)</span>
                  <span className="slider-value">{cardState.zoom}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={250}
                  value={cardState.zoom}
                  onChange={(e) => updateField({ zoom: Number(e.target.value) })}
                />
              </div>

              <div className="two-col">
                <div className="slider-row">
                  <div className="slider-header">
                    <span>Horizontal (X)</span>
                    <span className="slider-value">{cardState.offsetX}px</span>
                  </div>
                  <input
                    type="range"
                    min={-450}
                    max={450}
                    value={cardState.offsetX}
                    onChange={(e) => updateField({ offsetX: Number(e.target.value) })}
                  />
                </div>
                <div className="slider-row">
                  <div className="slider-header">
                    <span>Vertical (Y)</span>
                    <span className="slider-value">{cardState.offsetY}px</span>
                  </div>
                  <input
                    type="range"
                    min={-450}
                    max={450}
                    value={cardState.offsetY}
                    onChange={(e) => updateField({ offsetY: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="three-col action-btns">
                <button
                  type="button"
                  className={`btn-secondary${cardState.photoFitMode === "contain" ? " active" : ""}`}
                  onClick={() => updateField({ photoFitMode: "contain", zoom: 100, offsetX: 0, offsetY: 0 })}
                >
                  ফিট করুন
                </button>
                <button
                  type="button"
                  className={`btn-secondary${cardState.photoFitMode === "cover" ? " active" : ""}`}
                  onClick={() => updateField({ photoFitMode: "cover", zoom: 100, offsetX: 0, offsetY: 0 })}
                >
                  পূর্ণ ফ্রেম
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => updateField({ zoom: 100, offsetX: 0, offsetY: 0 })}
                >
                  রিসেট
                </button>
              </div>
            </div>
          </section>

          <div className="divider" />

          {/* Section 3: Website & Advertisement */}
          <section className="control-section">
            <div className="section-heading">
              <span className="step-badge">৩</span>
              <h2>ওয়েবসাইট ও বিজ্ঞাপন</h2>
            </div>

            <div className="two-col">
              <div className="field-group">
                <label className="checkbox-label" htmlFor="showFooterLeftToggle">
                  <input
                    id="showFooterLeftToggle"
                    type="checkbox"
                    checked={cardState.showFooterLeft}
                    onChange={(e) => updateField({ showFooterLeft: e.target.checked })}
                  />
                  <span>বাম পাশ (Web / Facebook)</span>
                </label>
                <input
                  id="websiteUrlInput"
                  type="text"
                  className="text-input"
                  value={cardState.websiteUrl}
                  disabled={!cardState.showFooterLeft}
                  onChange={(e) => updateField({ websiteUrl: e.target.value })}
                  placeholder="Khulna360degree"
                />
              </div>
              <div className="field-group">
                <label className="checkbox-label" htmlFor="showFooterRightToggle">
                  <input
                    id="showFooterRightToggle"
                    type="checkbox"
                    checked={cardState.showFooterRight}
                    onChange={(e) => updateField({ showFooterRight: e.target.checked })}
                  />
                  <span>ডান পাশ (YouTube)</span>
                </label>
                <input
                  id="footerHandleInput"
                  type="text"
                  className="text-input"
                  value={cardState.footerHandle}
                  disabled={!cardState.showFooterRight}
                  onChange={(e) => updateField({ footerHandle: e.target.value })}
                  placeholder="Khulna360degree"
                />
              </div>
            </div>

            <div className="slider-row">
              <div className="slider-header">
                <span>ফুটার টেক্সট ফন্ট সাইজ</span>
                <span className="slider-value">{cardState.urlFontSize}px</span>
              </div>
              <input
                type="range"
                min={18}
                max={44}
                value={cardState.urlFontSize}
                onChange={(e) => updateField({ urlFontSize: Number(e.target.value) })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="urlFontSelect">ইউআরএল ফন্ট (URL Font)</label>
              <select
                id="urlFontSelect"
                className="select-input"
                value={cardState.urlFont}
                onChange={(e) => updateField({ urlFont: e.target.value })}
              >
                {BANGLA_FONTS.map((font) => (
                  <option key={font.id} value={font.id}>
                    {font.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label">{adLabelText}</label>
              <div className="ad-grid">
                <div
                  className={`ad-card${cardState.selectedAdId === "none" ? " active" : ""}`}
                  onClick={() => selectAd("none")}
                >
                  <div className="ad-none-preview">বিজ্ঞাপন ছাড়া</div>
                  <div className="ad-label">বিজ্ঞাপন ছাড়া — 1080×1080</div>
                </div>

                {savedAds.map((ad) => (
                  <div
                    key={ad.id}
                    className={`ad-card${cardState.selectedAdId === ad.id ? " active" : ""}`}
                    onClick={() => selectAd(ad.id)}
                  >
                    <img className="ad-thumb" src={ad.url} alt={ad.name} />
                    <button
                      type="button"
                      className="ad-delete-btn"
                      title="মুছে ফেলুন"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteAd(ad.id);
                      }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        <path d="M10 11v6" />
                        <path d="M14 11v6" />
                      </svg>
                    </button>
                    <div className="ad-label">{ad.name}</div>
                  </div>
                ))}

                <button
                  type="button"
                  className="ad-upload-tile"
                  onClick={() => adUploadInputRef.current?.click()}
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  <span>+ কাস্টম ব্যানার</span>
                </button>
              </div>
              <input
                ref={adUploadInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUploadCustomAd(file);
                  e.target.value = "";
                }}
              />
            </div>
          </section>

          <div className="divider" />

          {/* Section 4: Date & Time */}
          <section className="control-section">
            <div className="section-heading">
              <span className="step-badge">৪</span>
              <h2>তারিখ ও সময়</h2>
            </div>

            <label className="field-label" htmlFor="dateInput">তারিখ সিলেক্ট করুন</label>
            <div className="date-row">
              <input
                id="dateInput"
                type="date"
                className="text-input date-input"
                value={cardState.dateValue}
                onChange={(e) => updateField({ dateValue: e.target.value })}
              />
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={cardState.autoBanglaDate}
                  onChange={(e) => updateField({ autoBanglaDate: e.target.checked })}
                />
                <span>অটো বাংলা কনভার্ট</span>
              </label>
            </div>

            <label className="checkbox-label weekday-toggle">
              <input
                type="checkbox"
                checked={cardState.showWeekday}
                onChange={(e) => updateField({ showWeekday: e.target.checked })}
              />
              <span>তারিখের নিচে বার দেখান (যেমন: মঙ্গলবার)</span>
            </label>

            <div className="field-group">
              <label className="field-label" htmlFor="customDateInput">তারিখের কাস্টম টেক্সট (ঐচ্ছিক)</label>
              <input
                id="customDateInput"
                type="text"
                className="text-input"
                value={cardState.customDateText}
                onChange={(e) => updateField({ customDateText: e.target.value })}
                placeholder="যেমন: ০৯ ডিসেম্বর ২০২৫"
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="dateFontSelect">তারিখের ফন্ট (Date Font)</label>
              <select
                id="dateFontSelect"
                className="select-input"
                value={cardState.dateFont}
                onChange={(e) => updateField({ dateFont: e.target.value })}
              >
                {BANGLA_FONTS.map((font) => (
                  <option key={font.id} value={font.id}>
                    {font.label}
                  </option>
                ))}
              </select>
            </div>
          </section>
        </div>

        <div className="sidebar-footer">
          <button type="button" className="btn-primary" onClick={handleDownloadPng}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            কার্ড ডাউনলোড করুন (PNG)
          </button>
        </div>
      </aside>

      <main className="preview-stage">
        <div className="preview-toolbar">
          <div className="preview-info">
            <span className="live-dot" />
            <span>
              লাইভ প্রিভিউ ({toBanglaDigits(CARD_WIDTH)} × {toBanglaDigits(activeHeight)} px)
            </span>
          </div>
          <div className="preview-tip">ছবি সরাতে কার্ডের ছবির ওপর ড্র্যাগ করুন বা হুইল দিয়ে জুম করুন</div>
        </div>

        <div className="canvas-frame-wrap">
          <canvas
            ref={canvasRef}
            id="cardCanvas"
            width={CARD_WIDTH}
            height={activeHeight}
            style={{ aspectRatio: `${CARD_WIDTH} / ${activeHeight}` }}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerEnd}
            onPointerCancel={handleCanvasPointerEnd}
            onWheel={handleCanvasWheel}
          />
        </div>
      </main>

      {toastMsg && (
        <div className="toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
