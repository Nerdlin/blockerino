import {enterTunnel,firePace,settleRaid,raidStep,raidValid,incubators,incubatorOpen,caveLayout,lineOf,heartOf,HEART,NESTS,FUSE_SPOT,OPEN_S,type Raid} from "./CaveRaid";
const move=(r:Raid,hold=false,left=false,mount="chestnut",archers=4,knights=1)=>raidStep(r,.05,{hold,left},mount,archers,knights);
/** he leads on and calls a volley whenever the core is bare */
const lead=(r:Raid,archers=4,knights=1)=>raidStep(r,.05,{hold:false,left:false,right:true,strike:incubatorOpen(r)>.3},"chestnut",archers,knights);
/** walks in until the fuse is at hand; says what came out and how long it took */
function walkIn(island:number,archers=4,knights=1){
	let r=enterTunnel(island);
	const brood=new Set<string>();
	let steps=0;
	while(r.phase!=="fuse"&&steps<4000){
		r=lead(r,archers,knights);
		r.enemies.forEach(e=>brood.add(e.kind));
		expect(raidValid(r)).toBeTruthy();
		steps++;
	}
	return {r,brood,seconds:steps*.05};
}
const atHeart=(island=5)=>walkIn(island).r;

test("the islands have one, two and three incubators",()=>{
	expect([1,2,3,4,5,6].map(i=>incubators(i).length)).toEqual([1,1,2,2,3,1]);
	for(const i of [1,3,5]){
		const {nests,heart}=caveLayout(i);
		expect(enterTunnel(i).nests).toEqual(nests);
		expect(heart).toBeGreaterThan(nests[nests.length-1]+40);
	}
});

test.each([[1,24,45],[3,45,68],[5,60,90]])("the way in on island %i takes %i to %i seconds",(island,least,most)=>{
	const run=walkIn(island);
	expect(run.r.phase).toBe("fuse");
	expect(run.r.nest).toBe(incubators(island).length);
	expect(run.r.x).toBe(run.r.heart!-FUSE_SPOT);
	expect(run.seconds).toBeGreaterThanOrEqual(least);
	expect(run.seconds).toBeLessThanOrEqual(most);
	expect(run.brood.size).toBe(3);
});

test.each([[0,0],[4,0],[0,1]])("with %i archers and %i knights he still reaches the fuse and lights it",(archers,knights)=>{
	let {r}=walkIn(5,archers,knights);
	expect(r.phase).toBe("fuse");
	for(let i=0;i<30;i++)r=move(r,true,false,"chestnut",archers,knights);
	expect(r.phase).toBe("escape");
});

test("the sea never stops and nobody gets past the line",()=>{
	let r=atHeart();
	let born=r.spawned;
	for(let i=0;i<1200;i++){
		r=move(r);
		expect(r.phase).toBe("fuse");
		expect(raidValid(r)).toBeTruthy();
		for(const e of r.enemies)expect(e.x).toBeGreaterThanOrEqual(lineOf(r));
	}
	expect(r.spawned).toBeGreaterThan(born+10);
});

test("release cancels ignition, standing still loses the crown",()=>{
	let r=atHeart();
	for(let i=0;i<15;i++)r=move(r,true);
	r=move(r);
	expect(r.lit).toBe(0);
	for(let i=0;i<25;i++)r=move(r,true);
	expect(r.phase).toBe("escape");
	expect(r.enemies).toEqual([]);
	for(let i=0;i<100;i++)r=move(r,true);
	expect(r.phase).toBe("caught");
});

test("nothing goes forward by itself: the rider leads the column and calls the volleys",()=>{
	let r=enterTunnel(1);
	for(let i=0;i<200;i++)r=move(r);
	expect(r).toMatchObject({phase:"advance",x:8,going:false});
	r=raidStep(r,.05,{hold:false,left:false,right:true},"chestnut",4,1);
	expect(r.x).toBeGreaterThan(8);
	expect(r.going).toBe(true);
	r={...enterTunnel(1),phase:"fight",x:caveLayout(1).nests[0]-14};
	const whole=r.hp;
	for(let i=0;i<400;i++)r=move(r);
	expect(r).toMatchObject({phase:"fight",hp:whole});
	r={...enterTunnel(1),phase:"hold",nest:1,x:caveLayout(1).heart-20};
	for(let i=0;i<100;i++)r=move(r);
	expect(r).toMatchObject({phase:"hold",x:caveLayout(1).heart-20});
});

test("a volley bites deepest while the core is bare, and the bows need a moment to be drawn again",()=>{
	const volley=(time:number)=>{
		let r:Raid={...enterTunnel(1),phase:"fight",x:caveLayout(1).nests[0]-14,time,spawned:3};
		const whole=r.hp;
		for(let i=0;i<9;i++)r=raidStep(r,.05,{hold:false,left:false,strike:true},"chestnut",4,0);
		return whole-r.hp;
	};
	expect(incubatorOpen({...enterTunnel(1),phase:"fight",time:.8})).toBeGreaterThan(.8);
	expect(volley(.8)).toBe(3);
	expect(volley(2)).toBe(1);
});

test("an incubator opens before each birth and slumps before the column goes on",()=>{
	let r:Raid={...enterTunnel(1),phase:"fight",x:caveLayout(1).nests[0]-14};
	expect(incubatorOpen(r)).toBe(0);
	for(let i=0;i<17;i++)r=move(r,false,false,"chestnut",0,0);
	expect(r.enemies).toHaveLength(0);
	expect(incubatorOpen(r)).toBeGreaterThan(.8);
	for(let i=0;i<3;i++)r=move(r,false,false,"chestnut",0,0);
	expect(r.enemies).toHaveLength(1);
	expect(r.time).toBeGreaterThan(OPEN_S);
	r={...r,hp:0,enemies:[]};
	r=move(r);
	expect(r.broke).toBe(r.time);
	expect(r.phase).toBe("fight");
	expect(incubatorOpen(r)).toBe(0);
	for(let i=0;i<22;i++)r=move(r);
	expect(r.phase).toBe("advance");
	expect(r.nest).toBe(1);
});

test("a fresh raid takes its island's hall, a saved one keeps its own",()=>{
	expect(settleRaid(enterTunnel(),5).nests).toHaveLength(3);
	const old:Raid={...enterTunnel(),phase:"fight",x:NESTS[1]-14,nest:1,hp:6};
	expect(settleRaid(old,5)).toBe(old);
	expect(heartOf(old)).toBe(HEART);
	expect(raidValid(JSON.parse(JSON.stringify(old)))).toBeTruthy();
	// the fuse of an old save is at hand, its sea starts at once
	let r:Raid={...enterTunnel(),phase:"fuse",nest:3,x:HEART-4,time:.4};
	expect(raidValid(r)).toBeTruthy();
	r=move(r,true);
	expect(r.enemies).toHaveLength(1);
	expect(r.lit).toBeCloseTo(.05);
});

const MOUNTS=["chestnut","bone","unicorn","wolf","fire","crocodile","stag","griffin"];
type Rider=(r:Raid,t:number)=>boolean;
/** lets go before he is winded, and gallops on once he has his breath */
const sparing=():Rider=>{ let eased=false; return r=>!(eased=eased?r.ride.stamina<.5:r.ride.stamina<.15); };
function chase(mount:string,island:number,hold:Rider){
	const base=enterTunnel(island), x=base.heart!-FUSE_SPOT;
	let r:Raid={...base,phase:"escape",x,pace:firePace(island,mount,x)}, min=Infinity;
	for(let t=0;r.phase==="escape"&&t<60;t+=.04){
		r=raidStep(r,.04,{hold:false,left:hold(r,t)},mount,4,1,island);
		min=Math.min(min,r.blast-r.x);
	}
	return {phase:r.phase,min};
}
describe.each(MOUNTS)("the fire behind %s",mount=>{
	test.each([1,2,3,4,5])("lets a rider who spares his horse out of island %i, with little to spare",island=>{
		const run=chase(mount,island,sparing());
		expect(run.phase).toBe("escaped");
		expect(run.min).toBeLessThan(26);
	});
	test.each([1,3,5])("catches whoever dawdles on island %i",island=>{
		expect(chase(mount,island,()=>false).phase).toBe("caught");
		expect(chase(mount,island,(_,t)=>t>4.5).phase).toBe("caught");
	});
});
test("the last caves do not forgive a second look, the first one does",()=>{
	const late=(wait:number):Rider=>{ const go=sparing(); return (r,t)=>t>wait&&go(r,t); };
	expect(chase("chestnut",1,late(1.5)).phase).toBe("escaped");
	expect(chase("chestnut",5,late(.6)).phase).toBe("escaped");
	expect(chase("chestnut",5,late(2)).phase).toBe("caught");
});
test("a horse driven until he drops is caught in the long caves",()=>{
	for(const island of [3,4,5])expect(chase("chestnut",island,()=>true).phase).toBe("caught");
	// the first cave is short enough for one breath
	expect(chase("chestnut",1,()=>true).phase).toBe("escaped");
});
test("the fire goes at a pace of its own, whatever the rider does",()=>{
	const at=(left:boolean)=>{
		const base=enterTunnel(5), x=base.heart!-FUSE_SPOT;
		let r:Raid={...base,phase:"escape",x,pace:firePace(5,"chestnut",x)};
		for(let t=0;t<1.6;t+=.04)r=raidStep(r,.04,{hold:false,left},"chestnut",4,1);
		return r.blast;
	};
	expect(at(true)).toBeCloseTo(at(false),5);
	// it gathers first
	let r:Raid={...enterTunnel(5),phase:"escape",x:156,pace:10};
	const from=r.blast;
	r=raidStep(r,.1,{hold:false,left:true},"chestnut",4,1);
	expect(from-r.blast).toBeLessThan(.3);
	// a flight saved before the fire had a pace goes on
	expect(raidValid({...r,pace:undefined})).toBeTruthy();
	expect(raidStep({...r,pace:undefined},.1,{hold:false,left:true},"chestnut",4,1).blast).toBeLessThan(r.blast);
});

test("an archer's harm arrives with the arrow, a knight's at once",()=>{
	let r:Raid={...enterTunnel(),phase:"fight",x:NESTS[0]-14,enemies:[{kind:"brute",x:NESTS[0]-14+6,hp:6}],spawned:3};
	r=raidStep(r,.01,{hold:false,left:false},"chestnut",4,1);
	expect(r.shot).toEqual({at:r.time});
	expect(r.enemies[0].hp).toBe(5);
	expect(r.enemies[0].hitAt).toBe(r.time);
	for(let i=0;i<5;i++)r=raidStep(r,.05,{hold:false,left:false},"chestnut",4,1);
	expect(r.enemies[0].hp).toBe(5);
	r=raidStep(r,.06,{hold:false,left:false},"chestnut",4,1);
	expect(r.enemies[0].hp).toBe(4);
	expect(r.shot?.landed).toBe(true);
});

test("the incubator is hurt when the volley arrives, and a save from before shots still loads",()=>{
	let r:Raid={...enterTunnel(),phase:"fight",x:NESTS[0]-14,spawned:3};
	expect(raidValid(r)).toBeTruthy();
	r=raidStep(r,.01,{hold:false,left:false,strike:true},"chestnut",4,0);
	expect(r.hp).toBe(5);
	for(let i=0;i<7;i++)r=raidStep(r,.05,{hold:false,left:false},"chestnut",4,0);
	expect(r.hp).toBe(4);
	expect(raidValid(JSON.parse(JSON.stringify(r)))).toBeTruthy();
});
