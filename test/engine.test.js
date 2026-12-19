const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../engine');
const docs=require('../library');
const q='RAG 如何减少大模型幻觉？';
const ix=R.index(docs,80,'tfidf');
const run=(opts={})=>R.search(ix,q,opts);
test('中文库至少 40 篇，编号、标题、正文互不重复',()=>{
  assert.ok(docs.length>=40);
  for(const key of ['id','title','body'])assert.equal(new Set(docs.map(x=>x[key])).size,docs.length);
  assert.ok(docs.every(d=>/[\u4e00-\u9fff]/.test(d.body)&&d.body.length>=60));
});
test('优先在句末分块，长句硬切，完整保留 Unicode 码点',()=>{
  const chunks=R.split([{id:'A',body:'你好。甲🌙乙丙丁戊'}],4);
  assert.deepEqual(chunks.map(c=>c.text),['你好。','甲🌙乙丙','丁戊']);
  assert.deepEqual(chunks.map(c=>c.start),[0,3,7]);
  assert.throws(()=>R.split(docs,0),RangeError);
  assert.deepEqual(R.split([],1),[]);
});
test('全库在多种块长下均无丢字、越界或跨文档拼接',()=>{
  for(const n of [30,55,80,160]){
    const chunks=R.split(docs,n);
    for(const d of docs)assert.equal(chunks.filter(c=>c.source===d.id).map(c=>c.text).join(''),d.body);
    assert.ok(chunks.every(c=>Array.from(c.text).length<=n));
  }
  assert.ok(R.split(docs,30).length>R.split(docs,160).length);
});
test('向量已归一化，完全匹配居首，零分过滤，平分按编号排序',()=>{
  const tiny=R.index(['月球','月球轨道','潮汐','月球'].map((body,i)=>({id:'A'+i,body,title:body})),80,'tfidf');
  const s=R.search(tiny,'月球',{threshold:0});
  assert.ok(Math.abs(s.hits[0].score-1)<1e-10);
  assert.deepEqual(s.hits.map(x=>x.source),['A0','A3','A1']);
  for(const c of tiny.chunks)assert.ok(Math.abs(R.dot(c.vector,c.vector)-1)<1e-10);
});
test('余弦降序、阈值包含等号、Top-K 限制候选数',()=>{
  const s=run();
  assert.ok(s.all.every((c,i)=>i===0||c.score<=s.all[i-1].score));
  assert.equal(run({k:2}).hits.length,2);
  assert.equal(run({k:9}).hits.length,9);
  assert.equal(run({threshold:s.hits[1].score}).hits.length,2);
  assert.deepEqual(run({threshold:1}).picks,[]);
  assert.equal(run({threshold:1}).context,'');
});
test('哈希嵌入有 512 维，结果可复现且与 TF-IDF 有区别',()=>{
  const hash=R.index(docs,80,'hash');
  assert.equal(hash.dim,512);
  const a=R.search(hash,q),b=R.search(hash,q);
  assert.deepEqual(a.hits.map(c=>c.score),b.hits.map(c=>c.score));
  assert.notEqual(a.hits[0].score,run().hits[0].score);
});
test('贪心重排能改变次序，保留全部召回项，逐轮重复度正确',()=>{
  const {ranked,hits}=run();
  assert.deepEqual(ranked.map(c=>c.rank),[1,2,4,3,5]);
  assert.deepEqual(new Set(ranked.map(c=>c.id)),new Set(hits.map(c=>c.id)));
  ranked.forEach((c,i)=>{
    const dup=Math.max(0,...ranked.slice(0,i).map(d=>R.dot(c.vector,d.vector)));
    assert.ok(Math.abs(c.duplicate-dup)<1e-12);
    assert.ok(Math.abs(c.value-(.6*c.score+.4*c.coverage-.25*dup))<1e-12);
  });
});
test('提示材料遵循重排顺序，每条引用都来自相应原文',()=>{
  for(const question of [q,'卫星定位需要几颗卫星？','黑洞是如何形成的？']){
    const {context,ranked,picks}=R.search(ix,question);
    assert.ok(picks.length>=1&&picks.length<=3);
    ranked.forEach((c,i)=>assert.ok(context.split('\n\n')[i].startsWith('['+(i+1)+'] 《'+c.title+'》')));
    picks.forEach(p=>assert.ok(ranked[p.ref-1].text.includes(p.text)));
    const answer=picks.map(p=>p.text).join('');
    if(question.startsWith('卫星'))assert.match(answer,/四颗卫星/);
    if(question.startsWith('黑洞'))assert.doesNotMatch(answer,/岩浆/);
  }
});
test('空查询、词表外输入与空库安全拒答',()=>{
  for(const mode of ['hash','tfidf']){
    for(const query of ['','🦖','Qzxw98765']){
      const s=R.search(R.index(docs,80,mode),query,{threshold:0});
      assert.deepEqual(s.hits,[]);assert.deepEqual(s.picks,[]);
    }
    assert.equal(R.search(R.index([],80,mode),q).context,'');
  }
});
