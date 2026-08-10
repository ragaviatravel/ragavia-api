const { PrismaClient } = require('./dist');
const prisma = new PrismaClient();

async function main() {
  try {
    const merchantId = "518365f7-15a8-449a-a416-5a042ab70ded";
    const count = await prisma.merchantRedemption.count({
      where: { merchantId }
    });
    console.log("SUCCESS: Count of redemptions for merchant1 is:", count);
    
    const records = await prisma.merchantRedemption.findMany({
      where: { merchantId },
      include: {
        membership: {
          select: {
            membershipNumber: true,
            customer: {
              select: {
                email: true,
              }
            },
            package: {
              select: {
                name: true,
              }
            }
          }
        }
      }
    });
    console.log("SUCCESS: Samples:", JSON.stringify(records, null, 2));
  } catch (err) {
    console.error("DIAGNOSTIC ERROR:", err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
