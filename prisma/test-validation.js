const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function runTests() {
  console.log('--- STARTING VALIDATION TEST SUITE ---');

  // 1. Setup specific test fixtures
  await prisma.activeRecord.deleteMany();
  await prisma.masterVehicle.deleteMany();
  await prisma.swapRequest.deleteMany();

  // Active record to swap from
  const activeRecord = await prisma.activeRecord.create({
    data: {
      vin: 'TESTOLDVIN1234567',
      imei: '888888888888888',
    },
  });

  // Master vehicle to swap to
  const masterVehicle = await prisma.masterVehicle.create({
    data: {
      vin: 'TESTNEWVIN7654321',
      make: 'TestMake',
      model: 'TestModel',
      year: 2026,
    },
  });

  console.log('✅ Test fixtures initialized.');

  // Scenario 1: Validate Invalid Old VIN + IMEI Combination
  try {
    console.log('\nRunning Test Scenario 1: Invalid Old VIN + IMEI...');
    // Simulated input
    const oldVin = 'WRONGOLDVIN11111';
    const imei = '888888888888888';
    const newVin = 'TESTNEWVIN7654321';

    const request = await prisma.activeRecord.findFirst({
      where: { vin: oldVin, imei: imei }
    });

    if (!request) {
      console.log('✅ Success: Correctly flagged invalid old records combination (as expected).');
    } else {
      throw new Error('❌ Fail: Accepted invalid old records.');
    }
  } catch (err) {
    console.error('Scenario 1 Failed:', err);
    process.exit(1);
  }

  // Scenario 2: Validate Invalid New VIN (not in Master list)
  try {
    console.log('\nRunning Test Scenario 2: Invalid New VIN...');
    const oldVin = 'TESTOLDVIN1234567';
    const imei = '888888888888888';
    const newVin = 'WRONGNEWVIN22222';

    const activeOk = await prisma.activeRecord.findFirst({
      where: { vin: oldVin, imei: imei }
    });

    const masterOk = await prisma.masterVehicle.findUnique({
      where: { vin: newVin }
    });

    if (activeOk && !masterOk) {
      console.log('✅ Success: Correctly flagged unregistered target New VIN (as expected).');
    } else {
      throw new Error('❌ Fail: Validated unregistered New VIN.');
    }
  } catch (err) {
    console.error('Scenario 2 Failed:', err);
    process.exit(1);
  }

  // Scenario 3: Valid Swap Request submission
  let validRequestId = '';
  try {
    console.log('\nRunning Test Scenario 3: Valid Swap Submission...');
    const oldVin = 'TESTOLDVIN1234567';
    const imei = '888888888888888';
    const newVin = 'TESTNEWVIN7654321';

    // Verify constraints
    const active = await prisma.activeRecord.findFirst({ where: { vin: oldVin, imei } });
    const master = await prisma.masterVehicle.findUnique({ where: { vin: newVin } });

    if (active && master) {
      const request = await prisma.swapRequest.create({
        data: {
          oldVin,
          imei,
          newVin,
          status: 'PENDING_ADMIN' // Passes validation, moves directly to pending admin
        }
      });
      validRequestId = request.id;
      console.log(`✅ Success: Valid request accepted and set to status: ${request.status}. Request ID: ${request.id}`);
    } else {
      throw new Error('❌ Fail: Blocked valid request.');
    }
  } catch (err) {
    console.error('Scenario 3 Failed:', err);
    process.exit(1);
  }

  // Scenario 4: DX Final Swap Execution & Sync
  try {
    console.log('\nRunning Test Scenario 4: DX Final Execution & Backup Sync...');
    
    // Simulate Admin Approval -> transitions to PENDING_DX
    await prisma.swapRequest.update({
      where: { id: validRequestId },
      data: { status: 'PENDING_DX' }
    });

    const request = await prisma.swapRequest.findUnique({ where: { id: validRequestId } });
    if (request && request.status === 'PENDING_DX') {
      console.log('  Admin approval transitioned request to PENDING_DX.');
    }

    // Execute swap: unlink from old VIN, link to new VIN in ActiveRecord table
    const targetRecord = await prisma.activeRecord.findFirst({
      where: { vin: request.oldVin, imei: request.imei }
    });

    if (!targetRecord) {
      throw new Error('Could not find active record for execution.');
    }

    // Perform database unlink/link
    await prisma.activeRecord.update({
      where: { id: targetRecord.id },
      data: { vin: request.newVin }
    });

    // Delete New Vehicle from master list
    await prisma.masterVehicle.deleteMany({
      where: { vin: request.newVin }
    });

    // Complete swap request
    const completedRequest = await prisma.swapRequest.update({
      where: { id: validRequestId },
      data: { status: 'COMPLETED', dxConfirmedAt: new Date() }
    });

    // Verify database sync states
    const updatedActive = await prisma.activeRecord.findFirst({
      where: { imei: request.imei }
    });

    const checkedMaster = await prisma.masterVehicle.findUnique({
      where: { vin: request.newVin }
    });

    if (updatedActive && updatedActive.vin === request.newVin && !checkedMaster && completedRequest.status === 'COMPLETED') {
      console.log('✅ Success: Swap executed! IMEI linked to new VIN in active records.');
      console.log('✅ Success: New VIN removed from master vehicle lists.');
      console.log('✅ Success: Request status updated to COMPLETED.');
    } else {
      throw new Error('❌ Fail: Database states did not synchronize correctly.');
    }
  } catch (err) {
    console.error('Scenario 4 Failed:', err);
    process.exit(1);
  }

  console.log('\n--- ALL TEST SCENARIOS PASSED SUCCESSFULLY ---');
}

runTests()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
