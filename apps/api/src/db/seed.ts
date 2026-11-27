import { getDatabase } from './connection.js';
import { runMigrations } from './migrations.js';
import crypto from 'node:crypto';

export function seedDatabase(): void {
  runMigrations();
  const db = getDatabase();

  const profileId = 'student-default-profile';

  // Check if profile already exists
  const existing = db.prepare('SELECT id FROM profiles WHERE id = ?').get(profileId);
  if (existing) {
    console.log('Database already seeded. Safe idempotency.');
    return;
  }

  const now = new Date();
  const nowIso = now.toISOString();

  // Availability: Mon-Sat 09:00 - 21:00, Sunday 10:00 - 18:00
  const availability = [
    { dayOfWeek: 0, enabled: true, windows: [{ startHour: 10, startMinute: 0, endHour: 18, endMinute: 0 }] },
    { dayOfWeek: 1, enabled: true, windows: [{ startHour: 9, startMinute: 0, endHour: 21, endMinute: 0 }] },
    { dayOfWeek: 2, enabled: true, windows: [{ startHour: 9, startMinute: 0, endHour: 21, endMinute: 0 }] },
    { dayOfWeek: 3, enabled: true, windows: [{ startHour: 9, startMinute: 0, endHour: 21, endMinute: 0 }] },
    { dayOfWeek: 4, enabled: true, windows: [{ startHour: 9, startMinute: 0, endHour: 21, endMinute: 0 }] },
    { dayOfWeek: 5, enabled: true, windows: [{ startHour: 9, startMinute: 0, endHour: 21, endMinute: 0 }] },
    { dayOfWeek: 6, enabled: true, windows: [{ startHour: 10, startMinute: 0, endHour: 19, endMinute: 0 }] },
  ];

  db.prepare(`
    INSERT INTO profiles (
      id, displayName, timezone, availabilityJson, minChunkMinutes, maxChunkMinutes, breakMinutes, maxDailyFocusedMinutes, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    profileId,
    'Aarav Sharma',
    'Asia/Kolkata',
    JSON.stringify(availability),
    30,
    60,
    10,
    180,
    nowIso,
    nowIso
  );

  // Helper date generators for demo
  const addDays = (d: Date, days: number) => {
    const res = new Date(d);
    res.setDate(res.getDate() + days);
    return res;
  };

  const setHoursMinutes = (d: Date, hours: number, minutes: number) => {
    const res = new Date(d);
    res.setHours(hours, minutes, 0, 0);
    return res;
  };

  // Seed Fixed Events
  const events = [
    {
      id: crypto.randomUUID(),
      title: 'Data Structures & Algorithms Lecture',
      description: 'Module 4: Graph Algorithms & Dynamic Programming',
      category: 'class',
      startAt: setHoursMinutes(now, 10, 0).toISOString(),
      endAt: setHoursMinutes(now, 11, 30).toISOString(),
      location: 'Lecture Hall 101',
    },
    {
      id: crypto.randomUUID(),
      title: 'Computer Networks Lab',
      description: 'Socket programming and packet sniffing exercises',
      category: 'class',
      startAt: setHoursMinutes(now, 14, 0).toISOString(),
      endAt: setHoursMinutes(now, 16, 0).toISOString(),
      location: 'CS Lab 3',
    },
    {
      id: crypto.randomUUID(),
      title: 'IEEE Student Branch Core Meeting',
      description: 'Hackathon coordination & technical review',
      category: 'club',
      startAt: setHoursMinutes(addDays(now, 1), 16, 0).toISOString(),
      endAt: setHoursMinutes(addDays(now, 1), 17, 30).toISOString(),
      location: 'Room B-204',
    },
    // Seed an overlapping commitment to demonstrate Case B Conflict Detection!
    {
      id: crypto.randomUUID(),
      title: 'Robotics Club Hardware Sprint',
      description: 'Sensor calibration session (Overlaps with IEEE meeting)',
      category: 'club',
      startAt: setHoursMinutes(addDays(now, 1), 16, 30).toISOString(),
      endAt: setHoursMinutes(addDays(now, 1), 18, 0).toISOString(),
      location: 'Maker Space',
    },
    {
      id: crypto.randomUUID(),
      title: 'Database Systems Mid-Term Quiz',
      description: 'In-person quiz covering SQL, Normalization and Indexing',
      category: 'exam',
      startAt: setHoursMinutes(addDays(now, 3), 11, 0).toISOString(),
      endAt: setHoursMinutes(addDays(now, 3), 12, 0).toISOString(),
      location: 'Auditorium A',
    },
  ];

  const insertEvent = db.prepare(`
    INSERT INTO events (id, profileId, title, description, category, startAt, endAt, location, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const ev of events) {
    insertEvent.run(ev.id, profileId, ev.title, ev.description, ev.category, ev.startAt, ev.endAt, ev.location, nowIso, nowIso);
  }

  // Seed Tasks
  const tasks = [
    {
      id: crypto.randomUUID(),
      title: 'Operating Systems Virtual Memory Lab',
      description: 'Implement page replacement algorithms (FIFO, LRU, Clock)',
      courseOrOrganization: 'CS301 - Operating Systems',
      category: 'assignment',
      priority: 'high',
      status: 'in_progress',
      dueAt: setHoursMinutes(addDays(now, 2), 18, 0).toISOString(),
      dueLocalDate: addDays(now, 2).toISOString().slice(0, 10),
      duePrecision: 'datetime',
      estimatedMinutes: 120,
      completedMinutes: 30,
      tags: ['lab', 'c++', 'linux'],
    },
    {
      id: crypto.randomUUID(),
      title: 'Database Systems Query Optimization Report',
      description: 'Benchmark B-tree vs Hash indexes on 1M tuples',
      courseOrOrganization: 'CS304 - Database Systems',
      category: 'assignment',
      priority: 'urgent',
      status: 'todo',
      dueAt: setHoursMinutes(addDays(now, 1), 23, 59).toISOString(),
      dueLocalDate: addDays(now, 1).toISOString().slice(0, 10),
      duePrecision: 'datetime',
      estimatedMinutes: 90,
      completedMinutes: 0,
      tags: ['sql', 'database'],
    },
    {
      id: crypto.randomUUID(),
      title: 'Review Mid-Term Quiz Chapters 3-6',
      description: 'Relational calculus, Boyce-Codd normal form, transaction ACID properties',
      courseOrOrganization: 'CS304 - Database Systems',
      category: 'exam_prep',
      priority: 'high',
      status: 'todo',
      dueAt: setHoursMinutes(addDays(now, 3), 10, 0).toISOString(),
      dueLocalDate: addDays(now, 3).toISOString().slice(0, 10),
      duePrecision: 'datetime',
      estimatedMinutes: 150,
      completedMinutes: 0,
      tags: ['study', 'midterm'],
    },
    {
      id: crypto.randomUUID(),
      title: 'Prepare IEEE Project Review Slide Deck',
      description: 'Consolidate subsystem architecture and testing milestones',
      courseOrOrganization: 'IEEE Student Branch',
      category: 'club',
      priority: 'normal',
      status: 'todo',
      dueAt: setHoursMinutes(addDays(now, 1), 15, 0).toISOString(),
      dueLocalDate: addDays(now, 1).toISOString().slice(0, 10),
      duePrecision: 'datetime',
      estimatedMinutes: 60,
      completedMinutes: 0,
      tags: ['ieee', 'slides'],
    },
    {
      id: crypto.randomUUID(),
      title: 'DSA Assignment 4: Binary Search Trees',
      description: 'Completed and submitted through department portal',
      courseOrOrganization: 'CS201 - Data Structures',
      category: 'assignment',
      priority: 'normal',
      status: 'done',
      dueAt: setHoursMinutes(addDays(now, -1), 18, 0).toISOString(),
      dueLocalDate: addDays(now, -1).toISOString().slice(0, 10),
      duePrecision: 'datetime',
      estimatedMinutes: 90,
      completedMinutes: 90,
      tags: ['dsa', 'submitted'],
    },
  ];

  const insertTask = db.prepare(`
    INSERT INTO tasks (
      id, profileId, title, description, courseOrOrganization, category, priority, status,
      dueAt, dueLocalDate, duePrecision, estimatedMinutes, completedMinutes, tagsJson, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const t of tasks) {
    insertTask.run(
      t.id,
      profileId,
      t.title,
      t.description,
      t.courseOrOrganization,
      t.category,
      t.priority,
      t.status,
      t.dueAt,
      t.dueLocalDate,
      t.duePrecision,
      t.estimatedMinutes,
      t.completedMinutes,
      JSON.stringify(t.tags),
      nowIso,
      nowIso
    );
  }

  console.log(`Database seeded successfully: 1 profile, ${events.length} events, ${tasks.length} tasks.`);
}

if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  seedDatabase();
}
