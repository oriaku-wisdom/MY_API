const multer = require('multer');
const fs = require('fs');

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        const uploadPath = './uploads';
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }
        callback(null, uploadPath);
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

const uploadArray = multer({
    storage,
    fileFilter,
    limits
}).array('images', 4);

module.exports = uploadArray;
