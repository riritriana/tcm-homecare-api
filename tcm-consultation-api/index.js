// index.js

import express from 'express';
import jwt from 'jsonwebtoken';
import { Op } from 'sequelize'; 
import { fileURLToPath } from 'url';
import path from 'path';
import bcrypt from 'bcrypt'; 
import 'dotenv/config'; // Memuat environment variables

// Konfigurasi dan Middleware
import authenticateUser from './middlewares/auth.js'; 
import { connectDB, sequelize } from './config/database.js';

// Model dan Relasi
import User from './models/User.js'; 
import Consultation from './models/Consultation.js'; 
User.hasMany(Consultation, { foreignKey: 'patient_id', as: 'SessionsAsPatient' });
User.hasMany(Consultation, { foreignKey: 'therapist_id', as: 'SessionsAsTherapist' });

// Swagger
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const swaggerDocument = YAML.load(path.join(__dirname, 'swagger.yaml'));

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET; 
const SALT_ROUNDS = 10; // Untuk hashing bcrypt

app.use(express.json()); 
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument)); 


// =================================================================
// FUNGSI OTORISASI PERAN (AUTHORIZE ROLE)
// =================================================================
const authorizeRole = (allowedRoles) => {
    return (req, res, next) => {
        // req.user.role diambil dari payload token JWT yang sudah diverifikasi
        const userRole = req.user.role; 

        if (allowedRoles.includes(userRole)) {
            next();
        } else {
            return res.status(403).json({ 
                message: 'Akses Ditolak: Peran Anda tidak diizinkan untuk aksi ini.' 
            });
        }
    };
};

// =================================================================
// ENDPOINT OTENTIKASI (REGISTER & LOGIN)
// =================================================================

// POST /api/register
app.post('/api/register', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: 'Email dan password wajib diisi.' });
    }

    try {
        const existingUser = await User.findOne({ where: { email: email } });
        if (existingUser) {
            return res.status(409).json({ message: 'Email sudah terdaftar.' }); 
        }

        // Hash Password
        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

        // Buat User Baru (Role Default: patient)
        const newUser = await User.create({
            email: email,
            password_hash: hashedPassword, 
            role: 'patient' 
        });

        res.status(201).json({ 
            message: 'Pendaftaran berhasil. Silakan login.', 
            user_id: newUser.user_id 
        });

    } catch (error) {
        console.error('Error during registration:', error);
        return res.status(500).json({ message: 'Terjadi kesalahan internal saat pendaftaran.' });
    }
});


// POST /api/login
app.post('/api/login', async (req, res) => {
    const { email, password } = req.body; 

    if (!email || !password) {
        return res.status(400).json({ message: 'Email dan password wajib diisi.' });
    }

    try {
        // 1. Cari User di Database
        const user = await User.findOne({ where: { email: email } });
        
        if (!user) {
            return res.status(401).json({ message: 'Email atau password salah.' }); 
        }

        // 2. Verifikasi Password (menggunakan bcrypt)
        const isPasswordValid = await bcrypt.compare(password, user.password_hash);
        
        if (!isPasswordValid) {
            return res.status(401).json({ message: 'Email atau password salah.' });
        }

        // 3. Jika valid, buat token
        const userPayload = { user_id: user.user_id, role: user.role };
        const token = jwt.sign(userPayload, JWT_SECRET, { expiresIn: '1h' });
        
        res.json({ message: `Login berhasil sebagai ${user.role}.`, token, user_id: user.user_id });

    } catch (error) {
        console.error('Error during login:', error);
        return res.status(500).json({ message: 'Terjadi kesalahan internal saat login.' });
    }
});


// =================================================================
// ENDPOINT UTAMA: /api/consultations
// =================================================================

// 1. GET /api/consultations
app.get('/api/consultations', authenticateUser, async (req, res) => {
    try {
        const requestingUserId = req.user.user_id; 
        const requestingUserRole = req.user.role; 

        let whereCondition = {};
        
        // Cek apakah role BUKAN admin
        if (requestingUserRole !== 'admin') {
            // Jika BUKAN Admin (Pasien/Terapis), terapkan filter ketat
            whereCondition = {
                [Op.or]: [ 
                    { patient_id: requestingUserId },
                    { therapist_id: requestingUserId }
                ]
            };
        }
        // Jika role adalah Admin, whereCondition tetap {} (kosong), 
        // yang akan mengambil semua data.

        const userConsultations = await Consultation.findAll({
            where: whereCondition, 
            include: [
                { model: User, as: 'Patient', attributes: ['user_id', 'email', 'role'] },
                { model: User, as: 'Therapist', attributes: ['user_id', 'email', 'role'] }
            ]
        });

        return res.status(200).json(userConsultations);
    } catch (error) {
        console.error('Error fetching consultations:', error);
        return res.status(500).json({ message: 'Terjadi kesalahan internal saat mengambil data.' });
    }
});

// 2. POST /api/consultations
app.post('/api/consultations', 
    authenticateUser, 
    authorizeRole(['patient']), 
    async (req, res) => {
        try {
            const { therapist_id, notes } = req.body;
            const patientId = req.user.user_id; // Diambil dari token Pasien

            // Validasi Sederhana
            if (!therapist_id || !notes) {
                return res.status(400).json({ message: 'therapist_id dan notes wajib diisi.' });
            }

            // Cek apakah therapist_id benar-benar ada dan role-nya 'therapist'
            const therapistExists = await User.findOne({ where: { user_id: therapist_id, role: 'therapist' } });
            if (!therapistExists) {
                return res.status(400).json({ message: 'ID Terapis tidak valid.' });
            }

            const newConsultation = await Consultation.create({
                patient_id: patientId, 
                therapist_id: therapist_id, 
                notes: notes,
                status: 'pending', 
            });

            return res.status(201).json(newConsultation);
        } catch (error) {
            console.error('Error creating consultation:', error);
            // Error 500 bisa jadi karena Foreign Key (therapist_id tidak ada)
            return res.status(500).json({ message: 'Terjadi kesalahan internal saat membuat sesi konsultasi.' });
        }
    }
);


// =================================================================
// START SERVER
// =================================================================
connectDB().then(() => {
    app.listen(PORT, () => {
        console.log(`Server ESM berjalan di http://localhost:${PORT}`);
        console.log(`Dokumentasi Swagger tersedia di http://localhost:${PORT}/api-docs`);
    });
});