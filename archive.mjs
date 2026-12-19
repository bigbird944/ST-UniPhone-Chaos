import {same} from './bridge.mjs';

export const collections=['世界','地点','角色','图鉴','实物','载具','据点','群组','势力','空间连接','关系','特殊存在','配方','事项','事件','消息'];
// 只合并当前分支已移出对象的最新记录。所有返回值都不持有仓库的引用。
export function archive(s,api,valid,admin=false){
  const local=s.data,empty={data:local,stored:[],ready:false};
  if(!local||!api?.offstage||!api.browse||!valid())return empty;
  try{
    const use=admin?collections:collections.filter(k=>k!=='关系');
    const candidates=api.offstage({collections:use,floor:s.floor});
    if(candidates.status!=='ok')return empty;
    const allowed=new Map(candidates.rows.filter(r=>use.includes(r.collection)&&!Object.hasOwn(local[r.collection]??{},r.id)).map(r=>[r.id,r]));
    const rows=api.browse({chat:s.chat,floor:s.floor,valid,allow:[...allowed.keys()],format:()=>'',project:(table,id,x)=>allowed.get(id)?.collection===table?x:null});
    const data={...local},stored=[];
    for(const row of rows){
      const {table,id}=row,meta=allowed.get(id);
      if(!meta||meta.collection!==table||row.floors[0]!==meta.floor)continue;
      const value=row.at(meta.floor);
      if(!value)continue;
      if(data[table]===local[table])data[table]={...local[table]};
      data[table][id]=value;
      stored.push({...meta,value});
    }
    if(!valid()||!rows.valid())return empty;
    return {data,stored,ready:true};
  }catch{return empty}
}
export function validated(data,parse){
  if(!parse)throw Error('请启用配套卡内变量脚本');
  const result=parse(data);
  // 不允许结构解析器静默吞掉玩家编辑的字段。对象键顺序不参与比较。
  if(!equalValue(data,result))throw Error('存在未识别字段或缺少必需栏目，请核对后再保存。');
  return result;
}
export function editable(session,current,baseline){
  return same(session,current)&&JSON.stringify(current.data)===baseline;
}
export function actionKey(s,id){
  return JSON.stringify([s.actor,s.data?.消息?.[id]??null]);
}
export function cleanDraft(box,record){
  if(!box||!record)return;
  if(box.value===record.after){
    box.value=record.before;box.dispatchEvent(new Event('input',{bubbles:true}));return true;
  }
  return false;
}

export const equalValue=(a,b)=>a===b||a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&
    Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equalValue(a[k],b[k]));
export function trackDraft(previous,before,after,entry){
  const chain=previous?.after===before?previous:{before,entries:[]};
  return {before:chain.before,after,entries:[...chain.entries,entry]};
}
