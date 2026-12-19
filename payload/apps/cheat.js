/* UniPhone Runtime App Module: cheat (金手指) · v1.2.8 · hash=0b53d7be2f34 · minShellApi=1 */
(function (reg) {
  if (typeof reg !== 'function') return;
  reg("cheat", { id: "cheat", name: "金手指", version: "1.2.8", hash: "0b53d7be2f34", minShellApi: 1 }, function (__twEnv) {
    with (__twEnv) {
/* ---- apps/cheat.js ---- */
(function(){
  const editor=document.getElementById('is-phone-root').chaos.editor;
  TW.register({
    id:'cheat',
    view:()=>TW.ui.head('金手指','',[],'home')+'<div class="chaos-board is-camp-studio" data-chaos-editor></div>',
    mounted:(_ctx,el)=>editor.mount(el),
    leave:()=>editor.leave()
  });
})();

    }
  });
})(window.__twUniPhoneAppRegister);
