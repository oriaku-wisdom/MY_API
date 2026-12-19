const multer = require('multer');
const fs = require('fs');
const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, './uploads');
    },
    filename: (req, file, callback) => {
        const date = Date.now();
        const randNumber = Math.floor(Math.random() * 1E8);
        const extension = file.originalname.split('.').pop();
        const filename = `IMG_${date}_${randNumber}.${extension}`;

        callback(null, filename);
    }
});

const fileFilter = (req, file, callback) => {
    const isJfif = file.originalname.toLowerCase().endsWith('.jfif');

    if (file.mimetype.startsWith('image/') || isJfif) {
        callback(null, true);
    } else {
        callback(new Error('Only image files are allowed!'));
    }
};


const limits = {
    fileSize: 1024 * 1024 * 100
};

const upload = multer({
    storage,
    fileFilter,
    limits
});

const uploadSingle = (fieldName) => upload.single(fieldName);

module.exports = uploadSingle;
