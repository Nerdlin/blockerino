// Shared by the rider and its pixel-grid renderer. Times in milliseconds.
export function chewDuration(bite: number) {
	"worklet";
	switch (bite % 4) {
		case 0: return 810;
		case 1: return 690;
		case 2: return 1120;
		default: return 880;
	}
}

export function grazingFrame(ms: number) {
	"worklet";
	if (ms < 450) return Math.floor(Math.max(0, ms) / 150);
	let elapsed = (ms - 450) % 3500;
	let bite = 0;
	while (bite < 3 && elapsed >= chewDuration(bite)) elapsed -= chewDuration(bite++);
	// A pause at the end of the long bite, a little lift of the neck between mouthfuls.
	const phase = elapsed / chewDuration(bite);
	if (bite === 2 && phase > .83) return phase > .95 ? 3 : 4;
	return 3 + Math.min(4, Math.floor(phase * (bite === 2 ? 6 : 5)));
}
