import {displayNames,readableTree,appendVisible} from './display.mjs';
import {nativeApps} from './native.mjs';
import {wireManager,managerPanel} from './manager.mjs';
import {workshop} from './workshop.mjs';
import {mountMedia} from './media.mjs';
import {channels} from './channels.mjs';
import {notebook,notebookPrompt,persistNotebook,localAction,notebookView,scout} from './notebook.mjs';
import {composer} from './social.mjs';
import {phoneModel} from './phone-model.mjs';
import {groupClip} from './group-chat.mjs';
import {locate,same,snapshot,prepare,append,panel,css} from './bridge.mjs';

import {archive,actionKey,cleanDraft,trackDraft} from './archive.mjs';
import {plan} from './orders.mjs';
import {economyView} from './economy.mjs';
import {dispatchBoard,escapeText,orderStyle} from './dispatch.mjs';
import {makeEditor} from './editor.mjs';
const builtins=new Set('me ch hx st zc home vehicle dz fm bd news memory shop quests world work music summon rules wardrobe ga zb nr ep mk dn paint diy cheat'.split(' '));
const W=window, context=()=>W.SillyTavern?.getContext?.(), here=()=>locate(context());
const note=t=>W.toastr?.info(t,'UP · 混沌造物');
const emit=type=>W.dispatchEvent(new CustomEvent('tw-uniphone:'+type,{detail:{apiVersion:1,project:'chaos',api}}));
const apps=new Map(), clean=[];
let root,session,orb,loading,cache,busy=false,closed=false,epoch=0,stamp='',pending,mode='',error='',retry=0;
let draft,lastRead,fields={},warning='';
let rejected;
// 楼层正文可能在核对后追加状态栏。提示跟随同一候选，操作授权仍用严格的 same。
const matchesReview=(s,d)=>s&&d&&s.chat===d.chatId&&s.floor===d.floor&&s.swipe===d.swipe;
const reviewNote=s=>matchesReview(s,rejected)&&s.row===rejected.row?
  '本轮变量和摘要未保存。'+(s.actor?'请核对余额与待确认报价，缺少报价时重新询价，请勿重复付款。':'开场建档未完成，请重新生成开场。'):'';
const keyFor=(s,e)=>e.order?JSON.stringify(view(s,true)):actionKey(effective(s),e.id);
const effective=s=>({...s,data:archive(s,W.MvuArchive,()=>same(s,here())).data});
function view(s,force=false){
  if(!force&&lastRead&&same(s,lastRead.s)&&s.data===lastRead.s.data&&lastRead.reader===W.readChaosPhone&&lastRead.archive===W.MvuArchive&&lastRead.helper===W.Mvu&&lastRead.th===W.TavernHelper)return lastRead.v;
  const v=snapshot(effective(s),W.readChaosPhone,W.readChaosPhone?.validate&&W.TavernHelper&&W.Mvu);
  lastRead={s,v,reader:W.readChaosPhone,archive:W.MvuArchive,helper:W.Mvu,th:W.TavernHelper};
  return v;
}
const generating=()=>busy||!!(typeof context().isGenerating==='function'?context().isGenerating():context().isGenerating);
const editor=makeEditor({here,busy:generating,refresh,context});
const active=()=>!closed&&root?.isConnected&&W.__twChaosPhoneExt===api&&!conflict()&&same(session,here());
const stat=()=>active()?structuredClone(view(here()).UP):{};
const runtime=()=>root?.__twRuntime;
const sendId='chaos_tactics';
function screen(id){
  const s=here();
  if(!active())return '';
  const v=view(s);
  const localView=!v.note&&['hx','nr'].includes(id)?notebookView(v,id,notebook(context(),s),epoch,escapeText):'';
  return (id==='st'?managerPanel(api.version,mode):'')+localView+(v.note?'':channels(v,id,epoch,escapeText)+composer(v,id,epoch,escapeText))+(v.note||!['wardrobe','zc','dz','mk','quests','shop','hx','summon'].includes(id)?'':'<div class="chaos-board is-camp-studio">'+economyView(v,id,epoch,escapeText)+'</div>')+panel(v,id,k=>'tw:'+sendId+':preview:'+epoch+':'+k,apps.has('mvk_library'));
}
function allow(act){
  if(!active()||!act)return false;
  const [op,id,verb]=act.split(':');
  if(op==='app'&&id===sendId&&!openingDraft){
    if(document.querySelector('#chat .chaos-hud')){
      api.togglePhone(false);W.dispatchEvent(new Event('chaos:dispatch'));return false;
    }
  }
  if(root.chaos.ready()&&['contentsearch','contentnews','contentcancel','contentretry','contentinsert','marketrefresh','marketcancel','marketretry','subsel','subback','chsel','chback','chfill','chpaint','chwardrobe','chdream','chararch','diyapp','fsdiyapp','ast'].includes(op))return true;
  if(op==='tw'&&id==='_ag')return ['ok','toggle','cancel'].includes(verb);
  if(op==='tw'&&id==='st')return ['set','theme','apptoggle','appsreset','modelsave'].includes(verb);
  if(op==='tw')return id==='_'&&verb==='back'||apps.has(id)||(builtins.has(id)&&root.chaos.ready());
  if(/^(?:preset:(?:phone|wide|tablet)|fontpreset:(?:100|115|130)|uisave|uirevert|uibgclear)$/.test(act))return true;
  if(op==='tab')return /^tab:\d+$/.test(act);
  return ['__close','home','page','fspage','app','fsapp','fsdock','widgetopen','fullscreen','homeedit','widgetdone','widgetadd','widgetsize','widgetdelete','widgetselectnone'].includes(op);
}
let openingDraft=false;
function openDraft(ctx){
  openingDraft=true;
  try{ctx.go(sendId)}finally{openingDraft=false}
}
function preview(ctx,token,id){
  if(!active()||token!==String(epoch))return false;
  const s=here(),line=prepare(s,view(s,true),id);
  if(!line)return false;
  warning='';pending={s,line,id,token,key:actionKey(effective(s),id)};
  fromApp=restored.has(currentApp)?currentApp:'';openDraft(ctx);
}
const formValues=()=>Object.fromEntries([...root.querySelectorAll('.chaos-orders [data-field]')].map(el=>[el.dataset.field,el.type==='checkbox'?el.checked:el.value]));
let responding=false;
async function local(ctx,token,op){
  if(!active()||token!==String(epoch)||generating())return;
  const s=here(),v=view(s,true),p=formValues(),d=notebook(context(),s),prior=JSON.stringify(d);
  if(v.note)return;
  if(op==='清空'&&!W.confirm('清空当前分支里与此人的独立聊天？已发送到正文的摘录和其他分支仍会保留。'))return;
  const request=['回复','群回复','生成动态'].includes(op),model=root.chaos.model;
  if(request&&responding)return note('正在等待回复。');
  try{
    const profile=request?model.selected():'';
    if(request)responding=true;
    await localAction(op,v,p,d,model.generate);
    if(!active()||generating()||token!==String(epoch)||!same(s,here())||prior!==JSON.stringify(notebook(context(),s))||
      JSON.stringify(view(here(),true))!==JSON.stringify(v)||request&&(model.selected()!==profile||JSON.stringify(formValues())!==JSON.stringify(p)))return note('会话已变化，忽略本次结果。');
    persistNotebook(context(),s,d);root.__isphRender?.();
  }catch(e){note(e.message)}
  finally{if(request)responding=false}
}
function order(ctx,token,op){
  if(!active()||token!==String(epoch))return;
  const s=here(),seen=view(s),v=view(s,true);
  if(JSON.stringify(seen)!==JSON.stringify(v)){
    pending=null;warning='情报刚刚更新，请重新核对。';openDraft(ctx);return;
  }
  if(v.note||!v.战术.调度)return;
  fields={op,...formValues()};
  if(op.startsWith('摘录-')){
    const d=notebook(context(),s),r=d.rows.find(x=>x.peer===d.peer&&x.id===op.slice(3)),peer=v.UP.角色档案[d.peer];
    if(r&&peer&&fields.localPeer===d.peer)fields={op:'摘录',编号:r.id,内容:'与'+peer.姓名+'（'+d.peer+'）的独立聊天，'+r.side+'说「'+r.text+'」'};
    else{
      const clip=groupClip(v,d,op.slice(3),fields);
      if(!clip)return note('请重新打开当前会话。');
      fields=clip;
    }
  }
  if(op==='星探建档'){
    fields.候选=notebook(context(),s).candidate;
    try{if(JSON.stringify(scout(fields))!==JSON.stringify(fields.候选))throw Error()}catch{return note('请先重新生成候选。')}
  }
  const {line,reason,preview}=plan(v,fields);
  warning=reason;
  pending=line?{s,line,preview,id:'order',token,order:true,key:JSON.stringify(v)}:null;
  fromApp=restored.has(currentApp)?currentApp:'';openDraft(ctx);
}
let currentApp='',expanded='',fromApp='';
const restored=new Set('me ch hx zc home vehicle dz fm bd news memory shop quests world summon rules wardrobe zb nr ep mk dn'.split(' '));
function decorate(id,html,sub){
  if(id!==currentApp){expanded='';currentApp=id}
  if(!restored.has(id))return html;
  if(!root.chaos.ready())return screen(id)+'<button data-ph-act="home">返回</button>';
  if(id==='hx'&&(sub||expanded!==id))return html;
  const open=expanded===id,caption=open?'返回应用':({hx:'剧情通信与互通设置',memory:'已知事件与资料库',ch:'已知档案',wardrobe:'实际行装',bd:'组织编制',summon:'剧情召唤',me:'情绪与造物'}[id]??'剧情操作');
  return '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin:3px 6px;font-size:12px"><span>'+(!open&&['shop','quests','wardrobe','memory','summon','bd','nr'].includes(id)?'本机预览 · 不改存档':'')+'</span><button style="border:0;background:#17765e;color:white;border-radius:20px;padding:8px 13px;font:inherit;cursor:pointer" data-ph-act="tw:chaos_tactics:switchview:'+id+'">'+caption+'</button></div>'+(open?screen(id):html);
}
function sendNative(line){
 const s=here(),box=document.querySelector('#send_textarea'),before=box?.value;
 if(!active())throw Error('当前会话已变更');
 const result=appendVisible(box,line,generating(),view(s),context(),append);
 if(!box||result.includes('暂不可用'))throw Error(result);
 if(before!==box.value)draft=trackDraft(draft,before,box.value,{key:JSON.stringify(view(s,true)),id:'native',order:true,line});
 return result;
}
const tactics={
  id:sendId,name:'指令草稿',icon:'radar',color:'#176652',order:30,pinToRail:false,pinToHome:false,css:css+orderStyle,
  view(ctx){
    if(!active())return '';
    const issue=reviewNote(here());
    let html=issue||warning?'<div class="chaos-board is-camp-studio" role="status">'+escapeText([issue,warning].filter(Boolean).join(' '))+'</div>':'';
    if(pending){
      const b=(verb,title)=>'<button type="button" data-ph-act="'+ctx.act(verb,pending.token,pending.id)+'">'+title+'</button>';
      html='<div class="chaos-board is-camp-studio"><strong>'+(pending.order?'指令草稿':'读信草稿')+'</strong><p style="white-space:pre-wrap">'+escapeText(displayNames(view(here())).draft(pending.preview??pending.line))+'</p>'+b('confirm','追加到输入栏')+b('cancel','取消，保留原输入')+'</div>';
    }
    const v=view(here());
    return ctx.ui.head('指令草稿','',[],'home')+html+(pending?'':document.querySelector('#chat .chaos-hud')?'<div class="chaos-board"><button data-ph-act="app:chaos_tactics">展开正文战术面板</button></div>':screen(sendId)+(v.note?'':'<div class="chaos-board is-camp-studio">'+dispatchBoard(v,epoch,fields)+'</div>'));
  },
  mounted(_ctx,el){
    if(reviewNote(here())||warning||pending)el.querySelector('.chaos-board')?.scrollIntoView({block:'nearest'});
  },
  actions:{switchview(ctx,id){if(restored.has(id)&&currentApp===id)expanded=expanded?'':id},preview,order,local,cancel(ctx){pending=null;if(fromApp)ctx.go(fromApp)},confirm(ctx,token,id){
    const s=here(),p=pending;
    if(!active()||!p||p.token!==token||p.id!==id||!same(s,p.s)||(!p.order&&prepare(s,view(s,true),id)!==p.line)||keyFor(s,p)!==p.key){
      pending=null;note('当前情报或聊天已变化，请重新选择。');return;
    }
    const box=document.querySelector('#send_textarea'),before=box?.value;
    if(p.order&&draft?.after===before&&draft.entries.some(e=>e.order&&e.line!==p.line)){
      pending=null;warning='输入栏已有一条待发送的指令，请先处理。';return;
    }
    const result=appendVisible(box,p.line,generating(),view(s),context(),append);
    if(box&&box.value!==before)draft=trackDraft(draft,before,box.value,{key:p.key,id,order:p.order,line:p.line});
    if(!result.includes('暂不可用'))pending=null;
    note(result);
  }},
  leave(){pending=null;fields={};warning=''}
};
apps.set(sendId,tactics);
function libraryGate(def){
  let manager=false;
  const gate={...def,
    view(ctx){
      if(manager)return def.view(ctx);
      return ctx.ui.head('资料库','',[],'home')+'<div class="chaos-board is-camp-studio"><strong>存档与图鉴管理</strong><p>管理页包含全局记录，可能透露未获知的情报。只想查看角色已知内容，可以返回战术。</p><button data-ph-act="app:chaos_tactics">查看已知情报</button><button data-ph-act="tw:mvk_library:manage">进入存档管理</button></div>';
    },
    actions:{...def.actions,manage(){manager=true}},
    mounted(...args){if(manager)def.mounted?.(...args)},
    leave(){manager=false;def.leave?.()}
  };
  return gate;
}
const api={
  apiVersion:1,project:'chaos',id:'ST-UniPhone-Chaos',version:'0.17.2',
  isCurrentCardInstalled:()=>!!here(),
  getStatus:()=>({mounted:!!active(),mode,error,apps:apps.size,note:active()?reviewNote(here())||view(here()).note:''}),
  getCurrentStat:()=>active()?structuredClone(view(here(),true).UP):{},
  registerExternalApp(def){
    if(!def||!/^[a-zA-Z][\w-]{1,47}$/.test(def.id)||builtins.has(def.id)||def.id===sendId||typeof def.view!=='function')return {ok:false,error:'应用定义无效或编号保留'};
    if(def.id==='mvk_library')def=libraryGate(def);
    const r=runtime()?.registerExternalApp(def)??{ok:true,id:def.id};
    if(r.ok)apps.set(def.id,def);
    return r;
  },
  unregisterExternalApp(id){
    if(id===sendId)return {ok:false};
    const ok=apps.delete(id);
    return runtime()?.unregisterExternalApp(id)??{ok,id};
  },
  listExternalApps:()=>[...apps.values()].map(({id,name,icon,color,pluginId,order,pinToHome,pinToRail})=>({id,name,icon,color,pluginId,order,pinToHome,pinToRail,mounted:!!runtime()?.hasApp(id)})),
  redrawExternalApp:id=>active()&&runtime().redrawExternalApp(id),
  isGenerating:generating,
  togglePhone(forceOpen){if(!active())return false;const sheet=root.__isphSheet;sheet.setSuspended?.(false);const next=forceOpen===undefined?!sheet.isOpen():!!forceOpen;if(next){lastRead=null;root.__isphRender?.()}sheet.settle(next);return next},
  openApp(id){
    if(!active()||!runtime().hasApp(id)||apps.get(id)?.shouldShow?.(stat())===false)return false;
    lastRead=null;root.__isphOpenApp(id);return true;
  },
  openManager(){api.openApp('st')},openBubbleManager(){api.openApp(sendId)}
};

let originalNoticeShown=false;
function noticeOriginalUniPhone(candidate){
  const other=candidate?.api??candidate??W.__twUniPhoneExt;
  if(!other||other===api||other.id!=='tw-uniphone-suite'||originalNoticeShown)return false;
  originalNoticeShown=true;
  const message='检测到原版 UniPhone 已安装。适配版不会自动停用、卸载或修改原版，请在当前角色卡中自行选择使用原版或适配版。';
  if(typeof W.toastr?.warning==='function')W.toastr.warning(message,'UP · 混沌造物',{timeOut:12000,extendedTimeOut:5000,closeButton:true});
  else console.warn('[UP · 混沌造物]',message);
  return true;
}

async function asset(path,hash){
  const r=await fetch(new URL('./payload/'+path,import.meta.url),{cache:'no-cache'});
  if(!r.ok)throw Error(path+' HTTP '+r.status);
  const bytes=await r.arrayBuffer();
  if(hash){
    const sum=await crypto.subtle.digest('SHA-256',bytes);
    if(Array.from(new Uint8Array(sum),x=>x.toString(16).padStart(2,'0')).join('')!==hash)throw Error(path+' 文件校验失败');
  }
  return new TextDecoder().decode(bytes);
}
async function bundle(){
  const m=JSON.parse(await asset('meta.json'));
  if(m.extensionId!=='ST-UniPhone-Chaos'||m.shellApiVersion!==2||m.appCatalog.length!==29)throw Error('项目版本不匹配');
  const ball=await asset('orb.js',m.orbSha256);
  try{
    const get=p=>asset(p,m.projectFiles[p]);
    const [html,...modules]=await Promise.all([asset('phone-shell.html',m.shellSha256),...m.appCatalog.map(async a=>{
      const [js,style]=await Promise.all([get('apps/'+a.id+'.js'),a.hasCss?get('apps/'+a.id+'.css'):'']);
      return {a,js,style};
    })]);
    return {html,modules,m,ball};
  }catch(e){
    console.warn('[混沌造物] 模块不可用，尝试项目整包',e);
    return {html:await asset('phone.html',m.phoneSha256),modules:[],m,ball};
  }
}
function script(code){
  const sc=document.createElement('script');
  sc.textContent=code;root.append(sc);sc.remove();
}
function install({html,modules,m,ball}){
  const tpl=document.createElement('template');
  tpl.innerHTML=html.trim();
  root=tpl.content.querySelector('#is-phone-root');
  const mounted=epoch;
  root.chaos={stat,panel:screen,allow,editor,...mountMedia(session,epoch,()=>mounted===epoch&&active(),()=>view(here()).UP)};
  root.chaos.model=phoneModel(context,W.localStorage,root.chaos.prefix);
  root.chaos.business=id=>economyView(view(here(),true),id,epoch,escapeText);
  root.chaos.readable=(el,id)=>{
    if(id!=='cheat'&&id!=='mvk_library'&&active())readableTree(el,displayNames(view(here())));
  };
  root.chaos.decorate=decorate;root.chaos.sendNative=sendNative;
  root.chaos.native=nativeApps({session,media:root.chaos,context,view:force=>view(here(),force),busy:generating,send:sendNative});
  root.chaos.work=workshop(session,root.chaos.ready,context,()=>W.TavernHelper);
  wireManager(root,api.version);
  const codes=[...root.querySelectorAll('script')].map(s=>{s.remove();return s.textContent});
  document.body.append(root);
  codes.forEach(script);
  const rt=runtime();
  if(rt?.shellApiVersion!==2)throw Error('UP 外壳未初始化');
  for(const {a,js,style} of modules){
    const old=W.__twUniPhoneAppRegister;
    let fn;
    try{
      W.__twUniPhoneAppRegister=(id,meta,run)=>{if(id===a.id&&meta.hash===a.hash)fn=run};
      script(js);
    }finally{if(old)W.__twUniPhoneAppRegister=old;else delete W.__twUniPhoneAppRegister}
    if(!rt.applyAppModule(a.id,fn,style,a))throw Error('加载失败 '+a.id);
  }
  for(const a of m.appCatalog)if(!rt.hasApp(a.id))throw Error('未注册 '+a.id);
  for(const def of apps.values()){
    const result=rt.registerExternalApp(def);
    if(!result.ok){apps.delete(def.id);console.warn('UP 注册失败',def.id,result.error)}
  }
  script(ball);orb=W.__phOrbRuntime;
  mode=modules.length?'modules':'bundle';
  if(!modules.length)note('部分模块不可用，已使用项目版备用整包。');
  emit('mounted');
}
function clearDraft(){
  if(draft){
    const box=document.querySelector('#send_textarea');
    if(!cleanDraft(box,draft)&&box?.value.trim()&&draft.entries.some(e=>e.order||box.value.includes(e.id)))
      note('输入栏可能含有已编辑的旧指令，请核对当前角色。');
    draft=null;
  }
}
const sharePrompt=text=>context()?.setExtensionPrompt?.('chaos-hx',text,0,0,false);
function unmount(){
  if(!busy||!session||session.chat!==here()?.chat||session.avatar!==here()?.avatar)sharePrompt('');
  clearDraft();
  lastRead=null;editor.clear();++epoch;pending=null;fields={};warning='';stamp='';session=null;loading=null;mode='';
  if(!root)return;
  orb?.destroy?.('chaos');orb=null;
  root.__tw?.mounted?.('');
  root.chaos?.native?.dispose();currentApp=expanded=fromApp='';root.chaos?.close();root.__isphDestroy?.();root.remove();root=null;
  emit('unmounted');
}
function stop(){
  if(closed)return;
  closed=true;busy=false;unmount();
  clean.splice(0).forEach(fn=>fn());
  if(W.__twUniPhoneExt===api)delete W.__twUniPhoneExt;
  if(W.__twChaosPhoneExt===api)delete W.__twChaosPhoneExt;
}
function conflict(){
  const other=W.__twUniPhoneExt;
  if(other&&other!==api&&(other.id!=='tw-uniphone-suite'||other.isCurrentCardInstalled?.()!==false))return true;
  return [...document.querySelectorAll('#is-phone-root')].some(n=>n!==root)||W.__phOrbRuntime&&W.__phOrbRuntime!==orb;
}
async function refresh(event){
  if(closed)return;
  const s=here();
  if(session&&!same(session,s))unmount();
  if(!s||conflict()||(root&&!root.isConnected)){
    if(session||root)unmount();
    return;
  }
  if(loading||Date.now()<retry)return;
  if(root){
    const prior=lastRead;
    if(event!=='poll')lastRead=null;
    const display=view(s);
    if(prior===lastRead)return;
    if(draft||pending){
      const now=effective(s),key=e=>e.order?JSON.stringify(display):actionKey(now,e.id);
      if(draft?.entries.some(e=>key(e)!==e.key))clearDraft();
      if(pending&&key(pending)!==pending.key)pending=null;
    }
    const next=JSON.stringify(display);
    if(next!==stamp){stamp=next;root.__isphRender?.()}
    return;
  }
  session=s;const key=++epoch;loading=key;
  try{
    const pkg=await (cache??=bundle());
    if(key!==epoch||closed)return;
    if(!same(s,here())||conflict()){unmount();return}
    install(pkg);error='';
  }catch(e){
    if(key!==epoch)return;
    cache=null;unmount();error=e.message;retry=Date.now()+30000;console.error('[混沌造物]',e);note(error);
  }finally{if(loading===key)loading=null}
}
function start(){
  if(W.__twChaosPhoneExt)return;
  noticeOriginalUniPhone();
  W.__twChaosPhoneExt=api;
  if(!W.__twUniPhoneExt){
    W.__twUniPhoneExt=api;
    const queue=W.__twUniPhoneQueue??=[];
    for(const d of [...queue])if(api.registerExternalApp(d).ok)queue.splice(queue.indexOf(d),1);
  }
  const {eventSource:es,eventTypes:types}=context();
  function on(name,fn){
    if(!name)return;
    es.on(name,fn);clean.push(()=>es.removeListener(name,fn));
  }
  for(const k of ['MESSAGE_SWIPED','MESSAGE_EDITED','MESSAGE_RECEIVED','MESSAGE_DELETED','MESSAGE_SENT'])on(types[k],refresh);
  on(types.CHAT_CHANGED,()=>{busy=false;rejected=null;unmount();refresh()});
  const reviewed=event=>{
    const s=here(),d=event.detail;
    if(!matchesReview(s,d))return;
    if(event.type==='mvk:review-failed'){
      rejected={chatId:s.chat,floor:s.floor,swipe:s.swipe,row:s.row};
      pending=null;
    }else if(reviewNote(s))rejected=null;
    else return;
    root?.__isphRender?.();
  };
  for(const name of ['mvk:review-failed','mvk:review-passed']){
    W.addEventListener(name,reviewed);
    clean.push(()=>W.removeEventListener(name,reviewed));
  }
  on(types.GENERATION_STARTED,(type,opts,dry)=>{
    if(dry)return;
    busy=true;sharePrompt('');
    if(!active()||!['normal','continue',undefined].includes(type)||opts?.quiet_prompt)return;
    const s=here(),v=view(s,true);
    if(!v.note)sharePrompt(notebookPrompt(v,notebook(context(),s)));
  });
  for(const k of ['MESSAGE_SWIPED','MESSAGE_EDITED','MESSAGE_DELETED'])on(types[k],()=>sharePrompt(''));
  for(const k of ['GENERATION_ENDED','GENERATION_STOPPED'])on(types[k],()=>{busy=false;sharePrompt('');refresh()});
  on('mag_variable_update_ended',refresh);
  let ticks=0;
  const timer=setInterval(()=>refresh(++ticks%10===0?'recheck':'poll'),1500);
  W.addEventListener('tw-uniphone:vars-changed',refresh);
  const originalReady=event=>noticeOriginalUniPhone(event.detail);
  W.addEventListener('tw-uniphone:ready',originalReady);
  clean.push(()=>W.removeEventListener('tw-uniphone:vars-changed',refresh),()=>W.removeEventListener('tw-uniphone:ready',originalReady));
  const discover=()=>emit('ready');
  W.addEventListener('tw-uniphone:discover',discover);
  W.addEventListener('tw-uniphone:ready',refresh);
  W.addEventListener('pagehide',stop,{once:true});
  clean.push(()=>clearInterval(timer),()=>W.removeEventListener('tw-uniphone:ready',refresh),()=>W.removeEventListener('tw-uniphone:discover',discover));
  emit('ready');refresh();
}
start();
