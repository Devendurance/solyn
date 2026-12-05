from pathlib import Path
import math
import subprocess

from PIL import Image, ImageDraw, ImageFont

FF = "/tmp/opencode/bin/ffmpeg"
ROOT = Path(__file__).resolve().parent
W, H = 1920, 1080
SANS = str(Path.home() / ".local/share/fonts/InstrumentSans.ttf")
SERIF = str(Path.home() / ".local/share/fonts/InstrumentSerif.ttf")
IVORY = (244, 239, 230)
ION = (196, 181, 253)
ION_DEEP = (124, 58, 237)
CORAL = (251, 113, 133)

def font(p, s):
    return ImageFont.truetype(p, s)

def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)

def dot(d, x, y, color, r=7, glow=26):
    for rr, a in [(glow, 18), (glow * 0.6, 32), (r + 5, 70)]:
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(*color, int(a)))
    d.ellipse([x - r, y - r, x + r, y + r], fill=(*color, 255))

def encode(frames, fps, out):
    proc = subprocess.Popen(
        [FF, "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(fps),
         "-i", "-", "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "19",
         "-pix_fmt", "yuv420p", str(out)],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    for frame in frames:
        proc.stdin.write(frame.tobytes())
    proc.stdin.close()
    proc.wait()
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg failed for {out}")

def ens():
    base = Image.open(ROOT / "storyboard/03-ens-case.png").convert("RGB")
    dur = 12.336
    frames = []
    for f in range(int(dur * 30)):
        t = f / 30
        im = base.copy()
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        # scan line across the laptop screen
        scan = ease((t - 1.2) / 3.8)
        if 1.2 <= t <= 5.0:
            x = 1010 + 780 * scan
            d.line([(x, 240), (x, 756)], fill=(*ION, 52), width=2)
        # renewal bar under the name
        p = ease((t - 1.5) / 3.8)
        if t >= 1.5:
            d.rounded_rectangle([1070, 472, 1748, 479], radius=3, fill=(40, 32, 36, 255))
            if p > 0:
                d.rounded_rectangle([1070, 472, 1070 + 678 * p, 479], radius=3, fill=(*CORAL, 255))
        # price pulse
        if 6.0 <= t <= 8.2:
            pulse = 0.5 + 0.5 * math.sin((t - 6.0) * math.pi * 2.2)
            a = int(40 + 40 * pulse)
            d.rounded_rectangle([1064, 486, 1754, 626], radius=10, outline=(*CORAL, a), width=2)
        # stamp
        if t >= 5.0:
            s = 1.0 + 1.15 * (1 - ease((t - 5.0) / 0.38))
            alpha = int(255 * ease((t - 5.0) / 0.22))
            stamp = Image.new("RGBA", (420, 160), (0, 0, 0, 0))
            sd = ImageDraw.Draw(stamp)
            sd.rounded_rectangle([5, 5, 415, 155], radius=10, outline=(*CORAL, 255), width=4)
            sd.text((38, 42), "LAPSED", font=font(SANS, 64), fill=(*CORAL, 255))
            stamp = stamp.rotate(-12, expand=True, resample=Image.BICUBIC)
            stamp = stamp.resize((max(1, int(stamp.width * s)), max(1, int(stamp.height * s))), Image.LANCZOS)
            if alpha < 255:
                a = stamp.getchannel("A").point(lambda v: int(v * alpha / 255))
                stamp.putalpha(a)
            ov.alpha_composite(stamp, (1330, 320))
        # reclaimed badge
        if t >= 9.1:
            a = int(255 * ease((t - 9.1) / 0.5))
            badge = Image.new("RGBA", (300, 52), (0, 0, 0, 0))
            bd = ImageDraw.Draw(badge)
            bd.rounded_rectangle([1, 1, 299, 51], radius=8, fill=(15, 13, 20, 235), outline=(*ION, 220), width=1)
            bd.text((18, 15), "RECLAIMED", font=font(SANS, 15), fill=(*ION, 255))
            bd.text((176, 15), "12.65 ETH", font=font(SANS, 15), fill=(*IVORY, 255))
            aa = badge.getchannel("A").point(lambda v: int(v * a / 255))
            badge.putalpha(aa)
            ov.alpha_composite(badge, (1420, 640))
        im = Image.alpha_composite(im.convert("RGBA"), ov).convert("RGB")
        frames.append(im)
    encode(frames, 30, ROOT / "motion/ens-motion.mp4")
    print("ens motion done", len(frames))

def expiry():
    base = Image.open(ROOT / "storyboard/04-insight.png").convert("RGB")
    dur = 6.051
    frames = []
    cx, cy, r = 1430, 520, 300
    for f in range(int(dur * 30)):
        t = f / 30
        im = base.copy()
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        p = ease(t / 5.0)
        start = -90
        end = -90 + 300 * p
        if p > 0.002:
            box = [cx - r, cy - r, cx + r, cy + r]
            d.arc(box, start=start, end=end, fill=(*ION, 24), width=20)
            d.arc(box, start=start, end=end, fill=(*ION, 58), width=10)
            d.arc(box, start=start, end=end, fill=(*ION, 255), width=4)
        angle = math.radians(end)
        mx = cx + math.cos(angle) * r
        my = cy + math.sin(angle) * r
        dot(d, mx, my, ION, 7, 26)
        # on-chain pill
        if t >= 5.0:
            a = int(255 * ease((t - 5.0) / 0.45))
            badge = Image.new("RGBA", (236, 38), (0, 0, 0, 0))
            bd = ImageDraw.Draw(badge)
            bd.rounded_rectangle([1, 1, 235, 37], radius=19, fill=(15, 13, 20, 225), outline=(*ION, 210), width=1)
            bd.text((54, 11), "DATE ON-CHAIN", font=font(SANS, 13), fill=(*ION, 255))
            aa = badge.getchannel("A").point(lambda v: int(v * a / 255))
            badge.putalpha(aa)
            ov.alpha_composite(badge, (1312, 760))
        im = Image.alpha_composite(im.convert("RGBA"), ov).convert("RGB")
        frames.append(im)
    encode(frames, 30, ROOT / "motion/expiry-motion.mp4")
    print("expiry motion done", len(frames))

def architecture():
    base = Image.open(ROOT / "storyboard/05-solution.png").convert("RGB")
    dur = 16.959
    paths = [
        (1190, 360, 1190, 470, 3.0, 5.0, (1010, 470, 1370, 600)),   # fund: user -> vault
        (1370, 535, 1460, 535, 5.5, 7.0, (1460, 470, 1820, 600)),   # check: vault -> reactive
        (1640, 470, 1640, 360, 7.5, 9.5, (1460, 250, 1820, 360)),   # renew: reactive -> target
        (1460, 305, 1370, 305, 9.5, 11.5, (1010, 250, 1370, 360)),  # expiry: target -> user
    ]
    def gen():
        for f in range(int(dur * 30)):
            t = f / 30
            im = base.copy()
            ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            d = ImageDraw.Draw(ov)
            for x1, y1, x2, y2, t0, t1, box in paths:
                if t0 <= t <= t1:
                    p = ease((t - t0) / (t1 - t0))
                    x = x1 + (x2 - x1) * p
                    y = y1 + (y2 - y1) * p
                    for k in range(1, 7):
                        pp = max(0.0, p - k * 0.025)
                        tx = x1 + (x2 - x1) * pp
                        ty = y1 + (y2 - y1) * pp
                        d.ellipse([tx - 3, ty - 3, tx + 3, ty + 3], fill=(*ION, max(0, 80 - k * 12)))
                    dot(d, x, y, ION, 7, 24)
                if t >= t1:
                    d.rounded_rectangle(box, radius=14, outline=(*ION, 120), width=2)
            if 11.0 <= t <= 15.0:
                p = ease((t - 11.0) / 4.0)
                d.line([(1012, 758), (1012 + 700 * p, 758)], fill=(*ION, 150), width=2)
            im = Image.alpha_composite(im.convert("RGBA"), ov).convert("RGB")
            yield im
    encode(gen(), 30, ROOT / "motion/architecture-motion.mp4")
    print("architecture motion done")

(ROOT / "motion").mkdir(exist_ok=True)
architecture()
