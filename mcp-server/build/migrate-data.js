import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();
const { Pool } = pg;
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});
// Space and Workspace IDs from the existing Docmost setup
const SPACE_ID = "019f5b68-955c-79ae-9ec7-9e2d7c22e228";
const WORKSPACE_ID = "019f5b68-954c-7a31-81e2-75c7d1b5146b";
const USER_ID = "019f5b68-9540-79ba-8aca-490753609191";
function generateSlug(length = 10) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}
function parseProjectsFile(filePath) {
    const content = fs.readFileSync(filePath, 'utf-8');
    const blocks = content.split('Project Title:');
    const projectBlocks = blocks.slice(1).map(b => b.trim());
    const projects = [];
    for (const block of projectBlocks) {
        const lines = block.split('\n');
        let title = lines[0].trim();
        const rest = lines.slice(1).join('\n').trim();
        let desc = '';
        let features = '';
        let obj = '';
        let outcome = '';
        let link = '';
        const pDesc = rest.indexOf('Project Description:');
        const pDescAlt = rest.indexOf('Description:');
        const descIdx = pDesc !== -1 ? pDesc : pDescAlt;
        const pFeatures = rest.indexOf('Key Features:');
        const pFeaturesAlt = rest.indexOf('Features:');
        const featuresIdx = pFeatures !== -1 ? pFeatures : pFeaturesAlt;
        const objIdx = rest.indexOf('Objective:');
        const outcomeIdx = rest.indexOf('Outcome:');
        let linkIdx = rest.indexOf('Link:');
        if (linkIdx === -1) {
            const match = rest.match(/https?:\/\//);
            if (match && match.index !== undefined) {
                linkIdx = match.index;
            }
        }
        const sections = [
            { name: 'desc', pos: descIdx, headers: ['Project Description:', 'Description:'] },
            { name: 'features', pos: featuresIdx, headers: ['Key Features:', 'Features:'] },
            { name: 'objective', pos: objIdx, headers: ['Objective:'] },
            { name: 'outcome', pos: outcomeIdx, headers: ['Outcome:'] },
            { name: 'link', pos: linkIdx, headers: ['Link:'] }
        ];
        const activeSections = sections
            .filter(s => s.pos !== -1)
            .sort((a, b) => a.pos - b.pos);
        for (let i = 0; i < activeSections.length; i++) {
            const sec = activeSections[i];
            let hdrUsed = '';
            for (const h of sec.headers) {
                if (rest.substring(sec.pos).startsWith(h)) {
                    hdrUsed = h;
                    break;
                }
            }
            if (!hdrUsed) {
                hdrUsed = sec.headers[0];
            }
            const startIdx = sec.pos + hdrUsed.length;
            const endIdx = (i + 1 < activeSections.length) ? activeSections[i + 1].pos : rest.length;
            const secText = rest.substring(startIdx, endIdx).strip();
            if (sec.name === 'desc') {
                desc = secText;
            }
            else if (sec.name === 'features') {
                features = secText;
            }
            else if (sec.name === 'objective') {
                obj = secText;
            }
            else if (sec.name === 'outcome') {
                outcome = secText;
            }
            else if (sec.name === 'link') {
                if (hdrUsed === 'https://' || hdrUsed === 'http://') {
                    link = (hdrUsed + secText).trim();
                }
                else {
                    link = secText;
                }
            }
        }
        // Clean up links stuck together
        if (link) {
            link = link.replace(/(https?:\/\/\S+?)(https?:\/\/)/g, '$1 $2');
            link = link.replace(/http:\s*\/\//g, 'http://');
            link = link.replace(/https:\s*\/\//g, 'https://');
        }
        else {
            const match = rest.match(/(https?:\/\/\S+)/);
            if (match) {
                link = match[1];
            }
        }
        // Remove potential leading "Project Title:"
        title = title.replace(/^Project Title:\s*/, '').trim();
        // Skip empty project frames
        if (!desc && !features && !obj && !outcome) {
            continue;
        }
        projects.push({
            title,
            description: desc,
            key_features: features,
            objective: obj,
            outcome: outcome,
            link
        });
    }
    return projects;
}
String.prototype.strip = function () {
    return this.trim();
};
function createProseMirrorJson(p) {
    const docContent = [];
    docContent.push({
        type: "heading",
        attrs: { level: 1 },
        content: [{ type: "text", text: p.title }]
    });
    if (p.description) {
        docContent.push({
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Project Description" }]
        });
        docContent.push({
            type: "paragraph",
            content: [{ type: "text", text: p.description }]
        });
    }
    if (p.key_features) {
        docContent.push({
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Key Features" }]
        });
        docContent.push({
            type: "paragraph",
            content: [{ type: "text", text: p.key_features }]
        });
    }
    if (p.objective) {
        docContent.push({
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Objective" }]
        });
        docContent.push({
            type: "paragraph",
            content: [{ type: "text", text: p.objective }]
        });
    }
    if (p.outcome) {
        docContent.push({
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Outcome" }]
        });
        docContent.push({
            type: "paragraph",
            content: [{ type: "text", text: p.outcome }]
        });
    }
    if (p.link) {
        docContent.push({
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Project Link" }]
        });
        docContent.push({
            type: "paragraph",
            content: [{ type: "text", text: p.link }]
        });
    }
    return {
        type: "doc",
        content: docContent
    };
}
function createTextContent(p) {
    let text = `Project Title: ${p.title}\n\n`;
    if (p.description)
        text += `Project Description:\n${p.description}\n\n`;
    if (p.key_features)
        text += `Key Features:\n${p.key_features}\n\n`;
    if (p.objective)
        text += `Objective:\n${p.objective}\n\n`;
    if (p.outcome)
        text += `Outcome:\n${p.outcome}\n\n`;
    if (p.link)
        text += `Link:\n${p.link}\n\n`;
    return text;
}
async function migrate() {
    console.log("Starting DB Migration...");
    try {
        // 1. Add new columns to 'pages' table
        console.log("Adding new columns if they do not exist...");
        await pool.query(`
      ALTER TABLE pages 
      ADD COLUMN IF NOT EXISTS description TEXT,
      ADD COLUMN IF NOT EXISTS key_features TEXT,
      ADD COLUMN IF NOT EXISTS objective TEXT,
      ADD COLUMN IF NOT EXISTS outcome TEXT,
      ADD COLUMN IF NOT EXISTS link TEXT;
    `);
        console.log("Columns verified/added successfully.");
        // 2. Truncate pages table
        console.log("Clearing existing dummy data from pages...");
        await pool.query("TRUNCATE TABLE pages CASCADE;");
        console.log("Pages table cleared.");
        // 3. Parse projects
        const docxTxtPath = path.resolve('c:/docmost/extracted_projects.txt');
        console.log(`Parsing projects from ${docxTxtPath}...`);
        const projects = parseProjectsFile(docxTxtPath);
        console.log(`Parsed ${projects.length} original projects.`);
        // 4. Insert projects
        console.log("Inserting projects into pages table...");
        for (const p of projects) {
            const id = crypto.randomUUID();
            const slug = generateSlug();
            const contentJson = createProseMirrorJson(p);
            const textContent = createTextContent(p);
            const now = new Date();
            await pool.query(`
        INSERT INTO pages (
          id, slug_id, title, content, text_content, 
          space_id, workspace_id, creator_id, last_updated_by_id,
          is_locked, is_base, base_schema_version, contributor_ids,
          created_at, updated_at,
          description, key_features, objective, outcome, link
        ) VALUES (
          $1, $2, $3, $4, $5, 
          $6, $7, $8, $9, 
          $10, $11, $12, $13, 
          $14, $15,
          $16, $17, $18, $19, $20
        )
      `, [
                id, slug, p.title, JSON.stringify(contentJson), textContent,
                SPACE_ID, WORKSPACE_ID, USER_ID, USER_ID,
                false, false, 0, [USER_ID],
                now, now,
                p.description, p.key_features, p.objective, p.outcome, p.link
            ]);
            console.log(`Inserted: ${p.title}`);
        }
        console.log("Migration completed successfully!");
    }
    catch (err) {
        console.error("Migration failed:", err);
    }
    finally {
        await pool.end();
    }
}
migrate();
