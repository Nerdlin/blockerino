export type Portrait = "echo" | "pip" | "dot" | "nibble" | "tilt" | "roxy" | "glitch" | "bob" | "quill" | "knox" | "vex" | "sage" | "nova" | "titan" | "raven" | "zero" | "omega";
export interface BotLook {
	portrait: Portrait;
	skin: string;
	hair: "bald" | "short" | "long" | "bob" | "spiky" | "curly" | "ponytail";
	hairColor: string;
	shirt: string;
	accessory: "none" | "cap" | "headband" | "glasses" | "horns" | "antenna" | "crown" | "mustache" | "helm" | "scarf" | "freckles";
	accent: string;
	mouth: "smile" | "flat" | "open";
}

export const SPRITE_SIZE = 24;
export type Sprite = (string | null)[][];
const ink = "#141329", light = "#fff9ea", gold = "#ffce54";

function tint(hex: string, delta: number) {
	return "#" + [1,3,5].map(i => Math.min(255, Math.max(0, parseInt(hex.slice(i,i+2),16)+delta)).toString(16).padStart(2,"0")).join("");
}

// Draw back to front. Only the head lifts, leaving the shoulder line anchored.
export function botSprite(look: BotLook, lift = false, blink = false): Sprite {
	const { portrait: id, hairColor: hair, accent, shirt, skin } = look;
	const grid: Sprite = Array.from({length: SPRITE_SIZE}, () => Array(SPRITE_SIZE).fill(null));
	let dy = 0;
	function box(c: string, x: number, y: number, w = 1, h = 1) {
		for (let j = y+dy; j < y+dy+h; j++) grid[j]?.fill(c, x, x+w);
	}
	function oval(c: string, x: number, y: number, rx: number, ry: number) {
		for (let j = -ry; j <= ry; j++) {
			const r = Math.round(rx * Math.sqrt(1 - (j/(ry+0.4))**2));
			box(c,x-r,y+j,2*r+1);
		}
	}
	function shape(c: string, ...points: number[]) {
		for (let y = 0; y < 24; y++) {
			const cuts: number[] = [];
			for (let i=0, j=points.length-2; i<points.length; j=i,i+=2) {
				const a = points[i+1], b = points[j+1];
				if ((a > y) !== (b > y)) cuts.push(Math.round(points[i]+(points[j]-points[i])*(y-a)/(b-a)));
			}
			cuts.sort((a,b) => a-b);
			for (let k=0; k<cuts.length; k+=2) box(c,cuts[k],y,cuts[k+1]-cuts[k]+1);
		}
	}
	const shade = tint(shirt,-58), shine = tint(shirt,52), lock = tint(hair,49);
	const glow = lift ? light : "#67fff0";
	oval(ink,11,25,11,6);
	oval(shade,11,25,10,5);
	oval(shirt,10,25,8,5);
	box(shine,5,21,4); box(shine,4,22,2);
	shape(ink,7,19,16,19,12,24);
	dy = lift ? -1 : 0;
	const mask = ["echo","zero","glitch","titan","omega","raven"].includes(id);
	if (mask) {
		const metal = id === "echo" ? "#d8fbff" : id === "glitch" ? "#7040cf" : id === "raven" ? "#494ba6" : id === "omega" ? "#a32a53" : accent;
		const rim = tint(metal,-65);
		if (id === "echo") {
			box(ink,11,2,2,5); oval(ink,12,3,2,2); oval(glow,12,3,1,1);
			box(ink,1,10,22,7); box(shirt,2,11,20,5);
		}
		oval(ink,11,13,9,8);
		oval(rim,11,13,8,7);
		oval(metal,11,11,8,5);
		box(tint(metal,65),7,7,7); box(light,6,8,3);
		if (id === "glitch") {
			shape(ink,1,20,4,7,12,2,19,6,22,21,12,18);
			shape(metal,2,19,5,7,12,3,18,6,21,19,13,13);
			shape("#ac81ff",4,13,6,7,12,4,10,7);
			box("#ec50ed",18,8,5); box(glow,1,16,4);
		}
		oval(ink,11,14,7,4);
		box(ink,4,12,15,4);
		if (id === "omega") {
			shape(gold,3,3,8,7,11,1,15,7,20,3,18,10,5,10);
			box("#ff7040",5,9,13); oval("#f82251",11,7,1,2); box(light,11,6);
		}
		if (id === "zero" || id === "titan" || id === "raven") {
			for (const left of [true,false]) {
				const x = (n: number) => left ? n : 22-n;
				shape(rim,x(0),3,x(9),10,x(7),13,x(3),10);
				shape(metal,x(0),2,x(8),9,x(5),10);
				shape(metal,x(2),14,x(9),17,x(7),21);
			}
			if (id === "raven") shape(gold,8,15,12,13,14,15,10,21);
			if (id === "titan") { box(gold,10,3,3,15); box(light,10,5,1,8); box(rim,9,18,5,2); }
			if (id === "zero") { oval(ink,11,8,3,3); oval(glow,11,8,2,2); box(ink,10,7,3,3); }
		}
		const eye = id === "omega" ? "#ff375d" : id === "titan" ? "#ff9024" : id === "raven" ? "#d68aff" : "#22eada";
		for (const x of [6,13]) {
			box(eye,x,14,4);
			if (!blink) {
				if (id === "echo") oval(eye,x+2,13,1,2);
				else box(eye,x+(x===6 ? 0 : 2),13,2);
				box(lift ? light : tint(eye,45),x+1,14,2);
			}
		}
		if (id === "echo") box(glow,10,16,3);
		if (id === "glitch") { box(glow,7,12,1,3); box(glow,15,12,1,3); box("#ff61d7",16,17,6); }
		return grid;
	}

	const shadow = tint(skin,-44);
	if (look.hair === "ponytail") {
		oval(ink,18,7,5,6); oval(hair,18,7,4,5); oval(lock,19,5,2,2);
		box(gold,16,4,2,6);
	}
	if (look.hair === "long" || id === "dot") {
		box(ink,2,10,19,id==="dot" ? 8 : 12);
		box(hair,3,10,17,id==="dot" ? 7 : 11);
	}
	oval(ink,11,12,9,9);
	oval(hair,11,12,8,8);
	oval(shadow,11,14,7,6);
	oval(skin,10,14,6,5);
	box(skin,6,10,10,5);
	box("#fff2ce",8,11,2);
	box(shadow,11,15,2);
	for (const x of [7,14]) {
		box(ink,x,14,2);
		if (!blink) {
			box(ink,x,12,2,3); box(light,x,12);
			if (id==="sage" || id==="nova") box(glow,x,14,2);
		}
		box(hair,x-1,11,3);
	}
	box("#8c3941",10,17,3);
	if (look.mouth==="smile") box("#8c3941",13,16);
	if (look.mouth==="open") { box(ink,9,16,5,2); box(light,10,16,3); box("#fe6568",11,17,2); }
	if (id === "bob") {
		oval(shadow,11,7,7,4); oval(skin,10,7,6,4); box(light,7,5,3);
		for (const x of [8,14]) oval(hair,x,17,3,1);
		box(lock,8,16,6); box(shadow,10,15,3,2);
	} else {
		shape(hair,3,8,7,5,17,6,19,14,14,9,12,11,11,8,6,11,4,15);
		shape(lock,4,9,7,5,15,5,9,7);
		box(lock,14,6,2);
	}
	switch (id) {
		case "pip":
			oval(ink,11,7,8,5); oval(shade,11,7,7,4); oval(shirt,10,7,6,4);
			box(ink,1,8,18,2); box(shirt,2,8,14); box(light,8,5,3,2);
			break;
		case "dot":
			oval(shirt,17,8,2,2); box(light,16,7,2);
			for (const x of [5,7,14,16]) box("#ba5d47",x,15);
			box(shirt,7,20,9,2);
			break;
		case "nibble":
			for (const [x,y] of [[4,9],[6,6],[10,5],[15,6],[18,9]]) {
				oval(ink,x,y,3,3); oval(hair,x,y,2,2); box("#ff9952",x-1,y-1,2);
			}
			box(shirt,5,15,2); box(shirt,15,15,2);
			break;
		case "tilt": case "vex":
			shape(hair,1,6,7,7,5,2,10,5,15,1,15,5,21,3,17,10,5,10);
			shape(lock,8,7,14,3,12,6);
			if (id==="tilt") {
				shape(shirt,2,9,19,7,22,5,20,10,3,12); box(light,5,9,6);
			} else {
				shape(shirt,2,1,7,7,4,9); shape(shirt,20,1,15,7,18,9);
				box(shirt,7,12,2); box(shirt,14,12,2); box(light,12,17);
			}
			break;
		case "roxy": case "nova":
			shape(shade,3,17,11,20,20,17,16,22,10,23);
			shape(shirt,4,17,11,19,19,17,15,21,10,22);
			if (id==="nova") {
				box(gold,4,8,15); box(glow,10,6,2,5); box(glow,8,8,6);
			} else { box(shirt,5,6,4); box(shirt,5,7,2); box(gold,18,15,2,3); }
			break;
		case "sage": case "quill":
			if (id==="sage") {
				shape(hair,4,14,8,17,14,17,18,14,16,20,11,23,6,20);
				box(ink,10,18,3); box(light,9,20,4);
				oval(shirt,11,7,2,2); box(glow,11,6,1,3);
			} else {
				shape(light,15,9,18,3,22,1,20,6); box(gold,15,8,2,2);
			}
			for (const x of [5,12]) {
				box(ink,x,11,6); box(ink,x,15,6); box(ink,x,11,1,4); box(ink,x+5,11,1,4);
				box(light,x+1,12);
			}
			box(ink,11,12);
			break;
		case "knox":
			oval(ink,11,7,9,4); oval(shade,11,7,8,4); oval(shirt,10,7,7,3);
			box(ink,2,9,19,2); box(shine,4,9,14); box(gold,10,3,2,7);
			box(shade,3,11,2,6); box(shade,17,11,2,6);
			break;
	}
	return grid;
}
