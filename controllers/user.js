const userModel = require('../models/userModel.js');
const postModel = require('../models/postModel.js');
const categoryModel = require('../models/categoryModel.js');
const fs = require('fs');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const sendEmail = require('../utils/emails.js');
const otp_generator = require('otp-generator');
const cloudinary = require('../config/cloudinary.js');

const {
  signUpTemplate,
  resendOTPTemplate
} = require('../utils/emailTemplate.js');


exports.signUp = async (req, res) => {
  try {
    const { fullName, email, password } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({
        message: 'Please provide all required fields'
      });
    }

    const existingUser = await userModel.findOne({
      email: email.toLowerCase()
    });

    if (existingUser) {
      return res.status(400).json({
        message: `User with Email: ${email} already exists`
      });
    }
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const otp = otp_generator.generate(4, {
      lowerCaseAlphabets: false,
      upperCaseAlphabets: false,
      specialChars: false
    });

    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

    const newUser = await userModel.create({
      fullName,
      email: email.toLowerCase(),
      password: hashedPassword,
      otp,
      otpExpiresAt,
      isVerified: false
    });

    await sendEmail({
      name: newUser.fullName,
      email: newUser.email,
      subject: 'Welcome to cfast - Verify your email',
      htmlContent: signUpTemplate(
        newUser.fullName,
        otp,
        otpExpiresAt.toLocaleString()
      )
    });

    return res.status(201).json({
      message: 'User created successfully. Check your email for OTP.',
      data: {
        id: newUser._id,
        fullName: newUser.fullName,
        email: newUser.email,
        isVerified: newUser.isVerified
      }
    });

  } catch (error) {
    return res.status(500).json({
      message: error.message
    });
  }
};
exports.verifyEmail = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        message: 'Email and OTP are required'
      });
    }

    const user = await userModel.findOne({
      email: email.toLowerCase()
    });

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    if (!user.otp || !user.otpExpiresAt) {
      return res.status(400).json({
        message: 'No OTP requested or already verified'
      });
    }

    if (user.otpExpiresAt < new Date()) {
      return res.status(400).json({
        message: 'OTP has expired'
      });
    }

    if (user.otp !== otp) {
      return res.status(400).json({
        message: 'Invalid OTP'
      });
    }

    user.isVerified = true;
    user.otp = null;
    user.otpExpiresAt = null;

    await user.save();

    return res.status(200).json({
      message: 'Account verified successfully',
      data: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        isVerified: user.isVerified
      }
    });

  } catch (error) {
    return res.status(500).json({
      message: error.message
    });
  }
};

exports.Login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required'
      });
    }

    const user = await userModel.findOne({
      email: email.toLowerCase()
    });

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(400).json({
        message: 'Invalid credentials'
      });
    }

    if (!user.isVerified) {
      return res.status(400).json({
        message: 'User not verified. Please check your email for the OTP.'
      });
    }

    const token = jwt.sign(
      {
        id: user._id,
        email: user.email
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '1d'
      }
    );

    return res.status(200).json({
      message: 'Login successful',
      token,
      data: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        isVerified: user.isVerified
      }
    });

  } catch (error) {
    return res.status(500).json({
      message: error.message
    });
  }
};

exports.resendOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: 'Email is required'
      });
    }

    const user = await userModel.findOne({
      email: email.toLowerCase()
    });

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    if (user.isVerified) {
      return res.status(400).json({
        message: 'Account is already verified'
      });
    }

    const otp = otp_generator.generate(4, {
      upperCaseAlphabets: false,
      lowerCaseAlphabets: false,
      specialChars: false
    });

    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

    user.otp = otp;
    user.otpExpiresAt = otpExpiresAt;

    await user.save();

    await sendEmail({
      subject: 'Your New Verification OTP',
      email: user.email,
      name: user.fullName,
      htmlContent: resendOTPTemplate(
        user.fullName,
        otp,
        otpExpiresAt.toLocaleString()
      )
    });

    return res.status(200).json({
      message: 'New OTP sent, please check your email'
    });

  } catch (error) {
    return res.status(500).json({
      message: error.message
    });
  }
};

exports.createListing = async (req, res) => {
  try {
    const { id } = req.user;
    const files = req.files;

    const {
      title,
      description,
      price,
      isNegotiable,
      category,
       phone,
      state,
      city
    } = req.body;

    if (!files || files.length === 0) {
      return res.status(400).json({
        message: 'Please upload your product images'
      });
    }

    const user = await userModel.findById(id);

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        message: 'Please verify your account first'
      });
    }

    const categoryExists = await categoryModel.findById(category);

    if (!categoryExists || !categoryExists.isActive) {
      return res.status(400).json({
        message: 'Invalid or inactive category'
      });
    }

    const uploadedImages = [];

    for (const file of files) {
      const result = await cloudinary.uploader.upload(file.path);

      uploadedImages.push({
        imageUrl: result.secure_url,
        imageId: result.public_id
      });

      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    }

    const newPost = await postModel.create({
      user: id,
      title,
      description,
      price,
      isNegotiable,
      category,
       phone: phone || user.phone,
      location: {
        state,
        city
      },
      images: uploadedImages
    });

    await newPost.populate('category', 'name');

    return res.status(201).json({
      message: 'Listing posted successfully',
      data: newPost
    });

  } catch (error) { 
    return res.status(500).json({
      message: error.message
    });
  }
};



exports.editListing = async (req, res) => {
  try {
    const { id } = req.user;
    const { listingId } = req.params;
    const files = req.files;

    const listing = await postModel.findOne({
      _id: listingId,
      user: id
    });

    if (!listing) {
      return res.status(404).json({
        message: 'Listing not found or you are not authorized to edit it'
      });
    }

    const {
      title,
      description,
      price,
      category,
      state,
      city
    } = req.body;

    if (title !== undefined) {
      listing.title = title;
    }

    if (description !== undefined) {
      listing.description = description;
    }

    if (price !== undefined) {
  listing.price = price;
}

    if (category !== undefined) {
      if (!require('mongoose').isValidObjectId(category)) {
        return res.status(400).json({
          message: 'Invalid category ID'
        });
      }

      const categoryExists = await categoryModel.findById(category);

      if (!categoryExists || !categoryExists.isActive) {
        return res.status(400).json({
          message: 'Invalid or inactive category'
        });
      }

      listing.category = category;
    }

    if (state !== undefined) {
      listing.location.state = state;
    }

    if (city !== undefined) {
      listing.location.city = city;
    }

    if (files && files.length > 0) {
      const uploadedImages = [];

      for (const file of files) {
        const result = await cloudinary.uploader.upload(file.path);

        uploadedImages.push({
          imageUrl: result.secure_url,
          imageId: result.public_id
        });

        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      }

 
      for (const image of listing.images) {
        if (image.fileId) {
          await cloudinary.uploader.destroy(image.fileId);
        }
      }

      listing.images = uploadedImages;
    }

    await listing.save();

    return res.status(200).json({
      message: 'Listing updated successfully',
      data: listing
    });

  } catch (error) {
    return res.status(500).json({
      message: error.message
    });
  }
};

exports.getAllListings = async (req, res) => {
  try {
    const now = new Date();

    // 1. Find any expired posts and remove their Cloudinary images + DB records immediately
    const expiredPosts = await postModel.find({ expiresAt: { $lte: now } });
    if (expiredPosts.length > 0) {
      for (const post of expiredPosts) {
        if (Array.isArray(post.images)) {
          for (const img of post.images) {
            if (img.imageId) {
              await cloudinary.uploader.destroy(img.imageId);
            }
          }
        }
      }
      await postModel.deleteMany({ expiresAt: { $lte: now } });
    }

   
    const listings = await postModel
      .find({
        status: 'Active',
        $or: [
          { expiresAt: { $gt: now } },
          { expiresAt: { $exists: false } }
        ]
      })
      .populate('category', 'name')
      .populate('user', 'fullName name username phone hidePhone')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      message: 'Listings fetched successfully',
      data: listings
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};


exports.getMyAccount = async (req, res) => {
  try {
    const { id } = req.user;

    const user = await userModel.findById(id).select(
      '-password -otp -otpExpiresAt'
    );

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    return res.status(200).json({
      message: 'Profile fetched successfully',
      data: user
    });

  } catch (error) {
    return res.status(500).json({
      message: error.message
    });
  }
};

exports.toggleSaveListing = async (req, res) => {
  try {
    const { id } = req.user;
    const { listingId } = req.params;

    const user = await userModel.findById(id);

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    const listing = await postModel.findById(listingId);

    if (!listing) {
      return res.status(404).json({
        message: 'Listing not found'
      });
    }

    const isSaved = user.savedListings.some(
      savedId => savedId.toString() === listing._id.toString()
    );

    if (isSaved) {
      user.savedListings.pull(listing._id);
    } else {
      user.savedListings.push(listing._id);
    }

    await user.save();

    return res.status(200).json({
      message: isSaved ? 'Listing unsaved' : 'Listing saved',
      data: user.savedListings
    });

  } catch (error) {
    return res.status(500).json({
      message: error.message
    });
  }
};



exports.getSavedListings = async (req, res) => {
  try {
    const user = await userModel.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    const savedPosts = await postModel.find({
      _id: { $in: user.savedListings }
    })
      .populate('user', 'fullName username ')
      .populate('category', 'name');

    return res.status(200).json({
      message: 'Saved listings fetched successfully',
      data: savedPosts
    });

  } catch (error) {
    return res.status(500).json({
      message: error.message
    });
  }
};




exports.updateAccountDetails = async (req, res) => {
  try {
    const { id } = req.user;

    const user = await userModel.findById(id);

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    const {
      gender,
      name,
      username,
      email,
      phone,
      hidePhone
    } = req.body;

    if (gender !== undefined) user.gender = gender;
    if (name !== undefined) user.name = name;
    if (username !== undefined) user.username = username;

    if (email !== undefined) {
      user.email = email.toLowerCase();
    }

    if (phone !== undefined) user.phone = phone;

    if (hidePhone !== undefined) {
      user.hidePhone = hidePhone === 'true' || hidePhone === true;
    }

    if (req.file) {
      const result = await cloudinary.uploader.upload(req.file.path);

      user.profileImage = result.secure_url;

      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
    }

    await user.save();

    const safeUser = await userModel.findById(id).select(
      '-password -otp -otpExpiresAt'
    );

    
    const postedListings = await postModel.find({ user: id }).sort({ createdAt: -1 });

    return res.status(200).json({
      message: 'Account details updated',
      data: {
        ...safeUser.toObject(),
        postedListings
      }
    });

  } catch (error) {
    return res.status(500).json({
      message: 'Failed to update account details',
      error: error.message
    });
  }
};

exports.deleteMyAccount = async (req, res) => {
  try {
    const { id } = req.user;

    const user = await userModel.findById(id);

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }
    const posts = await postModel.find({
      user: id
    });

    for (const post of posts) {
      for (const image of post.images) {
        if (image.fileId) {
          await cloudinary.uploader.destroy(image.fileId);
        }
      }
    }    
    await postModel.deleteMany({
      user: id
    });
    await userModel.findByIdAndDelete(id);

    return res.status(200).json({
      message: 'Account and associated listings deleted successfully'
    });

  } catch (error) {
    return res.status(500).json({
      message: error.message
    });
  }
};



exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: 'Email is required'
      });
    }

    const user = await userModel.findOne({
      email: email.toLowerCase()
    });

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    const otp = otp_generator.generate(4, {
      upperCaseAlphabets: false,
      lowerCaseAlphabets: false,
      specialChars: false
    });

    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

    user.otp = otp;
    user.otpExpiresAt = otpExpiresAt;

    await user.save();

    await sendEmail({
      subject: 'Password Reset',
      email: user.email,
      name: user.fullName,
      htmlContent: `<p>Hello ${user.fullName},</p>
        <p>Your password reset OTP is: <b>${otp}</b>.
        It expires in 5 minutes.</p>`
    });

    return res.status(200).json({
      message: 'Password reset OTP sent to your email'
    });

  } catch (error) {
    return res.status(500).json({
      message: error.message
    });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { otp, newPassword, confirmNewPassword } = req.body;
    const { id } = req.params;

    if (!otp || !newPassword || !confirmNewPassword) {
      return res.status(400).json({
        message: 'Please provide OTP and both passwords'
      });
    }

    if (newPassword !== confirmNewPassword) {
      return res.status(400).json({
        message: 'Passwords do not match'
      });
    }

    const user = await userModel.findById(id);

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    if (user.otp !== otp) {
      return res.status(400).json({
        message: 'Invalid OTP code'
      });
    }

    if (
      !user.otpExpiresAt ||
      user.otpExpiresAt.getTime() < Date.now()
    ) {
      return res.status(400).json({
        message: 'OTP code has expired. Please request a new one.'
      });
    }

    const salt = await bcrypt.genSalt(10);

    user.password = await bcrypt.hash(newPassword, salt);
    user.otp = null;
    user.otpExpiresAt = null;

    await user.save();

    return res.status(200).json({
      message: 'Password reset successful. You can now log in with your new password.'
    });

  } catch (error) {
    return res.status(500).json({
      message: error.message
    });
  }
};



exports.createCategory = async (req, res) => {
  try {
    const { name } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({
        message: 'Please select an image',
      });
    }

    const result = await cloudinary.uploader.upload(file.path);

    fs.unlinkSync(file.path);

    const category = new categoryModel({
      name,
      image: {
        fileUrl: result.secure_url,
        fileId: result.public_id,
      },
    });

    await category.save();
    res.status(201).json(category);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};



exports.getAllCategories = async (req, res) => {
    try {
        const categories = await categoryModel.find().sort({ name: 1 });
        res.status(200).json({
            message: 'Categories retrieved successfully',
            data: categories
        });
    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
};


exports.deleteListing = async (req, res) => {
  try {
    const { id } = req.user;
    const { listingId } = req.params;

    const currentUser = await userModel.findById(id);
    const post = await postModel.findById(listingId);

    if (!post) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    const isAdmin = currentUser && currentUser.email === 'wisdomoriaku33@gmail.com';
    const isOwner = post.user.toString() === id;

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to delete this listing' });
    }

    if (Array.isArray(post.images)) {
      for (const img of post.images) {
        if (img.imageId) {
          await cloudinary.uploader.destroy(img.imageId);
        }
      }
    }

    await postModel.findByIdAndDelete(listingId);

    return res.status(200).json({ message: 'Listing deleted successfully' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
