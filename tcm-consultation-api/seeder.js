import User from './models/User.js';
import { connectDB } from './config/database.js';
import bcrypt from 'bcrypt'; // Library untuk hashing password

const SALT_ROUNDS = 10; // Jumlah salt round untuk hashing

const seedDatabase = async () => {
    try {
        // 1. Koneksi dan Sinkronisasi DB
        // NOTE: connectDB() akan memanggil sequelize.sync({ alter: true })
        await connectDB(); 

        // 2. Cek apakah ada user (agar tidak double seeding)
        const userCount = await User.count();
        if (userCount > 0) {
            console.log("Database sudah terisi data awal. Seeding dilewati.");
            return;
        }

        console.log("Memulai Seeding Data Awal (Admin & Terapis)...");

        // 3. Hashing Password untuk Keamanan
        const hashedPasswordTerapis = await bcrypt.hash('pass_terapis', SALT_ROUNDS);
        const hashedPasswordAdmin = await bcrypt.hash('pass_admin', SALT_ROUNDS); 

        // 4. Membuat Data Terapis
        await User.create({
            user_id: 201, 
            email: 'terapis@tcm.com',
            role: 'therapist',
            password_hash: hashedPasswordTerapis 
        });
        console.log("  -> Terapis (ID 201) berhasil dibuat.");

        // 5. Membuat Data Admin
        await User.create({
            user_id: 301, 
            email: 'admin@tcm.com',
            role: 'admin',
            password_hash: hashedPasswordAdmin 
        });
        console.log("  -> Admin (ID 301) berhasil dibuat.");
        console.log("\n Seeding selesai. Pasien harus mendaftar via /api/register.");

    } catch (error) {
        console.error("Gagal menjalankan seeder:", error);
    }
};

seedDatabase();