import {gearOrder,gearView} from './gear.mjs';
import {serviceIntent,serviceView} from './services.mjs';
// 日常应用只消费已过滤的视图。沿用战术的预览、失效检查和手动发送。
export function economyView(v,id,epoch,esc){
  if(['shop','hx','summon'].includes(id))return serviceView(v,id,epoch,esc);
  const {钱包=[],业务={}}=v.战术.经济??{};
  if(id==='wardrobe')return gearView(v,id,epoch,esc);
  if(id==='zc')return gearView(v,id,epoch,esc)+'<section><strong>我的账户</strong>'+钱包.map(a=>'<article>'+esc(a.账户)+' · '+esc(a.名称)+'　<b>'+esc(a.数值??'待核实')+'</b> </article>').join('')+(钱包.length?'':'还没有已知账户')+'</section>';
  const type={dz:'生产',mk:'交易',quests:'任务'}[id];
  if(!type)return '';
  const rows=Object.values(业务).filter(t=>t.类型===type);
  if(!rows.length)return id==='quests'?'':'<section>'+(id==='mk'?'暂无已知报价或订单。可以在剧情中向卖方询价。':'暂无个人工单。可以直接尝试制作或委托工坊。')+'</section>';
  return '<div class="chaos-orders">'+rows.map(t=>{
    const button=(op,label)=>'<button type="button" data-ph-act="tw:chaos_tactics:order:'+epoch+':业务-'+op+'-'+esc(t.编号)+'">'+label+'</button>';
    const num=max=>'<label>本次数量<input type="number" min="1" max="'+max+'" step="1" data-field="'+esc(t.编号)+'" value="1"></label>';
    let text='<section><strong>'+esc(t.名称)+'</strong>';
    if(id==='dz'){
      text+='<p>'+esc(t.配方)+' · 已完成 '+esc(t.完成量)+' / '+esc(t.目标量)+'</p>每次消耗 '+esc(t.用料)+'<br>产出 '+esc(t.产出)+(t.副产物?'<br>副产物 '+esc(t.副产物):'')+'<p>按材料与工时最多 '+esc(t.上限??'待核实')+' 次</p>';
      if(t.上限>0)text+=num(t.上限)+button('加工','预览加工');
    }else if(id==='quests')text+='<p>'+esc(t.奖品)+'</p>'+button('领奖','预览领奖');
    else{
      const left=t.订购-t.已交-t.已撤,due=t.已撤*t.单价-t.已退;
      text+='<p>'+esc(t.商品)+' × '+t.订购+' · '+esc(t.商家)+' → '+esc(t.收货地)+'</p>合计 '+t.单价*t.订购+' '+esc(t.货币+'（'+t.币种+'）')+' · '+esc(t.付款账户)+'<p>已付 '+t.已付+' · 已收 '+t.已交+' · 已撤 '+t.已撤+'<br>待退 '+due+' · 已退 '+t.已退+'</p>';
      if(!t.已付)text+=t.已过期?'报价时间待核实':button('预付','预览付款');
      else if(left>0)text+=num(left)+button('交货','申请签收')+button('撤回','取消未交部分');
      if(due>0)text+=button('退款','申请退款');
    }
    return text+'</section>';
  }).join('')+'<small>先预览，再追加到输入栏。实际结果以剧情为准。</small></div>';
}
export function economyIntent(v,p){
  if(p.op?.startsWith('行装-'))return gearOrder(v,p);
  if(p.op?.startsWith('手机-')){
    const [,act,key,n]=p.op.split('-');
    const picks=Object.keys(p).filter(k=>/^pick\d+$/.test(k)&&p[k]).map(k=>Number(k.slice(4)));
    return serviceIntent(v,act,key,Number(n)||Number(p['n'+key]),picks);
  }
  if(!p.op?.startsWith('业务-'))return;
  const [,动作,事项]=p.op.split('-'),{钱包,业务}=v.战术.经济,t=业务[事项];
  const fail=reason=>({reason});
  if(!t||!({生产:['加工'],交易:['预付','交货','撤回','退款'],任务:['领奖']}[t.类型]?.includes(动作)))return fail('当前操作已失效。');
  let 数量=Number(p[事项]);
  if(动作==='预付'){
    数量=t.订购*t.单价;
    const a=钱包.find(a=>a.账户===t.付款账户&&a.图鉴===t.币种);
    if(t.已过期||t.已付||!Number.isFinite(a?.数值)||a.数值<数量)return fail('请核对报价有效期、支付状态和对应账户余额。');
  }else if(动作==='退款')数量=t.已撤*t.单价-t.已退;
  else if(动作==='领奖')数量=1;
  else if(动作==='加工'?!(数量<=t.上限):!t.已付||数量>t.订购-t.已交-t.已撤)return fail('数量超过本次可处理范围。');
  if(!Number.isSafeInteger(数量)||数量<=0)return fail('请填写正整数。');
  const x={事项,动作,数量,序号:t.序号,条款:t.条款,操作者:v.UP.user.编号};
  const desc=t.类型==='交易'?t.商品+' × '+t.订购+'，总价 '+t.订购*t.单价+' '+t.货币+'（'+t.币种+'），交至 '+t.收货地:t.配方??t.奖品;
  return {line:('我申请'+动作+' '+数量+(t.类型==='交易'&&['预付','退款'].includes(动作)?' '+t.货币:'')+'，'+t.名称+'（'+desc+'）。请核实原条款和实际履行情况，成功后只结算一次。').replace(/[\r\n]+/g,' ')+'\n【业务确认】'+JSON.stringify(x)};
}
