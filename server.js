const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { URL } = require('url');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'content.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const PORT = Number(process.env.PORT || 8080);
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const COOKIE = 'inif_session';
const IS_PROD = process.env.NODE_ENV === 'production';
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || (IS_PROD ? '' : '@inif_admin');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@inif.edu.ng';
const WHATSAPP_NUMBER = (process.env.WHATSAPP_NUMBER || '2348061234567').replace(/\D/g, '');
const WHATSAPP_API_TOKEN = process.env.WHATSAPP_API_TOKEN || '';
const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;
const loginAttempts = new Map();

fs.mkdirSync(BACKUP_DIR, { recursive: true });

const defaultContent = {
  announcements: [
    {id:1,title:'2026/2027 Admissions Now Open',date:'2026-08-20',status:'published',audience:'Prospective families',category:'Admissions',text:'Applications for the 2026/2027 academic session are now open. Families are encouraged to review the admissions information and contact the school for guidance.',link:'admissions.html'},
    {id:2,title:'Welcome Back to a New Academic Session',date:'2026-08-18',status:'published',audience:'All families',category:'School Update',text:'We warmly welcome our learners and families to a new academic session filled with learning, character building and service.',link:'index.html#news'},
    {id:3,title:'Orientation Programme',date:'2026-08-14',status:'published',audience:'New students',category:'Events',text:'New students and families will receive orientation information through the school administration.',link:'index.html#news'},
    {id:4,title:'Staff Development Workshop',date:'2026-08-12',status:'draft',audience:'Staff',category:'Staff',text:'A professional development workshop is being prepared for staff members.',link:'index.html#news'}
  ],
  gallery: [
    {id:1,title:'Our school environment',type:'Campus',date:'2026',image:'assets/images/school.jpg',caption:'A view of Al-Imamu Nafi’i Academy and its learning environment.',status:'published'},
    {id:2,title:'Our students',type:'Students',date:'2026',image:'assets/images/students-secondary.png',caption:'Students learning and growing together in the academy community.',status:'published'},
    {id:3,title:'Young learners',type:'Students',date:'2026',image:'assets/images/students-young.png',caption:'Moments from the early learning community.',status:'published'},
    {id:4,title:'Qur’an-centred learning',type:'Learning',date:'2026',image:'assets/images/students-secondary.png',caption:'A glimpse of the academy’s Qur’anic and educational identity.',status:'published'}
  ],
  media: [
    {id:1,name:'school.jpg',type:'Image',path:'assets/images/school.jpg',alt:'Al-Imamu Nafi’i Academy campus'},
    {id:2,name:'students-secondary.png',type:'Image',path:'assets/images/students-secondary.png',alt:'Students at Al-Imamu Nafi’i Academy'},
    {id:3,name:'students-young.png',type:'Image',path:'assets/images/students-young.png',alt:'Young learners at Al-Imamu Nafi’i Academy'},
    {id:4,name:'badge.png',type:'Image',path:'assets/images/badge.png',alt:'Al-Imamu Nafi’i Academy school badge'}
  ],
  admissions: {session:'2026/2027',headline:'Applications are now open',intro:'Begin your child’s journey with a caring, values-led education at Al-Imamu Nafi’i Academy.',status:'Open',applicationLink:'#apply',posts:[
    {id:1,title:'2026/2027 Admission Now Open',date:'2026/2027 Session',text:'Applications and admission enquiries are now being received.',image:'assets/images/school.jpg',status:'published'},
    {id:2,title:'Qur\'an & Hifz Admission Notice',date:'Latest Notice',text:'Parents interested in the Qur’anic and Hifz pathway can contact the academy.',image:'assets/images/students-secondary.png',status:'published'},
    {id:3,title:'Admission Enquiries',date:'Administration',text:'For current fees, requirements and class availability, follow the latest official notice.',image:'assets/images/students-young.png',status:'published'}
  ]},
  settings: { whatsappNumber: WHATSAPP_NUMBER, whatsappMessage: 'Assalamu alaikum. I would like to make an enquiry about Al-Imamu Nafi’i Academy.' },
  activity: [{action:'System initialized',resource:'Phase 6 production backend',time:new Date().toISOString()}]
};

function readJSON(file, fallback) { try { return JSON.parse(fs.readFileSync(file,'utf8')); } catch { return fallback; } }
function writeJSON(file, value) { const tmp=file+'.tmp'; fs.writeFileSync(tmp, JSON.stringify(value,null,2)); fs.renameSync(tmp,file); }
if (!fs.existsSync(DATA_FILE)) writeJSON(DATA_FILE, defaultContent);
let content = readJSON(DATA_FILE, defaultContent);
let users = readJSON(path.join(DATA_DIR,'users.json'), null);
let sessions = new Map();

function hashPassword(password, salt=crypto.randomBytes(16).toString('hex')) {
  return new Promise((resolve,reject)=>crypto.scrypt(password,salt,64,(err,key)=>err?reject(err):resolve(`${salt}:${key.toString('hex')}`)));
}
function verifyPassword(password, stored) {
  return new Promise((resolve,reject)=>{ try { const [salt,hex]=stored.split(':'); crypto.scrypt(password,salt,64,(err,key)=>{ if(err) return reject(err); resolve(crypto.timingSafeEqual(Buffer.from(hex,'hex'),key)); }); } catch(e){ reject(e); }});
}
async function ensureAdmin(){
  if (IS_PROD && !process.env.ADMIN_PASSWORD) {
    throw new Error('ADMIN_PASSWORD must be set in production.');
  }
  const usersFile=path.join(DATA_DIR,'users.json');
  if(!users || !Array.isArray(users.users) || !users.users.length){
    users={users:[{id:'usr_admin',username:ADMIN_USERNAME,email:ADMIN_EMAIL,role:'super_admin',passwordHash:await hashPassword(ADMIN_PASSWORD),createdAt:new Date().toISOString()}]};
    writeJSON(usersFile,users);
    return;
  }
  // In production, the deployment-provided ADMIN_PASSWORD becomes the
  // initial super-admin password instead of relying on a packaged default hash.
  const admin=users.users.find(u=>(u.username||'').toLowerCase()===ADMIN_USERNAME.toLowerCase() || u.email?.toLowerCase()===ADMIN_EMAIL.toLowerCase());
  if(admin && process.env.ADMIN_PASSWORD){
    const matches=await verifyPassword(process.env.ADMIN_PASSWORD,admin.passwordHash);
    if(!matches){
      admin.passwordHash=await hashPassword(process.env.ADMIN_PASSWORD);
      writeJSON(usersFile,users);
    }
  }
}

function parseCookies(req){const out={};for(const p of (req.headers.cookie||'').split(';')){const i=p.indexOf('=');if(i>0)out[p.slice(0,i).trim()]=decodeURIComponent(p.slice(i+1).trim());}return out;}
function sessionFrom(req){const token=parseCookies(req)[COOKIE];const s=token?sessions.get(token):null;if(!s)return null;if(s.expires<Date.now()){sessions.delete(token);return null;}return s;}
function setCookie(res,name,value,maxAge){
  res.setHeader('Set-Cookie',`${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${IS_PROD?'; Secure':''}`);
}
function json(res,status,obj){const body=JSON.stringify(obj);res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(body);}
function text(res,status,body,type='text/plain'){res.writeHead(status,{'Content-Type':type});res.end(body);}
function securityHeaders(res){
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','SAMEORIGIN');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy','same-origin');
  res.setHeader('X-DNS-Prefetch-Control','on');
  if(IS_PROD) res.setHeader('Strict-Transport-Security','max-age=31536000; includeSubDomains');
}
function clientIp(req){return (req.headers['x-forwarded-for']||req.socket.remoteAddress||'unknown').split(',')[0].trim();}
function loginAllowed(ip){const now=Date.now();const a=loginAttempts.get(ip)||{count:0,reset:now+LOGIN_WINDOW_MS};if(now>a.reset){a.count=0;a.reset=now+LOGIN_WINDOW_MS;}if(a.count>=LOGIN_MAX_ATTEMPTS){loginAttempts.set(ip,a);return false;}a.count++;loginAttempts.set(ip,a);return true;}
function loginRetryAfter(ip){const a=loginAttempts.get(ip);return a?Math.max(1,Math.ceil((a.reset-Date.now())/1000)):1;}
function safePath(urlPath){const decoded=decodeURIComponent(urlPath);const normalized=path.normalize(decoded).replace(/^([.][.][/\\])+/, '');return path.join(ROOT, normalized.replace(/^[/\\]+/,''));}
function contentPublic(){return {announcements:content.announcements.filter(x=>x.status==='published'),gallery:content.gallery.filter(x=>x.status==='published'),admissions:{...content.admissions,posts:(content.admissions.posts||[]).filter(x=>x.status==='published')},settings:{whatsappNumber:content.settings?.whatsappNumber||WHATSAPP_NUMBER,whatsappMessage:content.settings?.whatsappMessage||defaultContent.settings.whatsappMessage}};}
function validateContent(next){
  if(!next || !Array.isArray(next.announcements)||!Array.isArray(next.gallery)||!Array.isArray(next.media)||!next.admissions) return 'Invalid content payload';
  if(next.announcements.length>500||next.gallery.length>500||next.media.length>1000) return 'Content limits exceeded';
  for(const a of next.announcements){if(!a.title||String(a.title).length>200||!['published','draft'].includes(a.status))return 'Invalid announcement';}
  for(const g of next.gallery){if(!g.title||String(g.title).length>200||!['published','draft'].includes(g.status))return 'Invalid gallery item';}
  if(!['Open','Coming Soon','Closed'].includes(next.admissions.status)) return 'Invalid admissions status';
  return null;
}
function requireAuth(req,res,csrf=true){const s=sessionFrom(req);if(!s){json(res,401,{error:'Authentication required'});return null;}if(csrf && ['POST','PUT','PATCH','DELETE'].includes(req.method) && req.headers['x-csrf-token']!==s.csrf){json(res,403,{error:'Invalid CSRF token'});return null;}return s;}
function requireSuperAdmin(req,res,csrf=true){const s=requireAuth(req,res,csrf);if(!s)return null;if(s.role!=='super_admin'){json(res,403,{error:'Super administrator permission required'});return null;}return s;}
function publicUser(u){return {id:u.id,username:u.username,email:u.email||'',role:u.role||'admin',createdAt:u.createdAt||null,active:u.active!==false};}
async function body(req){let raw='';for await(const c of req)raw+=c;if(raw.length>2_000_000)throw new Error('Payload too large');try{return JSON.parse(raw||'{}')}catch{throw new Error('Invalid JSON');}}
function addActivity(action,resource,admin){content.activity=content.activity||[];content.activity.unshift({action,resource,time:new Date().toISOString(),admin:admin.username||admin.email||'admin'});content.activity=content.activity.slice(0,100);}
function backup(){
  const stamp=new Date().toISOString().replace(/[:.]/g,'-');
  const contentTarget=path.join(BACKUP_DIR,`content-${stamp}.json`);
  fs.copyFileSync(DATA_FILE,contentTarget);
  const usersFile=path.join(DATA_DIR,'users.json');
  let usersTarget=null;
  if(fs.existsSync(usersFile)){
    usersTarget=path.join(BACKUP_DIR,`users-${stamp}.json`);
    fs.copyFileSync(usersFile,usersTarget);
  }
  const manifestName=`manifest-${stamp}.json`;
  const manifest={createdAt:new Date().toISOString(),content:path.basename(contentTarget),users:usersTarget?path.basename(usersTarget):null};
  fs.writeFileSync(path.join(BACKUP_DIR,manifestName),JSON.stringify(manifest,null,2));
  const manifests=fs.readdirSync(BACKUP_DIR)
    .filter(x=>x.startsWith('manifest-')&&x.endsWith('.json'))
    .sort()
    .reverse();
  for(const oldManifest of manifests.slice(14)){
    const old=readJSON(path.join(BACKUP_DIR,oldManifest),null);
    for(const name of [old?.content,old?.users,oldManifest]){
      if(name) {
        const target=path.join(BACKUP_DIR,path.basename(name));
        if(fs.existsSync(target)) fs.unlinkSync(target);
      }
    }
  }
  return manifest;
}
function backupStatus(){const files=fs.readdirSync(BACKUP_DIR).filter(x=>x.startsWith('manifest-')&&x.endsWith('.json')).sort().reverse();let latest=null;if(files.length)latest=readJSON(path.join(BACKUP_DIR,files[0]),null);return {count:files.length,latest,intervalHours:6,retentionSnapshots:14};}
async function sendWhatsApp(to,message){
  if(!WHATSAPP_API_TOKEN||!WHATSAPP_PHONE_NUMBER_ID) return {mode:'click_to_chat',url:`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`};
  const r=await fetch(`https://graph.facebook.com/v23.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`,{method:'POST',headers:{Authorization:`Bearer ${WHATSAPP_API_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to, type:'text',text:{body:message}})});
  const j=await r.json(); if(!r.ok) throw new Error(j.error?.message||'WhatsApp API error'); return {mode:'cloud_api',response:j};
}

async function handler(req,res){
  securityHeaders(res);
  const u=new URL(req.url,`http://${req.headers.host||'localhost'}`); const p=u.pathname;
  if(p==='/api/health') return json(res,200,{ok:true,service:'INIF Phase 6 backend',time:new Date().toISOString()});
  if(p==='/api/auth/me'&&req.method==='GET'){const s=sessionFrom(req);return s?json(res,200,{authenticated:true,username:s.username,email:s.email,role:s.role,csrfToken:s.csrf}):json(res,401,{authenticated:false});}
  if(p==='/api/auth/login'&&req.method==='POST'){try{const ip=clientIp(req);if(!loginAllowed(ip)){res.setHeader('Retry-After',String(loginRetryAfter(ip)));return json(res,429,{error:'Too many login attempts. Please try again later.'});}const b=await body(req);const username=String(b.username||b.email||'').trim().toLowerCase();const password=String(b.password||'');const user=users.users.find(x=>(x.username||'').toLowerCase()===username || x.email?.toLowerCase()===username);if(!user||!(await verifyPassword(password,user.passwordHash)))return json(res,401,{error:'Invalid username or password'});const token=crypto.randomBytes(32).toString('hex');const csrf=crypto.randomBytes(24).toString('hex');sessions.set(token,{userId:user.id,username:user.username||ADMIN_USERNAME,email:user.email||ADMIN_EMAIL,role:user.role,csrf,expires:Date.now()+SESSION_TTL_MS});addActivity('Admin signed in','Authentication',{email:user.email||ADMIN_EMAIL});writeJSON(DATA_FILE,content);setCookie(res,COOKIE,token,SESSION_TTL_MS/1000);return json(res,200,{ok:true,username:user.username||ADMIN_USERNAME,email:user.email||ADMIN_EMAIL,role:user.role,csrfToken:csrf});}catch(e){return json(res,400,{error:e.message});}}
  if(p==='/api/auth/logout'&&req.method==='POST'){const s=requireAuth(req,res,true);if(!s)return;const token=parseCookies(req)[COOKIE];if(token)sessions.delete(token);if(s){addActivity('Admin signed out','Authentication',s);writeJSON(DATA_FILE,content);}setCookie(res,COOKIE,'',0);return json(res,200,{ok:true});}
  if(p==='/api/public/content'&&req.method==='GET') return json(res,200,contentPublic());
  if(p==='/api/public/whatsapp'&&req.method==='GET'){const n=content.settings?.whatsappNumber||WHATSAPP_NUMBER;const msg=content.settings?.whatsappMessage||defaultContent.settings.whatsappMessage;return json(res,200,{number:n,message:msg,url:`https://wa.me/${n}?text=${encodeURIComponent(msg)}`});}
  if(p==='/api/admin/users'&&req.method==='GET'){const s=requireSuperAdmin(req,res,false);if(!s)return;return json(res,200,{users:(users.users||[]).map(publicUser)});}
  if(p==='/api/admin/users'&&req.method==='POST'){const s=requireSuperAdmin(req,res,true);if(!s)return;try{const b=await body(req);const username=String(b.username||'').trim();const email=String(b.email||'').trim().toLowerCase();const password=String(b.password||'');const role=String(b.role||'admin');if(!/^[A-Za-z0-9._-]{3,40}$/.test(username))return json(res,422,{error:'Username must be 3-40 characters and use only letters, numbers, dot, underscore or hyphen.'});if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json(res,422,{error:'Please enter a valid email address.'});if(password.length<8)return json(res,422,{error:'Password must be at least 8 characters.'});if(!['admin','editor'].includes(role))return json(res,422,{error:'Invalid administrator role.'});if((users.users||[]).some(u=>(u.username||'').toLowerCase()===username.toLowerCase()))return json(res,409,{error:'That username is already registered.'});if((users.users||[]).some(u=>(u.email||'').toLowerCase()===email))return json(res,409,{error:'That email address is already registered.'});const user={id:'usr_'+crypto.randomBytes(8).toString('hex'),username,email,role,passwordHash:await hashPassword(password),createdAt:new Date().toISOString(),active:true};users.users.push(user);writeJSON(path.join(DATA_DIR,'users.json'),users);addActivity('Registered administrator',username,s);writeJSON(DATA_FILE,content);backup();return json(res,201,{ok:true,user:publicUser(user)});}catch(e){return json(res,400,{error:e.message});}}
  if(p==='/api/admin/users/password'&&req.method==='PATCH'){const s=requireSuperAdmin(req,res,true);if(!s)return;try{const b=await body(req);const user=users.users.find(u=>u.id===String(b.id||''));const password=String(b.password||'');if(!user)return json(res,404,{error:'Administrator not found.'});if(password.length<8)return json(res,422,{error:'Password must be at least 8 characters.'});user.passwordHash=await hashPassword(password);writeJSON(path.join(DATA_DIR,'users.json'),users);addActivity('Reset administrator password',user.username,s);writeJSON(DATA_FILE,content);backup();return json(res,200,{ok:true});}catch(e){return json(res,400,{error:e.message});}}
  if(p==='/api/admin/users'&&req.method==='DELETE'){const s=requireSuperAdmin(req,res,true);if(!s)return;try{const b=await body(req);const id=String(b.id||'');const target=users.users.find(u=>u.id===id);if(!target)return json(res,404,{error:'Administrator not found.'});if(target.id==='usr_admin' || target.username===ADMIN_USERNAME)return json(res,422,{error:'The primary administrator cannot be removed.'});if(target.id===s.userId)return json(res,422,{error:'You cannot remove your own account.'});users.users=users.users.filter(u=>u.id!==id);writeJSON(path.join(DATA_DIR,'users.json'),users);addActivity('Removed administrator',target.username,s);writeJSON(DATA_FILE,content);backup();return json(res,200,{ok:true});}catch(e){return json(res,400,{error:e.message});}}
  if(p==='/api/admin/data'&&req.method==='GET'){const s=requireAuth(req,res,false);if(!s)return;return json(res,200,content);}
  if(p==='/api/admin/data'&&req.method==='PUT'){const s=requireAuth(req,res,true);if(!s)return;try{const next=await body(req);const err=validateContent(next);if(err)return json(res,422,{error:err});next.activity=content.activity;content=next;addActivity('Saved content','Website content',s);writeJSON(DATA_FILE,content);backup();return json(res,200,content);}catch(e){return json(res,400,{error:e.message});}}
  if(p==='/api/admin/activity'&&req.method==='GET'){const s=requireAuth(req,res,false);if(!s)return;return json(res,200,{activity:content.activity||[]});}
  if(p==='/api/admin/backup'&&req.method==='POST'){const s=requireAuth(req,res,true);if(!s)return;const manifest=backup();addActivity('Created backup','Content database',s);writeJSON(DATA_FILE,content);return json(res,200,{ok:true,manifest});}
  if(p==='/api/admin/backup/status'&&req.method==='GET'){const s=requireAuth(req,res,false);if(!s)return;return json(res,200,backupStatus());}
  if(p==='/api/admin/whatsapp/test'&&req.method==='POST'){const s=requireAuth(req,res,true);if(!s)return;try{const b=await body(req);const result=await sendWhatsApp(String(b.to||WHATSAPP_NUMBER).replace(/\D/g,''),String(b.message||'INIF WhatsApp integration test.'));addActivity('Tested WhatsApp integration',result.mode,s);writeJSON(DATA_FILE,content);return json(res,200,result);}catch(e){return json(res,502,{error:e.message});}}
  if(p==='/api/admin/settings'&&req.method==='PUT'){const s=requireAuth(req,res,true);if(!s)return;try{const b=await body(req);const n=String(b.whatsappNumber||'').replace(/\D/g,'');if(n.length<8||n.length>15)return json(res,422,{error:'Invalid WhatsApp number'});content.settings={whatsappNumber:n,whatsappMessage:String(b.whatsappMessage||'').slice(0,1000)};addActivity('Updated WhatsApp settings',n,s);writeJSON(DATA_FILE,content);backup();return json(res,200,content.settings);}catch(e){return json(res,400,{error:e.message});}}
  // Protect the admin HTML route itself.
  if(p==='/admin/index.html'||p==='/admin/'||p==='/admin'){if(!sessionFrom(req)){res.writeHead(302,{Location:'/admin/login.html'});return res.end();}}
  if(p==='/admin/login.html'||p==='/login.html'){
    // Always present the login screen when the administrator explicitly opens Login.
    // Clear any existing session so credentials are requested again.
    const oldToken=parseCookies(req)[COOKIE]; if(oldToken)sessions.delete(oldToken);
    setCookie(res,COOKIE,'',0);
    const file=path.join(ROOT,'admin','login.html'); if(fs.existsSync(file)) return serveFile(req,res,file);
  }
  return serveStatic(req,res,p);
}
function serveFile(req,res,file,status=200){const ext=path.extname(file).toLowerCase();const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.ico':'image/x-icon'};let body;try{body=fs.readFileSync(file);}catch{return text(res,404,'Not Found');}const etag='"'+crypto.createHash('sha1').update(body).digest('hex')+'"';if(req.headers['if-none-match']===etag){res.writeHead(304);return res.end();}const cacheable=!['.html','.json'].includes(ext);const headers={'Content-Type':types[ext]||'application/octet-stream','Cache-Control':cacheable?'public, max-age=86400, immutable':'no-cache','ETag':etag,'Vary':'Accept-Encoding'};const accept=req.headers['accept-encoding']||'';if(body.length>700&&/br/.test(accept)){headers['Content-Encoding']='br';res.writeHead(status,headers);return res.end(zlib.brotliCompressSync(body));}if(body.length>700&&/gzip/.test(accept)){headers['Content-Encoding']='gzip';res.writeHead(status,headers);return res.end(zlib.gzipSync(body));}res.writeHead(status,headers);res.end(body);}
function serveStatic(req,res,p){
  let file=safePath(p||'/index.html');
  if(p==='/'||p==='')file=path.join(ROOT,'index.html');
  const relative=path.relative(ROOT,file);
  const parts=relative.split(path.sep).filter(Boolean);
  const forbidden=parts.some(x=>x.startsWith('.')||x==='data'||x==='server.js'||x==='package.json'||x==='PHASE6_README.md'||x==='DEPLOYMENT.md'||x==='PHASE6_PRODUCTION_README.md'||x==='PHASE6_INFRASTRUCTURE_HARDENING.md');
  if(forbidden||relative.startsWith('..')||path.isAbsolute(relative)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){
    const f=path.join(ROOT,'404.html');
    if(fs.existsSync(f)) return serveFile(req,res,f,404);
    return text(res,404,'Not found');
  }
  return serveFile(req,res,file);
}

ensureAdmin().then(()=>{
  try { if (!backupStatus().latest) backup(); } catch(e) { console.error('Initial backup failed', e); }
  setInterval(()=>{try{backup()}catch(e){console.error('Backup failed',e)}},6*60*60*1000);
  const server=http.createServer((req,res)=>handler(req,res).catch(e=>{console.error(e);json(res,500,{error:'Internal server error'})}));
  server.listen(PORT,()=>console.log(`INIF Phase 6 server running on http://localhost:${PORT}`));
});
