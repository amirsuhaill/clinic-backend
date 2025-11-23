const { Router } = require('express');
const adminRouter = Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const SECRET = process.env.JWT_SECRET || 'your-secret-key-here';


adminRouter.post('/signin', async (req, res) => {
    const email = req.body.email;
    const password = req.body.password;

    try {
        const user = await Admin.findOne({ email: email });
        if (!user) {
            return res.status(404).json({ mssg: "user not found" });
        } else {
            const passmatch = await bcrypt.compare(password, user.password_hash);
            if (!passmatch) {
                return res.json({ mssg: "Incorrect password" });
            }
            const token = jwt.sign({ id: user._id, email }, SECRET);
            res.json({ token });
        }
    }
    catch (e) {
        res.json({ e });
    }
})



module.exports = adminRouter