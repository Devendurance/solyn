from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parent
FF = "/tmp/opencode/bin/ffmpeg"
BFF = "/tmp/opencode/ffmpeg-btbn/ffmpeg-master-latest-linux64-gpl/bin/ffmpeg"

def run(cmd):
    subprocess.run(cmd, check=True)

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
inputs += ["-i", str(music)]
for p, _, _ in sfx:
    inputs += ["-i", str(p)]

g = []
for i, delay in enumerate(starts):
    g.append(f"[{i}:a]aresample=48000,pan=stereo|c0=c0|c1=c0,adelay={delay}:all=1[v{i}]")
g.append("".join(f"[v{i}]" for i in range(11)) + "amix=inputs=11:normalize=0[voice]")
g.append("[11:a]atrim=0:142,volume=0.16,afade=t=in:st=0:d=2,afade=t=out:st=136.5:d=5.5[music]")
for j, (_, delay, vol) in enumerate(sfx):
    g.append(f"[{12+j}:a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume={vol},adelay={delay}:all=1[s{j}]")
g.append("".join(f"[s{j}]" for j in range(len(sfx))) + f"amix=inputs={len(sfx)}:normalize=0[sfx]")
g.append("[voice][music][sfx]amix=inputs=3:normalize=0,"
         "loudnorm=I=-16:TP=-1.5:LRA=11,atrim=0:169.699,apad=whole_dur=169.699[out]")
run([FF, "-y", *inputs, "-filter_complex", ";".join(g), "-map", "[out]",
     "-ar", "48000", "-ac", "2", str(ROOT / "final-audio-v3.wav")])

nocaps = ROOT / "solyn-demo-preview-v3-nocaps.mp4"
muxed = ROOT / "solyn-demo-preview-v4-nocaps.mp4"
run([FF, "-y", "-i", str(nocaps), "-i", str(ROOT / "final-audio-v3.wav"),
     "-map", "0:v", "-map", "1:a", "-c:v", "copy",
     "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(muxed)])

out = ROOT / "solyn-demo-preview-v4.mp4"
run([BFF, "-y", "-i", str(muxed), "-vf", "ass=captions.ass",
     "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
     "-c:a", "copy", "-movflags", "+faststart", str(out)])
print("preview v4 rendered")
