import {advanceExpedition as act, gateDestination, freshFront, gems, type Front, orderAssault, CHEST_GEMS, RIFTS_ALL, SAGE_GEMS} from "./CampFront";
import {encodeFront,restoreFront} from "./FrontStorage";
import {squadPosition} from "./Frontier";
import {WORLD_W} from "./CampWorld";

/** two days on every shore, both sides and the pier free of portals */
const cleared = (front:Front):Front => ({...front,hp:{east:0,west:0},dock:0,boat:true,days:(front.days??0)+2});
function loop(f:Front){
 for(let i=0;i<5;i++) f=restoreFront(encodeFront(act(cleared(f),"sail")),1000);
 return f;
}
test.each([0,1,2,3])("beacon %i protects the ship and slows decay",beacon=>{
 const f=loop({...freshFront,land:{built:63,cleared:63},beacon,gates:3,dog:true});
 // eight days away
 expect(f).toMatchObject({island:1,boat:!!beacon,wreck:!beacon,gates:3,dog:true,decay:4-beacon});
 // the outer walls lie in rubble, the west one first; what was built within them stands
 expect(f.land?.built).toBe([63&~36,63&~36,63&~4,63][beacon]);
 // a gem for every portal of the campaign
 expect(gems(f)).toBe(RIFTS_ALL);
 const reopened=act(f,"crystal");
 // two more lie in the far chest of every island
 expect(gems(reopened)).toBe(RIFTS_ALL+CHEST_GEMS);
 expect(gems(loop(reopened))).toBe(RIFTS_ALL+CHEST_GEMS);
 const second=act(cleared(reopened),"sail");
 expect(gems(act(second,"crystal"))).toBe(RIFTS_ALL+2*CHEST_GEMS);
 expect(gems(loop(act(second,"crystal")))).toBe(RIFTS_ALL+2*CHEST_GEMS);
});
test("each teacher and shrine unlocks only once",()=>{
 let f=cleared(freshFront);
 for(let i=0;i<5;i++){
  f=act(act(act(f,"sage"),"tower"),"shrine");
  f=cleared(act(f,"sail"));
 }
 expect(f.guides).toEqual(["watch","guard","baker","groom"]);
 expect(f.blessings).toEqual(["harvest","speed","shield","charge"]);
 // two gems for a hermit, one for a statue
 expect(gems(f)).toBe(RIFTS_ALL-4*SAGE_GEMS-4);
});
test("charge lunges toward the portal and returns to formation",()=>{
 const order=orderAssault({...freshFront,blessings:["charge"]},0,"west",240,{armour:2,archers:2,knight:true,side:"west"}).assault!;
 expect(squadPosition(order,24250)).toBe(squadPosition(order,24500)-5);
});
test("leaves malformed world data out",()=>{
 expect(restoreFront(encodeFront({...freshFront,beacon:4}),0)).toEqual(freshFront);
 expect(restoreFront(encodeFront({...freshFront,steed:"bad"}),0)).toEqual(freshFront);
});

test.each([0,12,24,36,48])("gate maps the entire bar inside island inset %i", inset=>{
 expect(gateDestination(inset,500,1000)).toBe(WORLD_W/2);
 expect(gateDestination(inset,-1,1000)).toBe(inset+12);
 expect(gateDestination(inset,1010,1000)).toBe(WORLD_W-12-inset);
 expect(gateDestination(inset,NaN,1000)).toBeNull();
 expect(gateDestination(inset,10,0)).toBeNull();
});
