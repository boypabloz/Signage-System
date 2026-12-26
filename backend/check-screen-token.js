const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkScreen() {
  const screen = await prisma.screen.findFirst({
    where: { code: 'LOBBY01' },
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
      tokenHash: true,
      lastSeen: true
    }
  });
  
  console.log('Screen:', screen);
  
  if (!screen) {
    console.log('\n❌ Screen LOBBY01 not found!');
    return;
  }
  
  if (!screen.tokenHash) {
    console.log('\n❌ Screen has NO token! Need to generate one.');
  } else {
    console.log('\n✅ Screen has tokenHash (SHA-256)');
    console.log('Note: Actual token value is not stored (security), need to regenerate or use existing');
  }
  
  await prisma.$disconnect();
}

checkScreen().catch(console.error);
