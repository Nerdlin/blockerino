import {advanceExpedition as act, gateDestination, freshFront, gems, type Front, orderAssault} from "./CampFront";
import {encodeFront,restoreFront} from "./FrontStorage";
import {squadPosition} from "./Frontier";

const cleared = (front:Front):Front => ({...front,hp:{east:0,west:0},boat:true});
function loop(f:Front){
 for(let i=0;i<5;i++) f=restoreFront(encodeFront(act(cleared(f),"sail")),1000);
 return f;
}
test.each([0,1,2,3])("beacon %i protects the ship and slows decay",beacon=>{
 const f=loop({...freshFront,land:{built:63,cleared:63},beacon,gates:3,dog:true});
 expect(f).toMatchObject({island:1,boat:!!beacon,wreck:!beacon,gates:3,dog:true,decay:3-beacon});
 expect(f.land?.built).toBe(64-2**(3-beacon));
 expect(gems(f)).toBe(10);
 const reopened=act(f,"crystal");
 // the chests of the first island hold coins
 expect(gems(reopened)).toBe(10);
 expect(gems(loop(reopened))).toBe(10);
 const second=act(cleared(reopened),"sail");
 expect(gems(act(second,"crystal"))).toBe(11);
 expect(gems(loop(act(second,"crystal")))).toBe(11);
});
test("each teacher and shrine unlocks only once",()=>{
 let f=cleared(freshFront);
 for(let i=0;i<5;i++){
  f=act(act(act(f,"sage"),"tower"),"shrine");
  f=cleared(act(f,"sail"));
 }
 expect(f.guides).toEqual(["watch","guard","baker","groom"]);
 expect(f.blessings).toEqual(["harvest","speed","shield","charge"]);
 expect(gems(f)).toBe(2);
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
 expect(gateDestination(inset,500,1000)).toBe(320);
 expect(gateDestination(inset,-1,1000)).toBe(inset+12);
 expect(gateDestination(inset,1010,1000)).toBe(628-inset);
 expect(gateDestination(inset,NaN,1000)).toBeNull();
 expect(gateDestination(inset,10,0)).toBeNull();
});
