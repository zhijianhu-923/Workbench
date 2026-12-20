(()=>{
 function decorate(){
  const form=document.querySelector('.public-analysis .analysis-form');
  if(form?.querySelector('[name=account]')&&!form.querySelector('[name=read_body]')){
   const label=document.createElement('label');label.innerHTML='<span><input type="checkbox" name="read_body"> 读取近期3篇公开笔记正文并逐篇复盘</span><small>每篇增加一次详情查询，同一笔记6小时内复用缓存。只分析实际返回文字，不读取图片或视频，不保证接口返回完整内容。</small>';form.querySelector('.actions').before(label);
  }
  const root=document.querySelector('.public-analysis');const d=root?.lastReport;
  if(!d?.read_body||root.querySelector('.body-audits'))return;
  const section=document.createElement('section');section.className='body-audits';section.innerHTML='<h2>逐篇正文复盘</h2><p>以下为基于可核对原文的检查建议，不是对流量原因的证明。图片、视频、评论及后台数据未分析。</p>'+(d.body_reviews||[]).map(n=>`<article class="card"><h3>${esc(n.title)}</h3>${n.status==='read'?`<small>详情接口返回 ${n.characters} 字；${n.locally_truncated?'仅展示并分析前16000字':'未在工作台截断'}。无法独立确认原站全文完整性。</small><details><summary>查看实际读取的文字</summary><p class="prewrap">${esc(n.body)}</p></details>${n.checks.map(c=>`<blockquote>${esc(c.quote)}</blockquote><p><b>检查点：</b>${esc(c.finding)}</p><p><b>改法：</b>${esc(c.action)}</p>`).join('')}`:`<p>${esc(n.reason)}</p>`}</article>`).join('');root.querySelector('.analysis-results').append(section);
  if(d.kind==='article'&&d.job_id){const ai=document.createElement('article');ai.className='card';ai.innerHTML='<h2>AI深度拆解</h2><p>分析标题、开头、结构、证据与结尾，并给出改写建议。仅分析已读文字（最多6500字），不分析图片视频。首次生成消耗1次AI写作额度，管理员不限次数；保存后重复打开不再生成。</p><button class="deep-article">生成深度拆解</button><p class="deep-status" role="status"></p><pre class="prewrap deep-output"></pre>';section.append(ai);const btn=ai.querySelector('button'),out=ai.querySelector('pre');if(d.ai_advice){out.textContent=d.ai_advice.content;btn.hidden=true}btn.onclick=async()=>{btn.disabled=true;ai.querySelector('.deep-status').textContent='正在基于已读取正文分析…';try{const res=await fetch('/redbook/api/analysis/article-advice',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({job_id:d.job_id})});const result=await res.json();if(!res.ok)throw Error(result.error||'分析失败');d.ai_advice=result;out.textContent=result.content;btn.hidden=true;ai.querySelector('.deep-status').textContent='已保存。AI建议需结合实际情况核对。'}catch(err){ai.querySelector('.deep-status').textContent=err.message}finally{btn.disabled=false}}}

 }
 new MutationObserver(decorate).observe(document.querySelector('#page'),{childList:true,subtree:true});decorate();
})();
