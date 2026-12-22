import pg from 'pg'; import fs from 'fs';
const c = new pg.Client({connectionString:process.env.DATABASE_URL});
await c.connect(); await c.query(fs.readFileSync('scripts/schema.sql','utf8')); await c.end();
console.log('Database ready');
