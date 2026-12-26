const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function fixQueueHeight() {
  try {
    // Update Queue Display zone height to 100%
    const queueUpdated = await prisma.layoutZone.update({
      where: { id: '55cfd456-fe45-4f88-9a5a-a2cac6718148' },
      data: { height: 100 }
    });
    console.log('✅ Queue zone updated:', {
      name: queueUpdated.name,
      x: queueUpdated.x,
      y: queueUpdated.y,
      width: queueUpdated.width,
      height: queueUpdated.height
    });
    
    // Update Main Video zone height to 100%
    const videoUpdated = await prisma.layoutZone.update({
      where: { id: '9fdceffd-9969-4deb-b303-f9305446730b' },
      data: { height: 100 }
    });
    console.log('✅ Video zone updated:', {
      name: videoUpdated.name,
      x: videoUpdated.x,
      y: videoUpdated.y,
      width: videoUpdated.width,
      height: videoUpdated.height
    });
    
    console.log('\n✅ DONE! Gap dibawah loket hilang, gap ditengah tetap fixed!');
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

fixQueueHeight();
