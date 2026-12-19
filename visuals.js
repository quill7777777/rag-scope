// 六个步骤共用光源、描边和投影，各自绘制独立的矢量插图。
const paths={
  book:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
  db:'M4 6a8 3.5 0 1 0 16 0 8 3.5 0 1 0-16 0v12a8 3.5 0 0 0 16 0V6 M4 12a8 3.5 0 0 0 16 0',
  moon:'M20.9 14A9 9 0 0 1 10 3.1 9 9 0 1 0 20.9 14Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2v.2M12 17h.01',
  reset:'M3 4v6h6M3.5 10A9 9 0 1 1 5 18',
  sliders:'M3 5h4m4 0h10M3 12h11m4 0h3M3 19h5m4 0h9M7 3h4v4H7zM14 10h4v4h-4zM8 17h4v4H8z',
  chevron:'m6 9 6 6 6-6',next:'m9 6 6 6-6 6',prev:'m15 6-6 6 6 6',
  play:'M6 4q0-2 2-1l12 8q1.5 1 0 2L8 21q-2 1-2-1Z',pause:'M6 4h4v16H6ZM14 4h4v16h-4Z',
  flow:'M2 3h7v7H2zM15 14h7v7h-7zM9 6h6q3 0 3 3v5M15 18H9q-3 0-3-3v-5',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  list:'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',
  file:'M6 2h8l5 5v15H5V2h1m8 0v6h5M9 12h6m-6 4h6',
  clock:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM12 7v5l3 2',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.3',
  expand:'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6',
  close:'m6 6 12 12M18 6 6 18',
  copy:'M8 8h13v13H8zM15 5V3H3v12h2',
  bolt:'m14 2-11 12h8l-1 8 11-13h-8z',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  box:'m3 7 9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10',
  sort:'M4 6h11M4 12h8M4 18h5M18 10v11m-4-4 4 4 4-4',
  spark:'M10 4Q10 13 2 13Q10 13 10 22Q10 13 18 13Q10 13 10 4ZM19 2v6m-3-3h6',
  check:'M4 12l5 5L20 6',
  speed:'M3 18a10 10 0 1 1 18 0ZM12 14l4-5M6 12l1 1m5-7v1m5 6 1-1',
  dot:'M12 8a4 4 0 1 1 0 8 4 4 0 1 1 0-8'
};
function icon(name,size=18){
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${['play','pause'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-width="${['play','pause'].includes(name)?0:1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
function art(i){
  const [a,b,c]=[['#b2e4ff','#5b9eff','#255ee6'],['#e0caff','#a784ff','#7043ed'],['#a9ebff','#509aff','#1952e4'],['#9bf6e7','#30cfc3','#009791'],['#ffdf95','#ffba50','#fa8325'],['#e1ccff','#ac8aff','#7345f4']][i];
  const g='url(#g'+i+')',l='url(#l'+i+')',p='url(#p'+i+')';
  const layer=(y,fill)=>`<path d="M10 ${y}q-3 3 1 6l31 16q6 3 12 0l31-16q4-3 1-6L54 ${y-16}q-6-3-12 0Z" fill="${fill}" stroke="white" stroke-opacity=".76" stroke-width="1.6"/>`;
  const spark=(x,y,s)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0 -20Q2 -3 18 0Q2 3 0 20Q-2 3-18 0Q-2 -3 0-20" fill="white"/>`;
  let drawing='';
  if(i===0) drawing=`<g transform="rotate(-13 48 48)"><rect x="17" y="12" width="48" height="64" rx="7" fill="${l}" stroke="${a}" stroke-width="2"/></g>
  <g transform="rotate(6 54 46)"><rect x="29" y="13" width="48" height="64" rx="7" fill="${g}" stroke="#ecfaff" stroke-width="1.5"/>
  <path d="M39 25h16m-16 8h27m-27 24h27m-27 8h19" stroke="white" stroke-width="4" stroke-linecap="round"/>
  <rect x="21" y="40" width="64" height="10" rx="4" fill="${p}" stroke="white" stroke-width="1.2"/><path d="M24 45h58" stroke="${c}" stroke-width="2" stroke-dasharray="4 4"/></g>`;
  if(i===1){
    drawing=`<path d="M14 26 48 8l34 18v40L48 85 14 66Z" fill="${l}" opacity=".55"/><path d="M14 26 48 45 82 26 48 8Z" fill="${a}" opacity=".8"/><path d="M48 45v40l34-19V26Z" fill="${g}" opacity=".8"/>`;
    for(let z=0;z<3;z++)for(let x=0;x<3;x++)for(let y=0;y<3;y++){
      const X=48+(x-y)*17,Y=8+(x+y)*9.5+z*19;
      drawing+=`<path d="M${X} ${Y}${x<2?'l17 9.5m-17-9.5':''}${y<2?'l-17 9.5m17-9.5':''}${z<2?'v19':''}" stroke="white" stroke-width="1.2" opacity=".95" fill="none"/><circle cx="${X}" cy="${Y}" r="4.5" fill="${g}" stroke="#faf5ff" stroke-width="1"/>`;
    }
  }
  if(i===2)drawing=`<path d="M58 58 80 80" stroke="${c}" stroke-width="14" stroke-linecap="round"/><path d="M59 57 81 79" stroke="${g}" stroke-width="10" stroke-linecap="round"/>
  <circle cx="41" cy="40" r="31" fill="${p}" stroke="${g}" stroke-width="8"/><circle cx="41" cy="40" r="26" fill="none" stroke="white" stroke-width="2"/>
  <path d="m26 47 11-15 11 14 9-17" fill="none" stroke="${b}" stroke-width="2"/>${[[26,47],[37,32],[48,46],[57,29]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4.5" fill="${g}" stroke="white"/>`).join('')}`;
  if(i===3)drawing=[0,1,2].map(j=>`<g transform="translate(9 ${11+j*24})"><rect width="${77-15*j}" height="18" rx="5" y="2" fill="${c}"/><rect width="${77-15*j}" height="17" rx="5" fill="${g}" stroke="white" stroke-width="1.3"/><circle cx="10" cy="8.5" r="3" fill="white"/><path d="M20 8.5H${68-j*15}" stroke="white" stroke-opacity=".85" stroke-width="3" stroke-linecap="round"/></g>`).join('')+`<path d="M75 41v34m-10-9 10 10 10-10" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
  if(i===4)drawing=layer(57,c)+layer(43,g)+layer(29,g)+`<path d="m32 30 16-8m-6 14 17-9" stroke="white" stroke-width="3.6" stroke-linecap="round"/>`;
  if(i===5)drawing=`<path d="M10 32Q10 12 30 12H66Q86 12 86 32V50Q86 70 66 70H43L25 83Q21 85 21 80V68Q10 64 10 50Z" fill="${g}" stroke="${a}" stroke-width="1.3"/>${spark(45,42,1.1)+spark(64,28,.45)}`;
  return `<svg class="art" viewBox="0 0 96 96" aria-hidden="true"><defs>${[[a,b,c],['#fff',a,b],['#fff','#e3f5ff',a]].map((s,j)=>`<linearGradient id="${['g','l','p'][j]+i}" x1="0%" y1="0%" x2="75%" y2="100%"><stop stop-color="${s[0]}"/><stop offset=".56" stop-color="${s[1]}"/><stop offset="1" stop-color="${s[2]}"/></linearGradient>`).join('')}</defs><g style="filter:drop-shadow(0 4px 3px ${c}33)">${drawing}</g></svg>`;
}
