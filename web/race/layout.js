import {icon} from '../vendor/lucide.js';

const pilot=(key,cmd,label,caption)=>`<button data-pilot="${key}" aria-label="${label}" title="${label}">${icon(cmd)}${caption||''}</button>`;
export const layout=`
    <div class="rc-world"></div>
    <div class="rc-tools">
        <button data-exit title="返回" aria-label="返回">${icon('chevron-right')}</button>
        <button data-view title="赛道鸟瞰" aria-label="赛道鸟瞰">${icon('scan')}</button>
    </div>
    <div class="rc-load" role="status" hidden>正在加载云岭竞速场…</div>
    <aside class="rc-panel" hidden>
        <section data-menu>
            <h2>云岭竞速场</h2>
            <div class="rc-info">2 圈 <i></i> 20 道门 <i></i> 25 m/s</div>
            <div class="rc-time"><small>本机最佳</small><b data-best>--:--.--</b></div>
            <button class="rc-main" data-solo>${icon('timer')} 开始计时</button>
        </section>
        <section data-result hidden>
            <h2 data-heading>挑战完成</h2>
            <div class="rc-time"><small>本轮用时</small><b data-final></b></div>
            <p data-detail></p>
            <button data-again class="rc-main">${icon('rotate-ccw')} 再来一次</button>
            <button data-return>返回选图</button>
        </section>
    </aside>
    <section class="rc-hud" hidden>
        <div class="rc-stats">
            <div>竞速赛 <b>个人计时</b></div>
            <div>圈数 <b data-lap></b></div>
            <div>过门 <b data-passed></b></div>
            <div>用时 <b data-clock></b></div>
            <div class="rc-track"><i data-progress></i></div>
        </div>
        <canvas data-mini width="360" height="290" aria-label="实时赛道地图"></canvas>
        <div data-next></div>
        <div class="rc-meters">
            <div data-gauge><b data-speed>0</b><small>m/s</small></div>
            <div class="rc-alt">高度 <b><span data-height></span> m</b><br>电量 <b data-battery></b></div>
        </div>
        <div class="rc-pads">
            <div>${pilot('left','chevron-right','向左')}${pilot('right','chevron-right','向右')}</div>
            <div>${pilot('up','chevron-right','上升')}${pilot('down','chevron-right','下降')}</div>
            <div>${pilot('brake','minus','制动','制动')}${pilot('boost','navigation','加速','加速')}</div>
        </div>
        <strong data-count hidden></strong>
    </section>`;
