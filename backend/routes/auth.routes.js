const express = require("express");
const router = express.Router();
const {
  register,
  login,
  getMe,
  getPublicRoles,
  getPermissions,
  listUsers,
  updateUserRole,
  deleteUser
} = require("../controllers/auth.controller");
const { protect, authorize } = require("../middleware/auth.middleware");
const { ROLES } = require("../constants/rbac.constants");

router.post("/register", register);
router.post("/login", login);
router.get("/roles", getPublicRoles);
router.get("/me", protect, getMe);
router.get("/permissions", protect, getPermissions);

// Administrator user & role management
router.get("/users", protect, authorize(ROLES.ADMIN), listUsers);
router.patch("/users/:userId/role", protect, authorize(ROLES.ADMIN), updateUserRole);
router.delete("/users/:userId", protect, authorize(ROLES.ADMIN), deleteUser);

module.exports = router;
