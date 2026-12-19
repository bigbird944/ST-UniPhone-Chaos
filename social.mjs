// 手机预览和卡内核对只使用当前角色已经获得的消息。
export function socialIntent(v,op,p){
  const actor=v.UP.user.编号,t=v.战术,world=t.社交?.世界,time=v.UP.环境.当前时间;
  const seq=t.经济.服务.流水+1,fail=reason=>({reason});
  const publicPost=op==='发帖'||op==='评论',reply=op==='评论',relay=op==='转述';
  if(!['发帖','评论','私信','转述'].includes(op)||!actor||!world||!Number.isFinite(time)||!Number.isSafeInteger(seq))return fail('请先核实身份和当地时间。');
  const str=x=>typeof x==='string'?x.trim():'';
  const content=str(p.words),person=p.person,source=p.mail;
  const ref=reply?t.论坛?.[source]:relay?t.社交.可转述[source]:null;
  if(reply&&!ref?.可评论||relay&&!ref)return fail('请重新选择已知的原帖或消息。');
  if(!publicPost&&(!Object.hasOwn(v.UP.角色档案,person)||person===actor))return fail('请选择已知的收件人。');
  const platform=reply?ref.平台??'综合':str(p.platform)||'综合';
  const title=reply?'评论':publicPost?str(p.title):op;
  if(!content||content.length>2000||!title||title.length>80||platform.length>40||/[\r\n]/.test(title+platform))return fail('请填写标题与正文。标题最多 80 字，平台最多 40 字，正文最多 2000 字。');
  if(/【(?:业务|手机|社交)确认】|确认造物报价 |<\/?(?:UpdateVariable|JSONPatch)>/i.test(content+title+platform))return fail('正文含有结算标记，请用普通文字描述。');
  const msg={名称:title,类型:publicPost?'论坛':op,发件人:actor,收件人:publicPost?'公开':person,
    发出:time,世界:world,内容:content,社交凭据:'SOC/'+actor+'/'+seq};
  if(publicPost){
    msg.平台=platform;msg.匿名=p.anonymous===true;
    if(!msg.匿名)msg.署名=v.UP.user.姓名??actor;
    msg.传闻=p.rumor===true||ref?.性质==='传闻';
    msg.阅读=[];
  }
  if(relay||reply){
    msg.引用=source;
    let h=2166136261;
    for(const c of JSON.stringify([ref.标题,ref.内容,ref.时间,ref.平台,ref.署名,ref.性质]))h=Math.imul(h^c.charCodeAt(0),16777619);
    msg.引用版本=(h>>>0).toString(36);
    if(relay)msg.传闻=true;
  }
  const audience=publicPost?platform+' · 公开，按实际阅读记录知情者 · '+(msg.匿名?'匿名':'署名 '+msg.署名):
    '仅发给 '+(v.UP.角色档案[person].姓名??'联系人')+'（'+person+'），送达与阅读另记';
  const x={动作:op,流水:seq,消息:msg};
  const heading='我确认'+op+'，'+audience+(msg.引用?'。引用 '+source:'')+'。';
  return {x,line:heading+'\n【社交确认】'+JSON.stringify(x),preview:heading+'\n'+(publicPost?title+(msg.传闻?' · 传闻':'')+'\n':'')+content};
}

export function socialOrder(v,p){
  const op=p.op;
  if(op==='转述')return socialIntent(v,op,p);
  if(!['发帖','评论','私信','私下转述'].includes(op))return;
  const action=op==='私下转述'?'转述':op;
  return socialIntent(v,action,{person:p.recipient,mail:op==='评论'?p.parent:p.sourceMail,
    words:p.socialText,title:p.subject,platform:p.platform,anonymous:p.anonymous,rumor:p.rumor});
}

export function composer(v,id,epoch,esc){
  if(!['fm','hx','news'].includes(id)||!v.战术.社交)return '';
  const button=(label,op)=>'<button type="button" data-ph-act="tw:chaos_tactics:order:'+epoch+':'+op+'">'+label+'</button>';
  const select=(field,label,rows)=>'<label>'+label+'<select data-field="'+field+'"><option value="">请选择</option>'+
    Object.entries(rows).map(([key,row])=>'<option value="'+esc(key)+'">'+esc((row.标题??row.姓名??row.名称??'记录')+' · '+key)+'</option>').join('')+'</select></label>';
  const input=(name,title,n)=>'<label>'+title+'<input type="text" data-field="'+name+'" maxlength="'+n+'"></label>';
  const content='<label>正文<textarea rows="4" maxlength="2000" data-field="socialText" placeholder="只发送你在这里写下的话"></textarea></label>';
  const summary=id==='fm'?'发帖或评论':id==='hx'?'写私信或转述':'私下转述新闻';
  let body;
  if(id==='fm'){
    const posts=Object.fromEntries(Object.entries(v.战术.论坛).filter(([,r])=>r.可评论));
    body=input('platform','发帖平台（留空为综合）',40)+input('subject','新帖标题',80)+content+
      '<label><input type="checkbox" data-field="anonymous"> 匿名发表</label><label><input type="checkbox" data-field="rumor"> 标为传闻</label>'+
      button('预览发帖','发帖')+(Object.keys(posts).length?'<hr>'+select('parent','评论原帖（沿用原平台，只发正文）',posts)+button('预览评论','评论')+button('匿名转载到所填平台','转载'):'');
  }else{
    const refs=id==='news'?v.UP.舆论新闻.新闻流:v.战术.社交.可转述;
    body=select('recipient','收件人',v.UP.角色档案)+content+(id==='hx'?button('预览私信','私信'):'')+
      (Object.keys(refs).length?select('sourceMail','转述依据（不附原文）',refs)+button('预览转述','私下转述'):'');
  }
  return '<div class="chaos-board is-camp-studio"><section class="chaos-orders"><details><summary>'+summary+'</summary>'+body+'</details></section></div>';
}
