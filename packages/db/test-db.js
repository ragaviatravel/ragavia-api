const { PrismaClient } = require('./dist');
const prisma = new PrismaClient();

async function main() {
  try {
    const count = await prisma.merchantRedemption.count();
    console.log("SUCCESS: Count of redemptions is:", count);
    
    const records = await prisma.merchantRedemption.findMany({
      take: 2,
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
        },
        merchant: {
          select: {
            businessName: true,
          }
        }
      }
    });
    console.log("SUCCESS: Sample Records:", JSON.stringify(records, null, 2));
  } catch (err) {
    console.error("DIAGNOSTIC DATABASE QUERY ERROR:", err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
