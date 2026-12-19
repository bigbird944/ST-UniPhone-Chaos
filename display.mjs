// 只从玩家可见投影取名。原始变量、表单值与确认数据不经过显示转换。
const uidPattern=/(?:world|loc|char|dex|item|veh|base|grp|fac|link|rel|spec|recipe|work|event|mail)\d{5,}|(?:clip|[MTSP])[0-9a-f]{32}/g;
export function displayNames(v){
 const names=new Map(),u=v?.UP??{},t=v?.战术??{};
 const put=(k,r)=>{
   const title=typeof r==='string'?r:r?.姓名||r?.名称||r?.标题;
   if(k&&typeof title==='string'&&title!==k&&!names.has(k))names.set(k,title);
 };
 const people={...u.角色档案,[u.user?.编号]:u.user};
 for(const [k,r] of Object.entries(people)){
   if(!r?.姓名)continue;
   const peers=Object.keys(people).filter(id=>people[id]?.姓名===r.姓名).sort();
   const job=r.身份&&peers.filter(id=>people[id].身份===r.身份).length===1?r.身份:'同名 '+(peers.indexOf(k)+1);
   put(k,r.姓名+(peers.length>1?' · '+job:''));
 }
 const wallet=t.经济?.钱包??[];
 for(const a of wallet){
   const ids=[...new Set(wallet.filter(b=>b.名称===a.名称).map(b=>b.图鉴))].sort();
   put(a.图鉴,a.名称+(ids.length>1?'（'+(ids.indexOf(a.图鉴)+1)+'）':''));
 }
 for(const rows of [t.地点,t.世界,t.势力,t.编制,t.通道,t.载具,t.据点,t.经济?.业务,t.调度?.物料,t.调度?.单位,t.调度?.任务,t.调度?.仓库,u.配方,u.资产库?.物品,u.系统?.任务,u.系统?.货架,t.报告,t.论坛,u.近期事件]){
   for(const [id,r] of Object.entries(rows??{}))put(id,r);
 }
 for(const [i,key] of Object.keys(v?.未读??{}).entries())put(key,'信件 '+(i+1));
 const unknown=new Map();
 function label(id){
   if(names.has(id))return names.get(id);
   if(!unknown.has(id))unknown.set(id,'未命名对象 '+(unknown.size+1));
   return unknown.get(id);
 }
 function text(raw){
   let out='',pos=0;
   const src=String(raw??'');
   for(const m of src.matchAll(uidPattern)){
     const key=m[0],name=label(key),short=name.split(/ · |（/)[0];
     out+=src.slice(pos,m.index);pos=m.index+key.length;
     if(out.endsWith('我（')&&src[pos]==='）'){out=out.slice(0,-1);pos++;continue}
     if(out.endsWith(short+'（')&&src[pos]==='）'){out=out.slice(0,-short.length-1)+name;pos++;continue}
     if(out.endsWith(short+' · '))out=out.slice(0,-short.length-3);
     out+=name;
   }
   return out+src.slice(pos);
 }
 function draft(line){
   let src=String(line??'').replace(/\n?【(?:业务确认|手机确认|社交确认|手机申请)】\{[^\n]*\}\s*$/,'');
   const q=t.造物?.报价;
   if(q?.编号)src=src.replace('造物报价 '+q.编号,'造物报价').replace('取消报价 '+q.编号,'取消报价');
   for(const car of Object.values(t.载具??{}))for(const x of car.改装??[])src=src.replace('改装件 '+x.编号+'，','改装件，');
   return text(src).trim();
 }
 return {label,text,draft};
}
export function readableTree(el,names){
 const walk=el.ownerDocument.createTreeWalker(el,4);
 let node;
 while((node=walk.nextNode())){
   if(node.parentElement?.closest('style,script,textarea,[contenteditable=true]'))continue;
   const shown=names.text(node.data);
   if(shown!==node.data)node.data=shown;
 }
 for(const n of el.querySelectorAll('[title],[aria-label],[placeholder],[alt]')){
   for(const a of ['title','aria-label','placeholder','alt'])if(n.hasAttribute(a))n.setAttribute(a,names.text(n.getAttribute(a)));
 }
}

// 输入框存放可读文案。只有本轮原样发送才能附上结算数据，编辑、换楼或换聊天都会撤销关联。
export function appendVisible(box,line,busy,v,c,append){
 if(!box||!line||busy||box.disabled||box.readOnly)return append(box,line,busy);
 const shown=displayNames(v).draft(line);
 if(!shown)return '输入暂不可用，请重新预览。';
 const bus=c.eventSource,types=c.eventTypes??{},previous=box.chaosPending;
 const alone=/(?:确认造物报价|【(?:手机申请|手机确认|业务确认|社交确认)】)/;
 if(box.value.trim()&&(alone.test(line)||previous?.alone))return '输入暂不可用，这条指令需单独发送，请先处理原输入。';
 const prefix=previous?.shown===box.value?previous.wire:box.value;
 const before=box.value,result=append(box,shown,busy);
 if(before===box.value||!types.MESSAGE_SENT||!bus?.on)return result;
 previous?.cancel();
 const floor=c.chat.length,prior=c.chat.at(-1),swipe=prior?.swipe_id,chat=c.getCurrentChatId?.();
 const pending={shown:box.value,wire:prefix+(prefix&&!prefix.endsWith('\n')?'\n':'')+line,alone:alone.test(line),cancel};
 function cancel(){
   for(const [e,fn] of hooks)bus.removeListener(e,fn);
   box.removeEventListener('input',edited);
   if(box.chaosPending===pending)delete box.chaosPending;
 }
 function edited(){if(box.value!==pending.shown&&(!armed||box.value!==''))cancel()}
 let armed=false;
 const hooks=[
   [types.GENERATION_STARTED,(type,opts,dry)=>{armed=!dry&&!opts?.quiet_prompt&&(!type||type==='normal')&&box.value===pending.shown}],
   [types.CHAT_CHANGED,cancel],[types.MESSAGE_SWIPED,cancel],[types.GENERATION_STOPPED,cancel],
   [types.GENERATION_ENDED,()=>{armed=false;edited()}],
   [types.MESSAGE_SENT,async n=>{
     cancel();
     const row=c.chat[n];
     if(!armed||n!==floor||prior!==c.chat[n-1]||prior?.swipe_id!==swipe||chat!==c.getCurrentChatId?.()||!row?.is_user||row.mes!==pending.shown)return;
     row.mes=pending.wire;
     await c.saveChat?.();
   }]
 ].filter(([e])=>e);
 box.chaosPending=pending;
 box.addEventListener('input',edited);
 for(const [e,fn] of hooks)bus.on(e,fn);
 return result;
}
