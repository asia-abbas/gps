const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Clear existing data
  await prisma.activeRecord.deleteMany();
  await prisma.masterVehicle.deleteMany();
  await prisma.swapRequest.deleteMany();

  // Seed Active Records (existing vehicles with tracking enabled)
  const activeRecords = [
    {
      vin: '1FA6P8CF0H1234567',
      imei: '351756051543210',
    },
    {
      vin: '4T1BF1FK3F7654321',
      imei: '860824039876543',
    },
    {
      vin: '5N1AR1ND4H9876543',
      imei: '358901047654321',
    },
  ];

  for (const record of activeRecords) {
    await prisma.activeRecord.create({
      data: record,
    });
  }
  console.log(`Seeded ${activeRecords.length} active records.`);

  // Seed Master Vehicles (new vehicles that can be swapped in, in case Admin doesn't upload first)
  const masterVehicles = [
    {
      vin: '1FTFW1EF5D1111111',
      make: 'Ford',
      model: 'F-150',
      year: 2020,
    },
    {
      vin: 'JTMAB3FV4K2222222',
      make: 'Toyota',
      model: 'RAV4',
      year: 2021,
    },
    {
      vin: '5N1AL3AP7F3333333',
      make: 'Nissan',
      model: 'Altima',
      year: 2019,
    },
  ];

  for (const vehicle of masterVehicles) {
    await prisma.masterVehicle.create({
      data: vehicle,
    });
  }
  console.log(`Seeded ${masterVehicles.length} master vehicles.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
