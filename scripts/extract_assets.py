"""
Extract crisp brand template assets directly from the user's reference card
(media_1796830806396_894bbbff.webp, 853x1024).
Outputs:
  - public/assets/template-header.png (1080 x 278)
  - public/assets/template-bottom-banner.png (1080 x 258)
"""
from pathlib import Path
from PIL import Image, ImageDraw

REF_CARD = Path(
    r"C:/Users/Khulna Gazette News/.gemini/antigravity/brain/2db6cb35-c271-4209-be5a-ac07942cc94b/.user_uploaded/media_1796830806396_894bbbff.webp"
)
OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "assets"


def clean_date_region(img: Image.Image) -> Image.Image:
    """
    Cleanly replace the static red calendar icon, vertical divider, and date text
    in the top-right sky box with the clean surrounding sky gradient while preserving
    the green/red right-edge ribbons.
    """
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
            # Preserve green ribbon (curves across x > 765, y > 90)
            if g > r + 12 and b < 185:
                continue
            # Preserve red ribbon on far right (x > 800, y > 90)
            if x > 800 and y > 90 and r > g + 25:
                continue

            t = (y - y1) / float(max(1, y2 - y1))
            nr = int(top_r * (1 - t) + bot_r * t)
            ng = int(top_g * (1 - t) + bot_g * t)
            nb = int(top_b * (1 - t) + bot_b * t)
            px[x, y] = (nr, ng, nb)

    return rgb


def mask_rounded_photo_slot(img: Image.Image) -> Image.Image:
    """
    Fill the interior of the rounded photo frame (x: 16..840, y: 159..240, r=19)
    with pure white so the curved green/red ribbon wrapping around the top-right
    rounded corner stays 100% intact without any leftover reference photo pixels.
    """
    out = img.convert("RGBA")
    mask = Image.new("L", out.size, 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((16, 159, 839, 245), radius=19, fill=255)

    white_layer = Image.new("RGBA", out.size, (255, 255, 255, 255))
    out.paste(white_layer, (0, 0), mask)
    return out


def clean_bottom_banner(img: Image.Image) -> Image.Image:
    """
    Extract the Night Rupsha Bridge + left Khulna Mail logo bottom banner cleanly
    with transparent top white corners so it layers seamlessly on white canvas.
    """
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


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    im = Image.open(REF_CARD).convert("RGB")
    print("Loaded reference card:", im.size)

    # 1. Header with curved right-side green/red ribbon (0, 0, 853, 220) -> 1080 x 278
    header_crop = im.crop((0, 0, 853, 220))
    header_clean = clean_date_region(header_crop)
    header_masked = mask_rounded_photo_slot(header_clean)
    header_up = header_masked.resize((1080, 278), Image.Resampling.LANCZOS)
    header_up.save(OUT_DIR / "template-header.png", "PNG")
    print("Saved template-header.png:", header_up.size)

    # 2. Bottom Night Rupsha Bridge Banner (0, 753, 853, 954) -> 1080 x 254
    banner_crop = im.crop((0, 753, 853, 954))
    banner_up = banner_crop.resize((1080, 254), Image.Resampling.LANCZOS)
    banner_rgba = clean_bottom_banner(banner_up)
    banner_rgba.save(OUT_DIR / "template-bottom-banner.png", "PNG")
    print("Saved template-bottom-banner.png:", banner_rgba.size)


if __name__ == "__main__":
    main()
