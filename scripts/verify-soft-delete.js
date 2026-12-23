
const mysql = require('mysql2/promise');
require('dotenv').config();

async function verify() {
    const dbUrl = process.env.DATABASE_URL;
    if (!dbUrl) {
        console.error('DATABASE_URL not found');
        return;
    }

    // Parse DB URL manually to get connection info
    const match = dbUrl.match(/mysql:\/\/(.*):(.*)@(.*):(\d+)\/(.*)/);
    if (!match) {
        console.error('Invalid DATABASE_URL format');
        return;
    }

    const [_, user, password, host, port, database] = match;

    const connection = await mysql.createConnection({
        host, user, password, port, database
    });

    try {
        console.log(`Checking tables in ${database}...`);

        const tables = ['appuser', 'hotarticle'];
        for (const table of tables) {
            const [rows] = await connection.execute(`SHOW COLUMNS FROM ${table} LIKE 'deletedAt'`);
            if (rows.length > 0) {
                console.log(`✅ Table '${table}' has 'deletedAt' column.`);
            } else {
                console.error(`❌ Table '${table}' MISSING 'deletedAt' column!`);
            }
        }

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await connection.end();
    }
}

verify();
