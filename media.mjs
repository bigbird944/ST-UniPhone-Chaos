import {createThomasMediaService} from './media-core.mjs';

export function mediaScope(s){
  return s?.avatar&&s.chat&&s.actor ? JSON.stringify([s.avatar,s.chat,s.actor,s.pov??'']) : '';
}
export function roleLabel(up,id){
  const role=up?.user?.编号===id?up.user:up?.角色档案?.[id];
  if(!role?.姓名)return '未知角色';
  const names={...up.角色档案,[up.user?.编号]:up.user};
  const ids=Object.keys(names).filter(k=>names[k]?.姓名===role.姓名).sort();
  if(ids.length<2)return role.姓名;
  const job=role.身份;
  return role.姓名+' · '+(job&&ids.filter(k=>names[k].身份===job).length===1?job:'同名 '+(ids.indexOf(id)+1));
}
export function canBind(up,id){
  return /^char\d+$/.test(id)&&(id===up?.user?.编号||Object.hasOwn(up?.角色档案??{},id));
}
function fileStore(name){
  let opening;
  function open(){
    if(!opening)opening=new Promise((resolve,reject)=>{
      const req=indexedDB.open(name,1);
      req.onupgradeneeded=()=>req.result.createObjectStore('images');
      req.onsuccess=()=>{
        const db=req.result;
        db.onversionchange=()=>{db.close();opening=null};
        resolve(db);
      };
      req.onerror=()=>{opening=null;reject(req.error)};
    });
    return opening;
  }
  async function transaction(op,key,value){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('images',op==='get'?'readonly':'readwrite'),store=tx.objectStore('images');
      const req=op==='put'?store.put(value,key):store[op](key);
      tx.oncomplete=()=>resolve(op==='get'?req.result??null:true);
      tx.onabort=()=>reject(tx.error??new Error('本机图片存取失败'));
    });
  }
  return {get:key=>transaction('get',key),put:(key,v)=>transaction('put',key,v),remove:key=>transaction('delete',key),
    close(){opening?.then(db=>db.close(),()=>{});opening=null}};
}
function delay(ms,signal){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve()},ms);
    function abort(){clearTimeout(timer);reject(new Error('已取消图片请求'))}
    signal.addEventListener('abort',abort,{once:true});
    if(signal.aborted)abort();
  });
}
export function mountMedia(s,epoch,current,projection,storage=localStorage,files=fileStore('chaos.images.v1.'+mediaScope(s))){
  const scope=mediaScope(s),prefix='chaos.device.v1.'+(scope||'pending')+'.';
  let closed=false;
  const ready=()=>!!scope&&!closed&&current()&&projection()?.user?.编号===s.actor;
  const visible=id=>ready()&&canBind(projection(),id);
  function check(){if(!ready())throw Error('聊天、楼层或视角已变化，请重新打开相册。')}
  function readIndex(k){check();return JSON.parse(storage.getItem(prefix+k)??'null')}
  function writeIndex(k,value){check();storage.setItem(prefix+k,JSON.stringify(value))}
  const api=createThomasMediaService({
    identity(){check();return {ownerId:scope,chatId:s.chat,epoch}},
    readIndex,writeIndex,visible,legacy:()=>({}),...files,
    now:Date.now,crypto:globalThis.crypto,random:()=>crypto.randomUUID(),delay,
    createURL:b=>URL.createObjectURL(b),revokeURL:url=>URL.revokeObjectURL(url),
    getLast(){try{return storage.getItem(prefix+'last')}catch{return 0}},
    setLast:t=>storage.setItem(prefix+'last',String(t))
  });
  const {renameRole,read,...media}=api;
  return {prefix,ready,scope:()=>ready()?scope:'',media,visible,label:id=>roleLabel(projection(),id),
    albumRead:k=>k==='kdn_images_v1'&&ready()?{value:readIndex(k)}:null,
    albumWrite(k,value){if(k!=='kdn_images_v1')throw Error('仅能写入本机相册');writeIndex(k,value);return true},
    fileRead:key=>{check();return files.get(key)},
    fileDelete:key=>files.remove(key),
    close(){closed=true;api.destroy();files.close()}
  };
}
