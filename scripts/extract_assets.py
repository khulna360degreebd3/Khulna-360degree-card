"""
Extract crisp brand template assets directly from the user's reference card
(media_1796830806396_894bbbff.webp, 853x1024) and compose the 1080x120
Default Rupsha Bridge Banner.
Outputs:
  - public/assets/template-header.png (1080 x 278)
  - public/assets/template-bottom-banner.png (1080 x 254)
  - public/assets/default-rupsha-banner-1080x120.png (1080 x 120)
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT_DIR = Path(__file__).resolve().parent.parent
REF_CARD = Path(
    r"C:/Users/Khulna Gazette News/.gemini/antigravity/brain/2db6cb35-c271-4209-be5a-ac07942cc94b/.user_uploaded/media_1796830806396_894bbbff.webp"
)
SIDEBAR_LOGO = ROOT_DIR / "public" / "assets" / "sidebar-logo.png"
OUT_DIR = ROOT_DIR / "public" / "assets"


def clean_date_region(img: Image.Image) -> Image.Image:
    rgb = img.convert("RGB")
    w, h = rgb.size
    px = rgb.load()

    x1, x2 = 636, w
    y1, y2 = 34, 108

    for x in range(x1, min(x2, w)):
        top_r, top_g, top_b = px[x, y1 - 2]
        bot_r, bot_g, bot_b = (244, 249, 252)
        for y in range(y1, min(y2, h)):
            r, g, b = px[x, y]
            if g > r + 12 and b < 185:
                continue
            if x > 800 and y > 90 and r > g + 25:
                continue

            t = (y - y1) / float(max(1, y2 - y1))
            nr = int(top_r * (1 - t) + bot_r * t)
            ng = int(top_g * (1 - t) + bot_g * t)
            nb = int(top_b * (1 - t) + bot_b * t)
            px[x, y] = (nr, ng, nb)

    return rgb


def mask_rounded_photo_slot(img: Image.Image) -> Image.Image:
    out = img.convert("RGBA")
    mask = Image.new("L", out.size, 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((16, 159, 839, 245), radius=19, fill=255)

    white_layer = Image.new("RGBA", out.size, (255, 255, 255, 255))
    out.paste(white_layer, (0, 0), mask)
    return out


def clean_bottom_banner(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            lum = (r + g + b) / 3.0
            sat = max(r, g, b) - min(r, g, b)
            if y < int(h * 0.42) and lum >= 246 and sat <= 10:
                px[x, y] = (255, 255, 255, 0)
            elif y < int(h * 0.42) and lum >= 236 and sat <= 14:
                alpha = int(max(0, min(255, (246 - lum) / 10.0 * 255)))
                px[x, y] = (r, g, b, alpha)
            else:
                px[x, y] = (r, g, b, 255)

    return rgba


def build_1080x120_rupsha_banner(ref_img: Image.Image) -> Image.Image:
    """
    Compose a crisp 1080x120 Default Rupsha Bridge Banner matching the exact 9:1
    ad slot proportions without squishing the bridge or logo.
    """
    w, h = 1080, 120
    canvas = Image.new("RGBA", (w, h), (255, 255, 255, 255))

    # 1. Crop Night Rupsha Bridge cleanly (y=762..900 avoids bottom ribbon completely)
    bridge_crop = ref_img.crop((318, 762, 853, 900)).convert("RGBA")
    target_h = h
    # Keep bridge natural aspect ratio (535/148 * 120 = 434px, slight 1.18x pan = 512px)
    target_w = 520
    bridge_scaled = bridge_crop.resize((target_w, target_h), Image.Resampling.LANCZOS)

    # 2. Smoothly blend bridge left 90px alpha so it merges seamlessly into clean sky gradient
    bpx = bridge_scaled.load()
    for y in range(h):
        for x in range(90):
            r, g, b, _ = bpx[x, y]
            t = x / 90.0
            t = t * t * (3 - 2 * t)
            bpx[x, y] = (r, g, b, int(255 * t))

    # 3. Paint clean night-sky-to-river vertical gradient across x=300..1080 (no horizontal streaks!)
    bg_layer = Image.new("RGBA", (w, h), (255, 255, 255, 255))
    bgpx = bg_layer.load()
    for y in range(h):
        yf = y / float(h - 1)
        # Smooth night sky (#01225A) -> horizon glow (#1B6EC2) -> deep river (#04357A)
        if yf < 0.58:
            k = yf / 0.58
            sr = int(2 * (1 - k) + 38 * k)
            sg = int(38 * (1 - k) + 128 * k)
            sb = int(102 * (1 - k) + 206 * k)
        else:
            k = (yf - 0.58) / 0.42
            sr = int(38 * (1 - k) + 4 * k)
            sg = int(128 * (1 - k) + 58 * k)
            sb = int(206 * (1 - k) + 128 * k)

        slant_x = 340 - int(yf * 42)
        fade_w = 180
        for x in range(w):
            if x <= slant_x:
                continue
            if x >= slant_x + fade_w:
                bgpx[x, y] = (sr, sg, sb, 255)
            else:
                t = (x - slant_x) / float(fade_w)
                t = t * t * (3 - 2 * t)
                nr = int(255 * (1 - t) + sr * t)
                ng = int(255 * (1 - t) + sg * t)
                nb = int(255 * (1 - t) + sb * t)
                bgpx[x, y] = (nr, ng, nb, 255)

    bg_layer.alpha_composite(bridge_scaled, (w - target_w, 0))
    canvas = bg_layer

    # 4. Crisp undistorted Khulna Mail logo on the left white panel
    if SIDEBAR_LOGO.exists():
        logo = Image.open(SIDEBAR_LOGO).convert("RGBA")
        bbox = logo.getbbox()
        if bbox:
            logo = logo.crop(bbox)
        logo_h = 84
        logo_w = int(round(logo.width * (logo_h / logo.height)))
        if logo_w > 272:
            logo_w = 272
            logo_h = int(round(logo.height * (logo_w / logo.width)))
        logo_resized = logo.resize((logo_w, logo_h), Image.Resampling.LANCZOS)
        lx = 24 + max(0, (272 - logo_w) // 2)
        ly = (h - logo_h) // 2
        canvas.alpha_composite(logo_resized, (lx, ly))

    return canvas


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    im = Image.open(REF_CARD).convert("RGB")
    print("Loaded reference card:", im.size)

    # 1. Header
    header_crop = im.crop((0, 0, 853, 220))
    header_clean = clean_date_region(header_crop)
    header_masked = mask_rounded_photo_slot(header_clean)
    header_up = header_masked.resize((1080, 278), Image.Resampling.LANCZOS)
    header_up.save(OUT_DIR / "template-header.png", "PNG")
    print("Saved template-header.png:", header_up.size)

    # 2. Legacy tall bottom banner
    banner_crop = im.crop((0, 753, 853, 954))
    banner_up = banner_crop.resize((1080, 254), Image.Resampling.LANCZOS)
    banner_rgba = clean_bottom_banner(banner_up)
    banner_rgba.save(OUT_DIR / "template-bottom-banner.png", "PNG")
    print("Saved template-bottom-banner.png:", banner_rgba.size)

    # 3. Exact 1080x120 Default Rupsha Bridge Banner
    compact_banner = build_1080x120_rupsha_banner(im)
    compact_banner.save(OUT_DIR / "default-rupsha-banner-1080x120.png", "PNG")
    print("Saved default-rupsha-banner-1080x120.png:", compact_banner.size)


if __name__ == "__main__":
    main()
