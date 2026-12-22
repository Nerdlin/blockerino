// Original one-shot effects. Run with node scripts/bake-game-cues.js from project root.
const fs = require('node:fs');
const rate = 24000;
const tau = Math.PI * 2;
let seed = 7813;
function noise() {
	seed = Math.imul(seed, 1664525) + 1013904223 | 0;
	return seed / 2147483648;
}

// [onset, pitch, decay time, strength, noise level, frequency sweep]
function cue(name, events, peak = .46) {
	const samples = new Float64Array(Math.ceil(rate * Math.max(...events.map(([at, , decay]) => at + 6 * decay))));
	for (const [at, hz, decay, strength, grit = 0, slide = 0] of events) {
		let low = 0;
		for (let i = Math.round(at * rate); i < samples.length; i++) {
			const t = i / rate - at;
			if (t < 0) continue;
			low += .38 * (noise() - low);
			const env = Math.min(1, t * 850) * Math.exp(-t / decay);
			const phase = tau * (hz * t + slide * decay * (1 - Math.exp(-t / decay)));
			samples[i] += strength * env * (Math.sin(phase) + .28 * Math.sin(phase * 2.13) + grit * low);
		}
	}
	const gain = peak * 32767 / samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
	const wav = Buffer.alloc(44 + samples.length * 2);
	wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4);
	wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
	wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
	wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28);
	wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
	wav.write('data', 36); wav.writeUInt32LE(samples.length * 2, 40);
	samples.forEach((v, i) => wav.writeInt16LE(Math.round(v * gain), 44 + i * 2));
	fs.writeFileSync('assets/sounds/' + name + '.wav', wav);
}
cue('coinIn', [[0, 1046, .045, .75, .1], [.067, 1568, .069, 1], [.07, 3108, .042, .28]], .31);
cue('coinOut', [[0, 1568, .045, .7], [.055, 988, .047, .9], [.103, 420, .018, .62, 1.9]], .33);
cue('bowLoose', [[0, 470, .035, .58, .3, 230], [.012, 205, .06, .7, 2.3, 135], [.03, 970, .044, .15, 2, 470]], .32);
cue('woodHit', [[0, 96, .051, 1, .55, 99], [0, 340, .017, .85, 3], [.023, 164, .036, .48, .3]]);
cue('buildDone', [[0, 245, .028, 1, 1.6], [.122, 324, .033, 1, 1.2], [.185, 784, .061, .6], [.235, 1175, .076, .52]]);
cue('diceRoll', [0, .032, .071, .094, .142, .198, .218, .281, .366].map((at, i) => [at, 443 + 295 * noise(), .014, 1 - .066 * i, 2.1, 180]));
cue('tilePair', [[0, 722, .021, 1, .8], [.047, 1034, .03, .85, .6], [.05, 2034, .027, .2]], .33);

seed = 418;
cue('caveBlast', [[0,55,.4,1.2,2,140],[.08,38,.56,1.4,1.3,36],[.32,67,.31,.8,2,50],[.58,45,.24,.6,1.8,30]],.65);
cue('dawnBell', [[0,523,.54,1],[0,1048,.34,.42],[0,1514,.2,.25],[.43,784,.51,.7]],.33);
cue('dogBark', [[0,185,.063,1,1.3,360],[.04,126,.064,.72,.8,120],[.31,199,.08,.9,1,380]],.42);
