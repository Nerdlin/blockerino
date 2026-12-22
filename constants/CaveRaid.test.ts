import {enterTunnel,raidStep,raidValid,type Raid} from "./CaveRaid";
const move=(r:Raid,hold=false,left=false,mount="chestnut")=>raidStep(r,.05,{hold,left},mount,4,1);
function atHeart(){
 let r=enterTunnel();
 const brood=new Set<string>();
 for(let i=0;i<2400&&r.phase!=="fuse";i++){
  r=move(r);
  r.enemies.forEach(e=>brood.add(e.kind));
 }
 expect(brood.size).toBe(3);
 expect(r.phase).toBe("fuse");
 expect(r.nest).toBe(3);
 return r;
}
test("release cancels ignition, standing still loses the crown",()=>{
 let r=atHeart();
 for(let i=0;i<15;i++)r=move(r,true);
 r=move(r);
 expect(r.time).toBe(0);
 for(let i=0;i<100;i++)r=move(r,true);
 expect(r.phase).toBe("caught");
});
test.each(["chestnut","bone","unicorn","wolf","fire","crocodile"])("escape after a short delay on %s",mount=>{
 let r=atHeart();
 for(let i=0;i<40;i++)r=move(r,true);
 expect(raidValid(JSON.parse(JSON.stringify(r)))).toBeTruthy();
 for(let i=0;i<500;i++)r=move(r,false,true,mount);
 expect(r.phase).toBe("escaped");
});
