import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Clearing data...');
  
  // Delete in order to avoid foreign key constraint errors
  await prisma.auditLog.deleteMany({});
  await prisma.swapRequest.deleteMany({});
  await prisma.masterVehicle.deleteMany({});
  await prisma.campaign.deleteMany({});
  
  console.log('All campaigns, vehicles, swaps, and logs have been cleared.');
  console.log('Users have been kept.');
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
