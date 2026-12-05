from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parent
FF = "/tmp/opencode/bin/ffmpeg"
SEG = ROOT / "segments-preview"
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

# 01 opening
render_still(ROOT / "storyboard/01-opening.png", 12.2, SEG / "seg01.mp4")
# 02a letter, 02b ens case
render_still(ROOT / "storyboard/02-letter.png", 5.0, SEG / "seg02a.mp4")
render_still(ROOT / "storyboard/03-ens-case.png", 11.5, SEG / "seg02b.mp4")
# 03 insight
render_still(ROOT / "storyboard/04-insight.png", 6.0, SEG / "seg03.mp4")
# 04a title, 04b architecture
render_still(ROOT / "cards/title.png", 4.5, SEG / "seg04a.mp4")
render_still(ROOT / "storyboard/05-solution.png", 15.3, SEG / "seg04b.mp4")
# 05 dashboard
render_clip(ROOT / "recordings/01-dashboard.webm", 0.5, 7.5, SEG / "seg05.mp4", [
    (ROOT / "text/cap-dashboard.png", "between(t,0.4,6.8)"),
])
# 06a live cycle
render_clip(ROOT / "recordings/02-policy.webm", 0.2, 10.5, SEG / "seg06a.mp4", [
    (ROOT / "overlays/livecycle.png", None),
], 0.4)
# 06b evidence
render_clip(ROOT / "recordings/03-evidence-v2.webm", 0.0, 8.0, SEG / "seg06b.mp4", [], 1.9)
# 06c policy detail
render_clip(ROOT / "recordings/02-policy.webm", 0.5, 11.8, SEG / "seg06c.mp4", [
    (ROOT / "text/cap-livecycle2.png", "between(t,0.3,11.5)"),
], 1.9)
# 07 ens archive
render_clip(ROOT / "recordings/04-ens-archive.webm", 0.5, 12.0, SEG / "seg07.mp4", [
    (ROOT / "overlays/ens.png", None),
], 1.8)
# 08a failure
render_clip(ROOT / "recordings/05-failure.webm", 0.4, 7.5, SEG / "seg08a.mp4", [
    (ROOT / "overlays/failure.png", None),
])
# 08b invalid
render_clip(ROOT / "recordings/06-invalid-card.webm", 0.0, 8.0, SEG / "seg08b.mp4", [
    (ROOT / "overlays/invalid.png", None),
])
# 09 control
render_clip(ROOT / "recordings/08-guardian.webm", 4.5, 4.5, SEG / "seg09a.mp4", [
    (ROOT / "overlays/guardian.png", None),
])
render_clip(ROOT / "recordings/09-owner.webm", 4.5, 4.0, SEG / "seg09b.mp4", [
    (ROOT / "overlays/owner.png", None),
])
render_clip(ROOT / "recordings/10-deposit.webm", 4.0, 3.0, SEG / "seg09c.mp4", [
    (ROOT / "overlays/deposit.png", None),
])
# 10 proof
render_still(ROOT / "cards/proof-tech.png", 3.0, SEG / "seg10a.mp4")
render_clip(ROOT / "recordings/11-sourcify.webm", 0.5, 4.3, SEG / "seg10b.mp4", [])
render_still(ROOT / "cards/terminal.png", 5.0, SEG / "seg10c.mp4")
# 11 close
render_still(ROOT / "storyboard/12-close.png", 13.0, SEG / "seg11.mp4")

# audio
def make_audio():
    voices = [ROOT / "audio" / f"vo-{i:02d}.mp3" for i in range(1, 12)]
    starts = [1000, 12700, 29200, 35200, 55000, 62500, 92800, 104800, 120300, 131800, 144100]
    music = ROOT / "sound/music-staring-at-the-night-sky.mp3"
    clock = ROOT / "sound/sfx-clock-tick-tock-close-up.mp3"
    whoosh = ROOT / "sound/sfx-cinematic-whoosh.mp3"
    click = ROOT / "sound/sfx-select-click.mp3"
    bell = ROOT / "sound/sfx-achievement-bell.mp3"
    impact = ROOT / "sound/sfx-deep-heartbeat-impact.mp3"
    logo = ROOT / "sound/sfx-movie-logo-impact.mp3"
    inputs = []
    for v in voices:
        inputs += ["-i", str(v)]
    for p in [music, clock, whoosh, click, bell, impact, logo]:
        inputs += ["-i", str(p)]
    g = []
    for i, delay in enumerate(starts):
        g.append(f"[{i}:a]aresample=48000,pan=stereo|c0=c0|c1=c0,adelay={delay}:all=1[v{i}]")
    g.append("".join(f"[v{i}]" for i in range(11)) + "amix=inputs=11:normalize=0[voice]")
    g.append("[11:a]atrim=0:142,volume=0.16,afade=t=in:st=0:d=2,afade=t=out:st=138:d=4[music]")
    g.append("[12:a]aresample=48000,pan=stereo|c0=c0|c1=c0,atrim=0:11.7,volume=0.08[clock]")
    g.append("[13:a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume=0.12,asplit=3[w1][w2][w3]")
    g.append("[w1]adelay=17000:all=1[w1d]")
    g.append("[w2]adelay=34700:all=1[w2d]")
    g.append("[w3]adelay=131300:all=1[w3d]")
    g.append("[14:a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume=0.10,asplit=4[c1][c2][c3][c4]")
    g.append("[c1]adelay=57000:all=1[c1d]")
    g.append("[c2]adelay=62300:all=1[c2d]")
    g.append("[c3]adelay=92500:all=1[c3d]")
    g.append("[c4]adelay=120000:all=1[c4d]")
    g.append("[15:a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume=0.10,adelay=87500:all=1[bell]")
    g.append("[16:a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume=0.16,adelay=105000:all=1[impact]")
    g.append("[17:a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume=0.16,adelay=144100:all=1[logo]")
    g.append("[clock][w1d][w2d][w3d][c1d][c2d][c3d][c4d][bell][impact][logo]"
             "amix=inputs=11:normalize=0[sfx]")
    g.append("[voice][music][sfx]amix=inputs=3:normalize=0,"
             "loudnorm=I=-16:TP=-1.5:LRA=11,atrim=0:156.6[out]")
    run([FF, "-y", *inputs, "-filter_complex", ";".join(g), "-map", "[out]",
         "-ar", "48000", "-ac", "2", str(ROOT / "final-audio-preview.wav")])

def concat():
    names = ["seg01", "seg02a", "seg02b", "seg03", "seg04a", "seg04b", "seg05",
             "seg06a", "seg06b", "seg06c", "seg07", "seg08a", "seg08b",
             "seg09a", "seg09b", "seg09c", "seg10a", "seg10b", "seg10c", "seg11"]
    listfile = SEG / "list.txt"
    listfile.write_text("".join(f"file '{SEG / (n + '.mp4')}'\n" for n in names))
    run([FF, "-y", "-f", "concat", "-safe", "0", "-i", str(listfile),
         "-i", str(ROOT / "final-audio-preview.wav"),
         "-map", "0:v", "-map", "1:a",
         "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
         "-r", "30", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
         str(ROOT / "solyn-demo-preview.mp4")])

make_audio()
concat()
print("preview rendered", ROOT / "solyn-demo-preview.mp4")
