const { PrismaClient } = require('./dist');
const prisma = new PrismaClient();

async function main() {
  try {
    const users = await prisma.user.findMany({
      where: {
        email: { contains: 'merchant' }
      },
      include: {
        roles: {
          include: {
            role: true
          }
        },
        merchantProfile: true
      }
    });
    console.log("SUCCESS: Merchant Users in DB:", JSON.stringify(users, null, 2));
  } catch (err) {
    console.error("DIAGNOSTIC ERROR:", err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
