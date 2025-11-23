const { Router } = require('express');
const doctorRouter = Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const Appointment = require('../models/Appointment');
const TreatmentPlan = require('../models/TreatmentPaln');

const SECRET = process.env.JWT_SECRET || 'your-secret-key-here';


doctorRouter.post('/signin', async (req, res) => {
    const email = req.body.email;
    const password = req.body.password;

    try {
        const user = await Doctor.findOne({ email: email });
        if (!user) {
            return res.json(404).json({ mssg: "user not found" });
        } else {
            const passmatch = await bcrypt.compare(password, user.password_hash);
            if (!passmatch) {
                return res.json({ mssg: "Incorrect password" });
            }
            const token = jwt.sign({ id: user._id }, SECRET);
            res.json({ token });
        }
    }
    catch (e) {
        res.json({ e });
    }
})


doctorRouter.get('/profile', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;

    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }

    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const id = decodedInfo.id;

        const doctorInfo = await Doctor.findById(id)
            .select('-password_hash');

        if (!doctorInfo) {
            return res.status(404).json({ message: "Doctor not found" });
        }

        res.json(doctorInfo);

    } catch (e) {
        if (e.name === 'TokenExpiredError') {
            return res.status(401).json({ message: "Token expired" });
        }
        if (e.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: "Invalid token" });
        }
        res.status(401).json({ message: "Invalid token", error: e.message });
    }
});


doctorRouter.put('/edit', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;

    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }

    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const id = decodedInfo.id;

        const allowedUpdates = [
            'first_name', 'last_name', 'phone_number', 'specialty',
            'experience_years', 'is_available'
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

        const updatedDoctor = await Doctor.findByIdAndUpdate(
            id,
            { $set: updates },
            { new: true, runValidators: true }
        ).select('-password_hash');

        if (!updatedDoctor) {
            return res.status(404).json({ message: "Doctor not found" });
        }

        res.json({
            message: "Profile updated successfully",
            doctor: updatedDoctor
        });

    } catch (e) {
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
        res.status(500).json({ message: "Update failed", error: e.message });
    }
});


doctorRouter.get('/appointments', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;

    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }

    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const id = decodedInfo.id;

        const appointments = await Appointment.find({ doctor_id: id })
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

    } catch (e) {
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


doctorRouter.put('/appointment/edit/:appointment_id', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;

    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }

    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const doctorId = decodedInfo.id;

        const { appointment_id } = req.params;
        const { status } = req.body;

        if (!mongoose.Types.ObjectId.isValid(appointment_id)) {
            return res.status(400).json({
                message: "Invalid appointment ID format"
            });
        }

        if (!status) {
            return res.status(400).json({
                message: "Status field is required"
            });
        }

        const validStatuses = ['Scheduled', 'Arrived', 'In Progress', 'Completed', 'Cancelled', 'No Show'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`
            });
        }

        const appointment = await Appointment.findById(appointment_id);

        if (!appointment) {
            return res.status(404).json({
                message: "Appointment not found"
            });
        }

        if (appointment.doctor_id.toString() !== doctorId) {
            return res.status(403).json({
                message: "Unauthorized: You can only modify your own appointments"
            });
        }

        const updatedAppointment = await Appointment.findByIdAndUpdate(
            appointment_id,
            { $set: { status } },
            { new: true, runValidators: true }
        )
            .populate('patient_id', 'first_name last_name email phone')
            .populate('doctor_id', 'first_name last_name specialization');

        res.json({
            message: "Appointment status updated successfully",
            appointment: updatedAppointment
        });

    } catch (e) {
        if (e.name === 'TokenExpiredError') {
            return res.status(401).json({ message: "Token expired" });
        }
        if (e.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: "Invalid token" });
        }
        if (e.name === 'CastError') {
            return res.status(400).json({
                message: "Invalid ID format"
            });
        }
        res.status(500).json({
            message: "Failed to update appointment status",
            error: e.message
        });
    }
});


doctorRouter.get("/patients", async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;

    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }

    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const doctorId = decodedInfo.id;

        const patients = await Appointment.aggregate([
            {
                $match: {
                    doctor_id: new mongoose.Types.ObjectId(doctorId)
                }
            },
            {
                $lookup: {
                    from: 'patients',
                    localField: 'patient_id',
                    foreignField: '_id',
                    as: 'patient_info'
                }
            },
            {
                $unwind: '$patient_info'
            },
            {
                $group: {
                    _id: '$patient_id',
                    patient_name: { $first: { $concat: ['$patient_info.first_name', ' ', '$patient_info.last_name'] } },
                    email: { $first: '$patient_info.email' },
                    phone: { $first: '$patient_info.phone' },
                    appointments: {
                        $push: {
                            appointment_id: '$_id',
                            appointment_date: '$appointment_date',
                            appointment_time: '$appointment_time',
                            treatment_type: '$treatment_type',
                            status: '$status',
                            created_at: '$created_at'
                        }
                    },
                    total_appointments: { $sum: 1 },
                    last_visit: { $max: '$appointment_date' }
                }
            },
            {
                $sort: { last_visit: -1 }
            },
            {
                $project: {
                    _id: 1,
                    patient_name: 1,
                    email: 1,
                    phone: 1,
                    total_appointments: 1,
                    last_visit: 1,
                    appointments: 1
                }
            }
        ]);

        if (!patients || patients.length === 0) {
            return res.status(404).json({
                message: "No patients found",
                patients: []
            });
        }

        res.json({
            message: "Patients retrieved successfully",
            count: patients.length,
            patients
        });

    } catch (e) {
        if (e.name === 'TokenExpiredError') {
            return res.status(401).json({ message: "Token expired" });
        }
        if (e.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: "Invalid token" });
        }
        res.status(500).json({
            message: "Failed to retrieve patients",
            error: e.message
        });
    }
});

doctorRouter.post('/create/treatment-plan', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;

    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }

    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const doctorId = decodedInfo.id;

        const { patientId, appointmentId, diagnosis, treatmentItems, notes } = req.body;

        if (!patientId || !appointmentId || !diagnosis || !treatmentItems) {
            return res.status(400).json({
                message: "Missing required fields: patientId, appointmentId, diagnosis, and treatmentItems are required"
            });
        }

        if (!Array.isArray(treatmentItems) || treatmentItems.length === 0) {
            return res.status(400).json({
                message: "treatmentItems must be a non-empty array"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(patientId)) {
            return res.status(400).json({ message: "Invalid patient ID format" });
        }
        if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
            return res.status(400).json({ message: "Invalid appointment ID format" });
        }

        const appointment = await Appointment.findById(appointmentId);
        if (!appointment) {
            return res.status(404).json({ message: "Appointment not found" });
        }

        if (appointment.doctor_id.toString() !== doctorId) {
            return res.status(403).json({
                message: "Unauthorized: You can only create treatment plans for your own appointments"
            });
        }

        const estimatedCost = treatmentItems.reduce((total, item) => {
            return total + (item.cost || 0);
        }, 0);

        const treatmentPlan = new TreatmentPlan({
            patientId,
            doctorId,
            appointmentId,
            diagnosis,
            treatmentItems,
            estimatedCost,
            notes: notes || ''
        });

        await treatmentPlan.save();

        const populatedPlan = await TreatmentPlan.findById(treatmentPlan._id)
            .populate('patientId', 'first_name last_name email phone')
            .populate('doctorId', 'first_name last_name specialty')
            .populate('appointmentId', 'appointment_date appointment_time treatment_type');

        res.status(201).json({
            message: "Treatment plan created successfully",
            treatmentPlan: populatedPlan
        });

    } catch (e) {
        if (e.name === 'TokenExpiredError') {
            return res.status(401).json({ message: "Token expired" });
        }
        if (e.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: "Invalid token" });
        }
        if (e.code === 11000) {
            return res.status(400).json({
                message: "Treatment plan already exists for this appointment"
            });
        }
        if (e.name === 'ValidationError') {
            return res.status(400).json({
                message: "Validation error",
                error: e.message
            });
        }
        res.status(500).json({
            message: "Failed to create treatment plan",
            error: e.message
        });
    }
});



module.exports = doctorRouter