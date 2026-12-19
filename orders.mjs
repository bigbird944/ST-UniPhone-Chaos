import {channelOrder} from './channels.mjs';
import {socialOrder} from './social.mjs';
// 用于行动确认，绝不把未公开的授权和人员明细发到日常页面。
export function permitted(grants,actor,task,right,now){
  if(!actor||!task||!right)return false;
  return !!grants?.some(g=>{
    const time=Object.hasOwn(g,'时钟')?g.时钟:g.世界?null:now;
    return g.代表===actor&&g.事项===task&&g.权限===right&&Number.isFinite(time)&&
      g.已撤销!==true&&(g.撤销于==null||Number.isFinite(g.撤销于)&&time<g.撤销于)&&
      (g.生效于==null||Number.isFinite(g.生效于)&&time>=g.生效于)&&
      (g.有效至==null||Number.isFinite(g.有效至)&&time<=g.有效至);
  });
}
export function roster(groups,roots){
  const seen=new Set(),members=new Set(),missing=new Set();
  const remaining=[...roots];
  while(remaining.length){
    const id=remaining.pop();
    if(seen.has(id))continue;
    seen.add(id);
    const row=groups[id];
    if(!row){if(/^char[0-9]{5,}$/.test(id))members.add(id);else missing.add(id);continue}
    if(row.缺员)missing.add(id);
    for(const person of row.成员??[])members.add(person);
    for(const sub of row.下级??[])remaining.push(sub);
  }
  return {members:[...members],missing:[...missing]};
}

import {intent,supplyInfo,stock} from './actions.mjs';
import {economyIntent} from './economy.mjs';
export function plan(v,p){
  const special=channelOrder(v,p)??socialOrder(v,p)??economyIntent(v,p)??intent(v,p);
  if(special)return special;
  const {任务,单位,车辆,势力,本地时间,仓库}=v.战术.调度;
  const {op,mail,person,words,task,army,vehicle,source,individual}=p,team=individual||p.team,actor=v.UP.user.编号;
  const report=Object.hasOwn(v.战术.报告,mail)?v.战术.报告[mail]:null;
  const send=line=>({line:'我（'+actor+'）尝试'+line+'。以实际反馈为准。'});
  const fail=reason=>({reason});
  const ref=report?'参考旧报告 '+mail+'，':'';
  const t=任务[task],a=单位[army],g=单位[team],f=势力[source];
  if(op==='询问')return send(ref+'询问'+(t?task:'当前事项')+'的最新进度、用料及人员占用');
  const needsTeam=!['推进','施工'].includes(op);
  const armyOk=a?.类型==='军团'&&f?.下属?.includes(army);
  const direct=!army&&f?.下属?.includes(team);
  const personOk=individual&&['布防','等待','撤回'].includes(op)&&(individual===actor||Object.hasOwn(v.UP.角色档案,individual))&&
    (p.team?单位[p.team]?.成员?.includes(individual)&&(armyOk?a.下级?.includes(p.team):!army&&f?.下属?.includes(p.team)):direct||armyOk&&a.成员?.includes(individual));
  const authorized=individual?personOk:needsTeam?g?.类型==='小队'&&(direct||armyOk&&a.下级?.includes(team)):armyOk;
  if(!t||!f||!authorized)return fail('请核实事项、来源势力和直属编制。');
  const generic=t.目标量!=null,supply=generic?'调拨':'调拨修堤材料';
  const can=(who,right)=>permitted(f.授权,who,task,right,本地时间);
  const cmd=ref+'向'+source+'就'+task+'，'+(army?'经'+army:'')+'安排'+team;
  if(op==='授予'||op==='撤销'){
    if(!can(actor,'管理授权'))return fail('请核实管理授权的权限和当地时间。');
    if(can(team,supply)===(op==='授予'))return fail('当前没有需要变更的有效授权。');
    return send(cmd+'，'+op+'该队的「'+supply+'」权限');
  }
  if(!can(actor,'指挥'))return fail('请核实本人对该事项的指挥权和当地时间。');
  if(op==='等待')return send(cmd+'待命，待占用解除后再核实');
  const assigned=x=>x.在途可建米>0?x.运输队:x.状态==='布防中'?x.执行方:null;
  if(op==='撤回')return (assigned(t)===team||t.在途?.some(b=>b.运输队===team))?send(cmd+'，申请撤回本队，实际返回前保留占用'):fail('请先选择该队正在执行的事项。');
  if(op==='推进'){
    if(!generic||t.执行方!==army||!Array.isArray(t.需求)||!Number.isFinite(t.完成量))return fail('核实执行军团、目标及材料。');
    let amount=t.目标量-t.完成量;
    for(const req of t.需求){
      const n=stock(t.库存,req.图鉴);
      if(n===null)return fail('现场数量待核实。');
      amount=Math.min(amount,n/req.每单位);
    }
    if(!t.可分割)amount=Math.floor(amount);
    if(!(amount>0))return fail('目标已完成或现场材料不足。');
    return send(ref+'请'+army+'推进 '+task+'，现有物料最多支持 '+Number(amount.toPrecision(12))+' '+(t.单位??'单位')+'，按实际进度消耗并核对可分割性');
  }
  if(op==='施工'){
    if(generic||t.执行方!==army||!(t.计划米>t.已建米)||!Number.isFinite(t.已建米)||!(t.余料可建米>0))return fail('核实承建军团、施工进度与现场余料。');
    return send(ref+'请'+source+'协调'+army+'在'+task+'继续施工，最多推进'+Math.min(t.余料可建米,t.计划米-t.已建米)+'米，仅用现场余料');
  }
  if(!['发运','布防'].includes(op))return fail('请选择指令。');
  const people=roster(单位,[team]);
  if(people.missing.length||(!people.members.length&&!(g?.未具名人数>0)))return fail('队伍人员待核实。');
  const occupied=Object.values(任务).flatMap(x=>[x,...(x.在途??[]).map(b=>({...b,在途可建米:b.数量}))]);
  for(const x of occupied){
    const used=assigned(x);
    if(!used){
      if(x.在途可建米>0||x.状态==='布防中')return fail('存在待核实的占用，请先询问。');
      continue;
    }
    const other=roster(单位,[used]);
    if(used===team||used===army||other.members.some(m=>people.members.includes(m))||op==='发运'&&vehicle&&x.用车===vehicle)
      return fail('队伍、人员或车辆已占用。请改派、等待，或在原事项申请撤回。');
    if(other.missing.length)return fail('存在待核实的占用，请先询问。');
  }
  if(op==='布防'&&people.members.some(id=>id!==actor&&v.战术.调度.异界人员?.includes(id)))return fail('请先核实人员跨界抵达。');
  if(op==='布防')return t.类型==='布防'&&t.区域&&t.状态!=='布防中'?send(cmd+'前往'+t.区域+'布防'):fail('请选择注明区域的待布防事项。');
  if(!direct&&t.执行方!==army)return fail('请核实该军团是否承建本事项。');
  if(generic){
    if(!can(team,supply))return fail('请核实运输队的专项授权。');
    if(!Object.hasOwn(仓库,p.depot)||仓库[p.depot].所属势力!==source)return fail('请核实来源仓库及其归属。');
    const info=supplyInfo(t,p.material),available=stock(仓库[p.depot].库存,p.material);
    if(!info||available===null)return fail('需求、库存或在途数量待核实。');
    const limit=Math.min(info.need,available),count=p.quantity?Number(p.quantity):limit;
    if(!(count>0&&count<=limit))return fail('本次最多可发 '+limit+'，请核对缺口和可用库存。');
    if(vehicle&&车辆[vehicle]?.状况!=='完好')return fail('请核实运输车辆。');
    return send(cmd+(vehicle?'使用'+vehicle:'自行运输')+'从'+p.depot+'发运 '+p.material+' × '+count+'，核实运力和最新缺口，出库后逐批登记在途，到货后再入场');
  }
  if(![t.计划米,t.已建米,t.余料可建米,t.在途可建米].every(Number.isFinite))return fail('进度、现场余料或在途数量待核实。');
  const need=t.计划米-t.已建米-t.余料可建米-t.在途可建米;
  if(need<=0||t.在途可建米>0)return fail('已完工、用料已足或仍有运输在途，请先核实进度。');
  if(!can(team,supply))return fail('请核实运输队的专项授权。');
  if(!Number.isFinite(f.储料可建米)||f.储料可建米<need)return fail('可用储料尚未确认足够，请先询问。');
  if(车辆[vehicle]?.状况!=='完好')return fail('请核实运输车辆。');
  return send(cmd+'使用'+vehicle+'从该势力仓库发运可建'+need+'米的用料，核实缺口后再出库，抵达才入场');
}
