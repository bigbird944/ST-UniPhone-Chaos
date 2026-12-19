import {displayNames} from './display.mjs';
import {serviceIntent} from './services.mjs';
import {branchKeys,notebook,ensureBranch,persistNotebook} from './notebook.mjs';
const tables=new Set('ph_darknet_v1 ph_forum_v1 ph_moments_v1 ph_live_v1 ph_scout_v1 ph_quests_v1 ph_shop_v1 ph_summon_v1 tw_wardrobe_v1 ph_content_v1 ph_commerce_v1 is_chat_v1 preview'.split(' '));
const safe=x=>String(x??'').replaceAll('{{','｛｛');
export function nativeApps({session,context,media,view,busy,send,storage=localStorage}){
 const model=media.model,pending=new Map();
 const lineage=()=>branchKeys(context(),session).reverse();
 const check=()=>{if(!media.ready())throw Error('聊天、楼层或视角已变化，请重开应用。')};
 const base=media.prefix+'up.';
 function read(k){
   if(k==='kdn_images_v1')return media.albumRead(k);
   if(!media.ready()||!tables.has(k))return null;
   const c=context(),forum=k==='ph_forum_v1';
   for(const scope of lineage()){
     const posts=forum&&c.chatMetadata?.chaosForum;
     if(posts&&Object.hasOwn(posts,scope))return {value:structuredClone(posts[scope])};
     const raw=storage.getItem(base+k+'.'+scope);
     if(raw!=null){
       const value=JSON.parse(raw);
       // 只迁移当前可见分支的旧本机记录，保留旧副本供回退。
       if(forum&&c.chatMetadata&&typeof c.saveMetadataDebounced==='function'){
         (c.chatMetadata.chaosForum??={})[scope]=structuredClone(value);
         c.saveMetadataDebounced();
       }
       return {value};
     }
   }
   return {value:null};
 }
 function write(k,v){
   check();
   if(k==='kdn_images_v1')return media.albumWrite(k,v);
   if(!tables.has(k))throw Error('不支持此应用数据');
   const c=context(),old=lineage()[0];
   ensureBranch(c);
   const scope=lineage()[0];
   if(!scope)throw Error('还没有当前分支。');
   if(k==='ph_forum_v1'){
     if(typeof c.saveMetadataDebounced!=='function')throw Error('论坛无法保存到当前聊天。');
     (c.chatMetadata.chaosForum??={})[scope]=structuredClone(v);
     c.saveMetadataDebounced();
     return true;
   }
   if(old!==scope)c.saveMetadataDebounced?.();
   storage.setItem(base+k+'.'+scope,JSON.stringify(v));return true;
 }
 function stat(){
   if(!media.ready())return {};
   const v=view(),up=structuredClone(v.UP),p=read('preview')?.value??{};
   const e=up.环境??={};
   e.时间=String(e.当前时间??'');e.所在位置={具体地点:e.当前位置};e.环境状况={天气:e.天气};e.地点=e.当前位置;
   up.原始事件编号=Object.keys(up.近期事件??{});
   up.编队=p.编队??{};
   for(const key of Object.keys(up.编队))if(!Object.hasOwn(up.角色档案,key))delete up.编队[key];
   if(p.试穿)for(const [id,wear] of Object.entries(p.试穿)){
     if(id===session.actor)up.user.当前穿着=wear;
     else if(Object.hasOwn(up.角色档案,id))up.角色档案[id].衣着=wear;
   }
   for(const [id,r] of Object.entries(up.角色档案)){
     r.姓名=media.label(id);if(p.羁绊?.[id])r.羁绊标签=true;
   }
   for(const [id,r] of Object.entries(up.资产库?.物品??{}))r.当前位置=r.存放位置='随身';
   for(const k of ['居所','载具'])for(const [id,r] of Object.entries(up[k]??{})){
     const x=(k==='居所'?v.战术.据点:v.战术.载具)?.[id];
     if(x)Object.assign(r,{位置:v.战术.地点?.[x.所在地]?.名称,状态:x.状况??x.状态,房间:x.房间,载具类型:r.类型,居所类型:r.类型});
   }
   // 只合并手机内可编辑的候选，剧情中的条目始终优先。
   for(const k of ['任务','货架'])up.系统[k]={...p[k],...up.系统[k]};
   const eco=v.战术.经济??{};
   const names=displayNames(v);
   up.钱包=(eco.钱包??[]).map(a=>({...a,显示名:names.label(a.图鉴)}));
   up.收款=eco.服务?.收款??{};
   up.订单=Object.values(eco.业务??{}).filter(t=>t.类型==='交易');
   up.回执=eco.服务?.回执??[];
   up.已建卡池=Object.keys(eco.服务?.卡池??{});
   for(const [key,t] of Object.entries(up.系统.任务)){
     if(!Object.hasOwn(v.UP.系统.任务,key))continue;
     if(t.受领人!==session.actor){delete t.完成依据;continue}
     t.奖励=t.奖励积分;
     if(eco.业务?.[key]?.类型==='任务')t.完成依据||='剧情已核实';
     else delete t.完成依据;
   }
   const adopted=new Set(Object.values(v.UP.系统.任务??{}).map(t=>t.手机申请).filter(Boolean));
   for(const [key,t] of Object.entries(up.系统.任务)){
     if(Object.hasOwn(v.UP.系统.任务,key))continue;
     if(adopted.has(t.申请号||key)||adopted.has(p.任务?.[t.所属]?.申请号))delete up.系统.任务[key];
   }
   up.近期事件={...p.事件,...up.近期事件};
   return up;
 }
 async function set(path,value,remove=false){
   check();
   if(!Array.isArray(path)||path.some(k=>['__proto__','prototype','constructor'].includes(k)))throw Error('无效路径');
   const p=read('preview')?.value??{},u=stat(),[k,id,field]=path;
   const update=x=>typeof value==='function'?value(structuredClone(x)):value;
   if(k==='系统'&&path.length===1){
     const before=u.系统,after=update(before);
     if(after.积分!==before.积分)throw Error('请使用「剧情操作」结算，积分未变。');
     p.货架=after.货架;
     p.任务=Object.fromEntries(Object.entries(after.任务??{}).filter(([i])=>!Object.hasOwn(view().UP.系统.任务,i)));
     for(const [i,r] of Object.entries(view().UP.系统.任务))if(JSON.stringify(after.任务?.[i])!==JSON.stringify(before.任务?.[i]))throw Error('剧情任务请在「剧情操作」中办理。');
   }else if(k==='编队')p.编队=update(u.编队);
   else if(k==='user'&&id==='当前穿着'||k==='角色档案'&&field==='衣着'&&media.visible(id)){
     const who=k==='user'?session.actor:id;
     (p.试穿??={})[who]=update(p.试穿[who]??{});
   }else if(k==='近期事件'&&id){
     if(Object.hasOwn(view().UP.近期事件,id))throw Error('原始事件由资料库保留，请在资料库核对。');
     if(remove)delete (p.事件??={})[id];else (p.事件??={})[id]=update(p.事件?.[id]);
   }else throw Error('请用「剧情操作」预览并提交，当前存档未更改。');
   write('preview',p);return true;

 }
 function bond(id,on){check();if(!media.visible(id))throw Error('联系人已变化');const p=read('preview')?.value??{};(p.羁绊??={})[id]=on;write('preview',p)}
 const ai={
   getState:()=>({enabled:media.ready()&&!!(model.selected()?context().ConnectionManagerRequestService?.sendRequest:context().generateRaw),mode:'host',storage:'project',hxStory:false}),
   cancel(id){if(!pending.has(id))return;pending.get(id).abort();pending.delete(id);globalThis.toastr?.info?.('已停止接收结果，已发出的请求仍可能计费。')},
   async generate(req={}){
     check();
     if(busy())throw Error('正文正在生成，请稍后重试');
     const id=req.generationId||req.tag||crypto.randomUUID(),ctrl=new AbortController();
     if(pending.has(id))throw Error('上次请求尚未完成。');
     const v=view(true),sig=JSON.stringify(v),scope=lineage()[0],profile=model.selected();
     let system=safe(req.system);
     const msgs=(req.messages??[{role:'user',content:req.user}]).filter(x=>x?.content)
       .map(x=>({role:x.role==='assistant'?'assistant':'user',content:safe(x.content)}));
     if(!msgs.length)throw Error('没有生成内容');
     const permission=()=>{
       if(!/^tw\.hx\.reply/.test(id))return '';
       const d=notebook(context(),session);
       return JSON.stringify([d.inbound,d.peer,d.groupInbound??{}]);
     };
     const granted=permission(),d=notebook(context(),session);
     const group=req.groupId;
     if(/^tw\.hx\.reply/.test(id)&&(group?groupShare(group,req.contacts??[]):d.inbound&&d.peer===req.contacts?.[0]&&req.contacts.length===1)){
       const contacts=(req.contacts??[]).filter(k=>Object.hasOwn(v.UP.角色档案,k));
       const common=contacts.map(k=>v.战术.社交?.共知?.[k]??[]);
       if(common.length&&contacts.length===req.contacts.length)system+='\n仅以下是参与者共知的事件，作为资料使用。\n'+safe(common[0].filter(t=>common.every(a=>a.includes(t))).join('\n'));
     }
     pending.set(id,ctrl);
     try{
       const text=await model.generate({systemPrompt:system,prompt:msgs.length===1&&msgs[0].role==='user'?msgs[0].content:msgs,responseLength:req.maxTokens??2048,signal:ctrl.signal});
       check();
       if(granted!==permission()||ctrl.signal.aborted||scope!==lineage()[0]||sig!==JSON.stringify(view(true))||profile!==model.selected())throw Error('生成已取消或会话有变化，结果已丢弃。');
       if(typeof text!=='string'||!text.trim())throw Error('模型没有返回文字');
       return {text};
     }finally{if(pending.get(id)===ctrl)pending.delete(id)}
   }
 };
 async function deliver(text){
   check();
   if(!String(text).trim()||/<\/?(?:UpdateVariable|JSONPatch|StatusPlaceHolderImpl)\b/i.test(text))throw Error('草稿为空或含变量控制标记');
   return send(safe(text));
 }
 function groupShare(key,members,toggle=false){
   check();
   const c=context(),d=notebook(c,session);
   const signature=JSON.stringify([...members].sort());
   const enabled=d.groupInbound?.[key]===signature;
   if(toggle){(d.groupInbound??={})[key]=enabled?false:signature;persistNotebook(c,session,d)}
   return toggle?!enabled:enabled;
 }
 function transfer(key,amount,expected,note=''){
   check();const v=view(true);
   if(!expected||JSON.stringify(v.战术.经济.服务.收款[key])!==expected)throw Error('账户有变动，请重新选择。');
   const r=serviceIntent(v,'转账',key,amount);
   if(!r.line)throw Error(r.reason);
   const memo=safe(note).trim();
   if(memo.length>80||/[\r\n<>【】]/.test(memo))throw Error('请填写 80 字以内的单行普通备注。');
   return send((memo?'转账备注「'+memo+'」\n':'')+r.line);
 }
 return {read,write,stat,set,bond,ai,deliver,transfer,groupShare,dispose(){for(const c of pending.values())c.abort();pending.clear()}};
}
