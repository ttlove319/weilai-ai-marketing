
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');

// 加载环境变量
dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function fixUser() {
    // 从 .env 获取目标用户名和密码
    const dbUrl = process.env.DATABASE_URL;
    if (!dbUrl) {
        console.error('未找到 DATABASE_URL');
        return;
    }

    const urlParts = new URL(dbUrl);
    const targetUser = urlParts.username;
    const targetPassword = urlParts.password;
    const dbName = urlParts.pathname.substring(1);

    console.log(`正在修复用户 ${targetUser} 的权限...`);

    // 使用 root 连接
    const config = {
        host: urlParts.hostname,
        port: urlParts.port || 3306,
        user: 'root',
        password: process.env.DB_PASSWORD || '', // 已知的 root 密码
        multipleStatements: true
    };

    try {
        const connection = await mysql.createConnection(config);

        const sql = `
            CREATE USER IF NOT EXISTS '${targetUser}'@'localhost' IDENTIFIED BY '${targetPassword}';
            GRANT ALL PRIVILEGES ON \`${dbName}\`.* TO '${targetUser}'@'localhost';
            FLUSH PRIVILEGES;
        `;

        await connection.query(sql);
        console.log('用户权限修复成功！');
        await connection.end();

    } catch (error) {
        console.error('修复失败:', error);
    }
}

fixUser();
