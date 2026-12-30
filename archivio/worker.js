// Archivio condiviso delle proposte. Ogni richiesta porta un codice (x-code):
//   CODE        team: vede, cambia ed elimina tutto
//   CODE_GUEST  chi ha il link: vede solo le schede in GUEST_SETS e cambia solo le proposte create dal suo browser (x-me)
//   GET /p          tutte le proposte
//   PUT /p/:id      crea (rev 0) o aggiorna (rev = quella che si aveva davanti; 409 se nel frattempo è cambiata)
//   DELETE /p/:id   toglie la proposta dall'elenco; la riga resta nel database con del = 1
const COLS = 'id,k,title,seq,who,by,at,rev,own';
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const hash = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
async function allowed(given, code) {
  if (!code || !given) return false;
  const [a, b] = await Promise.all([hash(given), hash(code)]);
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
function cleanSeq(q) {
  if (!Array.isArray(q) || !q.length || q.length > 20) return null;
  const o = [];
  for (const s of q) {
    if (!s || typeof s.id !== 'string' || !/^[\w.-]{1,80}$/.test(s.id)) return null;
    const v = { id: s.id };
    if (s.h === 'L' || s.h === 'R') v.h = s.h;
    for (const c of ['x', 'y', 'z']) if (typeof s[c] === 'number' && isFinite(s[c])) v[c] = s[c];
    o.push(v);
  }
  return o;
}
export default {
  async fetch(req, env) {
    const head = { 'Access-Control-Allow-Origin': env.ORIGIN, 'Access-Control-Allow-Headers': 'content-type,x-code,x-me', 'Access-Control-Allow-Methods': 'GET,PUT,DELETE', 'Access-Control-Max-Age': '86400', 'Cache-Control': 'no-store', Vary: 'Origin' };
    const send = (b, status = 200) => Response.json(b, { status, headers: head });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
    try {
      const given = req.headers.get('x-code'), team = await allowed(given, env.CODE);
      if (!team && !await allowed(given, env.CODE_GUEST)) return send({ error: 'code' }, 401);
      const sets = String(env.GUEST_SETS || '').split(','), sees = k => team || sets.includes(k);
      const token = req.headers.get('x-me') || '', me = /^[a-f0-9]{32}$/.test(token) ? hex(await hash(token)) : '';
      const can = r => team || (sees(r.k) && !!me && r.own === me);
      const out = r => { const { own, ...p } = r; return { ...p, seq: JSON.parse(r.seq), mine: can(r) }; };
      const path = new URL(req.url).pathname;
      const row = id => env.DB.prepare(`SELECT ${COLS} FROM props WHERE id=? AND del=0`).bind(id).first();
      if (path === '/p' && req.method === 'GET') {
        const { results } = await env.DB.prepare(`SELECT ${COLS} FROM props WHERE del=0 ORDER BY at DESC LIMIT 500`).all();
        return send(results.filter(r => sees(r.k)).map(out));
      }
      const m = path.match(/^\/p\/(p[a-z0-9]{6,30})$/);
      if (!m) return send({ error: 'path' }, 404);
      const id = m[1];
      const old = await env.DB.prepare(`SELECT ${COLS} FROM props WHERE id=?`).bind(id).first();
      if (old && !can(old)) return send({ error: 'owner' }, 403);
      if (req.method === 'DELETE') { await env.DB.prepare('UPDATE props SET del=1,rev=rev+1 WHERE id=?').bind(id).run(); return send({ ok: true }); }
      if (req.method !== 'PUT') return send({ error: 'method' }, 405);
      const text = await req.text(); if (text.length > 10000) return send({ error: 'size' }, 413);
      let b; try { b = JSON.parse(text); } catch { return send({ error: 'json' }, 400); }
      const seq = cleanSeq(b?.seq), k = str(b?.k, 12), title = str(b?.title, 80), who = str(b?.who, 40), rev = Number(b?.rev) || 0;
      if (!seq || !title || !who || !/^[a-z0-9]+$/.test(k)) return send({ error: 'data' }, 400);
      if (!sees(k) || (!team && !me)) return send({ error: 'owner' }, 403);
      const q = rev === 0
        ? env.DB.prepare('INSERT INTO props(id,k,title,seq,who,by,at,own,rev) VALUES(?,?,?,?,?,?,?,?,1) ON CONFLICT(id) DO NOTHING').bind(id, k, title, JSON.stringify(seq), who, who, Date.now(), me)
        : env.DB.prepare('UPDATE props SET title=?,seq=?,by=?,at=?,rev=rev+1 WHERE id=? AND rev=? AND del=0').bind(title, JSON.stringify(seq), who, Date.now(), id, rev);
      const done = (await q.run()).meta.changes === 1, now = await row(id);
      return done && now ? send(out(now)) : send({ error: 'conflict', now: now ? out(now) : null }, 409);
    } catch (e) { console.error(e); return send({ error: 'server' }, 500); }
  }
};
