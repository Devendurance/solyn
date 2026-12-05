from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parent
FF = "/tmp/opencode/bin/ffmpeg"
BFF = "/tmp/opencode/ffmpeg-btbn/ffmpeg-master-latest-linux64-gpl/bin/ffmpeg"
SEG = ROOT / "segments-v2"

def run(cmd):
    subprocess.run(cmd, check=True)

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

# Re-render the ENS archive segment with the corrected February copy.
render_clip(ROOT / "recordings/04-ens-archive.webm", 0.5, 13.652, SEG / "seg07.mp4", [
    (ROOT / "overlays/ens.png", None),
], 2.972)

names = ["seg01", "seg02a", "seg02b", "seg03", "seg04a", "seg04b", "seg05",
         "seg06a", "seg06b", "seg06c", "seg07", "seg08a", "seg08b",
         "seg09a", "seg09b", "seg09c", "seg10a", "seg10b", "seg10c", "seg11"]
listfile = SEG / "list.txt"
listfile.write_text("".join(f"file '{SEG / (n + '.mp4')}'\n" for n in names))
nocaps = ROOT / "solyn-demo-preview-v6-nocaps.mp4"
run([FF, "-y", "-f", "concat", "-safe", "0", "-i", str(listfile),
     "-i", str(ROOT / "final-audio-v4.wav"),
     "-map", "0:v", "-map", "1:a",
     "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
     "-r", "30", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
     str(nocaps)])

out = ROOT / "solyn-demo-preview-v6.mp4"
run([BFF, "-y", "-i", str(nocaps), "-vf", "ass=captions.ass",
     "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
     "-c:a", "copy", "-movflags", "+faststart", str(out)])
print("preview v6 rendered")
