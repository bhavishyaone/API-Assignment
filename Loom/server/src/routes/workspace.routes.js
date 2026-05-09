const router = require('express').Router();
const { verifyToken } = require('../middleware/auth.middleware');
const { requireWorkspaceRole } = require('../middleware/rbac.middleware');
const ctrl = require('../controllers/workspace.controller');

router.use(verifyToken);

// Workspace
router.get('/:workspaceId', requireWorkspaceRole('MEMBER'), ctrl.getWorkspace);
router.patch('/:workspaceId', requireWorkspaceRole('ADMIN'), ctrl.updateWorkspace);

// Members
router.get('/:workspaceId/members', requireWorkspaceRole('MEMBER'), ctrl.listMembers);
router.put('/:workspaceId/members/:userId', requireWorkspaceRole('OWNER'), ctrl.updateMemberRole);
router.delete('/:workspaceId/members/:userId', requireWorkspaceRole('ADMIN'), ctrl.removeMember);

// Invites
router.get('/:workspaceId/invites', requireWorkspaceRole('ADMIN'), ctrl.listInvites);
router.post('/:workspaceId/invite', requireWorkspaceRole('ADMIN'), ctrl.inviteMember);
router.delete('/:workspaceId/invites/:inviteId', requireWorkspaceRole('ADMIN'), ctrl.revokeInvite);

// Channels
router.post('/:workspaceId/channels', requireWorkspaceRole('ADMIN'), ctrl.createChannel);
router.patch('/:workspaceId/channels/:channelId', requireWorkspaceRole('ADMIN'), ctrl.updateChannel);
router.delete('/:workspaceId/channels/:channelId', requireWorkspaceRole('ADMIN'), ctrl.deleteChannel);

module.exports = router;
