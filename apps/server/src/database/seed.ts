import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const username = process.env.ADMIN_USERNAME ?? 'admin';
  const email = process.env.ADMIN_EMAIL ?? 'admin@example.com';
  const password = process.env.ADMIN_PASSWORD;
  const displayName = process.env.ADMIN_DISPLAY_NAME ?? 'Administrator';

  if (!password) {
    throw new Error(
      'ADMIN_PASSWORD must be set to seed the admin user. Create accounts via the API instead if you do not want a seeded admin.',
    );
  }

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  const admin = await prisma.user.upsert({
    where: { username },
    create: { username, email, passwordHash, displayName, role: 'ADMIN' },
    update: { role: 'ADMIN', passwordHash, email, displayName },
  });
  await prisma.userProfile.upsert({
    where: { userId: admin.id },
    create: { userId: admin.id },
    update: {},
  });
  await prisma.userSettings.upsert({
    where: { userId: admin.id },
    create: { userId: admin.id },
    update: {},
  });

  // eslint-disable-next-line no-console
  console.log(`Seeded admin user @${username} (${admin.id})`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
