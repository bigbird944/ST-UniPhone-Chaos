/* UniPhone Runtime App Module: st (设置) · v1.2.8 · hash=004af46b08db · minShellApi=1 */
(function (reg) {
  if (typeof reg !== 'function') return;
  reg("st", { id: "st", name: "设置", version: "1.2.8", hash: "004af46b08db", minShellApi: 1 }, function (__twEnv) {
    with (__twEnv) {
/* ---- apps/st.js ---- */
/* 项目设置只管理本地手机偏好。变量编辑仍走项目管理器。 */
(function () {
  var host=document.getElementById('is-phone-root'),project=host.chaos;
  var modelTip='';
  var THEMES = [
    ['dream-night', '午后黑夜', '#181b32', '#b7a2c9'],
    ['dream-day', '午后云朵', '#3f4c66', '#e2d8f0'],
    ['night-pool', '夜泳池', '#072b40', '#7dcbd5'],
    ['classic', '经典暗色', '#141720', '#d3ad63'],
    ['terminal', '切角终端', '#041722', '#4be4ff'],
    ['clear', '透明概念机', '#1c2834', '#c7eaf4'],
  ];
  var CHARMS = [
    ['moon', '月牙'],
    ['cloud', '云朵'],
    ['poolkey', '泳池钥'],
    ['notebook', '笔记牌'],
    ['seal', '封印符'],
    ['crystal', '晶核'],
    ['keycard', '终端钥'],
    ['prism', '棱镜'],
  ];
  var UI_COMPARE = ['shellTheme', 'iconStyle', 'charmStyle', 'ropeColor', 'ropeGlow', 'width', 'height', 'fullscreen', 'fontScale', 'floatRange', 'background', 'appNav', 'showFrozenCharacters', 'showEmpty', 'motionMode', 'effectMode', 'perfMode'];

  function uiDirty() {
    for (var i = 0; i < UI_COMPARE.length; i++) {
      var k = UI_COMPARE[i];
      if (uiDraft[k] !== uiSaved[k]) return true;
    }
    return false;
  }

  function segRow(label, options, curVal, actFn) {
    return '<div class="st-row"><span class="st-lbl">' + esc(label) + '</span><div class="st-seg" role="group" aria-label="' + esc(label) + '">' +
      options.map(function (o) {
        var on = String(o[0]) === String(curVal);
        return '<button type="button" class="' + (on ? 'st-on' : '') + '" aria-pressed="' + on + '" data-ph-act="' + esc(actFn(o[0])) + '">' + esc(o[1]) + '</button>';
      }).join('') + '</div></div>';
  }

  function switchRow(title, desc, on, act) {
    return '<div class="st-sw-row"><div class="st-sw-txt"><b>' + esc(title) + '</b>' + (desc ? '<small>' + esc(desc) + '</small>' : '') + '</div>' +
      TW.ui.toggle(!!on, title, act) + '</div>';
  }

  function sliderRow(label, key, min, max, unit) {
    var val = Math.round(n(uiDraft[key]));
    return '<div class="st-slider"><div class="st-slider-top"><span>' + esc(label) + '</span><b data-ph-ui-value="' + esc(key) + '">' + val + esc(unit) + '</b></div>' +
      '<input class="ph-ui-range" data-ph-ui-setting="' + esc(key) + '" type="range" min="' + min + '" max="' + max + '" value="' + val + '"></div>';
  }

  function saveBar(alwaysShow) {
    var dirty = uiDirty();
    if (!dirty && !alwaysShow && !uiTipText) return '';
    return '<div class="st-savebar' + (dirty ? ' st-dirty' : '') + '">' +
      '<span data-ph="uitip" aria-live="polite">' + esc(dirty ? '设置已修改，点保存后跨刷新维持' : (uiTipText || '当前与本机已保存设置一致')) + '</span>' +
      '<div class="st-save-acts">' +
        TW.ui.btn('恢复', 'uirevert', 'tonal', '', { disabled: !dirty }) +
        TW.ui.btn('保存', 'uisave', 'filled', 'check') +
      '</div></div>';
  }

  // ---------- 页签 1：外观 ----------
  function appearanceTab(ctx) {
    var bgValue = /^data:image\//i.test(uiDraft.background) ? '' : uiDraft.background;
    var h = '<section class="st-card"><div class="st-card-h"><b>手机壳主题</b></div><div class="st-themes">' +
      THEMES.map(function (t) {
        var on = uiDraft.shellTheme === t[0];
        return '<button type="button" class="st-theme' + (on ? ' st-on' : '') + '" aria-pressed="' + on + '" data-ph-act="' + ctx.act('theme', t[0]) + '">' +
          '<span class="st-swatch" style="background:' + t[2] + ';border-color:' + t[3] + '"><i style="background:' + t[3] + '"></i></span>' +
          '<b>' + esc(t[1]) + '</b></button>';
      }).join('') + '</div></section>';

    h += '<section class="st-card"><div class="st-card-h"><b>图标与拉手挂饰</b></div>' +
      segRow('图标风格', [['glass', '暗底'], ['poster', '大图形'], ['legacy', '旧图标']], uiDraft.iconStyle, function (v) { return ctx.act('set', 'iconStyle', v); }) +
      '<div class="st-sub-lbl">拉手挂饰</div><div class="st-chips-wrap">' +
        CHARMS.map(function (c) {
          var on = uiDraft.charmStyle === c[0];
          return '<button type="button" class="st-chip' + (on ? ' st-on' : '') + '" aria-pressed="' + on + '" data-ph-act="' + ctx.act('set', 'charmStyle', c[0]) + '">' + esc(c[1]) + '</button>';
        }).join('') +
      '</div>' +
      '<div class="st-row"><span class="st-lbl">挂绳颜色</span><label class="st-color-pick"><input class="ph-ui-color" data-ph-ui-setting="ropeColor" type="color" value="' + esc(uiDraft.ropeColor) + '"><code data-ph-ui-value="ropeColor">' + esc(uiDraft.ropeColor) + '</code></label></div>' +
      sliderRow('挂绳辉光', 'ropeGlow', 0, 100, '%') +
    '</section>';

    h += '<section class="st-card"><div class="st-card-h"><b>尺寸与字号</b><small>' + (uiDraft.fullscreen ? '全屏沉浸舞台 · ' : Math.round(uiDraft.width) + '×' + Math.round(uiDraft.height) + ' · ') + Math.round(uiDraft.fontScale) + '%</small></div>' +
      '<div class="st-chips-wrap">' +
        '<button type="button" class="st-chip' + (!uiDraft.fullscreen && Math.round(uiDraft.width) === 330 && Math.round(uiDraft.height) === 560 ? ' st-on' : '') + '" data-ph-act="preset:phone">手机 330×560</button>' +
        '<button type="button" class="st-chip' + (!uiDraft.fullscreen && Math.round(uiDraft.width) === 390 && Math.round(uiDraft.height) === 640 ? ' st-on' : '') + '" data-ph-act="preset:wide">宽屏 390×640</button>' +
        '<button type="button" class="st-chip' + (!uiDraft.fullscreen && Math.round(uiDraft.width) === 700 && Math.round(uiDraft.height) === 820 ? ' st-on' : '') + '" data-ph-act="preset:tablet">平板 700×820</button>' +
        '<button type="button" class="st-chip' + (uiDraft.fullscreen ? ' st-on' : '') + '" aria-pressed="' + (!!uiDraft.fullscreen) + '" data-ph-act="fullscreen">全屏展开</button>' +
      '</div>' +
      sliderRow('外壳宽度', 'width', 280, 720, 'px') +
      sliderRow('外壳高度', 'height', 420, 900, 'px') +
      sliderRow('纵向悬浮范围', 'floatRange', 0, 100, '%') +
      '<div class="st-chips-wrap" style="margin-top:4px">' +
        '<button type="button" class="st-chip' + (Math.round(uiDraft.fontScale) === 100 ? ' st-on' : '') + '" data-ph-act="fontpreset:100">标准 100%</button>' +
        '<button type="button" class="st-chip' + (Math.round(uiDraft.fontScale) === 115 ? ' st-on' : '') + '" data-ph-act="fontpreset:115">大字 115%</button>' +
        '<button type="button" class="st-chip' + (Math.round(uiDraft.fontScale) === 130 ? ' st-on' : '') + '" data-ph-act="fontpreset:130">特大 130%</button>' +
      '</div>' +
      sliderRow('界面字号', 'fontScale', 90, 130, '%') +
    '</section>';

    h += '<section class="st-card"><div class="st-card-h"><b>自定义壁纸</b><em class="st-badge' + (uiDraft.background ? ' st-ok' : '') + '">' + (uiDraft.background ? '已载入' : '默认') + '</em></div>' +
      '<input class="st-in" data-ph-ui-bg placeholder="输入 https:// 壁纸图片地址" value="' + esc(bgValue) + '">' +
      '<div class="st-wall-acts"><label class="tw-btn tw-btn-tonal st-file-btn">' + TW.ui.glyph('upload') + '<span>本地图片</span><input data-ph-ui-file type="file" accept="image/*"></label>' +
        TW.ui.btn('清除壁纸', 'uibgclear', 'tonal', 'trash', { disabled: !uiDraft.background }) + '</div>' +
    '</section>';

    return h + saveBar(true);
  }

  function appsTab(ctx){
    return '<section class="st-card"><div class="st-card-h"><b>桌面应用</b></div><p class="st-note">仅控制这张卡的桌面显示，隐藏应用仍会保留资料。</p>'+
      APPS.map(function(a){
        return a.id==='st'?'<p class="st-note">设置 · 常驻</p>':switchRow(a.n,'',isAppVisible(a.id),ctx.act('apptoggle',a.id));
      }).join('')+TW.ui.btn('显示全部应用',ctx.act('appsreset'),'tonal')+'</section>';
  }
  function bubblePanel(ctx){
    const api=window.__twUniPhoneExt;
    let state;
    try{state=api?.getCardAvatarBubbleStatus?.()}catch{}
    const available=state&&api?.setCardAvatarBubbleEnabled&&api?.cleanChatBubbleMarkup;
    return '<section class="st-card"><div class="st-card-h"><b>对话头像气泡</b></div>'+
      (available?TW.ui.btn(state.enabled?'关闭气泡':'开启气泡',ctx.act('bubbletoggle'),'tonal')+
        TW.ui.btn('仅清理当前聊天的气泡格式',ctx.act('bubbleclean'),'tonal'):
        '<p class="st-note">当前酒馆未提供原版 UP 气泡接口。手机聊天不受影响。</p>')+'</section>';
  }
  let bubbleBusy=false;
  async function bubbles(clean){
    const api=window.__twUniPhoneExt;
    if(!api||bubbleBusy||!project.ready())return;
    bubbleBusy=true;
    try{
      const next=!api.getCardAvatarBubbleStatus().enabled;
      if(!window.confirm(clean?'将移除当前聊天各楼层的气泡格式并保存，确认继续？':'将'+(next?'开启':'关闭')+'本卡气泡脚本、正则与关联世界书设置，保留原楼层。确定继续？')||!project.ready())return;
      const result=clean?await api.cleanChatBubbleMarkup():await api.setCardAvatarBubbleEnabled(next,{cleanFloors:false});
      modelTip=result?.ok===false?'气泡操作未完成，请核对宿主配置。':'已处理，请核对当前聊天。';
    }catch(e){modelTip=e.message||'气泡设置失败'}finally{bubbleBusy=false;TW.redraw('st')}
  }
  function generalTab(ctx){
    var panel=project.panel('st');
    if(!project.ready())return panel;
    return '<section class="st-card"><div class="st-card-h"><b>手机文字模型</b></div><select class="st-in" data-hx-profile>'+
      project.model.options().map(function(o){return '<option value="'+esc(o.id)+'" '+(o.selected?'selected':'')+'>'+esc(o.name)+'</option>';}).join('')+
      '</select><p class="st-note">选用酒馆连接管理器中已有的配置。供所有应用生成文字、设计与绘图提示词，可能计费。生图渠道在绘坊单独设置。正文模型保持不变。</p>'+
      TW.ui.btn('保存手机文字模型',ctx.act('modelsave'),'tonal')+'<p class="st-note" role="status">'+esc(modelTip)+'</p></section>'+bubblePanel(ctx)+panel;
  }
  function perfTab(ctx){
    var h = '<section class="st-card"><div class="st-card-h"><b>动效与省资源</b></div>' +
      segRow('物理挂绳', [['full', '完整'], ['balanced', '省电'], ['off', '关闭']], uiDraft.motionMode, function (v) { return ctx.act('set', 'motionMode', v); }) +
      segRow('视觉特效', [['full', '完整'], ['reduced', '减弱']], uiDraft.effectMode, function (v) { return ctx.act('set', 'effectMode', v); }) +
      segRow('全局省资源', [['full', '完整'], ['eco', '省电'], ['lite', '极简']], uiDraft.perfMode, function (v) { return ctx.act('set', 'perfMode', v); }) +
      '<p class="st-note">移动端卡顿或闪退建议切「省电」（悬浮球降帧、远楼面板改实底）或「极简」（悬浮球静止、全实底）。切换即时生效，点保存跨刷新维持。</p>' +
    '</section>';

    return h+saveBar(true);
  }
  TW.register({
    id: 'st',
    view: function (ctx) {
      if (tabIdx < 0 || tabIdx > 3) tabIdx = 0;
      var dirty = uiDirty();
      var rightBtns = dirty ? [TW.ui.iconBtn('check', '保存当前设置', 'uisave', { tone: 'primary' })] : [];
      var h = TW.ui.tabHead(['通用', '外观', '应用', '性能'], rightBtns, ctx.back);
      if (tabIdx === 1) return h + appearanceTab(ctx);
      if (tabIdx === 2) return h + appsTab(ctx);
      if (tabIdx === 3) return h + perfTab(ctx);
      return h + generalTab(ctx, ctx.S);
    },
    actions:{
      bubbletoggle(){return bubbles(false)},bubbleclean(){return bubbles(true)},
      modelsave:function(){
        if(!project.ready())return;
        try{project.model.save(host.querySelector('[data-hx-profile]').value);modelTip='已保存';}
        catch(e){modelTip=e.message;}
      },
      set:function(ctx,key,val){
        if(!['iconStyle','charmStyle','motionMode','effectMode','perfMode'].includes(key))return;
        uiDraft[key]=String(val||'');applyUi(uiDraft);
      },
      theme: function (ctx, key) {
        uiDraft.shellTheme = String(key || 'dream-night');
        var linked = THEME_LINKS[uiDraft.shellTheme] || THEME_LINKS['dream-night'];
        uiDraft.charmStyle = linked.charmStyle;
        uiDraft.ropeColor = linked.ropeColor;
        uiDraft.ropeGlow = linked.ropeGlow;
        applyUi(uiDraft);
      },
      apptoggle:function(ctx,id){
        if(id!=='st'&&APPS.some(function(a){return a.id===id;}))setAppVisible(id,!isAppVisible(id),true);
      },
      appsreset:function(){resetHiddenApps(true);}
    }
  });
})();
    }
  });
})(window.__twUniPhoneAppRegister);
