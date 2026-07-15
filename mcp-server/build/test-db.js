import { testConnection, listProjects, getProjectById, searchProjects, pool } from './db.js';
async function runTest() {
    console.log('Testing connection to PostgreSQL...');
    const connected = await testConnection();
    if (!connected) {
        console.error('Failed to connect to the database.');
        process.exit(1);
    }
    console.log('Connection successful!');
    console.log('Fetching projects from the pages table...');
    try {
        const projects = await listProjects();
        console.log(`Successfully fetched ${projects.length} projects:`);
        console.log(JSON.stringify(projects, null, 2));
        if (projects.length > 0) {
            const firstProject = projects[0];
            console.log(`\nTesting getProjectById with ID ${firstProject.id} (${firstProject.title})...`);
            const details = await getProjectById(firstProject.id);
            console.log('Project Details:');
            console.log(JSON.stringify(details, null, 2));
        }
        console.log('\nTesting searchProjects with query "Patient"...');
        const searchResults = await searchProjects('Patient');
        console.log('Search Results:');
        console.log(JSON.stringify(searchResults, null, 2));
    }
    catch (err) {
        console.error('Error fetching projects:', err);
    }
    finally {
        await pool.end();
        console.log('Database pool closed.');
    }
}
runTest().catch((err) => {
    console.error('Test run failed:', err);
});
