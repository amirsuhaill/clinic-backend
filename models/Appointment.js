const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
  patient_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: [true, 'Patient ID is required']
  },
  doctor_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    required: [true, 'Doctor ID is required']
  },
    appointment_type: {
    type: String,
    // required: [true, 'Treatment type is required'],
    trim: true
  },
  appointment_date: {
    type: Date,
    required: [true, 'Appointment date is required']
  },
  appointment_time: {
    type: String,
    required: [true, 'Appointment time is required'],
    match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Please enter valid time in HH:MM format']
  },
  status: {
    type: String,
    enum: {
      values: ['Scheduled', 'Arrived', 'In Progress', 'Completed', 'Cancelled', 'No Show'],
      message: '{VALUE} is not a valid status'
    },
    default: 'Scheduled'
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes
appointmentSchema.index({ patient_id: 1 });
appointmentSchema.index({ doctor_id: 1 });
appointmentSchema.index({ appointment_date: 1, appointment_time: 1 });
appointmentSchema.index({ status: 1 });
appointmentSchema.index({ created_at: -1 });

// Compound unique index for preventing double booking
// This is correct - it's a compound index, not a duplicate
appointmentSchema.index(
  { doctor_id: 1, appointment_date: 1, appointment_time: 1 }, 
  { unique: true }
);

module.exports = mongoose.model('Appointment', appointmentSchema);
