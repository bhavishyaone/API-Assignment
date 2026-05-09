const WorkspaceMember = require('../models/WorkspaceMember');

const ROLE_HIERARCHY = { OWNER: 3, ADMIN: 2, MEMBER: 1 };

/**
 * Middleware factory: require minimum role in workspace.
 * workspaceId is read from req.params.workspaceId or req.body.workspaceId
 */
exports.requireWorkspaceRole = (minRole) => async (req, res, next) => {
  const workspaceId = req.params.workspaceId || req.body.workspaceId;
  if (!workspaceId) {
    return res.status(400).json({ error: 'workspaceId is required' });
  }

  const membership = await WorkspaceMember.findOne({
    workspaceId,
    userId: req.user.userId,
  });

  if (!membership) {
    return res.status(403).json({ error: 'Not a member of this workspace' });
  }

  if (ROLE_HIERARCHY[membership.role] < ROLE_HIERARCHY[minRole]) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }

  req.membership = membership;
  next();
};
