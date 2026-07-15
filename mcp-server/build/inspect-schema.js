import { pool } from './db.js';
async function inspect() {
    try {
        const res = await pool.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_name = 'pages'
      ORDER BY ordinal_position;
    `);
        console.log('Columns in pages table:');
        console.log(JSON.stringify(res.rows, null, 2));
    }
    catch (err) {
        console.error('Error inspecting table:', err);
    }
    finally {
        await pool.end();
    }
}
inspect();
