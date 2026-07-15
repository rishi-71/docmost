import { pool } from './db.js';
async function inspectData() {
    try {
        const res = await pool.query('SELECT * FROM pages LIMIT 1');
        if (res.rows.length > 0) {
            console.log('Dummy page data:');
            console.log(JSON.stringify(res.rows[0], null, 2));
        }
        else {
            console.log('No pages found in table.');
        }
    }
    catch (err) {
        console.error('Error inspecting page data:', err);
    }
    finally {
        await pool.end();
    }
}
inspectData();
