const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function install() {
    const { DB_HOST, DB_PORT, DB_USER, DB_PASS, DB_NAME } = process.env;

    if (!DB_HOST || !DB_USER || !DB_NAME) {
        console.error('Missing database configuration environment variables.');
        process.exit(1);
    }

    const sqlPath = path.join(process.cwd(), 'database', 'init.sql');
    if (!fs.existsSync(sqlPath)) {
        console.error('database/init.sql not found.');
        process.exit(1);
    }

    console.log(`Connecting to database ${DB_NAME} at ${DB_HOST}:${DB_PORT}...`);
    
    let connection;
    try {
        connection = await mysql.createConnection({
            host: DB_HOST,
            port: DB_PORT || 3306,
            user: DB_USER,
            password: DB_PASS,
            multipleStatements: true
        });

        // Create DB if not exists (though usually it should exist or we create it)
        // The install route usually expects the DB name to be valid or we create it.
        // Let's try to create it.
        await connection.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
        await connection.query(`USE \`${DB_NAME}\`;`);

        console.log('Executing init.sql...');
        const sql = fs.readFileSync(sqlPath, 'utf8');
        await connection.query(sql);

        console.log('Database initialized successfully from backup.');

    } catch (err) {
        console.error('Error executing SQL:', err);
        process.exit(1);
    } finally {
        if (connection) await connection.end();
    }
}

install();
