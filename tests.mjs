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
