const jwt = require("jsonwebtoken");
const User = require("../models/user.model");
const { getPermissionsForRole } = require("../constants/rbac.constants");

/**
 * Protect routes - Verifies JWT bearer token and attaches user to request
 */
const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer ")
  ) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Please provide a valid token."
    });
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || "nexusflow_jwt_secret_dev_key_2026"
    );

    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "The user belonging to this token no longer exists."
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token. Please log in again."
    });
  }
};

/**
 * Authorize routes by user role
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied for role '${req.user.role}'. Required role: ${allowedRoles.join(" or ")}.`
      });
    }

    next();
  };
};

/**
 * Authorize routes by named RBAC permission key
 */
const requirePermission = (permissionKey) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    const permissions = getPermissionsForRole(req.user.role);
    if (!permissions[permissionKey]) {
      return res.status(403).json({
        success: false,
        message: `Permission denied (${permissionKey}) for role '${req.user.role}'.`
      });
    }

    next();
  };
};

module.exports = { protect, authorize, requirePermission };
