const ROLES = Object.freeze({
  ADMIN: "admin",
  OPERATOR: "operator",
  VIEWER: "viewer"
});

const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.VIEWER]: Object.freeze({
    "dashboard:view": true,
    "workflows:view": true,
    "workflows:create": false,
    "workflows:edit": false,
    "workflows:delete": false,
    "workflows:execute": false,
    "telemetry:view": true,
    "telemetry:simulate": false,
    "history:view": true,
    "users:manage": false
  }),
  [ROLES.OPERATOR]: Object.freeze({
    "dashboard:view": true,
    "workflows:view": true,
    "workflows:create": true,
    "workflows:edit": true,
    "workflows:delete": false,
    "workflows:execute": true,
    "telemetry:view": true,
    "telemetry:simulate": true,
    "history:view": true,
    "users:manage": false
  }),
  [ROLES.ADMIN]: Object.freeze({
    "dashboard:view": true,
    "workflows:view": true,
    "workflows:create": true,
    "workflows:edit": true,
    "workflows:delete": true,
    "workflows:execute": true,
    "telemetry:view": true,
    "telemetry:simulate": true,
    "history:view": true,
    "users:manage": true
  })
});

const ROLE_METADATA = Object.freeze([
  {
    role: ROLES.VIEWER,
    label: "Viewer",
    description: "Read-only monitoring of dashboards, live telemetry, workflow diagrams, alerts, and execution logs."
  },
  {
    role: ROLES.OPERATOR,
    label: "Operator",
    description: "Build and edit workflows, validate graphs, start/stop RxJS execution pipelines, and simulate telemetry."
  },
  {
    role: ROLES.ADMIN,
    label: "Administrator",
    description: "Full platform control including deleting workflows and managing user accounts and roles."
  }
]);

const getPermissionsForRole = (role) => {
  return ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS[ROLES.VIEWER];
};

const getRoleDefinitions = () => {
  return ROLE_METADATA.map((item) => ({
    ...item,
    permissions: getPermissionsForRole(item.role)
  }));
};

module.exports = {
  ROLES,
  ROLE_PERMISSIONS,
  getPermissionsForRole,
  getRoleDefinitions
};
