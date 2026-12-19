import {gearIntent} from './gear.mjs';
// 卡和手机使用同一份公开条款生成指令。复核时从更新前的可见信息重新生成。
export function serviceIntent(v,动作,编号,数量,选择=[]){
  if(['移物','换装','保存搭配','删除搭配','拆分单件'].includes(动作))return gearIntent(v,动作,编号,数量,选择);
  const {服务:f,钱包}=v.战术.经济,操作者=v.UP.user.编号;
  const fail=reason=>({reason});
  if(!f||!操作者||!Number.isSafeInteger(数量)||数量<1||!Number.isSafeInteger(f.流水+1))return fail('请核实数量和操作者。');
  const x={动作,操作者,流水:f.流水+1,凭据:'UP/'+操作者+'/'+(f.流水+1),编号,数量};
  let text;
  if(动作==='转账'){
    const a=f.收款[编号];
    if(!a||!Number.isSafeInteger(a.可用)||a.可用<数量)return fail('请核实账户与可用余额。');
    const {可用,...route}=a;Object.assign(x,route);
    text='从'+a.付款账户+'转给'+a.姓名+'（'+a.去向+'）的'+a.收款账户+' '+数量+' '+a.币名+'（'+a.图鉴+'）';
  }else if(动作==='兑换'||动作==='抽卡'){
    const t=(动作==='兑换'?v.UP.系统.货架:f.卡池)[编号];
    if(!t?.支付||t.失效||动作==='兑换'&&数量>t.限购-t.已购||动作==='抽卡'&&(f.待领||(t.选定?t.轮次!==0||数量!==t.选定.length:![1,5,10].includes(数量))))return fail('已过期、超过限购或还有待领批次。');
    const a=t.支付,金额=t.选定?t.单价:t.单价*数量;
    const n=a.积分?v.UP.系统.积分:钱包.find(b=>b.账户===a.账户&&b.图鉴===a.图鉴)?.数值;
    if(!Number.isSafeInteger(金额)||!Number.isSafeInteger(n)||n<金额)return fail('请核对指定账户和可用余额。');
    Object.assign(x,{版次:t.版次,来源:t.来源,世界:t.世界,支付:a,金额});
    if(动作==='兑换')Object.assign(x,{已购:t.已购,交付:t.交付});
    else x.批号=t.轮次+1;
    if(t.选定)x.选定=t.选定.map(a=>a.交付);
    text=动作+'「'+t.名称+'」× '+数量+'，支付 '+金额+' '+t.计价+(动作==='抽卡'?t.选定?'，整批固定交付 '+t.选定.map(a=>a.内容).join('、')+'，付款后待领取':'，先锁定本批，暂不发奖':'，每份 '+t.内容);
  }else{
    const d=f.待领;
    if(!d||d.池!==编号||d.数量!==数量)return fail('未找到相符的待领批次。');
    x.批号=d.批号;
    if(动作==='揭晓'&&d.阶段==='待生成')text='继续生成第 '+d.批号+' 批候选，暂不发奖';
    else if(动作==='领取'&&d.阶段==='待领取'){
      if(d.固定)选择=d.候选.map((_,i)=>i+1);
      if(!Array.isArray(选择)||选择.length!==数量||new Set(选择).size!==数量||选择.some(i=>!Number.isSafeInteger(i)||!d.候选[i-1]))return fail('请选满 '+数量+' 个不同的候选位置。');
      x.选择=选择;x.交付=选择.map(i=>d.候选[i-1].交付);
      text='领取第 '+d.批号+' 批的'+选择.map(i=>' #'+i+' '+d.候选[i-1].内容).join('、');
    }else return fail('这一步已失效。');
    text+='，本批已付款';
  }
  return {x,line:('我确认'+text+'。成功后只结算一次。').replace(/[\r\n]+/g,' ')+'\n【手机确认】'+JSON.stringify(x)};
}

export function serviceView(v,id,epoch,esc){
  const f=v.战术.经济?.服务;
  if(!f)return '';
  const button=(op,k,n,title)=>'<button type="button" data-ph-act="tw:chaos_tactics:order:'+epoch+':手机-'+op+'-'+k+'-'+n+'">'+title+'</button>';
  const num=(k,max)=>'<label>数量 <input type="number" min="1" step="1" max="'+max+'" data-field="n'+k+'" value="1"></label>';
  const block=(title,body)=>'<section><strong>'+esc(title)+'</strong>'+body+'</section>';
  const balance='积分 '+esc(v.UP.系统.积分??'未开通');
  let html='';
  if(id==='hx'){
    for(const [k,a] of Object.entries(f.收款))html+=block(a.姓名+' · '+a.去向,esc(a.付款账户+' → '+a.收款账户)+'<p>'+esc(a.币名+' · '+a.图鉴)+'　可用 '+esc(a.可用??'未知')+'</p>'+num(k,a.可用??0)+button('转账',k,0,'预览转账'));
    if(!html)html=block('幽讯转账','暂无同世界、已公开且币种匹配的收款账户。');
  }else if(id==='shop'){
    const rights=Object.values(v.UP.系统.权益).map(r=>esc(r.名称)+' × '+r.数量).join(' · ');
    html=block(balance,rights||'暂无已领权益');
    for(const group of ['精选','常驻']){
      for(const [k,a] of Object.entries(v.UP.系统.货架)){
        if(a.分区!==group)continue;
        const n=a.限购-a.已购;
        html+=block(group+' · '+a.名称,esc(a.内容)+'<p>'+esc(a.来源)+' · '+a.单价+' '+esc(a.计价)+'</p>可购 '+n+' 份'+(a.失效?' · 暂不可用':n?num(k,n)+button('兑换',k,0,'预览兑换'):' · 已售罄'));
      }
    }
    if(!Object.keys(v.UP.系统.货架).length)html+=block('暂无上架商品','可在剧情中询问货源和补货条件。');
  }else if(id==='summon'){
    const d=f.待领;
    if(d){
      const reveal=d.阶段==='待生成';
      html=block(d.名称+' · 第 '+d.批号+' 批','已付款 · '+d.阶段+'<p>'+(reveal?'继续本批无需再次付款。':d.固定?'已锁定整批，领取无需再次付款。':'从下列候选中选择 '+d.数量+' 个。')+'</p>'+
        (d.候选??[]).map((a,i)=>d.固定?'<p>'+esc(a.内容)+'</p>':'<p><label><input type="checkbox" data-field="pick'+(i+1)+'"> '+(i+1)+' · '+esc(a.内容)+'</label></p>').join('')+
        button(reveal?'揭晓':'领取',d.池,d.数量,reveal?'继续生成':'预览领取'));
    }else{
      html=block(balance,'单抽得一，五抽七选五，十抽十五选十。');
      for(const [k,a] of Object.entries(f.卡池))if(a.选定){
        if(!a.轮次)html+=block(a.名称,esc(a.选定.map(t=>t.内容).join('、'))+'<p>整批 '+a.单价+' '+esc(a.计价)+'</p>'+(a.失效?'已过期':button('抽卡',k,a.选定.length,'确认已选奖品')));
      }else html+=block(a.名称,esc(a.来源)+' · 每抽 '+a.单价+' '+esc(a.计价)+(a.失效?' · 暂不可用':[1,5,10].map(n=>button('抽卡',k,n,'预览 '+n+' 抽')).join('')));
      if(!Object.keys(f.卡池).length)html+=block('暂无卡池','需要先在剧情中确认来源和价格。');
    }
  }else return '';
  const logs=f.回执.filter(r=>r.应用===id).slice(-5);
  if(logs.length)html+=block('近期回执',logs.map(r=>'<article>'+esc(r.内容)+'</article>').join(''));
  return '<div class="chaos-orders">'+html+'<small>预览后需手动发送。以剧情结算为准。</small></div>';
}
