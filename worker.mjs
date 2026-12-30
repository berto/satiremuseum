const host = 'gaggenheim.com';

function answer(status, data = {}) {
  return Response.json(data, {status, headers: {
    'Cache-Control':'private, no-store, max-age=0',
    'X-Content-Type-Options':'nosniff',
    'X-Robots-Tag':'noindex'
  }});
}

async function contact(request, env) {
  if(request.method!=='POST')return answer(405);
  if(request.headers.get('Origin')!=='https://'+host)return answer(403);
  if(!request.headers.get('Content-Type')?.startsWith('application/json'))return answer(415);
  if(Number(request.headers.get('Content-Length'))>4096)return answer(413);
  let token;
  try { ({token}=await request.json()); } catch {return answer(400)}
  if(typeof token!=='string'||!token||token.length>2048)return answer(400);
  if(!env.TURNSTILE_SECRET||!env.CONTACT_EMAIL)return answer(503);
  try{
    const body=new URLSearchParams({response:token,secret:env.TURNSTILE_SECRET});
    const ip=request.headers.get('CF-Connecting-IP');
    if(ip)body.set('remoteip',ip);
    const check=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',body,signal:AbortSignal.timeout(9000)
    });
    if(!check.ok)return answer(503);
    const result=await check.json();
    if(result.success!==true||result.hostname!==host||result.action!=='contact')return answer(403);
    return answer(200,{email:env.CONTACT_EMAIL});
  }catch{return answer(503)}
}

export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.hostname==='www.'+host||url.protocol==='http:'){
      url.hostname=host;
      url.protocol='https:';
      return Response.redirect(url.href,308);
    }
    if(url.hostname!==host)return answer(404);
    if(url.pathname==='/api/contact')return contact(request,env);
    if(!['GET','HEAD'].includes(request.method))return answer(405);
    const asset=await env.ASSETS.fetch(request);
    const r=new Response(asset.body,asset);
    r.headers.set('X-Content-Type-Options','nosniff');
    r.headers.set('Referrer-Policy','strict-origin-when-cross-origin');
    r.headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    r.headers.set('Content-Security-Policy',"default-src 'self'; frame-src https://challenges.cloudflare.com; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; connect-src 'self' https://challenges.cloudflare.com; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'");
    r.headers.set('Cache-Control',asset.ok&&url.pathname.startsWith('/art/')?'public, max-age=86400':'no-cache');
    return r;
  }
};
