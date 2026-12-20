(()=>{
 const previous=render;
 render=function(){previous();
  if(!document.querySelector('nav [data-view="获客雷达"]')){const b=document.createElement('button');b.dataset.view='获客雷达';b.textContent='◎　获客雷达';document.querySelector('nav').append(b)}
  if(view!=='获客雷达')return;
  history.replaceState(null,'','#radar');
  document.querySelector('#heading').textContent='获客雷达';
  document.querySelector('header p').textContent='描述目标客户，批量查找公开需求线索。';
  document.querySelector('#new').hidden=true;
  document.querySelector('main > .notice').hidden=true;
  document.querySelector('#page').innerHTML='<article class="card" id="radar-access">正在检查登录…</article>';
  cloudApi('me').then(()=>{if(view==='获客雷达')document.querySelector('#page').innerHTML='<iframe title="获客雷达" src="/redbook/radar/" style="display:block;width:100%;height:85vh;min-height:650px;border:0;border-radius:16px;background:white"></iframe>'}).catch(()=>{if(view==='获客雷达'){document.querySelector('#radar-access').innerHTML='<p>请先登录小红书工作台，即可使用获客雷达。</p><button id="radar-login">登录 / 注册</button>';document.querySelector('#radar-login').onclick=()=>{view='发现爆款';render()}}});
 };
 document.addEventListener('redbook-logout',()=>{if(view==='获客雷达')render()});
 // FIX(P1): 切换账户时刷新获客雷达视图
 document.addEventListener('redbook-auth',()=>{if(view==='获客雷达')render()});if(window.redbookInitialHash==='#radar')view='获客雷达';render();
})();
