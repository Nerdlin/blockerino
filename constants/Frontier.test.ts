import { handsOff, handsOn, nextTask, tasksOf } from "./Builder";
import { WORLD_PROPS } from "./CampWorld";
import { freshFront, orderAssault, advanceExpedition, type Front } from "./CampFront";
import { fallWall, houseStands, sheltered, BUILD_MS, CUT_MS, overlapsPlot, orderPlot, settlePlot, plotAt, frontier, clash, takeBlow, squadPosition, plots } from "./Frontier";
import { GUARDS } from "./Edge";
import { encodeFront, restoreFront } from "./FrontStorage";

it("clears and builds each parcel once, persisting work and extending both flanks",()=>{
	let front:Front=freshFront;
	for(const [i,plot] of plots.entries()){
		expect(plotAt(plot.x)).toBe(i);
		const paid=orderPlot(front,i);
		expect(orderPlot(paid,i)).toBe(paid);
		// nobody has come yet: it waits for ever
		expect(settlePlot(paid,1e12)).toBe(paid);
		const cutting=handsOn(paid,100);
		expect(cutting.land!.job!.due).toBe(100+CUT_MS);
		expect(settlePlot(cutting,99+CUT_MS)).toBe(cutting);
		const cleared=restoreFront(encodeFront(cutting),100+CUT_MS);
		expect(cleared.land?.built).toBe(front.land?.built??0);
		const build=handsOn(orderPlot(cleared,i),200);
		front=restoreFront(encodeFront(build),200+BUILD_MS);
		// only a farm can be built upon once more
		if(plot.type!=="farm")expect(orderPlot(front,i)).toBe(front);
		else {
			front=restoreFront(encodeFront(handsOn(orderPlot(front,i),300)),300+BUILD_MS);
			expect(front.land?.manor!&(1<<i)).toBeTruthy();
			expect(orderPlot(front,i)).toBe(front);
		}
	}
	expect(front.land?.built).toBe(16383);
	expect(plots.slice(0,6).map(p=>p.x)).toEqual([175,148,119,432,452,476]);
	expect(frontier(6,front.land?.built)).toEqual({west:98,east:592});
	const second=fallWall(fallWall(front,"west"),"east");
	expect(frontier(6,second.land?.built)).toEqual({west:115,east:480});
	expect(frontier(6,fallWall(fallWall(second,"west"),"east").land?.built)).toEqual(frontier(6));
	expect(advanceExpedition({...front,boat:true},"sail").land).toBeUndefined();
});

it("falls back to the inner wall when an outer one is lost, and lets it be built again",()=>{
	const whole:Front={...freshFront,land:{cleared:63,built:63}};
	const lost=fallWall(whole,"west");
	expect(lost.land).toEqual({cleared:63,built:59,fallen:4});
	expect(frontier(4,lost.land!.built).west).toBe(frontier(4).west);
	expect(frontier(4,lost.land!.built).east).toBe(480);
	expect(fallWall(lost,"west")).toBe(lost);
	expect(fallWall(freshFront,"west")).toBe(freshFront);
	// the tower on its boulder and the farm behind it stay, the one without a wall in front of it
	expect(lost.land!.built&3).toBe(3);
	expect(settlePlot(handsOn(orderPlot(lost,2),1000),1000+BUILD_MS).land).toEqual({cleared:63,built:63});
	// the house for hire outlives the wall before it
	expect(houseStands(whole.land)).toBe(false);
	const settled:Front={...whole,land:{...whole.land!,felled:[...GUARDS]}}, east=fallWall(settled,"east");
	expect(houseStands(settled.land)&&houseStands(east.land)).toBe(true);
	// a wall lost on one island is not carried to the next
	expect(advanceExpedition({...lost,boat:true},"sail").land).toBeUndefined();
});
it("leaves work beyond the walls for the morning, unless it has begun",()=>{
	const line=frontier(3),order=orderPlot(freshFront,1),inside=(x:number)=>sheltered(x,line);
	expect(sheltered(plots[1].x,line)).toBe(false);
	expect(nextTask(order,inside)).toBeUndefined();
	expect(nextTask(handsOn(order,1000),inside)?.key).toBe("plot1t");
	// behind a whole wall the work goes on
	expect(nextTask(order,x=>sheltered(x,frontier(3,4)))?.key).toBe("plot1t");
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

it("keeps what is done of a job when the builder is called away",()=>{
	const at=handsOn(orderPlot(freshFront,3),1000), left=handsOff(at,2000);
	expect(tasksOf(left)[0].due).toBeUndefined();
	expect(left.land!.job!.left).toBe(CUT_MS-1000);
	expect(settlePlot(left,1e12)).toBe(left);
	expect(handsOn(left,5000).land!.job!.due).toBe(5000+CUT_MS-1000);
});
