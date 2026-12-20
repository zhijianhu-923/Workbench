/* Group related views without changing saved records or legacy deep links. */
(()=>{
 const previous=render;
 const groups=[{title:'数据复盘',home:'数据看板',tabs:[['数据看板','数据总览'],['账号复盘','账号 / 文章复盘']]},{title:'我的创作',home:'我的创作',tabs:[['我的创作','内容管理'],['发布排期','发布排期']]}];
 render=function(){
  previous();
  document.querySelector('#workspace-sections')?.remove();
  for(const group of groups){
   const active=group.tabs.some(([key])=>key===view);
   for(const [key] of group.tabs){
    const button=document.querySelector(`nav [data-view="${key}"]`);
    if(!button)continue;
    button.hidden=key!==group.home;
    if(key===group.home){button.textContent='◇　'+group.title;button.classList.toggle('active',active)}
   }
   if(!active)continue;
   document.querySelector('#heading').textContent=group.title;
   document.querySelector('header p').textContent=group.home==='数据看板'?'查看数据、对比同行、复盘内容。':'管理选题、草稿和发布安排。';
   const tabs=document.createElement('div');tabs.id='workspace-sections';tabs.className='discovery-tabs';tabs.setAttribute('aria-label',group.title);
   for(const [key,label] of group.tabs){const b=document.createElement('button');b.type='button';b.className='secondary'+(view===key?' active':'');b.textContent=label;b.setAttribute('aria-pressed',String(view===key));b.onclick=()=>go(key);tabs.append(b)}
   document.querySelector('#page').prepend(tabs);
  }
 };
 render();
})();
