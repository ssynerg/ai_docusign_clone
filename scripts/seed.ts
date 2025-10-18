
import { PrismaClient, UserRole, SubscriptionTier, SubscriptionStatus } from "@prisma/client";
import * as bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Starting database seed...");

  // Create admin user
  const adminEmail = "admin@synergysign.com";
  const adminPassword = "Admin@123";

  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    
    const adminUser = await prisma.user.create({
      data: {
        email: adminEmail,
        name: "System Admin",
        firstName: "System",
        lastName: "Admin",
        password: hashedPassword,
        role: UserRole.SYSTEM_ADMIN,
        emailVerified: new Date(),
        pricingOverride: true, // Admin doesn't get charged
      },
    });

    // Create a PRO subscription for admin
    await prisma.subscription.create({
      data: {
        userId: adminUser.id,
        tier: SubscriptionTier.ENTERPRISE,
        status: SubscriptionStatus.ACTIVE,
      },
    });

    console.log("✅ Admin user created successfully!");
    console.log("📧 Email:", adminEmail);
    console.log("🔑 Password:", adminPassword);
    console.log("⚠️  Please change the password after first login!");
  } else {
    console.log("ℹ️  Admin user already exists");
  }

  console.log("Database seed completed!");
}

main()
  .catch((e) => {
    console.error("Error during database seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
