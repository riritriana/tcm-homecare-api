import { Sequelize } from 'sequelize';
import 'dotenv/config'; 

const sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASS,
    {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        dialect: 'postgres', 
        logging: false,
    }
);

const connectDB = async () => {
    try {
        await sequelize.authenticate();
        console.log('Koneksi database berhasil.');
        await sequelize.sync({ alter: true });
        console.log('Database disinkronisasi.');

    } catch (error) {
        console.error('Gagal terhubung ke database. Pastikan PostgreSQL berjalan dan .env benar:', error.message);
        process.exit(1); 
    }
};

export { sequelize, connectDB };