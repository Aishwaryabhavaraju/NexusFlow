const express = require("express");
const router = express.Router();
const { getDashboardStats } = require("../controllers/dashboard.controller");
const { protect, authorize } = require("../middleware/auth.middleware");
const { ROLES } = require("../constants/rbac.constants");

router.get("/stats", protect, authorize(ROLES.VIEWER, ROLES.OPERATOR, ROLES.ADMIN), getDashboardStats);

module.exports = router;
