import {total,supplyInfo,stock} from './actions.mjs';
export const escapeText=v=>String(v??'').replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';');
const esc=escapeText;
export function dispatchBoard(v,epoch,form={}){
 const {任务,单位,车辆,势力,本地时间,仓库={},物料={}}=v.战术.调度??{};
 if(!任务)return '';
 const pick=(name,title,items,filter=()=>true)=>{
   const list=Object.entries(items).filter(([,r])=>filter(r));
   const options=list.map(([k,r])=>'<option value="'+esc(k)+'"'+(form[name]===k?' selected':'')+'>'+esc([r.姓名??r.名称,r.身份,k].filter(Boolean).join(' · '))+'</option>').join('');
   return '<label>'+title+'<select data-field="'+name+'"><option value="">'+(list.length?'请选择':'暂无已知记录')+'</option>'+options+'</select></label>';
 };
 const btn=op=>'<button type="button" data-ph-act="tw:chaos_tactics:order:'+epoch+':'+op+'">'+op+'</button>';
 const input=(key,title)=>'<label>'+title+'<textarea data-field="'+key+'">'+esc(form[key])+'</textarea></label>';
 const fold=(title,body,ops)=>'<section><details'+(ops.includes(form.op)?' open':'')+'><summary>'+title+'</summary>'+body+'<div class="chaos-options">'+ops.map(btn).join('')+'</div></details></section>';
 const c=v.战术.造物,q=c?.报价;
 const create=c?fold('混沌造物 · 情绪 '+esc(c.余额??'待核实'),
    (q?'<small>待确认'+'</small><strong>'+esc(q.愿望)+'</strong>投入 '+esc(q.投入??'无')+
    q.明细.map(x=>'<div>'+esc(x.变化)+(x.扭曲?' · 规则扭曲':'')+'　'+esc(x.消耗)+'</div>').join('')+
    '<p>合计 <b>'+esc(total(q)??'待核实')+'</b> 情绪</p>':'')+
    input('wish','新的愿望')+input('input','已有投入（可留空）'),q?['询价','确认造物','取消报价']:['询价']):'';
 const cars=Object.fromEntries(Object.entries(v.战术.载具??{}).filter(([,r])=>r.可改装));
 const modify=Object.keys(cars).length?fold('载具改装',pick('car','载具',cars)+
   '<label>拆卸部件<select data-field="part"><option value="">请选择车辆对应部件</option>'+Object.entries(cars).map(([k,r])=>r.改装.map((x,i)=>'<option value="'+esc(k+'|'+x.编号)+'">'+esc([r.名称,x.位置,x.实物??x.图鉴,'第 '+(i+1)+' 件'].join(' · '))+'</option>').join('')).join('')+'</select></label>'+input('install','加装位置与部件'),['拆卸','加装']):'';
 const tasks=Object.entries(任务).map(([id,t])=>{
   let capacity=t.目标量-t.完成量;
   for(const r of t.需求??[]){
     const q=stock(t.库存,r.图鉴);
     capacity=q===null?NaN:Math.min(capacity,q/r.每单位);
   }
   const ready=t.需求?.length&&Number.isFinite(capacity)?'<div>现场材料最多支持 '+esc(t.可分割?capacity:Math.floor(capacity))+' '+esc(t.单位)+'</div>':'';
   const materials=(t.需求??[]).map(r=>{
      const n=supplyInfo(t,r.图鉴);
      return '<div>'+esc(物料[r.图鉴]??r.图鉴)+' · '+(n?'现场 '+n.have+' / 在途 '+n.travel+' / 尚需安排 '+n.need:'待核实')+'</div>';
   }).join('');
   const progress=t.目标量!=null?'<b>'+esc(t.完成量??'？')+' / '+esc(t.目标量)+' '+esc(t.单位)+'</b>'+ready+materials+
      (t.在途??[]).map(b=>'<small>'+esc([b.来源,b.运输队,b.用车,b.数量].filter(Boolean).join(' · '))+'</small><br>').join(''):Number.isFinite(t.计划米)?'<b>'+esc(t.已建米??'？')+' / '+esc(t.计划米)+' 米</b><br>现场余料 '+esc(t.余料可建米??'？')+' 米 · 在途 '+esc(t.在途可建米??'？')+' 米':'';
   return '<article><small>核对至 '+esc(t.已结算至??'未知')+'</small><strong>'+esc(t.名称??'未命名')+'</strong>'+progress+'<div>'+esc([t.状态,t.执行方,t.运输队,t.用车].filter(Boolean).join(' · '))+'</div></article>';
 }).join('');
 return '<div class="chaos-orders">'+create+modify+'<section><strong>本地调度</strong><small>当地时间 '+esc(本地时间??'未知')+' · 仅列已知明细</small>'+(tasks||'<p>尚无进度，先询问。</p>')+'</section>'+
 '<section><strong>拟定指令</strong>'+pick('mail','报告依据（可选）',v.战术.报告)+
 '<details'+(form.op==='转述'?' open':'')+'><summary>部分转述</summary>'+pick('person','告诉谁',v.UP.角色档案)+'<textarea data-field="words" aria-label="转述内容" placeholder="只写要传达的部分">'+esc(form.words)+'</textarea>'+btn('转述')+'</details>'+
 (Object.keys(v.战术.通道??{}).length?fold('跨界传令',pick('route','已知通道',v.战术.通道)+pick('receiver','收信人',v.UP.角色档案)+input('message','传达内容'),['跨界传令']):'')+
 pick('task','事项',任务)+btn('询问')+pick('source','来源势力与仓库',势力)+pick('army','军团',单位,r=>r.类型==='军团')+pick('team','小队（直属势力可不选军团）',单位,r=>r.类型==='小队')+pick('individual','个人（单人布防、待命或撤回）',{...v.UP.角色档案,[v.UP.user.编号]:v.UP.user})+pick('vehicle','车辆（发运时选择）',车辆)+
 (Object.keys(仓库).length?pick('depot','调出仓库',仓库)+pick('material','物料',Object.fromEntries(Object.entries(物料).map(([k,名称])=>[k,{名称}])))+input('quantity','数量（留空取可发上限）'):'')+
 '<p>先预览，追加后由你发送。</p><div class="chaos-options">'+['授予','撤销','发运','推进','施工','布防','等待','撤回'].map(btn).join('')+'</div></section></div>';
}
export const orderStyle='.chaos-orders label,.chaos-orders summary{display:block;margin:10px 0;font-size:13px}.chaos-orders summary{cursor:pointer;text-decoration:underline}.chaos-orders input[type=checkbox]{width:18px;height:18px;vertical-align:middle;accent-color:#176652}.chaos-orders select,.chaos-orders input[type=number],.chaos-orders input[type=text],.chaos-orders textarea{display:block;width:100%;min-width:0;box-sizing:border-box;padding:8px;margin:4px 0;border:1px solid #829b995c;background:#fafdfc;color:#162e29;border-radius:9px;font:inherit}.chaos-orders article{border-top:1px solid #829b9944;padding-top:10px;margin-top:10px}.chaos-options{display:grid;grid-template-columns:1fr 1fr;gap:6px}.chaos-options button{width:100%;margin:0}.chaos-orders b{font-size:18px;font-variant-numeric:tabular-nums}';
