const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema({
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
    phone: {
        type: String,
        required: [true, 'phone number is required'],
        match: [/^[+]?[\d\s\-()]+$/, 'Please enter a valid phone number']
    },
    date_of_birth: {
        type: Date,
        required: [true, 'Date of birth is required'],
        validate: {
        validator: function(value) {
            return value < new Date();
        },
        message: 'Date of birth must be in the past'
        }
    },
    gender: {
        type: String,
        enum: {
        values: ['Male', 'Female', 'Other'],
        message: '{VALUE} is not a valid gender'
        },
        required: [true, 'Gender is required']
    },
    password_hash: {
        type: String,
        required: [true, 'Password is required'],
        minlength: [8, 'Password must be at least 8 characters']
    },
    address: {
        type: String,
        // required: [true, 'Address is required'],
        maxlength: [200, 'Address cannot exceed 200 characters']
    },
    emergency_contact: {
        type: String,
        // required: [true, 'Emergency contact is required'],
        match: [/^[+]?[\d\s\-()]+$/, 'Please enter a valid phone number']
    },
    registration_date: {
        type: Date,
        default: Date.now
    },
    blood_group: {
        type: String,
        enum: {
        values: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
        message: '{VALUE} is not a valid blood group'
        },
        default: null
    },
    allergies: {
        type: String,
        default: null
    }
}, {
  timestamps: true
});


patientSchema.index({ first_name: 1, last_name: 1 });
patientSchema.index({ registration_date: -1 });

patientSchema.virtual('full_name').get(function() {
  return `${this.first_name} ${this.last_name}`;
});

patientSchema.virtual('age').get(function() {
  const today = new Date();
  const birthDate = new Date(this.date_of_birth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  
  return age;
});

patientSchema.set('toJSON', { virtuals: true });
patientSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Patient', patientSchema);
