const express = require('express');
const router = express.Router();

const {
  signUp,
  verifyEmail,
  Login,
  resendOTP,
  createListing,
  editListing,
  getAllListings,
  toggleSaveListing,
  getSavedListings,
  getMyAccount,
  updateAccountDetails,
  deleteMyAccount,
  forgotPassword,
  resetPassword,
 createCategory,
deleteListing,
 getAllCategories
} = require('../controllers/user.js');

const { authenticate } = require('../middlewares/authorization');
const uploadSingle = require('../middlewares/upload.single');
const uploadArray = require('../middlewares/upload.array');
const { signUpSchema,verifyEmailSchema,loginSchema,resendOtpSchema, validate} = require('../middlewares/validation');


router.post('/signup', validate(signUpSchema),signUp);

router.post('/verify-email', validate(verifyEmailSchema),verifyEmail);

router.post('/login', validate(loginSchema),Login);

router.post('/resend-otp', validate(resendOtpSchema), resendOTP);

router.post('/forgot-password',  forgotPassword);

router.delete('/deletelisting/:listingId', authenticate, deleteListing);

router.post('/reset-password/:id',  resetPassword);

router.get('/listings', getAllListings);

router.post('/saved-listings/:listingId', authenticate, toggleSaveListing);

router.get('/saved-listings', authenticate, getSavedListings);

router.post('/postlistings', authenticate,  uploadArray, createListing);

router.put('/editlistings/:listingId', authenticate,  uploadArray, editListing);

router.get('/myaccount', authenticate, getMyAccount);

router.put('/updateaccount', authenticate, uploadSingle('profileImage'), updateAccountDetails);

router.get('/getallcategories', getAllCategories);


router.post('/categories', uploadSingle('image'), createCategory);

router.delete('/delete-account', authenticate, deleteMyAccount);




module.exports = router;