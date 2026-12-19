import {archive,validated,editable,equalValue} from './archive.mjs';
import {same} from './bridge.mjs';

export function makeEditor({here,busy,refresh,context}){
  let form=null,undo=null,writing=false,latest;
  const pretty=v=>JSON.stringify(v,null,2);
  const check=s=>same(s,here());
  const current=s=>archive(s,window.MvuArchive,()=>check(s),true);
  function open(){
    const s=here();
    if(!s?.data||!window.readChaosPhone?.validate)throw Error('请先加载项目联调卡与变量脚本。');
    const a=current(s);
    if(!a.ready)throw Error('资料库未就绪，请检查项目配套资料库及当前回复。');
    form={s,baseline:JSON.stringify(s.data),base:structuredClone(s.data),stored:a.stored,key:'',text:pretty(s.data)};
  }
  function preview(f){
    if(!editable(f.s,here(),f.baseline))throw Error('楼层、回复或变量已变化，退出后重新读取。');
    const v=JSON.parse(f.text);
    let next=structuredClone(f.base);
    if(f.record){
      const r=f.record;
      next[r.collection][r.id]=v;
    }else if(f.key)next[f.key]=v;
    else next=v;
    const parsed=validated(next,window.readChaosPhone?.validate);
    const keys=Object.keys(parsed).filter(k=>!equalValue(parsed[k],f.base[k]));
    if(!keys.length)throw Error('没有变化。');
    return {parsed,keys};
  }
  async function save(f){
    if(writing||busy()||form!==f||!f.plan)throw Error('正在生成或编辑已失效。');
    const s=here(),a=current(s);
    if(!a.ready)throw Error('资料库不可用，未写入。');
    if(f.record&&JSON.stringify(a.stored.find(x=>x.id===f.record.id))!==JSON.stringify(f.record))throw Error('归档对象已变化，请重新读取。');
    const {parsed,keys}=preview(f);
    if(JSON.stringify(parsed)!==f.plan)throw Error('预览已变化，请重新确认。');
    const opt={type:'message',message_id:s.floor},api=window.Mvu;
    const prior=api.getMvuData(opt);
    if(!editable(s,here(),f.baseline)||JSON.stringify(prior?.stat_data)!==f.baseline)throw Error('当前回复与预览不一致。');
    writing=true;
    try{
      await api.replaceMvuData({...prior,stat_data:parsed},opt);
      const now=here();
      if(!now||now.chat!==s.chat||now.avatar!==s.avatar||now.row!==s.row||now.swipe!==s.swipe||now.floor!==s.floor||
        JSON.stringify(now.data)!==f.plan)throw Error('写入后未能核对原回复，请重开核对，不要重复提交。');
      let synced=false;
      window.dispatchEvent(new CustomEvent('tw-uniphone:vars-changed',{detail:{
        chatId:s.chat,floor:s.floor,row:s.row,swipe:s.swipe,op:'set',path:keys.length===1?keys:[],scope:'message',
        actionId:crypto.randomUUID?.()??String(Date.now()),onArchiveSync:ok=>{synced=ok}
      }}));
      if(!check(now))throw Error('聊天已变化，请重开原聊天核对。');
      await context().saveChat();
      if(!editable(now,here(),f.plan))throw Error('保存时聊天已变化，请核对原回复。');
      undo=f.record?null:{s:now,baseline:f.plan,data:f.base};
      form=null;
      const label=synced?'变量已保存，资料库已核对镜像对象。':'楼层已保存，资料库未确认同步，请核对存档。';
      window.toastr?.[synced?'success':'warning'](label);
      refresh();
      return label;
    }finally{writing=false}
  }
  function mount(el){
    const box=el.querySelector('[data-chaos-editor]');
    if(!box)return;
    latest=el;
    const node=(name,text)=>{const n=document.createElement(name);n.textContent=text;box.append(n);return n};
    const tip=node('p','');tip.setAttribute('role','status');
    const button=(label,fn)=>{
      const b=node('button',label);b.type='button';
      b.onclick=async()=>{
        if(writing)return;
        try{await fn()}catch(e){tip.textContent=e.message.slice(0,350);tip.scrollIntoView({block:'nearest'})}
      };
      return b;
    };
    const draw=()=>{box.replaceChildren();mount(el)};
    if(!form){
      node('strong','自由修改 · 全部变量');
      node('p','这里会显示秘密和未读消息。修改直接写入当前回复，不花情绪、不做检定。日常页面仍按角色知情范围显示。');
      button('进入全量编辑',()=>{open();draw()});
      return;
    }
    const f=form;
    node('strong','全量编辑 · 第 '+f.s.floor+' 楼 · 回复 '+(f.s.swipe+1));
    const sel=node('select','');sel.setAttribute('aria-label','选择变量');
    sel.add(new Option('全部变量（JSON）',''));
    for(const k of Object.keys(f.base))sel.add(new Option(k,k));
    f.stored.forEach((r,i)=>sel.add(new Option('归档 · '+r.collection+' · '+(r.value.名称??r.id)+' '+r.id,'#'+i)));
    sel.value=f.key;
    sel.onchange=()=>{
      if(f.dirty&&!window.confirm('切换栏目将丢弃本次未保存修改，继续吗？')){sel.value=f.key;return}
      f.key=sel.value;f.record=f.key.startsWith('#')?f.stored[Number(f.key.slice(1))]:null;
      f.text=pretty(f.record?f.record.value:f.key?f.base[f.key]:f.base);f.plan=null;f.dirty=false;draw();
    };
    if(f.record)node('p','确认后将此对象恢复至当前变量并同步资料库，保留历史记录。');
    const quick=node('details','');
    const summary=document.createElement('summary');summary.textContent='快速改值 · 搜索字段';quick.append(summary);
    const search=document.createElement('input');search.type='search';search.placeholder='例如 情绪储备、财富、名称';quick.append(search);
    const hits=document.createElement('div');quick.append(hits);
    function findFields(){
      hits.replaceChildren();
      let data;
      try{data=JSON.parse(f.text)}catch{hits.textContent='请先修正 JSON 格式。';return}
      const term=search.value.trim().toLowerCase();
      let count=0;
      function scan(o,path){
        if(!o||typeof o!=='object'||count>=24)return;
        for(const [k,v] of Object.entries(o)){
          if(count>=24)break;
          const parts=[...path,k],label=parts.join(' / ');
          if(v&&typeof v==='object'){scan(v,parts);continue}
          if(!label.toLowerCase().includes(term))continue;
          count++;
          const row=document.createElement('label'),field=document.createElement('input');
          row.textContent=label;field.type=typeof v==='number'?'number':typeof v==='boolean'?'checkbox':'text';
          if(field.type==='checkbox')field.checked=v;else field.value=v??'null';
          field.oninput=()=>{
            if(field.type==='number'&&!Number.isFinite(field.valueAsNumber))return;
            o[k]=field.type==='number'?field.valueAsNumber:field.type==='checkbox'?field.checked:v===null&&field.value==='null'?null:field.value;
            input.value=pretty(data);changed();
          };
          row.append(field);hits.append(row);
        }
      }
      scan(data,[]);
      if(!count)hits.textContent='没有匹配字段。可在下方直接添加。';
    }
    quick.ontoggle=()=>{if(quick.open)findFields()};search.oninput=findFields;
    const input=node('textarea','');input.setAttribute('aria-label','编辑变量 JSON');input.spellcheck=false;input.value=f.text;
    input.oninput=()=>{changed();quick.open=false};
    const changed=()=>{f.text=input.value;f.dirty=true;f.plan=null;confirm.hidden=true;info.textContent=''};
    const info=node('p','');info.setAttribute('role','status');
    button('检查并预览',()=>{
      const {parsed,keys}=preview(f);
      f.plan=JSON.stringify(parsed);f.summary='将更新 '+keys.join('、')+'。请核对上方内容。';
      info.textContent=f.summary;confirm.hidden=false;
    });
    const confirm=button('确认保存',async()=>{const msg=await save(f);if(latest?.isConnected){
      const currentBox=latest.querySelector('[data-chaos-editor]');
      if(currentBox){currentBox.replaceChildren();mount(latest);currentBox.prepend(document.createTextNode(msg))}
    }});
    confirm.hidden=!f.plan;if(f.plan)info.textContent=f.summary;
    if(undo&&editable(undo.s,here(),undo.baseline))button('载入上次修改前的值',()=>{f.key='';f.record=null;f.text=pretty(undo.data);f.plan=null;f.dirty=true;draw()});
    button('退出并放弃未保存修改',()=>{form=null;draw()});
  }
  return {mount,leave(){form=null;latest=null},clear(){form=null;undo=null;latest=null}};
}
