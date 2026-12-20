(()=>{
 let cache=new Map(),user=null,seq=0;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const dialog=document.createElement('dialog');dialog.id='note-preview';dialog.style.cssText='width:min(780px,92vw);max-height:88vh;overflow:auto';document.body.append(dialog);
 function show(d){dialog.innerHTML=`<button type="button" data-close>关闭</button><h2>${esc(d.title)}</h2>${d.stale?`<p>本次未刷新，显示 ${new Date(d.at*1000).toLocaleString()} 保存的原文。</p>`:''}<p style="white-space:pre-wrap">${esc(d.text||'该笔记没有返回文字正文')}</p>${d.is_video?'<p>这是视频笔记，当前展示简介与返回的图片，不是视频口播全文。</p>':''}<div>${d.images.map(u=>`<figure><img style="max-width:100%;height:auto" loading="lazy" referrerpolicy="no-referrer" src="${esc(u)}"><figcaption hidden>图片未能加载，可尝试在小红书App查看。</figcaption></figure>`).join('')}</div><button data-remix>一键复刻</button><a data-external href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">尝试打开小红书</a><small style="display:block">展示接口实际返回的公开内容，可能不完整；小红书网页仍可能限制访问。</small>`;
 dialog.querySelectorAll('img').forEach(img=>img.onerror=()=>{img.hidden=true;img.nextElementSibling.hidden=false});dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.querySelector('[data-remix]').onclick=()=>{dialog.close();Workbench.remixNote(d)};
 }
 document.addEventListener('click',async e=>{
  const a=e.target.closest('a');if(!a||a.hasAttribute('data-external')||a.closest('#note-preview')||e.ctrlKey||e.metaKey)return;
  let u;try{u=new URL(a.href)}catch{return}if(u.hostname!=='www.xiaohongshu.com')return;const m=u.pathname.match(/^\/(?:explore|discovery\/item)\/([0-9a-f]{24})\/?$/);if(!m)return;
  e.preventDefault();e.stopPropagation();if(!cloudUser){tell('请先登录工作台');return}if(user!==cloudUser.name){cache.clear();user=cloudUser.name}const current=user,s=++seq;
  async function load(){
   dialog.innerHTML='<button data-close>关闭</button><p role="status">正在读取原文…查看原文不扣个人搜索额度。</p>';dialog.querySelector('button').onclick=()=>dialog.close();if(!dialog.open)dialog.showModal();
   if(cache.has(m[1])&&Date.now()/1000-cache.get(m[1]).at<21600){show(cache.get(m[1]));return}
   const timed=async(path,body)=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);try{const r=await fetch('/redbook/api/'+path,{method:body?'POST':'GET',credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:controller.signal});const d=await r.json();if(!r.ok)throw Error(d.error||'读取暂不可用');return d}finally{clearTimeout(timer)}};
   try{const j=await timed('analysis/preview',{note_id:m[1]});for(let i=0;i<28;i++){await new Promise(r=>setTimeout(r,1500));if(s!==seq||cloudUser?.name!==current||!dialog.open)return;const t=await timed('analysis/job?id='+j.id);if(t.status==='failed')throw Error(t.error);if(t.status==='success'){cache.set(m[1],t.result);show(t.result);return}if(i>=10)dialog.querySelector('[role=status]').textContent='读取较慢，正在等待重试结果…不扣个人搜索额度。'}throw Error('读取超时')}catch(err){if(s!==seq||!dialog.open)return;dialog.querySelector('[role=status]').textContent='暂时未能读取这篇原文，没有扣除个人搜索额度。';const retry=document.createElement('button');retry.textContent='重新读取';retry.onclick=load;dialog.append(retry);const external=document.createElement('a');external.textContent='在小红书打开';external.href=u.href;external.target='_blank';external.rel='noopener noreferrer';external.dataset.external='';external.style.marginLeft='16px';dialog.append(external)}
  }
  await load();
 },true);
 document.addEventListener('redbook-logout',()=>{seq++;cache.clear();user=null;dialog.close()});
 // FIX(P1): 切换账户清除笔记预览缓存（user=null 使其按新账户重新校验）
 document.addEventListener('redbook-auth',()=>{seq++;cache.clear();user=null;if(dialog.open)dialog.close()});
})();
