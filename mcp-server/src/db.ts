import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

// Use connectionString from environment variables
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export interface Project {
  id: string;
  title: string;
  slug_id: string;
  text_content?: string;
  description?: string;
  key_features?: string;
  objective?: string;
  outcome?: string;
  link?: string;
}

/**
 * List all projects (pages) in the Docmost database.
 */
export async function listProjects(): Promise<Project[]> {
  const result = await pool.query<Project>(
    'SELECT id, title, slug_id FROM pages ORDER BY title ASC'
  );
  return result.rows;
}

/**
 * Search projects (pages) by title or text content.
 */
export async function searchProjects(query: string): Promise<Project[]> {
  const pattern = `%${query}%`;
  const result = await pool.query<Project>(
    'SELECT id, title, slug_id, description, key_features, objective, outcome, link, text_content FROM pages WHERE title ILIKE $1 OR text_content ILIKE $1 ORDER BY title ASC',
    [pattern]
  );
  return result.rows;
}

/**
 * Retrieve a project page by its UUID.
 */
export async function getProjectById(id: string): Promise<Project | null> {
  const result = await pool.query<Project>(
    'SELECT id, title, slug_id, description, key_features, objective, outcome, link, text_content FROM pages WHERE id = $1',
    [id]
  );
  return result.rows[0] || null;
}

/**
 * Test the database connection.
 */
export async function testConnection(): Promise<boolean> {
  try {
    const res = await pool.query('SELECT NOW()');
    return !!res.rows[0];
  } catch (err) {
    console.error('Database connection test failed:', err);
    return false;
  }
}
export { pool };
