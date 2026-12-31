"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import { formatDateToBangla, todayIso, toBanglaDigits } from "@/lib/banglaDate";
import { BANGLA_FONTS, ensureCanvasFontLoaded, getFontSpec } from "@/lib/banglaFonts";
import { isFontAvailable } from "@/lib/bijoyConverter";
import {
  CARD_HEIGHT,
  CARD_HEIGHT_NO_AD,
  CARD_WIDTH,
  buildStaticCardOverlay,
  renderCard,
  renderVideoFrameWithOverlay,
} from "@/lib/cardRenderer";

const LOCAL_ADS_KEY = "khulna_360_local_ads_v1";
const PAN_LIMIT = 900;
const ZOOM_MIN = 50;
const ZOOM_MAX = 300;

function clampPan(val) {
  return Math.max(-PAN_LIMIT, Math.min(PAN_LIMIT, Math.round(val)));
}

function clampZoom(val) {
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(val)));
}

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

const TOP_BOX_BG_SWATCHES = [
  { color: "#D9040B", title: "লাল" },
  { color: "#FFE066", title: "হলুদ" },
  { color: "#FFFFFF", title: "সাদা" },
  { color: "#111827", title: "কালো" },
];

const TOP_BOX_TEXT_SWATCHES = [
  { color: "#FFFFFF", title: "সাদা" },
  { color: "#111111", title: "কালো" },
  { color: "#FFE066", title: "হলুদ" },
  { color: "#C80008", title: "লাল" },
];

const INITIAL_STATE = {
  mode: "news",
  quoteLayout: "circle",
  quoteImageSize: 430,
  speakerName: "",
  speakerTitle: "",
  topBoxEnabled: false,
  topBoxText: "ব্রেকিং নিউজ",
  topBoxX: 540,
  topBoxY: 650,
  topBoxFontSize: 32,
  topBoxBgColor: "#D9040B",
  topBoxTextColor: "#FFFFFF",
  photoFitMode: "cover",
  photoFlipX: false,
  zoom: 100,
  offsetX: 0,
  offsetY: 0,
  videoAudioEnabled: true,
  subHeadline: "",
  subFontSize: 30,
  subFont: "Hind Siliguri",
  subColor: "#FFE066",
  headline: "",
  headlineFontSize: 64,
  headlineAutoFit: true,
  headlineLineHeight: 1.16,
  headlineOffsetY: 0,
  headlineAlign: "center",
  redPanelHeight: 348,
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
  websiteUrl: "khulna360degree",
  footerHandle: "@khulna360degree",
  footerCta: "বিস্তারিত কমেন্টে",
  showFooterLeft: true,
  showFooterCenter: false,
  showFooterRight: true,
  urlFontSize: 33,
  urlFont: "Arial",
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

function formatVideoTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

function isMobileDevice() {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
}

function pickSupportedVideoMime(hasAudio, mobile, preferWebm = false) {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) {
    return null;
  }
  let candidates;
  if (preferWebm) {
    candidates = hasAudio
      ? mobile
        ? [
            { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
            { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
            { mime: "video/webm", ext: "webm" },
          ]
        : [
            { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
            { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
            { mime: "video/webm", ext: "webm" },
          ]
      : mobile
      ? [
          { mime: "video/webm;codecs=vp8", ext: "webm" },
          { mime: "video/webm;codecs=vp9", ext: "webm" },
          { mime: "video/webm", ext: "webm" },
        ]
      : [
          { mime: "video/webm;codecs=vp9", ext: "webm" },
          { mime: "video/webm;codecs=vp8", ext: "webm" },
          { mime: "video/webm", ext: "webm" },
        ];
  } else if (hasAudio) {
    candidates = [
      { mime: "video/mp4;codecs=avc1,mp4a.40.2", ext: "mp4" },
      { mime: "video/mp4;codecs=avc1.42E028,mp4a.40.2", ext: "mp4" },
      { mime: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
      { mime: "video/mp4;codecs=avc1.4D4028,mp4a.40.2", ext: "mp4" },
      { mime: "video/mp4", ext: "mp4" },
      { mime: "video/mp4;codecs=avc1,opus", ext: "mp4" },
      ...(mobile
        ? [
            { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
            { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
            { mime: "video/webm", ext: "webm" },
          ]
        : [
            { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
            { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
            { mime: "video/webm", ext: "webm" },
          ]),
    ];
  } else {
    candidates = [
      { mime: "video/mp4;codecs=avc1", ext: "mp4" },
      { mime: "video/mp4;codecs=avc1.42E028", ext: "mp4" },
      { mime: "video/mp4;codecs=avc1.42E01E", ext: "mp4" },
      { mime: "video/mp4;codecs=avc1.4D4028", ext: "mp4" },
      { mime: "video/mp4", ext: "mp4" },
      ...(mobile
        ? [
            { mime: "video/webm;codecs=vp8", ext: "webm" },
            { mime: "video/webm;codecs=vp9", ext: "webm" },
            { mime: "video/webm", ext: "webm" },
          ]
        : [
            { mime: "video/webm;codecs=vp9", ext: "webm" },
            { mime: "video/webm;codecs=vp8", ext: "webm" },
            { mime: "video/webm", ext: "webm" },
          ]),
    ];
  }
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mime)) return c;
  }
  return { mime: "", ext: preferWebm ? "webm" : "mp4" };
}

export default function PhotoCardStudio({ adminEmail = "" }) {
  const [cardState, setCardState] = useState(INITIAL_STATE);
  const [savedAds, setSavedAds] = useState([]);
  const [dbMode, setDbMode] = useState("checking");
  const [sutonnyInstalled, setSutonnyInstalled] = useState(false);
  const [usedSutonnyFallback, setUsedSutonnyFallback] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [isDraggingTopBox, setIsDraggingTopBox] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [assetsVersion, setAssetsVersion] = useState(0);
  const [videoMeta, setVideoMeta] = useState({ name: "", duration: 0, url: "" });
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [exportingVideo, setExportingVideo] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedVideo, setExportedVideo] = useState(null);
  const [exportedDuration, setExportedDuration] = useState(0);
  const [exportError, setExportError] = useState("");
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const canvasRef = useRef(null);
  const exportCanvasRef = useRef(null);
  const photoInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const videoElRef = useRef(null);
  const adUploadInputRef = useRef(null);
  const toastTimerRef = useRef(null);
  const audioBridgeRef = useRef(null);
  const recorderRef = useRef(null);
  const exportCancelRef = useRef(false);
  const exportHasPlayedRef = useRef(false);
  const exportScaleRef = useRef(1);
  const exportCleanupRef = useRef(null);
  const exportStopRef = useRef(null);
  const wakeLockRef = useRef(null);
  const previewOverlayRef = useRef(null);
  const exportOverlayRef = useRef(null);
  const exportedVideoUrlRef = useRef("");
  const latestRenderStateRef = useRef({
    state: INITIAL_STATE,
    sutonnyInstalled: false,
  });
  const activePointersRef = useRef(new Map());
  const latestTransformRef = useRef({ zoom: 100, offsetX: 0, offsetY: 0 });
  const topBoxRectRef = useRef(null);
  const latestTopBoxPosRef = useRef({ x: 540, y: 650 });
  const panStateRef = useRef({
    dragging: false,
    target: "photo",
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const pinchStateRef = useRef({
    active: false,
    startDist: 0,
    origZoom: 100,
    midX: 0,
    midY: 0,
    origX: 0,
    origY: 0,
  });

  const assetsRef = useRef({
    brandLogo: null,
    redNewsBg: null,
    photoImg: null,
    videoEl: null,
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
        loadAsset("/assets/khulna360-logo.png?v=4"),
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
      const loaders = [
        ensureCanvasFontLoaded(cardState.subFont, getFontSpec(cardState.subFont).subWeight),
        ensureCanvasFontLoaded(cardState.headlineFont, getFontSpec(cardState.headlineFont).headlineWeight),
        ensureCanvasFontLoaded(cardState.dateFont, getFontSpec(cardState.dateFont).dateWeight),
      ];
      if (cardState.urlFont !== "Arial") {
        loaders.push(
          ensureCanvasFontLoaded(cardState.urlFont, getFontSpec(cardState.urlFont).urlWeight)
        );
      }
      await Promise.all(loaders);
      if (active) {
        setAssetsVersion((v) => v + 1);
      }
    }
    loadSelectedFonts();
    return () => {
      active = false;
    };
  }, [cardState.subFont, cardState.headlineFont, cardState.urlFont, cardState.dateFont]);

  // Keep latest transform values synced for multi-touch transitions
  useEffect(() => {
    latestTransformRef.current = {
      zoom: cardState.zoom,
      offsetX: cardState.offsetX,
      offsetY: cardState.offsetY,
    };
  }, [cardState.zoom, cardState.offsetX, cardState.offsetY]);

  useEffect(() => {
    latestTopBoxPosRef.current = {
      x: Number(cardState.topBoxX ?? 540),
      y: Number(cardState.topBoxY ?? 650),
    };
  }, [cardState.topBoxX, cardState.topBoxY]);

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

    const renderState = {
      ...cardState,
      dateLine1,
      dateLine2,
      isDraggingPhoto,
      isDraggingTopBox,
    };
    latestRenderStateRef.current = { state: renderState, sutonnyInstalled };

    const result = renderCard(
      canvas,
      renderState,
      assetsRef.current,
      sutonnyInstalled
    );
    topBoxRectRef.current = result?.topBoxRect || null;
    if (cardState.mode === "video") {
      previewOverlayRef.current = buildStaticCardOverlay(
        renderState,
        assetsRef.current,
        sutonnyInstalled,
        1
      );
    } else {
      previewOverlayRef.current = null;
    }
    setUsedSutonnyFallback(Boolean(result?.usedSutonnyFallback));
  }, [cardState, isDraggingPhoto, isDraggingTopBox, sutonnyInstalled, assetsVersion]);

  // Keep <video> mute state synced with toggle
  useEffect(() => {
    if (videoElRef.current) {
      videoElRef.current.muted = !cardState.videoAudioEnabled;
    }
  }, [cardState.videoAudioEnabled]);

  // Live animation loop while video is playing or exporting (paced FPS + overlay cache + fallback for stalled rAF)
  useEffect(() => {
    if (cardState.mode !== "video" || (!videoPlaying && !exportingVideo)) {
      return;
    }
    const mobile = isMobileDevice();
    const targetFps = mobile ? 24 : 30;
    const frameIntervalMs = Math.floor(1000 / targetFps) - 2;
    let rafId = 0;
    let lastDrawTs = 0;
    let lastUiUpdate = 0;
    let lastReportedPct = -1;
    let lastReportedSec = -1;
    let lastResumeAttempt = 0;
    let stopped = false;

    const drawFrame = (ts, fromFallback = false) => {
      if (stopped) return;
      const vid = videoElRef.current;

      if (exportingVideo && vid) {
        if (!vid.paused && vid.currentTime > 0.15) {
          exportHasPlayedRef.current = true;
        }
        if (
          exportHasPlayedRef.current &&
          (vid.ended || (vid.duration > 0 && vid.currentTime >= vid.duration - 0.05 && vid.paused))
        ) {
          if (typeof exportStopRef.current === "function") {
            exportStopRef.current();
          }
          stopped = true;
          return;
        }
        if (
          exportHasPlayedRef.current &&
          !exportCancelRef.current &&
          vid.paused &&
          !vid.ended &&
          vid.duration > 0 &&
          vid.currentTime < vid.duration - 0.25 &&
          ts - lastResumeAttempt >= 1000
        ) {
          lastResumeAttempt = ts;
          vid.play().catch(() => {});
        }
      }

      if (fromFallback && ts - lastDrawTs < frameIntervalMs * 1.6) {
        return;
      }
      if (!fromFallback && lastDrawTs > 0 && ts - lastDrawTs < frameIntervalMs) {
        return;
      }
      lastDrawTs = ts;

      const { state } = latestRenderStateRef.current;

      if (exportingVideo && exportCanvasRef.current) {
        renderVideoFrameWithOverlay(
          exportCanvasRef.current,
          { ...state, isDraggingPhoto: false, isExporting: true },
          assetsRef.current,
          exportOverlayRef.current,
          exportScaleRef.current
        );
      } else if (canvasRef.current) {
        renderVideoFrameWithOverlay(
          canvasRef.current,
          state,
          assetsRef.current,
          previewOverlayRef.current,
          1
        );
      }

      const uiInterval = exportingVideo ? 500 : 250;
      if (vid && ts - lastUiUpdate >= uiInterval) {
        lastUiUpdate = ts;
        const cur = vid.currentTime || 0;
        const curSec = Math.floor(cur);
        if (curSec !== lastReportedSec) {
          lastReportedSec = curSec;
          setVideoCurrentTime(cur);
        }
        if (exportingVideo && vid.duration > 0) {
          const pct = Math.min(99, Math.round((cur / vid.duration) * 100));
          if (pct !== lastReportedPct) {
            lastReportedPct = pct;
            setExportProgress(pct);
          }
        }
      }
    };

    const tick = (ts) => {
      if (stopped) return;
      drawFrame(ts, false);
      if (!stopped) rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    const intervalId = exportingVideo
      ? setInterval(() => drawFrame(performance.now(), true), Math.round(frameIntervalMs * 1.5))
      : null;

    return () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      if (intervalId) clearInterval(intervalId);
    };
  }, [cardState.mode, videoPlaying, exportingVideo]);

  // Clean up object URLs and pause video on unmount
  useEffect(() => {
    const vid = videoElRef.current;
    return () => {
      exportCancelRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore stop error
        }
      } else if (typeof exportCleanupRef.current === "function") {
        exportCleanupRef.current();
      }
      if (vid) {
        vid.pause();
        if (vid.src && vid.src.startsWith("blob:")) {
          URL.revokeObjectURL(vid.src);
        }
      }
      if (exportedVideoUrlRef.current) {
        URL.revokeObjectURL(exportedVideoUrlRef.current);
        exportedVideoUrlRef.current = "";
      }
      if (audioBridgeRef.current?.ctx) {
        audioBridgeRef.current.ctx.close().catch(() => {});
        audioBridgeRef.current = null;
      }
    };
  }, []);

  // Non-passive wheel listener for smooth zoom over canvas without page scroll
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 6 : -6;
      setCardState((prev) => ({
        ...prev,
        zoom: clampZoom(prev.zoom + delta),
      }));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      canvas.removeEventListener("wheel", onWheel);
    };
  }, []);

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
            photoFlipX: false,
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

  const handleNewsVideoUpload = useCallback(
    (file) => {
      if (!file) return;
      const isValidMime = file.type && file.type.startsWith("video/");
      const isValidExt = /\.(mp4|webm|mov|m4v|ogg|ogv)$/i.test(file.name || "");
      if (!isValidMime && !isValidExt) {
        showToast("শুধুমাত্র MP4, WEBM বা MOV ভিডিও ফাইল ব্যবহার করুন।");
        return;
      }
      if (file.size > 200 * 1024 * 1024) {
        showToast("ভিডিও ফাইলের সাইজ ২০০ এমবি-এর কম হতে হবে।");
        return;
      }

      const vid = videoElRef.current;
      if (!vid) return;
      if (exportedVideoUrlRef.current) {
        URL.revokeObjectURL(exportedVideoUrlRef.current);
        exportedVideoUrlRef.current = "";
      }
      setExportedVideo(null);
      if (vid.src && vid.src.startsWith("blob:")) {
        URL.revokeObjectURL(vid.src);
      }

      const blobUrl = URL.createObjectURL(file);
      vid.pause();
      vid.loop = true;
      vid.playsInline = true;
      vid.setAttribute("webkit-playsinline", "true");
      vid.muted = !cardState.videoAudioEnabled;
      vid.src = blobUrl;
      assetsRef.current.videoEl = vid;

      let settled = false;
      const finalizeLoad = () => {
        if (settled) return;
        settled = true;
        vid.removeEventListener("loadedmetadata", onMeta);
        vid.removeEventListener("loadeddata", finalizeLoad);
        vid.removeEventListener("canplay", finalizeLoad);
        setVideoMeta({
          name: file.name,
          duration: Number.isFinite(vid.duration) ? vid.duration : 0,
          url: blobUrl,
        });
        setVideoCurrentTime(0);
        setVideoPlaying(false);
        setCardState((prev) => ({
          ...prev,
          photoFitMode: prev.photoFitMode || "cover",
          photoFlipX: false,
          zoom: 100,
          offsetX: 0,
          offsetY: 0,
        }));
        setAssetsVersion((v) => v + 1);
        showToast("ভিডিও লোড হয়েছে! প্লে বা ডাউনলোড করুন");
      };

      const onMeta = () => {
        setVideoMeta({
          name: file.name,
          duration: Number.isFinite(vid.duration) ? vid.duration : 0,
          url: blobUrl,
        });
        // Prime first frame on Android Chrome / iOS Safari when readyState stays < 2
        if (vid.readyState < 2) {
          const prevMuted = vid.muted;
          vid.muted = true;
          const p = vid.play();
          if (p && typeof p.then === "function") {
            p.then(() => {
              vid.pause();
              try {
                vid.currentTime = 0;
              } catch {
                // ignore seek error
              }
              vid.muted = prevMuted;
              finalizeLoad();
            }).catch(() => {
              vid.muted = prevMuted;
              try {
                vid.currentTime = 0.01;
              } catch {
                // ignore seek error
              }
              finalizeLoad();
            });
          } else {
            vid.muted = prevMuted;
            finalizeLoad();
          }
        } else {
          finalizeLoad();
        }
      };

      vid.addEventListener("loadedmetadata", onMeta);
      vid.addEventListener("loadeddata", finalizeLoad);
      vid.addEventListener("canplay", finalizeLoad);
      vid.load();
    },
    [cardState.videoAudioEnabled, showToast]
  );

  const toggleVideoPlay = useCallback(async () => {
    const vid = videoElRef.current;
    if (!vid || !videoMeta.url) {
      showToast("আগে একটি ভিডিও আপলোড করুন।");
      return;
    }
    if (vid.paused) {
      try {
        vid.loop = true;
        vid.muted = !cardState.videoAudioEnabled;
        await vid.play();
        setVideoPlaying(true);
      } catch {
        showToast("ভিডিও প্লে করা যায়নি।");
      }
    } else {
      vid.pause();
      setVideoPlaying(false);
      setAssetsVersion((v) => v + 1);
    }
  }, [videoMeta.url, cardState.videoAudioEnabled, showToast]);

  const handleVideoSeek = useCallback((nextTime) => {
    const vid = videoElRef.current;
    if (!vid || !Number.isFinite(nextTime)) return;
    vid.currentTime = nextTime;
    setVideoCurrentTime(nextTime);
    const onSeeked = () => {
      vid.removeEventListener("seeked", onSeeked);
      setAssetsVersion((v) => v + 1);
    };
    vid.addEventListener("seeked", onSeeked);
  }, []);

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
    if (exportingVideo) {
      showToast("ভিডিও এক্সপোর্ট চলাকালীন মোড বদলানো যাবে না।");
      return;
    }
    if (mode !== "video" && videoElRef.current) {
      videoElRef.current.pause();
      setVideoPlaying(false);
    }
    updateField({ mode });
  };

  const handleCancelVideoExport = useCallback(() => {
    exportCancelRef.current = true;
    const vid = videoElRef.current;
    if (vid) {
      vid.pause();
      vid.loop = true;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        if (typeof exportCleanupRef.current === "function") {
          exportCleanupRef.current();
        }
      }
    } else if (typeof exportCleanupRef.current === "function") {
      exportCleanupRef.current();
    }
    setVideoPlaying(false);
    setExportingVideo(false);
    setExportProgress(0);
    setExportError("");
    setExportModalOpen(false);
    showToast("ভিডিও এক্সপোর্ট বাতিল করা হয়েছে");
  }, [showToast]);

  const handleShareExportedVideo = useCallback(async () => {
    if (!exportedVideo?.blob) return;
    try {
      const file = new File([exportedVideo.blob], exportedVideo.filename, {
        type: exportedVideo.mimeType || "video/mp4",
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: exportedVideo.filename });
        return;
      }
      showToast("এই ব্রাউজারে শেয়ার অপশন নেই; ডাউনলোড বাটনে ট্যাপ করুন।");
    } catch {
      // user cancelled share sheet
    }
  }, [exportedVideo, showToast]);

  const handleDownloadVideo = useCallback(
    (forceMute = false, forceWebm = false) => {
      const exportCanvas = exportCanvasRef.current || canvasRef.current;
      const vid = videoElRef.current;
      if (!exportCanvas || !vid || !videoMeta.url) {
        showToast("ডাউনলোড করার আগে একটি ভিডিও আপলোড করুন।");
        return;
      }
      if (
        typeof MediaRecorder === "undefined" ||
        typeof exportCanvas.captureStream !== "function"
      ) {
        setExportError(
          "আপনার ব্রাউজারে ভিডিও রেন্ডার সাপোর্টেড নয়। Chrome বা Safari-এর নতুন ভার্সন ব্যবহার করুন।"
        );
        setExportModalOpen(true);
        return;
      }

      const mobile = isMobileDevice();
      const useAudio = !forceMute && Boolean(cardState.videoAudioEnabled);
      const scale = mobile ? 720 / CARD_WIDTH : 1;
      exportScaleRef.current = scale;

      if (exportedVideoUrlRef.current) {
        URL.revokeObjectURL(exportedVideoUrlRef.current);
        exportedVideoUrlRef.current = "";
      }
      setExportedVideo(null);
      setExportedDuration(0);
      setExportError("");
      setExportModalOpen(true);
      exportCancelRef.current = false;
      exportHasPlayedRef.current = false;
      setIsDraggingPhoto(false);
      setExportingVideo(true);
      setExportProgress(0);
      setVideoPlaying(false);

      // Keep phone screen awake during export so the browser doesn't sleep/cut rendering short
      if (typeof navigator !== "undefined" && navigator.wakeLock?.request) {
        navigator.wakeLock
          .request("screen")
          .then((sentinel) => {
            if (exportCancelRef.current) {
              sentinel.release().catch(() => {});
            } else {
              wakeLockRef.current = sentinel;
            }
          })
          .catch(() => {});
      }

      const prevLoop = vid.loop;
      const prevMuted = vid.muted;
      vid.pause();
      vid.loop = false;
      vid.playsInline = true;
      if (vid.currentTime > 0.01) {
        try {
          vid.currentTime = 0;
        } catch {
          // ignore if seek is not ready yet
        }
      }

      // Pre-render static card overlay ONCE at export resolution, then draw initial clean frame
      const { state: latestState, sutonnyInstalled: hasSutonny } =
        latestRenderStateRef.current;
      exportOverlayRef.current = buildStaticCardOverlay(
        { ...latestState, isDraggingPhoto: false, isExporting: true },
        assetsRef.current,
        hasSutonny,
        scale
      );
      renderVideoFrameWithOverlay(
        exportCanvas,
        { ...latestState, isDraggingPhoto: false, isExporting: true },
        assetsRef.current,
        exportOverlayRef.current,
        scale
      );

      // Only attach audio when requested and NOT forceMuted (prevents mobile audio-clock freeze)
      let audioTracks = [];
      if (useAudio) {
        vid.muted = false;
        try {
          const vidStream =
            typeof vid.captureStream === "function"
              ? vid.captureStream()
              : typeof vid.mozCaptureStream === "function"
              ? vid.mozCaptureStream()
              : null;
          if (vidStream) {
            audioTracks = vidStream.getAudioTracks();
          }
        } catch {
          audioTracks = [];
        }

        if (audioTracks.length === 0 && !mobile) {
          try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
              if (!audioBridgeRef.current || audioBridgeRef.current.el !== vid) {
                const ctx = new AudioCtx();
                const source = ctx.createMediaElementSource(vid);
                const dest = ctx.createMediaStreamDestination();
                source.connect(dest);
                source.connect(ctx.destination);
                audioBridgeRef.current = { el: vid, ctx, dest };
              }
              if (audioBridgeRef.current.ctx.state === "suspended") {
                audioBridgeRef.current.ctx.resume().catch(() => {});
              }
              audioTracks = audioBridgeRef.current.dest.stream.getAudioTracks();
            }
          } catch {
            audioTracks = [];
          }
        }
      } else {
        vid.muted = true;
      }

      const fps = mobile ? 24 : 30;
      const videoBitsPerSecond = mobile ? 1_400_000 : 6_000_000;
      const canvasStream = exportCanvas.captureStream(fps);
      const canvasTracks = canvasStream.getVideoTracks();

      const createRecorder = (tracksToUse, includeAudio, useWebmFallback = forceWebm) => {
        const mimePick = pickSupportedVideoMime(includeAudio, mobile, useWebmFallback);
        const stream = new MediaStream(tracksToUse);
        const opts = { videoBitsPerSecond };
        if (mimePick?.mime) opts.mimeType = mimePick.mime;
        try {
          return { recorder: new MediaRecorder(stream, opts), mimePick };
        } catch {
          return {
            recorder: new MediaRecorder(stream),
            mimePick: { mime: "", ext: mimePick?.ext || (useWebmFallback ? "webm" : "mp4") },
          };
        }
      };

      let recInfo = createRecorder(
        [...canvasTracks, ...audioTracks],
        audioTracks.length > 0
      );
      let recorder = recInfo.recorder;
      let activeMime = recInfo.mimePick;
      const chunks = [];
      let recordingStarted = false;
      let stoppingStarted = false;
      let cleanedUp = false;
      let readyIntervalId = null;
      let readyTimeoutId = null;
      let stopTimerId = null;

      const clearReadyWaiters = () => {
        if (readyIntervalId) {
          clearInterval(readyIntervalId);
          readyIntervalId = null;
        }
        if (readyTimeoutId) {
          clearTimeout(readyTimeoutId);
          readyTimeoutId = null;
        }
        vid.removeEventListener("seeked", onMediaReady);
        vid.removeEventListener("loadeddata", onMediaReady);
        vid.removeEventListener("timeupdate", onMediaReady);
      };

      const cleanup = () => {
        if (cleanedUp) return;
        cleanedUp = true;
        clearReadyWaiters();
        if (stopTimerId) {
          clearTimeout(stopTimerId);
          stopTimerId = null;
        }
        vid.removeEventListener("ended", onEnded);
        vid.removeEventListener("playing", onPlaying);
        vid.loop = prevLoop;
        vid.muted = prevMuted;
        recorderRef.current = null;
        exportOverlayRef.current = null;
        if (exportCleanupRef.current === cleanup) {
          exportCleanupRef.current = null;
        }
        if (exportStopRef.current === requestStopRecording) {
          exportStopRef.current = null;
        }
        if (wakeLockRef.current) {
          wakeLockRef.current.release().catch(() => {});
          wakeLockRef.current = null;
        }
        canvasStream.getTracks().forEach((t) => t.stop());
        setExportingVideo(false);
      };
      exportCleanupRef.current = cleanup;

      const requestStopRecording = () => {
        if (stoppingStarted || cleanedUp || exportCancelRef.current) return;
        stoppingStarted = true;
        setExportProgress(100);
        const { state: endState } = latestRenderStateRef.current;
        renderVideoFrameWithOverlay(
          exportCanvas,
          { ...endState, isDraggingPhoto: false, isExporting: true },
          assetsRef.current,
          exportOverlayRef.current,
          scale
        );
        if (!recordingStarted || !recorder || recorder.state === "inactive") {
          cleanup();
          return;
        }
        stopTimerId = setTimeout(() => {
          stopTimerId = null;
          if (cleanedUp || exportCancelRef.current) return;
          if (recorder && recorder.state !== "inactive") {
            try {
              recorder.stop();
            } catch {
              cleanup();
            }
          }
        }, 350);
      };
      exportStopRef.current = requestStopRecording;

      const onEnded = () => {
        if (!exportHasPlayedRef.current && vid.currentTime < 0.2) return;
        requestStopRecording();
      };

      const attachRecorderHandlers = (rec, mimePickObj) => {
        rec.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        rec.onerror = () => {
          exportCancelRef.current = true;
          vid.pause();
          cleanup();
          setExportProgress(0);
          setExportError(
            "মোবাইল ব্রাউজারে এই ফরম্যাটে রেন্ডার করা যায়নি। নিচের বাটনে 'অডিও ছাড়া আবার চেষ্টা করুন' ট্যাপ করুন।"
          );
        };
        rec.onstop = () => {
          const wasCancelled = exportCancelRef.current;
          cleanup();
          if (wasCancelled) return;
          if (chunks.length === 0) {
            setExportProgress(0);
            setExportError(
              "ভিডিও ফ্রেম রেকর্ড হয়নি (0 KB)। নিচের 'অডিও ছাড়া আবার চেষ্টা করুন' বাটনে ট্যাপ করুন।"
            );
            return;
          }

          const resolvedMime = rec.mimeType || mimePickObj?.mime || "video/mp4";
          const isMp4 = resolvedMime.toLowerCase().includes("mp4");
          const ext = isMp4 ? "mp4" : "webm";
          const cleanBlobType = isMp4 ? "video/mp4" : "video/webm";
          const blob = new Blob(chunks, { type: cleanBlobType });
          const blobUrl = URL.createObjectURL(blob);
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
          const filename = `khulna-360degree-video-${stamp}.${ext}`;
          const sizeMb = (blob.size / (1024 * 1024)).toFixed(1);

          exportedVideoUrlRef.current = blobUrl;
          setExportedVideo({
            url: blobUrl,
            filename,
            sizeMb,
            blob,
            mimeType: cleanBlobType,
            ext,
          });
          setExportProgress(100);

          if (!mobile) {
            const a = document.createElement("a");
            a.href = blobUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            showToast("ভিডিও কার্ড ডাউনলোড হচ্ছে!");
          } else {
            showToast("ভিডিও প্রস্তুত! 'ভিডিও সেভ করুন' বাটনে ট্যাপ করুন");
          }
        };
      };

      const startRecordingOnceReady = (allowSeekingFallback = false) => {
        if (recordingStarted || cleanedUp || exportCancelRef.current) return;
        const hasDecodedFrame =
          vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0;
        if (!hasDecodedFrame) return;
        if (vid.seeking && !allowSeekingFallback) return;

        recordingStarted = true;
        clearReadyWaiters();

        // Draw the first real decoded video frame cleanly BEFORE starting MediaRecorder
        const { state: curState } = latestRenderStateRef.current;
        renderVideoFrameWithOverlay(
          exportCanvas,
          { ...curState, isDraggingPhoto: false, isExporting: true },
          assetsRef.current,
          exportOverlayRef.current,
          scale
        );

        // Start WITHOUT timeslice so Chromium produces a complete non-fragmented MP4 (ftyp + moov + mdat)
        try {
          recorder.start();
        } catch {
          if (audioTracks.length > 0) {
            try {
              chunks.length = 0;
              vid.muted = true;
              recInfo = createRecorder(canvasTracks, false, forceWebm);
              recorder = recInfo.recorder;
              activeMime = recInfo.mimePick;
              attachRecorderHandlers(recorder, activeMime);
              recorderRef.current = recorder;
              recorder.start();
              return;
            } catch {
              // fall through to WebM fallback
            }
          }
          if (!forceWebm) {
            try {
              chunks.length = 0;
              vid.muted = true;
              recInfo = createRecorder(canvasTracks, false, true);
              recorder = recInfo.recorder;
              activeMime = recInfo.mimePick;
              attachRecorderHandlers(recorder, activeMime);
              recorderRef.current = recorder;
              recorder.start();
              return;
            } catch {
              // fall through to error below
            }
          }
          exportCancelRef.current = true;
          vid.pause();
          cleanup();
          setExportError("ভিডিও রেকর্ডার শুরু করা যায়নি। Chrome বা Safari ব্যবহার করুন।");
        }
      };

      const onPlaying = () => {
        exportHasPlayedRef.current = true;
        startRecordingOnceReady(false);
      };

      const onMediaReady = () => {
        startRecordingOnceReady(false);
      };

      attachRecorderHandlers(recorder, activeMime);
      recorderRef.current = recorder;
      vid.addEventListener("playing", onPlaying);
      vid.addEventListener("seeked", onMediaReady);
      vid.addEventListener("loadeddata", onMediaReady);
      vid.addEventListener("timeupdate", onMediaReady);
      vid.addEventListener("ended", onEnded);

      // Start playback synchronously inside user tap gesture BEFORE waiting for first decoded frame
      const startPlayPromise = vid.play();

      // If frame is already decoded and not seeking, begin recording right away;
      // otherwise poll briefly and fall back after 1200ms (only when readyState >= 2).
      startRecordingOnceReady(false);
      if (!recordingStarted && !cleanedUp && !exportCancelRef.current) {
        readyIntervalId = setInterval(() => {
          if (exportCancelRef.current) {
            cleanup();
            return;
          }
          startRecordingOnceReady(false);
        }, 50);
        readyTimeoutId = setTimeout(() => {
          startRecordingOnceReady(true);
        }, 1200);
      }

      if (startPlayPromise && typeof startPlayPromise.catch === "function") {
        startPlayPromise.catch(() => {
          vid.muted = true;
          vid.play()
            .then(() => {
              exportHasPlayedRef.current = true;
              startRecordingOnceReady(false);
            })
            .catch(() => {
              exportCancelRef.current = true;
              if (recorder && recorder.state !== "inactive") {
                try {
                  recorder.stop();
                } catch {
                  cleanup();
                }
              } else {
                cleanup();
              }
              setExportError(
                "ভিডিও অটো-প্লে ব্লক হয়েছে। আগে 'প্লে' বাটনে একবার ট্যাপ করে তারপর আবার চেষ্টা করুন।"
              );
            });
        });
      }
    },
    [videoMeta.url, cardState.videoAudioEnabled, showToast]
  );

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { state: latestState, sutonnyInstalled: hasSutonny } =
      latestRenderStateRef.current;
    const needsCleanRender =
      !String(latestState.headline || "").trim() ||
      latestState.isDraggingPhoto ||
      latestState.isDraggingTopBox ||
      (latestState.mode === "news" &&
        latestState.topBoxEnabled &&
        !String(latestState.topBoxText || "").trim()) ||
      (latestState.mode === "quote" &&
        !String(latestState.speakerName || "").trim() &&
        !String(latestState.speakerTitle || "").trim());
    if (needsCleanRender) {
      renderCard(
        canvas,
        {
          ...latestState,
          isDraggingPhoto: false,
          isDraggingTopBox: false,
          isExporting: true,
        },
        assetsRef.current,
        hasSutonny,
        1
      );
    }
    canvas.toBlob((blob) => {
      if (needsCleanRender) {
        renderCard(canvas, latestState, assetsRef.current, hasSutonny, 1);
      }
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
      showToast(
        cardState.mode === "quote"
          ? "উক্তি কার্ড PNG হিসেবে ডাউনলোড হচ্ছে!"
          : "ফটো কার্ড PNG হিসেবে ডাউনলোড হচ্ছে!"
      );
    }, "image/png");
  };

  const nudgePhoto = useCallback((dx, dy) => {
    setCardState((prev) => ({
      ...prev,
      offsetX: clampPan(prev.offsetX + dx),
      offsetY: clampPan(prev.offsetY + dy),
    }));
  }, []);

  const handleCanvasPointerDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.focus({ preventScroll: true });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture is unsupported
    }

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = Array.from(activePointersRef.current.values());

    if (pts.length === 1) {
      pinchStateRef.current.active = false;
      const rect = canvas.getBoundingClientRect();
      const scale = rect.width ? CARD_WIDTH / rect.width : 1;
      const canvasX = (pts[0].x - rect.left) * scale;
      const canvasY = (pts[0].y - rect.top) * scale;
      const box = topBoxRectRef.current;
      const hitPad = 14;
      const hitTopBox =
        cardState.mode === "news" &&
        cardState.topBoxEnabled &&
        box &&
        canvasX >= box.x - hitPad &&
        canvasX <= box.x + box.w + hitPad &&
        canvasY >= box.y - hitPad &&
        canvasY <= box.y + box.h + hitPad;

      if (hitTopBox) {
        panStateRef.current = {
          dragging: true,
          target: "topBox",
          startX: pts[0].x,
          startY: pts[0].y,
          origX: latestTopBoxPosRef.current.x,
          origY: latestTopBoxPosRef.current.y,
        };
        setIsDraggingTopBox(true);
      } else {
        panStateRef.current = {
          dragging: true,
          target: "photo",
          startX: pts[0].x,
          startY: pts[0].y,
          origX: latestTransformRef.current.offsetX,
          origY: latestTransformRef.current.offsetY,
        };
        setIsDraggingPhoto(true);
      }
    } else if (pts.length >= 2) {
      panStateRef.current.dragging = false;
      setIsDraggingTopBox(false);
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStateRef.current = {
        active: true,
        startDist: Math.max(10, dist),
        origZoom: latestTransformRef.current.zoom,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        origX: latestTransformRef.current.offsetX,
        origY: latestTransformRef.current.offsetY,
      };
      setIsDraggingPhoto(true);
    }
  };

  const handleCanvasPointerMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas || !activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = Array.from(activePointersRef.current.values());
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const scale = CARD_WIDTH / rect.width;

    if (pts.length >= 2 && pinchStateRef.current.active) {
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const ratio = dist / pinchStateRef.current.startDist;
      const dx = (midX - pinchStateRef.current.midX) * scale;
      const dy = (midY - pinchStateRef.current.midY) * scale;
      updateField({
        zoom: clampZoom(pinchStateRef.current.origZoom * ratio),
        offsetX: clampPan(pinchStateRef.current.origX + dx),
        offsetY: clampPan(pinchStateRef.current.origY + dy),
      });
      return;
    }

    if (pts.length === 1 && panStateRef.current.dragging) {
      const dx = (pts[0].x - panStateRef.current.startX) * scale;
      const dy = (pts[0].y - panStateRef.current.startY) * scale;
      if (panStateRef.current.target === "topBox") {
        updateField({
          topBoxX: Math.max(40, Math.min(CARD_WIDTH - 40, Math.round(panStateRef.current.origX + dx))),
          topBoxY: Math.max(30, Math.min(CARD_HEIGHT_NO_AD - 30, Math.round(panStateRef.current.origY + dy))),
        });
      } else {
        updateField({
          offsetX: clampPan(panStateRef.current.origX + dx),
          offsetY: clampPan(panStateRef.current.origY + dy),
        });
      }
    }
  };

  const handleCanvasPointerEnd = (e) => {
    activePointersRef.current.delete(e.pointerId);
    const pts = Array.from(activePointersRef.current.values());
    if (pts.length === 1) {
      pinchStateRef.current.active = false;
      panStateRef.current = {
        dragging: true,
        target: "photo",
        startX: pts[0].x,
        startY: pts[0].y,
        origX: latestTransformRef.current.offsetX,
        origY: latestTransformRef.current.offsetY,
      };
    } else if (pts.length === 0) {
      panStateRef.current.dragging = false;
      pinchStateRef.current.active = false;
      setIsDraggingPhoto(false);
      setIsDraggingTopBox(false);
    }
  };

  const handleCanvasKeyDown = (e) => {
    const step = e.shiftKey ? 36 : 12;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      nudgePhoto(-step, 0);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      nudgePhoto(step, 0);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      nudgePhoto(0, -step);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      nudgePhoto(0, step);
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      setCardState((prev) => ({ ...prev, zoom: clampZoom(prev.zoom + 6) }));
    } else if (e.key === "-") {
      e.preventDefault();
      setCardState((prev) => ({ ...prev, zoom: clampZoom(prev.zoom - 6) }));
    } else if (e.key === "0") {
      e.preventDefault();
      updateField({ zoom: 100, offsetX: 0, offsetY: 0, photoFlipX: false });
    }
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
                src="/assets/sidebar-logo.png?v=4"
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
                    window.location.assign("/login");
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
              নিউজ কার্ড
            </button>
            <button
              type="button"
              className={`mode-tab${cardState.mode === "quote" ? " active" : ""}`}
              onClick={() => handleModeSwitch("quote")}
              role="tab"
              aria-selected={cardState.mode === "quote"}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M10 11H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 2.5-1.5 4.5-4 5" />
                <path d="M19 11h-4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 2.5-1.5 4.5-4 5" />
              </svg>
              উক্তি কার্ড
            </button>
            <button
              type="button"
              className={`mode-tab${cardState.mode === "video" ? " active" : ""}`}
              onClick={() => handleModeSwitch("video")}
              role="tab"
              aria-selected={cardState.mode === "video"}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="23 7 16 12 23 17 23 7" />
                <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
              </svg>
              ভিডিও কার্ড
            </button>
          </div>

          {/* Section 1: Headline & Details */}
          <section className="control-section section-headline">
            <div className="section-headline-primary">
              <div className="section-heading">
                <span className="step-badge">১</span>
                <h2>{cardState.mode === "quote" ? "উক্তি ও বক্তার তথ্য" : "শিরোনাম ও বিবরণ"}</h2>
              </div>

              {cardState.mode === "quote" && (
                <>
                  <div className="field-group">
                    <label className="field-label">উক্তি কার্ডের স্টাইল (Quote Style)</label>
                    <div className="two-col action-btns">
                      <button
                        type="button"
                        className={`btn-secondary${cardState.quoteLayout !== "split" ? " active" : ""}`}
                        onClick={() => updateField({ quoteLayout: "circle" })}
                      >
                        গোল ছবি (ডান পাশে)
                      </button>
                      <button
                        type="button"
                        className={`btn-secondary${cardState.quoteLayout === "split" ? " active" : ""}`}
                        onClick={() => updateField({ quoteLayout: "split" })}
                      >
                        বড় ছবি (ডান পাশে)
                      </button>
                    </div>
                  </div>

                  <div className="slider-row">
                    <div className="slider-header">
                      <span>বক্তার ছবির সাইজ (Image Size)</span>
                      <span className="slider-value">{cardState.quoteImageSize ?? 430}px</span>
                    </div>
                    <input
                      type="range"
                      min={220}
                      max={540}
                      step={4}
                      value={cardState.quoteImageSize ?? 430}
                      onChange={(e) => updateField({ quoteImageSize: Number(e.target.value) })}
                    />
                  </div>

                  <div className="field-group">
                    <label className="field-label" htmlFor="speakerNameInput">বক্তার নাম (Speaker Name)</label>
                    <input
                      id="speakerNameInput"
                      type="text"
                      className="text-input"
                      value={cardState.speakerName ?? ""}
                      onChange={(e) => updateField({ speakerName: e.target.value })}
                      placeholder="যেমন: ড. মুহাম্মদ ইউনূস / মেয়র / স্থানীয় নেতা"
                    />
                  </div>

                  <div className="field-group">
                    <label className="field-label" htmlFor="speakerTitleInput">বক্তার পদবি / পরিচয় (Speaker Title)</label>
                    <input
                      id="speakerTitleInput"
                      type="text"
                      className="text-input"
                      value={cardState.speakerTitle ?? ""}
                      onChange={(e) => updateField({ speakerTitle: e.target.value })}
                      placeholder="যেমন: প্রধান উপদেষ্টা / খুলনা সিটি কর্পোরেশন"
                    />
                  </div>
                </>
              )}

              {cardState.mode === "news" && (
                <div className="subcard">
                  <div
                    className="highlight-row"
                    style={{ padding: 0, background: "transparent", border: "none" }}
                  >
                    <label className="checkbox-label" htmlFor="topBoxEnabledToggle">
                      <input
                        id="topBoxEnabledToggle"
                        type="checkbox"
                        checked={cardState.topBoxEnabled ?? false}
                        onChange={(e) => updateField({ topBoxEnabled: e.target.checked })}
                      />
                      <span>উপরের টেক্সট বক্স (Movable Box)</span>
                    </label>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: "5px 10px", fontSize: "12px" }}
                      onClick={() =>
                        updateField({
                          topBoxX: 540,
                          topBoxY: 650,
                          topBoxFontSize: 32,
                          topBoxBgColor: "#D9040B",
                          topBoxTextColor: "#FFFFFF",
                        })
                      }
                    >
                      রিসেট
                    </button>
                  </div>

                  {cardState.topBoxEnabled && (
                    <>
                      <div className="field-group">
                        <label className="field-label" htmlFor="topBoxTextInput">
                          বক্সের লেখা (Box Text)
                        </label>
                        <textarea
                          id="topBoxTextInput"
                          className="textarea-input"
                          rows={2}
                          value={cardState.topBoxText ?? ""}
                          onChange={(e) => updateField({ topBoxText: e.target.value })}
                          placeholder="যেমন: ব্রেকিং নিউজ / খুলনা / এক্সক্লুসিভ"
                        />
                        <span className="hint-text">
                          টিপস: কার্ডের ওপর বক্সটি মাউস বা আঙুল দিয়ে টেনে যেকোনো জায়গায় সরাতে পারবেন
                        </span>
                      </div>

                      <div className="slider-row">
                        <div className="slider-header">
                          <span>ফন্ট সাইজ</span>
                          <span className="slider-value">{cardState.topBoxFontSize ?? 32}px</span>
                        </div>
                        <input
                          type="range"
                          min={18}
                          max={68}
                          value={cardState.topBoxFontSize ?? 32}
                          onChange={(e) => updateField({ topBoxFontSize: Number(e.target.value) })}
                        />
                      </div>

                      <div className="two-col">
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>বাম-ডান (X)</span>
                            <span className="slider-value">{cardState.topBoxX ?? 540}px</span>
                          </div>
                          <input
                            type="range"
                            min={40}
                            max={1040}
                            value={cardState.topBoxX ?? 540}
                            onChange={(e) => updateField({ topBoxX: Number(e.target.value) })}
                          />
                        </div>
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>উপর-নিচ (Y)</span>
                            <span className="slider-value">{cardState.topBoxY ?? 650}px</span>
                          </div>
                          <input
                            type="range"
                            min={30}
                            max={1050}
                            value={cardState.topBoxY ?? 650}
                            onChange={(e) => updateField({ topBoxY: Number(e.target.value) })}
                          />
                        </div>
                      </div>

                      <div className="two-col color-section">
                        <div>
                          <label className="field-label">বক্সের রং</label>
                          <div className="swatch-bar">
                            {TOP_BOX_BG_SWATCHES.map((s) => (
                              <button
                                key={s.color}
                                type="button"
                                className={`swatch${
                                  (cardState.topBoxBgColor || "#D9040B").toLowerCase() ===
                                  s.color.toLowerCase()
                                    ? " active"
                                    : ""
                                }`}
                                style={{ background: s.color }}
                                title={s.title}
                                onClick={() => updateField({ topBoxBgColor: s.color })}
                              />
                            ))}
                            <label className="swatch swatch-picker" title="কাস্টম রং">
                              <input
                                type="color"
                                value={cardState.topBoxBgColor || "#D9040B"}
                                onChange={(e) => updateField({ topBoxBgColor: e.target.value })}
                              />
                            </label>
                          </div>
                        </div>

                        <div>
                          <label className="field-label">লেখার রং</label>
                          <div className="swatch-bar">
                            {TOP_BOX_TEXT_SWATCHES.map((s) => (
                              <button
                                key={s.color}
                                type="button"
                                className={`swatch${
                                  (cardState.topBoxTextColor || "#FFFFFF").toLowerCase() ===
                                  s.color.toLowerCase()
                                    ? " active"
                                    : ""
                                }`}
                                style={{ background: s.color }}
                                title={s.title}
                                onClick={() => updateField({ topBoxTextColor: s.color })}
                              />
                            ))}
                            <label className="swatch swatch-picker" title="কাস্টম রং">
                              <input
                                type="color"
                                value={cardState.topBoxTextColor || "#FFFFFF"}
                                onChange={(e) => updateField({ topBoxTextColor: e.target.value })}
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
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

              <div className="field-group">
                <label className="field-label" htmlFor="headlineInput">
                  {cardState.mode === "quote" ? "মূল উক্তি / বক্তব্য (Quote)" : "মূল শিরোনাম (Headline)"}
                </label>
                <textarea
                  id="headlineInput"
                  className="textarea-input"
                  rows={3}
                  value={cardState.headline}
                  onChange={(e) => updateField({ headline: e.target.value })}
                  placeholder={
                    cardState.mode === "quote"
                      ? "মূল উক্তি এখানে লিখুন (কোনো শব্দ হাইলাইট করতে *শব্দ* লিখুন)"
                      : "এখানে সংবাদের শিরোনাম লিখুন (কোনো শব্দ হাইলাইট করতে *শব্দ* লিখুন)"
                  }
                />
                <div className="textarea-meta">
                  <span className="hint-text">টিপস: নির্দিষ্ট শব্দ রঙিন করতে *শব্দ* লিখুন</span>
                  <span className="char-count">{toBanglaDigits(headlineLength)} অক্ষর</span>
                </div>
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

              <div className="slider-row">
                <div className="slider-header">
                  <span>মূল শিরোনাম ফন্ট সাইজ (Headline Font Size)</span>
                  <span className="slider-value">
                    {cardState.headlineFontSize}px{cardState.headlineAutoFit ? " (অটো)" : ""}
                  </span>
                </div>
                <input
                  type="range"
                  min={28}
                  max={110}
                  value={cardState.headlineFontSize}
                  onChange={(e) =>
                    updateField({
                      headlineFontSize: Number(e.target.value),
                      headlineAutoFit: false,
                    })
                  }
                />
              </div>
            </div>

            <div className="section-headline-style">
              <div className="subcard">
                <div className="subcard-title">শিরোনাম অ্যাডজাস্টমেন্ট (Text Layout)</div>

                <div className="highlight-row" style={{ padding: 0, background: "transparent", border: "none" }}>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={cardState.headlineAutoFit}
                      onChange={(e) => updateField({ headlineAutoFit: e.target.checked })}
                    />
                    <span>অটো ফিট (ফাঁকা জায়গা কমান)</span>
                  </label>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: "5px 10px", fontSize: "12px" }}
                    onClick={() =>
                      updateField({
                        redPanelHeight: 348,
                        headlineAutoFit: true,
                        headlineLineHeight: 1.16,
                        headlineOffsetY: 0,
                        headlineAlign: "center",
                        headlineFontSize: 64,
                      })
                    }
                  >
                    রিসেট
                  </button>
                </div>

                {cardState.mode !== "quote" && (
                  <div className="slider-row">
                    <div className="slider-header">
                      <span>লাল বক্সের উচ্চতা (Red Box Height)</span>
                      <span className="slider-value">{cardState.redPanelHeight}px</span>
                    </div>
                    <input
                      type="range"
                      min={250}
                      max={460}
                      value={cardState.redPanelHeight}
                      onChange={(e) => updateField({ redPanelHeight: Number(e.target.value) })}
                    />
                  </div>
                )}

                <div className="two-col">
                  <div className="slider-row">
                    <div className="slider-header">
                      <span>লাইন স্পেসিং (Line Gap)</span>
                      <span className="slider-value">{Number(cardState.headlineLineHeight).toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.95}
                      max={1.6}
                      step={0.02}
                      value={cardState.headlineLineHeight}
                      onChange={(e) => updateField({ headlineLineHeight: Number(e.target.value) })}
                    />
                  </div>
                  <div className="slider-row">
                    <div className="slider-header">
                      <span>উপরে-নিচে (Text Y)</span>
                      <span className="slider-value">{cardState.headlineOffsetY}px</span>
                    </div>
                    <input
                      type="range"
                      min={-80}
                      max={80}
                      value={cardState.headlineOffsetY}
                      onChange={(e) => updateField({ headlineOffsetY: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="three-col action-btns">
                  <button
                    type="button"
                    className={`btn-secondary${cardState.headlineAlign === "left" ? " active" : ""}`}
                    onClick={() => updateField({ headlineAlign: "left" })}
                  >
                    বামে (Left)
                  </button>
                  <button
                    type="button"
                    className={`btn-secondary${cardState.headlineAlign === "center" ? " active" : ""}`}
                    onClick={() => updateField({ headlineAlign: "center" })}
                  >
                    মাঝে (Center)
                  </button>
                  <button
                    type="button"
                    className={`btn-secondary${cardState.headlineAlign === "right" ? " active" : ""}`}
                    onClick={() => updateField({ headlineAlign: "right" })}
                  >
                    ডানে (Right)
                  </button>
                </div>
              </div>

              <div className="mobile-section-label">ফন্ট, রং ও শ্যাডো</div>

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
            </div>
          </section>

          <div className="divider" />

          {/* Section 2: Photo or Video */}
          <section className="control-section section-media">
            <div className="section-heading">
              <span className="step-badge">২</span>
              <h2>
                {cardState.mode === "video"
                  ? "সংবাদের ভিডিও"
                  : cardState.mode === "quote"
                  ? "বক্তার ছবি"
                  : "সংবাদের ছবি"}
              </h2>
            </div>

            {cardState.mode === "video" ? (
              <>
                <label className="field-label">ভিডিও আপলোড করুন</label>
                <div
                  className={`dropzone${dragActive ? " dragover" : ""}`}
                  tabIndex={0}
                  role="button"
                  aria-label="ভিডিও আপলোড করুন"
                  onClick={() => videoInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      videoInputRef.current?.click();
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
                    if (file) handleNewsVideoUpload(file);
                  }}
                >
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/*"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleNewsVideoUpload(file);
                      e.target.value = "";
                    }}
                  />
                  <svg className="dropzone-icon" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <polygon points="23 7 16 12 23 17 23 7" />
                    <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                  </svg>
                  <div className="dropzone-title">
                    {videoMeta.name ? videoMeta.name : "ক্লিক করুন অথবা ভিডিও এখানে ড্রপ করুন"}
                  </div>
                  <div className="dropzone-sub">MP4, WEBM, MOV (সর্বোচ্চ ২০০ এমবি)</div>
                </div>

                {videoMeta.url && (
                  <div className="video-controls-bar">
                    <div className="video-meta-row">
                      <button
                        type="button"
                        className="video-play-btn"
                        disabled={exportingVideo}
                        onClick={toggleVideoPlay}
                      >
                        {videoPlaying ? "⏸ পজ" : "▶ প্লে"}
                      </button>
                      <span className="slider-value">
                        {formatVideoTime(videoCurrentTime)} / {formatVideoTime(videoMeta.duration)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0.1, videoMeta.duration || 0.1)}
                      step={0.05}
                      value={Math.min(videoCurrentTime, videoMeta.duration || 0.1)}
                      disabled={exportingVideo}
                      onChange={(e) => handleVideoSeek(Number(e.target.value))}
                    />
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={cardState.videoAudioEnabled}
                        disabled={exportingVideo}
                        onChange={(e) => updateField({ videoAudioEnabled: e.target.checked })}
                      />
                      <span>ভিডিওর অডিও রাখুন</span>
                    </label>
                  </div>
                )}
              </>
            ) : (
              <>
                <label className="field-label">
                  {cardState.mode === "quote" ? "বক্তার ছবি আপলোড করুন" : "ছবি আপলোড করুন"}
                </label>
                <div
                  className={`dropzone${dragActive ? " dragover" : ""}`}
                  tabIndex={0}
                  role="button"
                  aria-label={cardState.mode === "quote" ? "বক্তার ছবি আপলোড করুন" : "ছবি আপলোড করুন"}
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
              </>
            )}

            <div className="subcard">
              <div className="subcard-title">
                {cardState.mode === "video"
                  ? "ভিডিও এডজাস্টমেন্ট (Zoom & Drag)"
                  : "ছবি এডজাস্টমেন্ট (Zoom & Drag)"}
              </div>

              <div className="slider-row">
                <div className="slider-header">
                  <span>জুম (Zoom)</span>
                  <span className="slider-value">{cardState.zoom}%</span>
                </div>
                <input
                  type="range"
                  min={ZOOM_MIN}
                  max={ZOOM_MAX}
                  value={cardState.zoom}
                  onChange={(e) => updateField({ zoom: clampZoom(Number(e.target.value)) })}
                />
              </div>

              <div className="two-col">
                <div className="slider-row">
                  <div className="slider-header">
                    <span>ডানে-বামে (X)</span>
                    <span className="slider-value">{cardState.offsetX}px</span>
                  </div>
                  <input
                    type="range"
                    min={-PAN_LIMIT}
                    max={PAN_LIMIT}
                    value={cardState.offsetX}
                    onChange={(e) => updateField({ offsetX: clampPan(Number(e.target.value)) })}
                  />
                </div>
                <div className="slider-row">
                  <div className="slider-header">
                    <span>উপরে-নিচে (Y)</span>
                    <span className="slider-value">{cardState.offsetY}px</span>
                  </div>
                  <input
                    type="range"
                    min={-PAN_LIMIT}
                    max={PAN_LIMIT}
                    value={cardState.offsetY}
                    onChange={(e) => updateField({ offsetY: clampPan(Number(e.target.value)) })}
                  />
                </div>
              </div>

              <div className="nudge-pad-wrap">
                <span className="field-label">দিক নির্দেশনা বাটন (ছবি সরান)</span>
                <div className="nudge-grid">
                  <div />
                  <button
                    type="button"
                    className="nudge-btn"
                    title="উপরে সরান"
                    onClick={() => nudgePhoto(0, -18)}
                  >
                    ▲
                  </button>
                  <div />
                  <button
                    type="button"
                    className="nudge-btn"
                    title="বামে সরান"
                    onClick={() => nudgePhoto(-18, 0)}
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    className="nudge-btn nudge-center"
                    title="মাঝে আনুন"
                    onClick={() => updateField({ offsetX: 0, offsetY: 0 })}
                  >
                    মাঝে
                  </button>
                  <button
                    type="button"
                    className="nudge-btn"
                    title="ডানে সরান"
                    onClick={() => nudgePhoto(18, 0)}
                  >
                    ▶
                  </button>
                  <div />
                  <button
                    type="button"
                    className="nudge-btn"
                    title="নিচে সরান"
                    onClick={() => nudgePhoto(0, 18)}
                  >
                    ▼
                  </button>
                  <div />
                </div>
              </div>

              <div className="four-col action-btns">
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
                  className={`btn-secondary${cardState.photoFlipX ? " active" : ""}`}
                  onClick={() => updateField({ photoFlipX: !cardState.photoFlipX })}
                >
                  উল্টান
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => updateField({ zoom: 100, offsetX: 0, offsetY: 0, photoFlipX: false })}
                >
                  রিসেট
                </button>
              </div>
            </div>
          </section>

          <div className="divider" />

          {/* Section 3: Website & Advertisement */}
          <section className="control-section section-footer-ad">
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
                  <span>বাম পাশ (Facebook)</span>
                </label>
                <input
                  id="websiteUrlInput"
                  type="text"
                  className="text-input"
                  value={cardState.websiteUrl}
                  disabled={!cardState.showFooterLeft}
                  onChange={(e) => updateField({ websiteUrl: e.target.value })}
                  placeholder="khulna360degree"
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
                  placeholder="@khulna360degree"
                />
              </div>
            </div>

            <div className="field-group">
              <label className="checkbox-label" htmlFor="showFooterCenterToggle">
                <input
                  id="showFooterCenterToggle"
                  type="checkbox"
                  checked={cardState.showFooterCenter}
                  onChange={(e) => updateField({ showFooterCenter: e.target.checked })}
                />
                <span>মাঝের টেক্সট (বিস্তারিত কমেন্টে)</span>
              </label>
              <input
                id="footerCtaInput"
                type="text"
                className="text-input"
                value={cardState.footerCta}
                disabled={!cardState.showFooterCenter}
                onChange={(e) => updateField({ footerCta: e.target.value })}
                placeholder="বিস্তারিত কমেন্টে"
              />
            </div>

            <div className="slider-row">
              <div className="slider-header">
                <span>ফুটার টেক্সট ফন্ট সাইজ</span>
                <span className="slider-value">{cardState.urlFontSize}px</span>
              </div>
              <input
                type="range"
                min={14}
                max={56}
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
                <option value="Arial">Arial — এরিয়াল (ডিফল্ট ফুটার)</option>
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
          <section className="control-section section-date">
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
          {cardState.mode === "video" ? (
            <div className="sidebar-footer-stack">
              {exportingVideo ? (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setExportModalOpen(true)}
                >
                  রেন্ডার হচ্ছে... {exportProgress}% (দেখুন)
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => handleDownloadVideo(false, false)}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <polygon points="23 7 16 12 23 17 23 7" />
                    <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                  </svg>
                  ভিডিও কার্ড তৈরি ও ডাউনলোড করুন (MP4)
                </button>
              )}
              {exportedVideo && !exportingVideo && (
                <button
                  type="button"
                  className="btn-success-link"
                  style={{ border: "none", cursor: "pointer", width: "100%", fontFamily: "inherit" }}
                  onClick={() => setExportModalOpen(true)}
                >
                  তৈরি ভিডিও সেভ / শেয়ার করুন ({(exportedVideo.ext || "mp4").toUpperCase()} • {exportedVideo.sizeMb} MB)
                </button>
              )}
              <button
                type="button"
                className="btn-secondary"
                disabled={exportingVideo}
                onClick={handleDownloadPng}
              >
                থাম্বনেইল ডাউনলোড (PNG)
              </button>
            </div>
          ) : (
            <button type="button" className="btn-primary" onClick={handleDownloadPng}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              {cardState.mode === "quote"
                ? "উক্তি কার্ড ডাউনলোড করুন (PNG)"
                : "কার্ড ডাউনলোড করুন (PNG)"}
            </button>
          )}
        </div>
      </aside>

      {/* Always-mounted Live Render & Download Modal (keeps exportCanvasRef ready synchronously on mobile tap) */}
      <div
        className={`video-export-modal${exportModalOpen ? " open" : ""}`}
        aria-hidden={!exportModalOpen}
      >
        <div className="video-export-dialog">
          <div className="exported-video-head">
            <span>
              {exportingVideo
                ? `ভিডিও রেন্ডার হচ্ছে... ${exportProgress}%`
                : exportError
                ? "ভিডিও রেন্ডার হয়নি"
                : exportedVideo
                ? exportedDuration > 0
                  ? `ভিডিও প্রস্তুত (${(exportedVideo.ext || "mp4").toUpperCase()} • ${formatVideoTime(exportedDuration)} • ${exportedVideo.sizeMb} MB)`
                  : `ভিডিও প্রস্তুত (${(exportedVideo.ext || "mp4").toUpperCase()} • ${exportedVideo.sizeMb} MB)`
                : "ভিডিও কার্ড এক্সপোর্ট"}
            </span>
            {!exportingVideo && (
              <button
                type="button"
                className="exported-video-close"
                aria-label="বন্ধ করুন"
                onClick={() => setExportModalOpen(false)}
              >
                ×
              </button>
            )}
          </div>

          <canvas
            ref={exportCanvasRef}
            className={`video-export-canvas${exportingVideo ? "" : " hidden"}`}
            width={720}
            height={720}
          />

          {exportingVideo && (
            <>
              <div className="video-progress-wrap">
                <div
                  className="video-progress-bar"
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
              <div className="video-export-sub">
                {formatVideoTime(videoCurrentTime)} / {formatVideoTime(videoMeta.duration)} — অনুগ্রহ করে স্ক্রিন খোলা রাখুন
              </div>
              <button
                type="button"
                className="btn-danger-outline"
                onClick={handleCancelVideoExport}
              >
                রেন্ডার বাতিল করুন
              </button>
            </>
          )}

          {!exportingVideo && exportError && (
            <>
              <div className="video-export-error">{exportError}</div>
              <div className="two-col">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => handleDownloadVideo(true, false)}
                >
                  অডিও ছাড়া MP4 চেষ্টা করুন
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => handleDownloadVideo(true, true)}
                >
                  WebM ফরম্যাটে চেষ্টা করুন
                </button>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setExportModalOpen(false)}
              >
                বন্ধ করুন
              </button>
            </>
          )}

          {!exportingVideo && !exportError && exportedVideo && (
            <>
              <video
                controls
                playsInline
                src={exportedVideo.url}
                className="video-export-preview"
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  if (Number.isFinite(d) && d > 0) {
                    setExportedDuration(d);
                  }
                }}
              />
              {exportedDuration > 0 &&
                videoMeta.duration >= 5 &&
                exportedDuration < videoMeta.duration - 2.5 && (
                  <>
                    <div className="video-export-warn">
                      ভিডিওটি পুরো হয়নি ({formatVideoTime(exportedDuration)} / {formatVideoTime(videoMeta.duration)})। ফোনের হার্ডওয়্যার এনকোডার মাঝপথে থেমে গেলে নিচের অপশন দিয়ে আবার চেষ্টা করুন।
                    </div>
                    <div className="two-col">
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => handleDownloadVideo(true, false)}
                      >
                        অডিও ছাড়া MP4 চেষ্টা করুন
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => handleDownloadVideo(true, true)}
                      >
                        WebM ফরম্যাটে চেষ্টা করুন
                      </button>
                    </div>
                  </>
                )}
              <a
                href={exportedVideo.url}
                download={exportedVideo.filename}
                className="btn-success-link"
              >
                ভিডিও ডাউনলোড / সেভ করুন (.{(exportedVideo.ext || "mp4").toUpperCase()})
              </a>
              <div className="two-col">
                {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleShareExportedVideo}
                  >
                    শেয়ার / গ্যালারিতে সেভ
                  </button>
                )}
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setExportModalOpen(false)}
                >
                  বন্ধ করুন
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Offscreen 16x16 video element (NOT display:none or 1x1 occluded so Android GPUs do not throttle decoding) */}
      <video
        ref={videoElRef}
        playsInline
        preload="auto"
        style={{
          position: "fixed",
          left: 0,
          top: 0,
          width: "16px",
          height: "16px",
          opacity: 0.01,
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      <main className="preview-stage">
        <div className="canvas-frame-wrap">
          <canvas
            ref={canvasRef}
            id="cardCanvas"
            tabIndex={0}
            width={CARD_WIDTH}
            height={activeHeight}
            style={{ aspectRatio: `${CARD_WIDTH} / ${activeHeight}` }}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerEnd}
            onPointerCancel={handleCanvasPointerEnd}
            onKeyDown={handleCanvasKeyDown}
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
