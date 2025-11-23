const { Router } = require('express');
const staffRouter = Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Appointment = require('../models/Appointment');
const Staff = require('../models/Staff');
const Bill = require('../models/Bill');
const TreatmentPlan = require('../models/TreatmentPaln');
const SECRET = process.env.JWT_SECRET || 'your-secret-key-here';


staffRouter.post('/signin', async (req, res) => {
    const { email, password } = req.body;

    try {
        const user = await Staff.findOne({ email: email });

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const passMatch = await bcrypt.compare(password, user.password_hash);

        if (!passMatch) {
            return res.status(401).json({ message: "Incorrect password" });
        }

        const token = jwt.sign({ id: user._id }, SECRET, { expiresIn: '24h' });

        res.json({
            token,
            message: "Login successful",
            role: user.role_type
        });

    } catch (e) {
        res.status(500).json({
            message: "Login failed",
            error: e.message
        });
    }
});


staffRouter.get('/profile', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;

    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }

    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const id = decodedInfo.id;

        const staffInfo = await Staff.findById(id)
            .select('-password_hash');

        if (!staffInfo) {
            return res.status(404).json({ message: "Staff not found" });
        }

        res.json(staffInfo);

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

staffRouter.get('/appointments', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;

    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }

    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const staffId = decodedInfo.id;

        const staff = await Staff.findById(staffId);
        if (!staff) {
            return res.status(404).json({ message: "Staff not found" });
        }

        const query = {};

        const statusFilter = req.query.status;
        if (statusFilter) {
            const validStatuses = ['Scheduled', 'Arrived', 'In Progress', 'Completed', 'Cancelled', 'No Show'];
            if (validStatuses.includes(statusFilter)) {
                query.status = statusFilter;
            }
        } else {
            query.status = 'Scheduled';
        }

        if (req.query.date) {
            const filterDate = new Date(req.query.date);
            const nextDay = new Date(filterDate);
            nextDay.setDate(nextDay.getDate() + 1);

            query.appointment_date = {
                $gte: filterDate,
                $lt: nextDay
            };
        }

        const appointments = await Appointment.find(query)
            .populate('doctor_id', 'first_name last_name specialty phone_number email')
            .populate('patient_id', 'first_name last_name email phone')
            .select('appointment_date appointment_time treatment_type status doctor_id patient_id created_at')
            .sort({ appointment_date: 1, appointment_time: 1 })
            .lean();

        if (!appointments || appointments.length === 0) {
            return res.status(404).json({
                message: "No appointments found",
                total_appointments: 0,
                appointments: []
            });
        }

        const formattedAppointments = appointments.map(apt => ({
            appointment_id: apt._id,
            patient_name: apt.patient_id
                ? `${apt.patient_id.first_name} ${apt.patient_id.last_name}`
                : 'N/A',
            patient_email: apt.patient_id?.email || 'N/A',
            patient_phone: apt.patient_id?.phone || 'N/A',
            doctor_name: apt.doctor_id
                ? `Dr. ${apt.doctor_id.first_name} ${apt.doctor_id.last_name}`
                : 'N/A',
            doctor_specialty: apt.doctor_id?.specialty || 'N/A',
            doctor_phone: apt.doctor_id?.phone_number || 'N/A',
            appointment_date: apt.appointment_date,
            appointment_time: apt.appointment_time,
            treatment_type: apt.treatment_type,
            status: apt.status,
            created_at: apt.created_at
        }));

        res.json({
            message: "Appointments retrieved successfully",
            total_appointments: appointments.length,
            appointments: formattedAppointments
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

staffRouter.put('/edit', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;

    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }

    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const id = decodedInfo.id;

        const allowedUpdates = [
            'first_name', 'last_name', 'role_type'
        ];

        const updates = {};
        allowedUpdates.forEach(field => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        });

        // Handle password update separately
        if (req.body.password) {
            updates.password_hash = await bcrypt.hash(req.body.password, 10);
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ message: "No valid fields to update" });
        }

        const updatedStaff = await Staff.findByIdAndUpdate(
            id,
            { $set: updates },
            { new: true, runValidators: true }
        ).select('-password_hash');

        if (!updatedStaff) {
            return res.status(404).json({ message: "Staff not found" });
        }

        res.json({
            message: "Profile updated successfully",
            staff: updatedStaff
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


// staffRouter.get('/appointments', async (req, res) => {
//     const token = req.headers.authorization?.split(' ')[1] || req.headers.token;

//     if (!token) {
//         return res.status(401).json({ message: "No token provided" });
//     }

//     try {
//         const decodedInfo = jwt.verify(token, SECRET);
//         const staffId = decodedInfo.id;

//         const staff = await Staff.findById(staffId);
//         if (!staff) {
//             return res.status(404).json({ message: "Staff not found" });
//         }

//         const query = {};

//         const statusFilter = req.query.status;
//         if (statusFilter) {
//             const validStatuses = ['Scheduled', 'Arrived', 'In Progress', 'Completed', 'Cancelled', 'No Show'];
//             if (validStatuses.includes(statusFilter)) {
//                 query.status = statusFilter;
//             }
//         } else {
//             query.status = 'Scheduled';
//         }

//         if (req.query.date) {
//             const filterDate = new Date(req.query.date);
//             const nextDay = new Date(filterDate);
//             nextDay.setDate(nextDay.getDate() + 1);

//             query.appointment_date = {
//                 $gte: filterDate,
//                 $lt: nextDay
//             };
//         }

//         const appointments = await Appointment.find(query)
//             .populate('doctor_id', 'first_name last_name specialty phone_number email')
//             .populate('patient_id', 'first_name last_name email phone')
//             .select('appointment_date appointment_time treatment_type status doctor_id patient_id created_at')
//             .sort({ appointment_date: 1, appointment_time: 1 })
//             .lean();

//         if (!appointments || appointments.length === 0) {
//             return res.status(404).json({
//                 message: "No appointments found",
//                 appointments: []
//             });
//         }

//         const formattedAppointments = appointments.map(apt => ({
//             appointment_id: apt._id,
//             patient_name: apt.patient_id
//                 ? `${apt.patient_id.first_name} ${apt.patient_id.last_name} `
//                 : 'N/A',
//             patient_email: apt.patient_id?.email || 'N/A',
//             patient_phone: apt.patient_id?.phone || 'N/A',
//             doctor_name: apt.doctor_id
//                 ? `Dr.${apt.doctor_id.first_name} ${apt.doctor_id.last_name} `
//                 : 'N/A',
//             doctor_specialty: apt.doctor_id?.specialty || 'N/A',
//             doctor_phone: apt.doctor_id?.phone_number || 'N/A',
//             appointment_date: apt.appointment_date,
//             appointment_time: apt.appointment_time,
//             treatment_type: apt.treatment_type || 'General Consultation',
//             status: apt.status,
//             created_at: apt.created_at
//         }));

//         res.json({
//             message: "Appointments retrieved successfully",
//             total_appointments: formattedAppointments.length,
//             filter_applied: {
//                 status: query.status,
//                 date: req.query.date || 'all'
//             },
//             appointments: formattedAppointments
//         });

//     } catch (e) {
//         if (e.name === 'TokenExpiredError') {
//             return res.status(401).json({ message: "Token expired" });
//         }
//         if (e.name === 'JsonWebTokenError') {
//             return res.status(401).json({ message: "Invalid token" });
//         }
//         res.status(500).json({
//             message: "Failed to retrieve appointments",
//             error: e.message
//         });
//     }
// });


staffRouter.post('/appointment/bill', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;

    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }

    try {
        // Verify staff authentication
        const decodedInfo = jwt.verify(token, SECRET);
        const staffId = decodedInfo.id;

        const staff = await Staff.findById(staffId);
        if (!staff) {
            return res.status(404).json({ message: "Staff not found" });
        }

        // Find all completed appointments
        const completedAppointments = await Appointment.find({ status: 'Completed' })
            .populate('patient_id', 'first_name last_name email')
            .populate('doctor_id', 'first_name last_name specialty')
            .lean();

        if (!completedAppointments || completedAppointments.length === 0) {
            return res.status(404).json({
                message: "No completed appointments found",
                total_bills_generated: 0,
                bills: []
            });
        }

        // Get existing bills to avoid duplicates
        const existingBillAppointmentIds = await Bill.find({
            appointment_id: { $in: completedAppointments.map(apt => apt._id) }
        }).distinct('appointment_id');

        // Filter out appointments that already have bills
        const appointmentsNeedingBills = completedAppointments.filter(
            apt => !existingBillAppointmentIds.some(id => id.equals(apt._id))
        );

        if (appointmentsNeedingBills.length === 0) {
            return res.status(200).json({
                message: "All completed appointments already have bills",
                total_bills_generated: 0,
                bills: []
            });
        }

        // Generate bill number helper function
        const generateBillNumber = async (index) => {
            const year = new Date().getFullYear();
            const lastBill = await Bill.findOne().sort({ created_at: -1 }).lean();

            let nextNumber = 1;
            if (lastBill && lastBill.bill_number) {
                const match = lastBill.bill_number.match(/BILL-\d{4}-(\d+)/);
                if (match) {
                    nextNumber = parseInt(match[1]) + 1;
                }
            }

            return `BILL-${year}-${String(nextNumber + index).padStart(4, '0')}`;
        };

        // Pricing logic based on appointment type
        const getPricing = (appointmentType) => {
            const pricingMap = {
                'Implant Consultation': 150,
                'Orthodontic Consultation': 120,
                'General Consultation': 100,
                'Follow-up': 50,
                'Dental Implant': 2500,
                'Teeth Whitening': 400,
                'Root Canal': 800,
                'Tooth Extraction': 200,
                'Dental Crown': 1200,
                'Braces Installation': 3500
            };

            return pricingMap[appointmentType] || 100; // Default price
        };

        // Create bills for appointments
        const billsToCreate = await Promise.all(
            appointmentsNeedingBills.map(async (appointment, index) => {
                const billNumber = await generateBillNumber(index);
                const appointmentType = appointment.appointment_type || 'General Consultation';
                const unitPrice = getPricing(appointmentType);

                const lineItems = [{
                    description: appointmentType,
                    quantity: 1,
                    unit_price: unitPrice,
                    total: unitPrice
                }];

                const subtotal = lineItems.reduce((sum, item) => sum + item.total, 0);
                const taxRate = 0; // 0% tax, can be adjusted
                const taxAmount = (subtotal * taxRate) / 100;
                const totalAmount = subtotal + taxAmount;

                const issueDate = new Date();
                const dueDate = new Date();
                dueDate.setDate(dueDate.getDate() + 30); // 30 days payment term

                return {
                    bill_number: billNumber,
                    appointment_id: appointment._id,
                    patient_id: appointment.patient_id._id,
                    doctor_id: appointment.doctor_id._id,
                    line_items: lineItems,
                    subtotal: subtotal,
                    tax_rate: taxRate,
                    tax_amount: taxAmount,
                    total_amount: totalAmount,
                    payment_status: 'Pending',
                    amount_paid: 0,
                    amount_due: totalAmount,
                    issue_date: issueDate,
                    due_date: dueDate
                };
            })
        );

        // Bulk insert bills
        const createdBills = await Bill.insertMany(billsToCreate);

        // Format response
        const billsSummary = createdBills.map(bill => {
            const appointment = appointmentsNeedingBills.find(
                apt => apt._id.equals(bill.appointment_id)
            );

            return {
                bill_number: bill.bill_number,
                appointment_id: bill.appointment_id,
                patient_name: appointment?.patient_id
                    ? `${appointment.patient_id.first_name} ${appointment.patient_id.last_name}`
                    : 'N/A',
                doctor_name: appointment?.doctor_id
                    ? `Dr. ${appointment.doctor_id.first_name} ${appointment.doctor_id.last_name}`
                    : 'N/A',
                appointment_type: appointment?.appointment_type || 'General Consultation',
                total_amount: bill.total_amount,
                payment_status: bill.payment_status,
                issue_date: bill.issue_date,
                due_date: bill.due_date
            };
        });

        res.status(201).json({
            message: "Bills generated successfully",
            total_bills_generated: createdBills.length,
            bills: billsSummary
        });

    } catch (e) {
        if (e.name === 'TokenExpiredError') {
            return res.status(401).json({ message: "Token expired" });
        }
        if (e.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: "Invalid token" });
        }
        res.status(500).json({
            message: "Failed to generate bills",
            error: e.message
        });
    }
});


staffRouter.get('/treatment-plans', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1] || req.headers.token;

    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }

    try {
        const decodedInfo = jwt.verify(token, SECRET);
        const staffId = decodedInfo.id;

        const staff = await Staff.findById(staffId);
        if (!staff) {
            return res.status(404).json({ message: "Staff not found" });
        }

        const query = {};

        if (req.query.status) {
            const validStatuses = ['draft', 'approved', 'in-progress', 'completed', 'cancelled'];
            if (validStatuses.includes(req.query.status)) {
                query.status = req.query.status;
            }
        }

        if (req.query.patientId) {
            query.patientId = req.query.patientId;
        }

        if (req.query.paymentStatus) {
            const validPaymentStatuses = ['unpaid', 'partial', 'paid'];
            if (validPaymentStatuses.includes(req.query.paymentStatus)) {
                query.paymentStatus = req.query.paymentStatus;
            }
        }

        const treatmentPlans = await TreatmentPlan.find(query)
            .populate('patientId', 'first_name last_name email phone')
            .populate('doctorId', 'first_name last_name specialty')
            .populate('appointmentId', 'appointment_date appointment_time treatment_type')
            .sort({ createdAt: -1 })
            .lean();

        if (!treatmentPlans || treatmentPlans.length === 0) {
            return res.status(404).json({
                message: "No treatment plans found",
                total_plans: 0,
                treatmentPlans: []
            });
        }

        const formattedPlans = treatmentPlans.map(plan => ({
            plan_id: plan._id,
            patient_name: plan.patientId
                ? `${plan.patientId.first_name} ${plan.patientId.last_name}`
                : 'N/A',
            patient_email: plan.patientId?.email || 'N/A',
            patient_phone: plan.patientId?.phone || 'N/A',
            doctor_name: plan.doctorId
                ? `Dr. ${plan.doctorId.first_name} ${plan.doctorId.last_name}`
                : 'N/A',
            doctor_specialty: plan.doctorId?.specialty || 'N/A',
            appointment_date: plan.appointmentId?.appointment_date || 'N/A',
            diagnosis: plan.diagnosis,
            total_procedures: plan.treatmentItems?.length || 0,
            estimated_cost: plan.estimatedCost,
            amount_paid: plan.amountPaid,
            balance: plan.estimatedCost - plan.amountPaid,
            payment_status: plan.paymentStatus,
            status: plan.status,
            created_at: plan.createdAt,
            updated_at: plan.updatedAt
        }));

        res.json({
            message: "Treatment plans retrieved successfully",
            total_plans: treatmentPlans.length,
            treatmentPlans: formattedPlans
        });

    } catch (e) {
        if (e.name === 'TokenExpiredError') {
            return res.status(401).json({ message: "Token expired" });
        }
        if (e.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: "Invalid token" });
        }
        res.status(500).json({
            message: "Failed to retrieve treatment plans",
            error: e.message
        });
    }
});


module.exports = staffRouter;