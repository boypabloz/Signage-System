const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const prisma = new PrismaClient();

async function generateScreenToken() {
  const screenId = '1b45fa98-9cde-4932-a53e-a153a3e05ffd'; // LOBBY01 screen ID
  
  // Generate random token (32 bytes = 64 hex chars)
  const token = crypto.randomBytes(32).toString('hex');
  
  // Hash it with SHA-256
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  
  // Update screen
  const screen = await prisma.screen.update({
    where: { id: screenId },
    data: { tokenHash }
  });
  
  console.log('✅ Screen token generated!');
  console.log('\nScreen:', screen.name, `(${screen.code})`);
  console.log('\n🔑 SCREEN TOKEN (save this):');
  console.log(token);
  console.log('\n📝 TokenHash (stored in DB):');
  console.log(tokenHash);
  console.log('\n⚠️  IMPORTANT: Save the token above! It will not be shown again.');
  console.log('\nAdd to web-player .env:');
  console.log(`VITE_SCREEN_TOKEN=${token}`);
  
  await prisma.$disconnect();
}

generateScreenToken().catch(console.error);
