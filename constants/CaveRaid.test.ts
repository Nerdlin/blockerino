import {enterTunnel,settleRaid,raidStep,raidValid,incubators,incubatorOpen,caveLayout,lineOf,heartOf,HEART,NESTS,FUSE_SPOT,OPEN_S,type Raid} from "./CaveRaid";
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

test.each(["chestnut","bone","unicorn","wolf","fire","crocodile"])("escape after a short delay on %s",mount=>{
	let r=atHeart();
	for(let i=0;i<40;i++)r=move(r,true);
	expect(r.phase).toBe("escape");
	expect(raidValid(JSON.parse(JSON.stringify(r)))).toBeTruthy();
	for(let i=0;i<600;i++)r=move(r,false,true,mount);
	expect(r.phase).toBe("escaped");
});

// The chase from the heart to the mouth, with the rein let go for `rest` seconds after `from` seconds of it.
function chase(mount:string,island:number,rest=0,from=0){
	const base=enterTunnel(island);
	let r:Raid={...base,phase:"escape",x:base.heart!-FUSE_SPOT};
	let min=Infinity,t=0;
	while(r.phase==="escape"&&t<60){
		r=raidStep(r,.04,{hold:false,left:!(t>=from&&t<from+rest)},mount,4,1);
		t+=.04;
		min=Math.min(min,r.blast-r.x);
	}
	return {phase:r.phase,min};
}
describe.each(["chestnut","bone","unicorn","wolf","fire","crocodile"])("the fire behind %s",mount=>{
	test.each([1,3,5])("a held rein gets out of island %i with the fire close behind",island=>{
		const run=chase(mount,island);
		expect(run.phase).toBe("escaped");
		expect(run.min).toBeGreaterThanOrEqual(6);
		expect(run.min).toBeLessThanOrEqual(24);
	});
	test.each([1,3,5,7])("a short rest %i s in is survived",from=>{
		expect(chase(mount,5,1.5,from).phase).toBe("escaped");
	});
	test.each([1,3,5,7])("a long rest %i s in loses the crown",from=>{
		expect(chase(mount,5,4,from).phase).toBe("caught");
	});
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
