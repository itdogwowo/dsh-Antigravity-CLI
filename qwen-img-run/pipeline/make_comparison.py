from PIL import Image, ImageDraw, ImageFont
import os

work = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bg = (15, 18, 23)
card = (27, 32, 41)
white = (240, 244, 248)
muted = (154, 164, 178)
accent = (124, 227, 196)
amber = (246, 193, 119)
W, H = 1800, 1580
canvas = Image.new("RGB", (W, H), bg)
d = ImageDraw.Draw(canvas)


def font(path, size):
    return ImageFont.truetype(path, size)


f_title = font(r"C:\Windows\Fonts\msjhbd.ttc", 46)
f_sub = font(r"C:\Windows\Fonts\msjh.ttc", 23)
f_sec = font(r"C:\Windows\Fonts\msjhbd.ttc", 27)
f_card = font(r"C:\Windows\Fonts\msjhbd.ttc", 22)
f_tag = font(r"C:\Windows\Fonts\msjh.ttc", 18)
f_foot = font(r"C:\Windows\Fonts\msjh.ttc", 19)


def text(x, y, s, f, fill=white):
    d.text((x, y), s, font=f, fill=fill)


def card_box(x, y, w, h, r=20, fill=card):
    d.rounded_rectangle((x, y, x + w, y + h), radius=r, fill=fill)


def paste_rounded(img, box, radius=14):
    x, y, w, h = box
    im = img.copy()
    im.thumbnail((w, h), Image.LANCZOS)
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, im.size[0] - 1, im.size[1] - 1), radius=radius, fill=255)
    canvas.paste(im, (x + (w - im.size[0]) // 2, y + (h - im.size[1]) // 2), mask)


title = "Qwen-Image-2.1-Turbo  ·  T4 8-step 圖生圖／編輯實測"
text(60, 42, title, f_title, white)
text(
    60,
    106,
    "第 1 張冷啟動 139.4s   ｜   第 2 張暖啟動 105.4s   ｜   第 3 張 106.9s   ｜   T4 15GB · 1MP · 8 steps · CFG 1.0   ｜   session 已停止",
    f_sub,
    muted,
)

text(60, 158, "人物：水彩風格海報 ＋ 黃昏海邊換背景", f_sec, accent)
y1, h1, w1 = 200, 610, 544
xs1 = [60, 60 + 544 + 24, 60 + 2 * (544 + 24)]
imgs1 = [
    (os.path.join(work, "inputs", "001_portrait.jpg"), "輸入圖 1 · 001_portrait.jpg", "1200×1800（2:3）", muted),
    (os.path.join(work, "outputs", "test_watercolor.png"), "測試輸出 · 水彩風格海報", "832×1248 · 8 步 · 139.4s（冷）", accent),
    (os.path.join(work, "outputs", "batch_001_dusk_seaside.png"), "批次輸出 1 · 黃昏海邊背景", "832×1248 · 8 步 · 105.4s（暖）", accent),
]
for x, (p, label, meta, col) in zip(xs1, imgs1):
    card_box(x, y1, w1, h1)
    paste_rounded(Image.open(p).convert("RGB"), (x + 20, y1 + 18, w1 - 40, 500))
    text(x + 24, y1 + 532, label, f_card, white)
    text(x + 24, y1 + 568, meta, f_tag, col)

text(60, 850, "街景：白天城市 → 夜景霓虹燈", f_sec, amber)
y2, h2, w2 = 892, 540, 828
xs2 = [60, 60 + 828 + 24]
imgs2 = [
    (os.path.join(work, "inputs", "002_street.jpg"), "輸入圖 2 · 002_street.jpg", "1200×800（3:2）", muted),
    (os.path.join(work, "outputs", "batch_002_neon_night.png"), "批次輸出 2 · 夜景霓虹燈", "1248×832 · 8 步 · 106.9s（暖）", amber),
]
for x, (p, label, meta, col) in zip(xs2, imgs2):
    card_box(x, y2, w2, h2)
    paste_rounded(Image.open(p).convert("RGB"), (x + 22, y2 + 18, w2 - 44, 430))
    text(x + 26, y2 + 464, label, f_card, white)
    text(x + 26, y2 + 500, meta, f_tag, col)

text(
    60,
    1472,
    "輸入圖：Unsplash 公開範例圖 001（portrait）/ 002（street）   ·   模型：Qwen-Image-2.1-Turbo int8_convrot（Comfy-Org）·   官方 8 步 schedule   ·   輸出：PNG（RGBA）",
    f_foot,
    muted,
)
text(
    60,
    1508,
    "第 2、3 張在 session 開著、ComfyUI 與模型已載入的狀態下取得；第 1 張包含首次模型載入。詳細計時見 RUN_REPORT.md。",
    f_foot,
    muted,
)

out = os.path.join(work, "comparison.jpg")
canvas.save(out, quality=92, subsampling=0)
print("saved", out, canvas.size, os.path.getsize(out))
