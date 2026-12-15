export function bindReport({snapshot,showModal}){
const $=id=>document.getElementById(id);
const reportData=snapshot;
function showReport(){
    const {mode,orderErrors:mistakes,operations:history,legacyAssessment}=snapshot();
    const d=reportData(),a=d.assessment,b=a.breakdown;
    const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const status=a.complete?'完整拆装已完成':a.uniqueOperations?'本轮练习尚未完成':'完成第一次拆卸，开启本轮挑战';
    const badges=a.badges.length?a.badges.map(badge=>'<span class="achievement">'+badge.title+'</span>').join(''):'<p>成就待解锁：首拆启程 → 拆解达人 → 回装完成 → 规范工匠。</p>';
    showModal('<div class="eyebrow">实训记录</div><h2>本轮拆装挑战</h2><div class="report-stats"><div><strong>'+a.uniqueOperations+' / '+a.targetOperations+'</strong><span>唯一有效操作</span></div><div><strong>'+mistakes+'</strong><span>顺序错误</span></div><div><strong>'+d.score+'</strong><span>拆装综合分 / 100</span></div></div><p><strong>'+status+'</strong> · 拆卸 '+a.removedCount+' / '+a.partCount+' · 回装 '+a.returnedCount+' / '+a.partCount+'。每件组件首次拆下与首次回装各计一次，重复拆装不重复加分。</p><div class="record">完成度 '+b.completionPoints+' / 70　＋　顺序准确度 '+b.accuracyPoints+' / 30</div><p>按完成比例释放分数；顺序准确度系数为 max(0, 1 − 错误次数 ÷ 10)。未操作为 0 分，全部完成且零错误为 100 分。本轮用时 '+$('timer').textContent+'，用时不扣分。</p>'+(!a.complete?'<p>还需完成 '+(a.targetOperations-a.uniqueOperations)+' 次唯一操作。完成全部组件的拆卸与回装，解锁完整实训报告。</p>':'')+(mode==='free'||!a.orderVerified?'<p>本轮包含自由探索操作，未全部经过顺序校验；分数作为进度参考，不授予规范操作成就。切换模式不会抹去此标记，重新开始可进行规范考核。</p>':'')+(legacyAssessment?'<p>检测到旧版记录：保留原有位置与日志；旧操作未提供可验证的唯一进度，不补计分。可重新开始，完成新一轮挑战。</p>':'')+'<div style="margin:16px 0">'+badges+'</div><button class="primary-button" id="exportReport"><i data-icon="download"></i>导出 JSON 记录</button><div style="margin-top:20px"><p>最近操作记录（重复练习仍会保留在记录中）</p>'+(history.length?history.slice(0,20).map(h=>'<div class="record">'+escape(h.time)+'　'+escape(h.action)+'　'+escape(h.name)+'</div>').join(''):'<p>尚无拆装记录。</p>')+'</div>');
    $('exportReport').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(reportData(),null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='无人机-实训记录.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
}$('reportNav').onclick=showReport;
return showReport;
}
