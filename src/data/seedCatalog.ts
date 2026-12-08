import type {
  Dispute,
  ManagementRequest,
  Order,
  Payout,
  Product,
  Review,
  Shop,
  UserProfile,
} from '../types/marketplace';

export const HERO_IMAGE_URL = '/src/assets/images/hero_direct_atelier_1796660527271.jpg';

export const PRODUCT_IMAGE_PRESETS = [
  {
    label: 'Studio Headphones',
    url: '/src/assets/images/prod_audio_headphones_1796660527176.jpg',
  },
  {
    label: 'Espresso Machine',
    url: '/src/assets/images/prod_espresso_maker_1796660529525.jpg',
  },
  {
    label: 'Ergonomic Task Chair',
    url: '/src/assets/images/prod_ergonomic_chair_1796660528821.jpg',
  },
  {
    label: 'CNC Mechanical Keyboard',
    url: '/src/assets/images/prod_mechanical_keyboard_1796660528598.jpg',
  },
  {
    label: 'Architectural Desk Lamp',
    url: '/src/assets/images/prod_smart_lamp_1796660529671.jpg',
  },
];

export interface DummyAccountRecord {
  email: string;
  password: string;
  profile: UserProfile;
}

export const DUMMY_ACCOUNTS: DummyAccountRecord[] = [
  {
    email: 'user1@apex.create',
    password: 'user1',
    profile: {
      uid: 'apex_user_1',
      displayName: 'User One',
      email: 'user1@apex.create',
      role: 'buyer',
      phone: '+91 98201 10001',
      defaultAddress: '101 Apex Residency, Pune 411001',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    },
  },
  {
    email: 'user2@apex.create',
    password: 'user2',
    profile: {
      uid: 'apex_user_2',
      displayName: 'User Two',
      email: 'user2@apex.create',
      role: 'buyer',
      phone: '+91 98201 10002',
      defaultAddress: '202 Apex Heights, Mumbai 400001',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    },
  },
  {
    email: 'seller1@apex.create',
    password: 'seller1',
    profile: {
      uid: 'apex_seller_1',
      displayName: 'Seller One',
      email: 'seller1@apex.create',
      role: 'seller',
      phone: '+91 98111 20001',
      defaultAddress: 'Plot 12, Industrial Estate, Bengaluru 560001',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    },
  },
  {
    email: 'seller2@apex.create',
    password: 'seller2',
    profile: {
      uid: 'apex_seller_2',
      displayName: 'Seller Two',
      email: 'seller2@apex.create',
      role: 'seller',
      phone: '+91 98111 20002',
      defaultAddress: 'Unit 8, MIDC Tech Park, Pune 411014',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    },
  },
];

// Starter shop records for the 2 dummy seller accounts so they can immediately list their own products
export const SEED_SHOPS: Shop[] = [
  {
    id: 'shop_apex_seller_1',
    ownerId: 'apex_seller_1',
    name: 'Apex Seller 1 Store',
    sellerType: 'Manufacturer',
    city: 'Bengaluru',
    country: 'India',
    description: 'Direct seller shop operated by seller1@apex.create on A-to-Z.',
    returnPolicyDays: 30,
    ratingAvg: 5.0,
    ratingCount: 0,
    status: 'active',
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 'shop_apex_seller_2',
    ownerId: 'apex_seller_2',
    name: 'Apex Seller 2 Store',
    sellerType: 'Factory Direct',
    city: 'Pune',
    country: 'India',
    description: 'Direct seller shop operated by seller2@apex.create on A-to-Z.',
    returnPolicyDays: 30,
    ratingAvg: 5.0,
    ratingCount: 0,
    status: 'active',
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  },
];

export const LEGACY_DUMMY_PRODUCT_IDS = new Set([
  'prod_axis_m1',
  'prod_moderne_g1',
  'prod_nordform_chair',
  'prod_veltro_k75',
  'prod_nordform_lamp',
  'prod_veltro_studio_kit',
]);

export const LEGACY_DUMMY_SHOP_IDS = new Set([
  'shop_veltro_acoustics',
  'shop_moderne_thermal',
  'shop_nordform_industrial',
]);

// All dummy products, orders, reviews, disputes, payouts, and requests cleared
export const SEED_PRODUCTS: Product[] = [];
export const SEED_REVIEWS: Review[] = [];
export const SEED_ORDERS: Order[] = [];
export const SEED_DISPUTES: Dispute[] = [];
export const SEED_PAYOUTS: Payout[] = [];
export const SEED_MANAGEMENT_REQUESTS: ManagementRequest[] = [];
