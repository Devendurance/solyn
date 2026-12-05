from pathlib import Path
import subprocess

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
FF = "/tmp/opencode/bin/ffmpeg"
SANS = str(Path.home() / ".local/share/fonts/InstrumentSans.ttf")
SERIF = str(Path.home() / ".local/share/fonts/InstrumentSerif.ttf")
TEXT = ROOT / "text"
SEG = ROOT / "segments"
TEXT.mkdir(exist_ok=True)
SEG.mkdir(exist_ok=True)
IVORY = (244, 239, 230, 255)
MIST = (184, 178, 167, 230)
ION = (216, 201, 255, 235)
INK = (8, 7, 10, 190)

def fnt(path, size):
    return ImageFont.truetype(path, size)

def run(cmd):
    subprocess.run(cmd, check=True)

def hud(name, text, right=False):
    im = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    f = fnt(SANS, 15)
    x = 80 if not right else 1920 - d.textlength(text, font=f) - 80
    d.text((x, 48), text, font=f, fill=(244, 239, 230, 184))
    im.save(TEXT / f"{name}.png")

def title(name, text, x, y, size=64):
    im = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.multiline_text((x, y), text, font=fnt(SERIF, size), fill=IVORY, spacing=8)
    im.save(TEXT / f"{name}.png")

def caption(name, text):
    im = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    f = fnt(SANS, 26)
    lines = text.split("\n")
    line_h = 34
    w = max(d.textlength(line, font=f) for line in lines)
    top = 958
    box = [960 - w / 2 - 18, top - 14, 960 + w / 2 + 18, top + len(lines) * line_h + 14]
    d.rounded_rectangle(box, radius=10, fill=INK)
    for i, line in enumerate(lines):
        lw = d.textlength(line, font=f)
        d.text((960 - lw / 2, top + i * line_h), line, font=f, fill=IVORY)
    im.save(TEXT / f"{name}.png")

def chapter(name, text):
    im = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    f = fnt(SANS, 13)
    w = d.textlength(text, font=f)
    d.rounded_rectangle([70, 898, 80 + w + 12, 938], radius=8, fill=(8, 7, 10, 150))
    d.text((80, 908), text, font=f, fill=ION)
    im.save(TEXT / f"{name}.png")

def render_still(src, dur, out, overlays=None, zoom=0):
    if overlays:
        raise RuntimeError("still overlays are pre-composed")
    cmd = [FF, "-y", "-loop", "1", "-i", src, "-t", f"{dur:.3f}",
           "-vf", "scale=1920:1080", "-r", "30", "-an",
           "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", out]
    run(cmd)

def render_clip(src, start, dur, out, overlays, pad=0.0):
    cmd = [FF, "-y", "-ss", f"{start:.3f}", "-i", src]
    for png, _ in overlays:
        cmd += ["-loop", "1", "-i", png]
    cmd += ["-t", f"{dur:.3f}"]
    chain = "[0:v]fps=30,scale=1920:1080[base];"
    idx = 1
    cur = "base"
    for _, enable in overlays:
        en = f":enable='{enable}'" if enable else ""
        chain += f"[{cur}][{idx}:v]overlay=0:0{en}[v{idx}];"
        cur = f"v{idx}"
        idx += 1
    if pad > 0:
        chain += f"[{cur}]tpad=stop_mode=clone:stop_duration={pad:.3f}[p];"
        cur = "p"
    chain += f"[{cur}]null[out]"
    cmd += ["-filter_complex", chain, "-map", "[out]", "-r", "30", "-an",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", out]
    run(cmd)

# text overlays
hud("hud-left", "SOLYN / RENEWAL SAFETY NET")
hud("hud-right", "A REAL CASE / 2025", right=True)
title("seg01-title", "She paid the\npremiums for 24 years.", 1000, 292, 64)
caption("seg01-cap", "Two payments missed during a hospital stay.\nThe policy was cancelled.")
caption("seg02a-cap", "Then a hospital stay. Two payments missed.\nThe policy was gone.")

chapter("ch5", "01 / 06   THE DASHBOARD")
caption("seg05-cap", "This is the live app.\nFour targets on the V2 vault.")

caption("seg06a-cap", "The policy is a compressed demo\nof a real recurring obligation.")
caption("seg06a-cap2", "The funding health shows the balance,\nthe quote, the reserves and the debt.")
chapter("ch6", "02 / 06   THE LIVE CYCLE")
caption("seg06b-cap", "The vault re-checks the live state.\nThe callback renews it.")
caption("seg06c-cap", "The Reactive check and the callback\nare separate public transactions.")

caption("seg07-cap", "ENS has a twenty-eight day minimum.\nThe live V2 names are not due until February.")
caption("seg07-cap2", "The three ENS renewals in the archive are real.")

caption("seg08a-cap", "A renewal can fail.\nThe vault records the reason.")
caption("seg08a-cap2", "The scheduler retries. The owner tops up.\nThe next attempt succeeds.")
chapter("ch8", "04 / 06   FAILURE AND DEFENSE")
caption("seg08b-cap", "A direct call to the callback reverts.\nThe vault only accepts the proxy and the authorized reactive.")

caption("seg09a-cap", "A guardian can top up and pause,\nnever withdraw.")
caption("seg09b-cap", "The owner can update the rule,\nset a guardian, or withdraw.")
caption("seg09c-cap", "The wallet writes go straight\nto the chain.")

chapter("ch10", "06 / 06   PROOF")

# 01
render_still(str(ROOT / "cards/seg01a.png"), 5.8, str(SEG / "seg01a.mp4"))
render_still(str(ROOT / "cards/seg01b.png"), 6.4, str(SEG / "seg01b.mp4"))

# 02a
render_still(str(ROOT / "cards/seg02a.png"), 5.0, str(SEG / "seg02a.mp4"))

# 02b, 03, 04a, 04b
render_still(str(ROOT / "cards/ens-case.png"), 11.5, str(SEG / "seg02b.mp4"), [], 0.00018)
render_still(str(ROOT / "cards/expiry.png"), 6.0, str(SEG / "seg03.mp4"), [], 0.00018)
render_still(str(ROOT / "cards/title.png"), 4.5, str(SEG / "seg04a.mp4"), [], 0.00015)
render_still(str(ROOT / "cards/architecture.png"), 15.3, str(SEG / "seg04b.mp4"), [], 0.00015)

# 05
render_clip(str(ROOT / "recordings/01-dashboard.webm"), 0.5, 7.5, str(SEG / "seg05.mp4"), [
    (TEXT / "ch5.png", None),
    (TEXT / "seg05-cap.png", "between(t,0.4,6.8)"),
])

# 06a
render_clip(str(ROOT / "recordings/02-policy.webm"), 0.2, 10.5, str(SEG / "seg06a.mp4"), [
    (ROOT / "overlays/livecycle.png", None),
    (TEXT / "seg06a-cap.png", "between(t,0.4,4.2)"),
    (TEXT / "seg06a-cap2.png", "between(t,4.4,8.0)"),
], 0.4)

# 06b
render_clip(str(ROOT / "recordings/03-evidence-v2.webm"), 0.0, 6.0, str(SEG / "seg06b.mp4"), [
    (TEXT / "ch6.png", None),
    (TEXT / "seg06b-cap.png", "between(t,0.3,5.8)"),
])

# 06c
render_clip(str(ROOT / "recordings/02-policy.webm"), 3.0, 5.8, str(SEG / "seg06c.mp4"), [
    (TEXT / "ch6.png", None),
    (TEXT / "seg06c-cap.png", "between(t,0.3,5.6)"),
])

# 07
render_clip(str(ROOT / "recordings/04-ens-archive.webm"), 0.5, 12.0, str(SEG / "seg07.mp4"), [
    (ROOT / "overlays/ens.png", None),
    (TEXT / "seg07-cap.png", "between(t,0.4,7.2)"),
    (TEXT / "seg07-cap2.png", "between(t,7.4,11.6)"),
], 1.8)

# 08a
render_clip(str(ROOT / "recordings/05-failure.webm"), 0.4, 7.5, str(SEG / "seg08a.mp4"), [
    (ROOT / "overlays/failure.png", None),
    (TEXT / "seg08a-cap.png", "between(t,0.3,4.2)"),
    (TEXT / "seg08a-cap2.png", "between(t,4.4,7.3)"),
])

# 08b
render_clip(str(ROOT / "recordings/06-invalid-card.webm"), 0.0, 8.0, str(SEG / "seg08b.mp4"), [
    (TEXT / "ch8.png", None),
    (TEXT / "seg08b-cap.png", "between(t,0.3,7.7)"),
])

# 09
render_clip(str(ROOT / "recordings/08-guardian.webm"), 4.5, 4.5, str(SEG / "seg09a.mp4"), [
    (ROOT / "overlays/guardian.png", None),
    (TEXT / "seg09a-cap.png", "between(t,0.3,4.3)"),
])
render_clip(str(ROOT / "recordings/09-owner.webm"), 4.5, 4.0, str(SEG / "seg09b.mp4"), [
    (ROOT / "overlays/owner.png", None),
    (TEXT / "seg09b-cap.png", "between(t,0.3,3.8)"),
])
render_clip(str(ROOT / "recordings/10-deposit.webm"), 4.0, 3.0, str(SEG / "seg09c.mp4"), [
    (ROOT / "overlays/deposit.png", None),
    (TEXT / "seg09c-cap.png", "between(t,0.3,2.9)"),
])

# 10
render_clip(str(ROOT / "recordings/11-sourcify.webm"), 0.5, 5.5, str(SEG / "seg10a.mp4"), [
    (TEXT / "ch10.png", None),
])
render_still(str(ROOT / "cards/terminal.png"), 5.9, str(SEG / "seg10b.mp4"), [], 0.0001)

# 11
render_still(str(ROOT / "cards/end.png"), 13.0, str(SEG / "seg11.mp4"), [], 0.0001)

# audio
def make_bed():
    run([FF, "-y",
         "-f", "lavfi", "-i", "sine=frequency=55:duration=148",
         "-f", "lavfi", "-i", "sine=frequency=110:duration=148",
         "-f", "lavfi", "-i", "anoisesrc=color=pink:duration=148:amplitude=0.02",
         "-filter_complex",
         "[0:a]volume=0.22,tremolo=f=0.07:d=0.3[a];[1:a]volume=0.07[b];[2:a]lowpass=f=900,volume=0.12[c];"
         "[a][b][c]amix=inputs=3:normalize=0,afade=t=in:st=0:d=3,afade=t=out:st=143:d=5[out]",
         "-map", "[out]", "-ar", "48000", "-ac", "2", str(ROOT / "bed.wav")])

def make_tick():
    run([FF, "-y", "-f", "lavfi", "-i", "sine=frequency=1200:duration=0.035",
         "-af", "volume=0.16,afade=t=out:st=0.006:d=0.028",
         "-ar", "48000", "-ac", "2", str(ROOT / "tick.wav")])

def make_boom():
    run([FF, "-y", "-f", "lavfi", "-i", "sine=frequency=45:duration=0.8",
         "-af", "volume=0.26,afade=t=out:st=0.05:d=0.75",
         "-ar", "48000", "-ac", "2", str(ROOT / "boom.wav")])

def make_audio():
    voices = [ROOT / "audio" / f"vo-{i:02d}.mp3" for i in range(1, 12)]
    starts = [1000, 12700, 29200, 35200, 55000, 62500, 84800, 96800, 112300, 123800, 135200]
    inputs = []
    for v in voices:
        inputs += ["-i", str(v)]
    inputs += ["-i", str(ROOT / "bed.wav"), "-i", str(ROOT / "tick.wav"), "-i", str(ROOT / "boom.wav")]
    graph = []
    for i, delay in enumerate(starts):
        graph.append(f"[{i}:a]aresample=48000,pan=stereo|c0=c0|c1=c0,adelay={delay}:all=1[v{i}]")
    graph.append("".join(f"[v{i}]" for i in range(11)) + "amix=inputs=11:normalize=0[voice]")
    graph.append("[11:a]volume=0.12[bed]")
    graph.append("[12:a]asplit=4[t1][t2][t3][t4]")
    for idx, delay in enumerate([500, 1500, 2500, 3500], start=1):
        graph.append(f"[t{idx}]adelay={delay}:all=1[td{idx}]")
    graph.append("[td1][td2][td3][td4]amix=inputs=4:normalize=0,volume=0.7[ticks]")
    graph.append("[13:a]adelay=97000:all=1,volume=0.7[boom]")
    graph.append("[voice][bed][ticks][boom]amix=inputs=4:normalize=0,"
                 "loudnorm=I=-16:TP=-1.5:LRA=11,atrim=0:148,asetpts=N/SR/TB[out]")
    run([FF, "-y", *inputs, "-filter_complex", ";".join(graph), "-map", "[out]",
         "-ar", "48000", "-ac", "2", str(ROOT / "final-audio.wav")])

def concat():
    names = ["seg01a", "seg01b", "seg02a", "seg02b", "seg03", "seg04a", "seg04b", "seg05",
             "seg06a", "seg06b", "seg06c", "seg07", "seg08a", "seg08b",
             "seg09a", "seg09b", "seg09c", "seg10a", "seg10b", "seg11"]
    listfile = SEG / "list.txt"
    listfile.write_text("".join(f"file '{SEG / (n + '.mp4')}'\n" for n in names))
    run([FF, "-y", "-f", "concat", "-safe", "0", "-i", str(listfile),
         "-i", str(ROOT / "final-audio.wav"),
         "-map", "0:v", "-map", "1:a",
         "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
         "-r", "30", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
         str(ROOT / "solyn-demo.mp4")])

make_bed()
make_tick()
make_boom()
make_audio()
concat()
print("rendered", ROOT / "solyn-demo.mp4")
