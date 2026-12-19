// 可见数据重建确认单。缓存中的摘录只作角色转述，不证明事实。
export function channelIntent(v,op,p){
 const t=v.战术,f=t.传播,actor=v.UP.user.编号,w=t.社交.世界,seq=t.经济.服务.流水+1,now=v.UP.环境.当前时间;
 const fail=reason=>({reason}),clean=x=>typeof x==='string'?x.trim():'';
 if(!f||!actor||!w||!Number.isFinite(now)||!Number.isSafeInteger(seq))return fail('需明确扮演角色与当地时钟。');
 const x={动作:op,操作者:actor,世界:w,流水:seq,凭据:'UP/'+actor+'/'+seq};
 const id=p.编号,txt=clean(p.内容);
 let preview;
 if(['暗帖','暗网回帖','匿名联络','弹幕','转载'].includes(op)){
   const live=op==='弹幕',privateMsg=op==='匿名联络',repost=op==='转载';
   const ref=live?f.直播[id]:repost?t.论坛[id]:f.暗网[id];
   if(!txt||txt.length>2000||/【|<\/?(?:UpdateVariable|JSONPatch)>|\{\{|确认造物报价 /i.test(txt))return fail('请填写有效正文，最多 2000 字。');
   if(live&&ref?.状态!=='直播中'||privateMsg&&!Object.hasOwn(f.同伴,id)||op==='暗网回帖'&&(!ref||ref.私聊)||repost&&!ref?.可评论)return fail('来源、收件人或直播状态已变化。');
   const board=clean(p.平台).normalize('NFKC')||(repost?'综合':'地下见闻');
   const m={类型:live?'弹幕':repost?'论坛':'暗网',名称:op,匿名:true,传闻:!live,世界:w,发出:now,发件人:actor,收件人:privateMsg?id:'公开',内容:txt,社交凭据:x.凭据,阅读:[]};
   if(!live)m.平台=op==='暗网回帖'?ref.板块:privateMsg?'匿名联络':board;
   if(op==='暗网回帖'||live||repost){
     m.引用=id;
     let version=2166136261;
     for(const c of JSON.stringify([ref.标题,ref.内容,ref.时间,ref.平台,ref.署名,ref.性质,ref.主播]))version=Math.imul(version^c.codePointAt(0),16777619);
     m.引用版本=(version>>>0).toString(36);
     if(repost){
       m.原帖=ref.原帖??id;
       if(f.已转载.includes(JSON.stringify([m.原帖,board])))return fail('这条消息已经在该平台转载。');
     }
   }
   if(m.平台?.length>40||/[【\r\n<{}]/.test(m.平台??''))return fail('板块名称最多 40 字。');
   x.消息=m;preview=op+' · '+(privateMsg?'仅发给 '+f.同伴[id]:live?ref.标题:m.平台+' · 匿名公开')+(m.引用?' · 引用 '+id:'')+'\n'+txt;
   return {line:'我确认'+preview.split('\n')[0]+'。\n【社交确认】'+JSON.stringify(x),preview,x};
 }
 if(op==='打赏'){
   const room=f.直播[id],route=room?.收款[p.通路],n=p.数量;
   if(room?.状态!=='直播中'||!route||!Number.isSafeInteger(n)||n<=0||!Number.isSafeInteger(route.可用)||n>route.可用)return fail('请核对直播状态、收款账户和余额。');
   const {可用,...pay}=route;
   Object.assign(x,pay,{编号:id,通路:p.通路,数量:n,场次:room.时间,标题:room.标题,主播:room.主播});
   preview='打赏 '+room.标题+' · '+route.姓名+'（'+route.去向+'） '+n+' '+route.币名+'，从'+route.付款账户+'扣除。';
 }else if(op==='切换法则'){
   const r=f.法则[id];if(!r?.可调)return fail('权限、来源或可用情绪不足。');
   Object.assign(x,{编号:id,开启:!r.开启,消耗:r.消耗,来源:r.来源,对象:r.对象??'',效果:r.效果??''});
   preview=(x.开启?'开启':'关闭')+r.名称+' · '+x.对象+' · '+x.来源+'，消耗 '+r.消耗+' 情绪。';
 }else if(op==='星探建档'){
   const a=p.候选??{},row={};
   for(const key of ['名称','身份','经历','性格','擅长']){
     const val=clean(a[key]);if(!val||val.length>500)return fail('请先补全候选档案。');
     row[key]=val;
   }
   if([v.UP.user,...t.社交.本界角色.map(k=>v.UP.角色档案[k])].some(r=>r.姓名===row.名称&&r.身份===row.身份))return fail('已有同名同身份角色，请先核对档案。');
   x.候选=row;
   preview='采用候选 · '+Object.values(row).join(' / ')+'。先核实世界和身份，再根据经历建档。';
 }else if(op==='摘录'){
   if(!/^clip[0-9a-z]+$/.test(id)||!txt||txt.length>1600||f.已摘录.includes(id))return fail('摘录已处理或内容无效。');
   Object.assign(x,{编号:id,内容:txt});preview='摘录到正文 · 仅作谈话线索，未经证实。\n'+txt;
 }else return fail('未知操作');
 const line='我确认'+preview.replace(/[\r\n]+/g,' ')+'\n【手机确认】'+JSON.stringify(x);
 if(/\{\{|【(?:业务|社交)确认】|<\/?(?:UpdateVariable|JSONPatch)>|确认造物报价 /.test(line)||line.split('【手机确认】').length!==2)return fail('请移除正文中的结算标记。');
 return {line,preview,x};
}

export function channelOrder(v,p){
 const op=p.op??'';
 if(['暗帖','暗网回帖','匿名联络'].includes(op))return channelIntent(v,op,{编号:op==='匿名联络'?p.alias:p.darkRef,平台:p.darkBoard,内容:p.darkText});
 if(op==='转载')return channelIntent(v,op,{编号:p.parent,平台:p.platform,内容:p.socialText});
 if(op==='星探建档'||op==='摘录')return channelIntent(v,op,p);
 if(op.startsWith('法则-'))return channelIntent(v,'切换法则',{编号:op.slice(3)});
 if(op.startsWith('弹幕-')||op.startsWith('打赏-')){
   const [act,id]=op.split('-');
   return channelIntent(v,act,{编号:id,通路:p['route'+id],数量:Number(p['gift'+id]),内容:p['chat'+id]});
 }
}

export function channels(v,id,epoch,esc){
 const f=v.战术.传播;if(!f)return '';
 const btn=(op,label)=>'<button type="button" data-ph-act="tw:chaos_tactics:order:'+epoch+':'+op+'">'+label+'</button>';
 const select=(field,label,list)=>'<label>'+label+'<select data-field="'+field+'"><option value="">请选择</option>'+Object.entries(list).map(([key,x])=>'<option value="'+esc(key)+'">'+esc(x)+'</option>').join('')+'</select></label>';
 const section=(title,body)=>'<section><strong>'+esc(title)+'</strong>'+body+'</section>';
 let html='';
 if(id==='dn'){
   const refs={};
   for(const [key,x] of Object.entries(f.暗网)){
     if(!x.私聊)refs[key]=x.标题+' · '+key;
     html+=section(x.标题,'<small>'+esc(x.私聊||x.板块)+' · '+esc(x.署名)+' · '+esc(key)+'</small><p>'+esc(x.内容)+'</p>');
   }
   html=section('匿名渠道','<label>板块<input type="text" data-field="darkBoard" placeholder="地下见闻"></label><label>正文<textarea rows="3" data-field="darkText"></textarea></label>'+btn('暗帖','预览匿名发帖')+
     (Object.keys(refs).length?select('darkRef','回帖目标',refs)+btn('暗网回帖','预览回帖'):'')+
     (Object.keys(f.同伴).length?select('alias','匿名联系人',f.同伴)+btn('匿名联络','预览匿名私信'):'<p>暂无匿名联系人</p>'))+html;
   html+=section('悬赏委托',Object.values(f.委托).map(x=>'<p>'+esc(x.标题)+' · '+esc(x.目标)+' · '+esc(x.状态)+'</p>').join('')+'<button data-ph-act="app:quests">前往任务核对和领奖</button>');
 }
 if(id==='zb'){
   for(const [key,x] of Object.entries(f.直播)){
     let body='<small>'+esc(x.主播)+' · '+esc(x.状态)+'</small><p>'+esc(x.内容)+'</p>'+x.弹幕.map(y=>'<p>'+esc(y.署名)+'　'+esc(y.内容)+'</p>').join('');
     if(x.状态==='直播中'){
       body+='<label>弹幕<input data-field="chat'+key+'" type="text"></label>'+btn('弹幕-'+key,'预览弹幕');
       const routes=Object.fromEntries(Object.entries(x.收款).map(([k,a])=>[k,a.付款账户+' · '+a.币名+' · 可用 '+a.可用]));
       if(Object.keys(routes).length)body+=select('route'+key,'打赏账户',routes)+'<label>金额<input type="number" data-field="gift'+key+'" min="1" step="1"></label>'+btn('打赏-'+key,'预览打赏');
     }
     html+=section(x.标题,body);
   }
   if(!html)html=section('直播','尚未获知直播间。');
   html+=section('打赏记录',f.记录.filter(r=>r.动作==='打赏').map(r=>'<p>'+esc(r.编号)+' · '+esc(r.数量)+' '+esc(r.币种)+'</p>').join('')||'暂无打赏。观看与打赏不会自动增加情绪。');
 }
 if(id==='ep'){
   for(const [key,x] of Object.entries(f.法则))html+=section(x.名称+' · '+(x.开启?'已开启':'已关闭'),'<p>'+esc(x.效果)+'</p><p>来源 '+esc(x.来源??'待查')+' · 适用 '+esc(x.对象??'待查')+'</p><small>切换消耗 '+esc(x.消耗??'待定')+' 情绪</small>'+(x.可调?btn('法则-'+key,x.开启?'预览关闭':'预览开启'):'<p>当前不可操作</p>'));
   if(!html)html=section('法则盘','当前没有已知的可切换法则。');
 }
 return html?'<div class="chaos-board chaos-orders is-camp-studio">'+html+'</div>':'';
}
