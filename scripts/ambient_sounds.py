"""ambient_sounds.py : the sounds of the land and the bells of the morning, out of the recordings in scripts/art/siege/ambient.
Loops and single cries go as base64 mp3 into siege-engine/audio/ambient/bank.ts (a page inside the app may not fetch a file), the
bells into assets/sounds/dawnBell.mp3. Recordings: ElevenLabs Sound Effects v3, generated on 2026-12-28 under the paid Starter plan, which has
the commercial licence: whatever replaces them has to come from a paid plan too. Needs ffmpeg and numpy.
    python scripts/ambient_sounds.py"""
import base64, os, subprocess
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT, RATE = os.path.join(ROOT, "scripts/art/siege/ambient"), os.path.join(ROOT, "siege-engine/audio/ambient/bank.ts"), 32000
EDGE = .2  # seconds a loop is written past both of its ends: an mp3 is never cut to the sample, a loop that runs inside itself does not care

def ff(args, data=None): return subprocess.run(["ffmpeg", "-hide_banner", "-v", "error", *args], input=data, capture_output=True, check=True).stdout
def load(name, *filters, rate=RATE):
    return np.frombuffer(ff(["-i", os.path.join(SRC, name + ".mp3"), "-af", ",".join(filters or ["anull"]), "-ac", "1", "-ar", str(rate), "-f", "f32le", "-"]), np.float32).astype(float)
def mp3(x, kbps, rate=RATE): return ff(["-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-", "-b:a", f"{kbps}k", "-f", "mp3", "-"], x.astype(np.float32).tobytes())
def level(x, rms, peak=-3.0):
    """to `rms` decibels; what sticks out is bent and not cut"""
    y = x * 10 ** (rms / 20) / np.sqrt((x ** 2).mean()); top = 10 ** (peak / 20)
    return np.tanh(y / top) * top
def even(x, most=2.4):
    """drops that knock far louder than the rest come back with every turn of a loop and are heard as its seam: they are held down to `most` times the usual"""
    n = RATE // 200; high = np.abs(np.diff(x, prepend=x[0])); e = np.array([high[i:i + n].max() for i in range(0, len(x) - n, n)])
    g = np.minimum(1, most * np.median(e) / np.maximum(e, 1e-9)); g = np.minimum(np.minimum(g, np.roll(g, 1)), np.roll(g, -1))
    return x * np.interp(np.arange(len(x)), np.arange(len(g)) * n + n / 2, g)
def loop(name, a, b, rms, *filters, blend=1.2):
    """seconds a..b: the end runs over into the beginning"""
    x = load(name, *filters)[int(a * RATE):int(b * RATE)]
    if name.startswith("rain"): x = even(x)
    n = int(blend * RATE); u = np.linspace(0, np.pi / 2, n)
    y = x[:-n].copy(); y[:n] = y[:n] * np.sin(u) + x[-n:] * np.cos(u)
    y = level(y, rms); e = int(EDGE * RATE)
    return np.concatenate([y[-e:], y, y[:e]]), len(y) / RATE
def cry(name, a, b, rms, *filters, fade=.15):
    x = load(name, *filters)[int(a * RATE):int(b * RATE)].copy(); n = int(fade * RATE); u = np.linspace(0, 1, n)
    x[:n] *= u; x[-n:] *= u[::-1]
    return level(x, rms)

if __name__ == "__main__":
    lines = []
    def put(key, x, long=0, kbps=48):
        raw = mp3(x, kbps); lines.append(f'\t{key}: {{ long: {long:.4f}, raw: "{base64.b64encode(raw).decode()}" }},'); print(key, f"{len(x) / RATE:.1f} s", len(raw) // 1024, "KB")
    for key, args in {
        "birds": ("day1", 0, 22, -24, "highpass=f=250"), "shore": ("shore1", 10.8, 22, -24, "highpass=f=90", "adeclick=w=45:o=75", "lowpass=f=5900"), "crickets": ("night1", 10, 21.8, -30, "highpass=f=300"),
        "portal": ("portal1", 4.5, 14, -22, "highpass=f=45"), "rainfall": ("rain1", 0, 16, -24, "highpass=f=150", "adeclick=w=45:o=75:t=2"), "hearth": ("fire1", 0, 14, -26, "highpass=f=80"),
    }.items(): put(key, *loop(*args))
    put("owl", cry("night1", 5.4, 10, -22, "highpass=f=200", "lowpass=f=1500", fade=.5))
    put("gull", cry("shore1", 1.3, 2.78, -25, "highpass=f=500", "lowpass=f=6200"))
    put("flush", cry("flush1", .5, 2.1, -20, "highpass=f=150", fade=.12))
    if os.path.exists(os.path.join(SRC, "beast1.mp3")): put("beast", cry("beast1", 0, 5, -22, "highpass=f=90", "lowpass=f=2200", fade=.3))
    with open(OUT, "w", encoding="utf8", newline="\n") as f:
        f.write("// Made by scripts/ambient_sounds.py: do not edit by hand.\n\n/** `long`: seconds of a loop, which begins EDGE seconds into its recording; 0 for a sound that is heard once. */\n"
                f"export const EDGE = {EDGE};\nexport const RECORDED = {{\n" + "\n".join(lines) + "\n} as const satisfies Record<string, { long: number; raw: string }>;\nexport type Recorded = keyof typeof RECORDED;\n")
    # three slow strokes on two bells, each left to ring under the next
    hz = 44100; bells = [load(n, "highpass=f=40", rate=hz) for n in ("bell2", "bell1")]; whole = np.zeros(int(hz * 11.5))
    for at, which, loud in ((0, 0, 1), (2.7, 1, .72), (5.4, 0, .62)):
        x = bells[which]; start = np.argmax(np.abs(x) > .1 * np.abs(x).max()) - int(.01 * hz); x = x[max(0, start):] * loud / np.abs(x).max()
        i = int(at * hz); n = min(len(x), len(whole) - i); whole[i:i + n] += x[:n]
    n = int(2.5 * hz); whole[-n:] *= np.linspace(1, 0, n) ** 1.5
    whole *= 10 ** (-5.5 / 20) / np.abs(whole).max()
    open(os.path.join(ROOT, "assets/sounds/dawnBell.mp3"), "wb").write(mp3(whole, 112, hz))
