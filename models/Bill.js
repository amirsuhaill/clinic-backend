const mongoose = require('mongoose');

const billSchema = new mongoose.Schema({
    bill_number: {
        type: String,
        required: [true, 'Bill number is required'],
        unique: true,
        trim: true
    },
    appointment_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Appointment',
        required: [true, 'Appointment ID is required']
    },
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
    line_items: [{
        description: {
            type: String,
            required: [true, 'Line item description is required'],
            trim: true
        },
        quantity: {
            type: Number,
            required: [true, 'Quantity is required'],
            min: [1, 'Quantity must be at least 1'],
            default: 1
        },
        unit_price: {
            type: Number,
            required: [true, 'Unit price is required'],
            min: [0, 'Unit price cannot be negative']
        },
        total: {
            type: Number,
            required: [true, 'Line item total is required'],
            min: [0, 'Total cannot be negative']
        }
    }],
    subtotal: {
        type: Number,
        required: [true, 'Subtotal is required'],
        min: [0, 'Subtotal cannot be negative']
    },
    tax_rate: {
        type: Number,
        default: 0,
        min: [0, 'Tax rate cannot be negative'],
        max: [100, 'Tax rate cannot exceed 100%']
    },
    tax_amount: {
        type: Number,
        required: [true, 'Tax amount is required'],
        min: [0, 'Tax amount cannot be negative']
    },
    total_amount: {
        type: Number,
        required: [true, 'Total amount is required'],
        min: [0, 'Total amount cannot be negative']
    },
    payment_status: {
        type: String,
        enum: {
            values: ['Pending', 'Paid', 'Partially Paid', 'Overdue'],
            message: '{VALUE} is not a valid payment status'
        },
        default: 'Pending'
    },
    amount_paid: {
        type: Number,
        default: 0,
        min: [0, 'Amount paid cannot be negative']
    },
    amount_due: {
        type: Number,
        required: [true, 'Amount due is required'],
        min: [0, 'Amount due cannot be negative']
    },
    issue_date: {
        type: Date,
        required: [true, 'Issue date is required'],
        default: Date.now
    },
    due_date: {
        type: Date,
        required: [true, 'Due date is required']
    },
    payment_method: {
        type: String,
        enum: {
            values: ['Cash', 'Card', 'Insurance', 'Bank Transfer', 'Other'],
            message: '{VALUE} is not a valid payment method'
        },
        default: null
    },
    notes: {
        type: String,
        trim: true,
        maxlength: [500, 'Notes cannot exceed 500 characters']
    }
}, {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes
billSchema.index({ patient_id: 1 });
billSchema.index({ doctor_id: 1 });
billSchema.index({ payment_status: 1 });
billSchema.index({ issue_date: -1 });
billSchema.index({ due_date: 1 });

// Unique index for preventing duplicate bills for same appointment
billSchema.index({ appointment_id: 1 }, { unique: true });

module.exports = mongoose.model('Bill', billSchema);
