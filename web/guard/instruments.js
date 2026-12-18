const tau=Math.PI*2;

export function instruments(map,heading){
    const ctx=map.getContext('2d'), compass=heading.getContext('2d');
    const dir=['北','东北','东','东南','南','西南','西','西北'];
    let last=-1;
    return (pose,show)=>{
        const {x,z,yaw,point}=pose,deg=yaw*180/Math.PI;
        const c=ctx;
        c.clearRect(0,0,300,300);c.save();c.translate(150,150);c.scale(3.72,3.72);
        c.fillStyle='#163445df';c.fillRect(-46,-46,92,92);
        c.strokeStyle='#c1ebff33';c.lineWidth=.28;
        for(let i=-40;i<=40;i+=10){
            c.beginPath();c.moveTo(i,-40);c.lineTo(i,40);c.moveTo(-40,i);c.lineTo(40,i);c.stroke();
        }
        c.strokeStyle='#a3c4cb';c.lineWidth=.45;c.strokeRect(-14,-6,28,23);
        c.fillStyle='#abcfda66';
        for(const rect of [[-34,-29,14,24],[19,-31,7,7],[21,4,11,14],[-30,14,9,14]])c.fillRect(...rect);
        c.fillStyle='#fff';c.textAlign='center';c.font='600 4.1px sans-serif';c.fillText('N',0,-33);
        c.save();c.translate(x,z);c.rotate(yaw);
        c.fillStyle='#7cfff133';c.beginPath();c.moveTo(0,0);c.arc(0,0,30,-2.25,-.89);c.closePath();c.fill();
        c.fillStyle='#60ffec';c.beginPath();c.moveTo(0,-3.7);c.lineTo(-2.6,2.4);c.lineTo(0,1.4);c.lineTo(2.6,2.4);c.fill();c.restore();
        if(show){
            c.translate(point[0],point[2]);c.fillStyle='#ffd078';c.beginPath();c.arc(0,0,1.6,0,tau);c.fill();
            c.strokeStyle='#ffd078';c.beginPath();c.arc(0,0,3,0,tau);c.stroke();
        }
        c.restore();
        if(Math.abs(deg-last)<.1)return;
        last=deg;
        const g=compass;
        g.clearRect(0,0,900,90);g.font='bold 26px Arial,"Microsoft YaHei"';g.textAlign='center';g.fillStyle='#fff';
        g.shadowColor='#002a40';g.shadowBlur=5;
        for(let i=Math.round(deg/5)-12;i<=Math.round(deg/5)+12;i++){
            const x=450+(5*i-deg)*7.4;
            g.fillRect(x,10,2,i%3===0?19:10);
            if(i%3===0){const v=(i*5+360)%360;g.fillText(v%45===0?dir[v/45]:String(v).padStart(3,'0'),x,60);}
        }
        g.fillStyle='#6bf9ef';g.beginPath();g.moveTo(440,0);g.lineTo(460,0);g.lineTo(450,17);g.fill();
    };
}

// Locally synthesized feedback and distant rotor ambience. No external audio requests.
export function audioKit(){
    let ac,hum,gain,enabled=false;
    function toggle(){
        if(!window.AudioContext)return false;
        if(!ac){
            ac=new AudioContext();hum=ac.createOscillator();hum.type='triangle';
            gain=ac.createGain();gain.gain.value=0;hum.connect(gain).connect(ac.destination);hum.start();
        }
        enabled=!enabled;
        if(enabled)ac.resume().catch(()=>{});
        else gain.gain.setTargetAtTime(0,ac.currentTime,.04);
        return enabled;
    }
    function ping(ok=true){
        if(!enabled)return;
        const node=ac.createOscillator(),amp=ac.createGain(),now=ac.currentTime;
        node.connect(amp).connect(ac.destination);
        node.frequency.value=ok?550:275;
        node.frequency.setValueAtTime(ok?825:185,now+.078);
        amp.gain.setValueAtTime(.058,now);amp.gain.exponentialRampToValueAtTime(.0001,now+.32);
        node.start(now);node.stop(now+.34);
    }
    function update(range=0){
        if(!enabled)return;
        hum.frequency.value=128+Math.sin(ac.currentTime*6)*3;
        gain.gain.setTargetAtTime(range?Math.min(.031,.36/range):0,ac.currentTime,.1);
    }
    return {toggle,ping,update,dispose:()=>ac?.close().catch(()=>{})};
}
