"""coin_sounds.py: the coins of the Siege as siege-engine/audio/synth.ts plays them (the same numbers), for the two cues the app has as
files, assets/sounds/coinOut.wav and coinIn.wav, and, with a path as the argument, ten seconds of coins to listen to. Needs numpy."""
import sys, wave
import numpy as np
RATE = 44100
SCALE = [659.3, 740, 880, 987.8, 1108.7, 1318.5]
rng = np.random.default_rng(7)
def env(peak, attack, dur):
    tau = dur / 4; n = int((attack + 6 * tau) * RATE); t = np.arange(n) / RATE
    e = np.where(t < attack, peak * t / attack, peak * np.exp(-(t - attack) / tau))
    end = attack + 5 * tau
    return np.where(t > end, peak * np.exp(-5) * np.maximum(0, 1 - (t - end) / tau), e), t
def tone(peak, attack, dur, freq, to=None):
    e, t = env(peak, attack, dur); f = freq * (to / freq) ** np.minimum(1, t / dur) if to else np.full(len(t), freq)
    return e * np.sin(2 * np.pi * np.cumsum(f) / RATE)
def hiss(peak, attack, dur, low, high):
    e, t = env(peak, attack, dur); x = rng.uniform(-1, 1, len(t) + 4096); s, f = np.fft.rfft(x), np.fft.rfftfreq(len(x), 1 / RATE)
    s *= 1 / np.sqrt(1 + (f / low) ** 4) * 1 / np.sqrt(1 + (high / np.maximum(f, 1)) ** 4)
    return e * np.fft.irfft(s, len(x))[2048: 2048 + len(t)]
def mix(*parts):
    out = np.zeros(max(int(a * RATE) + len(x) for a, x in parts))
    for a, x in parts: i = int(a * RATE); out[i: i + len(x)] += x
    return out
celesta = lambda f, p, d: mix((0, tone(p, .005, d, f)), (0, tone(p * .16, .005, d * .55, f * 2)), (0, hiss(p * .22, .002, .01, 3500, 500)))
leather = lambda p: hiss(p, .003, .02, 1800, 140)
bounce = lambda v: mix((0, tone(.07 * v, .002, .028, 1180, 760)), (0, hiss(.1 * v, .001, .018, 3500, 600)))
slot = lambda n: celesta(SCALE[n % 6], .095, .12)
pick = lambda: mix((0, leather(.13)), (.012, celesta(SCALE[3], .062, .075)))
purse = lambda n: mix((0, leather(.09)), (.012, celesta(SCALE[2 + n % 3], .036, .075)))
paid = lambda: mix(*[(.06 + i * .035, celesta(SCALE[n], .085 - i * .012, .29)) for i, n in enumerate((0, 2, 4))])
throw = lambda: mix((0, leather(.11)), (.012, celesta(SCALE[1], .05, .075)))
def save(path, x):
    with wave.open(path, "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
if __name__ == "__main__":
    save("assets/sounds/coinOut.wav", throw() * 3); save("assets/sounds/coinIn.wav", pick() * 3)
    if len(sys.argv) > 1:
        parts = []
        for s in (.2, 1.4): parts += [(s, throw()), (s + .3, bounce(1)), (s + .52, bounce(.55)), (s + .64, bounce(.3))]
        parts += [(s, pick()) for s in (2.7, 3.2, 3.55)]
        parts += [(4.3 + i * .17, slot(i)) for i in range(6)] + [(5.32, paid())]
        parts += [(6.5 + i * .11, purse(i)) for i in range(6)]
        parts += [(7.8 + i * .17, slot(i)) for i in range(3)] + [(8.32, paid())]
        x = mix(*parts, (9.9, np.zeros(1000))); save(sys.argv[1], x / np.abs(x).max() * .7)
