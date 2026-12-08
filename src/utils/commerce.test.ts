import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  calculateNewShopRating,
  canAccessView,
  computeAdminMetrics,
  computeSellerMetrics,
  filterAndSortProducts,
  formatCurrency,
  getNextFulfillmentStatus,
  validateCheckoutForm,
  validateEmailPasswordLogin,
  validateManagementRequestForm,
  validateProductForm,
  validateProfileForm,
  validateRegistrationForm,
  validateShopForm,
} from './commerce';
import type { CartItem, Product } from '../types/marketplace';

const sampleProductA: Product = {
  id: 'prod_1',
  shopId: 'shop_1',
  sellerId: 'seller_1',
  shopName: 'Veltro Acoustics',
  shopRatingAvg: 4.9,
  title: 'Axis M1 Reference Headphones',
  sku: 'VLT-AXM1',
  category: 'Audio',
  description: 'Closed-back wireless reference studio headphones milled from anodized aluminum.',
  price: 220,
  compareAtPrice: 340,
  stock: 14,
  imageUrl: '/src/assets/images/prod_audio_headphones_1796660527176.jpg',
  specs: ['45mm beryllium drivers', '42-hour battery'],
  status: 'active',
  soldCount: 84,
  createdAt: '2026-11-01T10:00:00Z',
  updatedAt: '2026-11-01T10:00:00Z',
};

const sampleProductB: Product = {
  ...sampleProductA,
  id: 'prod_2',
  title: 'Moderne G1 Single-Group Espresso',
  sku: 'MDR-G1',
  category: 'Kitchen',
  price: 680,
  stock: 0,
  shopRatingAvg: 4.7,
  soldCount: 41,
};

test('calculateCartTotals applies shipping below ₹4,999 threshold and free shipping at or above threshold', () => {
  const belowItem: CartItem = {
    productId: 'prod_1',
    shopId: 'shop_1',
    sellerId: 'seller_1',
    shopName: 'Veltro Acoustics',
    title: 'Axis M1',
    unitPrice: 2000,
    quantity: 1,
    imageUrl: '',
    maxStock: 10,
  };
  const below = calculateCartTotals([belowItem]);
  assert.equal(below.subtotal, 2000);
  assert.equal(below.shippingFee, 149);
  assert.equal(below.totalAmount, 2149);
  assert.equal(below.freeShippingRemaining, 2999);

  const above = calculateCartTotals([{ ...belowItem, quantity: 3 }]);
  assert.equal(above.subtotal, 6000);
  assert.equal(above.shippingFee, 0);
  assert.equal(above.totalAmount, 6000);
  assert.equal(above.freeShippingRemaining, 0);
});

test('formatCurrency renders prices in Indian Rupees (₹)', () => {
  assert.equal(formatCurrency(14499), '₹14,499');
  assert.equal(formatCurrency(58999), '₹58,999');
});

test('calculateNewShopRating computes rounded average and increments review count', () => {
  const res = calculateNewShopRating(4.8, 10, 5);
  assert.equal(res.ratingCount, 11);
  assert.equal(res.ratingAvg, 4.8);

  const res2 = calculateNewShopRating(4.0, 1, 5);
  assert.equal(res2.ratingCount, 2);
  assert.equal(res2.ratingAvg, 4.5);
});

test('filterAndSortProducts filters by query, category, stock, and sorts cleanly', () => {
  const byCategory = filterAndSortProducts([sampleProductA, sampleProductB], {
    query: '',
    category: 'Kitchen',
    sortBy: 'featured',
    inStockOnly: false,
  });
  assert.equal(byCategory.length, 1);
  assert.equal(byCategory[0].id, 'prod_2');

  const inStockOnly = filterAndSortProducts([sampleProductA, sampleProductB], {
    query: '',
    category: 'All',
    sortBy: 'price_desc',
    inStockOnly: true,
  });
  assert.equal(inStockOnly.length, 1);
  assert.equal(inStockOnly[0].id, 'prod_1');
});

test('validateCheckoutForm enforces required shipping and payment method fields', () => {
  const invalid = validateCheckoutForm({
    fullName: 'A',
    phone: '123',
    address: '12',
    city: '',
    postalCode: '1',
    paymentMethod: 'card',
    cardNumber: '4242',
    cardExpiry: '15/28',
    cardCvc: '1',
  });
  assert.ok(invalid.fullName);
  assert.ok(invalid.phone);
  assert.ok(invalid.cardNumber);
  assert.ok(invalid.cardExpiry);
  assert.ok(invalid.cardCvc);

  const validCod = validateCheckoutForm({
    fullName: 'Maya Chen',
    phone: '4155550192',
    address: '742 Market Street Suite 400',
    city: 'San Francisco',
    postalCode: '94103',
    paymentMethod: 'cod',
  });
  assert.deepEqual(validCod, {});
});

test('validateProductForm and validateShopForm reject invalid boundaries', () => {
  const badProduct = validateProductForm({
    title: 'A',
    sku: 'X',
    category: 'Audio',
    price: '-10',
    compareAtPrice: '5',
    stock: '2.5',
    description: 'short',
    specsText: '1\n2\n3\n4\n5\n6\n7\n8\n9',
    imageUrl: '',
  });
  assert.ok(badProduct.title);
  assert.ok(badProduct.price);
  assert.ok(badProduct.stock);
  assert.ok(badProduct.specsText);

  const badShop = validateShopForm({
    name: 'A',
    sellerType: 'Manufacturer',
    city: '',
    country: '',
    description: 'Too short',
    returnPolicyDays: '120',
  });
  assert.ok(badShop.name);
  assert.ok(badShop.returnPolicyDays);
});

test('getNextFulfillmentStatus follows strict sequential order states', () => {
  assert.equal(getNextFulfillmentStatus('confirmed'), 'packed');
  assert.equal(getNextFulfillmentStatus('packed'), 'shipped');
  assert.equal(getNextFulfillmentStatus('shipped'), 'delivered');
  assert.equal(getNextFulfillmentStatus('delivered'), null);
  assert.equal(getNextFulfillmentStatus('disputed'), null);
});

test('computeSellerMetrics and computeAdminMetrics exclude refunded/cancelled orders from revenue', () => {
  const sellerMetrics = computeSellerMetrics(
    [
      {
        id: 'o1',
        orderNumber: 'KD-1001',
        buyerId: 'b1',
        buyerName: 'Buyer',
        sellerId: 's1',
        shopId: 'sh1',
        shopName: 'Shop',
        itemCount: 1,
        itemsSummary: 'Item',
        items: [],
        subtotal: 200,
        shippingFee: 18,
        platformFee: 8,
        totalAmount: 218,
        paymentMethod: 'card',
        paymentStatus: 'paid',
        shippingAddress: '123 Main St',
        shippingPhone: '5551234567',
        trackingCode: 'TRK-1',
        status: 'delivered',
        hasReviewed: false,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
      {
        id: 'o2',
        orderNumber: 'KD-1002',
        buyerId: 'b1',
        buyerName: 'Buyer',
        sellerId: 's1',
        shopId: 'sh1',
        shopName: 'Shop',
        itemCount: 1,
        itemsSummary: 'Item',
        items: [],
        subtotal: 100,
        shippingFee: 18,
        platformFee: 4,
        totalAmount: 118,
        paymentMethod: 'card',
        paymentStatus: 'refunded',
        shippingAddress: '123 Main St',
        shippingPhone: '5551234567',
        trackingCode: 'TRK-2',
        status: 'refunded',
        hasReviewed: false,
        createdAt: '2026-12-02T00:00:00Z',
        updatedAt: '2026-12-02T00:00:00Z',
      },
    ],
    [sampleProductA],
    []
  );
  assert.equal(sellerMetrics.grossRevenue, 200);
  assert.equal(sellerMetrics.netEarnings, 192);

  const adminMetrics = computeAdminMetrics([], [], [], []);
  assert.equal(adminMetrics.gmv, 0);
});

test('validateRegistrationForm requires name, phone, and address for buyers and shop details for sellers', () => {
  const buyerMissingAddr = validateRegistrationForm({
    displayName: 'Elena Rostova',
    role: 'buyer',
    phone: '',
    defaultAddress: '',
  });
  assert.ok(buyerMissingAddr.phone);
  assert.ok(buyerMissingAddr.defaultAddress);

  const buyerOk = validateRegistrationForm({
    displayName: 'Elena Rostova',
    role: 'buyer',
    phone: '4155550101',
    defaultAddress: '200 Market St, San Francisco',
  });
  assert.deepEqual(buyerOk, {});

  const sellerMissingShop = validateRegistrationForm({
    displayName: 'Elena Rostova',
    role: 'seller',
    phone: '4155550101',
    defaultAddress: '',
    shopName: '',
    shopCity: '',
    shopCountry: '',
  });
  assert.ok(sellerMissingShop.shopName);
  assert.ok(sellerMissingShop.shopCity);
  assert.ok(sellerMissingShop.shopCountry);

  const sellerOk = validateRegistrationForm({
    displayName: 'Elena Rostova',
    role: 'seller',
    phone: '4155550101',
    defaultAddress: '',
    shopName: 'A-to-Z Precision Lab',
    shopCity: 'Seattle',
    shopCountry: 'United States',
  });
  assert.deepEqual(sellerOk, {});
});

test('validateManagementRequestForm enforces full name, mobile number, and email', () => {
  const invalid = validateManagementRequestForm({
    fullName: 'R',
    mobileNo: '123',
    email: 'invalid-email',
    requestedRole: 'Operations Manager',
    note: '',
  });
  assert.ok(invalid.fullName);
  assert.ok(invalid.mobileNo);
  assert.ok(invalid.email);

  const valid = validateManagementRequestForm({
    fullName: 'Rohan Deshmukh',
    mobileNo: '+91 98201 44510',
    email: 'rohan.ops@atoz-mgmt.local',
    requestedRole: 'Operations Manager',
    note: 'Handling daily dispute reviews.',
  });
  assert.deepEqual(valid, {});
});

test('canAccessView strictly blocks guests and buyers from Seller Studio and Admin Console', () => {
  // Guest can only browse storefront and auth portals
  assert.equal(canAccessView('storefront', false, null), true);
  assert.equal(canAccessView('orders', false, null), false);
  assert.equal(canAccessView('seller', false, null), false);
  assert.equal(canAccessView('admin', false, null), false);

  // Buyer can access orders, but NEVER Seller Studio or Admin Console
  assert.equal(canAccessView('orders', true, 'buyer'), true);
  assert.equal(canAccessView('seller', true, 'buyer'), false);
  assert.equal(canAccessView('admin', true, 'buyer'), false);

  // Seller can access Seller Studio, but NEVER Admin Console
  assert.equal(canAccessView('seller', true, 'seller'), true);
  assert.equal(canAccessView('admin', true, 'seller'), false);

  // Management and Admin can access Admin Console
  assert.equal(canAccessView('admin', true, 'management'), true);
  assert.equal(canAccessView('admin', true, 'admin'), true);
});

test('validateProfileForm enforces displayName, phone, and address boundaries', () => {
  const invalid = validateProfileForm({
    displayName: 'A',
    role: 'buyer',
    phone: '123',
    defaultAddress: 'x'.repeat(305),
  });
  assert.ok(invalid.displayName);
  assert.ok(invalid.phone);
  assert.ok(invalid.defaultAddress);

  const valid = validateProfileForm({
    displayName: 'Jordan Rivera',
    role: 'seller',
    phone: '+1 415 555 0144',
    defaultAddress: '410 Townsend St, San Francisco',
  });
  assert.deepEqual(valid, {});
});

test('validateEmailPasswordLogin and email registration enforce valid email and passwords', () => {
  const badLogin = validateEmailPasswordLogin({ email: 'not-an-email', password: '' });
  assert.ok(badLogin.email);
  assert.ok(badLogin.password);

  const okDummyBuyer = validateEmailPasswordLogin({
    email: 'user1@apex.create',
    password: 'user1',
  });
  assert.deepEqual(okDummyBuyer, {});

  const okDummySeller = validateEmailPasswordLogin({
    email: 'seller1@apex.create',
    password: 'seller1',
  });
  assert.deepEqual(okDummySeller, {});

  const mismatchReg = validateRegistrationForm(
    {
      displayName: 'Riya Sharma',
      role: 'buyer',
      email: 'riya@example.com',
      password: 'password123',
      confirmPassword: 'differentPassword',
      phone: '+91 98201 44510',
      defaultAddress: 'Flat 402, Green Park Residency, Pune 411001',
    },
    'email'
  );
  assert.ok(mismatchReg.confirmPassword);

  const okEmailSellerReg = validateRegistrationForm(
    {
      displayName: 'Vikram Mehta',
      role: 'seller',
      email: 'ops@solis-audio.in',
      password: 'sellerPass99',
      confirmPassword: 'sellerPass99',
      phone: '+91 98111 22334',
      defaultAddress: '',
      shopName: 'Solis Audio India',
      shopCity: 'Bengaluru',
      shopCountry: 'India',
    },
    'email'
  );
  assert.deepEqual(okEmailSellerReg, {});
});



