import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';
import User from './User.js'; 

const Consultation = sequelize.define('Consultation', {
    consultation_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    notes: {
        type: DataTypes.TEXT,
        allowNull: false,
    },
    status: {
        type: DataTypes.ENUM('pending', 'active', 'closed'),
        defaultValue: 'pending',
    },

}, {
    timestamps: true,
});

// Relasi Foreign Key ke model User
Consultation.belongsTo(User, { as: 'Patient', foreignKey: 'patient_id' });
Consultation.belongsTo(User, { as: 'Therapist', foreignKey: 'therapist_id' });

export default Consultation;