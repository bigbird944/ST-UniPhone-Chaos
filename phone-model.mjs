// 只记连接配置的编号。模型、密钥和服务地址仍由酒馆管理。
export function phoneModel(context,storage,prefix){
 const key=prefix+'hx.profile';
 const profiles=()=>context().extensionSettings?.connectionManager?.profiles?.filter(p=>p?.id&&p?.name)??[];
 const selected=()=>storage.getItem(key)||'';
 function current(){
   const id=selected();
   if(!id)return null;
   const profile=profiles().find(p=>p.id===id);
   if(!profile)throw Error('已选的手机模型配置不存在，请在设置中重新选择');
   return profile;
 }
 function save(id){
   if(id==='')storage.removeItem(key);
   else if(profiles().some(p=>p.id===id))storage.setItem(key,id);
   else throw Error('请选择可用的连接配置');
 }
 function options(){
   const id=selected(),list=profiles().map(p=>({id:p.id,name:p.name+(p.model?' · '+p.model:'')}));
   if(id&&!list.some(p=>p.id===id))list.unshift({id,name:'原配置已删除，请重新选择'});
   return [{id:'',name:'跟随酒馆当前模型'},...list].map(p=>({...p,selected:p.id===id}));
 }
 async function generate(args){
   const c=context(),profile=current(),service=c.ConnectionManagerRequestService;
   if(profile?!service?.sendRequest:!c.generateRaw)throw Error('酒馆当前无法使用所选模型，请检查连接配置');
   try{
     if(!profile)return await c.generateRaw(args);
     const messages=[{role:'system',content:args.systemPrompt},...(Array.isArray(args.prompt)?args.prompt:[{role:'user',content:args.prompt}])];
     const result=await service.sendRequest(profile.id,messages,args.responseLength,
       {stream:false,extractData:true,includePreset:false,includeInstruct:false,...(args.signal?{signal:args.signal}:{})});
     return result.content;
   }catch{throw Error('模型回复失败，原会话已保留')}
 }
 return {options,save,generate,selected};
}
