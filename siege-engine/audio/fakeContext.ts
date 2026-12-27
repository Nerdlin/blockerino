// A stand-in AudioContext that only writes down what was asked of it: there is no sound in a test.

export type Event = [kind: string, value: number, time: number];
export class Param {
	events: Event[] = [];
	constructor(public value = 0) {}
	private add(kind: string, value: number, time: number) {
		this.events.push([kind, value, time]);
		return this;
	}
	setValueAtTime(v: number, t: number) { return this.add("set", v, t); }
	linearRampToValueAtTime(v: number, t: number) { return this.add("linear", v, t); }
	exponentialRampToValueAtTime(v: number, t: number) { return this.add("exp", v, t); }
	setTargetAtTime(v: number, t: number) { return this.add("target", v, t); }
	cancelScheduledValues(t: number) {
		this.events = this.events.filter((e) => e[2] < t);
		return this;
	}
}
export class Node {
	to: unknown[] = [];
	constructor(readonly kind: string) {}
	connect(to: unknown) { this.to.push(to); return to; }
	disconnect() { this.to = []; }
}
export class Gain extends Node { gain = new Param(1); constructor() { super("gain"); } }
export class Source extends Node {
	started?: number;
	stopped?: number;
	onended: (() => void) | null = null;
	buffer: unknown = null;
	loop = false;
	type = "sine";
	frequency = new Param(440);
	detune = new Param();
	start(t = 0) { this.started = t; }
	stop(t = 0) { this.stopped = t; }
}
export class Context {
	static made: Context[] = [];
	currentTime = 1;
	sampleRate = 8000;
	state = "suspended";
	destination = new Node("out");
	nodes: Node[] = [];
	constructor() { Context.made.push(this); }
	private keep<T extends Node>(node: T): T { this.nodes.push(node); return node; }
	createGain() { return this.keep(new Gain()); }
	createOscillator() { return this.keep(new Source("osc")); }
	createBufferSource() { return this.keep(new Source("noise")); }
	createBiquadFilter() { return this.keep(Object.assign(new Node("filter"), { type: "", frequency: new Param(350), Q: new Param(1) })); }
	createStereoPanner() { return this.keep(Object.assign(new Node("pan"), { pan: new Param() })); }
	createDelay() { return this.keep(Object.assign(new Node("delay"), { delayTime: new Param() })); }
	createDynamicsCompressor() { return this.keep(Object.assign(new Node("press"), { threshold: new Param(), ratio: new Param(), attack: new Param(), release: new Param() })); }
	createBuffer(_: number, length: number) {
		const data = new Float32Array(length);
		return { duration: length / this.sampleRate, getChannelData: () => data };
	}
	/** a tape of so many bytes runs a second for each */
	decodeAudioData(data: ArrayBuffer) { return Promise.resolve({ duration: data.byteLength }); }
	resume() { this.state = "running"; return Promise.resolve(); }
	suspend() { this.state = "suspended"; return Promise.resolve(); }
}
