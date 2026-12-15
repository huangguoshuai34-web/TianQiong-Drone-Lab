// The camera and replay tests use the same timestamp-based gesture recognizer.
import {rotateHand} from './mobile-landscape.js';

export class HandInput {
    constructor(){this.reset();}
    reset(){
        this.x=.5;this.y=.5;this.visible=false;this.pinched=false;
        this.lastSeen=null;this.lastTime=null;this.closeSince=null;this.openSince=null;
        this.needsOpen=true;this.ratio=null;this.lost=false;this.progress=0;this.phase='search';
    }
    update(landmarks,now,aspect=4/3){
        const valid=landmarks?.length===21&&landmarks.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y));
        const distance=(a,b)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
        const palm=valid?Math.max(distance(landmarks[0],landmarks[9]),distance(landmarks[5],landmarks[17])*.85):0;
        this.progress=0;
        if(!valid||!Number.isFinite(palm)||palm<.035){
            this.closeSince=null;this.openSince=null;
            this.lost=true;this.phase='lost';
            if(this.lastSeen!==null&&now-this.lastSeen<900){return this.result(null,'跟踪暂时中断');}
            const event=this.pinched?'cancel':null;
            this.pinched=false;this.visible=false;this.needsOpen=true;this.phase='search';this.ratio=null;
            return this.result(event,'请将手放回镜头，再张开拇指与食指');
        }
        if(this.lastSeen!==null&&now-this.lastSeen>=900){
            const cancel=this.pinched;this.reset();if(cancel)return this.result('cancel','跟踪中断');
        }
        this.lost=false;
        this.ratio=distance(landmarks[4],landmarks[8])/palm;
        // 竖屏视觉横屏时，手在镜头里的方向要和屏幕上看到的方向对齐，否则差 90°
        const [rawX,rawY]=rotateHand(
            Math.max(0,Math.min(1,(1-(landmarks[4].x+landmarks[8].x)/2-.1)/.8)),
            Math.max(0,Math.min(1,((landmarks[4].y+landmarks[8].y)/2-.1)/.8))
        );
        const dt=this.lastTime===null?1000:Math.max(0,now-this.lastTime);
        // Slow down near a target without adding perceptible lag to a long reach.
        const delta=Math.hypot(rawX-this.x,rawY-this.y);
        const tau=23+68*Math.exp(-delta*37);
        const alpha=!this.visible?1:delta<.0018?0:1-Math.exp(-dt/tau);
        this.x+=(rawX-this.x)*alpha;this.y+=(rawY-this.y)*alpha;
        this.lastTime=now;this.lastSeen=now;this.visible=true;
        let event=null;
        if(this.needsOpen){
            this.phase='arming';
            if(this.ratio>.72){
                this.openSince??=now;
                this.progress=Math.min(1,(now-this.openSince)/140);
                if(this.progress>=1){this.needsOpen=false;this.openSince=null;this.phase='aim';}
            }else this.openSince=null;
            return this.result(null,this.needsOpen?'先张开拇指与食指，准备抓取':'移动光标到抓取点，再捏合');
        }
        this.phase=this.pinched?'hold':'aim';
        if(!this.pinched){
            if(this.ratio<.38){
                this.closeSince??=now;
                this.phase='pinching';this.progress=Math.min(1,(now-this.closeSince)/110);
                if(this.progress>=1){this.pinched=true;this.closeSince=null;event='grab';this.phase='hold';}
            }else this.closeSince=null;
        }else{
            if(this.ratio>.72){
                this.openSince??=now;
                this.phase='releasing';this.progress=Math.min(1,(now-this.openSince)/170);
                if(this.progress>=1){this.pinched=false;this.openSince=null;event='release';this.phase='aim';}
            }else this.openSince=null;
        }
        return this.result(event,this.pinched?'保持捏合并移动；张开手指放置':'移动到抓取点，捏合约 0.12 秒');
    }
    result(event,hint){return {event,hint,x:this.x,y:this.y,visible:this.visible,pinched:this.pinched,ratio:this.ratio,needsOpen:this.needsOpen,lost:this.lost,phase:this.phase,progress:this.progress};}
}
