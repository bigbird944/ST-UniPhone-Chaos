// 从 UP 1.2.8 构建，修改请见 手机/媒体适配.mjs
export function createThomasMediaService(io) {
  'use strict';
  var INDEX = 'kdn_media_v2', revision = 0, queue = [], running = false, tasks = new Map(), listeners = new Set(), urls = new Map(), preparing = null, roleOps = new Map();
  var lastRequest = io.getLast ? Number(io.getLast()) || 0 : 0, stopped = false, roleGenerator = null;
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function identity() { var x = io.identity(); if (stopped || !x.ownerId) throw new Error('当前角色卡归属尚未就绪'); return x; }
  function context() { return Object.assign({ revision: revision }, identity()); }
  function check(c) { var x = identity(); if (c.revision !== revision || c.ownerId !== x.ownerId || c.chatId !== x.chatId || c.epoch !== x.epoch) throw new Error('聊天或角色卡已变化，图片结果未写入'); }
  function key(meta) { return [encodeURIComponent(meta.name), meta.slot, meta.slot === 'avatar' ? 'normal' : meta.variant || 'normal'].join('|'); }
  function beginRoleOp(meta) { var m = validateMeta(meta), opKey = key(m), seq = (roleOps.get(opKey) || 0) + 1; roleOps.set(opKey, seq); return { key: opKey, seq: seq }; }
  function isCurrentRoleOp(op) { return !op || roleOps.get(op.key) === op.seq; }
  function index() {
    var owner = identity().ownerId, raw = io.readIndex(INDEX) || {};
    if (raw.version && raw.version !== 2) throw new Error('人物媒体索引版本不兼容，原记录未改动');
    if (raw.ownerId && raw.ownerId !== owner) throw new Error('人物媒体索引属于另一张角色卡，请从备份恢复');
    return Object.assign({}, raw, { version: 2, ownerId: owner, assets: Object.assign({}, raw.assets), bindings: Object.assign({}, raw.bindings), migrated: Object.assign({}, raw.migrated) });
  }
  function commit(change, c) {
    check(c); var previous = index(), next = copy(previous); change(next); check(c);
    try { io.writeIndex(INDEX, next); if (JSON.stringify(index()) !== JSON.stringify(next)) throw new Error('人物媒体索引保存后校验失败'); }
    catch (e) { try { check(c); io.writeIndex(INDEX, previous); } catch (_) {} throw e; }
    notify(); return next;
  }
  function notify() { listeners.forEach(function (f) { try { f(); } catch (_) {} }); }
  function validateMeta(meta) {
    if(!io.visible(meta?.name))throw Error('目标角色当前不可见');
    if (!meta || !String(meta.name || '').trim() || !['avatar', 'portrait'].includes(meta.slot) || !['normal', 'nude', 'aftermath', 'aftermath2', 'aftermath3'].includes(meta.variant || 'normal')) throw new Error('人物媒体目标无效');
    return { name: String(meta.name).trim().slice(0, 80), slot: meta.slot, variant: meta.slot === 'avatar' ? 'normal' : meta.variant || 'normal' };
  }
  async function hash(blob) {
    if (!io.crypto || !io.crypto.subtle) return '';
    var digest = await io.crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    return Array.from(new Uint8Array(digest)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }
  async function saveFile(payload,meta,c){check(c);var link=typeof payload==='string'?payload:'',blob=link?null:payload;if(link){var u;try{u=new URL(link);}catch(e){}if(!u||!/^https?:$/.test(u.protocol)||u.username||u.password)throw new Error('图片链接无效');}else if(!(blob&&typeof blob.arrayBuffer==='function')||!/^image\/(png|jpeg|webp|gif)$/.test(blob.type)||blob.size>12*1024*1024)throw new Error('图片类型无效或超过12MB');var id='mi-'+Date.now().toString(36)+'-'+io.random(),fileKey='chaos:v1:'+id,digest=blob?await hash(blob):'';check(c);try{if(!await io.put(fileKey,Object.assign({ownerId:c.ownerId,ts:Date.now()},blob?{blob:blob}:{url:link})))throw new Error('图片已生成，但本机保存失败');check(c);var stored=await io.get(fileKey);check(c);if(!stored||(link?stored.url!==link:!stored.blob||stored.blob.size!==blob.size||(digest&&await hash(stored.blob)!==digest)))throw new Error('图片保存后校验失败');check(c);urls.set(c.ownerId+':'+id,blob?io.createURL(blob):link);return Object.assign({},meta,{id:id,ownerId:c.ownerId,chatId:['wechat','moments','forum','live'].includes(meta.source)?c.chatId:'',key:fileKey,bytes:blob?blob.size:0,sha256:digest,createdAt:Date.now(),status:'ready'});}catch(e){try{await io.remove(fileKey);}catch(_){}throw e;}}
  async function readFile(asset) {
    if (asset.chatId && asset.chatId !== identity().chatId) throw new Error('图片属于另一段聊天');
    if (asset.ownerId && asset.ownerId !== identity().ownerId) throw new Error('图片属于另一张角色卡');
    var c = context(), file = await io.get(asset.key); check(c);
    if (!file || (file.ownerId && file.ownerId !== c.ownerId)) throw new Error('本机图片缺失，请从备份恢复'); return file;
  }
  async function load(asset) {
    var c = context(), cacheKey = c.ownerId + ':' + asset.id;
    if(asset.ownerId!==c.ownerId || (asset.roleMeta&&!io.visible(asset.roleMeta.name)))throw Error('图片归属无效');
    if (urls.has(cacheKey)) return urls.get(cacheKey);
    var file = await readFile(asset); check(c);
    var src = file.blob ? io.createURL(file.blob) : file.dataUrl || file.url || '';
    if (!src) throw new Error('本机图片无法读取');
    urls.set(cacheKey, src); return src;
  }
  function list() { return Object.values(index().assets).filter(function (a) { return a.status !== 'deleted' && io.visible(a.roleMeta?.name); }).map(copy); }
  function binding(meta) { return index().bindings[key(validateMeta(meta))] || ''; }
  async function applyRole(meta,assetId,expected,c,roleOp){meta=validateMeta(meta);c=c||context();check(c);if(!roleOp)roleOp=beginRoleOp(meta);if(!isCurrentRoleOp(roleOp))return false;var current=index(),asset=current.assets[assetId];if(!asset||key(asset.roleMeta)!==key(meta)||asset.ownerId!==c.ownerId||asset.status==='deleted')throw new Error('人物图片不存在或归属不匹配');await readFile(asset);check(c);if(!isCurrentRoleOp(roleOp)||index().assets[assetId]?.status==="deleted")return false;if(expected!==undefined&&binding(meta)!==expected)return false;if(!isCurrentRoleOp(roleOp))return false;commit(function(store){store.bindings[key(meta)]=assetId;store.migrated[key(meta)]=true;},c);return true;}
  async function saveRole(meta,payload,c,expected,roleOp){meta=validateMeta(meta);c=c||context();check(c);if(!roleOp)roleOp=beginRoleOp(meta);if(roleOp.key!==key(meta)||!isCurrentRoleOp(roleOp))return {applied:false,applyError:"已保留较新的选择"};var asset=await saveFile(payload,{source:meta.slot},c);Object.assign(asset,{source:meta.slot,roleMeta:meta,author:meta.name,title:meta.name,description:meta.name+'的'+(meta.slot==='avatar'?'头像':({normal:'正常',nude:'赤裸',aftermath:'事后 1',aftermath2:'事后 2',aftermath3:'事后 3'}[meta.variant]||'正常')+'立绘')});try{validateMeta(meta);commit(function(store){store.assets[asset.id]=asset;},c);}catch(e){try{await io.remove(asset.key);}catch(_){}throw e;}try{asset.applied=await applyRole(meta,asset.id,expected,c,roleOp);asset.applyError=asset.applied?'':'目标图片已改变，新图已保存，未应用';}catch(e){check(c);asset.applied=false;asset.applyError='图片已保存，未应用：'+e.message;}return asset;}
  function clearRole(meta) { meta = validateMeta(meta); beginRoleOp(meta); return commit(function (s) { s.bindings[key(meta)] = null; s.migrated[key(meta)] = true; }, context()); }
  function renameRole(oldName, newName) {
    var from = String(oldName || '').trim(), to = String(newName || '').trim();
    if (!from || !to || from === to) return false;
    var prefix = encodeURIComponent(from) + '|', nextPrefix = encodeURIComponent(to) + '|';
    return commit(function (s) {
      Object.keys(s.bindings).slice().forEach(function (k) {
        if (k.indexOf(prefix) !== 0) return;
        var nk = nextPrefix + k.slice(prefix.length);
        if (!s.bindings[nk]) {
          s.bindings[nk] = s.bindings[k];
          var a = s.assets[s.bindings[k]];
          if (a && a.roleMeta) a.roleMeta = Object.assign({}, a.roleMeta, { name: to });
        }
        delete s.bindings[k];
      });
      Object.keys(s.migrated).slice().forEach(function (k) {
        if (k.indexOf(prefix) !== 0) return;
        var nk = nextPrefix + k.slice(prefix.length);
        s.migrated[nk] = s.migrated[k];
        delete s.migrated[k];
      });
    }, context());
  }
  async function resolveRole(meta, exact) {
    meta = validateMeta(meta); await prepare(); var s = index(), id = s.bindings[key(meta)];
    if (id === null) return '';
    if (!id && !exact && meta.slot === 'portrait' && meta.variant !== 'normal') id = s.bindings[key(Object.assign({}, meta, { variant: 'normal' }))];
    return id && s.assets[id] ? load(s.assets[id]) : '';
  }
  function read() {
    var s = index(), assets = {};
    Object.keys(s.bindings).forEach(function (k) { var a = s.assets[s.bindings[k]]; if (a) assets[k] = Object.assign({}, a.roleMeta, { assetId: a.id, src: urls.get(s.ownerId + ':' + a.id) || '', key: a.key }); });
    return { version: 2, ownerId: s.ownerId, assets: assets };
  }
  function prepare(){var c=context();if(preparing&&preparing.ownerId===c.ownerId)return preparing.promise;var task={ownerId:c.ownerId};preparing=task;task.promise=(async function(){var legacy=io.legacy()||{},assets=legacy.assets||{},warnings=[];for(var raw of Object.values(assets)){check(c);var meta;try{meta=validateMeta(raw);}catch(_){continue;}if(Object.prototype.hasOwnProperty.call(index().migrated,key(meta)))continue;try{var payload=raw.dataUrl?io.decode(raw.dataUrl):raw.url;if(!payload)continue;await saveRole(meta,payload,c,'');}catch(e){check(c);warnings.push({name:meta.name,slot:meta.slot,error:e.message});}}return warnings;})().catch(function(e){if(preparing===task)preparing=null;throw e;});return task.promise;}
  function cancelled() { return new Error('已停止接收图片；插件任务可能仍在运行'); }
  function cancel() {
    revision++; preparing = null;
    tasks.forEach(function (t) { t.abort.abort(); });
    while (queue.length) { var q = queue.shift(); tasks.delete(q.key); q.reject(cancelled()); }
    urls.forEach(function (url) { if (typeof url === 'string' && url.indexOf('blob:') === 0) io.revokeURL(url); }); urls.clear(); notify();
  }
  function request(job) {
    var c = context(), id = c.ownerId + ':' + c.chatId + ':' + job.key;
    if(tasks.has(id)){var previous=tasks.get(id);if(previous.c.revision===c.revision&&!previous.abort.signal.aborted)return previous.promise;tasks.delete(id);}
    var task = { key: id, c: c, abort: new AbortController(), job: job };
    task.promise = new Promise(function (resolve, reject) { task.resolve = resolve; task.reject = reject; }); tasks.set(id, task); queue.push(task); drain(); return task.promise;
  }
  async function drain() {
    if (running) return; running = true;
    try { while (queue.length) {
      var t = queue.shift(), abortReject, onAbort;
      try {
        check(t.c); var aborted = new Promise(function (_, reject) { abortReject = reject; });
        onAbort = function () { abortReject(cancelled()); }; t.abort.signal.addEventListener('abort', onAbort, { once: true });
        if (t.abort.signal.aborted) throw cancelled();
        var control = { context: t.c, signal: t.abort.signal, check: function () { check(t.c); if (t.abort.signal.aborted) throw cancelled(); } };
        // Each queued task closes over its own context, including after cancellation.
        control = (function (task) { return { context: task.c, signal: task.abort.signal, check: function () { check(task.c); if (task.abort.signal.aborted) throw cancelled(); }, generate: async function (prompt, settings, transport) {
          this.check(); var gap = settings && settings.cooldownMs != null ? Math.max(0, Math.min(60000, Number(settings.cooldownMs) || 0)) : 15000; var wait = Math.max(0, gap - (io.now() - lastRequest)); if (wait) await io.delay(wait, task.abort.signal); this.check();
          lastRequest = io.now(); try { io.setLast(lastRequest); } catch (_) {}
          return transport(prompt, Object.assign({}, settings, { signal: task.abort.signal }));
        } }; })(t);
        t.resolve(await Promise.race([Promise.resolve().then(function (control, task) { return function () { return task.job.run(control); }; }(control, t)), aborted]));
      } catch (e) { t.reject(e); }
      finally { if (onAbort) t.abort.signal.removeEventListener('abort', onAbort); if (tasks.get(t.key) === t) tasks.delete(t.key); }
    } } finally { running = false; }
  }
  function registerRoleGenerator(generate) {
    if (stopped || typeof generate !== 'function') throw new Error('人物生图入口不可用');
    roleGenerator = generate;
    return function () { if (roleGenerator === generate) roleGenerator = null; };
  }
  function generateRole(meta) {
    try {
      identity(); meta = validateMeta(meta);
      if (!roleGenerator) throw new Error('人物生图入口尚未就绪，请稍后重试或重新打开小手机');
      return Promise.resolve(roleGenerator(meta));
    } catch (error) { return Promise.reject(error); }
  }
  function destroy() { cancel(); stopped = true; roleGenerator = null; listeners.clear(); }
  return { version: '2.1.0', context: context, check: check, read: read, list: list, binding: binding, saveFile: saveFile, readFile: readFile, load: load, deleteAsset: async function(id){var c=context(),asset=index().assets[id];if(!asset)throw new Error('人物图片不存在');commit(function(s){s.assets[id].status='deleted';Object.keys(s.bindings).forEach(function(k){if(s.bindings[k]===id)s.bindings[k]=null;});},c);await io.remove(asset.key);}, beginRoleOp: beginRoleOp, saveRole: saveRole, applyRole: applyRole, clearRole: clearRole, renameRole: renameRole, resolveRole: resolveRole, prepare: prepare, registerRoleGenerator: registerRoleGenerator, generateRole: generateRole, request: request, cancel: cancel, destroy: destroy, subscribe: function (f) { listeners.add(f); return function () { listeners.delete(f); }; } };
}
