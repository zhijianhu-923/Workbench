(()=>{
 let admin=false, sequence=0;
 const previous=render;
 render=function(){
  previous();
  let nav=document.querySelector('nav [data-view="接口管理"]');
  if(admin&&!nav){nav=document.createElement('button');nav.dataset.view='接口管理';nav.textContent='⚙　接口管理';document.querySelector('nav').append(nav)}
  if(!admin&&nav)nav.remove();
  document.querySelector('#new').hidden=view==='接口管理';
  if(view!=='接口管理')return;
  document.querySelector('#heading').textContent='接口管理';
  document.querySelector('#new').hidden=true;
  document.querySelector('main > .notice').hidden=true;
  document.querySelector('.prototype').hidden=true;
  const page=document.querySelector('#page');
  page.innerHTML='<article class="card"><h2>服务商密钥</h2><p>仅管理员可设置，密钥保存在服务器，不会回显。</p><div id="interface-list">正在读取…</div><p id="interface-status" role="status"></p></article>';
  const seq=++sequence;
  cloudApi('admin/interfaces').then(d=>{
   if(view!=='接口管理'||seq!==sequence)return;
   document.querySelector('#interface-list').innerHTML=d.providers.map(p=>`<form data-provider="${esc(p.id)}" style="margin:24px 0"><h3>${esc(p.name)}</h3><p>${p.configured?'已保存密钥':'尚未配置'} · ${esc(p.integration)}</p><label>API 密钥<input type="password" name="key" autocomplete="new-password" maxlength="4096" required placeholder="${p.configured?'输入新密钥以替换，原密钥不回显':'粘贴完整 API Key'}"></label><button type="submit">${p.configured?'更新密钥':'保存密钥'}</button><small data-result role="status"></small></form>`).join('');
   document.querySelectorAll('[data-provider]').forEach(form=>form.onsubmit=async e=>{
    e.preventDefault();const button=form.querySelector('button'),input=form.elements.key,result=form.querySelector('[data-result]');
    button.disabled=true;result.textContent='正在保存…';
    try{const d=await cloudApi('admin/interfaces/save',{provider:form.dataset.provider,key:input.value.trim()});input.value='';result.textContent=d.message;button.textContent='更新密钥';form.querySelector('p').textContent='已保存密钥 · '+'配置已更新，请测试连接'}
    catch(err){result.textContent=err.message}finally{button.disabled=false}
   });
  }).catch(e=>{if(view==='接口管理'&&seq===sequence)document.querySelector('#interface-list').textContent=e.message});
 };
 async function refresh(){try{admin=!!(await cloudApi('me')).is_admin}catch{admin=false}render()}
 document.addEventListener('redbook-auth',refresh);
 document.addEventListener('redbook-logout',()=>{admin=false;sequence++;if(view==='接口管理')view='发现爆款';render()});
 refresh();
})();
