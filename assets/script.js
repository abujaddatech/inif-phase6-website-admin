const menu=document.querySelector('.menu');const nav=document.querySelector('nav');if(menu){menu.addEventListener('click',()=>nav.classList.toggle('open'));document.querySelectorAll('nav a').forEach(a=>a.addEventListener('click',()=>nav.classList.remove('open')))}

const archive=document.querySelector('[data-announcement-archive]');
function renderArchive(posts){
  if(!archive)return;
  archive.innerHTML=posts.length
    ? posts.map(p=>`<article class="archive-card"><div class="archive-meta"><span>${p.category||'SCHOOL UPDATE'}</span><time>${p.date||''}</time></div><h3>${p.title}</h3><p>${p.text||''}</p><a href="${p.link||'index.html#news'}">${p.linkText||'Read full post →'}</a></article>`).join('')
    : '<div class="empty-state"><h2>No published announcements</h2><p>Please check back for the latest school updates.</p></div>';
}
if(archive){
  archive.innerHTML='<div class="loading-state" role="status" aria-live="polite">Loading announcements…</div>';
  fetch('/api/public/content')
    .then(r=>r.ok?r.json():Promise.reject(new Error('Unable to load announcements')))
    .then(d=>renderArchive((d.announcements||[]).map(p=>({category:(p.category||'SCHOOL UPDATE').toUpperCase(),date:p.date,title:p.title,text:p.text,link:p.link||'index.html#news',linkText:'Read full post →'}))))
    .catch(()=>renderArchive(getPublishedAnnouncements()));
}

const observer=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)e.target.classList.add('show')}),{threshold:.08});document.querySelectorAll('.section,.stats,.cta').forEach(e=>{e.classList.add('reveal');observer.observe(e)});

// Public admin-post feed prototype.
// Phase 1.2: posts rotate every 2 seconds. In the management-system phase,
// this same renderer can consume posts returned by the admin API/database.
const fallbackPosts = [
  {image:"assets/images/school.jpg",alt:"Al-Imamu Nafi'i Academy campus",category:"SCHOOL UPDATE",date:"May 15, 2026",title:"Welcome to the 2026/2027 Academic Session",text:"Admissions are now open. Follow this space for important school announcements, activities, events and updates from the administration.",link:"admissions.html",linkText:"Read full post →"},
  {image:"assets/images/students-secondary.png",alt:"Students during Qur’an learning",category:"QUR’AN & HIFZ",date:"School Update",title:"Growing in Qur’an, knowledge and character",text:"Follow the latest learning moments and Qur’anic development from our students.",link:"programs.html",linkText:"Explore program →"},
  {image:"assets/images/students-young.png",alt:"Young learners at the school",category:"SCHOOL LIFE",date:"School Update",title:"Moments from our students",text:"A glimpse into the learning environment, activities and everyday life of our young learners.",link:"gallery.html",linkText:"View photos →"}
];
function getPublishedAnnouncements(){try{const stored=JSON.parse(localStorage.getItem('inifAdminDemo')||'null');if(stored?.announcements?.length){return stored.announcements.filter(a=>a.status==='published').sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(a=>({image:a.image||'assets/images/school.jpg',alt:a.title,category:(a.category||'SCHOOL UPDATE').toUpperCase(),date:a.date,title:a.title,text:a.text||'Read the latest update from Al-Imamu Nafi’i Academy.',link:a.link||'index.html#news',linkText:'Read full post →'}));}}catch(e){}return fallbackPosts;}
let publicPosts = getPublishedAnnouncements();
fetch('/api/public/content').then(r=>r.ok?r.json():Promise.reject()).then(d=>{
  publicPosts=(d.announcements||[]).sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(a=>({image:a.image||'assets/images/school.jpg',alt:a.title,category:(a.category||'SCHOOL UPDATE').toUpperCase(),date:a.date,title:a.title,text:a.text||'',link:a.link||'index.html#news',linkText:'Read full post →'}));
  if(window.__INIF_RENDER_ROTATOR) window.__INIF_RENDER_ROTATOR();
}).catch(()=>{});

const rotator = document.querySelector('.post-feature');
const transitionModes = ['flip', 'slide-up', 'slide-left', 'slide-right', 'flip-x', 'zoom', 'fade'];
window.__INIF_RENDER_ROTATOR = function(){ if (rotator && publicPosts.length) {
  rotator.classList.add('post-rotator');
  const featured = rotator.querySelector('.featured-post');
  const sidePosts = rotator.querySelectorAll('.mini-post');
  let postIndex = 0;

  function renderPost(post, target, mini=false) {
    if (!target) return;
    const img = target.querySelector('img');
    if (img) {
      img.src = post.image;
      img.alt = post.alt;
    }
    if (mini) {
      const small = target.querySelector('small');
      const h3 = target.querySelector('h3');
      const p = target.querySelector('p');
      const a = target.querySelector('a');
      if (small) small.textContent = post.category.replace(/^.. /, '');
      if (h3) h3.textContent = post.title;
      if (p) p.textContent = post.text;
      if (a) { a.href = post.link; a.textContent = post.linkText; }
    } else {
      const span = target.querySelector('.post-meta span');
      const time = target.querySelector('.post-meta time');
      const h3 = target.querySelector('h3');
      const p = target.querySelector('p');
      const a = target.querySelector('a');
      if (span) span.textContent = post.category;
      if (time) time.textContent = post.date;
      if (h3) h3.textContent = post.title;
      if (p) p.textContent = post.text;
      if (a) { a.href = post.link; a.textContent = post.linkText; }
    }
  }

  function rotatePosts() {
    const mode = transitionModes[Math.floor(Math.random() * transitionModes.length)];
    rotator.classList.remove(...transitionModes.map(m => `transition-${m}`));
    rotator.classList.add(`transition-${mode}`, 'is-changing-featured');

    setTimeout(() => {
      postIndex = (postIndex + 1) % publicPosts.length;
      const featuredPost = publicPosts[postIndex];
      const mini1 = publicPosts[(postIndex + 1) % publicPosts.length];
      const mini2 = publicPosts[(postIndex + 2) % publicPosts.length];

      renderPost(featuredPost, featured, false);
      renderPost(mini1, sidePosts[0], true);
      renderPost(mini2, sidePosts[1], true);

      // Restart the animation cleanly after the new post content is inserted.
      rotator.classList.remove('is-changing-featured');
    }, 650);
  }

  // Posts remain visible for 5 seconds before changing.
  setInterval(rotatePosts, 5000);
} }; window.__INIF_RENDER_ROTATOR();


// Phase 6 hardening: progressive media loading and resilient image fallbacks.
document.querySelectorAll('img').forEach((img,i)=>{if(i>0&&!img.hasAttribute('loading'))img.loading='lazy';if(!img.hasAttribute('decoding'))img.decoding='async';if(!img.hasAttribute('fetchpriority')&&i===0)img.fetchPriority='high';img.addEventListener('error',()=>{if(!img.dataset.fallback){img.dataset.fallback='1';img.src='assets/images/school.jpg';}})});
