const express = require('express');
const app = express();
const mongoose = require('mongoose');

app.use(require('cors'));
app.use(express.json());
require('dotenv').config();

const PORT = process.env.PORT
const DATABASE_URL = process.env.DATABASE_URL

const patientRouter = require('./routes/patient');
app.use('/patient',patientRouter);

const doctorRouter = require('./routes/doctor');
app.use('/doctor',doctorRouter);

const staffRouter = require('./routes/staff');
app.use('/staff',staffRouter);

const adminRouter = require('./routes/admin');
app.use('/admin',adminRouter);


app.listen(PORT ,async () => {
    await mongoose.connect(DATABASE_URL);
    console.log('Db connect');
    console.log('Server running');
});