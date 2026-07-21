#!/usr/bin/env node
/**
 * MindBridge — Database Seed Script
 * Usage:  node server/seed.js
 * Env:    MONGO_URI in server/.env (or pass directly)
 *
 * Creates:
 *  - 1 admin user
 *  - 2 counselors (with specialties, availability)
 *  - 3 peer supporters
 *  - 5 regular users
 *  - 10 curated resources
 *  - 3 group therapy sessions
 */

require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

// ── Models (minimal inline schemas to avoid import graph issues) ──────────
const userSchema = new mongoose.Schema({
  name: String, email: String, passwordHash: String,
  role: { type: String, default: 'user' },
  status: { type: String, default: 'active' },
  isVerified: { type: Boolean, default: true },
  counselorProfile: {
    specialties:     [String],
    licenseNumber:   String,
    yearsExperience: Number,
    bio:             String,
    availableSlots: [{
      scheduledAt: Date,
      duration:    { type: Number, default: 50 },
      isBooked:    { type: Boolean, default: false },
    }],
  },
}, { timestamps: true });

const resourceSchema = new mongoose.Schema({
  title: String, type: String, category: [String],
  content: String, url: String, tags: [String],
  duration: String, isPublished: { type: Boolean, default: true },
  isFeatured: { type: Boolean, default: false },
  addedBy: mongoose.Schema.Types.ObjectId,
  viewCount: { type: Number, default: 0 },
}, { timestamps: true });

const groupSessionSchema = new mongoose.Schema({
  title: String, description: String,
  counselorId: mongoose.Schema.Types.ObjectId,
  scheduledAt: Date, duration: { type: Number, default: 60 },
  maxCapacity: { type: Number, default: 10 },
  topic: String,
  status: { type: String, default: 'open' },
  participants: [],
}, { timestamps: true });

const User         = mongoose.models.User         || mongoose.model('User',         userSchema);
const Resource     = mongoose.models.Resource     || mongoose.model('Resource',     resourceSchema);
const GroupSession = mongoose.models.GroupSession || mongoose.model('GroupSession', groupSessionSchema);

async function seed() {
  const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/mindbridge';
  console.log('🔌 Connecting to MongoDB…');
  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected\n');

  // ── Clear existing seed data ──────────────────────────────────────────
  await Promise.all([
    User.deleteMany({}),
    Resource.deleteMany({}),
    GroupSession.deleteMany({}),
  ]);
  console.log('🗑️  Cleared existing data');

  const hash = await bcrypt.hash('password123', 12);

  // ── Admin ──────────────────────────────────────────────────────────────
  const admin = await User.create({
    name: 'Admin User', email: 'admin@mindbridge.app',
    passwordHash: hash, role: 'admin', isVerified: true,
  });
  console.log('👤 Admin created: admin@mindbridge.app / password123');

  // ── Counselors ─────────────────────────────────────────────────────────
  const nextWeekSlots = Array.from({ length: 14 }, (_, i) => ({
    scheduledAt: new Date(Date.now() + (i + 1) * 12 * 60 * 60 * 1000),
    duration: 50,
    isBooked: false,
  }));

  const [c1, c2] = await User.insertMany([
    {
      name: 'Dr. Priya Sharma', email: 'priya@mindbridge.app',
      passwordHash: hash, role: 'counselor', isVerified: true,
      counselorProfile: {
        specialties: ['Anxiety', 'Depression', 'Grief'],
        licenseNumber: 'LIC-2024-001', yearsExperience: 8,
        bio: 'I help individuals work through anxiety and grief using CBT and mindfulness techniques.',
        availableSlots: nextWeekSlots.slice(0, 7),
      },
    },
    {
      name: 'Dr. Arjun Mehta', email: 'arjun@mindbridge.app',
      passwordHash: hash, role: 'counselor', isVerified: true,
      counselorProfile: {
        specialties: ['Trauma', 'PTSD', 'Relationships', 'Self-Esteem'],
        licenseNumber: 'LIC-2024-002', yearsExperience: 12,
        bio: 'Specialist in trauma-informed care with over a decade of experience in PTSD recovery.',
        availableSlots: nextWeekSlots.slice(7, 14),
      },
    },
  ]);
  console.log('👨‍⚕️ 2 Counselors created');

  // ── Peer Supporters ────────────────────────────────────────────────────
  await User.insertMany([
    { name: 'Peer Guide Riya', email: 'riya@mindbridge.app', passwordHash: hash, role: 'peer_supporter', isVerified: true },
    { name: 'Peer Guide Sam',  email: 'sam@mindbridge.app',  passwordHash: hash, role: 'peer_supporter', isVerified: true },
    { name: 'Peer Guide Alex', email: 'alex@mindbridge.app', passwordHash: hash, role: 'peer_supporter', isVerified: true },
  ]);
  console.log('🤝 3 Peer supporters created');

  // ── Regular Users ──────────────────────────────────────────────────────
  await User.insertMany([
    { name: 'Anjali Singh',  email: 'anjali@example.com',  passwordHash: hash, role: 'user', isVerified: true },
    { name: 'Rohan Gupta',   email: 'rohan@example.com',   passwordHash: hash, role: 'user', isVerified: true },
    { name: 'Kavya Nair',    email: 'kavya@example.com',   passwordHash: hash, role: 'user', isVerified: true },
    { name: 'Dev Patel',     email: 'dev@example.com',     passwordHash: hash, role: 'user', isVerified: true },
    { name: 'Sneha Rao',     email: 'sneha@example.com',   passwordHash: hash, role: 'user', isVerified: true },
  ]);
  console.log('👥 5 Regular users created (password: password123)');

  // ── Resources ──────────────────────────────────────────────────────────
  await Resource.insertMany([
    {
      title: 'Understanding Anxiety: A Beginner\'s Guide',
      type: 'article', category: ['Anxiety'],
      content: 'Anxiety is a natural response to stress. This guide explains the difference between everyday anxiety and anxiety disorders, common triggers, and healthy coping strategies.',
      tags: ['anxiety', 'stress', 'coping', 'beginner'],
      duration: '8 min read', isFeatured: true, addedBy: admin._id,
    },
    {
      title: '5-Minute Breathing Exercise for Panic',
      type: 'exercise', category: ['Anxiety', 'Coping Skills'],
      content: 'The 4-7-8 breathing technique: Inhale for 4 counts, hold for 7, exhale for 8. Repeat 4 times. This activates the parasympathetic nervous system to calm panic attacks.',
      tags: ['breathing', 'panic', 'anxiety', 'mindfulness', 'exercise'],
      duration: '5 min', isFeatured: true, addedBy: admin._id,
    },
    {
      title: 'Sleep Hygiene: Building a Restful Routine',
      type: 'article', category: ['Sleep'],
      content: 'Good sleep is foundational to mental health. Learn how to establish a consistent sleep schedule, optimize your sleep environment, and reduce screen time before bed.',
      tags: ['sleep', 'routine', 'hygiene', 'health'],
      duration: '6 min read', addedBy: admin._id,
    },
    {
      title: 'Guided Body Scan Meditation',
      type: 'audio', category: ['Coping Skills', 'Anxiety'],
      content: 'A guided body scan meditation to help you release tension and reconnect with the present moment. Suitable for beginners.',
      url: 'https://www.youtube.com/watch?v=QS2yDmWk0vs',
      tags: ['meditation', 'body scan', 'mindfulness', 'relaxation'],
      duration: '20 min', isFeatured: true, addedBy: admin._id,
    },
    {
      title: 'Grief is Not Linear: Coping with Loss',
      type: 'article', category: ['Grief'],
      content: 'Grief doesn\'t follow the five stages in order. This article explores common grief responses, how to support yourself and others, and when to seek professional help.',
      tags: ['grief', 'loss', 'bereavement', 'healing'],
      duration: '10 min read', addedBy: admin._id,
    },
    {
      title: 'Building Self-Esteem: Daily Practices',
      type: 'exercise', category: ['Self-Esteem'],
      content: 'A 7-day journalling challenge to challenge negative self-talk and build confidence. Includes daily prompts and reflection exercises.',
      tags: ['self-esteem', 'journaling', 'confidence', 'challenge'],
      duration: '7 days', addedBy: admin._id,
    },
    {
      title: 'Understanding PTSD and Trauma Responses',
      type: 'article', category: ['Anxiety', 'Coping Skills'],
      content: 'Trauma affects the brain and body in lasting ways. This resource explains PTSD symptoms, triggers, and evidence-based treatments like EMDR and trauma-focused CBT.',
      tags: ['ptsd', 'trauma', 'healing', 'cbt', 'emdr'],
      duration: '12 min read', addedBy: admin._id,
    },
    {
      title: 'Healthy Relationships: Communication Skills',
      type: 'video', category: ['Relationships'],
      url: 'https://www.youtube.com/watch?v=saXfavo1OQo',
      content: 'Learn assertive communication, active listening, and boundary-setting for healthier relationships.',
      tags: ['relationships', 'communication', 'boundaries', 'assertiveness'],
      duration: '18 min', addedBy: admin._id,
    },
    {
      title: 'iCall — Free Counselling Helpline',
      type: 'hotline', category: ['Crisis Support'],
      content: 'iCall is a psychosocial helpline providing counselling, support and mental health referrals.',
      url: 'tel:9152987821',
      tags: ['helpline', 'crisis', 'free', 'india', 'counseling'],
      isFeatured: true, addedBy: admin._id,
    },
    {
      title: 'Vandrevala Foundation 24/7 Helpline',
      type: 'hotline', category: ['Crisis Support'],
      content: 'Free, 24/7 mental health crisis support by trained counselors. Available in English and Hindi.',
      url: 'tel:18602662345',
      tags: ['helpline', 'crisis', '24/7', 'india', 'free'],
      isFeatured: true, addedBy: admin._id,
    },
  ]);
  console.log('📚 10 Resources created');

  // ── Group Sessions ─────────────────────────────────────────────────────
  await GroupSession.insertMany([
    {
      title: 'Anxiety & Stress Management',
      description: 'A safe space to share coping strategies for everyday anxiety with peers and guidance from a licensed counselor.',
      counselorId: c1._id,
      scheduledAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      duration: 60, maxCapacity: 8, topic: 'Anxiety', status: 'open',
    },
    {
      title: 'Grief Support Circle',
      description: 'Processing loss and bereavement in a compassionate, structured group setting.',
      counselorId: c1._id,
      scheduledAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
      duration: 75, maxCapacity: 6, topic: 'Grief', status: 'open',
    },
    {
      title: 'Trauma Recovery — Introductory Session',
      description: 'An introductory group for trauma survivors. Learn about trauma-informed coping and connect with peers.',
      counselorId: c2._id,
      scheduledAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      duration: 90, maxCapacity: 10, topic: 'Trauma', status: 'open',
    },
  ]);
  console.log('🧑‍🤝‍🧑 3 Group sessions created\n');

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('✅ Seed complete!\n');
  console.log('Test accounts (password: password123):');
  console.log('  admin@mindbridge.app      → Admin');
  console.log('  priya@mindbridge.app      → Counselor (Dr. Priya)');
  console.log('  arjun@mindbridge.app      → Counselor (Dr. Arjun)');
  console.log('  riya@mindbridge.app       → Peer Supporter');
  console.log('  anjali@example.com        → User');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch(err => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
