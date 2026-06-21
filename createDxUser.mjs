import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const existingDx = await prisma.user.findUnique({
    where: { username: 'dx' },
  });

  if (!existingDx) {
    const passwordHash = await bcrypt.hash('dx123', 10);
    await prisma.user.create({
      data: {
        username: 'dx',
        passwordHash,
        role: 'DX',
      },
    });
    console.log('Created DX user. Username: dx, Password: dx123');
  } else {
    console.log('DX user already exists.');
  }
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
