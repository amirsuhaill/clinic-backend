const { Router } = require('express');
const patientRouter = Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken'); 
const Patient = require('../models/Patient');

const SECRET = process.env.JWT_SECRET || 'your-secret-key-here';


patientRouter.post('/signup', async (req, res) => {
    const password = req.body.password;
    const hashedPassword = await bcrypt.hash(password, 10);
    
    try {
        const newPatient = await Patient.create({ 
            first_name: req.body.first_name,
            last_name: req.body.last_name,
            email: req.body.email,
            phone: req.body.phone,
            date_of_birth: req.body.date_of_birth,
            gender: req.body.gender,
            password_hash: hashedPassword,         
            address: req.body.address,
            emergency_contact: req.body.emergency_contact,
            blood_group: req.body.blood_group,
            allergies: req.body.allergies
        });
        
        return res.status(201).json({ 
            message: "Patient registered successfully",
            patientId: newPatient._id 
        });
    } catch(e) {
        res.status(500).json({ 
            message: "Registration failed", 
            error: e.message 
        });
    }
});


patientRouter.post('/signin', async (req, res) => {
    const { email, password } = req.body;

    try {
        const user = await Patient.findOne({ email: email });
        
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        
        const passMatch = await bcrypt.compare(password, user.password_hash);
        
        if (!passMatch) {
            return res.status(401).json({ message: "Incorrect password" });
        }
        
        const token = jwt.sign({ id: user._id }, SECRET, { expiresIn: '24h' });
        res.json({ token, message: "Login successful" });
        
    } catch(e) {
        res.status(500).json({ message: "Login failed", error: e.message });
    }
});


patientRouter.get('/profile', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token; 
    
    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }
    
    try {
        const decodedInfo = jwt.verify(token, SECRET); 
        const id = decodedInfo.id;
        
        const patientInfo = await Patient.findOne({ _id: id })
            .select('-password_hash');
        
        if (!patientInfo) {
            return res.status(404).json({ message: "Patient not found" });
        }
        
        res.json(patientInfo);
        
    } catch(e) {
        if (e.name === 'TokenExpiredError') {
            return res.status(401).json({ message: "Token expired" });
        }
        res.status(401).json({ message: "Invalid token", error: e.message });
    }
});


patientRouter.put('/edit', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;
    
    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }
    
    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const id = decodedInfo.id;
        
        const allowedUpdates = [
            'first_name', 'last_name', 'phone', 'address', 
            'emergency_contact', 'blood_group', 'allergies'
        ];
        
        const updates = {};
        allowedUpdates.forEach(field => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        });
        
        if (req.body.password) {
            updates.password_hash = await bcrypt.hash(req.body.password, 10);
        }
        
        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ message: "No valid fields to update" });
        }
        
        const updatedPatient = await Patient.findOneAndUpdate(
            { _id: id },
            { $set: updates },
            { new: true, runValidators: true }
        ).select('-password_hash');
        
        if (!updatedPatient) {
            return res.status(404).json({ message: "Patient not found" });
        }
        
        res.json({ 
            message: "Profile updated successfully", 
            patient: updatedPatient 
        });
        
    } catch(e) {
        if (e.name === 'ValidationError') {
            return res.status(400).json({ message: "Validation error", error: e.message });
        }
        res.status(500).json({ message: "Update failed", error: e.message });
    }
});


patientRouter.get('/appointments', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;
    
    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }
    
    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const id = decodedInfo.id;
        
        const appointments = await Appointment.find({ patient_id: id })
            .populate('doctor_id', 'first_name last_name specialization email phone')
            .sort({ appointment_date: 1, appointment_time: 1 })
            .select('-__v');
        
        if (!appointments || appointments.length === 0) {
            return res.status(404).json({ 
                message: "No appointments found",
                appointments: [] 
            });
        }
        
        res.json({ 
            message: "Appointments retrieved successfully",
            count: appointments.length,
            appointments 
        });
        
    } catch(e) {
        if (e.name === 'TokenExpiredError') {
            return res.status(401).json({ message: "Token expired" });
        }
        if (e.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: "Invalid token" });
        }
        res.status(500).json({ 
            message: "Failed to retrieve appointments", 
            error: e.message 
        });
    }
});


patientRouter.post('/appointment/book', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;
    
    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }
    
    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const id = decodedInfo.id;
        
        const { 
            doctor_id, 
            appointment_type,
            appointment_date, 
            appointment_time, 
            
        } = req.body;
        
        if (!doctor_id || !appointment_date || !appointment_time) {
            return res.status(400).json({ 
                message: "Missing required fields: doctor_id, appointment_date, and appointment_time are required" 
            });
        }
        
        const appointmentDate = new Date(appointment_date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        if (appointmentDate < today) {
            return res.status(400).json({ 
                message: "Cannot book appointments in the past" 
            });
        }
        
        const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
        if (!timeRegex.test(appointment_time)) {
            return res.status(400).json({ 
                message: "Invalid time format. Please use HH:MM format" 
            });
        }
        
        const newAppointment = await Appointment.create({
            patient_id: id,
            doctor_id,
            appointment_date: appointmentDate,
            appointment_time,
            appointment_type: appointment_type || '',
            status: 'Scheduled'
        });
        
        await newAppointment.populate('doctor_id', 'first_name last_name specialization');
        
        res.status(201).json({
            message: "Appointment booked successfully",
            appointment: newAppointment
        });
        
    } catch(e) {
        if (e.code === 11000) {
            return res.status(409).json({ 
                message: "This time slot is already booked. Please choose a different time." 
            });
        }
        
        if (e.name === 'TokenExpiredError') {
            return res.status(401).json({ message: "Token expired" });
        }
        if (e.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: "Invalid token" });
        }
        
        if (e.name === 'ValidationError') {
            return res.status(400).json({ 
                message: "Validation error", 
                error: e.message 
            });
        }
        
        if (e.name === 'CastError') {
            return res.status(400).json({ 
                message: "Invalid doctor ID format" 
            });
        }
        
        res.status(500).json({ 
            message: "Failed to book appointment", 
            error: e.message 
        });
    }
});


patientRouter.get('/dental-records', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;
    
    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }
    
    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const patientId = decodedInfo.id;
        
        const query = { patient_id: patientId };
        
        const statusFilter = req.query.status;
        if (statusFilter) {
            const validStatuses = ['Scheduled', 'Arrived', 'In Progress', 'Completed', 'Cancelled', 'No Show'];
            if (validStatuses.includes(statusFilter)) {
                query.status = statusFilter;
            }
        } else {
            query.status = 'Completed';
        }
        
        const dentalRecords = await Appointment.find(query)
            .populate('doctor_id', 'first_name last_name specialty phone_number email')
            .select('appointment_date appointment_time treatment_type status doctor_id created_at updated_at')
            .sort({ appointment_date: -1, appointment_time: -1 })
            .lean();
        
        if (!dentalRecords || dentalRecords.length === 0) {
            return res.status(404).json({ 
                message: "No dental records found",
                records: []
            });
        }
        
        const formattedRecords = dentalRecords.map(record => ({
            appointment_id: record._id,
            doctor_name: record.doctor_id 
                ? `Dr. ${record.doctor_id.first_name} ${record.doctor_id.last_name}`
                : 'N/A',
            doctor_specialty: record.doctor_id?.specialty || 'N/A',
            doctor_contact: {
                phone: record.doctor_id?.phone_number || 'N/A',
                email: record.doctor_id?.email || 'N/A'
            },
            appointment_date: record.appointment_date,
            appointment_time: record.appointment_time,
            treatment_type: record.treatment_type || 'General Consultation',
            status: record.status,
            completed_on: record.updated_at || record.created_at
        }));
        
        res.json({
            message: "Dental records retrieved successfully",
            total_records: formattedRecords.length,
            filter_applied: query.status,
            records: formattedRecords
        });
        
    } catch(e) {
        if (e.name === 'TokenExpiredError') {
            return res.status(401).json({ message: "Token expired" });
        }
        if (e.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: "Invalid token" });
        }
        res.status(500).json({ 
            message: "Failed to retrieve dental records", 
            error: e.message 
        });
    }
});


module.exports = patientRouter
