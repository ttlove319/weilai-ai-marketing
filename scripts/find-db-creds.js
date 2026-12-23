const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function findCreds() {
    const configs = [
        { user: 'root', password: '', host: 'localhost' },
        { user: 'root', password: '<DB_PASSWORD>', host: 'localhost' },
        { user: 'root', password: '<DB_PASSWORD>', host: 'localhost' },
        { user: 'root', password: '<DB_PASSWORD>', host: 'localhost' }
    ];

    let validConfig = null;

    for (const config of configs) {
        try {
            const connection = await mysql.createConnection({
                host: config.host,
                user: config.user,
                password: config.password
            });
            await connection.end();
            validConfig = config;
            console.log(`Found valid credentials: User=${config.user}, Password=${config.password}`);
            break;
        } catch (err) {
            // console.log(`Failed: ${config.password}`);
        }
    }

    if (validConfig) {
        const envPath = path.join(__dirname, '..', '.env');
        // Check if .env has content
        let currentContent = '';
        if (fs.existsSync(envPath)) {
            currentContent = fs.readFileSync(envPath, 'utf8');
        }

        if (currentContent.length < 10) {
            const envContent = `DATABASE_URL="mysql://${validConfig.user}:${validConfig.password}@${validConfig.host}:3306/ai_weilai_wang"
JWT_SECRET="secret-${Date.now()}"
NEXT_PUBLIC_SITE_NAME="未来已来 AI 门户"
NEXT_PUBLIC_SITE_URL="http://localhost:3000"
ADMIN_USERNAME="admin"
ADMIN_PASSWORD="<CHANGE_ME_ADMIN_PASSWORD>"
`;
            fs.writeFileSync(envPath, envContent);
            console.log('.env file updated.');
        } else {
            console.log('.env file already exists and is not empty. Skipping overwrite.');
        }
    } else {
        console.error('No valid credentials found.');
        process.exit(1);
    }
}

findCreds();
