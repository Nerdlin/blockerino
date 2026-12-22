// Original, tileable landscapes. Same logical resolution as a 66px mounted rider.
const fs=require("fs"),{PNG}=require("pngjs");
let seed=21;
const rand=()=> (seed=seed*16807%2147483647)/2147483647;
const pick=a=>a[Math.floor(rand()*a.length)];
function tile(name,w,h,draw){
 const im=new PNG({width:w,height:h});
 function dot(x,y,c,a=255){
  if(y<0||y>=h)return;
  let p=(Math.floor(y)*w+(Math.floor(x)+w)%w)*4;
  im.data[p]=c>>16;im.data[p+1]=c>>8;im.data[p+2]=c;im.data[p+3]=a;
 }
 draw(dot);
 fs.writeFileSync('assets/camp/'+name+'.png',PNG.sync.write(im));
}
tile('loam',512,44,d=>{
 for(let x=0;x<512;x++){
  let lip=10+Math.floor(1.4*Math.sin(x*.19)+rand()*3);
  for(let y=0;y<44;y++){
   const k=y+rand()*4+Math.sin(x*.11+y*.16);
   d(x,y,y<lip-5?0x415a37:y<lip?0x343628:k<20?0x594133:k<29?0x483131:k<37?0x392932:0x271f29);
  }
 }
 for(let j=0;j<320;j++){
  const x=rand()*512,y=rand()*23+9,r=rand()*5+1;
  for(let i=-r;i<r;i++)for(let b=0;b<Math.sqrt(r*r-i*i)*.65;b++)
   d(x+i,y+b,b===0?0x79543d:b>r*.35?0x34242a:0x5d4134);
 }
 for(let j=0;j<34;j++){
  let x=rand()*512;
  for(let y=6;y<10+rand()*24;y++){x+=pick([-1,0,1]);d(x,y,0x332626);d(x+1,y,0x876044)}
 }
 for(let x=0;x<512;x++){
  const top=Math.floor(Math.sin(x*.32)+rand()*4);
  for(let j=top;j<8;j++)d(x,j,j===top?0x9ea858:j<5?pick([0x6a853f,0x59743b]):0x445b30);
 }
});
tile('jetty',192,40,d=>{
 for(let x=0;x<192;x++)for(let y=0;y<40;y++){
  const b=x%48;
  if(y<12)d(x,y,x%24===0||y===11?0x2e2026:y===0?0xc08a59:y<6?pick([0x936140,0x895b3b,0x88573a]):0x513131);
  else if(b<10)d(x,y,b===0||b>7?0x291e26:y<17||y>35?0x443139:b<4?0x86553e:0x644335);
  else if(Math.abs(b-y+3)<3)d(x,y,0x593b32);
  if(b===4&&(y===4||y===14))d(x,y,0xe2bb79);
 }
});
for(const mode of ['day','night']){
 const day=mode==='day';
 tile('haze-'+mode,1024,288,d=>{
  const blend=(a,b,t)=>[16,8,0].reduce((v,s)=>v+(Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t)<<s),0);
  for(let x=0;x<1024;x++){
   const t=x*Math.PI/512;
   const ridge=154+23*Math.sin(3*t)+14*Math.cos(7*t)+6*Math.sin(13*t)+2*Math.cos(41*t)+rand()*2;
   for(let y=0;y<288;y++)d(x,y,y<ridge?blend(day?0x7598bd:0x14162f,day?0xfce5c3:0x706081,Math.min(1,y/216)):blend(day?0x96a6b4:0x343456,day?0xd5d4c8:0x625773,y/288));
  }
  for(let j=0;j<145;j++){
   let x=rand()*1024,y=175+Math.sin(x*Math.PI/128)*9+rand()*48;
   for(let k=0;k<110;k++){
    const r=k<63?Math.max(0,k*.27-k%10*.46+rand()*2):18;
    for(let i=-r;i<=r;i++)d(x+i,y+k,day?0x899ea1:0x303349);
   }
  }
  for(let j=0;j<18;j++){
   const x=rand()*1024,y=16+rand()*120,w=20+rand()*95;
   for(let i=-w;i<w;i++){
    const a=(1-(i/w)**2),b=a*(5+2*Math.cos(i*.27)+Math.sin(i*.67)+rand()*2);
    for(let k=-b;k<3*a+Math.sin(i*.1);k++)
     d(x+i,y+k+Math.sin(i*.045)*3,blend(day?0x819fbe:0x272641,day?0xfff4e5:0x55506e,.15+.48*a-.02*k));
   }
  }
  if(!day)for(let j=0;j<180;j++)d(rand()*1024,rand()*132,0xa69bb9);
 });
}
for(const [name,c,r] of [['sun',0xffedba,0xffca72],['moon',0xe2edf5,0x99b6eb],['eclipse',0xff846e,0xff414f]])
 tile('disc-'+name,96,96,d=>{
  for(let x=0;x<96;x++)for(let y=0;y<96;y++){
   let v=Math.hypot(x-47.5,y-47.5);
   d(x,y,v<16?c:r,v<17?255:Math.floor(87*Math.max(0,1-(v-17)/31)**2));
  }
 });
