const Rag = (() => {
  const defaults = {size:80,k:5,threshold:0.05,mode:'tfidf'};
  function split(documents, size) {
    if (!Number.isInteger(size) || size < 1) throw RangeError('分块长度应为正整数');
    const chunks=[];
    for (const doc of documents) {
      let rest=Array.from(doc.body), seq=1, start=0;
      while(rest.length) {
        let end=Math.min(size,rest.length);
        if(end < rest.length){
          for(let j=end;j>=Math.ceil(end*.38);j--) {
            if(/[。！？；\n]/.test(rest[j-1])) {end=j;break;}
          }
        }
        const text=rest.splice(0,end).join('');
        chunks.push({...doc,text,start,end:start+end,id:doc.id+'-'+String(seq++).padStart(2,'0'),source:doc.id});
        start+=end;
      }
    }
    return chunks;
  }
  function terms(text){
    const out=[];
    for(const word of text.toLowerCase().match(/[\p{Script=Han}]+|[a-z0-9]+(?:-[a-z0-9]+)*/gu)||[]){
      if(/^[a-z0-9]/.test(word)) {out.push(word);continue;}
      const chars=Array.from(word);
      chars.forEach((c,i)=>{
        if(!'的是了和与在为有对会让可把中也等将吗呢怎什如何么样'.includes(c)) out.push(c);
        if(i && !['什么','如何','怎么','为何','哪些','么是','为什','样的','的吗','才能'].includes(chars[i-1]+c))out.push(chars[i-1]+c);
      });
    }
    return out;
  }
  function hash(s){
    let h=2166136261;
    for (const c of s) h=Math.imul(h^c.codePointAt(0),16777619);
    return h>>>0;
  }
  function dot(a,b){
    let sum=0;
    for (const [t,w] of a) sum+=w*(b.get(t)||0);
    return Math.min(1,sum);
  }
  function index(docs,size,mode){
    const chunks=split(docs,size),df=new Map();
    for(const c of chunks){
      c.terms=terms(c.text);
      for(const t of new Set(c.terms))df.set(t,(df.get(t)||0)+1);
    }
    function embed(list) {
      const v=new Map();
      for(const t of list) {
        if(!df.has(t)) continue;
        const key=mode==='hash'?'#'+hash(t)%512:t;
        v.set(key,(v.get(key)||0)+1);
      }
      let n=0;
      for (const [k,f] of v){
        const weight=(1+Math.log(f))*(mode==='hash'?1:1+Math.log((1+chunks.length)/(1+df.get(k))));
        v.set(k,weight);n+=weight*weight;
      }
      for (const [k,w] of v) v.set(k,w/Math.sqrt(n));
      return v;
    }
    for(const c of chunks)c.vector=embed(c.terms);
    return {chunks,embed,mode,size,dim:mode==='hash'?512:df.size};
  }
  function rank(input){
    const result=[],pool=input.slice();
    while(pool.length){
      const scores=pool.map(c=>{
        const duplicate=Math.max(0,...result.map(r=>dot(r.vector,c.vector)));
        const value=.6*c.score+.4*c.coverage-.25*duplicate;
        return {...c,duplicate,value};
      });
      scores.sort((a,b)=>b.value-a.value||a.rank-b.rank);
      result.push(scores[0]);
      pool.splice(pool.findIndex(c=>c.id===scores[0].id),1);
    }
    return result;
  }
  function answer(ranked,query){
    const picks=[];
    // 以问题中最先与候选标题匹配的内容词为主题，降低只匹配“形成”等通用词的噪声。
    const strong=[...query].filter(t=>t.length>1 || /[a-z0-9]/.test(t));
    const focus=strong.find(t=>ranked.some(c=>c.title.toLowerCase().includes(t)));
    const best=Math.max(0,...ranked.map(c=>c.matches.length));
    for (let i=0;i<ranked.length && picks.length<3;i++){
      const c=ranked[i];
      if(c.matches.length<best*.45)continue;
      if(strong.length && !strong.some(t=>c.matches.includes(t)))continue;
      if(focus && !c.matches.includes(focus) && !c.title.toLowerCase().includes(focus)
        && c.matches.filter(t=>strong.includes(t)).length<3)continue;
      const sentences=c.text.match(/[^。！？]+[。！？]?/gu)||[];
      const candidates=sentences.map((text,j)=>{
        const shared=[...new Set(terms(text))].filter(t=>query.has(t));
        return {j,hits:shared.reduce((n,t)=>n+Array.from(t).length,0)};
      }).filter(a=>a.hits>0);
      candidates.sort((a,b)=>b.hits-a.hits);
      if(!candidates.length)continue;
      const j=candidates[0].j;
      let text=sentences[j];
      if(j===0 && sentences[1] && (picks.length===0 || text.length<25))text+=sentences[1];
      if(!picks.some(p=>p.text===text))picks.push({text,ref:i+1});
    }
    return picks;
  }
  function search(idx,question,options={}){
    const {k,threshold}={...defaults,...options};
    const query=new Set(terms(question)),vector=idx.embed([...query]);
    const all=idx.chunks.map(c=>{
      const matches=[...query].filter(t=>c.terms.includes(t));
      return {...c,score:dot(vector,c.vector),coverage:matches.length/(query.size||1),matches};
    }).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
    const passed=all.filter(c=>c.score>0 && c.score>=threshold);
    const hits=passed.slice(0,k).map((c,i)=>({...c,rank:i+1}));
    const ranked=rank(hits);
    const context=ranked.map((c,i)=>'['+(i+1)+'] 《'+c.title+'》 '+c.id+'\n'+c.text).join('\n\n');
    return {question,query,vector,all,passed,hits,ranked,context,picks:answer(ranked,query)};
  }
  return {defaults,split,terms,hash,dot,index,search};
})();
if(typeof module!=='undefined') module.exports=Rag;
