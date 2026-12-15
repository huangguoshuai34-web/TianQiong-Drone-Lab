import * as T from 'three';

const $=id=>document.getElementById(id);
const clamp=T.MathUtils.clamp;
export function createGuides(studio){
    const {parts,camera}=studio,host=$('canvasHost'),label=$('selectionLabel'),dot=$('selectionPoint');
    const svg=$('guides'),ns='http://www.w3.org/2000/svg';
    function path(width,color,pattern){
        const p=document.createElementNS(ns,'path');p.setAttribute('stroke',color);p.setAttribute('fill','none');p.setAttribute('stroke-width',width);
        if(pattern)p.setAttribute('stroke-dasharray',pattern);svg.append(p);return p;
    }
    const trail=path(1.25,'#518582a8','5 5'),leader=path(1.4,'#006f64');
    function screenPoint(world){const v=world.clone().project(camera);return {x:.5+v.x*.5,y:.5-v.y*.5,z:v.z};}
    function axis(){
        const ctx=$('axis').getContext('2d');ctx.clearRect(0,0,156,156);
        const axes=[['X','#c6534e',1,0,0],['Y','#078e71',0,1,0],['Z','#387abd',0,0,1]].map(([n,c,x,y,z])=>{
            const dir=new T.Vector3(x,y,z).transformDirection(camera.matrixWorldInverse);
            return {n,c,x:dir.x*55,y:-dir.y*55,z:dir.z};
        }).sort((a,b)=>a.z-b.z);
        for(const {n,c,x,y,z} of axes){
            if(z<-.97)continue;
            ctx.strokeStyle=c;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(78-x*.44,78-y*.44);ctx.lineTo(78+x,78+y);ctx.stroke();
            ctx.fillStyle=c;ctx.beginPath();ctx.arc(78+x,78+y,15,0,Math.PI*2);ctx.fill();
            ctx.font='bold 18px Arial';ctx.textAlign='center';ctx.fillStyle='white';ctx.fillText(n,78+x,84+y);
        }
    }
    function draw(selected,explode,drag,active){
        const w=host.clientWidth,h=host.clientHeight;
        if(!w||!h)return;
        axis();
        let lines='';
        for(const p of parts){
            if(drag?p!==drag.p:!explode&&!p.detached)continue;
            const a=screenPoint(p.group.position.clone().add(p.grip)),b=screenPoint(p.home.clone().add(p.grip));
            if(Math.hypot(w*(a.x-b.x),h*(a.y-b.y))>26)lines+=`M${w*a.x} ${h*a.y}L${w*b.x} ${h*b.y}`;
        }
        trail.setAttribute('d',lines);
        const v=screenPoint(selected.group.position.clone().add(selected.grip)),x=v.x*w,y=v.y*h;
        dot.hidden=label.hidden=!!drag||active||x<0||x>w||y<0||y>h||v.z>1;
        if(label.hidden){leader.setAttribute('d','');return;}
        label.textContent=selected.name;
        dot.style.cssText=`left:${x}px;top:${y}px`;
        const width=label.offsetWidth,height=label.offsetHeight;
        const narrow=innerWidth<=790;
        const rise=clamp(h*.14,49,108),high=y>rise+(narrow?64:75);
        const py=clamp(y+(high?-rise:rise),narrow?74:86,h-87);
        const avoid=narrow&&py<120;
        const side=(avoid&&x<w*.81)||(x<w*.68&&x+width+70<w)?1:-1;
        const jump=side*clamp(w*.071,38,106);
        const px=clamp(x+jump+side*23-(side<0?width:0),avoid?158:narrow?12:79,w-width-10);
        label.style.cssText=`left:${px}px;top:${py-height/2}px`;
        const end=px+(side<0?width:0);
        leader.setAttribute('d',`M${x} ${y}L${end-side*19} ${py}H${end}`);
    }
    return {screenPoint,draw};
}

export function tooltips(){
    const tip=$('tooltip');
    function open(e){
        const button=e.target.closest?.('[data-tip]');if(!button)return;
        tip.textContent=button.dataset.tip;tip.hidden=false;
        const rect=button.getBoundingClientRect(),side=button.closest('.tools');
        const top=side?rect.top+rect.height/2-tip.offsetHeight/2:rect.bottom+tip.offsetHeight+10>innerHeight?rect.top-tip.offsetHeight-8:rect.bottom+8;
        const left=side?rect.right+12:rect.left+(rect.width-tip.offsetWidth)/2;
        tip.style.cssText=`left:${clamp(left,6,innerWidth-tip.offsetWidth-6)}px;top:${top}px`;
    }
    for(const type of ['pointerover','focusin'])document.addEventListener(type,open);
    for(const type of ['pointerout','focusout','pointerdown','scroll','keydown','click'])document.addEventListener(type,()=>tip.hidden=true,true);
}
