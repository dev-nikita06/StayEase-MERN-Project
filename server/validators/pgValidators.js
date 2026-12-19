
const { body } = require('express-validator');

const pgValidator = [
    // PG Name
    body('name')
        .isString().withMessage('Name must be a string')
        .trim()
        .notEmpty().withMessage('Name is required'),

    // Nested address
    body('address')
    .isObject().withMessage('Address must be an object'),

body('address.street')
    .isString().withMessage('Street must be a string')
    .trim()
    .notEmpty().withMessage('Street is required'),

body('address.city')
    .isString().withMessage('City must be a string')
    .trim()
    .notEmpty().withMessage('City is required'),

body('address.state')
    .isString().withMessage('State must be a string')
    .trim()
    .notEmpty().withMessage('State is required'),

body('address.pincode')
    .isString().withMessage('Pincode must be a string')
    .trim()
    .isLength({ min: 6, max: 6 }).withMessage('Pincode must be exactly 6 digits')
    .isNumeric().withMessage('Pincode must contain only numbers'),

    // Description
    body('description')
        .isString().withMessage('Description must be a string')
        .trim()
        .notEmpty().withMessage('Description is required'),

    // Rent
    body('rent')
        .notEmpty().withMessage('Rent is required')
        .isFloat({ min: 0.01 }).withMessage('Rent must be a positive number'),

    // Featured status (optional)
    body('isFeatured')
        .optional()
        .isBoolean().withMessage('isFeatured must be a boolean'),

    // Verified status (optional)
    body('isVerified')
        .optional()
        .isBoolean().withMessage('isVerified must be a boolean'),

    // Amenities (optional)
    body('amenities')
        .optional()
        .isArray().withMessage('Amenities must be an array'),

    body('amenities.*')
        .optional()
        .isString().withMessage('Each amenity must be a string')
        .trim()
        .notEmpty().withMessage('Amenity cannot be empty'),

    // Images (optional)
    body('images')
        .optional()
        .isArray().withMessage('Images must be an array'),

    body('images.*')
        .optional()
        .isString().withMessage('Each image must be a string')
        .trim()
        .notEmpty().withMessage('Image cannot be empty')
];

module.exports = { pgValidator };
