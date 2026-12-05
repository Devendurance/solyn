from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parent
FF = "/tmp/opencode/bin/ffmpeg"
BFF = "/tmp/opencode/ffmpeg-btbn/ffmpeg-master-latest-linux64-gpl/bin/ffmpeg"
SEG = ROOT / "segments-v2"
SEG.mkdir(exist_ok=True)

def run(cmd):
    subprocess.run(cmd, check=True)

def render_still(src, dur, out):
    run([FF, "-y", "-loop", "1", "-i", str(src), "-t", f"{dur:.3f}",
         "-vf", "scale=1920:1080", "-r", "30", "-an",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
         "-pix_fmt", "yuv420p", str(out)])

def render_clip(src, start, dur, out, overlays, pad=0.0):
    cmd = [FF, "-y", "-ss", f"{start:.3f}", "-i", str(src)]
    for png, _ in overlays:
        cmd += ["-loop", "1", "-i", str(png)]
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
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
            "-pix_fmt", "yuv420p", str(out)]
    run(cmd)

# story
render_still(ROOT / "storyboard/01-opening.png", 11.249, SEG / "seg01.mp4")
render_still(ROOT / "storyboard/02-letter.png", 5.000, SEG / "seg02a.mp4")
render_clip(ROOT / "motion/ens-motion.mp4", 0, 12.336, SEG / "seg02b.mp4", [], 0.003)
render_clip(ROOT / "motion/expiry-motion.mp4", 0, 6.051, SEG / "seg03.mp4", [], 0.018)
render_still(ROOT / "cards/title.png", 5.000, SEG / "seg04a.mp4")
render_clip(ROOT / "motion/architecture-motion.mp4", 0, 16.959, SEG / "seg04b.mp4", [], 0.026)

# demo
render_clip(ROOT / "recordings/01-dashboard.webm", 0.5, 7.096, SEG / "seg05.mp4", [
    (ROOT / "text/cap-dashboard.png", "between(t,0.4,6.8)"),
])
render_clip(ROOT / "recordings/02-policy.webm", 0.2, 13.0, SEG / "seg06a.mp4", [
    (ROOT / "overlays/livecycle.png", None),
], 2.64)
render_clip(ROOT / "recordings/02-policy.webm", 3.0, 8.0, SEG / "seg06b.mp4", [
    (ROOT / "text/cap-policy2.png", "between(t,0.3,7.5)"),
], 0.64)
render_clip(ROOT / "recordings/03-evidence-v2.webm", 0.0, 14.569, SEG / "seg06c.mp4", [], 8.449)
render_clip(ROOT / "recordings/04-ens-archive.webm", 0.5, 13.652, SEG / "seg07.mp4", [
    (ROOT / "overlays/ens.png", None),
], 2.972)
render_clip(ROOT / "recordings/05-failure.webm", 0.4, 8.5, SEG / "seg08a.mp4", [
    (ROOT / "overlays/failure.png", None),
], 0.54)
render_clip(ROOT / "recordings/06-invalid-card.webm", 0.0, 9.567, SEG / "seg08b.mp4", [
    (ROOT / "overlays/invalid.png", None),
], 0.607)
render_clip(ROOT / "recordings/08-guardian.webm", 4.5, 5.0, SEG / "seg09a.mp4", [
    (ROOT / "overlays/guardian.png", None),
])
render_clip(ROOT / "recordings/09-owner.webm", 4.5, 4.2, SEG / "seg09b.mp4", [
    (ROOT / "overlays/owner.png", None),
])
render_clip(ROOT / "recordings/10-deposit.webm", 4.0, 3.616, SEG / "seg09c.mp4", [
    (ROOT / "overlays/deposit.png", None),
])
render_still(ROOT / "cards/proof-tech.png", 3.5, SEG / "seg10a.mp4")
render_clip(ROOT / "recordings/11-sourcify.webm", 0.5, 4.5, SEG / "seg10b.mp4", [])
render_still(ROOT / "cards/terminal.png", 4.947, SEG / "seg10c.mp4")
render_still(ROOT / "storyboard/12-close.png", 12.957, SEG / "seg11.mp4")

# audio
def make_audio():
    starts = [400, 11649, 28985, 35036, 56995, 64091, 99660, 113312, 131379, 144195, 157142]
    voices = [ROOT / "audio-eleven" / f"vo-{i:02d}.mp3" for i in range(1, 12)]
    music = ROOT / "sound/music-staring-at-the-night-sky.mp3"
    clock = ROOT / "sound/sfx-clock-tick-tock-close-up.mp3"
    whoosh = ROOT / "sound/sfx-cinematic-whoosh.mp3"
    click = ROOT / "sound/sfx-select-click.mp3"
    bell = ROOT / "sound/sfx-achievement-bell.mp3"
    impact = ROOT / "sound/sfx-deep-heartbeat-impact.mp3"
    logo = ROOT / "sound/sfx-movie-logo-impact.mp3"
    sfx = [
        (clock, 0, 0.07),
        (whoosh, 11250, 0.09), (whoosh, 28585, 0.09), (whoosh, 39636, 0.09), (whoosh, 143795, 0.09),
        (click, 42636, 0.055), (click, 45136, 0.055), (click, 47136, 0.055), (click, 49136, 0.055),
        (click, 57595, 0.055), (click, 64691, 0.055), (click, 100260, 0.055), (click, 131979, 0.055),
        (impact, 16249, 0.11), (impact, 113912, 0.13),
        (bell, 33585, 0.07), (bell, 94691, 0.07),
        (logo, 156900, 0.13),
    ]
    inputs = []
    for v in voices:
        inputs += ["-i", str(v)]
    inputs += ["-i", str(music), "-i", str(music)]
    for p, _, _ in sfx:
        inputs += ["-i", str(p)]
    g = []
    for i, delay in enumerate(starts):
        g.append(f"[{i}:a]aresample=48000,pan=stereo|c0=c0|c1=c0,adelay={delay}:all=1[v{i}]")
    g.append("".join(f"[v{i}]" for i in range(11)) + "amix=inputs=11:normalize=0[voice]")
    g.append("[11:a]asplit=2[m1][m2]")
    g.append("[m1]atrim=0:142[m1t]")
    g.append("[m2]atrim=0:32[m2t]")
    g.append("[m1t][m2t]acrossfade=d=4,volume=0.16,afade=t=in:st=0:d=2,afade=t=out:st=165:d=4.699[music]")
    for j, (_, delay, vol) in enumerate(sfx):
        g.append(f"[{13+j}:a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume={vol},adelay={delay}:all=1[s{j}]")
    g.append("".join(f"[s{j}]" for j in range(len(sfx))) + f"amix=inputs={len(sfx)}:normalize=0[sfx]")
    g.append("[voice][music][sfx]amix=inputs=3:normalize=0,"
             "loudnorm=I=-16:TP=-1.5:LRA=11,atrim=0:169.699,apad=whole_dur=169.699[out]")
    run([FF, "-y", *inputs, "-filter_complex", ";".join(g), "-map", "[out]",
         "-ar", "48000", "-ac", "2", str(ROOT / "final-audio-v2.wav")])

def concat():
    names = ["seg01", "seg02a", "seg02b", "seg03", "seg04a", "seg04b", "seg05",
             "seg06a", "seg06b", "seg06c", "seg07", "seg08a", "seg08b",
             "seg09a", "seg09b", "seg09c", "seg10a", "seg10b", "seg10c", "seg11"]
    listfile = SEG / "list.txt"
    listfile.write_text("".join(f"file '{SEG / (n + '.mp4')}'\n" for n in names))
    nocaps = ROOT / "solyn-demo-preview-v2-nocaps.mp4"
    run([FF, "-y", "-f", "concat", "-safe", "0", "-i", str(listfile),
         "-i", str(ROOT / "final-audio-v2.wav"),
         "-map", "0:v", "-map", "1:a",
         "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
         "-r", "30", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
         str(nocaps)])
    out = ROOT / "solyn-demo-preview-v2.mp4"
    style = (
        "subtitles=captions.srt:force_style='"
        "FontName=Instrument Sans,FontSize=26,PrimaryColour=&H00E6EFF4,"
        "OutlineColour=&H80000000,BorderStyle=1,Outline=1,Shadow=1,"
        "Alignment=2,MarginV=22,WrapStyle=2'"
    )
    run([BFF, "-y", "-i", str(nocaps), "-vf", style,
         "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
         "-c:a", "copy", "-movflags", "+faststart", str(out)])

make_audio()
concat()
print("preview v2 rendered")
