const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Workspace = require('../models/Workspace');
const WorkspaceMember = require('../models/WorkspaceMember');

const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// POST /api/auth/register
exports.register = async (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password || !name) {
    return res.status(400).json({ error: 'email, password, and name are required' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  const user = await User.create({ email, name, passwordHash: password });

  // Auto-create a personal workspace
  const slug = `${name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
  const workspace = await Workspace.create({
    name: `${name}'s Workspace`,
    slug,
    ownerId: user._id,
  });
  await WorkspaceMember.create({
    workspaceId: workspace._id,
    userId: user._id,
    role: 'OWNER',
  });

  const token = signToken(user._id);
  res.status(201).json({
    token,
    user: { id: user._id, email: user.email, name: user.name, avatarUrl: user.avatarUrl },
    workspace: { id: workspace._id, name: workspace.name, slug: workspace.slug },
  });
};

// POST /api/auth/login
exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }

  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !user.passwordHash) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const valid = await user.comparePassword(password);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  // Get user's workspaces
  const memberships = await WorkspaceMember.find({ userId: user._id }).populate('workspaceId');
  const workspaces = memberships.map((m) => ({
    id: m.workspaceId._id,
    name: m.workspaceId.name,
    slug: m.workspaceId.slug,
    role: m.role,
  }));

  const token = signToken(user._id);
  res.json({
    token,
    user: { id: user._id, email: user.email, name: user.name, avatarUrl: user.avatarUrl },
    workspaces,
  });
};

// GET /api/auth/me
exports.me = async (req, res) => {
  const user = await User.findById(req.user.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const memberships = await WorkspaceMember.find({ userId: user._id }).populate('workspaceId');
  const workspaces = memberships.map((m) => ({
    id: m.workspaceId._id,
    name: m.workspaceId.name,
    slug: m.workspaceId.slug,
    logoUrl: m.workspaceId.logoUrl,
    role: m.role,
  }));

  res.json({
    user: { id: user._id, email: user.email, name: user.name, avatarUrl: user.avatarUrl },
    workspaces,
  });
};

// POST /api/auth/logout
exports.logout = (req, res) => {
  // Stateless JWT — client drops the token
  res.json({ message: 'Logged out successfully' });
};
