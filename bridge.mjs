export function locate(c){
  const card=c?.characters?.[c.characterId],ext=card?.data?.extensions;
  if(c?.groupId!=null||ext?.chaos_phone?.project!=='chaos'||ext.chaos_phone.version!==1)return null;
  const chat=c.getCurrentChatId?.()??c.chatId, floor=c.chat.length-1,row=c.chat[floor];
  const swipe=row?.swipe_id??0;
  const data=Number.isInteger(swipe)&&swipe>=0?row?.variables?.[swipe]?.stat_data:undefined;
  return {chat,mes:row?.mes,date:row?.send_date,reply:row?.swipe_info?.[swipe]?.extra?.mvk_archive_id,avatar:card.avatar,floor,row,swipe,data,actor:data?.运行?.当前扮演,pov:data?.运行?.当前视角};
}
export const same=(a,b)=>!!a&&!!b&&['chat','avatar','floor','row','mes','date','reply','swipe','actor','pov'].every(k=>a[k]===b[k]);
export function snapshot(s,reader,helper){
  const empty=note=>({UP:{},战术:{},未读:{},note});
  if(!s?.chat||!s.row)return empty('等待聊天载入');
  if(!helper||typeof reader!=='function')return empty('等待酒馆助手及本卡脚本，请检查是否已启用。');
  if(!s.data)return empty('当前回复还没有变量，请完成开场或等待更新。');
  if(s.pov&&s.pov!==s.actor)return empty('当前为旁观视角。切回扮演者视角后可查看私人手机。');
  if(!s.actor||!Object.hasOwn(s.data.角色??{},s.actor))return empty('尚未指定扮演角色，请先完成开场。');
  try{
    const {UP,战术,未读}=reader(s.data);
    if(!UP||UP.user?.编号!==s.actor||!战术?.报告)throw Error();
    return {UP,战术,未读:未读??{},note:''};
  }catch{return empty('当前回复的数据无法读取。')}
}
export function prepare(s,view,id){
  if(!view.note&&Object.hasOwn(view.未读,id)&&/^char\d+$/.test(s.actor))
    return '我（'+s.actor+'）尝试阅读已送达的信件 '+id+'，以信件发出时的内容为准。';
  return '';
}
export function append(box,line,busy){
  if(busy||!box||box.disabled||box.readOnly)return '输入暂不可用，请稍后重试。';
  if(!line)return '情报已变化，请重新查看。';
  if(('\n'+box.value.replaceAll('\r\n','\n')+'\n').includes('\n'+line+'\n'))return '输入栏里已经有这条草稿。';
  const standalone=/确认造物报价 |【(?:手机|业务|社交)确认】|【手机申请】/;
  if(box.value.trim()&&(standalone.test(line)||standalone.test(box.value)))return '输入暂不可用，这条指令需单独发送，请先处理原输入。';
  box.value+=(box.value&&!box.value.endsWith('\n')?'\n':'')+line;
  box.dispatchEvent(new Event('input',{bubbles:true}));
  return '已追加到输入栏，尚未发送。';
}
const esc=v=>String(v??'').replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';');
const block=(title,body)=>'<section><strong>'+esc(title)+'</strong><div>'+body+'</div></section>';
function list(items){
  return Object.entries(items??{}).map(([k,v])=>{
    const fields=Object.entries(v).filter(([field,x])=>!['可改装','编号','uid','UID'].includes(field)&&x!=null&&typeof x!=='object');
    return '<article>'+fields.map(([label,x])=>esc(label)+' '+esc(x)).join(' · ')+'</article>';
  }).join('')||'暂无可见记录';
}
export const css='.chaos-board{padding:12px 14px 36px;line-height:1.55;font-size:14px;overflow-wrap:anywhere}.chaos-board section{margin:12px 0;padding:12px;border-radius:15px;background:color-mix(in srgb,currentColor 6%,transparent)}.chaos-board strong{display:block;margin-bottom:5px;font-size:16px}.chaos-board small{opacity:.78}.chaos-board article+article{margin-top:10px}.chaos-board button{display:block;border:0;border-radius:10px;padding:10px 14px;margin-top:8px;background:#176652;color:white;cursor:pointer;font:inherit}'.replaceAll('.chaos-board','#is-phone-root .chaos-board')+'#is-phone-root .chaos-board section{padding:14px 16px;margin:12px 0}#is-phone-root .chaos-board small{font-size:12px;letter-spacing:.3px}#is-phone-root [data-chaos-editor] :is(select,textarea,input:not([type=checkbox])){display:block;width:100%;padding:10px;background:color-mix(in srgb,currentColor 7%,transparent);color:inherit;border:1px solid #7b899a;border-radius:9px;box-sizing:border-box;margin:10px 0;font:inherit}#is-phone-root [data-chaos-editor] textarea{min-height:190px;font-family:monospace;user-select:text;resize:vertical;white-space:pre-wrap}#is-phone-root [data-chaos-editor] summary{cursor:pointer;padding:8px 0;font-weight:bold}#is-phone-root [data-chaos-editor] label{display:block;overflow-wrap:anywhere}#is-phone-root [data-chaos-editor] option{color:#172539;background:white}#is-phone-root [data-chaos-editor] button[hidden]{display:none}#is-phone-root [data-chaos-editor] p{margin:8px 0}';
export function panel(v,id,action,archive){
  const u=v.UP,t=v.战术;
  const maps={me:{角色:u.user},ch:u.角色档案,zc:u.资产库?.物品,home:t.据点,vehicle:t.载具,dz:u.配方,mk:{},
    bd:t.编制,memory:u.近期事件,news:u.舆论新闻?.新闻流,quests:u.系统?.任务,world:{当前:u.环境,演化:u.世界演化}};
  let html='';
  if(!v.note&&['ep','dn','zb','nr','mk','shop','summon','wardrobe'].includes(id))return '';
  if(id==='st')html=block('混沌造物 · 0.17.1','日常页面只展示已知信息。金手指应用可主动进入全量编辑。'+(archive?'资料库已注册，可在独立应用管理存档和图鉴。':'未检测到资料库入口。')+'剧情指令需手动发送。');
  else if(v.note)html=block('当前状态',esc(v.note));
  else if(id==='chaos_tactics'||id==='hx'){
    if(id==='chaos_tactics')html=block(t.个人.姓名,esc(u.环境.当前位置??'地点未知'));
    const letters=Object.entries(v.未读).map(([k,m])=>'<article>'+esc(k)+' · 送达 '+esc(m.送达)+
      '<button type="button" data-ph-act="'+esc(action(k))+'">预览读信草稿</button></article>').join('');
    html+=block('已送达 · 未读',letters||'没有未读信件')+block('已知报告 · 发送时的记录',list(t.报告));
    if(id==='chaos_tactics')html+=block('小队',list(Object.fromEntries(Object.entries(t.编制).filter(([,v])=>v.类型==='小队'))))+block('军团与其他编制',list(Object.fromEntries(Object.entries(t.编制).filter(([,v])=>v.类型!=='小队'))))+block('势力',list(t.势力));
  }else if(id==='news'||id==='fm'){
    const stream=id==='fm'?t.论坛:u.舆论新闻?.新闻流;
    const rows=Object.entries(stream??{}).sort((a,b)=>b[1].时间-a[1].时间);
    html=block(id==='fm'?'论坛 · 当前世界':'新闻 · 当前世界','只显示已经获知的内容。转述与传闻保留原说法。');
    for(const [key,m] of rows){
      html+=block(m.标题,'<small>'+[m.平台,m.性质,m.署名,m.回复原帖?'回复 '+m.回复原帖:'','获知 '+m.时间].filter(Boolean).map(esc).join(' · ')+'</small><p style="white-space:pre-wrap">'+esc(m.内容)+'</p>');
    }
    if(!rows.length)html+=block('暂无可见记录','尚未收到本地消息。');
    html+='<button data-ph-act="app:hx">查看幽讯</button>';
  }else if(id==='zc'&&t.行装)html='';
  else if(Object.hasOwn(maps,id))html=block('当前可见 · 只读',list(maps[id]));
  else html=block('等待适配','应用已保留，本版尚未开放操作。');
  if(!v.note){
    if(id==='world')html+=block('已知世界',list(t.世界))+block('已知通道',list(t.通道));
    if(id==='rules')html=block('所在世界',list(u.规则变化?.世界变化))+block('当前地点',list(u.规则变化?.局部变化));
    if(id==='vehicle')for(const [k,r] of Object.entries(t.载具??{}))if(r.改装.length)html+=block(k+' · 改装',list(r.改装));
    if(id==='me'&&t.造物)html+=block('混沌造物','情绪储备 '+esc(t.造物.余额??'待核实')+' · 进入战术页询价');
    if(id==='home'||id==='zc')for(const [k,r] of Object.entries(t.调度?.仓库??{}))html+=block(k+' · 已知库存（调拨需授权）',list(r.库存));
  }
  if(!v.note&&['me','world','rules','home','vehicle','quests','hx','bd','zc','ch','memory','st'].includes(id)){
    if(id==='zc'&&t.调度)html+=block('已知仓储',list(t.调度.势力));
    if(id==='bd'&&t.调度)html+=block('已知占用与进度',list(t.调度.任务));
    html+='<button data-ph-act="app:chaos_tactics">前往战术调度</button>';
  }
  return '<div class="chaos-board is-camp-studio">'+html+'</div>';
}
