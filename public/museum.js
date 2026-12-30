const $ = s => document.querySelector(s);
const el = (tag, cls, text) => {
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(text!=null) node.textContent=text;
  return node;
};

const logo=$('#replay'), pupils=document.querySelectorAll('.pupil');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let end;
function play(){
  clearTimeout(end);
  logo.classList.remove('playing');
  void logo.offsetWidth;
  logo.classList.add('playing');
  end=setTimeout(()=>logo.classList.remove('playing'),2800);
}
document.querySelectorAll('.glyph').forEach((g,i)=>g.style.setProperty('--delay',i*112+'ms'));
logo.addEventListener('click',play);
play();
window.addEventListener('pointermove',ev=>{
  if(reduced.matches||ev.pointerType==='touch'||scrollY>600)return;
  const r=$('#brand').getBoundingClientRect();
  for(const [i,p] of pupils.entries()){
    const x=ev.clientX-(r.left+r.width*(347+124*i)/1250);
    const y=ev.clientY-(r.top+r.height*135/254);
    const k=1/Math.max(80,Math.hypot(x,y));
    p.style.transform='translate('+x*k*10+'px,'+y*k*13+'px)';
  }
},{passive:true});

const tools=$('#controls'), search=$('#search'), filters=$('#filters'), query=$('#query'), options=$('#options');
const viewer=$('#viewer'), contact=$('#contact'), grid=$('#gallery'), result=$('#results');
const dateFmt=new Intl.DateTimeFormat('en-GB',{month:'short',year:'numeric',day:'numeric',timeZone:'UTC'});
const normal=str=>str.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const yesNo=v=>v==null?'Unknown':v?'Yes':'No';
const fields=[
  ['Author',w=>w.creator],['Name',w=>w.title],
  ['Year created',w=>String(w.year||w.dateLabel||'Unknown')],
  ['Year added',w=>w.acquired?.slice(0,4)||'Unknown'],
  ['Signed',w=>yesNo(w.signed)],['Numbered',w=>yesNo(w.numbered)]
];
let all=[],visible=[],current=-1;
const selects=[];
function info(w){
  return [w.paper||'Undocumented medium',w.size,
    w.signed==null?null:w.signed?'Signed':'Unsigned',
    w.numbered==null?w.edition:w.numbered?(w.edition?'Numbered, '+w.edition.toLowerCase():'Numbered'):'Unnumbered',
    w.acquired?'Acquired '+dateFmt.format(new Date(w.acquired)):null].filter(Boolean).join(' · ');
}
function caption(node,w,detail=false){
  const row=el('div','caption'), title=el('strong','',w.title);
  if(detail)title.id='detailTitle';
  row.append(title,el('span','date','('+(w.year||w.dateLabel||'year unknown')+')'));
  const refs=el('span','refs');
  w.links.forEach(([label,url],i)=>{
    const a=el('a','ref',i+1);
    a.href=url;
    a.target='_blank';
    a.rel='noopener noreferrer';
    a.dataset.source=label;
    a.setAttribute('aria-label',w.title+' — '+label+' (opens in new tab)');
    refs.append(a);
  });
  const by=el('p','by',w.creator+' ');
  by.append(refs);
  node.replaceChildren(row,by,el('p','info',info(w)));
}
function mount(w,i){
  const figure=el('figure'), button=el('button','stage'), cap=el('figcaption');
  button.setAttribute('aria-label','View '+w.title+' by '+w.creator);
  const image=el('img');
  image.width=w.width;
  image.height=w.height;
  image.alt=w.alt;
  if(i>=4)image.loading='lazy';
  if(i<2)image.fetchPriority='high';
  image.src='/art/'+w.id+'.webp';
  button.append(image);
  button.onclick=()=>openWork(visible.indexOf(w));
  caption(cap,w);
  figure.append(button,cap);
  w.node=figure;
  w.search=normal([w.title,w.creator,w.year,w.dateLabel,w.acquired,w.alt,w.keywords,info(w),...w.links.map(l=>l[0])].join(' '));
}
function render(){
  const words=normal(query.value).split(' ').filter(Boolean);
  const active=selects.filter(s=>s.value);
  visible=all.filter(w=>words.every(word=>w.search.includes(word))&&selects.every((s,i)=>!s.value||s.value===fields[i][1](w)));
  const filtering=!!(active.length||words.length);
  $('#total').textContent=visible.length;
  result.hidden=!filtering;
  $('#results span').textContent=visible.length+' of '+all.length+' prints';
  $('#options b').hidden=!active.length;
  $('#options b').textContent=active.length;
  $('#empty').hidden=visible.length>0;
  let odd=false;
  visible.forEach((w,i)=>{
    const isWide=w.wide||w.width/w.height>1.8;
    const pair=isWide&&!w.wide&&!odd&&visible[i+1]?.width/visible[i+1]?.height>1.8;
    if(pair){
      w.node.className='horizontal';
      odd=true;
    }else if(isWide&&!odd){
      w.node.className='wide';
    }else{
      w.node.className=isWide&&visible[i-1]?.node.className==='horizontal'?'horizontal':'';
      odd=!odd;
    }
  });
  grid.replaceChildren(...visible.map(w=>w.node));
}
function toggle(button,panel,show=panel.hidden){
  panel.hidden=!show;
  button.setAttribute('aria-expanded',String(show));
}
$('#find').onclick=()=>{
  toggle($('#find'),search);
  if(!search.hidden)query.focus();
  else{query.value='';render()}
};
$('#search button').onclick=()=>{$('#find').click();$('#find').focus()};
options.onclick=()=>toggle(options,filters);
query.oninput=render;
$('#results button').onclick=()=>{query.value='';selects.forEach(s=>{s.value='';s.classList.remove('active')});render()};
document.addEventListener('keydown',e=>{
  if(contact.open)return;
  if(viewer.open){
    if(e.key==='ArrowRight')openWork(current+1);
    if(e.key==='ArrowLeft')openWork(current-1);
    return;
  }
  if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.target.matches('input,select')){
    e.preventDefault();
    toggle($('#find'),search,true);
    tools.scrollIntoView();
    query.focus();
  }
  if(e.key==='Escape'){
    if(!search.hidden){query.value='';toggle($('#find'),search,false);render();$('#find').focus()}
    else if(!filters.hidden){toggle(options,filters,false);options.focus()}
  }
});
function openWork(i){
  if(!visible.length)return;
  current=(i+visible.length)%visible.length;
  const w=visible[current], img=$('#viewer img');
  img.src=w.node.querySelector('img').src;
  img.alt=w.alt;
  viewer.classList.remove('zoom');
  viewer.querySelectorAll('.step').forEach(b=>b.hidden=visible.length<2);
  caption($('#viewer figcaption'),w,true);
  if(!viewer.open)viewer.showModal();
  viewer.scrollTo(0,0);
}
$('#viewer img').onclick=()=>viewer.classList.toggle('zoom');
$('#prev').onclick=()=>openWork(current-1);
$('#next').onclick=()=>openWork(current+1);
for(const dialog of [viewer,contact]){
  dialog.querySelector('.dismiss').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
}

function loadFilters(){
  for(const [name,get] of fields){
    const label=el('label','',name), select=el('select');
    let values=[...new Set(all.map(get))];
    if(['Signed','Numbered'].includes(name))values=['Yes','No','Unknown'];
    else values.sort((a,b)=>a==='Unknown'?1:b==='Unknown'?-1:a.localeCompare(b,'en',{numeric:true}));
    select.add(new Option('All',''));
    for(const s of values)select.add(new Option(s,s));
    select.onchange=()=>{select.classList.toggle('active',!!select.value);render()};
    label.append(select);
    filters.append(label);
    selects.push(select);
  }
}

// Load the verification service only when a visitor asks to contact the museum.
let widget, api, attempt=0, purpose;
const status=$('#contact p'), retry=$('#retry'), mail=$('#contact a');
function loadCaptcha(){
  if(window.turnstile)return Promise.resolve();
  if(!api)api=new Promise((resolve,reject)=>{
    const script=el('script');
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onload=resolve;
    script.onerror=()=>{script.remove();api=null;reject(new Error('Verification unavailable'))};
    document.head.append(script);
  });
  return api;
}
function resetContact(){
  attempt++;
  if(widget!=null)window.turnstile?.remove(widget);
  widget=null;
  mail.hidden=retry.hidden=true;
  mail.removeAttribute('href');
  mail.textContent='';
  $('#check').replaceChildren();
}
contact.onclose=resetContact;
async function verify(){
  resetContact();
  const id=attempt;
  status.textContent='Complete the check to reveal our email address.';
  function fail(){
    if(id!==attempt||!contact.open)return;
    status.textContent='The check could not be completed. Please try again.';
    retry.hidden=false;
  }
  try{
    await loadCaptcha();
    if(id!==attempt||!contact.open)return;
    widget=window.turnstile.render('#check',{
      sitekey:contact.dataset.sitekey,action:'contact',theme:'light',size:$('#check').clientWidth<300?'compact':'flexible',
      'expired-callback':fail,'timeout-callback':fail,'error-callback':()=>{fail();return true},
      callback:async token=>{
        try{
          const reply=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token}),cache:'no-store'});
          if(!reply.ok)throw new Error('Rejected');
          const {email}=await reply.json();
          if(!email||id!==attempt||!contact.open)return;
          resetContact();
          status.textContent=purpose==='tour'?'Email us to arrange a lunch-time mini tour in downtown Porto.':'Please include the work’s title and a link in your notice.';
          mail.textContent=email;
          mail.href='mailto:'+email+'?subject='+encodeURIComponent(purpose==='tour'?'Gaggenheim mini tour':'Copyright notice');
          mail.hidden=false;
          mail.focus();
        }catch{fail()}
      }
    });
  }catch{fail()}
}
retry.onclick=verify;
document.querySelectorAll('[data-contact]').forEach(button=>button.onclick=()=>{
  purpose=button.dataset.contact;
  $('#contactHeading').textContent=purpose==='tour'?'Lunch-time mini tours':'Copyright notices';
  contact.showModal();
  verify();
});

try{
  const response=await fetch('/collection.json');
  if(!response.ok)throw new Error('Catalogue unavailable');
  all=await response.json();
  all.forEach(mount);
  loadFilters();
  render();
}catch{
  const reload=el('button','','Reload collection');
  reload.onclick=()=>location.reload();
  grid.replaceChildren(el('p','','The collection couldn’t load.'),reload);
}
