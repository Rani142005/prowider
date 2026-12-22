import pg from 'pg';
export const pool = globalThis.pool ??= new pg.Pool({connectionString:process.env.DATABASE_URL,max:5});
export const q = async (s,v) => (await pool.query(s,v)).rows;
export async function tx(fn){
  const c = await pool.connect();
  try { await c.query('begin'); const r = await fn(c); await c.query('commit'); return r; }
  catch(e){ await c.query('rollback'); throw e; }
  finally { c.release(); }
}
export const isAdmin = req => !!process.env.ADMIN_KEY && req.headers.get('x-admin-key')===process.env.ADMIN_KEY;
