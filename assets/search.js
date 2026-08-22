const pageIndex=[
{title:"Home",url:"index.html",text:"Al-Imamu Nafi’i Academy Gombe. Qur’anic memorization, Islamic studies, academic education, faith, character and knowledge."},
{title:"About Us",url:"about.html",text:"About Al-Imamu Nafi’i Academy, our mission, values, learning environment and commitment to Qur’anic and academic education."},
{title:"Programs",url:"programs.html",text:"Hifzul Qur’an, Islamic Studies and Academic Studies. Structured memorization, Tajweed, revision and modern academic learning."},
{title:"Admissions",url:"admissions.html",text:"Admissions, 2026/2027 academic session, application information, requirements, notices and registration."},
{title:"Gallery",url:"gallery.html",text:"School gallery, campus, students, learning activities and community moments."},
{title:"Announcements",url:"announcements.html",text:"School announcements, updates, events and important information from the administration."},
{title:"Contact",url:"contact.html",text:"Contact Al-Imamu Nafi’i Academy Gombe, school information and ways to reach the administration."}
];
function getSearchIndex(dynamic){
  const items=[...pageIndex];
  (dynamic?.announcements||[]).forEach(a=>items.push({title:a.title,url:a.link||'announcements.html',text:`${a.category||''} ${a.text||''} ${a.date||''}`}));
  (dynamic?.gallery||[]).forEach(g=>items.push({title:g.title,url:'gallery.html',text:`${g.type||''} ${g.caption||''} ${g.date||''}`}));
  return items;
}
async function runSearch(q){
  const results=document.getElementById('searchResults'),summary=document.getElementById('searchSummary');
  if(!results||!summary)return;
  const query=q.trim().toLowerCase();
  if(!query){summary.textContent='Enter a search term to begin.';results.innerHTML='';return;}
  summary.textContent='Searching…'; results.innerHTML='<div class="loading-state" role="status">Searching the website…</div>';
  let dynamic={};
  try{
    const r=await fetch('/api/public/content');
    if(!r.ok)throw new Error('Search API unavailable');
    dynamic=await r.json();
  }catch(e){
    dynamic={};
  }
  const terms=query.split(/\s+/).filter(Boolean);
  const matches=getSearchIndex(dynamic).map(item=>{
    const hay=`${item.title} ${item.text}`.toLowerCase();
    const score=terms.reduce((n,t)=>n+(hay.includes(t)?1:0),0);
    return {...item,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
  summary.textContent=`${matches.length} result${matches.length===1?'':'s'} for “${q}”`;
  results.innerHTML=matches.length
    ? matches.map(r=>`<article class="search-result-card"><span>RESULT</span><h2>${r.title}</h2><p>${r.text.slice(0,220)}${r.text.length>220?'…':''}</p><a class="text-link" href="${r.url}">Open page →</a></article>`).join('')
    : `<div class="empty-state"><h2>No results found</h2><p>Try another keyword such as admissions, Qur’an, gallery, programs or contact.</p></div>`;
}
const sf=document.getElementById('siteSearchForm');const si=document.getElementById('siteSearchInput');
if(sf&&si){
  const params=new URLSearchParams(location.search);const initial=params.get('q')||'';si.value=initial;
  runSearch(initial);
  sf.addEventListener('submit',e=>{e.preventDefault();const q=si.value.trim();history.replaceState({},'',`search.html${q?`?q=${encodeURIComponent(q)}`:''}`);runSearch(q);});
}
