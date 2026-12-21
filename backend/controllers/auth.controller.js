const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/user.model");
const {
  ROLES,
  getPermissionsForRole,
  getRoleDefinitions
} = require("../constants/rbac.constants");

const generateToken = (id) => {
  return jwt.sign(
    { id },
    process.env.JWT_SECRET || "nexusflow_jwt_secret_dev_key_2026",
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "7d"
    }
  );
};

const formatUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  permissions: getPermissionsForRole(user.role),
  createdAt: user.createdAt
});

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide name, email, and password"
      });
    }

    const assignedRole = role || ROLES.OPERATOR;
    if (!Object.values(ROLES).includes(assignedRole)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role '${assignedRole}'. Allowed roles: ${Object.values(ROLES).join(", ")}`
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "A user with this email address already exists"
      });
    }

    const user = await User.create({
      name,
      email,
      password,
      role: assignedRole
    });

    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: {
        token,
        user: formatUserResponse(user)
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide email and password"
      });
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      message: "Logged in successfully",
      data: {
        token,
        user: formatUserResponse(user)
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      data: {
        user: formatUserResponse(req.user)
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get RBAC role definitions (public metadata for registration/UI)
// @route   GET /api/auth/roles
// @access  Public
const getPublicRoles = async (req, res) => {
  res.status(200).json({
    success: true,
    data: getRoleDefinitions()
  });
};

// @desc    Get RBAC role definitions & current user permissions
// @route   GET /api/auth/permissions
// @access  Private
const getPermissions = async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      role: req.user.role,
      permissions: getPermissionsForRole(req.user.role),
      roles: getRoleDefinitions()
    }
  });
};

// @desc    List all users (Administrator only)
// @route   GET /api/auth/users
// @access  Private (Admin)
const listUsers = async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).lean();

    res.status(200).json({
      success: true,
      count: users.length,
      data: users.map((u) => ({
        id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        permissions: getPermissionsForRole(u.role),
        createdAt: u.createdAt
      }))
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a user's role (Administrator only)
// @route   PATCH /api/auth/users/:userId/role
// @access  Private (Admin)
const updateUserRole = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID"
      });
    }

    if (!Object.values(ROLES).includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role '${role}'. Allowed roles: ${Object.values(ROLES).join(", ")}`
      });
    }

    if (String(req.user._id) === String(userId) && role !== ROLES.ADMIN) {
      return res.status(400).json({
        success: false,
        message: "Administrators cannot demote their own account"
      });
    }

    const updated = await User.findByIdAndUpdate(
      userId,
      { role },
      { returnDocument: "after", runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    res.status(200).json({
      success: true,
      message: `Updated ${updated.name}'s role to ${updated.role}`,
      data: formatUserResponse(updated)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a user account (Administrator only)
// @route   DELETE /api/auth/users/:userId
// @access  Private (Admin)
const deleteUser = async (req, res, next) => {
  try {
    const { userId } = req.params;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID"
      });
    }

    if (String(req.user._id) === String(userId)) {
      return res.status(400).json({
        success: false,
        message: "Administrators cannot delete their own active account"
      });
    }

    const deleted = await User.findByIdAndDelete(userId);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "User account deleted"
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  getMe,
  getPublicRoles,
  getPermissions,
  listUsers,
  updateUserRole,
  deleteUser
};
