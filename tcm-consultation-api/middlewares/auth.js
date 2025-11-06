import jwt from 'jsonwebtoken';
import 'dotenv/config'; // Memastikan JWT_SECRET dari .env dimuat

const JWT_SECRET = process.env.JWT_SECRET; 

const authenticateUser = (req, res, next) => {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Akses Ditolak: Token tidak ditemukan atau format salah.' });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, JWT_SECRET);        
        // Simpan data user (user_id dan role) ke objek request
        req.user = decoded; 
        
        next(); 
    } catch (error) {
        // 401: Unauthorized (Token kadaluarsa/tidak valid)
        return res.status(401).json({ message: 'Akses Ditolak: Token tidak valid.' });
    }
};

export default authenticateUser;