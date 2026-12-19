// 仅产生 JSON 副本。完全不访问聊天、当前角色保存 API 或原版 UP 管理器。
export function manage(card,mode,release){
  const out=structuredClone(card),d=out?.data,e=d?.extensions;
  if(!e?.mvk_archive||!d.character_book?.entries?.some(x=>x.comment==='世界泡与混沌造物')||
    !e.tavern_helper?.scripts?.some(x=>x.name==='[存档插件]MVU 变量结构')||e.tw_uniphone_suite)
    throw Error('仅支持混沌造物项目 JSON，原版 UP 套件或其他角色卡请单独处理。');
  const old=e.chaos_phone;
  if(old!=null&&old.project!=='chaos')throw Error('其他项目正在使用这个字段');
  if(old?.version>1)throw Error('请使用匹配的新版管理器');
  if(mode==='卸载')delete e.chaos_phone;
  else if(['注入','修复','升级'].includes(mode)){
    if(mode==='注入'&&old)throw Error('已存在手机标记，请选择修复或升级');
    if(mode==='升级'&&!old)throw Error('请先注入');
    e.chaos_phone={...old,project:'chaos',version:1,...(mode==='升级'?{release}:{})};
  }else throw Error('未知操作');
  return out;
}
export function managerPanel(version,mode){
  return '<section class="chaos-board"><strong>项目扩展管理器 · '+version+'</strong><p>当前使用'+(mode==='modules'?'独立模块':'备用整包')+'。选择本项目 JSON，预览并下载副本。仅修改手机标记，卡片内容、已安装扩展和聊天保持原样。回退可重新使用原文件。</p>'+
    '<input type="file" data-project-card accept="application/json,.json"><select data-operation><option>注入</option><option>修复</option><option>升级</option><option>卸载</option></select>'+
    '<button type="button" data-plan>预览差异</button><p data-summary role="status"></p><button type="button" data-copy hidden>下载副本</button></section>';
}
export function wireManager(root,version){
  let plan;
  root.addEventListener('change',e=>{
    if(!e.target.matches('[data-project-card],[data-operation]'))return;
    plan=null;const p=e.target.closest('section');p.querySelector('[data-copy]').hidden=true;p.querySelector('[data-summary]').textContent='';
  });
  root.addEventListener('click',async e=>{
    const b=e.target.closest('[data-plan],[data-copy]');if(!b)return;
    const section=b.closest('section'),msg=section.querySelector('[data-summary]'),save=section.querySelector('[data-copy]');
    const file=section.querySelector('[data-project-card]').files[0],op=section.querySelector('[data-operation]').value;
    if(b===save){
      if(!plan||plan.file!==file||plan.op!==op)return;
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify(plan.card,null,2)],{type:'application/json'}));
      a.download=file.name.replace(/\.json$/i,'')+'-手机'+op+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return;
    }
    save.hidden=true;const token=plan={file,op};
    try{
      if(!file)throw Error('请先选择角色卡 JSON');
      const old=JSON.parse(await file.text());
      if(plan!==token||!b.isConnected)return;
      plan.card=manage(old,op,version);
      const mark=c=>JSON.stringify(c.data.extensions.chaos_phone)??'无';
      msg.textContent='手机标记 '+mark(old)+' → '+mark(plan.card);
      save.hidden=false;
    }catch(err){if(plan===token)msg.textContent=err.message}
  });
}
