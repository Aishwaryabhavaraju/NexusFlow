const express = require("express");

const router = express.Router();

const {
  createGraph,
  getAllGraphs,
  getGraphById,
  updateGraph,
  deleteGraph,
  validateGraphController
} = require("../controllers/graph.controller");
const { protect, authorize } = require("../middleware/auth.middleware");
const { ROLES } = require("../constants/rbac.constants");

// All workflow graph endpoints require authentication
router.use(protect);

// Create a new graph (Operator / Admin)
router.post("/", authorize(ROLES.OPERATOR, ROLES.ADMIN), createGraph);

// Validate graph configuration (Operator / Admin)
router.post("/validate", authorize(ROLES.OPERATOR, ROLES.ADMIN), validateGraphController);

// Retrieve all graphs (Viewer / Operator / Admin)
router.get("/", authorize(ROLES.VIEWER, ROLES.OPERATOR, ROLES.ADMIN), getAllGraphs);

// Retrieve a specific graph (Viewer / Operator / Admin)
router.get("/:graphId", authorize(ROLES.VIEWER, ROLES.OPERATOR, ROLES.ADMIN), getGraphById);

// Update an existing graph (Operator / Admin)
router.put("/:graphId", authorize(ROLES.OPERATOR, ROLES.ADMIN), updateGraph);

// Delete a graph (Admin only)
router.delete("/:graphId", authorize(ROLES.ADMIN), deleteGraph);

module.exports = router;
