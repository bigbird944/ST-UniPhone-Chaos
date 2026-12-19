// 工坊与 DIY 共用一个聊天世界书。只管理本次明确登记的包，保留其他来源。
const source='chaos.up.v1';
const ownerOf=s=>JSON.stringify([s.avatar,s.chat]);
const copy=x=>JSON.parse(JSON.stringify(x));
let queue=Promise.resolve();
// 酒馆助手回读的世界书附加选项。省略默认值，保留非默认值用于手改保护。
const hostDefaults={
  addMemo:true,matchPersonaDescription:false,matchCharacterDescription:false,
  matchCharacterPersonality:false,matchCharacterDepthPrompt:false,matchScenario:false,matchCreatorNotes:false,
  group:'',groupOverride:false,groupWeight:100,useGroupScoring:null,automationId:'',
  ignoreBudget:false,outletName:'',triggers:[],characterFilter:{isExclude:false,names:[],tags:[]}
};
const ordered=x=>Array.isArray(x)?x.map(ordered):x&&typeof x==='object'?
  Object.fromEntries(Object.keys(x).sort().map(k=>[k,ordered(x[k])])):x;
// 酒馆回读会补齐默认值，并重排对象键。数组次序仍有意义。
const signature=e=>{
  const p=e.position,r=e.recursion,f=e.effect,s=e.strategy;
  const fields=[e.uid,e.name,e.content,e.enabled,
    p?.type,p?.role,p?.depth,p?.order,e.probability??100,
    f?.sticky,f?.cooldown,f?.delay,r?.prevent_incoming??false,r?.prevent_outgoing??false,r?.delay_until,
    e.caseSensitive??false,e.matchWholeWords??false,s?.type,s?.keys??[],s?.keys_secondary?.logic,
    s?.keys_secondary?.keys??[],s?.scan_depth];
  for(const [name,initial] of Object.entries(hostDefaults)){
    if(!Object.hasOwn(e,name))continue;
    const value=ordered(e[name]);
    if(JSON.stringify(value)!==JSON.stringify(ordered(initial)))fields.push([name,value]);
  }
  return JSON.stringify(fields);
};
function matches(list,owner,kind,receipts){
  const actual=list.filter(e=>{
    const t=e.extra?.chaos;
    return t?.source===source&&t.owner===owner&&t.kind===kind;
  });
  return actual.length===receipts.length&&receipts.every(r=>actual.some(e=>e.extra.chaos.key===r.key&&signature(e)===r.sig));
}
export function reconcile(list,rows,owner,kind,prior){
  const kept=[],known=new Map(),receipts=new Map(prior.map(r=>[r.key,r]));
  let max=0;
  for(const e of list){
    max=Math.max(max,Number(e.uid)||0);
    const tag=e.extra?.chaos,rec=receipts.get(tag?.key);
    if(tag?.source!==source||tag.owner!==owner||tag.kind!==kind||!rec){kept.push(e);continue}
    if(rec.sig!==signature(e)||known.has(tag.key))throw Error('已安装条目被改动，请先核对世界书。');
    known.set(tag.key,e);
  }
  const seen=new Set(),added=[];
  for(const row of rows){
    const key=kind==='work'?row.extra.key:kind==='scout'?row.extra.id:JSON.stringify([row.extra.modId,row.extra.entryId]);
    if(!key||seen.has(key))throw Error('包内条目编号重复或为空');
    if(kept.some(e=>e.extra?.chaos?.owner===owner&&e.extra.chaos.kind===kind&&e.extra.chaos.key===key))throw Error('已管理条目缺少稳定来源标记，请核对世界书。');
    seen.add(key);
    const prev=known.get(key);
    added.push({...prev,...row,uid:prev?.uid??++max,extra:{...prev?.extra,...row.extra,chaos:{source,owner,kind,key}}});
  }
  return {list:kept.concat(added),receipts:added.map(e=>({key:e.extra.chaos.key,sig:signature(e)}))};
}
export function workshop(s,ready,context,helper){
  const owner=ownerOf(s);
  function check(){if(!ready())throw Error('当前聊天或视角已变化，请重开工坊。')}
  function state(){
    check();
    const x=context().chatMetadata?.chaos_workshop;
    return x?.owner===owner?copy(x):{owner};
  }
  function update(patch){
    const c=context(),next={...state(),...copy(patch)};
    if(!c.chatMetadata||typeof c.saveMetadataDebounced!=='function')throw Error('聊天附加数据不可用');
    c.chatMetadata.chaos_workshop=next;c.saveMetadataDebounced();
  }
  function device(){
    const key='chaos.diy.device.v1';
    if(!localStorage.getItem(key))localStorage.setItem(key,crypto.randomUUID());
    return localStorage.getItem(key);
  }
  async function sync(kind,rows,changed){
    const data=state(),prior=data[kind]??[];
    if(kind==='diy'&&prior.length&&data.diyDevice!==device())throw Error('此聊天的 DIY 世界书由另一浏览器维护，已保留原条目。');
    if(!rows.length&&!prior.length)return {ok:true,count:0};
    const api=helper();
    if(!api?.getChatWorldbookName||!api.updateWorldbookWith||!api.getWorldbook)throw Error('请启用酒馆助手的世界书接口');
    const name=()=>api.getChatWorldbookName('current');
    let book=await name();check();
    if(!book&&!data.book){
      const wanted='通用手机 · '+crypto.randomUUID();
      await api.getOrCreateChatWorldbook('current',wanted);check();
      book=await name();check();
      if(book!==wanted)throw Error('世界书创建未确认，请检查绑定。');
      update({book});
    }else if(!book||book!==data.book)throw Error('当前聊天绑定了其他世界书，未改动。');
    let result;
    if(await name()!==book)throw Error('世界书已切换');
    check();
    await api.updateWorldbookWith(book,list=>{
      check();
      if(kind==='scout'){
        const selected=new Set(changed??rows.map(r=>r.extra.id));
        if(rows.some(r=>!selected.has(r.extra.id)))throw Error('星探同步范围不一致');
        const untouched=prior.filter(r=>!selected.has(r.key));
        if(!matches(list,owner,kind,prior))throw Error('星探条目已变化，先重新核对世界书。');
        result=reconcile(list,rows,owner,kind,prior.filter(r=>selected.has(r.key)));
        result.receipts.push(...untouched);
      }else result=reconcile(list,rows,owner,kind,prior);
      return result.list;
    },{render:'debounced'});
    check();
    const back=await api.getWorldbook(book);check();
    if(!result||!matches(back,owner,kind,result.receipts)||
      prior.some(r=>!result.receipts.some(x=>x.key===r.key)&&back.some(e=>signature(e)===r.sig)))throw Error('世界书回读不一致，请手动核对。');
    update({[kind]:result.receipts,...(kind==='diy'?{diyDevice:device()}:{})});
    return {ok:true,count:rows.length,book};
  }
  return {owner,
    read:()=>ready()?{value:state().store}:null,
    write:store=>{update({store});return true},
    owns:book=>ready()&&!!book&&book===state().book,
    verified(list,rows){
      const prior=state().work??[];
      if(!matches(list,owner,'work',prior)||rows.length!==prior.length)return false;
      try{return matches(list,owner,'work',reconcile(list,rows,owner,'work',prior).receipts)}
      catch{return false}
    },
    sync(kind,items,ids){
      if(!['work','diy','scout'].includes(kind))throw Error('未知来源');
      const rows=copy(items);
      const changed=ids?.slice();
      const result=queue.then(()=>sync(kind,rows,changed));
      queue=result.catch(()=>{});
      return result;
    }
  };
}
