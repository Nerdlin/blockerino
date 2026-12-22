import { WORLD_PROPS } from "./CampWorld";
import { freshFront, orderAssault, advanceExpedition, type Front } from "./CampFront";
import { overlapsPlot, orderPlot, settlePlot, plotAt, frontier, clash, takeBlow, squadPosition, plots } from "./Frontier";
import { encodeFront, restoreFront } from "./FrontStorage";

it("clears and builds each parcel once, persisting work and extending both flanks",()=>{
	let front:Front=freshFront;
	for(const [i,plot] of plots.entries()){
		expect(plotAt(plot.x)).toBe(i);
		const cutting=orderPlot(front,i,100);
		expect(orderPlot(cutting,i,200)).toBe(cutting);
		expect(settlePlot(cutting,230)).toBe(cutting);
		const cleared=restoreFront(encodeFront(cutting),4000);
		expect(cleared.land?.built).toBe(front.land?.built??0);
		const build=orderPlot(cleared,i,4100);
		front=restoreFront(encodeFront(build),10000);
		expect(orderPlot(front,i,12345)).toBe(front);
	}
	expect(front.land?.built).toBe(63);
	expect(frontier(6,true,front.land?.built)).toEqual({west:115,east:459});
	expect(advanceExpedition({...front,boat:true},"sail").land).toBeUndefined();
});

it("distinguishes arrow and sword range, spends armour at contact and keeps one squad",()=>{
	const squad={side:"east" as const,knight:true,archers:3,armour:1};
	const f=orderAssault({...freshFront,squads:[squad]},100,"east",370,squad);
	const x=squadPosition(f.assault!,12100);
	expect(clash(f,"east",x+22,"raider",12100)).toBeUndefined();
	expect(clash(f,"west",x,"raider",12100)).toBeUndefined();
	expect(clash(f,"east",x+14,"mask",12100)?.weapon).toBe("arrow");
	expect(clash(f,"east",x+2,"brute",12100)?.damage).toBe(3);
	const hit=takeBlow(f,"east",12100);
	expect(hit.squads?.[0].armour).toBe(0);
	expect(takeBlow(hit,"east",12500)).toBe(hit);
	const next=restoreFront(encodeFront(takeBlow(hit,"east",13100)),13200);
	expect(next.squads?.[0].archers).toBe(2);
	expect(next.assault?.squad).toBe(next.squads?.[0]);
});
it("clears the full canopy from the eastern building sites without hiding equipment",()=>{
 const fixed=WORLD_PROPS.filter(p=>p.motion==="wind" && p.h>9 && p.x>=418 && p.x<=422);
 expect(fixed.length).toBeGreaterThanOrEqual(2);
 for(const tree of fixed)expect(overlapsPlot(tree,63)).toBe(true);
 for(const prop of WORLD_PROPS.filter(p=>p.motion!=="wind" && p.woodlandIndex===undefined)){
  expect(overlapsPlot(prop,63)).toBe(false);
 }
});
