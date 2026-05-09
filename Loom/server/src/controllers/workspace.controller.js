const { nanoid } = require('nanoid');
const nodemailer = require('nodemailer');
const Workspace = require('../models/Workspace');
const WorkspaceMember = require('../models/WorkspaceMember');
const WorkspaceInvite = require('../models/WorkspaceInvite');
const Channel = require('../models/Channel');

// ─── Workspace ──────────────────────────────────────────────────────────────

exports.getWorkspace = async (req, res) => {
  const workspace = await Workspace.findById(req.params.workspaceId);
  if (!workspace) return res.status(404).json({ error: 'Workspace not found' });

  const members = await WorkspaceMember.find({ workspaceId: workspace._id })
    .populate('userId', 'name email avatarUrl');
  const channels = await Channel.find({ workspaceId: workspace._id }).sort({ createdAt: 1 });

  res.json({ workspace, members, channels });
};

exports.updateWorkspace = async (req, res) => {
  const { name, logoUrl } = req.body;
  const workspace = await Workspace.findByIdAndUpdate(
    req.params.workspaceId,
    { ...(name && { name }), ...(logoUrl && { logoUrl }) },
    { new: true, runValidators: true }
  );
  if (!workspace) return res.status(404).json({ error: 'Workspace not found' });
  res.json(workspace);
};

// ─── Members ─────────────────────────────────────────────────────────────────

exports.listMembers = async (req, res) => {
  const members = await WorkspaceMember.find({ workspaceId: req.params.workspaceId })
    .populate('userId', 'name email avatarUrl')
    .sort({ joinedAt: 1 });
  res.json(members);
};

exports.updateMemberRole = async (req, res) => {
  const { role } = req.body;
  if (!['ADMIN', 'MEMBER'].includes(role)) {
    return res.status(400).json({ error: 'Role must be ADMIN or MEMBER' });
  }
  // Only OWNER can change roles
  const membership = await WorkspaceMember.findOneAndUpdate(
    { workspaceId: req.params.workspaceId, userId: req.params.userId },
    { role },
    { new: true }
  );
  if (!membership) return res.status(404).json({ error: 'Member not found' });
  res.json(membership);
};

exports.removeMember = async (req, res) => {
  // Can't remove the owner
  const target = await WorkspaceMember.findOne({
    workspaceId: req.params.workspaceId,
    userId: req.params.userId,
  });
  if (!target) return res.status(404).json({ error: 'Member not found' });
  if (target.role === 'OWNER') return res.status(403).json({ error: 'Cannot remove workspace owner' });

  await target.deleteOne();
  res.json({ message: 'Member removed' });
};

// ─── Invites ─────────────────────────────────────────────────────────────────

function getMailTransporter() {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT || '587'),
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });
}

exports.inviteMember = async (req, res) => {
  const { email, role = 'MEMBER' } = req.body;
  if (!email) return res.status(400).json({ error: 'email is required' });

  const token = nanoid(32);
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48h

  await WorkspaceInvite.create({
    token,
    workspaceId: req.params.workspaceId,
    email: email.toLowerCase(),
    role,
    expiresAt,
  });

  const workspace = await Workspace.findById(req.params.workspaceId);
  const inviteUrl = `${process.env.CLIENT_URL}/invite/${token}`;

  // Try sending email if configured, else return the invite link directly
  const transporter = getMailTransporter();
  if (transporter) {
    try {
      await transporter.sendMail({
        from: `"${workspace.name} on Gossip" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: `You're invited to ${workspace.name}`,
        html: `
          <div style="font-family:sans-serif;max-width:500px;margin:auto;padding:24px">
            <h2 style="color:#7c3aed">You've been invited to ${workspace.name}</h2>
            <p>Click the link below to join. This link expires in 48 hours.</p>
            <a href="${inviteUrl}" style="display:inline-block;background:#7c3aed;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;margin:16px 0">
              Accept Invitation
            </a>
            <p style="color:#666;font-size:12px">Or copy this link: ${inviteUrl}</p>
          </div>
        `,
      });
    } catch (e) {
      console.error('Email send failed:', e.message);
    }
  }

  res.json({ inviteUrl, token, emailSent: !!transporter });
};

exports.acceptInvite = async (req, res) => {
  const invite = await WorkspaceInvite.findOne({
    token: req.params.token,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!invite) return res.status(410).json({ error: 'Invite link expired or already used' });

  // Check if already a member
  const existing = await WorkspaceMember.findOne({
    workspaceId: invite.workspaceId,
    userId: req.user.userId,
  });
  if (!existing) {
    await WorkspaceMember.create({
      workspaceId: invite.workspaceId,
      userId: req.user.userId,
      role: invite.role,
    });
  }

  await WorkspaceInvite.findByIdAndUpdate(invite._id, { usedAt: new Date() });

  const workspace = await Workspace.findById(invite.workspaceId);
  res.json({ workspaceId: invite.workspaceId, workspaceName: workspace.name });
};

exports.listInvites = async (req, res) => {
  const invites = await WorkspaceInvite.find({
    workspaceId: req.params.workspaceId,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });
  res.json(invites);
};

exports.revokeInvite = async (req, res) => {
  await WorkspaceInvite.findByIdAndDelete(req.params.inviteId);
  res.json({ message: 'Invite revoked' });
};

// ─── Channels ────────────────────────────────────────────────────────────────

exports.createChannel = async (req, res) => {
  const { name, isPrivate } = req.body;
  if (!name) return res.status(400).json({ error: 'Channel name is required' });

  const channel = await Channel.create({
    workspaceId: req.params.workspaceId,
    name: name.trim().toLowerCase().replace(/\s+/g, '-'),
    isPrivate: isPrivate || false,
  });
  res.status(201).json(channel);
};

exports.updateChannel = async (req, res) => {
  const { name } = req.body;
  const channel = await Channel.findByIdAndUpdate(
    req.params.channelId,
    { ...(name && { name }) },
    { new: true }
  );
  if (!channel) return res.status(404).json({ error: 'Channel not found' });
  res.json(channel);
};

exports.deleteChannel = async (req, res) => {
  await Channel.findByIdAndDelete(req.params.channelId);
  res.json({ message: 'Channel deleted' });
};
