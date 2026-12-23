const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function restore() {
    const dumpFile = path.join(__dirname, 'backup_db.sql');
    if (!fs.existsSync(dumpFile)) {
        console.error('backup_db.sql not found!');
        return;
    }

    const sql = fs.readFileSync(dumpFile, 'utf8');
    
    // Try connection options
    const configs = [
        { user: 'root', password: '', host: 'localhost' },
        { user: 'root', password: '<DB_PASSWORD>', host: 'localhost' },
        { user: 'root', password: '<DB_PASSWORD>', host: 'localhost' },
        { user: 'root', password: '<DB_PASSWORD>', host: 'localhost' }
    ];

    let connection = null;
    let validConfig = null;

    for (const config of configs) {
        try {
            console.log(`Trying to connect with user: ${config.user}, password: ${config.password ? '******' : '(empty)'}...`);
            connection = await mysql.createConnection({
                host: config.host,
                user: config.user,
                password: config.password,
                multipleStatements: true
            });
            validConfig = config;
            console.log('Connected successfully!');
            break;
        } catch (err) {
            console.log(`Failed: ${err.message}`);
        }
    }

    if (!connection) {
        console.error('Could not connect to MySQL with common credentials.');
        return;
    }

    try {
        console.log('Creating database ai_weilai_wang if not exists...');
        await connection.query('CREATE DATABASE IF NOT EXISTS ai_weilai_wang CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;');
        await connection.query('USE ai_weilai_wang;');

        console.log('Restoring data from backup_db.sql...');
        // Execute the SQL dump
        // Note: huge files might need streaming, but for typical project backups this works
        await connection.query(sql);
        
        console.log('Database restored successfully!');

        // Write .env file
        const envContent = `DATABASE_URL="mysql://${validConfig.user}:${validConfig.password}@${validConfig.host}:3306/ai_weilai_wang"
JWT_SECRET="restored-secret-${Date.now()}"
NEXT_PUBLIC_SITE_NAME="未来已来 AI 门户"
NEXT_PUBLIC_SITE_URL="http://localhost:3000"
ADMIN_USERNAME="admin"
`;
        fs.writeFileSync(path.join(__dirname, '.env'), envContent);
        console.log('.env file created with valid configuration.');

    } catch (err) {
        console.error('Error during restoration:', err);
    } finally {
        await connection.end();
    }
}

restore();
