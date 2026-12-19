// 草稿与卡内复核共用，所有名称只从日常视图读取。
export function gearIntent(v,动作,编号,数量,选择){
  const f=v.战术.经济?.服务,g=v.战术.行装,操作者=v.UP.user.编号;
  const fail=reason=>({reason});
  if(!g||!f||!操作者||!Number.isSafeInteger(f.流水+1)||!Array.isArray(选择))return fail('当前行装不可用。');
  const x={动作,操作者,流水:f.流水+1,凭据:'UP/'+操作者+'/'+(f.流水+1),编号,数量};
  let text;
  if(动作==='保存搭配'){
    const name=选择[0],items=Object.values(g.物品).filter(a=>a.位置).map(a=>({实物:a.实物,位置:a.位置})).sort((a,b)=>a.实物.localeCompare(b.实物));
    if(编号!==g.新搭配编号||g.套装[编号]||数量!==items.length||!items.length||new Set(items.map(a=>a.位置)).size!==items.length||typeof name!=='string'||!name.trim()||name.length>40||/[\r\n]/.test(name))return fail('请先穿好衣物，填写最多 40 字的搭配名称。');
    x.选择=[name.trim()];x.套装={名称:name.trim(),搭配:items};
    text='保存目前的穿戴为「'+x.套装.名称+'」，只记录搭配';
  }else if(动作==='删除搭配'){
    const set=g.套装[编号];
    if(!Object.hasOwn(g.套装,编号)||数量!==1)return fail('没有这套搭配。');
    x.选择=[];x.套装=set;
    text='删除搭配「'+set.名称+'」，保留物品与当前穿戴';
  }else if(动作==='拆分单件'){
    const a=g.物品[编号];
    if(!a?.可装备位置?.length||a.实物||a.来源!==操作者||数量!==1||!Number.isSafeInteger(a.数量)||a.数量<1)return fail('请先确认随身衣物的数量和可穿戴位置。');
    x.选择=[];x.图鉴=a.物品;x.原数量=a.数量;
    text='从随身的'+a.名称+'（'+a.物品+'）中取一件单独编号，供衣柜穿戴';
  }else if(动作==='移物'){
    const a=g.物品[编号],去向=选择[0],b=g.去向[去向];
    if((!a?.已识别&&!a?.实物)||选择.length!==1||!Object.hasOwn(g.去向,去向)||a.来源===去向||b.路径?.includes(a.实物))return fail('请确认物品和去向，容器不能装入自身或内部。');
    if(!Number.isSafeInteger(数量)||数量<=0||!Number.isSafeInteger(a.数量)||数量>a.数量)return fail('请核实可用件数。');
    Object.assign(x,{选择:[去向],来源:a.来源,去向,原数量:a.数量,原路径:a.路径,目标路径:b.路径??[],...a.实物?{实物:a.实物,校验:a.校验}:{图鉴:a.物品}});
    if(a.位置)x.卸下=a.位置;
    if(b.地点)x.地点=b.地点;
    text=(a.位置?'先从'+a.位置+'卸下，再':'')+'将'+a.名称+'（'+a.物品+'）× '+数量+
      ' 从'+g.去向[a.来源].名称+'移至'+b.名称+'（'+去向+'）'+(a.整件?'，连同其中的所有物品一并移动':a.实物&&!a.已识别?'，按编号原样交接':'');
  }else{
    const set=g.套装[编号];
    if(动作!=='换装'||!选择.length||数量!==选择.length)return fail('请选择要改变的穿戴位置。');
    const ids=new Set(),slots=new Set(),lines=[];
    x.选择=[];
    for(const e of 选择){
      const a=g.物品[操作者+'_'+e?.实物],pos=e?.位置;
      if(!a?.实物||ids.has(e.实物)||typeof pos!=='string'||(pos?(!a.可装备位置?.includes(pos)||slots.has(pos)):!a.位置))
        return fail('请核实单件是否随身、位置是否匹配，以及同一位置是否选了多件。');
      ids.add(e.实物);if(pos)slots.add(pos);
      x.选择.push({实物:e.实物,位置:pos});
      if(pos!==a.位置)lines.push(a.名称+'（'+a.实物+'）'+(pos?' → '+pos:' 从'+a.位置+'卸下'));
    }
    if(!lines.length)return fail('穿戴没有变化。');
    if(编号!=='单品'&&(!set||JSON.stringify(set.搭配)!==JSON.stringify(x.选择)))return fail('这套搭配已变更。');
    x.原穿戴=Object.values(g.物品).filter(a=>a.位置&&(ids.has(a.实物)||slots.has(a.位置))).map(a=>({实物:a.实物,位置:a.位置})).sort((a,b)=>a.实物.localeCompare(b.实物));
    for(const a of x.原穿戴)if(!ids.has(a.实物))lines.push('卸下'+a.位置+'的'+g.物品[操作者+'_'+a.实物].名称+'（'+a.实物+'）');
    text='换装'+(set?'「'+set.名称+'」':'')+'，'+lines.join('，')+'。未涉及的位置保持原样';
  }
  return {x,line:('我确认'+text+'。请按实际交接或穿戴结果结算一次。').replace(/[\r\n]+/g,' ')+'\n【手机确认】'+JSON.stringify(x)};
}
export function gearOrder(v,p){
  if(!p.op?.startsWith('行装-'))return;
  const [,act,key]=p.op.split('-'),g=v.战术.行装;
  if(act==='保存搭配')return gearIntent(v,act,g.新搭配编号,Object.values(g.物品).filter(a=>a.位置).length,[p.lookName]);
  if(['删除搭配','拆分单件'].includes(act))return gearIntent(v,act,key,1,[]);
  if(act==='移物')return gearIntent(v,act,key,Number(p['qty'+key]),[p['to'+key]]);
  const list=key==='单品'?Object.values(g.物品).filter(a=>a.实物&&p['wear'+a.实物]).map(a=>({实物:a.实物,位置:p['wear'+a.实物].slice(1)})):g.套装[key]?.搭配??[];
  return gearIntent(v,act,key,list.length,list);
}
export function gearView(v,id,epoch,esc){
  const g=v.战术.行装;
  if(!g)return '';
  const button=(act,key,label)=>'<button type="button" data-ph-act="tw:chaos_tactics:order:'+epoch+':行装-'+act+'-'+esc(key)+'">'+label+'</button>';
  const option=(value,name)=>'<option value="'+esc(value)+'">'+esc(name)+'</option>';
  const all=Object.values(g.物品);
  let html='';
  if(id==='zc'){
    for(const [k,a] of Object.entries(g.物品)){
      const list=Object.entries(g.去向).filter(([id,b])=>id!==a.来源&&!b.路径?.includes(a.实物));
      const can=(a.已识别||a.实物)&&list.length&&Number.isSafeInteger(a.数量)&&a.数量>0;
      html+='<details><summary>'+esc(a.名称)+' × '+esc(a.数量??'未知')+' · '+esc(a.位置??g.去向[a.来源].名称)+'</summary><small>'+esc(a.物品)+' · '+esc(a.路径.length?a.路径.join(' / '):'随身')+'</small>'+
        (a.整件?'<p>移动时包括容器里的全部物品。</p>':'')+(a.位置?'<p>移出随身物品前将自动卸下。</p>':'')+
        (can?'<label>移到<select data-field="to'+k+'">'+list.map(([dest,b])=>option(dest,b.名称+' · '+dest)).join('')+'</select></label>'+
          '<label>数量<input data-field="qty'+k+'" type="number" min="1" max="'+a.数量+'" step="1" value="1" '+(a.实物?'readonly':'')+'></label>'+button('移物',k,'预览移动'):
          '<p>暂时没有合适的去向，或物品信息不完整。</p>')+'</details>';
    }
    html='<section><strong>随身与收纳</strong>'+(html||'没有已记录的物品。')+'<button data-ph-act="app:wardrobe">打开衣柜</button></section>';
  }else{
    const rows=all.filter(a=>a.实物&&a.来源===v.UP.user.编号&&(a.位置||a.可装备位置?.length));
    const worn=rows.filter(a=>a.位置);
    html='<section><strong>当前穿戴 · '+esc(v.UP.user.姓名??v.UP.user.编号)+'</strong>'+
      (worn.map(a=>'<article>'+esc(a.位置)+'　'+esc(a.名称)+'</article>').join('')||'暂无穿戴记录')+(worn.length?'<label>保存当前穿戴<input type="text" data-field="lookName" maxlength="40" placeholder="搭配名称"></label>'+button('保存搭配','new','预览保存'):'')+'</section>';
    for(const [key,a] of Object.entries(g.物品))if(!a.实物&&a.来源===v.UP.user.编号&&a.可装备位置?.length&&a.数量>0)html+='<section><strong>'+esc(a.名称)+' × '+esc(a.数量)+'</strong>单独编号后即可穿戴。'+button('拆分单件',key,'取出一件')+'</section>';
    html+='<section><strong>搭配单品</strong>选好后预览，可以同时换多件。放在包里的衣物请先取到随身。'+rows.map(a=>
      '<label>'+esc(a.名称)+' · '+esc(a.实物)+(a.状况?' · '+esc(a.状况):'')+(a.衣装图?'<br>衣装图 '+esc(a.衣装图):'')+
      '<select data-field="wear'+a.实物+'">'+option('','保持原样')+(a.位置?option('!','卸下'):'')+
      (a.可装备位置??[]).filter(pos=>pos!==a.位置).map(pos=>option('!'+pos,'穿到 '+pos)).join('')+'</select></label>').join('')+
      (rows.length?button('换装','单品','预览换装'):'<p>尚无可穿戴单件。</p>')+'<button data-ph-act="app:zc">查看资产</button></section>';
    for(const [key,t] of Object.entries(g.套装)){
      const valid=gearIntent(v,'换装',key,t.搭配.length,t.搭配);
      html+='<section><strong>'+esc(t.名称)+'</strong>'+(t.衣装图?'衣装图 '+esc(t.衣装图):'')+
        t.搭配.map(e=>'<p>'+esc(e.位置)+' · '+esc(g.物品[v.UP.user.编号+'_'+e.实物]?.名称??'未随身持有')+'</p>').join('')+
        (valid.line?button('换装',key,'试穿套装'):'<small>'+esc(valid.reason)+'</small>')+button('删除搭配',key,'删除搭配')+'</section>';
    }
  }
  return '<div class="chaos-orders">'+html+'</div>';
}
