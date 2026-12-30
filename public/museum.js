const $ = s => document.querySelector(s);
const el = (tag, cls, text) => {
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(text!=null) node.textContent=text;
  return node;
};

// Hand-drawn entry; afterwards only the pupils respond to the pointer.
const brand=$('#brand');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let gazeFrame, introTimers=[];
const introContent=document.querySelectorAll('header p, main, footer');
function finishIntro(){
  introTimers.forEach(clearTimeout);
  introTimers=[];
  document.body.classList.remove('intro','intro-playing');
  delete document.body.dataset.expression;
  introContent.forEach(node=>node.inert=false);
}
function startIntro(){
  if(reduced.matches){finishIntro();return}
  document.body.classList.add('intro-playing');
  introContent.forEach(node=>node.inert=true);
  const expressions=[[0,'draw'],[700,'glance'],[1170,'wink'],[1750,'laugh'],[2400,'mad'],[3030,'enraged'],[4310,'blast'],[5150,'dots'],[5490,'word']];
  for(const [delay,expression] of expressions){
    if(delay===0)document.body.dataset.expression=expression;
    else introTimers.push(setTimeout(()=>document.body.dataset.expression=expression,delay));
  }
  introTimers.push(setTimeout(finishIntro,7010));
}
startIntro();
reduced.addEventListener('change',()=>{if(reduced.matches)finishIntro()});
function settle(){
  cancelAnimationFrame(gazeFrame);
  brand.style.removeProperty('--look-x');
  brand.style.removeProperty('--look-y');
}
brand.addEventListener('pointermove',ev=>{
  if(reduced.matches||document.body.classList.contains('intro')||ev.pointerType!=='mouse')return;
  cancelAnimationFrame(gazeFrame);
  gazeFrame=requestAnimationFrame(()=>{
    const r=brand.getBoundingClientRect();
    const x=(ev.clientX-r.left)/r.width-409/1250;
    const y=(ev.clientY-r.top)/r.height-135/254;
    const k=1/Math.max(.35,Math.hypot(x,y));
    brand.style.setProperty('--look-x',x*k*6+'px');
    brand.style.setProperty('--look-y',y*k*6+'px');
  });
});
brand.addEventListener('pointerleave',settle);
reduced.addEventListener('change',settle);

const tools=$('#controls'), search=$('#search'), filters=$('#filters'), query=$('#query'), options=$('#options');
const viewer=$('#viewer'), contact=$('#contact'), grid=$('#gallery'), result=$('#results');
const sort=$('#sort');
const collator=new Intl.Collator('en',{sensitivity:'base',numeric:true});
const normal=str=>str.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const yesNo=v=>v==null?'Unknown':v?'Yes':'No';
const titleCompare=(a,b)=>collator.compare(a.title,b.title);
const authorCompare=(a,b)=>collator.compare(a.creator,b.creator);
const authorTitle=(a,b)=>authorCompare(a,b)||titleCompare(a,b)||a.id.localeCompare(b.id);
// Keep missing dates last; year-only values do not receive an invented day.
function dateParts(value,year){
  const raw=typeof value==='string'?value:'';
  if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return {year:Number(raw.slice(0,4)),exact:raw};
  if(/^\d{4}$/.test(raw))return {year:Number(raw),exact:null};
  return Number.isInteger(year)?{year,exact:null}:null;
}
function compareDate(a,b,descending=false){
  if(!a||!b)return a? -1 : b?1:0;
  const direction=descending?-1:1;
  if(a.year!==b.year)return direction*(a.year-b.year);
  if(a.exact&&b.exact)return direction*a.exact.localeCompare(b.exact);
  if(a.exact!==b.exact)return a.exact?-1:1;
  return 0;
}
function compareWorks(a,b){
  switch(sort.value){
    case 'title': return titleCompare(a,b)||authorTitle(a,b);
    case 'author-date': return authorCompare(a,b)||compareDate(dateParts(a.published,a.year),dateParts(b.published,b.year))||authorTitle(a,b);
    case 'collection-recent': return compareDate(dateParts(a.acquired),dateParts(b.acquired),true)||authorTitle(a,b);
    case 'collection-oldest': return compareDate(dateParts(a.acquired),dateParts(b.acquired))||authorTitle(a,b);
    default: return authorTitle(a,b);
  }
}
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
    w.acquired?'Acquired\u00a0'+w.acquired.slice(0,4):null].filter(Boolean).join(' · ');
}
// One disclosure per print. Pointer previews can be pinned with a click.
let openRefs=null, closeTimer;
function closeRefs(restore=false){
  clearTimeout(closeTimer);
  if(!openRefs)return;
  const {trigger,list}=openRefs;
  openRefs=null;
  list.hidden=true;
  trigger.setAttribute('aria-expanded','false');
  if(restore)trigger.focus({preventScroll:true});
}
function placeRefs(){
  if(!openRefs)return;
  const {trigger,list}=openRefs;
  const anchor=trigger.getBoundingClientRect();
  const width=document.documentElement.clientWidth;
  const height=document.documentElement.clientHeight;
  if(anchor.bottom<0||anchor.top>height||anchor.right<0||anchor.left>width){
    closeRefs();
    return;
  }
  const gap=7, edge=12;
  const below=height-anchor.bottom-edge-gap, above=anchor.top-edge-gap;
  const up=list.scrollHeight+2>below&&above>below;
  list.style.maxHeight=Math.max(0,up?above:below)+'px';
  const left=anchor.left+(anchor.width-list.offsetWidth)/2;
  list.style.left=Math.max(edge,Math.min(left,width-list.offsetWidth-edge))+'px';
  list.style.top=(up?anchor.top-gap-list.offsetHeight:anchor.bottom+gap)+'px';
}
function references(w,detail){
  const wrap=el('span','refs'), trigger=el('button','ref',w.links.length);
  const list=el('span','sources');
  list.setAttribute('role','list');
  list.hidden=true;
  list.id=(detail?'detail-refs-':'refs-')+w.id;
  list.setAttribute('aria-label','Sources for '+w.title);
  trigger.type='button';
  trigger.setAttribute('aria-controls',list.id);
  trigger.setAttribute('aria-label',w.links.length+' references for '+w.title);
  trigger.setAttribute('aria-expanded','false');
  for(const [label,url] of w.links){
    const li=el('span'), a=el('a','',label);
    li.setAttribute('role','listitem');
    a.href=url;
    a.target='_blank';
    a.rel='noopener noreferrer';
    a.setAttribute('aria-label',label+' (opens in new tab)');
    a.append($('footer button svg').cloneNode(true));
    li.append(a);
    list.append(li);
  }
  wrap.append(trigger,list);
  function show(pinned){
    closeRefs();
    openRefs={wrap,trigger,list,pinned};
    trigger.setAttribute('aria-expanded','true');
    list.hidden=false;
    placeRefs();
  }
  trigger.onclick=()=>{
    if(openRefs?.trigger===trigger&&openRefs.pinned)closeRefs();
    else show(true);
  };
  wrap.addEventListener('pointerenter',ev=>{
    if(ev.pointerType!=='mouse')return;
    if(openRefs?.wrap===wrap)clearTimeout(closeTimer);
    else if(!openRefs?.pinned)show(false);
  });
  wrap.addEventListener('pointerleave',ev=>{
    if(ev.pointerType!=='mouse'||openRefs?.wrap!==wrap||openRefs.pinned)return;
    closeTimer=setTimeout(()=>{
      if(openRefs?.wrap===wrap&&!openRefs.pinned&&!list.contains(document.activeElement))closeRefs();
    },200);
  });
  wrap.addEventListener('focusout',ev=>{
    if(openRefs?.wrap===wrap&&!wrap.contains(ev.relatedTarget))closeRefs();
  });
  return wrap;
}
document.addEventListener('pointerdown',ev=>{
  if(openRefs&&!openRefs.wrap.contains(ev.target))closeRefs();
},true);
window.addEventListener('resize',placeRefs);
document.addEventListener('scroll',ev=>{
  if(openRefs&&ev.target!==openRefs.list)placeRefs();
},{capture:true,passive:true});
viewer.addEventListener('close',()=>closeRefs());

const displayLabel=w=>w.onDisplay===false?'Not on display':'';
// The catalogue keeps source-specific uncertainty; the compact label displays
// a confirmed year or Unknown, with the qualified evidence in a tooltip
// and screen-reader equivalent.
function publicationLabel(w){
  const uncertain=typeof w.dateLabel==='string'&&w.dateLabel.match(/\d{4}/);
  const year=w.year||uncertain?.[0];
  const label=el('span','date');
  const visible=el('span');
  const dot=el('span','date-dot');
  dot.setAttribute('aria-hidden','true');
  visible.append(dot,document.createTextNode(' '+(w.year||'Unknown')));
  visible.setAttribute('aria-hidden','true');
  const meaning=w.year?(w.published?'Published '+w.published:'Published '+w.year):
    uncertain?(w.dateLabel.startsWith('by ')?'Known to exist by '+year+'; original publication year unconfirmed.':'Approximate publication year '+year+'.'):'Publication year unknown.';
  label.title=meaning;
  label.append(visible,el('span','sr',meaning));
  return label;
}
function caption(node,w,detail=false){
  const row=el('div','caption'), title=el('strong','',w.title);
  if(detail)title.id='detailTitle';
  row.append(title,publicationLabel(w));
  const by=el('div','by',w.creator);
  const fields=info(w).split(' · '), last=fields.pop();
  // Keep the count centred on the last piece of metadata, even on a wrapped line.
  const details=el('div','info',fields.length?fields.join(' · ')+' · ':'');
  const tail=el('span','info-tail');
  tail.append(el('span','',last),references(w,detail));
  details.append(tail);
  node.replaceChildren(row,by,details);
  if(displayLabel(w))node.append(el('p','display-note',displayLabel(w)));
}
function mount(w,i){
  const figure=el('figure'), button=el('button','stage'), cap=el('figcaption');
  button.setAttribute('aria-label','View '+w.title+' by '+w.creator);
  const image=el('img');
  image.width=w.width;
  image.height=w.height;
  if(w.id.startsWith('xkcd-'))figure.style.setProperty('--art-width',w.width+'px');
  image.alt=w.alt;
  image.loading='lazy';
  image.src='/art/'+w.id+'.webp'+(w.id==='xkcd-duty-calls'?'?v=20261230fire':'');
  button.append(image);
  button.onclick=()=>openWork(visible.indexOf(w));
  caption(cap,w);
  figure.append(button,cap);
  w.node=figure;
  w.search=normal([w.title,w.creator,w.year,w.dateLabel,w.published,w.acquired,w.alt,w.keywords,info(w),displayLabel(w),...w.links.map(l=>l[0])].join(' '));
}
function render(){
  closeRefs();
  const words=normal(query.value).split(' ').filter(Boolean);
  const active=selects.filter(s=>s.value);
  visible=all.filter(w=>words.every(word=>w.search.includes(word))&&selects.every((s,i)=>!s.value||s.value===fields[i][1](w))).sort(compareWorks);
  const filtering=!!(active.length||words.length);
  result.hidden=!filtering;
  $('#results span').textContent=visible.length+(visible.length===1?' match':' matches');
  $('#empty').hidden=visible.length>0;
  let odd=false;
  visible.forEach((w,i)=>{
    const image=w.node.querySelector('img');
    image.loading=i<4?'eager':'lazy';
    image.fetchPriority=i<2?'high':'auto';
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
    w.node.classList.toggle('xkcd-art',w.id.startsWith('xkcd-'));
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
sort.onchange=()=>{sort.classList.toggle('active',sort.value!=='author-title');render()};
$('#results button').onclick=()=>{query.value='';selects.forEach(s=>{s.value='';s.classList.remove('active')});render()};
document.addEventListener('keydown',e=>{
  if(openRefs&&e.key==='Escape'){
    e.preventDefault();
    closeRefs(true);
    return;
  }
  if(document.body.classList.contains('intro')||contact.open)return;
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
  closeRefs();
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
    for(const s of values){
      const label=name==='Year created'&&/^by \d{4}$/.test(s)?s.slice(3)+' (latest known)':
        name==='Year created'&&/^c\. \d{4}$/.test(s)?s.slice(3)+' (approximate)':s;
      select.add(new Option(label,s));
    }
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
  const catalogue=new URL('/collection.json',import.meta.url);
  catalogue.search=new URL(import.meta.url).search;
  const response=await fetch(catalogue);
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
