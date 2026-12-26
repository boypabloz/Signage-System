const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkTenant() {
  const tenants = await prisma.tenant.findMany({
    select: { id: true, name: true }
  });
  console.log('Tenants:', tenants);
  
  const screen = await prisma.screen.findFirst({
    where: { code: 'LOBBY01' },
    select: { id: true, code: true, tenantId: true }
  });
  console.log('\nScreen LOBBY01:', screen);
  
  await prisma.$disconnect();
}

checkTenant().catch(console.error);
