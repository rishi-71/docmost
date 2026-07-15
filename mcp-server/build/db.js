import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();
const { Pool } = pg;
// Use connectionString from environment variables
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});
/**
 * List all projects (pages) in the Docmost database.
 */
export async function listProjects() {
    const result = await pool.query('SELECT id, title, slug_id FROM pages ORDER BY title ASC');
    return result.rows;
}
/**
 * Search projects (pages) by title or text content.
 */
export async function searchProjects(query) {
    const pattern = `%${query}%`;
    const result = await pool.query('SELECT id, title, slug_id, description, key_features, objective, outcome, link, text_content FROM pages WHERE title ILIKE $1 OR text_content ILIKE $1 ORDER BY title ASC', [pattern]);
    return result.rows;
}
/**
 * Retrieve a project page by its UUID.
 */
export async function getProjectById(id) {
    const result = await pool.query('SELECT id, title, slug_id, description, key_features, objective, outcome, link, text_content FROM pages WHERE id = $1', [id]);
    return result.rows[0] || null;
}
/**
 * Test the database connection.
 */
export async function testConnection() {
    try {
        const res = await pool.query('SELECT NOW()');
        return !!res.rows[0];
    }
    catch (err) {
        console.error('Database connection test failed:', err);
        return false;
    }
}
export { pool };
