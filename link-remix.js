(()=>{
 const style=document.createElement('style');style.textContent=`
 .live-search:has(#workspace:not([hidden])) > .notice{display:none}
 .live-search #workspace > .search-account{margin:8px 0;font-size:13px;gap:12px;flex-wrap:wrap}
 .live-search #workspace > .search-account button{padding:6px 10px;font-size:13px}
 .live-search #workspace > article.card{margin-top:0;padding:20px}
 .live-search #query + small{margin-top:10px;font-size:12px}
 .live-search #msg{margin:10px 0;font-size:13px;line-height:1.5}
 .live-search #msg:empty{display:none}
 #page .discovery-tabs > p{display:none}
 #link-remix{margin:12px 0 0;border-top:1px solid #f4dce7;padding-top:12px}
 #link-remix summary{cursor:pointer;color:#ad416e;font-size:14px;list-style:none;width:fit-content;border:1px solid #efd3e0;border-radius:8px;padding:6px 12px}
 #link-remix summary::-webkit-details-marker{display:none}
 #link-remix summary:after{content:' ＋'}
 #link-remix[open] summary:after{content:' −'}
 #link-remix form{margin-top:14px}
 #link-remix label{font-size:14px}
 #link-remix [role=status]:empty{display:none}
 @media(max-width:600px){.live-search #workspace > article.card{padding:14px}.live-search #query{display:flex;flex-wrap:wrap}.live-search #query input{width:100%;min-width:0;flex:1 1 100%}.live-search #query select{min-width:0;flex:1}.live-search #query button{flex:0 0 auto}}
 `;document.head.append(style);
 const previous=render;
 render=function(){previous();if(view!=='发现爆款')return;
  const host=document.querySelector('#page');if(!host||host.querySelector('#link-remix'))return;
  const card=host.querySelector('#query')?.closest('article');if(!card)return;
  const box=document.createElement('details');box.id='link-remix';box.innerHTML='<summary>链接复刻</summary><form><label>想参考哪篇笔记？<textarea name="share" rows="2" maxlength="5000" required placeholder="在小红书点「分享 → 复制链接」，把内容放在这里"></textarea></label><button type="submit">开始复刻</button><p role="status"></p></form>';
  card.append(box);
  const workspace=host.querySelector('#workspace'),account=workspace.querySelector('.account');
  workspace.prepend(card);card.after(account);account.classList.add('search-account');
  box.querySelector('form').onsubmit=async e=>{e.preventDefault();const b=box.querySelector('button'),msg=box.querySelector('[role=status]');b.disabled=true;msg.textContent='正在识别笔记…';try{const n=await cloudApi('analysis/resolve',{share:box.querySelector('textarea').value});await Workbench.remixNote(n);box.open=false;msg.textContent=''}catch(err){msg.textContent=err.message}finally{b.disabled=false}};
 };render();
})();
