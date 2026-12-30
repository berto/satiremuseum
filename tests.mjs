import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import worker from './worker.mjs';

test('collection records, references and artwork are internally consistent',()=>{
  const works=JSON.parse(readFileSync('public/collection.json'));
  const assets=readdirSync('public/art');
  assert.equal(new Set(works.map(w=>w.id)).size,works.length);
  assert.equal(works.length,assets.length);
  for(const w of works){
    assert.ok(assets.includes(w.id+'.webp'));
    assert.ok(w.creator && w.title && w.alt && w.width && w.height);
    assert.ok(w.links.length>=2);
    assert.ok(w.links.every(([label,url])=>label && new URL(url).protocol==='https:'));
    assert.ok(!w.acquired||/^\d{4}-\d{2}-\d{2}$/.test(w.acquired));
    assert.ok(!w.year || !w.acquired || w.year<=Number(w.acquired.slice(0,4)));
  }
});
test('contact is only revealed on a valid Turnstile response for our hostname and action',async t=>{
  const origin='https://gaggenheim.com';
  const env={TURNSTILE_SECRET:'testing',CONTACT_EMAIL:'test@example.invalid'};
  const contact=(token, site=origin)=>worker.fetch(new Request(origin+'/api/contact',{
    method:'POST',headers:{Origin:site,'Content-Type':'application/json'},body:JSON.stringify({token})
  }),env);
  assert.equal((await worker.fetch(new Request(origin+'/api/contact'),env)).status,405);
  assert.equal((await contact('')).status,400);
  assert.equal((await contact('abc','https://example.com')).status,403);
  const result={success:false,hostname:'gaggenheim.com',action:'contact'};
  t.mock.method(globalThis,'fetch',async()=>Response.json(result));
  assert.equal((await contact('abc')).status,403);
  result.success=true;
  result.hostname='wrong.test';
  assert.equal((await contact('abc')).status,403);
  result.hostname='gaggenheim.com';
  result.action='other';
  assert.equal((await contact('abc')).status,403);
  result.action='contact';
  const res=await contact('abc');
  assert.match(res.headers.get('cache-control'),/no-store/);
  assert.equal((await res.json()).email,env.CONTACT_EMAIL);
});
test('www canonical redirect keeps query and path',async()=>{
  const res=await worker.fetch(new Request('https://www.gaggenheim.com/a?b=c'),{});
  assert.equal(res.headers.get('location'),'https://gaggenheim.com/a?b=c');
});

test('both signed This Is Fine editions have separate labels and artwork',()=>{
  const works=JSON.parse(readFileSync('public/collection.json'));
  const [short,full]=['first-two-panels','full-comic'].map(suffix=>
    works.find(w=>w.id==='this-is-fine-'+suffix));
  assert.match(short.title,/First Two Panels/);
  assert.match(full.title,/Full Comic/);
  assert.ok(short.width>short.height&&full.height>full.width);
  assert.ok(short.signed&&full.signed);
  assert.deepEqual([short.size,full.size],['24 × 13 in','12 × 18 in']);
  assert.equal(short.acquired,full.acquired);
});
test('artistic credits lead, and the reference count reflects distinct links',()=>{
  const works=JSON.parse(readFileSync('public/collection.json'));
  const labels=new Set(works.map(w=>w.creator));
  for(const name of ['War and Peas','Beetle Moses','Cupcake Logic','They Can Talk',
    'The Perry Bible Fellowship','Hoodfinch','Twonks','After Death Comics']){
    assert.ok([...labels].some(credit=>credit.startsWith(name+' (')),name);
    assert.ok(![...labels].some(credit=>credit.endsWith('('+name+')')));
  }
  for(const work of works)assert.equal(new Set(work.links.map(link=>link[1])).size,work.links.length,work.title);
});
test('assets and catalogue use the same release identifier',()=>{
  const html=readFileSync('public/index.html','utf8');
  const js=readFileSync('public/museum.js','utf8');
  const ids=[...html.matchAll(/\/(?:icon\.svg|museum\.css|museum\.js)\?v=([a-z0-9]+)/g)].map(m=>m[1]);
  assert.equal(ids.length,3);
  assert.equal(new Set(ids).size,1);
  assert.ok(js.includes('catalogue.search=new URL(import.meta.url).search'));
});
test('a print can be kept online when it is off display in Porto',()=>{
  const works=JSON.parse(readFileSync('public/collection.json'));
  for(const w of works){
    if('onDisplay' in w)assert.equal(typeof w.onDisplay,'boolean');
  }
  for(const id of ['resume','techno-parties']){
    const print=works.find(w=>w.id===id);
    assert.equal(print.onDisplay,false);
    assert.ok(readFileSync('public/art/'+print.id+'.webp').length);
  }
});

test('xkcd signed prints retain verified issue dates and one record per work',()=>{
  const works=JSON.parse(readFileSync('public/collection.json'));
  const xkcd=works.filter(w=>w.creator==='xkcd (Randall Munroe)');
  assert.equal(xkcd.length,6);
  assert.deepEqual(Object.fromEntries(xkcd.map(w=>[w.id,w.published])),{
    'xkcd-sudo-make-me-a-sandwich':'2006-08-28',
    'xkcd-wikipedian-protester':'2007-07-04',
    'xkcd-compiling':'2007-08-15',
    'xkcd-duty-calls':'2008-02-20',
    'xkcd-centrifugal-force':'2006-07-03',
    'xkcd-jealousy':'2008-05-07'
  });
  for(const w of xkcd){
    assert.equal(w.acquired,'2020-12-11');
    assert.equal(w.year,Number(w.published.slice(0,4)));
    assert.equal(w.signed,true);
    assert.equal(w.paper,null);
    assert.equal(w.numbered,null);
    assert.ok(w.links.some(([,url])=>url==='https://creativecommons.org/licenses/by-nc/2.5/'));
  }
});
test('sort panel exposes five choices and defaults to author then title',()=>{
  const html=readFileSync('public/index.html','utf8');
  const select=html.match(/<select id="sort">([\s\S]*?)<\/select>/)[1];
  assert.deepEqual([...select.matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]),
    ['title','author-title','author-date','collection-recent','collection-oldest']);
  assert.match(select,/<option value="author-title" selected>/);
  assert.match(html,/aria-label="Sort and filters"/);
});
test('preloaded artwork exists',()=>{
  const html=readFileSync('public/index.html','utf8');
  for(const [,asset] of html.matchAll(/rel="preload" href="(\/art\/[^"]+)"/g))
    assert.ok(readFileSync('public'+asset).length,asset);
});

test('intro isolates the sketched eyes, then completes with the wordmark and reduced-motion escape',()=>{
  const html=readFileSync('public/index.html','utf8');
  const js=readFileSync('public/museum.js','utf8');
  const css=readFileSync('public/museum.css','utf8');
  assert.match(html,/id="intro-scene"/);
  assert.match(html,/id="wordmark"/);
  assert.match(html,/id="blast-scene"/);
  assert.match(html,/id="dot-survivors"/);
  assert.equal((html.match(/class="rage-shard"/g)||[]).length,24);
  assert.match(css,/--draw-delay:.35s;--plop-delay:.6s/);
  assert.match(js,/\[700,'glance'\]/);
  assert.match(css,/animation:fly-apart .8s/);
  for(const phase of ['draw','glance','wink','laugh','mad','enraged','blast','dots','word'])
    assert.ok(js.includes("'"+phase+"'"),phase);
  assert.match(js,/setTimeout\(finishIntro,7010\)/);
  assert.match(css,/rise .75s 6.01s/);
  assert.match(css,/prefers-reduced-motion:reduce/);
});
test('Duty Calls uses the native 2x scan and the xkcd gallery has a native-size cap',()=>{
  const works=JSON.parse(readFileSync('public/collection.json'));
  const work=works.find(w=>w.id==='xkcd-duty-calls');
  assert.deepEqual([work.width,work.height],[601,659]);
  assert.match(readFileSync('public/museum.css','utf8'),/\.xkcd-art \.stage img\{max-width:min\(94%,var\(--art-width\)\)/);
});

test('the surviving dots travel on arcs, preserve their final gg position and use the existing blast timing',()=>{
  const css=readFileSync('public/museum.css','utf8');
  assert.match(css,/--start-x:437px;--end-x:347px;--arc-height:84px/);
  assert.match(css,/--start-x:813px;--end-x:471px;--arc-height:125px/);
  assert.match(css,/50%\{opacity:1;transform:translate\(calc\(var\(--start-x\)\*0.5 \+ var\(--end-x\)\*0.5\),calc\(109px - var\(--arc-height\)\*1\)\)/);
  assert.match(css,/animation:ink-survivor .8s linear both/);
});
test('reference links reuse the footer arrow and sort or filter no longer has an indicator dot',()=>{
  const html=readFileSync('public/index.html','utf8');
  const js=readFileSync('public/museum.js','utf8');
  const css=readFileSync('public/museum.css','utf8');
  assert.match(html,/footer>[\s\S]*?<path d="m6 18 12-12M6 6h12v12"/);
  assert.match(js,/a.append\(\$\('footer button svg'\).cloneNode\(true\)\)/);
  assert.ok(!js.includes('↗'));
  assert.ok(!js.includes('has-filter')&&!css.includes('has-filter'));
});

test('catalogue captions keep date uncertainty, add extra row gap and use the exact subtitle',()=>{
  const html=readFileSync('public/index.html','utf8');
  const js=readFileSync('public/museum.js','utf8');
  const css=readFileSync('public/museum.css','utf8');
  assert.match(html,/A micro-museum of Memes and Comics<br>located in Porto, Portugal\./);
  assert.ok(js.includes("el('span','date-dot')"));
  assert.ok(js.includes("dot.setAttribute('aria-hidden','true')"));
  assert.ok(js.includes("document.createTextNode(' '+(w.year||'Unknown'))"));
  assert.ok(css.includes('.caption .date{color:#bcbcbc'));
  assert.ok(css.includes('.caption .date-dot{display:inline-block;width:3px;height:3px;background:currentColor'));
  assert.ok(css.includes('@media(prefers-contrast:more)'));
  assert.ok(css.includes('@media(forced-colors:active)'));
  assert.ok(js.includes('original publication year unconfirmed'));
  assert.ok(css.includes('clamp(80px,calc(5.7vw + 30px),124px)'));
  assert.ok(css.includes('#gallery{row-gap:74px}'));
  const works=JSON.parse(readFileSync('public/collection.json'));
  assert.equal(works.find(w=>w.title==='See Ya').dateLabel,'by 2025');
  assert.equal(works.find(w=>w.title==='See Ya').year,null);
});
test('store labels are specific and archived links point to verified exact captures',()=>{
  const works=JSON.parse(readFileSync('public/collection.json'));
  assert.ok(!works.some(w=>w.links.some(([label])=>label==='Print details'||label==='Signed print')));
  for(const [title,timestamp] of [['See Ya','20260918065619'],['Resume','20260710205108'],['Some Bullshit','20260222092009']]){
    const w=works.find(w=>w.title===title);
    assert.ok(w.links.some(([label,url])=>label.includes('See store archive')&&url.includes('/web/'+timestamp+'/https://')));
  }
  assert.ok(works.find(w=>w.title==='Thought Leader').links.some(([label,url])=>label.includes('no longer listed')&&url==='https://banvault.bigcartel.com/'));
  assert.ok(works.find(w=>w.title==='Yes, the Planet Got Destroyed').links.some(([label,url])=>label.includes('Buy signed print')&&url.includes('etsy.com/listing/510225080')));
});
test('only the right pupil lands at ninety percent then rebounds for the final ten percent',()=>{
  const css=readFileSync('public/museum.css','utf8');
  assert.ok(css.includes('77.5%{opacity:1;transform:translate(calc(var(--start-x)*.1 + var(--end-x)*.9),113px) scale(1.24,.76)}'));
  assert.ok(css.includes('80%{opacity:1;transform:translate(calc(var(--start-x)*.1 + var(--end-x)*.9),113px) scale(1)}'));
  assert.ok(css.includes('.intro[data-expression=blast] .survivor-right{animation-name:ink-survivor-bounce}'));
});

test('unverified dates display Unknown without overwriting source evidence and off-display works use a red pill',()=>{
  const js=readFileSync('public/museum.js','utf8');
  const css=readFileSync('public/museum.css','utf8');
  const works=JSON.parse(readFileSync('public/collection.json'));
  assert.ok(js.includes("document.createTextNode(' '+(w.year||'Unknown'))"));
  assert.ok(js.includes('original publication year unconfirmed'));
  assert.deepEqual(works.filter(w=>w.onDisplay===false).map(w=>w.id).sort(),['resume','techno-parties']);
  assert.ok(css.includes('.display-note{display:inline-block;'));
  assert.ok(css.includes('border-radius:999px;background:#fae8e8;color:#8d3c42'));
  assert.ok(!css.includes('.display-note:before'));
});


test('artwork is displayed without a clickable viewer, leaving references and contact intact',()=>{
  const html=readFileSync('public/index.html','utf8');
  const js=readFileSync('public/museum.js','utf8');
  const css=readFileSync('public/museum.css','utf8');
  assert.ok(!html.includes('id="viewer"')&&!js.includes('openWork(')&&!css.includes('#viewer'));
  assert.ok(js.includes("stage=el('div','stage')")&&js.includes('stage.append(image)')&&js.includes('image.alt=w.alt'));
  assert.ok(!css.includes('cursor:zoom'));
  assert.ok(js.includes('references(w)')&&html.includes('id="contact"')&&js.includes("contact.querySelector('.dismiss')"));
});

test('PBF order covers exactly eighteen distinct signed artworks and dates',()=>{
  const works=JSON.parse(readFileSync('public/collection.json'));
  const pbf=works.filter(w=>w.creator==='The Perry Bible Fellowship (Nicholas Gurewitch)');
  assert.equal(works.length,60);
  assert.equal(pbf.length,18);
  assert.equal(pbf.filter(w=>w.id==='punch-bout').length,1);
  for(const w of pbf){
    assert.equal(w.signed,true);
    assert.equal(w.acquired,'2022-02-18');
    assert.ok(w.links.some(([,url])=>url.startsWith('https://pbfcomics.com/comics/')));
    if(w.id!=='punch-bout'){assert.equal(w.paper,null);assert.equal(w.size,null);}
  }
});
test('filter panel has one filter-only icon, retains sort and live match count at the bottom',()=>{
  const html=readFileSync('public/index.html','utf8');
  const js=readFileSync('public/museum.js','utf8');
  assert.match(html,/id="options".*<path d="M3 5h18l-7 8v5l-4 2v-7z"/);
  assert.match(html,/<p id="filter-count" aria-live="polite"><\/p>/);
  assert.match(js,/filters\.insertBefore\(label,filterCount\)/);
  assert.match(js,/filterCount\.textContent=visible\.length===all\.length/);
});
