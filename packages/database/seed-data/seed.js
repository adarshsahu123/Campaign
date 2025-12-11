/**
 * Universal JSON Seed Data Loader for VIZIQO
 * 
 * Loads all JSON seed files and inserts into database
 * 
 * Usage:
 *   node seed-data/seed.js                    # Seed all
 *   node seed-data/seed.js rate-limits       # Seed specific file
 *   node seed-data/seed.js --force           # Force overwrite existing
 */

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

// Seed data mappings
const SEEDERS = {
  'rate-limits': seedRateLimits,
  // Add more seeders here as needed
  // 'plans': seedPlans,
  // 'settings': seedSettings,
};

/**
 * Seed rate limits from rate-limits.json
 */
async function seedRateLimits(force = false) {
  console.log('📊 Seeding Rate Limits...');
  
  const filePath = path.join(__dirname, 'rate-limits.json');
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  
  let created = 0;
  let skipped = 0;
  let updated = 0;

  for (const limit of data.rateLimits) {
    try {
      if (force) {
        // Upsert (insert or update)
        await prisma.rateLimitConfig.upsert({
          where: { key: limit.key },
          update: {
            limit: limit.limit,
            ttl: limit.ttl,
            description: limit.description,
            category: limit.category,
            isActive: limit.isActive,
            updatedAt: new Date(),
          },
          create: {
            id: limit.id,
            key: limit.key,
            limit: limit.limit,
            ttl: limit.ttl,
            description: limit.description,
            category: limit.category,
            isActive: limit.isActive,
          },
        });
        updated++;
        console.log(`  ✅ ${limit.key}: ${limit.limit} per ${limit.ttl}ms (upserted)`);
      } else {
        // Insert only if not exists
        const existing = await prisma.rateLimitConfig.findUnique({
          where: { key: limit.key },
        });

        if (existing) {
          skipped++;
          console.log(`  ⏭️  ${limit.key}: Already exists (use --force to update)`);
        } else {
          await prisma.rateLimitConfig.create({
            data: {
              id: limit.id,
              key: limit.key,
              limit: limit.limit,
              ttl: limit.ttl,
              description: limit.description,
              category: limit.category,
              isActive: limit.isActive,
            },
          });
          created++;
          console.log(`  ✅ ${limit.key}: ${limit.limit} per ${limit.ttl}ms`);
        }
      }
    } catch (error) {
      console.error(`  ❌ Failed to seed ${limit.key}:`, error.message);
    }
  }

  console.log(`\n✅ Rate Limits: ${created} created, ${updated} updated, ${skipped} skipped`);
  return { created, updated, skipped };
}

/**
 * Seed all data
 */
async function seedAll(force = false) {
  console.log('🌱 Starting seed process...\n');

  const results = {};
  
  for (const [name, seeder] of Object.entries(SEEDERS)) {
    try {
      results[name] = await seeder(force);
    } catch (error) {
      console.error(`\n❌ Error seeding ${name}:`, error.message);
      results[name] = { error: error.message };
    }
    console.log(''); // Empty line between seeders
  }

  return results;
}

/**
 * Main execution
 */
async function main() {
  const args = process.argv.slice(2);
  const force = args.includes('--force');
  const target = args.find(arg => !arg.startsWith('--'));

  try {
    if (target && SEEDERS[target]) {
      // Seed specific file
      await SEEDERS[target](force);
    } else if (target) {
      console.error(`❌ Unknown seed target: ${target}`);
      console.log('\nAvailable targets:');
      Object.keys(SEEDERS).forEach(key => console.log(`  - ${key}`));
      process.exit(1);
    } else {
      // Seed all
      await seedAll(force);
    }

    console.log('\n✅ Seed process completed successfully!');
    console.log('\n💡 To update existing data, use: node seed.js --force');
  } catch (error) {
    console.error('\n❌ Seed process failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = { seedAll, seedRateLimits };

