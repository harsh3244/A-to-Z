import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  clampText,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  sanitizeId,
  testConnection,
} from '../lib/firebase';
import {
  DUMMY_ACCOUNTS,
  LEGACY_DUMMY_PRODUCT_IDS,
  LEGACY_DUMMY_SHOP_IDS,
  SEED_DISPUTES,
  SEED_MANAGEMENT_REQUESTS,
  SEED_ORDERS,
  SEED_PAYOUTS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
  SEED_SHOPS,
} from '../data/seedCatalog';
import {
  calculateCartTotals,
  calculateNewShopRating,
  getNextFulfillmentStatus,
  type CheckoutFormInput,
  type ManagementRequestFormInput,
  type ProductFormInput,
  type ProfileFormInput,
  type RegistrationFormInput,
  type ShopFormInput,
} from '../utils/commerce';
import { sanitizeImageUrl, sanitizeProductImages } from '../utils/imageUpload';
import type {
  CartItem,
  Dispute,
  DisputeReason,
  ManagementRequest,
  Order,
  Payout,
  PayoutStatus,
  Product,
  Review,
  Shop,
  UserProfile,
  UserRole,
} from '../types/marketplace';

const STORAGE_KEYS = {
  previewProfile: 'atoz_v2_preview_profile',
  shops: 'atoz_v2_shops',
  products: 'atoz_v2_products',
  cart: 'atoz_v2_cart',
  orders: 'atoz_v2_orders',
  reviews: 'atoz_v2_reviews',
  disputes: 'atoz_v2_disputes',
  payouts: 'atoz_v2_payouts',
  managementRequests: 'atoz_v2_management_requests',
} as const;

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function loadInitialShops(): Shop[] {
  const stored = readStorage<Shop[]>(STORAGE_KEYS.shops, SEED_SHOPS);
  const byId = new Map<string, Shop>();
  for (const s of SEED_SHOPS) byId.set(s.id, s);
  for (const s of stored) {
    if (!LEGACY_DUMMY_SHOP_IDS.has(s.id)) byId.set(s.id, s);
  }
  return Array.from(byId.values());
}

function isLegacyDummyProductId(id: string): boolean {
  if (LEGACY_DUMMY_PRODUCT_IDS.has(id)) return true;
  for (const prefix of LEGACY_DUMMY_PRODUCT_IDS) {
    if (id.startsWith(`${prefix}_`)) return true;
  }
  return false;
}

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function formatAuthError(err: unknown, fallback: string): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid email or password. Please check your credentials or create an account.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Password is too weak. Please choose at least 6 characters.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in Firebase Auth Console. Use Google Sign-In or enable Email/Password provider in Firebase.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many login attempts. Please wait a moment and try again.';
  }
  return err instanceof Error ? err.message : fallback;
}

interface NoticeBanner {
  id: number;
  tone: 'success' | 'error' | 'info';
  message: string;
}

export interface CartToastNotice {
  id: number;
  productId: string;
  title: string;
  imageUrl: string;
  unitPrice: number;
  quantityInCart: number;
}

export type ManagementLoginResult =
  | { status: 'approved'; request?: ManagementRequest }
  | { status: 'pending'; request: ManagementRequest }
  | { status: 'rejected'; request: ManagementRequest }
  | { status: 'not_found' };

interface MarketplaceContextValue {
  authReady: boolean;
  firebaseConnected: boolean;
  firebaseUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  activeRole: UserRole | null;
  isAuthenticated: boolean;
  isLiveSync: boolean;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  isSeller: boolean;
  catalogSource: 'firestore' | 'seed';
  catalogLoading: boolean;
  activeUserId: string;
  activeSellerId: string;
  shops: Shop[];
  products: Product[];
  cart: CartItem[];
  orders: Order[];
  reviews: Review[];
  disputes: Dispute[];
  payouts: Payout[];
  managementRequests: ManagementRequest[];
  notice: NoticeBanner | null;
  clearNotice: () => void;
  showNotice: (tone: NoticeBanner['tone'], message: string) => void;
  cartToast: CartToastNotice | null;
  dismissCartToast: () => void;
  signInWithGoogle: (expectedPortal?: 'buyer' | 'seller' | 'management') => Promise<boolean>;
  registerWithGoogle: (input: RegistrationFormInput) => Promise<boolean>;
  signInWithEmailPassword: (
    email: string,
    password: string,
    expectedPortal?: 'buyer' | 'seller'
  ) => Promise<boolean>;
  registerWithEmailPassword: (input: RegistrationFormInput) => Promise<boolean>;
  registerPreviewAccount: (input: RegistrationFormInput) => Promise<void>;
  loginPreviewAccount: (role: 'buyer' | 'seller' | 'admin') => void;
  loginManagementSystem: (identifier: string) => ManagementLoginResult;
  submitManagementRequest: (
    input: ManagementRequestFormInput,
    useGoogle?: boolean
  ) => Promise<ManagementRequest | null>;
  reviewManagementRequest: (
    requestId: string,
    decision: 'approved' | 'rejected'
  ) => Promise<void>;
  updateUserProfile: (input: ProfileFormInput) => Promise<void>;
  signOutUser: () => Promise<void>;
  addToCart: (product: Product, quantity?: number) => Promise<void>;
  updateCartQuantity: (productId: string, quantity: number) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  placeOrder: (input: CheckoutFormInput) => Promise<Order[]>;
  cancelOrder: (orderId: string) => Promise<void>;
  advanceOrderStatus: (orderId: string) => Promise<void>;
  submitReview: (orderId: string, rating: number, comment: string) => Promise<void>;
  openDispute: (orderId: string, reason: DisputeReason, details: string) => Promise<void>;
  resolveDispute: (
    disputeId: string,
    outcome: 'resolved_refund' | 'resolved_release',
    resolutionNote: string
  ) => Promise<void>;
  saveShop: (input: ShopFormInput, existingShopId?: string) => Promise<Shop>;
  toggleShopStatus: (shopId: string) => Promise<void>;
  saveProduct: (input: ProductFormInput, shop: Shop, existingProductId?: string) => Promise<Product>;
  updateProductStock: (productId: string, stock: number) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  updatePayoutStatus: (payoutId: string, status: PayoutStatus) => Promise<void>;
  createSettlementPayout: (shopId: string) => Promise<void>;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseConnected, setFirebaseConnected] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseProfile, setFirebaseProfile] = useState<UserProfile | null>(null);
  const [previewProfile, setPreviewProfile] = useState<UserProfile | null>(() =>
    readStorage<UserProfile | null>(STORAGE_KEYS.previewProfile, null)
  );
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [catalogSource, setCatalogSource] = useState<'firestore' | 'seed'>('seed');
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [shops, setShops] = useState<Shop[]>(() => loadInitialShops());
  const [products, setProducts] = useState<Product[]>(() =>
    readStorage<Product[]>(STORAGE_KEYS.products, SEED_PRODUCTS).filter(
      (p) => !isLegacyDummyProductId(p.id)
    )
  );
  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorage<CartItem[]>(STORAGE_KEYS.cart, [])
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    readStorage<Order[]>(STORAGE_KEYS.orders, SEED_ORDERS).filter(
      (o) => !o.id.startsWith('ord_seed_')
    )
  );
  const [reviews, setReviews] = useState<Review[]>(() =>
    readStorage<Review[]>(STORAGE_KEYS.reviews, SEED_REVIEWS)
  );
  const [disputes, setDisputes] = useState<Dispute[]>(() =>
    readStorage<Dispute[]>(STORAGE_KEYS.disputes, SEED_DISPUTES).filter(
      (d) => !d.id.startsWith('disp_seed_')
    )
  );
  const [payouts, setPayouts] = useState<Payout[]>(() =>
    readStorage<Payout[]>(STORAGE_KEYS.payouts, SEED_PAYOUTS).filter(
      (p) => !p.id.startsWith('pay_seed_')
    )
  );
  const [managementRequests, setManagementRequests] = useState<ManagementRequest[]>(() =>
    readStorage<ManagementRequest[]>(STORAGE_KEYS.managementRequests, SEED_MANAGEMENT_REQUESTS).filter(
      (r) => !r.id.startsWith('mgmt_req_seed_')
    )
  );
  const [notice, setNotice] = useState<NoticeBanner | null>(null);
  const [cartToast, setCartToast] = useState<CartToastNotice | null>(null);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.previewProfile, previewProfile);
  }, [previewProfile]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.shops, shops);
  }, [shops]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.products, products);
  }, [products]);

  useEffect(() => {
    if (!firebaseUser) {
      writeStorage(STORAGE_KEYS.cart, cart);
    }
  }, [cart, firebaseUser]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.orders, orders);
  }, [orders]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.reviews, reviews);
  }, [reviews]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.disputes, disputes);
  }, [disputes]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.payouts, payouts);
  }, [payouts]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.managementRequests, managementRequests);
  }, [managementRequests]);

  const showNotice = useCallback((tone: NoticeBanner['tone'], message: string) => {
    setNotice({ id: Date.now(), tone, message });
  }, []);

  const clearNotice = useCallback(() => setNotice(null), []);
  const dismissCartToast = useCallback(() => setCartToast(null), []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!cartToast) return;
    const timer = window.setTimeout(() => setCartToast(null), 3800);
    return () => window.clearTimeout(timer);
  }, [cartToast]);

  const isLiveSync = Boolean(firebaseUser);
  const userProfile = firebaseUser ? firebaseProfile : previewProfile;
  const isAuthenticated = Boolean(firebaseUser || previewProfile);
  const activeRole: UserRole | null = userProfile?.role ?? null;

  const isSuperAdmin = useMemo(() => {
    if (firebaseUser) {
      return (
        firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
        firebaseUser.emailVerified
      );
    }
    return previewProfile?.role === 'admin';
  }, [firebaseUser, previewProfile]);

  const isAdmin = useMemo(() => {
    if (firebaseUser) {
      return isSuperAdmin || isAdminDoc || firebaseProfile?.role === 'management';
    }
    return previewProfile?.role === 'admin' || previewProfile?.role === 'management';
  }, [firebaseUser, firebaseProfile?.role, isAdminDoc, isSuperAdmin, previewProfile]);

  const isSeller = isAuthenticated && activeRole === 'seller';

  const activeUserId = firebaseUser?.uid || previewProfile?.uid || 'guest';
  const activeSellerId =
    firebaseUser?.uid ||
    (previewProfile?.role === 'seller' ? previewProfile.uid : '');

  // Startup connectivity check
  useEffect(() => {
    testConnection().then((ok) => setFirebaseConnected(ok));
  }, []);

  // Real-time Firestore subscriptions for active catalog (products & shops) + initial reviews read
  useEffect(() => {
    const productsQuery = query(
      collection(db, 'products'),
      where('status', '==', 'active'),
      limit(50)
    );
    const shopsQuery = query(
      collection(db, 'shops'),
      where('status', '==', 'active'),
      limit(30)
    );

    const unsubProducts = onSnapshot(
      productsQuery,
      (snap) => {
        setCatalogLoading(false);
        if (!snap.empty) {
          const liveProducts = snap.docs
            .filter((d) => !isLegacyDummyProductId(d.id))
            .map((d) => {
              const data = d.data();
              return {
                ...data,
                id: d.id,
                createdAt: tsToIso(data.createdAt),
                updatedAt: tsToIso(data.updatedAt),
              } as Product;
            });
          if (liveProducts.length > 0) {
            setProducts((prev) => {
              const merged = new Map<string, Product>();
              for (const p of prev) merged.set(p.id, p);
              for (const p of liveProducts) merged.set(p.id, p);
              return Array.from(merged.values());
            });
            setCatalogSource('firestore');
          }
        }
      },
      () => {
        setCatalogLoading(false);
      }
    );

    const unsubShops = onSnapshot(
      shopsQuery,
      (snap) => {
        if (!snap.empty) {
          const liveShops = snap.docs
            .filter((d) => !LEGACY_DUMMY_SHOP_IDS.has(d.id))
            .map((d) => {
              const data = d.data();
              return {
                ...data,
                id: d.id,
                createdAt: tsToIso(data.createdAt),
                updatedAt: tsToIso(data.updatedAt),
              } as Shop;
            });
          if (liveShops.length > 0) {
            setShops((prev) => {
              const merged = new Map<string, Shop>();
              for (const s of prev) merged.set(s.id, s);
              for (const s of liveShops) merged.set(s.id, s);
              return Array.from(merged.values());
            });
          }
        }
      },
      () => {
        // Retain local catalog if unauthenticated read is unavailable
      }
    );

    getDocs(query(collection(db, 'reviews'), where('status', '==', 'published'), limit(40)))
      .then((reviewsSnap) => {
        if (!reviewsSnap.empty) {
          const liveReviews = reviewsSnap.docs.map((d) => {
            const data = d.data();
            return {
              ...data,
              id: d.id,
              createdAt: tsToIso(data.createdAt),
            } as Review;
          });
          setReviews(liveReviews);
        }
      })
      .catch(() => {
        // Keep seeded reviews
      });

    return () => {
      unsubProducts();
      unsubShops();
    };
  }, []);

  // Firebase Auth listener + User profile bootstrap
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setFirebaseProfile(null);
        setIsAdminDoc(false);
        setAuthReady(true);
        return;
      }

      try {
        const adminRef = doc(db, 'admins', user.uid);
        const adminSnap = await getDoc(adminRef).catch(() => null);
        const hasAdminDoc = Boolean(adminSnap && adminSnap.exists());
        const adminRoleTitle =
          adminSnap && adminSnap.exists() ? String(adminSnap.data().roleTitle || '') : undefined;
        setIsAdminDoc(hasAdminDoc);

        const isBootstrappedSuperAdmin =
          user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          user.emailVerified;

        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data();
          const derivedRole: UserProfile['role'] = isBootstrappedSuperAdmin
            ? 'admin'
            : hasAdminDoc
            ? 'management'
            : ((data.role as UserProfile['role']) || 'buyer');
          setFirebaseProfile({
            uid: user.uid,
            displayName: String(data.displayName || user.displayName || 'Customer'),
            email: String(data.email || user.email || ''),
            role: derivedRole,
            phone: data.phone ? String(data.phone) : undefined,
            defaultAddress: data.defaultAddress ? String(data.defaultAddress) : undefined,
            managementRoleTitle: adminRoleTitle,
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          });
        } else {
          const role: UserProfile['role'] = isBootstrappedSuperAdmin
            ? 'admin'
            : hasAdminDoc
            ? 'management'
            : 'buyer';
          const newDoc = {
            uid: user.uid,
            displayName: clampText(user.displayName || 'A-to-Z Member', 120),
            email: clampText(user.email || 'user@example.com', 200),
            role: role === 'management' ? 'buyer' : role,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newDoc);
          const nowIso = new Date().toISOString();
          setFirebaseProfile({
            uid: user.uid,
            displayName: newDoc.displayName,
            email: newDoc.email,
            role,
            managementRoleTitle: adminRoleTitle,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        } catch (wrapped) {
          showNotice('error', wrapped instanceof Error ? wrapped.message : 'Profile sync error.');
        }
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, [showNotice]);

  // Authenticated live Firestore listeners (strictly gated on authReady && uid, bounded with limit)
  const uid = firebaseUser?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubscribers: Array<() => void> = [];

    // 1. Live Buyer Cart
    const cartQuery = query(collection(db, 'users', uid, 'cart'), limit(40));
    unsubscribers.push(
      onSnapshot(
        cartQuery,
        (snap) => {
          const nextCart: CartItem[] = snap.docs.map((d) => {
            const data = d.data();
            const matchedProduct = products.find((p) => p.id === data.productId);
            return {
              productId: String(data.productId),
              shopId: String(data.shopId),
              sellerId: matchedProduct?.sellerId || uid,
              shopName: matchedProduct?.shopName || 'Verified Manufacturer',
              title: String(data.title),
              unitPrice: Number(data.unitPrice),
              quantity: Number(data.quantity),
              imageUrl: String(data.imageUrl || ''),
              maxStock: matchedProduct?.stock ?? 99,
            };
          });
          setCart(nextCart);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, `users/${uid}/cart`);
          } catch {
            // Logged structured error
          }
        }
      )
    );

    // 2. Live Orders (Admin sees all up to 50; Buyer/Seller sees scoped records)
    const ordersQuery = isAdmin
      ? query(collection(db, 'orders'), limit(50))
      : query(collection(db, 'orders'), where('buyerId', '==', uid), limit(50));

    unsubscribers.push(
      onSnapshot(
        ordersQuery,
        (snap) => {
          if (snap.empty) return;
          const liveOrders = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...data,
              id: d.id,
              items: Array.isArray(data.items) ? data.items : [],
              createdAt: tsToIso(data.createdAt),
              updatedAt: tsToIso(data.updatedAt),
            } as Order;
          });
          setOrders((prev) => {
            const map = new Map<string, Order>();
            for (const o of liveOrders) map.set(o.id, o);
            for (const p of prev) {
              if (!map.has(p.id) && p.id.startsWith('ord_seed_')) map.set(p.id, p);
            }
            return Array.from(map.values()).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
          });
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'orders');
          } catch {
            // Logged
          }
        }
      )
    );

    // 3. Seller Orders if not admin
    if (!isAdmin) {
      const sellerOrdersQuery = query(
        collection(db, 'orders'),
        where('sellerId', '==', uid),
        limit(50)
      );
      unsubscribers.push(
        onSnapshot(
          sellerOrdersQuery,
          (snap) => {
            if (snap.empty) return;
            const sellerOrders = snap.docs.map((d) => {
              const data = d.data();
              return {
                ...data,
                id: d.id,
                items: Array.isArray(data.items) ? data.items : [],
                createdAt: tsToIso(data.createdAt),
                updatedAt: tsToIso(data.updatedAt),
              } as Order;
            });
            setOrders((prev) => {
              const map = new Map<string, Order>(prev.map((o) => [o.id, o]));
              for (const so of sellerOrders) map.set(so.id, so);
              return Array.from(map.values()).sort((a, b) =>
                b.createdAt.localeCompare(a.createdAt)
              );
            });
          },
          (error) => {
            try {
              handleFirestoreError(error, OperationType.LIST, 'orders');
            } catch {
              // Logged
            }
          }
        )
      );
    }

    // 4. Live Disputes
    const disputesQuery = isAdmin
      ? query(collection(db, 'disputes'), limit(50))
      : query(collection(db, 'disputes'), where('buyerId', '==', uid), limit(30));

    unsubscribers.push(
      onSnapshot(
        disputesQuery,
        (snap) => {
          if (snap.empty) return;
          const liveDisputes = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...data,
              id: d.id,
              createdAt: tsToIso(data.createdAt),
              updatedAt: tsToIso(data.updatedAt),
            } as Dispute;
          });
          setDisputes((prev) => {
            const map = new Map<string, Dispute>();
            for (const d of liveDisputes) map.set(d.id, d);
            for (const p of prev) {
              if (!map.has(p.id) && p.id.startsWith('disp_seed_')) map.set(p.id, p);
            }
            return Array.from(map.values()).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
          });
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'disputes');
          } catch {
            // Logged
          }
        }
      )
    );

    // 5. Live Payouts
    const payoutsQuery = isAdmin
      ? query(collection(db, 'payouts'), limit(50))
      : query(collection(db, 'payouts'), where('sellerId', '==', uid), limit(30));

    unsubscribers.push(
      onSnapshot(
        payoutsQuery,
        (snap) => {
          if (snap.empty) return;
          const livePayouts = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...data,
              id: d.id,
              createdAt: tsToIso(data.createdAt),
              updatedAt: tsToIso(data.updatedAt),
            } as Payout;
          });
          setPayouts((prev) => {
            const map = new Map<string, Payout>();
            for (const p of livePayouts) map.set(p.id, p);
            for (const old of prev) {
              if (!map.has(old.id) && old.id.startsWith('pay_seed_')) map.set(old.id, old);
            }
            return Array.from(map.values()).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
          });
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'payouts');
          } catch {
            // Logged
          }
        }
      )
    );

    // 6. Live Management Access Requests (Super Admin sees all; applicant sees own)
    const mgmtQuery = isSuperAdmin
      ? query(collection(db, 'management_requests'), limit(50))
      : query(collection(db, 'management_requests'), where('applicantUid', '==', uid), limit(10));

    unsubscribers.push(
      onSnapshot(
        mgmtQuery,
        (snap) => {
          if (snap.empty) return;
          const liveReqs = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...data,
              id: d.id,
              createdAt: tsToIso(data.createdAt),
              updatedAt: tsToIso(data.updatedAt),
            } as ManagementRequest;
          });
          setManagementRequests((prev) => {
            const map = new Map<string, ManagementRequest>();
            for (const r of liveReqs) map.set(r.id, r);
            for (const old of prev) {
              if (!map.has(old.id) && old.id.startsWith('mgmt_req_seed_')) map.set(old.id, old);
            }
            return Array.from(map.values()).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
          });
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'management_requests');
          } catch {
            // Logged
          }
        }
      )
    );

    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [authReady, uid, isAdmin, isSuperAdmin]);

  const signInWithGoogle = useCallback(
    async (expectedPortal?: 'buyer' | 'seller' | 'management'): Promise<boolean> => {
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        const user = cred.user;
        setPreviewProfile(null);

        if (expectedPortal === 'management') {
          const isSuper =
            user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
            user.emailVerified;
          const adminSnap = await getDoc(doc(db, 'admins', user.uid)).catch(() => null);
          if (isSuper) {
            showNotice('success', `Signed in as A-to-Z Admin (${BOOTSTRAPPED_ADMIN_EMAIL}).`);
          } else if (adminSnap && adminSnap.exists()) {
            showNotice('success', 'Verified Management User access granted.');
          } else {
            showNotice(
              'info',
              'Google account verified, but you are not yet approved for Management access. Submit a request below.'
            );
          }
          return true;
        }

        showNotice('success', 'Signed in with Google.');
        return true;
      } catch (err) {
        showNotice('error', formatAuthError(err, 'Unable to complete Google sign-in.'));
        return false;
      }
    },
    [showNotice]
  );

  const registerWithGoogle = useCallback(
    async (input: RegistrationFormInput): Promise<boolean> => {
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        const user = cred.user;
        const nowIso = new Date().toISOString();
        const userRef = doc(db, 'users', user.uid);
        const existingSnap = await getDoc(userRef);

        const cleanName = clampText(input.displayName || user.displayName || 'Member', 120);
        const cleanPhone = input.phone.trim() ? clampText(input.phone, 32) : undefined;
        const cleanAddress = input.defaultAddress.trim()
          ? clampText(input.defaultAddress, 300)
          : undefined;

        if (existingSnap.exists()) {
          const updateData: Record<string, unknown> = {
            displayName: cleanName,
            role: input.role,
            updatedAt: serverTimestamp(),
          };
          if (cleanPhone) updateData.phone = cleanPhone;
          if (cleanAddress) updateData.defaultAddress = cleanAddress;
          await updateDoc(userRef, updateData);
        } else {
          const createData: Record<string, unknown> = {
            uid: user.uid,
            displayName: cleanName,
            email: clampText(user.email || 'user@example.com', 200),
            role: input.role,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (cleanPhone) createData.phone = cleanPhone;
          if (cleanAddress) createData.defaultAddress = cleanAddress;
          await setDoc(userRef, createData);
        }

        setFirebaseProfile({
          uid: user.uid,
          displayName: cleanName,
          email: user.email || '',
          role: input.role,
          phone: cleanPhone,
          defaultAddress: cleanAddress,
          createdAt: nowIso,
          updatedAt: nowIso,
        });

        if (input.role === 'seller' && input.shopName && input.shopCity && input.shopCountry) {
          const shopId = sanitizeId(`shop_${input.shopName.toLowerCase()}_${Date.now()}`, 'shop');
          const returnDays = input.returnPolicyDays ? Number(input.returnPolicyDays) : 30;
          const shopDoc: Shop = {
            id: shopId,
            ownerId: user.uid,
            name: clampText(input.shopName, 100),
            sellerType: input.sellerType || 'Manufacturer',
            city: clampText(input.shopCity, 80),
            country: clampText(input.shopCountry, 80),
            description: clampText(
              input.shopDescription?.trim() ||
                `${input.shopName} — verified direct seller on A-to-Z.`,
              500
            ),
            returnPolicyDays: Number.isInteger(returnDays) ? returnDays : 30,
            ratingAvg: 5.0,
            ratingCount: 0,
            status: 'active',
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          await setDoc(doc(db, 'shops', shopId), {
            ...shopDoc,
            ratingAvg: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setShops((prev) => [shopDoc, ...prev]);
        }

        setPreviewProfile(null);
        showNotice(
          'success',
          `Registered ${input.role === 'seller' ? 'Seller' : 'Buyer'} account with Google.`
        );
        return true;
      } catch (err) {
        showNotice('error', formatAuthError(err, 'Unable to complete registration.'));
        return false;
      }
    },
    [showNotice]
  );

  const signInWithEmailPassword = useCallback(
    async (
      email: string,
      password: string,
      expectedPortal?: 'buyer' | 'seller'
    ): Promise<boolean> => {
      const normalizedEmail = email.trim().toLowerCase();
      const normalizedPassword = password.trim();
      const dummyAccount = DUMMY_ACCOUNTS.find(
        (acc) => acc.email.toLowerCase() === normalizedEmail
      );

      if (dummyAccount) {
        if (dummyAccount.password !== normalizedPassword) {
          showNotice('error', 'Invalid email or password.');
          return false;
        }
        if (expectedPortal === 'seller' && dummyAccount.profile.role !== 'seller') {
          showNotice(
            'error',
            'This account is a Buyer account. Sign in with a Seller account (e.g. seller1@apex.create) for Seller Studio.'
          );
          return false;
        }
        if (firebaseUser) {
          await signOut(auth).catch(() => {});
        }
        const sessionProfile: UserProfile = {
          ...dummyAccount.profile,
          updatedAt: new Date().toISOString(),
        };
        setPreviewProfile(sessionProfile);
        showNotice(
          'success',
          `Signed in as ${sessionProfile.displayName} (${sessionProfile.email}).`
        );
        return true;
      }

      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const user = cred.user;
        setPreviewProfile(null);

        const snap = await getDoc(doc(db, 'users', user.uid)).catch(() => null);
        const role = snap && snap.exists() ? (snap.data().role as UserRole) : 'buyer';

        if (expectedPortal === 'seller' && role !== 'seller') {
          showNotice(
            'info',
            'Signed in, but this email is registered as a Buyer account. Register a Seller Shop to access Seller Studio.'
          );
          return true;
        }

        showNotice('success', `Signed in as ${user.displayName || user.email || 'A-to-Z Member'}.`);
        return true;
      } catch (err) {
        showNotice('error', formatAuthError(err, 'Unable to sign in with email and password.'));
        return false;
      }
    },
    [firebaseUser, showNotice]
  );

  const registerWithEmailPassword = useCallback(
    async (input: RegistrationFormInput): Promise<boolean> => {
      if (!input.email || !input.password) {
        showNotice('error', 'Email address and password are required.');
        return false;
      }
      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          input.email.trim(),
          input.password
        );
        const user = cred.user;
        const cleanName = clampText(input.displayName.trim() || 'A-to-Z Member', 120);
        await updateProfile(user, { displayName: cleanName }).catch(() => {});

        const nowIso = new Date().toISOString();
        const cleanEmail = clampText(user.email || input.email.trim(), 200);
        const cleanPhone = input.phone.trim() ? clampText(input.phone, 32) : undefined;
        const cleanAddress = input.defaultAddress.trim()
          ? clampText(input.defaultAddress, 300)
          : undefined;

        const createData: Record<string, unknown> = {
          uid: user.uid,
          displayName: cleanName,
          email: cleanEmail,
          role: input.role,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanPhone) createData.phone = cleanPhone;
        if (cleanAddress) createData.defaultAddress = cleanAddress;

        await setDoc(doc(db, 'users', user.uid), createData);

        setFirebaseProfile({
          uid: user.uid,
          displayName: cleanName,
          email: cleanEmail,
          role: input.role,
          phone: cleanPhone,
          defaultAddress: cleanAddress,
          createdAt: nowIso,
          updatedAt: nowIso,
        });

        if (input.role === 'seller' && input.shopName && input.shopCity && input.shopCountry) {
          const shopId = sanitizeId(`shop_${input.shopName.toLowerCase()}_${Date.now()}`, 'shop');
          const returnDays = input.returnPolicyDays ? Number(input.returnPolicyDays) : 30;
          const shopDoc: Shop = {
            id: shopId,
            ownerId: user.uid,
            name: clampText(input.shopName, 100),
            sellerType: input.sellerType || 'Manufacturer',
            city: clampText(input.shopCity, 80),
            country: clampText(input.shopCountry, 80),
            description: clampText(
              input.shopDescription?.trim() ||
                `${input.shopName} — verified direct seller on A-to-Z.`,
              500
            ),
            returnPolicyDays: Number.isInteger(returnDays) ? returnDays : 30,
            ratingAvg: 5.0,
            ratingCount: 0,
            status: 'active',
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          await setDoc(doc(db, 'shops', shopId), {
            ...shopDoc,
            ratingAvg: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setShops((prev) => [shopDoc, ...prev]);
        }

        setPreviewProfile(null);
        showNotice(
          'success',
          `Created ${input.role === 'seller' ? 'Seller' : 'Buyer'} account for ${cleanName}.`
        );
        return true;
      } catch (err) {
        showNotice('error', formatAuthError(err, 'Unable to create account with email and password.'));
        return false;
      }
    },
    [showNotice]
  );

  const registerPreviewAccount = useCallback(
    async (input: RegistrationFormInput) => {
      const nowIso = new Date().toISOString();
      const previewUid = sanitizeId(`preview_${input.role}_${Date.now()}`, 'preview');
      const email =
        input.email?.trim() ||
        `${input.displayName.toLowerCase().replace(/[^a-z0-9]/g, '.').slice(0, 24)}@atoz-user.local`;
      const profile: UserProfile = {
        uid: previewUid,
        displayName: clampText(input.displayName, 120),
        email,
        role: input.role,
        phone: input.phone.trim() ? clampText(input.phone, 32) : undefined,
        defaultAddress: input.defaultAddress.trim()
          ? clampText(input.defaultAddress, 300)
          : undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setPreviewProfile(profile);

      if (input.role === 'seller' && input.shopName && input.shopCity && input.shopCountry) {
        const shopId = sanitizeId(`shop_${input.shopName.toLowerCase()}_${Date.now()}`, 'shop');
        const returnDays = input.returnPolicyDays ? Number(input.returnPolicyDays) : 30;
        const newShop: Shop = {
          id: shopId,
          ownerId: previewUid,
          name: clampText(input.shopName, 100),
          sellerType: input.sellerType || 'Manufacturer',
          city: clampText(input.shopCity, 80),
          country: clampText(input.shopCountry, 80),
          description: clampText(
            input.shopDescription?.trim() ||
              `${input.shopName} — verified direct seller on A-to-Z.`,
            500
          ),
          returnPolicyDays: Number.isInteger(returnDays) ? returnDays : 30,
          ratingAvg: 5.0,
          ratingCount: 0,
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setShops((prev) => [newShop, ...prev]);
      }

      showNotice(
        'success',
        `Welcome to A-to-Z! Registered as ${input.role === 'seller' ? 'Seller' : 'Buyer'} (${profile.displayName}).`
      );
    },
    [showNotice]
  );

  const loginPreviewAccount = useCallback(
    (role: 'buyer' | 'seller' | 'admin') => {
      const nowIso = new Date().toISOString();
      if (role === 'buyer') {
        const defaultBuyer = DUMMY_ACCOUNTS[0].profile;
        setPreviewProfile({ ...defaultBuyer, updatedAt: nowIso });
        showNotice('success', `Signed in as ${defaultBuyer.displayName} (${defaultBuyer.email}).`);
      } else if (role === 'seller') {
        const defaultSeller = DUMMY_ACCOUNTS[2].profile;
        setPreviewProfile({ ...defaultSeller, updatedAt: nowIso });
        showNotice('success', `Signed in to Seller Studio (${defaultSeller.email}).`);
      } else {
        setPreviewProfile({
          uid: 'admin_harshvardhan',
          displayName: 'Harshvardhan (Platform Admin)',
          email: BOOTSTRAPPED_ADMIN_EMAIL,
          role: 'admin',
          phone: '+91 98000 00001',
          createdAt: '2026-07-01T09:00:00Z',
          updatedAt: nowIso,
        });
        showNotice('success', `Signed in as A-to-Z Admin (${BOOTSTRAPPED_ADMIN_EMAIL}).`);
      }
    },
    [showNotice]
  );

  const loginManagementSystem = useCallback(
    (identifier: string): ManagementLoginResult => {
      const normalized = identifier.trim().toLowerCase();
      const digitsOnly = identifier.replace(/\D/g, '');
      const nowIso = new Date().toISOString();

      if (normalized === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
        loginPreviewAccount('admin');
        return { status: 'approved' };
      }

      const matched = managementRequests.find((req) => {
        const emailMatch = req.email.toLowerCase() === normalized;
        const phoneMatch =
          digitsOnly.length >= 7 && req.mobileNo.replace(/\D/g, '') === digitsOnly;
        return emailMatch || phoneMatch;
      });

      if (!matched) {
        return { status: 'not_found' };
      }

      if (matched.status === 'pending') {
        showNotice(
          'info',
          `Management request for ${matched.fullName} is still pending approval by ${BOOTSTRAPPED_ADMIN_EMAIL}.`
        );
        return { status: 'pending', request: matched };
      }

      if (matched.status === 'rejected') {
        showNotice('error', 'This management access request was declined by the Admin.');
        return { status: 'rejected', request: matched };
      }

      // Approved management user!
      setPreviewProfile({
        uid: matched.applicantUid,
        displayName: matched.fullName,
        email: matched.email,
        role: 'management',
        phone: matched.mobileNo,
        managementRoleTitle: matched.requestedRole,
        createdAt: matched.createdAt,
        updatedAt: nowIso,
      });
      showNotice(
        'success',
        `Signed in as Management User (${matched.fullName} · ${matched.requestedRole}).`
      );
      return { status: 'approved', request: matched };
    },
    [loginPreviewAccount, managementRequests, showNotice]
  );

  const submitManagementRequest = useCallback(
    async (
      input: ManagementRequestFormInput,
      useGoogle = false
    ): Promise<ManagementRequest | null> => {
      let applicantUid = firebaseUser?.uid || sanitizeId(`mgmt_user_${Date.now()}`, 'mgmt');
      let cleanEmail = clampText(input.email.trim(), 200);
      let activeAuthUser = firebaseUser;

      if (useGoogle && !firebaseUser) {
        try {
          const cred = await signInWithPopup(auth, googleProvider);
          activeAuthUser = cred.user;
          applicantUid = cred.user.uid;
          cleanEmail = clampText(cred.user.email || input.email.trim(), 200);
        } catch (err) {
          showNotice(
            'error',
            err instanceof Error ? err.message : 'Unable to verify Google account.'
          );
          return null;
        }
      }

      const nowIso = new Date().toISOString();
      const requestId = sanitizeId(`mgmt_req_${Date.now()}`, 'mgmt_req');
      const newReq: ManagementRequest = {
        id: requestId,
        applicantUid,
        fullName: clampText(input.fullName, 120),
        email: cleanEmail,
        mobileNo: clampText(input.mobileNo, 32),
        requestedRole: input.requestedRole,
        note: clampText(input.note || '', 400),
        status: 'pending',
        reviewedBy: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setManagementRequests((prev) => [newReq, ...prev]);

      if (activeAuthUser) {
        try {
          await setDoc(doc(db, 'management_requests', requestId), {
            ...newReq,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.CREATE, `management_requests/${requestId}`);
          } catch {
            // Keep local confirmation smooth
          }
        }
      }

      showNotice(
        'success',
        `Management access request submitted for ${newReq.fullName}. Awaiting approval from Admin (${BOOTSTRAPPED_ADMIN_EMAIL}).`
      );
      return newReq;
    },
    [firebaseUser, showNotice]
  );

  const reviewManagementRequest = useCallback(
    async (requestId: string, decision: 'approved' | 'rejected') => {
      if (!isSuperAdmin) {
        showNotice('error', `Only the Platform Admin (${BOOTSTRAPPED_ADMIN_EMAIL}) can approve management requests.`);
        return;
      }

      const target = managementRequests.find((r) => r.id === requestId);
      if (!target) return;
      const nowIso = new Date().toISOString();

      setManagementRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: decision,
                reviewedBy: BOOTSTRAPPED_ADMIN_EMAIL,
                updatedAt: nowIso,
              }
            : r
        )
      );

      if (firebaseUser) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'management_requests', requestId), {
            status: decision,
            reviewedBy: BOOTSTRAPPED_ADMIN_EMAIL,
            updatedAt: serverTimestamp(),
          });
          if (decision === 'approved') {
            batch.set(doc(db, 'admins', target.applicantUid), {
              uid: target.applicantUid,
              fullName: target.fullName,
              email: target.email,
              mobileNo: target.mobileNo,
              roleTitle: target.requestedRole,
              grantedBy: BOOTSTRAPPED_ADMIN_EMAIL,
              createdAt: serverTimestamp(),
            });
          } else {
            batch.delete(doc(db, 'admins', target.applicantUid));
          }
          await batch.commit();
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.UPDATE, `management_requests/${requestId}`);
          } catch {
            // Logged
          }
        }
      }

      showNotice(
        decision === 'approved' ? 'success' : 'info',
        decision === 'approved'
          ? `Approved ${target.fullName} as Management User (${target.requestedRole}). They can now log into the Management System.`
          : `Declined management access request from ${target.fullName}.`
      );
    },
    [firebaseUser, isSuperAdmin, managementRequests, showNotice]
  );

  const updateUserProfile = useCallback(
    async (input: ProfileFormInput) => {
      const nowIso = new Date().toISOString();
      const cleanName = clampText(input.displayName, 120);
      const cleanPhone = input.phone.trim() ? clampText(input.phone, 32) : undefined;
      const cleanAddress = input.defaultAddress.trim()
        ? clampText(input.defaultAddress, 300)
        : undefined;

      if (firebaseUser) {
        const updateData: Record<string, unknown> = {
          displayName: cleanName,
          updatedAt: serverTimestamp(),
        };
        if (cleanPhone !== undefined) updateData.phone = cleanPhone;
        if (cleanAddress !== undefined) updateData.defaultAddress = cleanAddress;

        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), updateData);
          setFirebaseProfile((prev) =>
            prev
              ? {
                  ...prev,
                  displayName: cleanName,
                  phone: cleanPhone,
                  defaultAddress: cleanAddress,
                  updatedAt: nowIso,
                }
              : prev
          );
          showNotice('success', 'Profile saved to Firebase.');
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
          } catch (wrapped) {
            showNotice(
              'error',
              wrapped instanceof Error ? wrapped.message : 'Unable to save profile.'
            );
          }
        }
        return;
      }

      setPreviewProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: cleanName,
              phone: cleanPhone,
              defaultAddress: cleanAddress,
              updatedAt: nowIso,
            }
          : prev
      );
      showNotice('success', 'Profile preferences updated.');
    },
    [firebaseUser, showNotice]
  );

  const signOutUser = useCallback(async () => {
    try {
      if (firebaseUser) {
        await signOut(auth);
      }
      setPreviewProfile(null);
      setCart([]);
      showNotice('info', 'Signed out cleanly.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Sign-out failed.');
    }
  }, [firebaseUser, showNotice]);

  const addToCart = useCallback(
    async (product: Product, quantity = 1) => {
      if (product.stock <= 0) {
        showNotice('error', 'This item is currently out of stock.');
        return;
      }

      const existingItem = cart.find((item) => item.productId === product.id);
      const nextQty = Math.min(product.stock, Math.min(99, (existingItem?.quantity || 0) + quantity));

      const nextEntry: CartItem = {
        productId: product.id,
        shopId: product.shopId,
        sellerId: product.sellerId,
        shopName: product.shopName,
        title: product.title,
        unitPrice: product.price,
        quantity: nextQty,
        imageUrl: product.imageUrl,
        maxStock: product.stock,
      };

      setCart((prev) => {
        const exists = prev.some((i) => i.productId === product.id);
        return exists
          ? prev.map((i) => (i.productId === product.id ? nextEntry : i))
          : [...prev, nextEntry];
      });

      if (firebaseUser) {
        const path = `users/${firebaseUser.uid}/cart/${product.id}`;
        try {
          await setDoc(doc(db, 'users', firebaseUser.uid, 'cart', product.id), {
            productId: product.id,
            shopId: product.shopId,
            title: clampText(product.title, 140),
            unitPrice: product.price,
            quantity: nextQty,
            imageUrl: sanitizeImageUrl(product.imageUrl),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.WRITE, path);
          } catch {
            // Keep UI smooth while logging structured Firestore diagnostics
          }
        }
      }

      setCartToast({
        id: Date.now(),
        productId: product.id,
        title: product.title,
        imageUrl: product.imageUrl,
        unitPrice: product.price,
        quantityInCart: nextQty,
      });
    },
    [cart, firebaseUser, showNotice]
  );

  const updateCartQuantity = useCallback(
    async (productId: string, quantity: number) => {
      if (quantity <= 0) {
        setCart((prev) => prev.filter((item) => item.productId !== productId));
        if (firebaseUser) {
          try {
            await deleteDoc(doc(db, 'users', firebaseUser.uid, 'cart', productId));
          } catch (err) {
            try {
              handleFirestoreError(err, OperationType.DELETE, `users/${firebaseUser.uid}/cart/${productId}`);
            } catch {
              // Logged
            }
          }
        }
        return;
      }

      const target = cart.find((i) => i.productId === productId);
      if (!target) return;
      const clampedQty = Math.min(target.maxStock, Math.min(99, quantity));

      setCart((prev) =>
        prev.map((item) => (item.productId === productId ? { ...item, quantity: clampedQty } : item))
      );

      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid, 'cart', productId), {
            quantity: clampedQty,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}/cart/${productId}`);
          } catch {
            // Logged
          }
        }
      }
    },
    [cart, firebaseUser]
  );

  const removeFromCart = useCallback(
    async (productId: string) => {
      await updateCartQuantity(productId, 0);
    },
    [updateCartQuantity]
  );

  const clearCart = useCallback(async () => {
    const itemsToRemove = [...cart];
    setCart([]);
    if (firebaseUser && itemsToRemove.length > 0) {
      try {
        const batch = writeBatch(db);
        for (const item of itemsToRemove) {
          batch.delete(doc(db, 'users', firebaseUser.uid, 'cart', item.productId));
        }
        await batch.commit();
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, `users/${firebaseUser.uid}/cart`);
        } catch {
          // Logged
        }
      }
    }
  }, [cart, firebaseUser]);

  const placeOrder = useCallback(
    async (input: CheckoutFormInput): Promise<Order[]> => {
      if (!isAuthenticated) {
        showNotice('error', 'Please create a Buyer account or sign in before placing an order.');
        throw new Error('Authentication required to place an order.');
      }
      if (cart.length === 0) {
        throw new Error('Your shopping bag is empty.');
      }

      // Group cart items by shop so each manufacturer fulfills their own direct shipment
      const byShop = new Map<string, CartItem[]>();
      for (const item of cart) {
        const group = byShop.get(item.shopId) || [];
        group.push(item);
        byShop.set(item.shopId, group);
      }

      const createdOrders: Order[] = [];
      const fullAddress = clampText(`${input.address}, ${input.city}, ${input.postalCode}`, 300);
      const phone = clampText(input.phone, 32);
      const buyerName = clampText(input.fullName, 120);
      const nowIso = new Date().toISOString();

      for (const [shopId, items] of byShop.entries()) {
        const totals = calculateCartTotals(items);
        const firstItem = items[0];
        const orderSeq = Math.floor(1100 + Math.random() * 8800);
        const orderId = sanitizeId(`ord_${Date.now()}_${orderSeq}`, 'ord');
        const orderNumber = `AZ-${orderSeq}`;
        const trackingCode = `AZTRK-${Math.floor(100000 + Math.random() * 899999)}`;
        const itemsSummary = clampText(
          items.map((i) => `${i.title} × ${i.quantity}`).join(', '),
          300
        );

        const newOrder: Order = {
          id: orderId,
          orderNumber,
          buyerId: activeUserId,
          buyerName,
          sellerId: firstItem.sellerId,
          shopId,
          shopName: clampText(firstItem.shopName, 100),
          itemCount: totals.itemCount,
          itemsSummary,
          items: items.map((i) => ({
            productId: i.productId,
            title: clampText(i.title, 140),
            unitPrice: i.unitPrice,
            quantity: i.quantity,
            imageUrl: sanitizeImageUrl(i.imageUrl),
          })),
          subtotal: totals.subtotal,
          shippingFee: totals.shippingFee,
          platformFee: totals.platformFee,
          totalAmount: totals.totalAmount,
          paymentMethod: input.paymentMethod,
          paymentStatus: input.paymentMethod === 'cod' ? 'cod_pending' : 'paid',
          shippingAddress: fullAddress,
          shippingPhone: phone,
          trackingCode,
          status: 'confirmed',
          hasReviewed: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        createdOrders.push(newOrder);

        if (firebaseUser) {
          try {
            const batch = writeBatch(db);
            const orderRef = doc(db, 'orders', orderId);
            batch.set(orderRef, {
              id: newOrder.id,
              orderNumber: newOrder.orderNumber,
              buyerId: newOrder.buyerId,
              buyerName: newOrder.buyerName,
              sellerId: newOrder.sellerId,
              shopId: newOrder.shopId,
              shopName: newOrder.shopName,
              itemCount: newOrder.itemCount,
              itemsSummary: newOrder.itemsSummary,
              subtotal: newOrder.subtotal,
              shippingFee: newOrder.shippingFee,
              platformFee: newOrder.platformFee,
              totalAmount: newOrder.totalAmount,
              paymentMethod: newOrder.paymentMethod,
              paymentStatus: newOrder.paymentStatus,
              shippingAddress: newOrder.shippingAddress,
              shippingPhone: newOrder.shippingPhone,
              trackingCode: newOrder.trackingCode,
              status: newOrder.status,
              hasReviewed: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            for (const item of newOrder.items) {
              const itemId = sanitizeId(`item_${item.productId}`, 'item');
              batch.set(doc(db, 'orders', orderId, 'items', itemId), {
                productId: item.productId,
                title: item.title,
                unitPrice: item.unitPrice,
                quantity: item.quantity,
                imageUrl: item.imageUrl,
              });

              const prod = products.find((p) => p.id === item.productId);
              if (prod && prod.stock >= item.quantity) {
                batch.update(doc(db, 'products', prod.id), {
                  stock: prod.stock - item.quantity,
                  soldCount: prod.soldCount + item.quantity,
                  updatedAt: serverTimestamp(),
                });
              }
            }

            await batch.commit();
          } catch (err) {
            try {
              handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
            } catch {
              // If shop doc isn't synced in Firestore yet, local state still updates cleanly
            }
          }
        }
      }

      // Decrement product inventory in state
      setProducts((prev) =>
        prev.map((prod) => {
          const ordered = cart.find((c) => c.productId === prod.id);
          if (!ordered) return prod;
          return {
            ...prod,
            stock: Math.max(0, prod.stock - ordered.quantity),
            soldCount: prod.soldCount + ordered.quantity,
            updatedAt: nowIso,
          };
        })
      );

      setOrders((prev) => [...createdOrders, ...prev]);
      await clearCart();
      showNotice(
        'success',
        `Order ${createdOrders.map((o) => o.orderNumber).join(', ')} confirmed directly with the manufacturer.`
      );
      return createdOrders;
    },
    [activeUserId, cart, clearCart, firebaseUser, isAuthenticated, products, showNotice]
  );

  const cancelOrder = useCallback(
    async (orderId: string) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target || target.status !== 'confirmed') return;
      const nowIso = new Date().toISOString();

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: 'cancelled', updatedAt: nowIso } : o
        )
      );

      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'orders', orderId), {
            status: 'cancelled',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
          } catch {
            // Logged
          }
        }
      }
      showNotice('info', `Order ${target.orderNumber} was cancelled.`);
    },
    [firebaseUser, orders, showNotice]
  );

  const advanceOrderStatus = useCallback(
    async (orderId: string) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;
      const nextStatus = getNextFulfillmentStatus(target.status);
      if (!nextStatus) return;

      const nowIso = new Date().toISOString();
      const nextPaymentStatus =
        nextStatus === 'delivered' && target.paymentStatus === 'cod_pending'
          ? 'paid'
          : target.paymentStatus;

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: nextStatus,
                paymentStatus: nextPaymentStatus,
                updatedAt: nowIso,
              }
            : o
        )
      );

      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'orders', orderId), {
            status: nextStatus,
            paymentStatus: nextPaymentStatus,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
          } catch {
            // Logged
          }
        }
      }
      showNotice('success', `Order ${target.orderNumber} marked as ${nextStatus}.`);
    },
    [firebaseUser, orders, showNotice]
  );

  const submitReview = useCallback(
    async (orderId: string, rating: number, comment: string) => {
      const order = orders.find((o) => o.id === orderId);
      if (!order) return;

      const shop = shops.find((s) => s.id === order.shopId);
      const reviewId = sanitizeId(`rev_${Date.now()}`, 'rev');
      const nowIso = new Date().toISOString();
      const productId = order.items[0]?.productId || 'prod_general';

      const newReview: Review = {
        id: reviewId,
        orderId: order.id,
        shopId: order.shopId,
        productId,
        buyerId: activeUserId,
        buyerName: userProfile?.displayName || order.buyerName || 'Verified Buyer',
        rating,
        comment: clampText(comment, 500),
        status: 'published',
        createdAt: nowIso,
      };

      const nextRating = shop
        ? calculateNewShopRating(shop.ratingAvg, shop.ratingCount, rating)
        : { ratingAvg: rating, ratingCount: 1 };

      setReviews((prev) => [newReview, ...prev]);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, hasReviewed: true, updatedAt: nowIso } : o
        )
      );
      setShops((prev) =>
        prev.map((s) =>
          s.id === order.shopId
            ? {
                ...s,
                ratingAvg: nextRating.ratingAvg,
                ratingCount: nextRating.ratingCount,
                updatedAt: nowIso,
              }
            : s
        )
      );
      setProducts((prev) =>
        prev.map((p) =>
          p.shopId === order.shopId ? { ...p, shopRatingAvg: nextRating.ratingAvg } : p
        )
      );

      if (firebaseUser) {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'reviews', reviewId), {
            id: reviewId,
            orderId: order.id,
            shopId: order.shopId,
            productId,
            buyerId: firebaseUser.uid,
            buyerName: clampText(newReview.buyerName, 120),
            rating,
            comment: newReview.comment,
            status: 'published',
            createdAt: serverTimestamp(),
          });
          batch.update(doc(db, 'orders', order.id), {
            hasReviewed: true,
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'shops', order.shopId), {
            ratingAvg: nextRating.ratingAvg,
            ratingCount: nextRating.ratingCount,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.WRITE, `reviews/${reviewId}`);
          } catch {
            // Logged
          }
        }
      }

      showNotice('success', `Thank you — your ${rating}-star seller rating has been published.`);
    },
    [activeUserId, firebaseUser, orders, shops, showNotice, userProfile]
  );

  const openDispute = useCallback(
    async (orderId: string, reason: DisputeReason, details: string) => {
      const order = orders.find((o) => o.id === orderId);
      if (!order) return;

      const disputeId = sanitizeId(`disp_${Date.now()}`, 'disp');
      const nowIso = new Date().toISOString();

      const newDispute: Dispute = {
        id: disputeId,
        orderId: order.id,
        orderNumber: order.orderNumber,
        buyerId: activeUserId,
        sellerId: order.sellerId,
        shopName: order.shopName,
        reason,
        details: clampText(details, 600),
        amount: order.totalAmount,
        status: 'open',
        resolutionNote: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setDisputes((prev) => [newDispute, ...prev]);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: 'disputed', updatedAt: nowIso } : o))
      );

      if (firebaseUser) {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'disputes', disputeId), {
            id: disputeId,
            orderId: order.id,
            orderNumber: order.orderNumber,
            buyerId: firebaseUser.uid,
            sellerId: order.sellerId,
            shopName: order.shopName,
            reason,
            details: newDispute.details,
            amount: order.totalAmount,
            status: 'open',
            resolutionNote: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'orders', order.id), {
            status: 'disputed',
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.CREATE, `disputes/${disputeId}`);
          } catch {
            // Logged
          }
        }
      }

      showNotice('info', `Dispute opened for ${order.orderNumber}. Platform admins have been notified.`);
    },
    [activeUserId, firebaseUser, orders, showNotice]
  );

  const resolveDispute = useCallback(
    async (
      disputeId: string,
      outcome: 'resolved_refund' | 'resolved_release',
      resolutionNote: string
    ) => {
      const dispute = disputes.find((d) => d.id === disputeId);
      if (!dispute) return;
      const nowIso = new Date().toISOString();
      const cleanNote = clampText(resolutionNote, 500);

      setDisputes((prev) =>
        prev.map((d) =>
          d.id === disputeId
            ? { ...d, status: outcome, resolutionNote: cleanNote, updatedAt: nowIso }
            : d
        )
      );

      setOrders((prev) =>
        prev.map((o) =>
          o.id === dispute.orderId
            ? {
                ...o,
                status: outcome === 'resolved_refund' ? 'refunded' : 'delivered',
                paymentStatus: outcome === 'resolved_refund' ? 'refunded' : 'paid',
                updatedAt: nowIso,
              }
            : o
        )
      );

      if (firebaseUser && isAdmin) {
        try {
          await updateDoc(doc(db, 'disputes', disputeId), {
            status: outcome,
            resolutionNote: cleanNote,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.UPDATE, `disputes/${disputeId}`);
          } catch {
            // Logged
          }
        }
      }

      showNotice(
        'success',
        outcome === 'resolved_refund'
          ? `Dispute on ${dispute.orderNumber} resolved with buyer refund.`
          : `Dispute on ${dispute.orderNumber} closed and funds released to ${dispute.shopName}.`
      );
    },
    [disputes, firebaseUser, isAdmin, showNotice]
  );

  const saveShop = useCallback(
    async (input: ShopFormInput, existingShopId?: string): Promise<Shop> => {
      const nowIso = new Date().toISOString();
      const existing = existingShopId ? shops.find((s) => s.id === existingShopId) : undefined;
      const shopId = existing?.id || sanitizeId(`shop_${input.name.toLowerCase()}_${Date.now()}`, 'shop');

      const savedShop: Shop = {
        id: shopId,
        ownerId: existing?.ownerId || activeSellerId,
        name: clampText(input.name, 100),
        sellerType: input.sellerType,
        city: clampText(input.city, 80),
        country: clampText(input.country, 80),
        description: clampText(input.description, 500),
        returnPolicyDays: Number(input.returnPolicyDays),
        ratingAvg: existing?.ratingAvg ?? 5.0,
        ratingCount: existing?.ratingCount ?? 0,
        status: existing?.status ?? 'active',
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      setShops((prev) =>
        existing ? prev.map((s) => (s.id === shopId ? savedShop : s)) : [savedShop, ...prev]
      );

      if (firebaseUser) {
        try {
          if (existing) {
            await updateDoc(doc(db, 'shops', shopId), {
              name: savedShop.name,
              sellerType: savedShop.sellerType,
              city: savedShop.city,
              country: savedShop.country,
              description: savedShop.description,
              returnPolicyDays: savedShop.returnPolicyDays,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, 'shops', shopId), {
              id: savedShop.id,
              ownerId: firebaseUser.uid,
              name: savedShop.name,
              sellerType: savedShop.sellerType,
              city: savedShop.city,
              country: savedShop.country,
              description: savedShop.description,
              returnPolicyDays: savedShop.returnPolicyDays,
              ratingAvg: 0,
              ratingCount: 0,
              status: 'active',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.WRITE, `shops/${shopId}`);
          } catch {
            // Logged
          }
        }
      }

      showNotice('success', existing ? 'Shop profile updated.' : `Shop "${savedShop.name}" registered and live.`);
      return savedShop;
    },
    [activeSellerId, firebaseUser, shops, showNotice]
  );

  const toggleShopStatus = useCallback(
    async (shopId: string) => {
      const target = shops.find((s) => s.id === shopId);
      if (!target) return;
      const nextStatus: Shop['status'] = target.status === 'active' ? 'suspended' : 'active';
      const nowIso = new Date().toISOString();

      setShops((prev) =>
        prev.map((s) => (s.id === shopId ? { ...s, status: nextStatus, updatedAt: nowIso } : s))
      );

      if (firebaseUser && isAdmin) {
        try {
          await updateDoc(doc(db, 'shops', shopId), {
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.UPDATE, `shops/${shopId}`);
          } catch {
            // Logged
          }
        }
      }

      showNotice('info', `${target.name} status set to ${nextStatus}.`);
    },
    [firebaseUser, isAdmin, shops, showNotice]
  );

  const saveProduct = useCallback(
    async (input: ProductFormInput, shop: Shop, existingProductId?: string): Promise<Product> => {
      const nowIso = new Date().toISOString();
      const existing = existingProductId
        ? products.find((p) => p.id === existingProductId)
        : undefined;
      const productId = existing?.id || sanitizeId(`prod_${input.sku.toLowerCase()}_${Date.now()}`, 'prod');
      const specs = input.specsText
        .split('\n')
        .map((line) => clampText(line, 120))
        .filter(Boolean)
        .slice(0, 8);

      const compareNum = input.compareAtPrice.trim() ? Number(input.compareAtPrice) : undefined;
      const sanitizedImages = sanitizeProductImages(input.images, input.imageUrl);
      const primaryImageUrl = sanitizedImages[0] || '';

      const savedProduct: Product = {
        id: productId,
        shopId: shop.id,
        sellerId: shop.ownerId,
        shopName: shop.name,
        shopRatingAvg: shop.ratingAvg,
        title: clampText(input.title, 140),
        sku: clampText(input.sku, 48).toUpperCase(),
        category: input.category,
        description: clampText(input.description, 1000),
        price: Number(input.price),
        compareAtPrice: compareNum,
        stock: Math.round(Number(input.stock)),
        imageUrl: primaryImageUrl,
        images: sanitizedImages,
        specs,
        status: 'active',
        soldCount: existing?.soldCount ?? 0,
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      setProducts((prev) =>
        existing
          ? prev.map((p) => (p.id === productId ? savedProduct : p))
          : [savedProduct, ...prev]
      );

      if (firebaseUser) {
        try {
          const payload: Record<string, unknown> = {
            id: savedProduct.id,
            shopId: savedProduct.shopId,
            sellerId: firebaseUser.uid,
            shopName: savedProduct.shopName,
            shopRatingAvg: savedProduct.shopRatingAvg,
            title: savedProduct.title,
            sku: savedProduct.sku,
            category: savedProduct.category,
            description: savedProduct.description,
            price: savedProduct.price,
            stock: savedProduct.stock,
            imageUrl: savedProduct.imageUrl,
            images: savedProduct.images,
            specs: savedProduct.specs,
            status: 'active',
            soldCount: savedProduct.soldCount,
            updatedAt: serverTimestamp(),
          };
          if (savedProduct.compareAtPrice !== undefined) {
            payload.compareAtPrice = savedProduct.compareAtPrice;
          }
          if (existing) {
            const { id: _id, shopId: _sid, sellerId: _sel, soldCount: _sc, shopName: _sn, shopRatingAvg: _sr, ...updateFields } = payload;
            await updateDoc(doc(db, 'products', productId), updateFields);
          } else {
            await setDoc(doc(db, 'products', productId), {
              ...payload,
              createdAt: serverTimestamp(),
            });
          }
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.WRITE, `products/${productId}`);
          } catch {
            // Logged
          }
        }
      }

      showNotice(
        'success',
        existing ? `Updated "${savedProduct.title}".` : `Published "${savedProduct.title}" to the marketplace.`
      );
      return savedProduct;
    },
    [firebaseUser, products, showNotice]
  );

  const updateProductStock = useCallback(
    async (productId: string, stock: number) => {
      const clamped = Math.max(0, Math.min(100000, Math.round(stock)));
      const nowIso = new Date().toISOString();
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, stock: clamped, updatedAt: nowIso } : p))
      );

      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'products', productId), {
            stock: clamped,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
          } catch {
            // Logged
          }
        }
      }
      showNotice('success', `Inventory updated to ${clamped} units.`);
    },
    [firebaseUser, showNotice]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      const target = products.find((p) => p.id === productId);
      setProducts((prev) => prev.filter((p) => p.id !== productId));

      if (firebaseUser) {
        try {
          await deleteDoc(doc(db, 'products', productId));
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
          } catch {
            // Logged
          }
        }
      }
      if (target) {
        showNotice('info', `Removed "${target.title}" from catalog.`);
      }
    },
    [firebaseUser, products, showNotice]
  );

  const updatePayoutStatus = useCallback(
    async (payoutId: string, status: PayoutStatus) => {
      const target = payouts.find((p) => p.id === payoutId);
      if (!target) return;
      const nowIso = new Date().toISOString();

      setPayouts((prev) =>
        prev.map((p) => (p.id === payoutId ? { ...p, status, updatedAt: nowIso } : p))
      );

      if (firebaseUser && isAdmin) {
        try {
          await updateDoc(doc(db, 'payouts', payoutId), {
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.UPDATE, `payouts/${payoutId}`);
          } catch {
            // Logged
          }
        }
      }
      showNotice('success', `Payout ${target.referenceCode} updated to ${status}.`);
    },
    [firebaseUser, isAdmin, payouts, showNotice]
  );

  const createSettlementPayout = useCallback(
    async (shopId: string) => {
      const shop = shops.find((s) => s.id === shopId);
      if (!shop) return;

      const eligibleOrders = orders.filter(
        (o) => o.shopId === shopId && o.status !== 'cancelled' && o.status !== 'refunded'
      );
      const grossAmount = Number(
        Math.max(250, eligibleOrders.reduce((sum, o) => sum + o.subtotal, 0)).toFixed(2)
      );
      const platformFee = Number((grossAmount * 0.04).toFixed(2));
      const netAmount = Number((grossAmount - platformFee).toFixed(2));
      const payoutId = sanitizeId(`pay_${Date.now()}`, 'pay');
      const referenceCode = `STL-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;
      const nowIso = new Date().toISOString();

      const newPayout: Payout = {
        id: payoutId,
        shopId: shop.id,
        shopName: shop.name,
        sellerId: shop.ownerId,
        orderCount: Math.max(1, eligibleOrders.length),
        grossAmount,
        platformFee,
        netAmount,
        status: 'pending',
        referenceCode,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setPayouts((prev) => [newPayout, ...prev]);

      if (firebaseUser && isAdmin) {
        try {
          await setDoc(doc(db, 'payouts', payoutId), {
            ...newPayout,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.CREATE, `payouts/${payoutId}`);
          } catch {
            // Logged
          }
        }
      }

      showNotice('success', `Scheduled settlement ${referenceCode} for ${shop.name}.`);
    },
    [firebaseUser, isAdmin, orders, shops, showNotice]
  );

  const value = useMemo<MarketplaceContextValue>(
    () => ({
      authReady,
      firebaseConnected,
      firebaseUser,
      userProfile,
      activeRole,
      isAuthenticated,
      isLiveSync,
      isSuperAdmin,
      isAdmin,
      isSeller,
      catalogSource,
      catalogLoading,
      activeUserId,
      activeSellerId,
      shops,
      products,
      cart,
      orders,
      reviews,
      disputes,
      payouts,
      managementRequests,
      notice,
      clearNotice,
      showNotice,
      cartToast,
      dismissCartToast,
      signInWithGoogle,
      registerWithGoogle,
      signInWithEmailPassword,
      registerWithEmailPassword,
      registerPreviewAccount,
      loginPreviewAccount,
      loginManagementSystem,
      submitManagementRequest,
      reviewManagementRequest,
      updateUserProfile,
      signOutUser,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      placeOrder,
      cancelOrder,
      advanceOrderStatus,
      submitReview,
      openDispute,
      resolveDispute,
      saveShop,
      toggleShopStatus,
      saveProduct,
      updateProductStock,
      deleteProduct,
      updatePayoutStatus,
      createSettlementPayout,
    }),
    [
      authReady,
      firebaseConnected,
      firebaseUser,
      userProfile,
      activeRole,
      isAuthenticated,
      isLiveSync,
      isSuperAdmin,
      isAdmin,
      isSeller,
      catalogSource,
      catalogLoading,
      activeUserId,
      activeSellerId,
      shops,
      products,
      cart,
      orders,
      reviews,
      disputes,
      payouts,
      managementRequests,
      notice,
      clearNotice,
      showNotice,
      cartToast,
      dismissCartToast,
      signInWithGoogle,
      registerWithGoogle,
      signInWithEmailPassword,
      registerWithEmailPassword,
      registerPreviewAccount,
      loginPreviewAccount,
      loginManagementSystem,
      submitManagementRequest,
      reviewManagementRequest,
      updateUserProfile,
      signOutUser,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      placeOrder,
      cancelOrder,
      advanceOrderStatus,
      submitReview,
      openDispute,
      resolveDispute,
      saveShop,
      toggleShopStatus,
      saveProduct,
      updateProductStock,
      deleteProduct,
      updatePayoutStatus,
      createSettlementPayout,
    ]
  );

  return <MarketplaceContext.Provider value={value}>{children}</MarketplaceContext.Provider>;
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) {
    throw new Error('useMarketplace must be used inside MarketplaceProvider');
  }
  return ctx;
}
