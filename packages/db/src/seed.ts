import { PrismaClient, RoleType, PackageType, PackageStatus, BookingStatus, BookingState, PaymentStatus, MembershipStatus, MerchantStatus, B2BStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Helper to hash password
const salt = bcrypt.genSaltSync(12);
const hashPassword = (password: string) => bcrypt.hashSync(password, salt);

async function cleanDatabase() {
  console.log('Cleaning existing transactional and catalog tables to ensure seed idempotency...');
  
  // Delete logs & ledger details
  await prisma.backupLog.deleteMany({});
  await prisma.systemSetting.deleteMany({});
  await prisma.agentActivityLog.deleteMany({});
  await prisma.agentCommission.deleteMany({});
  await prisma.commissionSettlement.deleteMany({});
  await prisma.merchantCommission.deleteMany({});
  await prisma.merchantRedemption.deleteMany({});
  await prisma.qRScanLog.deleteMany({});
  await prisma.membershipHistory.deleteMany({});
  await prisma.membership.deleteMany({});
  await prisma.paymentLog.deleteMany({});
  await prisma.paymentTransaction.deleteMany({});
  await prisma.paymentWebhook.deleteMany({});
  await prisma.bookingHistory.deleteMany({});
  await prisma.bookingPrice.deleteMany({});
  await prisma.bookingTraveller.deleteMany({});
  await prisma.booking.deleteMany({});
  
  // Delete catalog availability and pricing details
  await prisma.packageAvailability.deleteMany({});
  await prisma.packageGallery.deleteMany({});
  await prisma.packageExclusion.deleteMany({});
  await prisma.packageInclusion.deleteMany({});
  await prisma.packageItinerary.deleteMany({});
  await prisma.packagePricing.deleteMany({});
  await prisma.package.deleteMany({});
  await prisma.destination.deleteMany({});
  await prisma.city.deleteMany({});
  await prisma.state.deleteMany({});
  await prisma.country.deleteMany({});
  await prisma.category.deleteMany({});
  await prisma.auditLog.deleteMany({});
  await prisma.session.deleteMany({});

  // Clean users and their profiles, keeping only system roles/permissions
  await prisma.customerProfile.deleteMany({});
  await prisma.merchantProfile.deleteMany({});
  await prisma.b2BProfile.deleteMany({});
  await prisma.userRole.deleteMany({});
  await prisma.user.deleteMany({});

  console.log('Database clean complete.');
}

async function main() {
  await cleanDatabase();

  console.log('Seeding Master Roles and Permissions if missing...');
  
  // Mappings
  const permissionsData = [
    { code: 'MANAGE_USERS', name: 'Manage Users', description: 'Create, update and delete users' },
    { code: 'VIEW_USERS', name: 'View Users', description: 'View user registry' },
    { code: 'MANAGE_PACKAGES', name: 'Manage Packages', description: 'Create and update travel packages' },
    { code: 'VIEW_PACKAGES', name: 'View Packages', description: 'Browse travel packages' },
    { code: 'MANAGE_BOOKINGS', name: 'Manage Bookings', description: 'Manage all platform bookings' },
    { code: 'CREATE_BOOKINGS', name: 'Create Bookings', description: 'Create a new package booking' },
    { code: 'VIEW_BOOKINGS', name: 'View Bookings', description: 'View personal bookings' },
    { code: 'MANAGE_MERCHANTS', name: 'Manage Merchants', description: 'Manage merchant partners' },
    { code: 'SCAN_QR', name: 'Scan QR Membership', description: 'Scan and validate QR membership benefits' },
    { code: 'MANAGE_DISCOUNTS', name: 'Manage Discounts', description: 'Manage discount policies' },
    { code: 'MANAGE_COMMISSIONS', name: 'Manage Commissions', description: 'Manage platform commission splits' },
    { code: 'VIEW_REPORTS', name: 'View Reports', description: 'Access financial and sales analytics' },
    { code: 'VIEW_AUDIT_LOGS', name: 'View Audit Logs', description: 'Access security audit trails' },
    { code: 'MANAGE_SETTINGS', name: 'Manage Settings', description: 'Configure global platforms settings' },
  ];

  const dbPermissions: Record<string, any> = {};
  for (const perm of permissionsData) {
    dbPermissions[perm.code] = await prisma.permission.upsert({
      where: { code: perm.code },
      update: { name: perm.name, description: perm.description },
      create: { code: perm.code, name: perm.name, description: perm.description },
    });
  }

  const rolesDefinition = [
    {
      code: RoleType.SUPER_ADMIN,
      name: 'Super Administrator',
      description: 'System owner with absolute access',
      permissions: Object.keys(dbPermissions),
    },
    {
      code: RoleType.ADMIN,
      name: 'Administrator',
      description: 'Platform operator',
      permissions: Object.keys(dbPermissions).filter(p => p !== 'MANAGE_SETTINGS'),
    },
    {
      code: RoleType.CUSTOMER,
      name: 'Customer',
      description: 'Travel customer user',
      permissions: ['VIEW_PACKAGES', 'CREATE_BOOKINGS', 'VIEW_BOOKINGS'],
    },
    {
      code: RoleType.MERCHANT_OWNER,
      name: 'Merchant Owner',
      description: 'Owner of discount merchant business',
      permissions: ['VIEW_PACKAGES', 'SCAN_QR'],
    },
    {
      code: RoleType.MERCHANT_STAFF,
      name: 'Merchant Staff',
      description: 'Cashier / operator scanning QRs',
      permissions: ['SCAN_QR'],
    },
    {
      code: RoleType.B2B_PARTNER,
      name: 'B2B Partner',
      description: 'Corporate travel distributor',
      permissions: ['VIEW_PACKAGES', 'CREATE_BOOKINGS', 'VIEW_BOOKINGS'],
    },
  ];

  const dbRoles: Record<string, any> = {};
  for (const roleDef of rolesDefinition) {
    dbRoles[roleDef.code] = await prisma.role.upsert({
      where: { code: roleDef.code },
      update: { name: roleDef.name, description: roleDef.description },
      create: { code: roleDef.code, name: roleDef.name, description: roleDef.description },
    });

    for (const permCode of roleDef.permissions) {
      const perm = dbPermissions[permCode];
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: dbRoles[roleDef.code].id,
            permissionId: perm.id,
          },
        },
        update: {},
        create: {
          roleId: dbRoles[roleDef.code].id,
          permissionId: perm.id,
        },
      });
    }
  }

  // ====================================================
  // 1. SEED USERS & PROFILES
  // ====================================================
  console.log('Seeding administrative users...');
  
  const superAdminUser = await prisma.user.create({
    data: {
      email: 'admin@ragavia.com',
      passwordHash: hashPassword('AdminPassword123!'),
      isActive: true,
      roles: { create: { roleId: dbRoles[RoleType.SUPER_ADMIN].id } }
    }
  });

  const admin1 = await prisma.user.create({
    data: {
      email: 'admin1@ragavia.com',
      passwordHash: hashPassword('AdminPassword123!'),
      isActive: true,
      roles: { create: { roleId: dbRoles[RoleType.ADMIN].id } }
    }
  });

  const admin2 = await prisma.user.create({
    data: {
      email: 'admin2@ragavia.com',
      passwordHash: hashPassword('AdminPassword123!'),
      isActive: true,
      roles: { create: { roleId: dbRoles[RoleType.ADMIN].id } }
    }
  });

  // B2B Partner Agents
  console.log('Seeding B2B partner users & profiles...');
  const b2bPartners: any[] = [];
  const b2bCompanies = [
    { name: 'Global Elite Travels', reg: 'GEM-982-B2B', limit: 100000 },
    { name: 'Pacific Horizon Agency', reg: 'PAC-112-B2B', limit: 50000 },
    { name: 'Atlas Leisure Group', reg: 'ATL-540-B2B', limit: 75000 },
    { name: 'Summit Corporate Tours', reg: 'SUM-009-B2B', limit: 120000 },
    { name: 'Starlight Destinations', reg: 'STA-667-B2B', limit: 40000 }
  ];

  for (let i = 0; i < 5; i++) {
    const user = await prisma.user.create({
      data: {
        email: `agent${i + 1}@ragavia.com`,
        passwordHash: hashPassword('AdminPassword123!'),
        isActive: true,
        roles: { create: { roleId: dbRoles[RoleType.B2B_PARTNER].id } },
        b2bProfile: {
          create: {
            companyName: b2bCompanies[i].name,
            companyRegNumber: b2bCompanies[i].reg,
            creditLimit: b2bCompanies[i].limit,
            creditBalance: 0,
            status: B2BStatus.ACTIVE
          }
        }
      },
      include: { b2bProfile: true }
    });
    b2bPartners.push(user.b2bProfile);
  }

  // Customers
  console.log('Seeding customers with membership tiers...');
  const customers: any[] = [];
  const tiers = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'];
  
  for (let i = 0; i < 20; i++) {
    // Map 16 customers to B2B agents
    const referredAgent = i < 16 ? b2bPartners[i % 5] : null;
    
    const user = await prisma.user.create({
      data: {
        email: `customer${i + 1}@example.com`,
        passwordHash: hashPassword('CustomerPassword123!'),
        isActive: true,
        roles: { create: { roleId: dbRoles[RoleType.CUSTOMER].id } },
        customerProfile: {
          create: {
            phoneNumber: `+1-555-01${String(i).padStart(2, '0')}`,
            membershipNumber: `MEM-${String(1000 + i)}`,
            membershipTier: tiers[i % 4],
            agentId: referredAgent ? referredAgent.id : null
          }
        }
      },
      include: { customerProfile: true }
    });
    customers.push(user);
  }

  // Merchant Partners
  console.log('Seeding merchant owners & profiles...');
  const merchants: any[] = [];
  const merchantBusinesses = [
    { name: 'Alpine Coffee Shop', type: 'F&B', reg: 'ALP-COFFEE-01' },
    { name: 'Grand Canyon Souvenirs', type: 'RETAIL', reg: 'GCN-GIFTS-02' },
    { name: 'Tokyo Sushi Bar', type: 'F&B', reg: 'TOK-SUSHI-03' },
    { name: 'Paris Boutique Hotels', type: 'ACCOMMODATION', reg: 'PAR-HOTEL-04' },
    { name: 'Swiss Ski Rentals', type: 'ACTIVITY', reg: 'SUI-RENT-05' }
  ];

  for (let i = 0; i < 5; i++) {
    const owner = await prisma.user.create({
      data: {
        email: `merchant${i + 1}@ragavia.com`,
        passwordHash: hashPassword('MerchantPassword123!'),
        isActive: true,
        roles: { create: { roleId: dbRoles[RoleType.MERCHANT_OWNER].id } },
        merchantProfile: {
          create: {
            businessName: merchantBusinesses[i].name,
            businessRegNumber: merchantBusinesses[i].reg,
            merchantType: merchantBusinesses[i].type,
            status: MerchantStatus.APPROVED
          }
        }
      },
      include: { merchantProfile: true }
    });
    merchants.push(owner.merchantProfile);

    // Create 2 Staff users per merchant
    for (let s = 1; s <= 2; s++) {
      await prisma.user.create({
        data: {
          email: `staff_${owner.email.split('@')[0]}_${s}@ragavia.com`,
          passwordHash: hashPassword('StaffPassword123!'),
          isActive: true,
          roles: { create: { roleId: dbRoles[RoleType.MERCHANT_STAFF].id } }
        }
      });
    }
  }

  // ====================================================
  // 2. SEED TRAVEL MASTER DATA
  // ====================================================
  console.log('Seeding categories...');
  const categoriesList = [
    'Adventure', 'Honeymoon', 'Family Vacation', 'Pilgrimage',
    'Luxury Getaways', 'Beach Holidays', 'Mountain Trekking',
    'City Breaks', 'Cruise Deals', 'Eco Tourism'
  ];
  const categories: any[] = [];
  for (let i = 0; i < 10; i++) {
    const cat = await prisma.category.create({
      data: {
        name: categoriesList[i],
        slug: categoriesList[i].toLowerCase().replace(/ /g, '-'),
        description: `Explore awesome custom ${categoriesList[i]} options.`,
        isActive: true,
        status: 'ACTIVE',
        coverImage: `/images/categories/${categoriesList[i].toLowerCase().replace(/ /g, '-')}.jpg`,
      }
    });
    categories.push(cat);
  }

  console.log('Seeding countries...');
  const countriesList = [
    { name: 'USA', code: 'US' },
    { name: 'Japan', code: 'JP' },
    { name: 'France', code: 'FR' },
    { name: 'Switzerland', code: 'CH' },
    { name: 'India', code: 'IN' },
    { name: 'Maldives', code: 'MV' },
    { name: 'Italy', code: 'IT' },
    { name: 'Egypt', code: 'EG' },
    { name: 'Canada', code: 'CA' },
    { name: 'Australia', code: 'AU' }
  ];
  const countries: any[] = [];
  for (const c of countriesList) {
    const country = await prisma.country.create({
      data: {
        name: c.name,
        code: c.code,
        status: 'ACTIVE',
        isActive: true,
      }
    });
    countries.push(country);
  }

  console.log('Seeding states...');
  const statesList = [
    { name: 'California', countryIdx: 0 },
    { name: 'New York', countryIdx: 0 },
    { name: 'Kanto', countryIdx: 1 },
    { name: 'Kansai', countryIdx: 1 },
    { name: 'Île-de-France', countryIdx: 2 },
    { name: 'Bern', countryIdx: 3 },
    { name: 'Valais', countryIdx: 3 },
    { name: 'Maharashtra', countryIdx: 4 },
    { name: 'Kerala', countryIdx: 4 },
    { name: 'Male Atoll', countryIdx: 5 },
    { name: 'Tuscany', countryIdx: 6 },
    { name: 'Lazio', countryIdx: 6 },
    { name: 'Cairo Governorate', countryIdx: 7 },
    { name: 'Ontario', countryIdx: 8 },
    { name: 'Queensland', countryIdx: 9 }
  ];
  const states: any[] = [];
  for (const s of statesList) {
    const state = await prisma.state.create({
      data: {
        name: s.name,
        countryId: countries[s.countryIdx].id,
        status: 'ACTIVE',
        isActive: true,
      }
    });
    states.push(state);
  }

  console.log('Seeding cities...');
  const citiesList = [
    { name: 'Los Angeles', countryIdx: 0, stateIdx: 0 },
    { name: 'San Francisco', countryIdx: 0, stateIdx: 0 },
    { name: 'New York City', countryIdx: 0, stateIdx: 1 },
    { name: 'Tokyo', countryIdx: 1, stateIdx: 2 },
    { name: 'Kyoto', countryIdx: 1, stateIdx: 3 },
    { name: 'Osaka', countryIdx: 1, stateIdx: 3 },
    { name: 'Paris', countryIdx: 2, stateIdx: 4 },
    { name: 'Interlaken', countryIdx: 3, stateIdx: 5 },
    { name: 'Zermatt', countryIdx: 3, stateIdx: 6 },
    { name: 'Mumbai', countryIdx: 4, stateIdx: 7 },
    { name: 'Kochi', countryIdx: 4, stateIdx: 8 },
    { name: 'Male', countryIdx: 5, stateIdx: 9 },
    { name: 'Florence', countryIdx: 6, stateIdx: 10 },
    { name: 'Rome', countryIdx: 6, stateIdx: 11 },
    { name: 'Cairo', countryIdx: 7, stateIdx: 12 },
    { name: 'Giza', countryIdx: 7, stateIdx: 12 },
    { name: 'Toronto', countryIdx: 8, stateIdx: 13 },
    { name: 'Ottawa', countryIdx: 8, stateIdx: 13 },
    { name: 'Sydney', countryIdx: 9, stateIdx: 14 },
    { name: 'Brisbane', countryIdx: 9, stateIdx: 14 }
  ];
  const cities: any[] = [];
  for (const c of citiesList) {
    const city = await prisma.city.create({
      data: {
        name: c.name,
        countryId: countries[c.countryIdx].id,
        stateId: states[c.stateIdx].id,
        status: 'ACTIVE',
        isActive: true,
      }
    });
    cities.push(city);
  }

  console.log('Seeding destinations...');
  const destinationsList = [
    { name: 'Yosemite National Park', countryIdx: 0, stateIdx: 0, cityIdx: 1 },
    { name: 'Golden Gate Bridge', countryIdx: 0, stateIdx: 0, cityIdx: 1 },
    { name: 'Times Square', countryIdx: 0, stateIdx: 1, cityIdx: 2 },
    { name: 'Mount Fuji', countryIdx: 1, stateIdx: 2, cityIdx: 3 },
    { name: 'Kyoto Temples', countryIdx: 1, stateIdx: 3, cityIdx: 4 },
    { name: 'Eiffel Tower', countryIdx: 2, stateIdx: 4, cityIdx: 6 },
    { name: 'Matterhorn', countryIdx: 3, stateIdx: 6, cityIdx: 8 },
    { name: 'Taj Mahal', countryIdx: 4, stateIdx: 7, cityIdx: 9 },
    { name: 'Munnar Tea Gardens', countryIdx: 4, stateIdx: 8, cityIdx: 10 },
    { name: 'Maldives Overwater Villas', countryIdx: 5, stateIdx: 9, cityIdx: 11 },
    { name: 'Colosseum', countryIdx: 6, stateIdx: 11, cityIdx: 13 },
    { name: 'Florence Cathedral', countryIdx: 6, stateIdx: 10, cityIdx: 12 },
    { name: 'Pyramids of Giza', countryIdx: 7, stateIdx: 12, cityIdx: 15 },
    { name: 'CN Tower', countryIdx: 8, stateIdx: 13, cityIdx: 16 },
    { name: 'Sydney Opera House', countryIdx: 9, stateIdx: 14, cityIdx: 18 },
    { name: 'Great Barrier Reef', countryIdx: 9, stateIdx: 14, cityIdx: 19 },
    { name: 'Grand Canyon', countryIdx: 0, stateIdx: 0, cityIdx: 0 },
    { name: 'Statue of Liberty', countryIdx: 0, stateIdx: 1, cityIdx: 2 },
    { name: 'Tokyo Skytree', countryIdx: 1, stateIdx: 2, cityIdx: 3 },
    { name: 'Louvre Museum', countryIdx: 2, stateIdx: 4, cityIdx: 6 }
  ];
  const destinations: any[] = [];
  for (const d of destinationsList) {
    const dest = await prisma.destination.create({
      data: {
        name: d.name,
        slug: d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        shortDescription: `Visit the breathtaking views of ${d.name}.`,
        coverImage: `/images/destinations/${d.name.toLowerCase().replace(/ /g, '-')}.jpg`,
        countryId: countries[d.countryIdx].id,
        stateId: states[d.stateIdx].id,
        cityId: cities[d.cityIdx].id,
        isActive: true
      }
    });
    destinations.push(dest);
  }

  // ====================================================
  // 3. SEED PACKAGES
  // ====================================================
  console.log('Seeding 20 travel packages...');
  const packageThemes = [
    { name: 'Swiss Matterhorn Summit Trek', catIdx: 6, destIdx: 6, type: 'Adventure', tags: 'Mountain Trekking' },
    { name: 'Romantic Parisian Honeymoon', catIdx: 1, destIdx: 5, type: 'Honeymoon', tags: 'Luxury Romance' },
    { name: 'Grand Canyon Family Adventure', catIdx: 2, destIdx: 16, type: 'Family Vacation', tags: 'Domestic' },
    { name: 'Pilgrimage to the Sacred Taj', catIdx: 3, destIdx: 7, type: 'Pilgrimage', tags: 'Pilgrimage' },
    { name: 'Tokyo Modern & Heritage Explorer', catIdx: 7, destIdx: 4, type: 'City Breaks', tags: 'International' },
    { name: 'Maldives Overwater Luxury Escape', catIdx: 4, destIdx: 9, type: 'Luxury Getaways', tags: 'International' },
    { name: 'Colosseum & Roman History Tour', catIdx: 7, destIdx: 10, type: 'City Breaks', tags: 'International' },
    { name: 'Florence Renaissance Art Walk', catIdx: 7, destIdx: 11, type: 'City Breaks', tags: 'International' },
    { name: 'Pyramids & Nile Cruise Adventure', catIdx: 8, destIdx: 12, type: 'Cruise Deals', tags: 'International' },
    { name: 'Yosemite Wilderness Camping', catIdx: 0, destIdx: 0, type: 'Adventure', tags: 'Adventure' },
    { name: 'Golden Gate & SF Bay Family Tour', catIdx: 2, destIdx: 1, type: 'Family Vacation', tags: 'Domestic' },
    { name: 'Times Square & Broadway Luxury Stay', catIdx: 4, destIdx: 2, type: 'Luxury Getaways', tags: 'Domestic' },
    { name: 'Munnar Tea Hills Eco Retreat', catIdx: 9, destIdx: 8, type: 'Eco Tourism', tags: 'Adventure' },
    { name: 'Sydney Opera House & Harbour Tour', catIdx: 7, destIdx: 14, type: 'City Breaks', tags: 'International' },
    { name: 'Great Barrier Reef Scuba Safari', catIdx: 0, destIdx: 15, type: 'Adventure', tags: 'Adventure' },
    { name: 'Louvre Art & French Wine Experience', catIdx: 4, destIdx: 19, type: 'Luxury Getaways', tags: 'International' },
    { name: 'Statue of Liberty & NY Skyline Walk', catIdx: 2, destIdx: 17, type: 'Family Vacation', tags: 'Domestic' },
    { name: 'Tokyo Skytree & Akihabara Tour', catIdx: 7, destIdx: 18, type: 'City Breaks', tags: 'International' },
    { name: 'Swiss Alps Zermatt Ski Holiday', catIdx: 0, destIdx: 6, type: 'Adventure', tags: 'Adventure' },
    { name: 'Maldives Private Island Retreat', catIdx: 1, destIdx: 9, type: 'Honeymoon', tags: 'Luxury Romance' }
  ];

  const packages: any[] = [];

  for (let i = 0; i < 20; i++) {
    const theme = packageThemes[i];
    
    // Status distribution: 15 Published, 3 Draft, 2 Archived
    let status: PackageStatus = PackageStatus.PUBLISHED;
    if (i === 15 || i === 16 || i === 17) status = PackageStatus.DRAFT;
    if (i === 18 || i === 19) status = PackageStatus.ARCHIVED;

    const pkg = await prisma.package.create({
      data: {
        name: theme.name,
        code: `RAG-${1000 + i}`,
        categoryId: categories[theme.catIdx].id,
        destinationId: destinations[theme.destIdx].id,
        durationDays: 5 + (i % 3),
        durationNights: 4 + (i % 3),
        description: `This tour package takes you across the most magnificent views of ${theme.name}. Perfect for travel enthusiasts.`,
        departureLocation: 'Central Airport Terminus',
        arrivalLocation: 'Destination International Airport',
        transportation: 'Luxury Coach & Flights',
        accommodation: '4-Star Premium Hotels',
        mealPlan: 'Breakfast & Dinners Included',
        importantNotes: 'Carry dynamic weather jackets, passports with 6 month validation, and voucher checkin passes.',
        packageType: PackageType.OWN,
        isFeatured: i < 5,
        status: status,
        isActive: status === PackageStatus.PUBLISHED
      }
    });

    // Create pricing
    await prisma.packagePricing.create({
      data: {
        packageId: pkg.id,
        adultPrice: 850 + (i * 50),
        childPrice: 400 + (i * 20),
        infantPrice: 150 + (i * 10),
        currency: 'USD',
        discountPrice: i % 4 === 0 ? 750 + (i * 45) : null,
        tax: 50.00
      }
    });

    // Create itineraries (5 days)
    for (let day = 1; day <= 5; day++) {
      await prisma.packageItinerary.create({
        data: {
          packageId: pkg.id,
          day: day,
          title: `Day ${day}: Explorer Adventure Journey`,
          description: `Enjoy a guided walking expedition and premium meals scheduled for this day of the ${theme.name}.`
        }
      });
    }

    // Gallery
    for (let o = 1; o <= 3; o++) {
      await prisma.packageGallery.create({
        data: {
          packageId: pkg.id,
          url: `/images/packages/pkg_${i}_img_${o}.jpg`,
          isCover: o === 1,
          order: o
        }
      });
    }

    // Inclusions
    await prisma.packageInclusion.create({ data: { packageId: pkg.id, content: 'Sightseeing tickets and guided walks' } });
    await prisma.packageInclusion.create({ data: { packageId: pkg.id, content: 'All transfers via luxury air-conditioned coaches' } });

    // Exclusions
    await prisma.packageExclusion.create({ data: { packageId: pkg.id, content: 'Personal expenses and laundry shopping' } });
    await prisma.packageExclusion.create({ data: { packageId: pkg.id, content: 'International flights unless specified' } });

    // Departure Availability
    const availCount = 3 + (i % 3);
    for (let d = 0; d < availCount; d++) {
      let bookingStatus: BookingStatus = BookingStatus.OPEN;
      if (d === 0 && i % 5 === 0) bookingStatus = BookingStatus.FULL;
      if (d === 1 && i % 6 === 0) bookingStatus = BookingStatus.CLOSED;

      await prisma.packageAvailability.create({
        data: {
          packageId: pkg.id,
          availableFrom: new Date(2026, 8 + d, 10 + (i * 2)),
          availableUntil: new Date(2026, 8 + d, 15 + (i * 2)),
          seatsAvailable: bookingStatus === BookingStatus.FULL ? 0 : 25 - (d * 5),
          bookingStatus: bookingStatus
        }
      });
    }

    packages.push(pkg);
  }

  // ====================================================
  // 4. SEED BOOKINGS, TRAVELLERS & PAYMENTS
  // ====================================================
  console.log('Seeding 20 bookings and travelers...');
  const bookings: any[] = [];

  for (let i = 0; i < 20; i++) {
    const customer = customers[i];
    const pkg = packages[i % 15];

    let state: BookingState = BookingState.CONFIRMED;
    if (i < 2) state = BookingState.PENDING_PAYMENT;
    else if (i >= 2 && i < 17) state = BookingState.CONFIRMED;
    else if (i === 17) state = BookingState.CANCELLED;
    else state = BookingState.COMPLETED;

    let paymentStatus: PaymentStatus = PaymentStatus.PENDING;
    if (state === BookingState.CONFIRMED || state === BookingState.COMPLETED) {
      paymentStatus = PaymentStatus.PAID;
    } else if (state === BookingState.CANCELLED) {
      paymentStatus = PaymentStatus.CANCELLED;
    }

    const b2bAgent = customer.customerProfile.agentId ? b2bPartners[i % 5] : null;
    const bNumber = `BKG-${2026}-${String(100 + i)}`;

    const booking = await prisma.booking.create({
      data: {
        bookingNumber: bNumber,
        packageId: pkg.id,
        customerId: customer.id,
        bookingDate: new Date(2026, 6, 1 + i),
        travelDate: new Date(2026, 8, 10 + i),
        adultCount: 1 + (i % 2),
        childCount: i % 3 === 0 ? 1 : 0,
        status: state,
        paymentStatus: paymentStatus,
        notes: `Demo reservation booking notes for code ${bNumber}.`,
        agentId: b2bAgent ? b2bAgent.id : null
      }
    });

    const adultCost = 850 + (i * 20);
    const childCost = 300;
    const taxes = 50;
    const packageTotal = (booking.adultCount * adultCost) + (booking.childCount * childCost);
    const grandTotal = packageTotal + taxes;

    await prisma.bookingPrice.create({
      data: {
        bookingId: booking.id,
        packageTotal: packageTotal,
        adultCost: adultCost,
        childCost: childCost,
        infantCost: 0,
        taxes: taxes,
        discounts: 0,
        grandTotal: grandTotal
      }
    });

    await prisma.bookingHistory.create({
      data: {
        bookingId: booking.id,
        status: state,
        paymentStatus: paymentStatus,
        action: 'BOOKING_INITIALIZED',
        notes: `Reservation created successfully. Status: ${state}`
      }
    });

    const travCount = 1 + (i % 2);
    for (let t = 0; t < travCount; t++) {
      await prisma.bookingTraveller.create({
        data: {
          bookingId: booking.id,
          fullName: `Traveller ${customer.email.split('@')[0]} ${t + 1}`,
          dateOfBirth: new Date(1990 - (t * 5), i % 12, 15),
          gender: t % 2 === 0 ? 'MALE' : 'FEMALE',
          passportNumber: `PAS-${String(100000 + i * 2 + t)}`,
          nationality: countries[i % 10].name,
          contactNumber: `+1-555-099-${t}`,
          email: `traveller_${i}_${t}@example.com`
        }
      });
    }

    let pStatus: PaymentStatus = PaymentStatus.PENDING;
    if (state === BookingState.CONFIRMED || state === BookingState.COMPLETED) {
      pStatus = PaymentStatus.PAID;
    } else if (state === BookingState.CANCELLED) {
      pStatus = PaymentStatus.CANCELLED;
    } else if (i === 0 || i === 1) {
      pStatus = PaymentStatus.FAILED;
    }

    const transaction = await prisma.paymentTransaction.create({
      data: {
        bookingId: booking.id,
        transactionRef: `TXN-REF-${10000 + i}`,
        gatewayRef: pStatus === PaymentStatus.PAID ? `GAT-REF-${20000 + i}` : null,
        amount: grandTotal,
        currency: 'USD',
        paymentMethod: b2bAgent ? 'B2B_CREDIT' : 'CREDIT_CARD',
        status: pStatus
      }
    });

    await prisma.paymentLog.create({
      data: {
        transactionId: transaction.id,
        bookingId: booking.id,
        action: 'PAYMENT_STATE_LOG',
        level: pStatus === PaymentStatus.FAILED ? 'ERROR' : 'INFO',
        message: `Transaction state updated to ${pStatus}.`
      }
    });

    bookings.push({ ...booking, grandTotal, b2bAgent });
  }

  // ====================================================
  // 5. SEED MEMBERSHIPS
  // ====================================================
  console.log('Seeding 15 membership cards...');
  const memberships: any[] = [];
  const paidBookings = bookings.filter(b => b.paymentStatus === PaymentStatus.PAID);
  
  for (let i = 0; i < 15; i++) {
    const booking = paidBookings[i];
    
    let mStatus: MembershipStatus = MembershipStatus.ACTIVE;
    if (i >= 10 && i < 13) mStatus = MembershipStatus.EXPIRED;
    else if (i >= 13) mStatus = MembershipStatus.SUSPENDED;

    const mNum = `MEM-CARD-${String(80000 + i)}`;
    const membership = await prisma.membership.create({
      data: {
        membershipNumber: mNum,
        customerId: booking.customerId,
        bookingId: booking.id,
        packageId: booking.packageId,
        qrCode: `qr-payload-code-mem-${mNum}`,
        status: mStatus,
        issueDate: new Date(2026, 0, 15),
        expiryDate: mStatus === MembershipStatus.EXPIRED ? new Date(2026, 3, 15) : new Date(2027, 0, 15)
      }
    });

    await prisma.membershipHistory.create({
      data: {
        membershipId: membership.id,
        status: mStatus,
        action: 'CARD_CREATED',
        notes: `Affiliate tier created with state: ${mStatus}`
      }
    });

    memberships.push(membership);
  }

  // ====================================================
  // 6. MERCHANT REDEMPTIONS & COMMISSIONS
  // ====================================================
  console.log('Seeding 20 merchant redemptions and commissions...');
  
  for (let i = 0; i < 20; i++) {
    const mshp = memberships[i % 15];
    const merchant = merchants[i % 5];
    
    const bill = 100 + (i * 20);
    const discVal = i % 2 === 0 ? 15 : 25;
    const discAmt = (bill * discVal) / 100;
    const final = bill - discAmt;

    const redemption = await prisma.merchantRedemption.create({
      data: {
        membershipId: mshp.id,
        merchantId: merchant.id,
        redeemedById: mshp.customerId,
        billAmount: bill,
        discountType: 'PERCENTAGE',
        discountValue: discVal,
        discountAmount: discAmt,
        finalAmount: final,
        notes: `Scanned at counter ${i % 2 === 0 ? 'A' : 'B'} for coupon discount.`
      }
    });

    await prisma.qRScanLog.create({
      data: {
        membershipId: mshp.id,
        status: 'SUCCESS',
        notes: `Redemption scan verified at counter by cashiers.`
      }
    });

    const commAmt = (final * 10) / 100;
    await prisma.merchantCommission.create({
      data: {
        redemptionId: redemption.id,
        merchantId: merchant.id,
        rate: 10.00,
        amount: commAmt,
        status: i % 3 === 0 ? 'PAID' : 'PENDING'
      }
    });
  }

  // ====================================================
  // 7. B2B LEGER - COMMISSIONS & SETTLEMENTS
  // ====================================================
  console.log('Seeding B2B agent commission ledger splits and settlements...');
  
  const b2bBookingsList = bookings.filter(b => b.b2bAgent !== null);
  const agentCommissions: any[] = [];

  for (let i = 0; i < 15; i++) {
    const booking = b2bBookingsList[i % b2bBookingsList.length];
    const commAmt = (Number(booking.grandTotal) * 12) / 100;

    let status = 'PENDING';
    if (i < 5) status = 'PENDING';
    else if (i >= 5 && i < 10) status = 'APPROVED';
    else status = 'PAID';

    const commission = await prisma.agentCommission.create({
      data: {
        bookingId: booking.id,
        agentId: booking.b2bAgent.id,
        rate: 12.00,
        amount: commAmt,
        status: status,
        calculationType: 'PERCENTAGE',
        notes: 'Corporate reseller commission distribution.'
      }
    });
    agentCommissions.push(commission);
  }

  for (let i = 0; i < 5; i++) {
    const agent = b2bPartners[i];
    
    const approvedComms = agentCommissions.filter(c => c.agentId === agent.id);
    const sum = approvedComms.reduce((acc, c) => acc + Number(c.amount), 0);
    const settlementStatus = i < 3 ? 'PAID' : 'PENDING';

    const settlement = await prisma.commissionSettlement.create({
      data: {
        agentId: agent.id,
        settlementNumber: `STL-2026-00${i + 1}`,
        totalAmount: sum > 0 ? sum : 1200 + (i * 200),
        paymentMethod: 'BANK_TRANSFER',
        status: settlementStatus,
        notes: `Settlement statement wire finalized. Status: ${settlementStatus}`,
        processedAt: settlementStatus === 'PAID' ? new Date() : null
      }
    });

    if (approvedComms.length > 0) {
      for (const comm of approvedComms) {
        await prisma.agentCommission.update({
          where: { id: comm.id },
          data: { settlementId: settlement.id }
        });
      }
    }
  }

  // ====================================================
  // 8. LOGS, HEALTH & SYSTEM SETTINGS
  // ====================================================
  console.log('Seeding audit logs, health, backup files and global parameters...');
  
  const auditActions = [
    'USER_LOGIN', 'USER_LOGOUT', 'BOOKING_CREATED', 'BOOKING_UPDATED',
    'PAYMENT_SUCCESS', 'PAYMENT_FAILED', 'MEMBERSHIP_GENERATED', 'QR_CODE_SCANNED',
    'MERCHANT_REDEMPTION', 'GLOBAL_SETTINGS_UPDATED'
  ];

  for (let i = 0; i < 100; i++) {
    const action = auditActions[i % auditActions.length];
    await prisma.auditLog.create({
      data: {
        userId: superAdminUser.id,
        action: action,
        details: `Audit details logging active workspace trigger event parameter [idx:${i}]`,
        ipAddress: `192.168.1.${10 + (i % 20)}`
      }
    });
  }

  const settingsList = [
    { key: 'COMPANY_NAME', value: 'RAGAVIA Travel Solutions', category: 'GENERAL' },
    { key: 'COMPANY_LOGO', value: '/images/brand-logo.png', category: 'GENERAL' },
    { key: 'CURRENCY', value: 'USD', category: 'GENERAL' },
    { key: 'TIMEZONE', value: 'UTC', category: 'GENERAL' },
    { key: 'SMTP_HOST', value: 'smtp.ragavia.com', category: 'SMTP' },
    { key: 'SMTP_PORT', value: '587', category: 'SMTP' },
    { key: 'SMTP_USER', value: 'noreply@ragavia.com', category: 'SMTP' },
    { key: 'SMTP_PASS', value: 'secret-smtp-password', isSecret: true, category: 'SMTP' },
    { key: 'MEMBERSHIP_RULE_GOLD', value: 'Requires 5 package bookings or $5000 spent', category: 'MEMBERSHIP' },
    { key: 'BASE_COMMISSION_SPLIT', value: '10.00', category: 'COMMISSION' },
    { key: 'QR_EXPIRATION_MINUTES', value: '15', category: 'QR' }
  ];

  for (const s of settingsList) {
    await prisma.systemSetting.create({
      data: {
        key: s.key,
        value: s.value,
        isSecret: s.isSecret || false,
        category: s.category
      }
    });
  }

  const backupFiles = [
    'ragavia_snapshot_20260720.sql',
    'ragavia_snapshot_20260723.sql',
    'ragavia_snapshot_20260725.sql',
    'ragavia_snapshot_20260728.sql',
    'ragavia_snapshot_20260731.sql'
  ];

  for (let i = 0; i < 5; i++) {
    await prisma.backupLog.create({
      data: {
        filename: backupFiles[i],
        backupType: 'DATABASE_SQL',
        sizeBytes: 15485930 + (i * 1048576),
        status: 'SUCCESS'
      }
    });
  }

  console.log('Seeding Webhook logs for diagnostics...');
  for (let i = 0; i < 10; i++) {
    await prisma.paymentWebhook.create({
      data: {
        payload: {
          gatewayRef: `STRIPE-CHG-00${i}`,
          transactionRef: `TXN-REF-1000${i}`,
          amount: 1500,
          currency: 'USD',
          paymentMethod: 'CREDIT_CARD'
        },
        headers: { 'stripe-signature': 't=123,v1=abc' },
        status: i === 9 ? 'FAILED' : 'PROCESSED',
        errorMessage: i === 9 ? 'Gateway response signatures mismatch verification.' : null,
        processedAt: i === 9 ? null : new Date()
      }
    });
  }

  console.log('Seeding Chennai Heritage & Marina Experience package...');
  const chnCategory = await prisma.category.upsert({
    where: { slug: 'city-tour' },
    update: {},
    create: {
      name: 'City Tour',
      slug: 'city-tour',
      description: 'Explore beautiful cities, local cultures, and historical landmarks.',
      isActive: true,
      status: 'ACTIVE',
      coverImage: '/images/categories/city-tour.jpg'
    }
  });

  const chnCountry = await prisma.country.upsert({
    where: { name: 'India' },
    update: {},
    create: { name: 'India', code: 'IN', status: 'ACTIVE', isActive: true }
  });

  const chnState = await prisma.state.upsert({
    where: { name_countryId: { name: 'Tamil Nadu', countryId: chnCountry.id } },
    update: {},
    create: { name: 'Tamil Nadu', countryId: chnCountry.id, status: 'ACTIVE', isActive: true }
  });

  const chnCity = await prisma.city.upsert({
    where: { name_stateId: { name: 'Chennai', stateId: chnState.id } },
    update: {},
    create: { name: 'Chennai', countryId: chnCountry.id, stateId: chnState.id, status: 'ACTIVE', isActive: true }
  });

  const detailsJson = {
    overview: {
      introduction: "Welcome to Chennai, a sprawling coastal metropolis that serves as the proud custodian of South India’s rich artistic, cultural, and culinary heritage. Often referred to as the Gateway to the South, Chennai is a city where ancient Dravidian traditions seamlessly coexist with modern urban refinement. This premium travel experience is designed for discerning travelers who want to dive deep into Chennai's soul while enjoying top-tier comfort and expert local guidance.",
      whyVisit: "Explore centuries-old Dravidian architecture, walk along the historic sands of Marina Beach, visit majestic colonial fortresses, and sample mouthwatering culinary dishes. A private expert guide will show you Chennai's hidden treasures and local life, ensuring an unforgettable and personalized journey.",
      thingsToDo: "Visit Kapaleeshwarar Temple and San Thome Basilica, witness the sunset at Marina Beach, shop for premium Kanchipuram silk sarees in T. Nagar, explore British history at Fort St. George, and take a coastal day trip to the ancient UNESCO monuments of Mahabalipuram.",
      localCulture: "Chennai is the heart of classical Carnatic music and Bharatanatyam dance. The local culture is deeply rooted in hospitality, filter coffee rituals, and traditional Tamil heritage, making it a warm and welcoming destination for travelers worldwide.",
      climate: "Chennai has a tropical wet and dry climate. The best time to visit is during the cooler winter months from November to February, when temperatures are pleasant and humidity is lower.",
      emergencyContacts: "Local Support: +91 44 2827 0001 | Tourism Helpline: 1913 | Integrated Emergency Services: 112",
      travelTips: "Dress modestly when entering religious sites (shoulders and knees covered). Slip-on shoes are recommended since footwear must be removed outside temple shrines. Stay hydrated and carry sun protection during afternoon excursions.",
      safetyInfo: "Chennai is widely considered one of the safest major metropolitan cities in India. Nevertheless, we advise maintaining standard precautions with personal belongings in crowded market locations like T. Nagar.",
      longDescription: "Our signature 3-Day Chennai Heritage Tour offers an authentic, fully-guided immersion into South India's arts and history. From picking you up at the airport in a private AC vehicle to checking you into the luxurious Deluxe Rooms at The Residency, every details is designed for your ultimate relaxation and safety. Discover the historic colonial Fort Museum, EGmore's ancient bronze artifacts, and the spectacular coastal Shore Temple at Mahabalipuram, followed by local food tastings and filter coffee demonstrations.",
      quickFacts: "Duration: 3 Days | Group Size: Max 25 | Difficulty: Easy | Category: City Tour | Hotel: 4-Star Premium"
    },
    hotel: {
      name: "The Residency Chennai",
      type: "4 Star Hotel",
      roomType: "Deluxe Room",
      facilities: ["Free WiFi", "Swimming Pool", "Gym", "Restaurant", "Complimentary Breakfast", "Airport Transfer", "Room Service", "Parking"]
    },
    transport: {
      pickup: "Chennai International Airport (MAA)",
      drop: "Chennai International Airport (MAA)",
      type: "Private Air Conditioned Sedan/SUV"
    },
    meals: ["Breakfast", "Lunch", "Dinner"],
    pricing: {
      originalPrice: 280,
      discount: 10,
      adultPrice: 250,
      childPrice: 150,
      infantPrice: 0,
      taxes: "Included"
    },
    carryingList: [
      "Passport / Government ID",
      "Comfortable Walking Shoes",
      "Sunglasses",
      "Cap or Sun Hat",
      "Sunscreen Lotion",
      "Mobile Charger & Power Bank",
      "Camera with spare memory card",
      "Personal Medicines",
      "Light Cotton Clothes"
    ],
    inclusions: [
      "Airport Pickup & Drop-off in private AC vehicle",
      "2 Nights Accommodation at The Residency (Deluxe Room)",
      "Daily Buffet Breakfast, Lunch & Traditional Dinners",
      "Private AC Sedan or SUV with driver for all sightseeing",
      "Services of a professional local English-speaking Tour Guide",
      "All monument entry tickets and sightseeing fees",
      "Complimentary bottled drinking water during tours",
      "Comprehensive travel insurance cover",
      "All government taxes and local GST",
      "24/7 dedicated local customer support hotline"
    ],
    exclusions: [
      "International or domestic flight tickets",
      "Indian Visa charges",
      "Shopping and personal purchase expenses",
      "Personal expenses such as laundry, phone calls, etc.",
      "Alcoholic beverages and specialty drinks",
      "Camera and video camera fees at monuments",
      "Tips or gratuities for guide and driver",
      "Optional or additional activities not listed in the itinerary"
    ],
    policies: {
      cancellationPolicy: "30+ Days: 100% Refund | 15-29 Days: 75% Refund | 7-14 Days: 50% Refund | Less than 7 Days: No Refund",
      refundPolicy: "Approved refunds will be processed back to the original payment method within 5-7 business days.",
      bookingPolicy: "Bookings require full payment at the time of reservation. Standard credit limit rules apply for B2B resellers.",
      visaPolicy: "All international visitors require a valid passport (minimum 6 months validity) and an Indian E-Tourist Visa.",
      childPolicy: "Children aged 3-11 are charged the child rate. Infants under 3 are free of charge.",
      seniorPolicy: "No restriction. Ground support and wheelchair availability can be arranged at monuments upon request."
    },
    membershipBenefits: [
      "20% Discount on A-la-carte dining at The Residency restaurants",
      "15% Discount on laundry services and spa treatments at the hotel",
      "Exclusive shopping vouchers for Kanchipuram silk stores in T. Nagar",
      "Complimentary welcome drink and sweet platter on arrival at hotel",
      "Access to premium airport transfers and priority checkout",
      "Free entry upgrade and VIP access at DakshinaChitra cultural museum"
    ],
    faqs: [
      { q: "Is the tour guide private?", a: "Yes, you will have a private English-speaking tour guide for all monument sightseeing and market walks." },
      { q: "Are vegetarian food options available?", a: "Yes, traditional South Indian vegetarian meals (such as pure veg thalis, dosas, and idlis) are widely available and can be requested." },
      { q: "What is the dress code for temples?", a: "Visitors must wear modest clothes. Men should wear trousers or traditional dhotis, and women should wear long skirts, pants, or traditional Indian wear." },
      { q: "Is this package suitable for seniors?", a: "Yes, the walking is moderate and at a relaxed pace, with private AC transport directly between spots." },
      { q: "Can we book extra nights at the hotel?", a: "Yes, you can request additional nights at The Residency during booking at a special discounted rate." },
      { q: "What transport is used for the trip?", a: "We use a modern private air-conditioned sedan for couples/solo travelers, or a premium SUV/minivan for family groups." },
      { q: "Is travel insurance mandatory?", a: "While not mandatory for booking, standard travel insurance is fully included in the package for your safety." },
      { q: "Are custom pickup timings supported?", a: "Yes, we monitor your flight status and arrange airport pickup exactly when you land, day or night." },
      { q: "Is tips for the driver and guide included?", a: "Tips are not included in the package price and are completely at your discretion. Standard tipping is appreciated." },
      { q: "Can B2B agents book using their credit limits?", a: "Yes, registered B2B reseller partners can instantly book this package using their pre-allocated credit limits." }
    ],
    reviews: [
      { name: "Robert Davies", country: "United Kingdom", rating: 5, review: "A flawless heritage experience. The Residency Chennai was extremely comfortable, and the private tour of Mahabalipuram was the absolute highlight of our India trip.", travelDate: "2026-09-15" },
      { name: "Meera Nair", country: "India", rating: 5, review: "Excellent itinerary. Savoring authentic filter coffee in Mylapore and watching the sunset at Marina Beach brought back beautiful memories.", travelDate: "2026-10-02" },
      { name: "Kenji Sato", country: "Japan", rating: 4, review: "Very organized. Our guide was extremely knowledgeable about Dravidian history. The shopping at T Nagar was highly active.", travelDate: "2026-10-18" },
      { name: "Sarah Miller", country: "USA", rating: 5, review: "Loved every minute! The Shore Temple at Mahabalipuram was breathtaking, and DakshinaChitra is a must-visit for cultural enthusiasts.", travelDate: "2026-11-05" },
      { name: "Michael Chang", country: "Singapore", rating: 5, review: "Outstanding service. The airport transfers were prompt, and the private car was clean and comfortable. Fully recommend RAGAVIA.", travelDate: "2026-11-12" },
      { name: "Amelia Dupont", country: "France", rating: 4, review: "Great mix of history and culture. Kapaleeshwarar temple is magnificent. Savoring authentic Chettinad dinner was a fantastic experience.", travelDate: "2026-12-01" },
      { name: "Daniel Koch", country: "Germany", rating: 5, review: "Superb organization. The reservation process took less than a minute. Our guide made Fort St. George's history come alive.", travelDate: "2026-12-14" },
      { name: "Elena Petrova", country: "Russia", rating: 4, review: "Very good city tour. Marina beach is massive. Deluxe room at the hotel was excellent and clean.", travelDate: "2026-12-28" },
      { name: "Aisha Al-Mansoor", country: "UAE", rating: 5, review: "A luxurious and comfortable experience. Perfect pacing for families, and the food options were exquisite.", travelDate: "2027-01-10" },
      { name: "David Wilson", country: "Australia", rating: 5, review: "Professional guide, clean transport, and high-quality hotels. Five stars to RAGAVIA team for this Chennai heritage package.", travelDate: "2027-01-22" }
    ],
    recommendations: ["RAG-1003", "RAG-1004", "RAG-1012", "RAG-1001", "RAG-1006"]
  };

  const chnDestination = await prisma.destination.upsert({
    where: { slug: 'chennai' },
    update: { details: detailsJson },
    create: {
      name: 'Chennai',
      slug: 'chennai',
      shortDescription: 'Embark on a premium journey through Chennai, the cultural capital of South India, highlighting heritage, beaches, and temples.',
      coverImage: '/uploads/packages/rag-chn-001/media-1785590161334-3719.jpg',
      countryId: chnCountry.id,
      stateId: chnState.id,
      cityId: chnCity.id,
      isActive: true,
      details: detailsJson
    }
  });

  const chnPkg = await prisma.package.create({
    data: {
      name: "Chennai Heritage & Marina Experience",
      code: "CHE-MAA-001",
      categoryId: chnCategory.id,
      destinationId: chnDestination.id,
      durationDays: 3,
      durationNights: 2,
      description: "Discover the cultural capital of South India on this premium 3-day guided package. Marvel at Dravidian history, visit ancient temples, relax at Marina Beach, and explore the ancient UNESCO monuments of Mahabalipuram.",
      departureLocation: "Chennai International Airport (MAA)",
      arrivalLocation: "Chennai International Airport (MAA)",
      transportation: "Private Air Conditioned Sedan / SUV",
      accommodation: "The Residency Chennai (4-Star Deluxe Room)",
      mealPlan: "Daily Breakfast, Lunch, and Dinner Included",
      importantNotes: "Wear modest clothing for temple entry. Slippers or slip-on shoes are recommended. Standard photo passes are required at certain sites.",
      packageType: PackageType.OWN,
      isFeatured: true,
      status: PackageStatus.PUBLISHED,
      isActive: true
    }
  });

  await prisma.packagePricing.create({
    data: {
      packageId: chnPkg.id,
      adultPrice: 280.00,
      childPrice: 150.00,
      infantPrice: 0.00,
      currency: "USD",
      discountPrice: 250.00,
      tax: 0.00
    }
  });

  const chnItinerary = [
    { day: 1, title: "Arrival, Historic Temples, Basilica & Marina Beach Sunset", description: "Your private chauffeur will greet you at Chennai International Airport. After a seamless transfer, check into your Deluxe Room at The Residency Chennai. In the afternoon, start your exploration with Mylapore's Kapaleeshwarar Temple, a magnificent 7th-century Dravidian shrine. Next, visit the neo-Gothic San Thome Basilica, built over the tomb of St. Thomas. Conclude your day with a relaxing sunset walk on the golden sands of Marina Beach, followed by an authentic traditional Tamil welcome dinner at a premium restaurant." },
    { day: 2, title: "Colonial History, Egmore Chola Bronzes & T. Nagar Silk Shopping", description: "Savor a delicious breakfast at the hotel. Today's tour begins at Fort St. George, established in 1640. Walk through the Fort Museum and St. Mary's Church, the oldest Anglican church in Asia. Head to the Government Museum in Egmore to admire the world's finest collection of Chola bronze sculptures. After a curated South Indian lunch, enjoy a shopping excursion in T. Nagar, famous for authentic Kanchipuram silk sarees and jewelry. Unwind with an evening breeze at Besant Nagar Beach before a delightful dinner." },
    { day: 3, title: "UNESCO Heritage of Mahabalipuram, DakshinaChitra & Departure", description: "Enjoy breakfast at the hotel, check out, and drive along the scenic East Coast Road. Arrive at the ancient port city of Mahabalipuram, a UNESCO World Heritage site. Explore the iconic Shore Temple, the monolithic Five Rathas, and the majestic bas-relief of Arjuna's Penance. Next, visit DakshinaChitra, a living museum demonstrating traditional architecture, lifestyle, and crafts of the South Indian states. After a traditional lunch, transfer directly to Chennai International Airport for your departure flight." }
  ];

  for (const day of chnItinerary) {
    await prisma.packageItinerary.create({
      data: { packageId: chnPkg.id, day: day.day, title: day.title, description: day.description }
    });
  }

  const chnInclusions = [
    "Airport Pickup & Drop in private AC vehicle",
    "2 Nights Accommodation at The Residency Chennai (Deluxe Room)",
    "Complimentary Daily Breakfast, Lunch & Dinner",
    "Private AC Sedan/SUV for all transfers and sightseeing",
    "Professional local English-speaking Tour Guide",
    "Entry Tickets to all listed monuments and museums",
    "Complimentary drinking water bottles during tours",
    "Travel Insurance covered in the package",
    "All government taxes and local GST",
    "24/7 dedicated local customer support hotline"
  ];

  for (const inc of chnInclusions) {
    await prisma.packageInclusion.create({
      data: { packageId: chnPkg.id, content: inc }
    });
  }

  const chnExclusions = [
    "Flight tickets to and from Chennai",
    "Indian Visa charges",
    "Shopping and personal purchases",
    "Personal expenses (laundry, calls, mini-bar, etc.)",
    "Alcoholic beverages and optional snacks",
    "Monuments camera and video shooting fees",
    "Tips or gratuities for the driver and guide",
    "Optional activities not specified in the itinerary"
  ];

  for (const exc of chnExclusions) {
    await prisma.packageExclusion.create({
      data: { packageId: chnPkg.id, content: exc }
    });
  }

  const chnGallery = [
    { url: "/uploads/packages/rag-chn-001/media-1785590161334-3719.jpg", isCover: true, order: 1 },
    { url: "/uploads/packages/rag-chn-001/media-1785590171039-9867.jpg", isCover: false, order: 2 },
    { url: "/uploads/packages/rag-chn-001/media-1785589015970-7099.jpg", isCover: false, order: 3 },
    { url: "/uploads/packages/rag-chn-001/media-1785589350275-7906.jpg", isCover: false, order: 4 },
    { url: "/uploads/packages/rag-chn-001/media-1785589374749-8945.jpg", isCover: false, order: 5 },
    { url: "/uploads/packages/rag-chn-001/media-1785589584200-2746.jpg", isCover: false, order: 6 },
    { url: "/uploads/packages/rag-chn-001/media-1785589658872-8850.jpg", isCover: false, order: 7 }
  ];

  for (const img of chnGallery) {
    await prisma.packageGallery.create({
      data: { packageId: chnPkg.id, url: img.url, isCover: img.isCover, order: img.order }
    });
  }

  const chnBaseDate = new Date(2026, 8, 10);
  for (let i = 0; i < 10; i++) {
    const departureStart = new Date(chnBaseDate.getTime() + (i * 12 * 24 * 60 * 60 * 1000));
    const departureEnd = new Date(departureStart.getTime() + (2 * 24 * 60 * 60 * 1000));
    const isFull = (i === 3 || i === 7);
    const seatsAvail = isFull ? 0 : (20 - (i % 3));

    await prisma.packageAvailability.create({
      data: {
        packageId: chnPkg.id,
        availableFrom: departureStart,
        availableUntil: departureEnd,
        seatsAvailable: seatsAvail,
        bookingStatus: isFull ? BookingStatus.FULL : BookingStatus.OPEN
      }
    });
  }

  console.log('Database Seeder completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
