// Core RBAC definitions
export enum UserRoleType {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  CUSTOMER = 'CUSTOMER',
  MERCHANT_OWNER = 'MERCHANT_OWNER',
  MERCHANT_STAFF = 'MERCHANT_STAFF',
  B2B_PARTNER = 'B2B_PARTNER'
}

export enum PermissionType {
  // User Management
  MANAGE_USERS = 'MANAGE_USERS',
  VIEW_USERS = 'VIEW_USERS',
  
  // Package Management
  MANAGE_PACKAGES = 'MANAGE_PACKAGES',
  VIEW_PACKAGES = 'VIEW_PACKAGES',
  
  // Booking Management
  MANAGE_BOOKINGS = 'MANAGE_BOOKINGS',
  CREATE_BOOKINGS = 'CREATE_BOOKINGS',
  VIEW_BOOKINGS = 'VIEW_BOOKINGS',
  
  // Merchant & QR Scan
  MANAGE_MERCHANTS = 'MANAGE_MERCHANTS',
  SCAN_QR = 'SCAN_QR',
  
  // Discount & Commission Engines
  MANAGE_DISCOUNTS = 'MANAGE_DISCOUNTS',
  MANAGE_COMMISSIONS = 'MANAGE_COMMISSIONS',
  
  // Reporting & Audit
  VIEW_REPORTS = 'VIEW_REPORTS',
  VIEW_AUDIT_LOGS = 'VIEW_AUDIT_LOGS',
  
  // Settings
  MANAGE_SETTINGS = 'MANAGE_SETTINGS'
}

// User Identity interface
export interface UserSessionPayload {
  userId: string;
  email: string;
  roles: string[];
  permissions: string[];
}

export interface AccessTokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

// Customer Profile interfaces
export interface CustomerProfile {
  id: string;
  userId: string;
  phoneNumber?: string;
  membershipNumber?: string;
  membershipTier?: string;
  isActive: boolean;
}

// Merchant Profile interfaces
export interface MerchantProfile {
  id: string;
  userId: string;
  businessName: string;
  businessRegNumber?: string;
  merchantType: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

// B2B Partner Profile interfaces
export interface B2BProfile {
  id: string;
  userId: string;
  companyName: string;
  companyRegNumber?: string;
  creditLimit: number;
  creditBalance: number;
  status: 'ACTIVE' | 'SUSPENDED';
}

// Category interfaces
export interface Category {
  id: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  coverImage?: string | null;
  status: string;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
  deletedAt?: Date | string | null;
}

// Destination, Country, and City interfaces
export interface Country {
  id: string;
  name: string;
  code?: string | null;
  coverImage?: string | null;
  status: string;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface City {
  id: string;
  name: string;
  stateRegion?: string | null;
  countryId: string;
  createdAt: Date | string;
  updatedAt: Date | string;
  country?: Country;
}

export interface Destination {
  id: string;
  name: string;
  description?: string | null;
  countryId: string;
  cityId?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  country?: Country;
  city?: City | null;
}

// Package Specific interfaces & enums
export enum PackageType {
  OWN = 'OWN',
  PARTNER = 'PARTNER'
}

export enum PackageStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED'
}

export enum BookingStatus {
  OPEN = 'OPEN',
  CLOSED = 'CLOSED',
  FULL = 'FULL'
}

export interface PackagePricing {
  id: string;
  packageId: string;
  adultPrice: number;
  childPrice: number;
  infantPrice: number;
  currency: string;
  offerPrice?: number | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface PackageAvailability {
  id: string;
  packageId: string;
  availableFrom: Date | string;
  availableUntil: Date | string;
  seatsAvailable: number;
  bookingStatus: BookingStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface PackageImage {
  id: string;
  packageId: string;
  url: string;
  isCover: boolean;
  order: number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface TravelPackage {
  id: string;
  name: string;
  code: string;
  categoryId: string;
  destinationId: string;
  durationDays: number;
  durationNights: number;
  description: string;
  highlights?: string | null;
  inclusions?: string | null;
  exclusions?: string | null;
  termsAndConditions?: string | null;
  cancellationPolicy?: string | null;
  packageType: PackageType;
  isFeatured: boolean;
  isActive: boolean;
  status: PackageStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
  deletedAt?: Date | string | null;
  category?: Category;
  destination?: Destination;
  pricing?: PackagePricing | null;
  availability?: PackageAvailability[];
  images?: PackageImage[];
}

export enum BookingState {
  DRAFT = 'DRAFT',
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED'
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED'
}

export interface BookingTraveller {
  id?: string;
  bookingId?: string;
  fullName: string;
  dateOfBirth: string | Date;
  gender: string;
  passportNumber?: string | null;
  nationality?: string | null;
  contactNumber?: string | null;
  email?: string | null;
}

export interface BookingPrice {
  id?: string;
  bookingId?: string;
  packageTotal: number;
  adultCost: number;
  childCost: number;
  infantCost: number;
  taxes: number;
  discounts: number;
  grandTotal: number;
}

export interface BookingHistory {
  id?: string;
  bookingId?: string;
  status: BookingState;
  paymentStatus: PaymentStatus;
  action: string;
  notes?: string | null;
  performedById?: string | null;
  createdAt?: string | Date;
}

export interface Booking {
  id: string;
  bookingNumber: string;
  packageId: string;
  customerId: string;
  bookingDate: string | Date;
  travelDate: string | Date;
  adultCount: number;
  childCount: number;
  infantCount: number;
  status: BookingState;
  paymentStatus: PaymentStatus;
  notes?: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  package?: TravelPackage;
  travellers?: BookingTraveller[];
  price?: BookingPrice | null;
  history?: BookingHistory[];
  membership?: Membership | null;
}

export enum MembershipStatus {
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
  SUSPENDED = 'SUSPENDED',
  CANCELLED = 'CANCELLED'
}

export interface Membership {
  id: string;
  membershipNumber: string;
  customerId: string;
  bookingId: string;
  packageId: string;
  qrCode: string;
  status: MembershipStatus;
  issueDate: string | Date;
  expiryDate: string | Date;
  createdAt: string | Date;
  updatedAt: string | Date;
  deletedAt?: string | Date | null;
  customer?: any;
  booking?: Booking;
  package?: TravelPackage;
}

export interface MembershipHistory {
  id: string;
  membershipId: string;
  status: MembershipStatus;
  action: string;
  notes?: string | null;
  performedById?: string | null;
  createdAt: string | Date;
}

export interface QRScanLog {
  id: string;
  membershipId: string;
  scannedById?: string | null;
  scanTime: string | Date;
  status: string;
  notes?: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface MerchantRedemption {
  id: string;
  membershipId: string;
  merchantId: string;
  redeemedById: string;
  billAmount: number;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  discountAmount: number;
  finalAmount: number;
  notes?: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  deletedAt?: string | Date | null;
  membership?: Membership;
  merchant?: any;
  redeemedBy?: any;
  commission?: MerchantCommission;
}

export interface MerchantCommission {
  id: string;
  redemptionId: string;
  merchantId: string;
  rate: number;
  amount: number;
  status: 'PENDING' | 'PAID' | 'CANCELLED';
  createdAt: string | Date;
  updatedAt: string | Date;
  deletedAt?: string | Date | null;
  redemption?: MerchantRedemption;
  merchant?: any;
}

export interface AgentCommission {
  id: string;
  bookingId: string;
  agentId: string;
  rate: number;
  amount: number;
  status: 'PENDING' | 'APPROVED' | 'PAID';
  calculationType: 'PERCENTAGE' | 'FIXED_AMOUNT' | 'PROMOTIONAL';
  notes?: string | null;
  settlementId?: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  deletedAt?: string | Date | null;
  booking?: Booking;
  agent?: any;
  settlement?: CommissionSettlement;
}

export interface CommissionSettlement {
  id: string;
  agentId: string;
  settlementNumber: string;
  totalAmount: number;
  paymentMethod: string;
  status: 'PENDING' | 'PAID';
  notes?: string | null;
  processedAt?: string | Date | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  deletedAt?: string | Date | null;
  agent?: any;
  commissions?: AgentCommission[];
}

export interface AgentActivityLog {
  id: string;
  agentId: string;
  action: string;
  details?: string | null;
  createdAt: string | Date;
}


