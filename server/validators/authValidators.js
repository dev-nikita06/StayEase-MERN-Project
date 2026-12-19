const { body } = require('express-validator');

const registerValidator = [
    body('name')
    .isString().withMessage('Name must be a string')
        .trim()
        .notEmpty().withMessage('Name is required'),
    body('email')
        .trim()
        .notEmpty().withMessage('Email is required')
        .isEmail().withMessage('Invalid email address'),
    body('password')
        .notEmpty().withMessage('Password is required')
        .isString().withMessage('Password must be a string')
        .isLength({ min: 8 }).withMessage('Password must be at least 8 characters long'),
    body('role')
   .notEmpty().withMessage('Role is required')
    .isIn(['tenant', 'owner']).withMessage('Role must be either tenant or owner')
];

module.exports = { registerValidator };