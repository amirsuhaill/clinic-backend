const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// Treatment Item Subdocument Schema
const treatmentItemSchema = new Schema({
    procedure: {
        type: String,
        required: true,
        trim: true
    },

    toothNumber: {
        type: String,
        trim: true
    },

    cost: {
        type: Number,
        required: true,
        default: 0
    },

    status: {
        type: String,
        enum: ['pending', 'in-progress', 'completed', 'cancelled'],
        default: 'pending'
    },

    notes: {
        type: String,
        trim: true
    }
}, {
    timestamps: true
});

// Main Treatment Plan Schema
const treatmentPlanSchema = new Schema({
    patientId: {
        type: Schema.Types.ObjectId,
        ref: 'Patient',
        required: true
    },

    doctorId: {
        type: Schema.Types.ObjectId,
        ref: 'Doctor',
        required: true
    },

    appointmentId: {
        type: Schema.Types.ObjectId,
        ref: 'Appointment',
        required: true
    },

    diagnosis: {
        type: String,
        required: true,
        trim: true
    },

    treatmentItems: [treatmentItemSchema],

    estimatedCost: {
        type: Number,
        default: 0
    },

    amountPaid: {
        type: Number,
        default: 0
    },

    paymentStatus: {
        type: String,
        enum: ['unpaid', 'partial', 'paid'],
        default: 'unpaid'
    },

    status: {
        type: String,
        enum: ['draft', 'approved', 'in-progress', 'completed', 'cancelled'],
        default: 'draft'
    },

    notes: {
        type: String,
        trim: true
    }

}, {
    timestamps: true
});

const TreatmentPlan = mongoose.model('TreatmentPlan', treatmentPlanSchema);

module.exports = TreatmentPlan;
