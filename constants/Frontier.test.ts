import { WORLD_PROPS } from "./CampWorld";
import { freshFront, orderAssault, advanceExpedition, type Front } from "./CampFront";
import { overlapsPlot, orderPlot, settlePlot, plotAt, frontier, clash, takeBlow, squadPosition, plots, travelMs, BUILDER_POST } from "./Frontier";
import { encodeFront, restoreFront } from "./FrontStorage";

it("clears and builds each parcel once, persisting work and extending both flanks",()=>{
	let front:Front=freshFront;
	for(const [i,plot] of plots.entries()){
		expect(plotAt(plot.x)).toBe(i);
		const cutting=orderPlot(front,i,100);
		expect(orderPlot(cutting,i,200)).toBe(cutting);
		expect(settlePlot(cutting,230)).toBe(cutting);
		// the builder walks to the plot first, so the work ends later than it did when a second man appeared on the spot
		expect(cutting.land!.job!.due).toBe(100+travelMs(i)+((front.land?.cleared??0)&(1<<i)?5200:3500));
		expect(settlePlot(cutting,cutting.land!.job!.due-1)).toBe(cutting);
		const cleared=restoreFront(encodeFront(cutting),40000);
		expect(cleared.land?.built).toBe(front.land?.built??0);
		const build=orderPlot(cleared,i,40100);
		front=restoreFront(encodeFront(build),90000);
		expect(orderPlot(front,i,12345)).toBe(front);
	}
	expect(front.land?.built).toBe(63);
	expect(frontier(6,true,front.land?.built)).toEqual({west:115,east:466});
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
 for(const prop of WORLD_PROPS.filter(p=>p.motion!=="wind")){
  expect(overlapsPlot(prop,63)).toBe(false);
 }
});

it("counts the builder's walk into the time of a job",()=>{
	expect(travelMs(0,plots[0].x-2)).toBe(0);
	expect(travelMs(0)).toBe(Math.round((BUILDER_POST-plots[0].x+2)*77));
	expect(orderPlot(freshFront,3,1000,plots[3].x+8).land!.job!.due).toBe(1000+770+3500);
});
