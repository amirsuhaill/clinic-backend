const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema({
    email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true, 
    lowercase: true,
    trim: true,
    validate: {
            validator: function(email) {
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
            },
            message: props => `${props.value} is not a valid email!`
        }
    },
    password_hash: {
        type: String,
        required: [true, 'Password is required'],
        minlength: [8, 'Password must be at least 8 characters']
    },
    first_name: {
        type: String,
        required: [true, 'First name is required'],
        trim: true,
        maxlength: [50, 'First name cannot exceed 50 characters']
    },
    last_name: {
        type: String,
        required: [true, 'Last name is required'],
        trim: true,
        maxlength: [50, 'Last name cannot exceed 50 characters']
    },
    phone_number: {
        type: String,
        required: [true, 'Phone number is required'],
        match: [/^[+]?[\d\s\-()]+$/, 'Please enter a valid phone number']
    },
    specialty: {
        type: String,
        enum: {
        values: ['Implantologist', 'Orthodontist', 'GP Dentist', "Others"],
        message: '{VALUE} is not a valid specialty'
        },
        required: [true, 'Specialty is required']
    },
    experience_years: {
        type: Number,
        required: [true, 'Experience years is required'],
        min: [0, 'Experience years cannot be negative']
    },
    is_available: {
        type: Boolean,
        default: true
    }
}, {
  timestamps: true
});

doctorSchema.index({ specialty: 1 });
doctorSchema.index({ is_available: 1 });

doctorSchema.virtual('full_name').get(function() {
  return `Dr. ${this.first_name} ${this.last_name}`;
});

doctorSchema.set('toJSON', { virtuals: true });
doctorSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Doctor', doctorSchema);
