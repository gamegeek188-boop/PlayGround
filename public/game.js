const canvas=document.getElementById('canvas'),ctx=canvas.getContext('2d');
let W,H,DPR=1,keys={},started=false,clock=0,wanted=0,money=250,missionStage=0,health=100;
const world={w:2200,h:2200};
const p={x:1100,y:1100,a:0,vx:0,vy:0,inCar:false,health:100};
let cam={x:p.x,y:p.y},nearCars=[];
const mission={x:1450,y:1150};
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*DPR;canvas.height=H*DPR;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(DPR,0,0,DPR,0,0)}addEventListener('resize',resize);resize();
for(let i=0;i<35;i++)nearCars.push({x:180+(i*137)%1840,y:180+(i*283)%1840,a:(i%4)*Math.PI/2,speed:35+(i%5)*8,color:['#d64545','#45a0d4','#e7b85b','#52a66f','#c76bb0'][i%5],cop:i%13===0});
const buildings=[];for(let bx=120;bx<2100;bx+=240)for(let by=120;by<2100;by+=240){if((bx/240+by/240)%3===0)continue;buildings.push({x:bx+20,y:by+20,w:150,h:150,c:['#65717d','#7d6760','#596c78','#8a7b66'][((bx+by)/240|0)%4]})}
function roadMajor(x,y,w,h){ctx.fillStyle='#26384a';ctx.fillRect(x,y,w,h);ctx.fillStyle='#d9c56a';ctx.fillRect(x,y+ h/2-1,w,2)}
function draw(){clock+=.016;ctx.save();ctx.translate(W/2-cam.x,H/2-cam.y);
ctx.fillStyle='#3b7954';ctx.fillRect(0,0,world.w,world.h);
ctx.fillStyle='#2f4d3f';for(let i=0;i<300;i++){let x=(i*73)%world.w,y=(i*191)%world.h;ctx.fillRect(x,y,3,3)}
for(let i=0;i<world.w;i+=240){ctx.fillStyle='#303f4a';ctx.fillRect(i-55,0,110,world.h);ctx.fillRect(0,i-55,world.w,110);ctx.strokeStyle='rgba(255,230,130,.7)';ctx.setLineDash([18,18]);ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,world.h);ctx.moveTo(0,i);ctx.lineTo(world.w,i);ctx.stroke();ctx.setLineDash([])}
for(const b of buildings){ctx.fillStyle='#202a31';ctx.fillRect(b.x+8,b.y+10,b.w,b.h);ctx.fillStyle=b.c;ctx.fillRect(b.x,b.y,b.w,b.h);ctx.fillStyle='#f2cf72';for(let x=b.x+18;x<b.x+b.w-10;x+=28)for(let y=b.y+18;y<b.y+b.h-10;y+=28){if((x+y+clock*50)%7<3.5)ctx.fillRect(x,y,10,7)}}
ctx.fillStyle='rgba(255,207,64,.25)';ctx.beginPath();ctx.arc(mission.x,mission.y,55+Math.sin(clock*4)*5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffcf40';ctx.beginPath();ctx.arc(mission.x,mission.y,18,0,Math.PI*2);ctx.fill();ctx.fillRect(mission.x-3,mission.y-50,6,38);
for(const c of nearCars){ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.a);ctx.fillStyle='#111';ctx.fillRect(-19,-12,38,24);ctx.fillStyle=c.color;ctx.fillRect(-17,-10,34,20);ctx.fillStyle='#9ec5d2';ctx.fillRect(-7,-8,12,16);ctx.fillStyle='#111';ctx.fillRect(-15,-14,7,4);ctx.fillRect(8,-14,7,4);ctx.fillRect(-15,10,7,4);ctx.fillRect(8,10,7,4);if(c.cop){ctx.fillStyle='#202020';ctx.fillRect(-3,-12,6,24);ctx.fillStyle=clock%0.25<.125?'#f44':'#4af';ctx.fillRect(-8,-12,16,4)}ctx.restore()}
ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);ctx.fillStyle='#111';ctx.fillRect(-20,-13,40,26);ctx.fillStyle=p.inCar?'#e9a832':'#f2b48c';ctx.fillRect(p.inCar?-18:-7,p.inCar?-12:-16,p.inCar?36:14,p.inCar?24:32);if(!p.inCar){ctx.fillStyle='#3b4d72';ctx.fillRect(-8,-4,16,23);ctx.fillStyle='#efc29b';ctx.fillRect(-7,-20,14,10)}ctx.restore();ctx.restore();updateMinimap();}
function update(){if(!started)return;let ax=keys.ArrowLeft||keys.a?-1:keys.ArrowRight||keys.d?1:0,ay=keys.ArrowUp||keys.w?-1:keys.ArrowDown||keys.s?1:0;
if(p.inCar){let sp=keys.ArrowUp||keys.w?1:keys.ArrowDown||keys.s?-1:0;if(sp)p.vx+=(Math.sin(p.a)*-sp)*-.1; p.a+=ax*.035*(1-Math.min(Math.abs(p.vx+p.vy)*.02,.5));p.vx*=.955;p.vy*=.955;p.x+=p.vx;p.y+=p.vy}else{let len=Math.hypot(ax,ay)||1,pv=3.3;p.x+=(ax/len)*pv;p.y+=(ay/len)*pv;if(ax||ay)p.a=Math.atan2(ax,-ay)}
p.x=Math.max(30,Math.min(world.w-30,p.x));p.y=Math.max(30,Math.min(world.h-30,p.y));cam.x+=(p.x-cam.x)*.12;cam.y+=(p.y-cam.y)*.12;
let dist=Math.hypot(p.x-mission.x,p.y-mission.y);if(dist<55&&missionStage===0){missionStage=1;wanted=0;money+=500;document.getElementById('money').textContent=money;document.getElementById('missionText').textContent='Find a vehicle and leave the district';toast('MISSION PASSED  +$500')}
if(missionStage===1&&p.inCar&&Math.hypot(p.x-1100,p.y-1100)>700){missionStage=2;money+=1000;document.getElementById('money').textContent=money;document.getElementById('missionText').textContent='Free roam — explore the city';toast('DISTRICT ESCAPED  +$1000')}
for(const c of nearCars){c.x+=Math.cos(c.a)*c.speed*.016;if(c.x<-30)c.x=2030;if(c.x>2030)c.x=-30}
draw();requestAnimationFrame(update)}
function updateMinimap(){let r=document.getElementById('mapinner'),dot=document.getElementById('mapDot');let mx=p.x/world.w*150,my=p.y/world.h*150;document.getElementById('playerArrow').style.transform=`translate(${mx-75}px,${my-75}px) rotate(${p.a}rad)`;dot.style.left=(mission.x/world.w*150-6)+'px';dot.style.top=(mission.y/world.h*150-6)+'px'}
function toast(t){let el=document.getElementById('toast');el.textContent=t;el.className='toastshow';setTimeout(()=>el.className='',2600)}
function enterCar(){if(p.inCar){p.inCar=false;p.x+=30;toast('EXIT VEHICLE');return}let best=null,bd=60;for(const c of nearCars){let d=Math.hypot(p.x-c.x,p.y-c.y);if(d<bd){bd=d;best=c}}if(best){p.inCar=true;p.x=best.x;p.y=best.y;p.vx=Math.cos(best.a)*2;p.vy=Math.sin(best.a)*2;toast('VEHICLE ACQUIRED')}else toast('NO VEHICLE NEARBY')}
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key===' '||e.key.toLowerCase()==='e')enterCar()});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
document.getElementById('play').onclick=()=>{started=true;document.getElementById('start').style.display='none';toast('WELCOME TO VICE RUN')};
let stickTouch=null;const zone=document.getElementById('stickZone'),stick=document.getElementById('stick');zone.addEventListener('touchstart',e=>{stickTouch=e.changedTouches[0].identifier},{passive:true});zone.addEventListener('touchmove',e=>{for(const t of e.touches)if(t.identifier===stickTouch){let r=zone.getBoundingClientRect(),dx=t.clientX-(r.left+r.width/2),dy=t.clientY-(r.top+r.height/2),l=Math.hypot(dx,dy),m=Math.min(l,42);stick.style.transform=`translate(${dx/l*m||0}px,${dy/l*m||0}px)`;keys.d=dx>15;keys.a=dx<-15;keys.w=dy<-15;keys.s=dy>15}} ,{passive:true});zone.addEventListener('touchend',()=>{stickTouch=null;stick.style.transform='';keys.a=keys.d=keys.w=keys.s=false},{passive:true});document.getElementById('actionBtn').onclick=enterCar;document.getElementById('brakeBtn').onpointerdown=()=>keys.s=true;document.getElementById('brakeBtn').onpointerup=()=>keys.s=false;
setInterval(()=>{wanted=missionStage===0?1:0;document.getElementById('wanted').innerHTML=[1,2,3,4,5].map(i=>`<span class="star ${i<=wanted?'on':'off'}">★</span>`).join('')},500);
update();
