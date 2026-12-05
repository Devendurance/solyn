from pathlib import Path
import re

from PIL import ImageFont

ROOT = Path(__file__).resolve().parent
SRT = ROOT / "captions.srt"
OUT = ROOT / "captions.ass"
SANS = str(Path.home() / ".local/share/fonts/InstrumentSans.ttf")
FONT = ImageFont.truetype(SANS, 38)

REPL = {
    "twenty-four": "24",
    "twenty-eight": "28",
    "28 day": "28-day",
    "Twelve point six five": "12.65",
    "Eighty": "80",
    "Eight of eight": "8 of 8",
}

OVERRIDES = {
    16: "Solyn is a non-custodial renewal safety net",
    17: "for commitments that are expensive or impossible to replace.",
}

HEADER = """[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Solyn,Instrument Sans,38,&H00F4EFE6,&H00F4EFE6,&H80000000,&H00000000,0,0,0,0,100,100,0,0,1,1.6,0,2,140,140,32,1
Style: Plate,Instrument Sans,38,&H00000000,&H00000000,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""


def parse_srt(text):
    blocks = re.split(r"\n\s*\n", text.strip())
    cues = []
    for block in blocks:
        lines = block.splitlines()
        if len(lines) < 3:
            continue
        m = re.match(r"(\d+):(\d+):(\d+),(\d+) --> (\d+):(\d+):(\d+),(\d+)", lines[1])
        if not m:
            continue
        h1, m1, s1, ms1, h2, m2, s2, ms2 = map(int, m.groups())
        start = h1 * 3600 + m1 * 60 + s1 + ms1 / 1000
        end = h2 * 3600 + m2 * 60 + s2 + ms2 / 1000
        body = " ".join(lines[2:]).strip()
        cues.append([start, end, body])
    return cues


def ass_time(t):
    h = int(t // 3600)
    m = int((t % 3600) // 60)
    s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def rewrap(text, width=46):
    text = " ".join(text.split())
    if len(text) <= width:
        return [text]
    words = text.split()
    best = None
    for i in range(1, len(words)):
        a = " ".join(words[:i])
        b = " ".join(words[i:])
        if len(a) <= width and len(b) <= width:
            score = abs(len(a) - len(b))
            if best is None or score < best[0]:
                best = (score, a, b)
    if best:
        return [best[1], best[2]]
    lines, cur = [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if len(t) <= width:
            cur = t
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def plate_event(lines, start, end, pos_y=1044):
    w = max(FONT.getlength(line) for line in lines)
    h = 46 if len(lines) == 1 else 92
    x0 = int(960 - w / 2 - 30)
    x1 = int(960 + w / 2 + 30)
    y0 = int(pos_y - h - 16)
    y1 = int(pos_y + 16)
    return (
        f"Dialogue: 0,{ass_time(start)},{ass_time(end)},Plate,,0,0,0,,"
        f"{{\\an7\\pos(0,0)\\p1\\c&H000000&\\alpha&H58&\\blur14\\bord0\\shad0}}"
        f"m {x0} {y0} l {x1} {y0} {x1} {y1} {x0} {y1}{{\\p0}}"
    )


def text_event(lines, start, end, pos_y=1044):
    body = r"\N".join(lines)
    return (
        f"Dialogue: 1,{ass_time(start)},{ass_time(end)},Solyn,,0,0,0,,"
        f"{{\\an2\\pos(960,{pos_y})}}{body}"
    )


def main():
    cues = parse_srt(SRT.read_text())
    events = []
    for idx, (start, end, body) in enumerate(cues, 1):
        body = OVERRIDES.get(idx, body)
        for k, v in REPL.items():
            body = body.replace(k, v)
        lines = rewrap(body, 46)
        events.append(plate_event(lines, start, end))
        events.append(text_event(lines, start, end))
    OUT.write_text(HEADER + "\n".join(events) + "\n")
    print(f"wrote {OUT} with {len(cues)} cues")
    for e in events[:6] + events[-4:]:
        print(e)


if __name__ == "__main__":
    main()
