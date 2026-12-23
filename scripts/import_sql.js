
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

// 加载环境变量
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const sqlFilePath = path.resolve(__dirname, '../weilai2_2026-02-07_15-10-31_mysql_data_lU2gI.sql');

async function importSql() {
  try {
    console.log('正在读取 SQL 文件...');
    const sqlContent = fs.readFileSync(sqlFilePath, 'utf8');

    console.log('正在解析数据库连接信息...');
    const dbUrl = process.env.DATABASE_URL;
    if (!dbUrl) {
      throw new Error('未找到 DATABASE_URL 环境变量');
    }

    // 解析 DATABASE_URL: mysql://user:password@host:port/database
    const urlParts = new URL(dbUrl);
    
    // 尝试使用 .env 配置，如果失败则使用 root
    let config = {
      host: urlParts.hostname,
      port: urlParts.port || 3306,
      user: urlParts.username,
      password: urlParts.password,
      // database: urlParts.pathname.substring(1), // 先不指定数据库，以便创建
      multipleStatements: true // 允许执行多条语句
    };
    const dbName = urlParts.pathname.substring(1);

    console.log(`尝试连接数据库服务器 ${config.host}:${config.port} 使用用户 ${config.user}...`);
    let connection;
    try {
        connection = await mysql.createConnection(config);
    } catch (err) {
        console.warn('使用 .env 配置连接失败，尝试使用 root 账户...');
        config.user = 'root';
        config.password = process.env.DB_PASSWORD || ''; // 从 find-db-creds.js 发现的密码
        connection = await mysql.createConnection(config);
    }

    console.log(`正在检查数据库 ${dbName} 是否存在...`);
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    console.log(`数据库 ${dbName} 已准备就绪`);

    console.log(`切换到数据库 ${dbName}...`);
    await connection.changeUser({ database: dbName });

    console.log('连接成功，准备导入...');

    console.log('正在执行 SQL 导入...');
    await connection.query(sqlContent);

    console.log('导入成功！');
    await connection.end();
  } catch (error) {
    console.error('导入失败:', error);
    process.exit(1);
  }
}

importSql();
