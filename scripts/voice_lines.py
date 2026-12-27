"""voice_lines.py : cuts the recordings of the herald into his lines (constants/Narrator.ts) and writes them as base64 mp3 into
siege-engine/audio/voice/{ru,en}.ts. Recordings: scripts/art/siege/voice/{ru,en}.mp3 and {ru,en}-2.mp3, the lines in the order of
LINES with a long pause between them. ElevenLabs eleven_v4, voices Nester (ru) and Silas (en), generated on 2026-12-27 under the paid Starter plan,
which has the commercial licence: whatever replaces them has to come from a paid plan too. Needs ffmpeg and numpy.
    python scripts/voice_lines.py [folder]    with a folder the lines are written there as files as well, to be listened to"""
import base64, os, re, subprocess, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT, RATE = os.path.join(ROOT, "scripts/art/siege/voice"), os.path.join(ROOT, "siege-engine/audio/voice"), 44100
LINES = {"": ["isle", "blood", "winter", "breach", "cave", "crown", "dawn", "brute"], "-2": ["pact", "crypt", "colossus", "triumph"]}
LOUD, PEAK = -18.0, -1.5   # LUFS of every line, and the peak it may not pass, dB
QUIET, BETWEEN, BREATH = 10 ** (-42 / 20), .7, .28   # what counts as a pause; between two lines; the longest inside one, seconds

def ff(args, data=None):
    return subprocess.run(["ffmpeg", "-hide_banner", *args], input=data, capture_output=True, check=True)

def load(name):
    return np.frombuffer(ff(["-v", "error", "-i", os.path.join(SRC, name), "-af", "highpass=f=70", "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"]).stdout, np.float32)

def speech(x):
    """the stretches with a voice in them, as pairs of samples"""
    hop = RATE // 100
    loud = np.array([np.abs(x[i:i + hop]).max() > QUIET for i in range(0, len(x), hop)])
    edge = np.flatnonzero(np.diff(np.concatenate([[0], loud.astype(int), [0]])))
    runs = []
    for a, b in zip(edge[::2], edge[1::2]):
        if runs and a - runs[-1][1] < 12: runs[-1][1] = b
        else: runs.append([a, b])
    return [(a * hop, min(len(x), b * hop)) for a, b in runs if b - a >= 6]

def groups(runs):
    out = [[runs[0]]]
    for run in runs[1:]:
        if run[0] - out[-1][-1][1] > BETWEEN * RATE: out.append([run])
        else: out[-1].append(run)
    return out

def line(x, runs):
    """the pieces of one line, its own pauses no longer than a breath, soft at every cut"""
    lead, tail, parts = int(.03 * RATE), int(.14 * RATE), []
    for i, (a, b) in enumerate(runs):
        gap = runs[i + 1][0] - b if i + 1 < len(runs) else None
        after = tail if gap is None else min(gap / 2, BREATH * RATE / 2)
        before = lead if i == 0 else min((a - runs[i - 1][1]) / 2, BREATH * RATE / 2)
        part = x[max(0, int(a - before)):int(b + after)].copy()
        n = min(len(part) // 2, int(.012 * RATE)); part[:n] *= np.linspace(0, 1, n)
        m = min(len(part) // 2, int((.09 if gap is None else .012) * RATE)); part[-m:] *= np.linspace(1, 0, m)
        parts.append(part)
    return np.concatenate(parts)

def loudness(x):
    said = ff(["-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-af", "ebur128", "-f", "null", "-"], np.concatenate([x, np.zeros(RATE, np.float32)]).astype("<f4").tobytes()).stderr.decode("utf8", "replace")
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", said)[-1])

def level(x):
    x = x * 10 ** ((LOUD - loudness(x)) / 20)
    top = 10 ** (PEAK / 20); knee = top * .7; over = np.abs(x) > knee
    x[over] = np.sign(x[over]) * (knee + (top - knee) * np.tanh((np.abs(x[over]) - knee) / (top - knee)))
    return x.astype("<f4")

for language in ("ru", "en"):
    pieces = {}
    for part, names in LINES.items():
        whole = load(language + part + ".mp3")
        cut = groups(speech(whole))
        assert len(cut) == len(names), (language + part, len(cut))
        pieces.update({name: line(whole, runs) for name, runs in zip(names, cut)})
    rows = []
    for name, x in pieces.items():
        x = level(x)
        mp3 = ff(["-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "64k", "-write_xing", "0", "-id3v2_version", "0", "-f", "mp3", "-"], x.tobytes()).stdout
        rows.append(f'\t{name}: "{base64.b64encode(mp3).decode()}",\n')
        print(f"{language} {name:7} {len(x) / RATE:4.2f} s  {loudness(x):6.1f} LUFS  peak {20 * np.log10(np.abs(x).max()):5.1f}  {len(mp3) / 1024:4.0f} KB")
        if len(sys.argv) > 1:
            os.makedirs(sys.argv[1], exist_ok=True); open(os.path.join(sys.argv[1], f"{language}-{name}.mp3"), "wb").write(mp3)
    with open(os.path.join(OUT, language + ".ts"), "w", encoding="utf8", newline="\n") as f:
        f.write('import type { VoiceBank } from "./index";\n\n// made by scripts/voice_lines.py: not to be edited by hand\nexport const bank: VoiceBank = {\n' + "".join(rows) + "};\n")
