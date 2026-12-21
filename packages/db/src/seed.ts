import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createDb } from './index';
import { clubs, events, mapPins, users } from './schema';

function loadEnvIfPresent(filePath: string): void {
  if (existsSync(filePath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(filePath);
  }
}

loadEnvIfPresent(resolve(process.cwd(), '../../apps/api/.env'));
loadEnvIfPresent(resolve(process.cwd(), '../../.env'));
loadEnvIfPresent(resolve(process.cwd(), '.env'));

async function seed() {
  const connectionString =
    process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      'Missing DATABASE_DIRECT_URL or DATABASE_URL environment variable',
    );
  }

  const { db, pool } = createDb(connectionString);

  try {
    const insertedClubs = await db
      .insert(clubs)
      .values([
        {
          name: 'Litmus — Literary Club',
          slug: 'litmus',
          contactEmail: 'litmus@oneiros27.in',
        },
        {
          name: 'TechSoc MUJ',
          slug: 'techsoc',
          contactEmail: 'techsoc@oneiros27.in',
        },
      ])
      .onConflictDoNothing()
      .returning();

    const allClubs =
      insertedClubs.length > 0 ? insertedClubs : await db.select().from(clubs);
    const clubBySlug = new Map(allClubs.map((c) => [c.slug, c.id]));

    const existingPins = await db.select({ id: mapPins.id }).from(mapPins).limit(1);
    if (existingPins.length === 0) {
      await db.insert(mapPins).values([
        {
          name: 'Main Stage — Desert Arena',
          layer: 'venues',
          audienceVisibility: 'all',
          description: 'Pro-shows and flagship cultural events.',
          x: 50,
          y: 45,
        },
        {
          name: 'Helpdesk & Registration Pavilion',
          layer: 'facilities',
          audienceVisibility: 'all',
          description: 'Check-in, badge pickup, and Wi-Fi assistance.',
          x: 32,
          y: 62,
        },
        {
          name: 'Gate 1 — Outhouse Entry',
          layer: 'barricades_gates',
          audienceVisibility: 'outhouse',
          description: 'Gatepass and ID verification checkpoint.',
          x: 18,
          y: 80,
        },
      ]);
    }

    await db
      .insert(events)
      .values([
        {
          slug: 'dune-hackathon',
          title: 'Dune Hackathon',
          description: '24-hour flagship product & engineering sprint.',
          tier: 'major',
          category: 'technical',
          clubId: clubBySlug.get('techsoc') ?? null,
          registrationType: 'flat_fee_team',
          feeInHousePaise: 20000,
          feeOuthousePaise: 50000,
          minTeamSize: 2,
          maxTeamSize: 4,
          prizePool: 'INR 1,00,000',
          venueName: 'Old Mess Lawn',
          isPublished: true,
        },
        {
          slug: 'desert-symphony',
          title: 'Desert Symphony',
          description: 'Battle of the bands under the Jaipur sky.',
          tier: 'major',
          category: 'cultural',
          clubId: null,
          registrationType: 'per_user_team',
          feeInHousePaise: 15000,
          feeOuthousePaise: 30000,
          minTeamSize: 3,
          maxTeamSize: 8,
          prizePool: 'INR 75,000',
          venueName: 'Main Stage — Desert Arena',
          isPublished: true,
        },
        {
          slug: 'mirage-debate',
          title: 'Mirage Parliamentary Debate',
          description: 'Solo exhibition debate open to all attendees.',
          tier: 'minor',
          category: 'other',
          clubId: clubBySlug.get('litmus') ?? null,
          registrationType: 'free_solo',
          feeInHousePaise: 0,
          feeOuthousePaise: 0,
          minTeamSize: 1,
          maxTeamSize: 1,
          prizePool: 'INR 15,000',
          venueName: 'AB1 Auditorium',
          isPublished: true,
        },
      ])
      .onConflictDoNothing();

    if (process.env.NODE_ENV !== 'production') {
      await db
        .insert(users)
        .values({
          email: 'admin@oneiros27.in',
          name: 'Oneiros Dev Admin',
          audienceType: 'in_house',
          role: 'super_admin',
          emailVerifiedAt: new Date(),
        })
        .onConflictDoNothing();
    }

    console.log('Seed completed.');
  } finally {
    await pool.end();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exitCode = 1;
});
