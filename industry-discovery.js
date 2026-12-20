(()=>{
 const industries=['美业','大健康','数学','AI赛道','个人IP','心理咨询','求职','金融','留学'];
 let selected=new Set(),reports={},busy=false,notice='',owner=null;
 const previous=render;
 const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function draw(){
  if(view!=='行业爆款')return;
  const box=document.querySelector('#weekly-discovery');if(!box)return;
  box.innerHTML=`<h2>行业爆款</h2><p>选择行业，一次查找，每个行业最多10篇。按本次搜索样本的点赞数排序，不是全站榜单。</p><div class="creation-tabs">${industries.map(x=>`<label style="display:inline-flex;align-items:center;gap:6px;margin:8px"><input style="width:auto" type="checkbox" value="${safe(x)}" ${selected.has(x)?'checked':''} ${busy?'disabled':''}>${safe(x)}</label>`).join('')}</div><button data-run-industries ${busy?'disabled':''}>${busy?'正在查找…':'查找行业爆款'}</button><small style="display:block;margin:12px 0">本次选择${selected.size}个行业，逐个查询；普通账号每个行业消耗1次搜索额度，失败不扣次数。结果自动保存到搜索资料库。</small><p role="status">${safe(notice)}</p><div data-industry-results>${industries.filter(x=>selected.has(x)&&reports[x]).map(x=>{const r=reports[x];const items=[...r.items].filter(n=>typeof n.likes==='number').sort((a,b)=>b.likes-a.likes).slice(0,10);return `<section class="card"><h2>${safe(x)} · ${items.length}篇</h2><small>${r.cached?'已保存结果':'查询结果'} · ${new Date(r.at*1000).toLocaleString('zh-CN')}${items.length<10?' · 当前样本不足10篇':''}</small><div class="analysis-grid">${items.map((n,i)=>`<article class="card"><small>TOP ${i+1} · ${safe(n.author)}</small><h3>${safe(n.title)}</h3><p>赞 ${safe(n.likes)} · 藏 ${safe(n.saves??'未知')} · 评 ${safe(n.comments??'未知')}</p><a target="_blank" rel="noopener noreferrer" href="${safe(publicNoteUrl(n))}">查看原文</a><div class="actions"><button class="secondary" data-industry="${safe(x)}" data-id="${safe(n.id)}" data-save>存为选题</button><button data-industry="${safe(x)}" data-id="${safe(n.id)}" data-remix>一键复刻</button></div></article>`).join('')}</div></section>`}).join('')}</div>`;
  box.onchange=e=>{if(e.target.type==='checkbox'){if(e.target.checked)selected.add(e.target.value);else selected.delete(e.target.value);draw()}};
  box.onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-run-industries')){await run();return}const n=reports[b.dataset.industry]?.items.find(n=>n.id===b.dataset.id);if(n){try{if(b.hasAttribute('data-remix'))await Workbench.remixNote(n);else await Workbench.saveNote(n)}catch(err){tell(err.message)}}};
 }
 async function run(){
  if(busy)return;if(!cloudUser){tell('请先登录工作台');go('发现爆款');return}if(!selected.size){notice='请至少选择一个行业';draw();return}
  const user=cloudUser.name,queue=[...selected];busy=true;let success=0,failed=0;
  try{for(const keyword of queue){if(cloudUser?.name!==user)break;notice=`正在查询 ${keyword}（${success+failed+1}/${queue.length}）`;draw();try{const d=await cloudApi('search',{keyword,sort:'most_liked'});if(cloudUser?.name!==user)break;if(d.refresh_failed){failed++;continue}reports[keyword]=d;success++}catch(err){failed++;notice=`${keyword}：${err.message}`;draw();if(/额度|次数|登录|到期/.test(err.message))break}}
   if(cloudUser?.name===user)notice=`已更新${success}个行业，${failed}个未更新。成功结果已保存；未更新的行业保留此前结果。`;
  }finally{busy=false;draw()}
 }
 async function restore(){const user=cloudUser?.name;if(!user)return;if(owner===user)return;owner=user;reports={};try{const d=await cloudApi('history');if(cloudUser?.name!==user)return;for(const r of d.history||[])if(industries.includes(r.keyword)&&r.sort==='most_liked'&&!reports[r.keyword])reports[r.keyword]={...r,cached:true};draw()}catch{owner=null}}
 render=function(){previous();if(view==='行业爆款'){draw();restore()}};
 document.addEventListener('redbook-logout',()=>{reports={};selected.clear();owner=null;notice=''});
 // FIX(P1): 切换账户清除行业报告缓存
 document.addEventListener('redbook-auth',()=>{reports={};selected.clear();owner=null;notice=''});render();
})();
