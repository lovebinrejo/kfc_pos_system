import { PrismaClient } from '@prisma/client';
import { Permission, RoleName } from '@pos/shared';
import { hashSecret } from '../src/common/utils/hash';

const prisma = new PrismaClient();

const ALL_PERMISSIONS = Object.values(Permission);

const ROLE_PERMISSIONS: Record<string, string[]> = {
  [RoleName.ADMIN]: ALL_PERMISSIONS,
  [RoleName.MANAGER]: ALL_PERMISSIONS.filter((p) => p !== Permission.USER_MANAGE && p !== Permission.BRANCH_MANAGE),
  [RoleName.OFFICER]: [
    Permission.ORDER_VOID,
    Permission.DISCOUNT_APPROVE_OVERRIDE,
    Permission.CASH_RECONCILE_OVERRIDE,
    Permission.PAYMENT_REFUND,
    Permission.REPORTS_VIEW,
  ],
  [RoleName.CASHIER]: [
    Permission.ORDER_CREATE,
    Permission.ORDER_MANAGE,
    Permission.DISCOUNT_APPLY,
    Permission.SHIFT_OPEN,
    Permission.SHIFT_CLOSE,
  ],
  [RoleName.KITCHEN]: [Permission.KDS_ACCESS, Permission.ORDER_MANAGE],
  [RoleName.WAITER]: [Permission.ORDER_CREATE, Permission.ORDER_MANAGE],
};

async function main() {
  console.log('Seeding permissions...');
  for (const code of ALL_PERMISSIONS) {
    await prisma.permission.upsert({ where: { code }, update: {}, create: { code } });
  }

  console.log('Seeding roles...');
  for (const [roleName, permissionCodes] of Object.entries(ROLE_PERMISSIONS)) {
    const role = await prisma.role.upsert({
      where: { name: roleName },
      update: {},
      create: { name: roleName },
    });

    const permissions = await prisma.permission.findMany({ where: { code: { in: permissionCodes } } });
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: permissions.map((p) => ({ roleId: role.id, permissionId: p.id })),
      skipDuplicates: true,
    });
  }

  console.log('Seeding branch + terminal...');
  const branch = await prisma.branch.upsert({
    where: { code: 'MAIN' },
    update: {},
    create: { name: 'Main Branch', code: 'MAIN' },
  });

  const terminal = await prisma.terminal.upsert({
    where: { branchId_code: { branchId: branch.id, code: 'T1' } },
    update: {},
    create: { branchId: branch.id, name: 'Terminal 1', code: 'T1' },
  });

  // Non-selling commissary branch: lets warehouse-transfer flows be exercised
  // before full multi-branch operations (branch CRUD, switcher UI) land later.
  const commissary = await prisma.branch.upsert({
    where: { code: 'COMM01' },
    update: {},
    create: { name: 'Central Commissary', code: 'COMM01' },
  });

  console.log('Seeding admin user...');
  const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: RoleName.ADMIN } });
  const passwordHash = await hashSecret('Admin@123');
  const pinCodeHash = await hashSecret('1234');

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@pos.local' },
    update: {},
    create: {
      branchId: branch.id,
      employeeCode: 'ADMIN001',
      name: 'System Administrator',
      email: 'admin@pos.local',
      passwordHash,
      pinCodeHash,
      roleId: adminRole.id,
    },
  });

  console.log('Seeding a demo dining zone + tables...');
  const zone = await prisma.diningZone.upsert({
    where: { id: 'seed-main-hall' },
    update: {},
    create: { id: 'seed-main-hall', branchId: branch.id, name: 'Main Hall' },
  });

  for (const code of ['T-01', 'T-02', 'T-03', 'T-04']) {
    await prisma.restaurantTable.upsert({
      where: { branchId_code: { branchId: branch.id, code } },
      update: {},
      create: { branchId: branch.id, zoneId: zone.id, code, capacity: 4 },
    });
  }

  console.log('\nSeed complete:');
  console.log(`  Branch:   ${branch.name} (${branch.code})`);
  console.log(`  Branch:   ${commissary.name} (${commissary.code})`);
  console.log(`  Terminal: ${terminal.name} (${terminal.code})`);
  console.log(`  Admin:    email=admin@pos.local password=Admin@123 pin=1234 employeeCode=${adminUser.employeeCode}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
