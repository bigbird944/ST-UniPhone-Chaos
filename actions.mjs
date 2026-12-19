// 所有动作只产生预览，执行与消耗由同一轮变量结果确认。
const clean=s=>String(s??'').replace(/[\r\n]+/g,' ').trim();
export function total(q){
  if(!q?.明细?.length||q.明细.some(x=>!Number.isFinite(x.消耗)||x.消耗<0))return null;
  const n=q.明细.reduce((n,x)=>n+x.消耗,0);
  return Number.isFinite(n)?Number(n.toPrecision(15)):null;
}
export function intent(v,p){
  const {op}=p,t=v.战术,actor=v.UP.user.编号;
  const send=text=>({line:'我（'+actor+'）'+clean(text)+'。'}),fail=reason=>({reason});
  if(['询价','确认造物','取消报价'].includes(op)){
    const c=t.造物;
    if(!c)return fail('当前角色未绑定。');
    if(op==='询价'){
      if(!clean(p.wish))return fail('请描述希望实现的结果。');
      return send('向混沌造物询价「'+clean(p.wish)+'」，指定投入「'+(clean(p.input)||'无')+'」。按实际变化和额外规则扭曲逐项报价，仅询价，不执行、不扣费');
    }
    const q=c.报价,cost=total(q);
    if(!q)return fail('暂无待确认报价。');
    if(op==='取消报价')return send('取消报价 '+q.编号+'，不执行、不扣费');
    if(cost===null||!Number.isFinite(c.余额))return fail('情绪余额或费用待核实。');
    if(c.余额<cost)return fail('情绪不足，还差 '+Number((cost-c.余额).toPrecision(15))+'。');
    return send('确认造物报价 '+q.编号+'「'+q.愿望+'」，投入「'+(q.投入||'无')+'」'+(q.耗材?'，耗材 '+JSON.stringify(q.耗材):'')+'，明细 '+JSON.stringify(q.明细.map(x=>[x.变化,x.消耗,!!x.扭曲]))+(q.结果?'，结果 '+JSON.stringify(q.结果):'')+'，共 '+cost+' 情绪。仅当原报价和投入仍一致时执行一次，支付与结果同时生效，变化则重新报价');
  }
  if(op==='跨界传令'){
    if(!Object.hasOwn(t.通道,p.route)||!Object.hasOwn(v.UP.角色档案,p.receiver)||!clean(p.message))return fail('请选择已知通道和收信人，填写命令。');
    return send('尝试经 '+p.route+' 向 '+p.receiver+' 传令「'+clean(p.message)+'」。分别核对通行、当地时间、送达与执行权限，未回报前不预设结果');
  }
  if(op==='拆卸'||op==='加装'){
    const car=t.载具[p.car];
    if(!Object.hasOwn(t.载具,p.car)||!car.可改装)return fail('请选择已知载具。');
    if(op==='拆卸'){
      const part=car.改装.find(x=>x.编号===clean(p.part)||p.car+'|'+x.编号===p.part);
      return part?send('尝试从 '+p.car+' 拆卸「'+part.位置+'」的改装件 '+part.编号+'，保留其他部件，成功后核对拆下物的去向'):fail('请选择该车的改装件。');
    }
    return clean(p.install)?send('尝试为 '+p.car+' 加装「'+clean(p.install)+'」，按普通行动核对材料及工艺'):fail('请写明位置和部件。');
  }
}
export function stock(rows,id){
  if(!Array.isArray(rows))return null;
  const items=rows.filter(x=>x.图鉴===id);
  if(items.some(x=>!Number.isFinite(x.数量)))return null;
  return items.reduce((n,x)=>n+x.数量,0);
}
export function supplyInfo(t,id){
  const req=t.需求?.find(x=>x.图鉴===id);
  const have=stock(t.库存,id),travel=stock(t.在途,id);
  if(!req||![have,travel,t.目标量,t.完成量].every(Number.isFinite))return null;
  return {have,travel,need:Math.max(0,Number(((t.目标量-t.完成量)*req.每单位-have-travel).toPrecision(15)))};
}
