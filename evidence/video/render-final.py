from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parent
BFF = "/tmp/opencode/ffmpeg-btbn/ffmpeg-master-latest-linux64-gpl/bin/ffmpeg"
SEG = ROOT / "segments-v2"
listfile = SEG / "list.txt"
out = ROOT / "solyn-demo-final.mp4"

subprocess.run([
    BFF, "-y",
    "-f", "concat", "-safe", "0", "-i", str(listfile),
    "-i", str(ROOT / "final-audio-v4.wav"),
    "-filter_complex", "[0:v]ass=captions.ass[v]",
    "-map", "[v]", "-map", "1:a",
    "-c:v", "libx264", "-preset", "slow", "-crf", "18",
    "-pix_fmt", "yuv420p", "-r", "30",
    "-c:a", "aac", "-b:a", "256k",
    "-shortest", "-movflags", "+faststart",
    str(out),
], check=True)
print("final rendered")
