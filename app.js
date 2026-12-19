const $=id=>document.getElementById(id);
const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const preset=['RAG 如何减少大模型幻觉？','文档分块大小有什么影响？','余弦相似度是怎么计算的？','黑洞是如何形成的？','为什么天空是蓝色的？','海洋潮汐是怎么产生的？','光合作用如何转化能量？','降噪耳机的工作原理是什么？','卫星定位需要几颗卫星？'];
const stages=['文档分块','向量化','余弦检索','重排','拼接上下文','生成回答'];
const titles=['文档分块','向量化结果','余弦检索','候选重排','上下文拼接','模拟回答'];
const icons=['layers','box','search','sort','file','spark'];
const notes=[
 ['向量化方式','TF-IDF 会突出当前片段中常见、在全库中稀少的字词。哈希嵌入将词项映射到 512 个桶，计算更紧凑，但不同词项可能落入同一个桶。两者都依赖字面匹配。'],
 ['分块大小','每个片段的字符上限，包含标点。优先在句末切开，太长的句子会被硬切。较短的片段更聚焦，也更容易丢失上下文。'],
 ['召回数量 Top-K','先按余弦相似度降序排列，只保留达到阈值且大于零的片段，再取前 K 个进入重排。通过阈值的片段不足时，召回数会小于 K。'],
 ['相似度阈值','余弦相似度小于此值的片段会被过滤。调高阈值能减少弱匹配，也可能漏掉相关内容。阈值为零时仍会排除零分。'],
 ['相似度分布','橙色点代表提问。蓝点是召回片段，灰点是其他片段。蓝点距中心越近，相对于本次最高分的相似度越高。角度与灰点位置只为分散显示，不代表片段间距离。点击蓝点可读原文。'],
 ['重排规则','每轮选择综合得分最高的剩余片段。得分 = 0.60 × 余弦相似度 + 0.40 × 查询词项覆盖率 − 0.25 × 与已选片段的最高相似度。首轮重复度为零。同分沿用原次序。点击任一行查看实际分项。']
];
let cfg={...Rag.defaults},idx,res,step=2,playing=false,paused=false,timer,toastTimer,question=preset[0],vectorKey='query';
const ranges=[['size','分块大小',30,160,5,' 字'],['k','召回数量 Top-K',1,10,1,''],['threshold','相似度阈值',0,1,.01,'']];
const format=(key,val)=>key==='threshold'?val.toFixed(2):val;
const hint=i=>`<button class="hint" data-note="${i}" aria-label="${notes[i][0]}说明">${icon('info',16)}</button>`;
const headButton=(id,text,type='list')=>`<button class="outline" id="${id}">${icon(type,16)}${text}</button>`;
const noHits='<div class="empty">没有片段达到召回条件。<br>请降低相似度阈值，或换个关键词试试。</div>';
const badge=s=>`<span class="tag">${s}</span>`;
function toast(msg){$('toast').textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',2200)}
function show(title,html){
  $('modalTitle').textContent=title;$('modal').innerHTML=html;
  if(!$('dialog').open)$('dialog').showModal();
  $('modal').scrollTop=0;
}
function mark(text){
  const keys=[...res.query].filter(s=>s.length>1).sort((a,b)=>b.length-a.length);
  return keys.length?escapeText(text).replace(new RegExp(keys.join('|'),'gi'),s=>'<mark>'+s+'</mark>'):escapeText(text);
}
function chunk(c,extra=''){
  return `<button class="chunk" data-chunk="${c.id}"><span class="row"><b>${c.title}</b><small>${c.id} · ${c.end-c.start} 字 ${extra}</small></span><p>${mark(c.text)}</p></button>`;
}
function inspect(id){
  const c=res.all.find(x=>x.id===id),r=res.ranked.find(x=>x.id===id);
  const full=Array.from(c.body);
  show(c.title,`<div class="flex">${badge(id)}${badge(c.category)}<small>第 ${c.start+1}–${c.end} 字 · 余弦相似度 ${c.score.toFixed(4)}</small></div>
    <p>${full.slice(0,c.start).join('')}<mark style="background:var(--soft)">${c.text}</mark>${full.slice(c.end).join('')}</p>
    <br><div class="note"><b>命中词项</b><p>${escapeText(c.matches.join(' · ')||'无共同词项')}</p>
    ${r?`<p>召回第 ${r.rank} 名，重排后第 ${res.ranked.indexOf(r)+1} 名</p><p>综合得分 ${r.value.toFixed(4)} ≈ 0.60 × ${r.score.toFixed(4)} + 0.40 × ${r.coverage.toFixed(4)} − 0.25 × ${r.duplicate.toFixed(4)}</p>`:''}</div><br>${headButton('toVector','查看片段向量','box')}`);
  $('toVector').onclick=()=>{$('dialog').close();vectorKey=id;go(1)};
}
function fullList(type){
  const docs=type==='docs',scores=type==='scores';
  show(docs?'中文文档库 · '+library.length+' 篇':scores?'全部相似度得分':'全部片段',
   '<input type="search" id="filter" placeholder="搜索标题、编号或正文" aria-label="搜索"><div id="found" class="banner"></div><div class="stack" id="items"></div>');
  function filter(){
    const value=$('filter').value.trim().toLowerCase();
    const rows=(docs?library:scores?res.all:idx.chunks).filter(c=>[c.id,c.title,c.category,c.text||c.body].join(' ').toLowerCase().includes(value));
    $('found').textContent='共 '+rows.length+(docs?' 篇文档':' 个片段')+(scores?' · '+res.passed.length+' 个通过阈值，召回前 '+cfg.k+' 个':'');
    $('items').innerHTML=rows.map(c=>docs?`<article class="quote"><div class="row">${c.title}<small>${c.id} · ${c.category}</small></div><p>${c.body}</p></article>`:chunk(c,scores?' · '+c.score.toFixed(4)+(res.hits.some(x=>x.id===c.id)?' · 已召回':''):'')).join('')||'<div class="empty">未找到匹配内容</div>';
  }
  $('filter').oninput=filter;filter();$('filter').focus();
}
function plot(){
  const pos=(a,r)=>[180+Math.cos(a)*r*1.16,146+Math.sin(a)*r];
  let lines='',points='',others='';
  const n=res.hits.length,top=res.hits[0]?.score||1;
  res.all.slice(n).forEach((c,i)=>{
    const h=Rag.hash(c.id+'plot'),[x,y]=pos(i*2.4,83+(h%55));
    others+=`<circle cx="${x}" cy="${y}" r="${2.6+h%4*.55}" fill="#95aaca" opacity="${.37+h%6*.08}"><title>${c.title} · ${c.score.toFixed(3)}</title></circle>`;
  });
  res.hits.forEach((c,i)=>{
    const a=-.9+Math.PI*2*i/n,[x,y]=pos(a,46+56*(1-c.score/top));
    lines+=`<path d="M180 146L${x} ${y}" stroke="#6498ff" stroke-width="1.6" stroke-dasharray="4 4"/>`;
    points+=`<g class="point" role="button" tabindex="0" data-chunk="${c.id}" aria-label="${c.title} ${c.score.toFixed(3)}"><title>${c.title} · ${c.score.toFixed(3)}</title><circle cx="${x}" cy="${y}" r="13" fill="#377aff" fill-opacity=".14"/><circle cx="${x}" cy="${y}" r="7.5" fill="#387bff" stroke="white" stroke-width="2"/><text x="${x+Math.cos(a)*20}" y="${y+Math.sin(a)*20+4}" text-anchor="middle">${i+1}</text></g>`;
  });
  return `<svg class="plot" viewBox="0 0 360 296" aria-label="相似度分布"><defs><radialGradient id="glow"><stop stop-color="#75b4ff" stop-opacity=".25"/><stop offset="1" stop-color="#6ea2ff" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="180" cy="146" rx="151" ry="135" fill="url(#glow)"/>
    ${[43,85,128].map(r=>`<ellipse cx="180" cy="146" rx="${r*1.16}" ry="${r}" stroke="#98b4e2" stroke-opacity=".48" stroke-dasharray="3 4" fill="none"/>`).join('')}
    ${others+lines}<circle cx="180" cy="146" r="16" fill="#ff9933" opacity=".2"/><circle cx="180" cy="146" r="9" fill="#ff9328" stroke="white" stroke-width="2"/>${points}</svg>
    <div class="legend">${['提问','召回片段','其他片段'].map((v,i)=>`<i style="--dot:${['#ff9328','#387bff','#adbed7'][i]}">${v}</i>`).join('')}</div>`;
}
function results(){
  const hits=res.hits.map(c=>`<button data-chunk="${c.id}" class="hit"><span class="rank">${c.rank}</span><b>${c.title}</b><div class="score"><div class="bar"><i style="width:${100*c.score/res.hits[0].score}%"></i></div>${c.score.toFixed(3)}</div><span></span><span class="snip">${mark(c.text)}</span></button>`).join('');
  return `<div class="split"><div class="column"><div class="toolbar"><h3>召回片段 <small>（${res.hits.length}）</small></h3><div class="flex meta">相似度 ${icon('sort',16)}</div></div><div>${hits||noHits}</div></div>
    <div class="column chart"><div class="toolbar"><div class="flex"><h3>相似度分布</h3>${hint(4)}</div><small>共 ${res.all.length} 个片段</small></div>${plot()}</div></div>`;
}
function vectors(){
  const sel=idx.chunks.find(x=>x.id===vectorKey);
  const v=sel?sel.vector:res.vector;
  const weights=[...v].sort((a,b)=>b[1]-a[1]);
  return `<div class="column"><div class="toolbar"><h3>${cfg.mode==='hash'?'哈希嵌入':'TF-IDF'} · ${idx.dim} 维</h3><select id="vectorPick" aria-label="选择向量"><option value="query">提问向量</option>${idx.chunks.map(c=>`<option value="${c.id}" ${c===sel?'selected':''}>${c.id} · ${c.title}</option>`).join('')}</select></div>
    <div class="note">${mark(sel?sel.text:question)}</div><br>
    <div class="banner">归一化后共有 ${v.size} 个非零${cfg.mode==='hash'?'哈希桶':'词项'}，按权重降序显示。条长相对于最大权重。</div>
    <div class="weights">${weights.map(([k,w])=>`<div class="weight"><div class="row">${escapeText(k)} <small>${w.toFixed(3)}</small></div><span class="bar"><i style="width:${w/weights[0][1]*100}%"></i></span></div>`).join('')}</div>
    ${v.size?'':'问题中没有文档库已知的词项。'}</div>`;
}
function rerank(){
  return `<div class="column"><div class="banner">综合考虑余弦相似度、词项覆盖率与片段重复度。点击片段可查看计算过程。</div><div class="rankgrid meta"><span>名次</span><span>片段标题</span><span>相似度</span><span>覆盖率</span><span>重复度</span><span>原排名</span></div>
   ${res.ranked.map((r,i)=>`<button data-chunk="${r.id}" class="rankgrid" style="--dy:${(r.rank-i-1)*72}px"><span class="rank">${i+1}</span><span class="clip">${r.title}<br><small>${r.id} · 得分 ${r.value.toFixed(3)}</small></span><span>${r.score.toFixed(3)}</span><span>${Math.round(r.coverage*100)}%</span><span>${r.duplicate.toFixed(3)}</span><span class="${r.rank>i+1?'up':r.rank<i+1?'down':'muted'}">${r.rank} ${r.rank>i+1?'↑'+(r.rank-i-1):r.rank<i+1?'↓'+(i+1-r.rank):'–'}</span></button>`).join('')||noHits}</div>`;
}
function promptText(){return '请仅根据以下材料回答，标注引用编号。证据不足时说明无法回答。\n\n'+(res.context||'（无材料）')+'\n\n问题：'+question}
function render(){
  const count=res.hits.length,chars=Array.from(res.context).length;
  const stats=[idx.chunks.length+' 个片段',idx.dim+' 维','Top '+cfg.k,count+' 个片段',chars+' 字',res.picks.length+' 条引用'];
  $('steps').classList.toggle('running',playing||paused);
  $('steps').innerHTML=stages.map((s,i)=>`<button class="step ${i===step?'active':i<step?'done':''}" aria-pressed="${i===step}" data-step="${i}">${art(i)}<strong>${s}</strong><small>${stats[i]}</small>${i<5?'<i class="join"></i>':''}</button>`).join('');
  $('status').className=playing||paused?'busy':'';
  $('status').textContent=playing?'运行中':paused?'已暂停':'已完成';
  $('prev').disabled=step===0;$('next').disabled=step===5;
  $('run').innerHTML=icon(playing?'pause':'play',19)+(playing?'暂停流程':paused?'继续运行':'运行流程');
  const tags=[library.length+' 篇文档',idx.chunks.length+' 个片段','Top '+cfg.k,count+' 个候选',chars+' 字','抽取式'];
  const controls=[headButton('all','搜索片段','search'),'',
    headButton('all','全部得分'),headButton('rule','重排规则','info'),headButton('copy','复制提示词','copy'),headButton('copy','复制回答','copy')];
  const body=[
    ()=>`<div class="column"><div class="banner">按句末标点优先切分，每块最多 ${cfg.size} 字，共得到 ${idx.chunks.length} 个片段。点击查看原文位置。</div><div class="stack" id="allChunks">${idx.chunks.map(c=>chunk(c)).join('')}</div></div>`,
    vectors,results,rerank,
    ()=>`<div class="column"><div class="banner">按重排后的次序拼接 ${count} 个片段，保留出处和引用编号。下方展示完整的模拟提示词。</div><pre>${escapeText(promptText())}</pre></div>`,
    ()=>`<div class="column"><div class="toolbar"><h3>${escapeText(question)}</h3></div><div class="answer">${res.picks.map(p=>`<p>${escapeText(p.text)}<button data-chunk="${res.ranked[p.ref-1].id}">[${p.ref}]</button></p>`).join('')||'现有材料不足以回答这个问题。请尝试降低阈值或修改问题。'}</div><div class="banner">本地模拟生成，从上下文中摘选原句或片段。点击引用可对照原文。</div><div class="stack">${res.picks.map(p=>{const c=res.ranked[p.ref-1];return `<button class="choice" data-chunk="${c.id}"><span>[${p.ref}] ${c.title}</span><small>${c.id}</small></button>`}).join('')}</div></div>`
  ];
  $('result').classList.toggle('animate',playing);
  $('result').innerHTML=`<div class="head"><h2>${icon(icons[step],22)}${titles[step]}${badge(tags[step])}</h2>${controls[step]}</div><div class="details">${body[step]()}</div>`;
  if(playing)document.querySelectorAll('.hit,.weight,#allChunks .chunk').forEach((el,i)=>el.style.animationDelay=Math.min(i,10)*65+'ms');
  if($('vectorPick'))$('vectorPick').onchange=e=>{vectorKey=e.target.value;render();$('vectorPick').focus()};
  if($('all'))$('all').onclick=()=>fullList(step===0?'chunks':'scores');
  if($('rule'))$('rule').onclick=()=>show(notes[5][0],'<p>'+notes[5][1]+'</p>');
  if($('copy'))$('copy').onclick=async()=>{
    const str=step===4?promptText():document.querySelector('.answer').innerText;
    try{await navigator.clipboard.writeText(str);toast('已复制')}catch{show('请手动复制','<pre>'+escapeText(str)+'</pre>')}
  };
}
function stop(){clearTimeout(timer);playing=paused=false}
function go(i){stop();step=i;render()}
function compute(){
  stop();
  if(!idx||idx.size!==cfg.size||idx.mode!==cfg.mode){
    idx=Rag.index(library,cfg.size,cfg.mode);vectorKey='query';
  }
  question=$('question').value.trim();res=Rag.search(idx,question,cfg);
  document.querySelectorAll('[data-mode]').forEach(b=>{
    b.classList.toggle('active',b.dataset.mode===cfg.mode);b.setAttribute('aria-pressed',b.dataset.mode===cfg.mode);
  });
  ranges.forEach(([key,,min,max,,unit])=>{
    $(key).value=cfg[key];$(key).style.setProperty('--v',(cfg[key]-min)/(max-min)*100+'%');
    $(key+'Out').textContent=format(key,cfg[key])+unit;
  });
  render();
}
function schedule(){
  clearTimeout(timer);
  timer=setTimeout(()=>{
    step++;
    if(step===5)stop();
    render();if(playing)schedule();
  },2050/Number($('speed').value));
}
function run(){
  if(!question){$('question').focus();toast('请先输入问题');return}
  if(playing){stop();paused=true;render();return}
  if(!paused)step=0;
  paused=false;playing=true;render();schedule();
  if(innerWidth<=850){$('params').classList.remove('open');foldLabel();$('run').scrollIntoView({block:'start',behavior:'smooth'})}
}
function foldLabel(){
  const open=$('params').classList.contains('open');
  $('fold').setAttribute('aria-expanded',open);$('fold').innerHTML=icon('sliders',16)+(open?'收起参数':'调整参数')+icon('chevron',15);
}
document.querySelectorAll('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
$('libcount').textContent=library.length;
$('theme').innerHTML=icon('moon',20);
$('theme').onclick=()=>{
  const dark=document.documentElement.classList.toggle('dark');
  $('theme').innerHTML=icon(dark?'sun':'moon',20);$('theme').ariaLabel=dark?'切换浅色模式':'切换深色模式';
};
$('library').onclick=()=>fullList('docs');
$('guide').onclick=()=>show('使用指南',`<div class="stack">
  <div class="note"><b>从问题开始</b><p>选择预置问题或直接输入，结果会实时更新。点击「运行流程」播放六步动画，播放时可以暂停、变速或选择任意一步。</p></div>
  <div class="note"><b>比较检索结果</b><p>调整分块大小，观察片段总数和相似度。提高 Top-K 可看到更多候选，提高阈值则会过滤低分片段。列表条长相对于本次最高分。</p></div>
  <div class="note"><b>追踪证据</b><p>点击片段或图中蓝点查看原文，点「重排」比较名次，再点「生成回答」核对引用。所有计算在浏览器完成，不调用语言模型。字面相似不保证事实正确。</p></div></div>`);
$('presets').onclick=()=>show('预置问题','<div class="stack">'+preset.map((q,i)=>`<button class="choice" data-preset="${i}">${q}${q===question?icon('check'):''}</button>`).join('')+'</div>');
$('ranges').innerHTML=ranges.map(([key,label,min,max,inc],i)=>`<div class="range"><div class="row"><div><label for="${key}">${label}</label>${hint(i+1)}</div><output id="${key}Out" for="${key}"></output></div>
<input id="${key}" type="range" min="${min}" max="${max}" step="${inc}"><div class="row meta"><span>${format(key,min)}</span><span>${format(key,max)}</span></div></div>`).join('');
ranges.forEach(([key])=>$(key).oninput=e=>{cfg[key]=Number(e.target.value);compute()});
$('question').value=question;$('question').oninput=compute;
$('question').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();run()}};
$('speed').onchange=()=>{if(playing)schedule()};
$('fold').onclick=()=>{$('params').classList.toggle('open');foldLabel()};
$('run').onclick=run;$('prev').onclick=()=>go(step-1);$('next').onclick=()=>go(step+1);
$('reset').onclick=()=>{cfg={...Rag.defaults};$('question').value=preset[0];$('speed').value='1';step=2;vectorKey='query';compute();toast('已恢复默认配置')};
$('close').onclick=()=>$('dialog').close();
$('dialog').onclick=e=>{if(e.target!==$('dialog'))return;const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('dialog').close()};
document.addEventListener('click',e=>{
  const el=e.target.closest('button,[data-chunk]');if(!el)return;
  const d=el.dataset;
  if(d.mode){cfg.mode=d.mode;compute()}
  if(d.preset){$('question').value=preset[d.preset];$('dialog').close();step=2;compute()}
  if(d.step){go(Number(d.step));if(innerWidth<=850)$('steps').scrollIntoView({block:'start',behavior:'smooth'})}
  if(d.note)show(notes[d.note][0],'<p>'+notes[d.note][1]+'</p>');
  if(d.chunk){if(playing)run();inspect(d.chunk);}
});
$('result').addEventListener('keydown',e=>{if(e.target.matches('.point')&&['Enter',' '].includes(e.key)){e.preventDefault();inspect(e.target.dataset.chunk)}});
for(const name of ['pointerover','pointerout'])$('result').addEventListener(name,e=>{
  const el=e.target.closest('.point,.hit');if(!el)return;
  document.querySelectorAll('[data-chunk="'+el.dataset.chunk+'"]').forEach(x=>x.classList.toggle('focus',name==='pointerover'));
});
foldLabel();compute();
