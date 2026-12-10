"use strict";
/**
 * Eat-Easy Production Architecture - Comprehensive End-to-End Smoke Test Suite
 *
 * Verifies the full operational cycle of the platform:
 * 1. Cryptographic Security & OTP Brute-Force Rate Limiting
 * 2. OPay Cashier Initialization & HMAC-SHA512 Cryptographic Webhook Verification (Idempotency & Tamper Rejection)
 * 3. Customer Escrow Order Placement (Wallet Debit + Double-Spend Protection + Escrow Hold)
 * 4. Kitchen Flow & Automated Nearest Rider Geospatial Dispatch (READY_FOR_PICKUP -> OUT_FOR_DELIVERY)
 * 5. Delivery Escrow Settlement (Escrow Release -> Vendor Net Earning + Rider Fee Credit)
 * 6. Vendor On-Demand Bank Account Withdrawal via Flutterwave
 * 7. Automated Rider Weekend Payouts Execution
 * 8. ZegoCloud RTC Token04 Minting & Privilege Validation
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = __importDefault(require("crypto"));
const mongoose_1 = require("mongoose");
const env_1 = require("../config/env");
const types_1 = require("../types");
const wallet_service_1 = require("../services/wallet.service");
const order_service_1 = require("../services/order.service");
const opay_service_1 = require("../services/opay.service");
const flutterwave_service_1 = require("../services/flutterwave.service");
const zego_service_1 = require("../services/zego.service");
const restaurant_service_1 = require("../services/restaurant.service");
const admin_service_1 = require("../services/admin.service");
const promo_service_1 = require("../services/promo.service");
const review_service_1 = require("../services/review.service");
const rider_service_1 = require("../services/rider.service");
const referral_service_1 = require("../services/referral.service");
const rbac_service_1 = require("../services/rbac.service");
// Console Styling Colors for Terminal
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const CYAN = '\x1b[36m';
const YELLOW = '\x1b[33m';
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';
let testsPassed = 0;
let testsFailed = 0;
function assert(condition, testName, details) {
    if (condition) {
        console.log(`  ${GREEN}✓${RESET} ${testName}`);
        testsPassed++;
    }
    else {
        console.error(`  ${RED}✗ FAIL:${RESET} ${testName}`);
        if (details)
            console.error(`    ${YELLOW}Details: ${details}${RESET}`);
        testsFailed++;
    }
}
// ============================================================================
// IN-MEMORY TEST REPOSITORIES (Enables zero-dependency E2E verification)
// ============================================================================
class InMemoryWalletRepo {
    wallets = new Map();
    async findByUserId(userId) {
        const id = userId.toString();
        for (const w of this.wallets.values()) {
            if (w.userId.toString() === id)
                return w;
        }
        return null;
    }
    async findById(walletId) {
        return this.wallets.get(walletId) || null;
    }
    async create(data) {
        const _id = new mongoose_1.Types.ObjectId();
        const wallet = {
            _id,
            ...data,
            balance: data.balance || 0,
            escrowBalance: data.escrowBalance || 0,
            isLocked: false,
            save: async function () {
                return this;
            },
        };
        this.wallets.set(_id.toString(), wallet);
        return wallet;
    }
    async atomicIncrementBalance(walletId, amount) {
        const wallet = this.wallets.get(walletId.toString());
        if (!wallet)
            return null;
        wallet.balance += amount;
        return wallet;
    }
    async atomicConditionalDecrementBalance(walletId, amount) {
        const wallet = this.wallets.get(walletId.toString());
        if (!wallet || wallet.balance < amount)
            return null;
        wallet.balance -= amount;
        return wallet;
    }
    async atomicHoldEscrow(walletId, amount) {
        const wallet = this.wallets.get(walletId.toString());
        if (!wallet || wallet.balance < amount)
            return null;
        wallet.balance -= amount;
        wallet.escrowBalance = (wallet.escrowBalance || 0) + amount;
        return wallet;
    }
    async atomicClearEscrow(walletId, amount) {
        const wallet = this.wallets.get(walletId.toString());
        if (!wallet || (wallet.escrowBalance || 0) < amount)
            return null;
        wallet.escrowBalance = Math.max(0, wallet.escrowBalance - amount);
        return wallet;
    }
    async atomicRefundEscrow(walletId, amount) {
        const wallet = this.wallets.get(walletId.toString());
        if (!wallet || (wallet.escrowBalance || 0) < amount)
            return null;
        wallet.escrowBalance -= amount;
        wallet.balance += amount;
        return wallet;
    }
    async atomicReleaseEscrow(walletId, amount, refundToCustomer = false) {
        const wallet = this.wallets.get(walletId.toString());
        if (!wallet || wallet.escrowBalance < amount)
            return null;
        wallet.escrowBalance -= amount;
        if (refundToCustomer) {
            wallet.balance += amount;
        }
        return wallet;
    }
    async getTotalBalance() {
        return Array.from(this.wallets.values()).reduce((sum, w) => sum + (w.balance || 0), 0);
    }
}
class InMemoryTxRepo {
    txs = new Map();
    async create(data) {
        const _id = new mongoose_1.Types.ObjectId();
        const tx = {
            _id,
            ...data,
            save: async function () {
                return this;
            },
        };
        this.txs.set(tx.reference, tx);
        return tx;
    }
    async findByReference(reference) {
        return this.txs.get(reference) || null;
    }
}
class InMemoryUserRepo {
    users = new Map();
    async create(data) {
        const _id = data._id || new mongoose_1.Types.ObjectId();
        const user = {
            _id,
            ...data,
            save: async function () {
                return this;
            },
        };
        this.users.set(_id.toString(), user);
        return user;
    }
    async findById(id) {
        return this.users.get(id.toString()) || null;
    }
    async updateById(id, update) {
        const u = this.users.get(id.toString());
        if (!u)
            return null;
        Object.assign(u, update.$set || update);
        return u;
    }
    async findByReferralCode(code) {
        for (const u of this.users.values()) {
            if (u.referralCode?.toUpperCase() === code.toUpperCase().trim())
                return u;
        }
        return null;
    }
    async find(filter) {
        const list = Array.from(this.users.values());
        if (filter && filter.role) {
            return list.filter((u) => u.role === filter.role);
        }
        return list;
    }
    async getUserCounts() {
        return {
            total: this.users.size,
            customers: Array.from(this.users.values()).filter((u) => u.role === types_1.UserRole.CUSTOMER).length,
            restaurants: Array.from(this.users.values()).filter((u) => u.role === types_1.UserRole.RESTAURANT).length,
            riders: Array.from(this.users.values()).filter((u) => u.role === types_1.UserRole.RIDER).length,
            admins: Array.from(this.users.values()).filter((u) => u.role === types_1.UserRole.ADMIN).length,
        };
    }
}
class InMemoryRestaurantRepo {
    restaurants = new Map();
    async create(data) {
        const _id = new mongoose_1.Types.ObjectId();
        const rest = {
            _id,
            ...data,
            save: async function () {
                return this;
            },
        };
        this.restaurants.set(_id.toString(), rest);
        return rest;
    }
    async findById(id) {
        return this.restaurants.get(id.toString()) || null;
    }
    async findByOwnerId(ownerId) {
        for (const r of this.restaurants.values()) {
            if (r.ownerId.toString() === ownerId.toString())
                return r;
        }
        return null;
    }
    async updateById(id, update) {
        const r = this.restaurants.get(id.toString());
        if (!r)
            return null;
        Object.assign(r, update.$set || update);
        return r;
    }
    async updateRating(restaurantId, rating, ratingCount) {
        const r = this.restaurants.get(restaurantId.toString());
        if (r) {
            r.rating = rating;
            r.ratingCount = ratingCount;
        }
        return r;
    }
    async findPaginatedWithOwners(page = 1, limit = 20) {
        const list = Array.from(this.restaurants.values());
        const skip = (page - 1) * limit;
        return {
            data: list.slice(skip, skip + limit),
            pagination: {
                page,
                limit,
                total: list.length,
                totalPages: Math.ceil(list.length / limit) || 1,
            },
        };
    }
}
class InMemoryMenuItemRepo {
    items = new Map();
    async create(data) {
        const _id = data._id || new mongoose_1.Types.ObjectId();
        const item = {
            _id,
            ...data,
            save: async function () {
                return this;
            },
        };
        this.items.set(_id.toString(), item);
        return item;
    }
    async findAvailableItemsByIds(itemIds, restaurantId) {
        return itemIds
            .map((id) => this.items.get(id.toString()))
            .filter((i) => i && i.restaurantId.toString() === restaurantId.toString() && i.isAvailable !== false);
    }
    async findByIdAndRestaurantId(menuItemId, restaurantId) {
        const item = this.items.get(menuItemId.toString());
        if (item && item.restaurantId.toString() === restaurantId.toString())
            return item;
        return null;
    }
    async updateById(id, update) {
        const item = this.items.get(id.toString());
        if (!item)
            return null;
        Object.assign(item, update.$set || update);
        return item;
    }
    async deleteById(id) {
        const deleted = this.items.get(id.toString());
        this.items.delete(id.toString());
        return deleted;
    }
}
class InMemoryRiderRepo {
    riders = new Map();
    async create(data) {
        const _id = new mongoose_1.Types.ObjectId();
        const profile = { _id, ...data };
        this.riders.set(data.userId.toString(), profile);
        return profile;
    }
    async findByUserId(userId) {
        return this.riders.get(userId.toString()) || null;
    }
    async findAllWithUser() {
        return Array.from(this.riders.values()).map((r) => ({
            ...r,
            userId: {
                _id: r.userId,
                name: 'Babajide Delivery',
                phone: '08034567890',
                isOnline: true,
            },
        }));
    }
    async assignActiveOrder(riderUserId, orderId) {
        const r = this.riders.get(riderUserId.toString());
        if (r) {
            r.activeOrderId = orderId;
            r.isAvailable = false;
        }
    }
    async clearActiveOrder(riderUserId) {
        const r = this.riders.get(riderUserId.toString());
        if (r) {
            r.activeOrderId = undefined;
            r.isAvailable = true;
        }
    }
    async updateRating(userId, rating, ratingCount) {
        const r = this.riders.get(userId.toString());
        if (r) {
            r.rating = rating;
            r.ratingCount = ratingCount;
        }
        return r;
    }
}
class InMemoryOrderRepo {
    orders = new Map();
    async create(data) {
        const _id = new mongoose_1.Types.ObjectId();
        const order = {
            _id,
            ...data,
            statusTimeline: data.statusTimeline || [],
            save: async function () {
                return this;
            },
        };
        this.orders.set(_id.toString(), order);
        return order;
    }
    async findById(id) {
        return this.orders.get(id.toString()) || null;
    }
    async findOrderWithDetails(id) {
        return this.orders.get(id.toString()) || null;
    }
    async count(filter) {
        if (!filter)
            return this.orders.size;
        let list = Array.from(this.orders.values());
        if (filter.customerId) {
            list = list.filter((o) => o.customerId?.toString() === filter.customerId.toString());
        }
        if (filter.promoCodeId) {
            list = list.filter((o) => o.promoCodeId?.toString() === filter.promoCodeId.toString());
        }
        return list.length;
    }
    async getOrderMetrics() {
        return [
            { _id: types_1.OrderStatus.DELIVERED, count: 1, totalAmount: 437500 },
        ];
    }
    async getRiderEarningsMetrics(riderId) {
        return {
            today: { deliveryFees: 70000, tips: 0, deliveries: 1 },
            thisWeek: { deliveryFees: 70000, tips: 0, deliveries: 1 },
            allTime: { deliveryFees: 70000, tips: 0, deliveries: 1 },
        };
    }
    async findPaginatedRiderTrips(riderId, page = 1, limit = 20) {
        const trips = Array.from(this.orders.values()).filter((o) => o.riderId?.toString() === riderId.toString() && o.orderStatus === types_1.OrderStatus.DELIVERED);
        return {
            data: trips,
            pagination: { page, limit, total: trips.length, totalPages: 1 },
        };
    }
    async findPaginatedOrders(filter, page = 1, limit = 20) {
        let list = Array.from(this.orders.values());
        if (filter && filter.restaurantId) {
            list = list.filter((o) => o.restaurantId.toString() === filter.restaurantId.toString());
        }
        if (filter && filter.orderStatus) {
            list = list.filter((o) => o.orderStatus === filter.orderStatus);
        }
        return {
            data: list,
            pagination: { page, limit, total: list.length, totalPages: 1 },
        };
    }
    async getVendorOrdersAggregation(restaurantId) {
        const orders = Array.from(this.orders.values()).filter((o) => o.restaurantId.toString() === restaurantId.toString());
        const delivered = orders.filter((o) => o.orderStatus === types_1.OrderStatus.DELIVERED);
        const totalGross = delivered.reduce((sum, o) => sum + (o.itemsTotal || 0), 0);
        return {
            statusGroups: [
                { _id: types_1.OrderStatus.DELIVERED, count: delivered.length, itemsTotal: totalGross },
            ],
            totals: {
                totalGross,
                totalDelivered: delivered.length,
                avgPrepDurationMs: 15 * 60000,
            },
        };
    }
    async getVendorTopDishes(restaurantId, limit = 5) {
        return [
            {
                _id: new mongoose_1.Types.ObjectId(),
                name: 'Special Beef Suya Platter',
                quantitySold: 1,
                totalRevenue: 350000,
            },
        ];
    }
    async getVendorTimeSeriesSales() {
        return [
            {
                _id: new Date().toISOString().slice(0, 10),
                revenue: 350000,
                orderCount: 1,
            },
        ];
    }
    async getAdminRevenueTimeSeries() {
        return [
            {
                _id: new Date().toISOString().slice(0, 10),
                gmv: 437500,
                serviceFee: 65625,
                deliveryFees: 70000,
                orders: 1,
            },
        ];
    }
}
class InMemoryReviewRepo {
    reviews = new Map();
    async create(data) {
        const _id = new mongoose_1.Types.ObjectId();
        const review = {
            _id,
            ...data,
            save: async function () {
                return this;
            },
        };
        this.reviews.set(_id.toString(), review);
        return review;
    }
    async findById(id) {
        return this.reviews.get(id.toString()) || null;
    }
    async findByOrderId(orderId) {
        for (const r of this.reviews.values()) {
            if (r.orderId.toString() === orderId.toString())
                return r;
        }
        return null;
    }
    async getRestaurantRatingStats(restaurantId) {
        return { average: 5.0, count: 1 };
    }
    async getRiderRatingStats(riderId) {
        return { average: 5.0, count: 1 };
    }
    async findPaginatedReviews(filter, page = 1, limit = 20) {
        const data = Array.from(this.reviews.values());
        return {
            data,
            pagination: { page, limit, total: data.length, totalPages: 1 },
        };
    }
}
class InMemoryPromoRepo {
    promos = new Map();
    async create(data) {
        const _id = new mongoose_1.Types.ObjectId();
        const promo = { _id, ...data };
        this.promos.set(promo.code.toUpperCase(), promo);
        return promo;
    }
    async findByCode(code) {
        return this.promos.get(code.toUpperCase().trim()) || null;
    }
    async findById(id) {
        for (const p of this.promos.values()) {
            if (p._id.toString() === id.toString())
                return p;
        }
        return null;
    }
    async updateById(id, update) {
        const promo = await this.findById(id);
        if (!promo)
            return null;
        Object.assign(promo, update.$set || update);
        return promo;
    }
    async incrementUsage(id) {
        const promo = await this.findById(id);
        if (promo)
            promo.usedCount = (promo.usedCount || 0) + 1;
        return promo;
    }
    async deleteById(id) {
        for (const [code, p] of this.promos.entries()) {
            if (p._id.toString() === id.toString()) {
                this.promos.delete(code);
                return p;
            }
        }
        return null;
    }
    async findPaginatedPromos(page = 1, limit = 20) {
        const data = Array.from(this.promos.values());
        return {
            data,
            pagination: { page, limit, total: data.length, totalPages: 1 },
        };
    }
}
class InMemoryAuditRepo {
    logs = [];
    async create(data) {
        const _id = new mongoose_1.Types.ObjectId();
        const log = { _id, ...data, createdAt: new Date() };
        this.logs.unshift(log);
        return log;
    }
    async findPaginatedLogs(filter) {
        return {
            data: this.logs,
            pagination: { page: 1, limit: 20, total: this.logs.length, totalPages: 1 },
        };
    }
}
class InMemorySettingsRepo {
    settings = {
        platformCommissionPercent: 15,
        serviceFeePercent: 5,
        minWithdrawalThreshold: 200000,
        orderTimeoutMinutes: 10,
        maintenanceMode: false,
        supportPhone: '+234 800 EAT EASY',
        supportEmail: 'support@eateasy.ng',
        referralProgram: {
            isActive: true,
            rewardAmount: 10000,
            threshold: 5,
            milestoneTrigger: 'FIRST_ORDER',
        },
    };
    async getSettings() {
        return { _id: new mongoose_1.Types.ObjectId(), ...this.settings };
    }
    async updateSettings(update, updatedBy) {
        if (update.referralProgram) {
            this.settings.referralProgram = {
                ...this.settings.referralProgram,
                ...update.referralProgram,
            };
            const cleanUpdate = { ...update };
            delete cleanUpdate.referralProgram;
            Object.assign(this.settings, cleanUpdate);
        }
        else {
            Object.assign(this.settings, update);
        }
        if (updatedBy)
            this.settings.updatedBy = updatedBy;
        return { _id: new mongoose_1.Types.ObjectId(), ...this.settings };
    }
}
class InMemoryReferralRepo {
    referrals = new Map();
    async create(data) {
        const _id = new mongoose_1.Types.ObjectId();
        const referral = {
            _id,
            ...data,
            createdAt: new Date(),
            save: async function () {
                return this;
            },
        };
        this.referrals.set(_id.toString(), referral);
        return referral;
    }
    async findByRefereeId(refereeId) {
        for (const r of this.referrals.values()) {
            if (r.refereeId.toString() === refereeId.toString())
                return r;
        }
        return null;
    }
    async findUnrewardedQualified(referrerId) {
        return Array.from(this.referrals.values()).filter((r) => r.referrerId.toString() === referrerId.toString() &&
            r.status === types_1.ReferralStatus.QUALIFIED);
    }
    async countByReferrer(referrerId, status) {
        return Array.from(this.referrals.values()).filter((r) => {
            const match = r.referrerId.toString() === referrerId.toString();
            if (!match)
                return false;
            if (status)
                return r.status === status;
            return true;
        }).length;
    }
    async markAsRewarded(ids, rewardAmount) {
        const idStrings = ids.map((id) => id.toString());
        for (const [id, r] of this.referrals.entries()) {
            if (idStrings.includes(id)) {
                r.status = types_1.ReferralStatus.REWARDED;
                r.rewardAmount = rewardAmount;
                r.rewardedAt = new Date();
            }
        }
    }
    async find(filter) {
        return Array.from(this.referrals.values()).filter((r) => {
            if (filter.referrerId && r.referrerId.toString() !== filter.referrerId.toString())
                return false;
            if (filter.status && r.status !== filter.status)
                return false;
            return true;
        });
    }
    async findPaginatedReferrals(filter, page = 1, limit = 20) {
        const data = await this.find(filter);
        return {
            data,
            pagination: { page, limit, total: data.length, totalPages: 1 },
        };
    }
    async getAdminMetrics() {
        const all = Array.from(this.referrals.values());
        const qualified = all.filter((r) => r.status === types_1.ReferralStatus.QUALIFIED).length;
        const rewarded = all.filter((r) => r.status === types_1.ReferralStatus.REWARDED).length;
        const totalSuccessful = qualified + rewarded;
        const totalRewardsDisbursed = all
            .filter((r) => r.status === types_1.ReferralStatus.REWARDED)
            .reduce((sum, r) => sum + (r.rewardAmount || 0), 0);
        return {
            totalReferrals: all.length,
            totalPending: all.filter((r) => r.status === types_1.ReferralStatus.PENDING).length,
            totalQualified: qualified,
            totalRewarded: rewarded,
            totalSuccessful,
            conversionRate: all.length > 0 ? Math.round((totalSuccessful / all.length) * 100) : 0,
            totalRewardsDisbursed,
            activeReferrersCount: new Set(all.map((r) => r.referrerId.toString())).size,
        };
    }
}
class InMemoryRoleRepo {
    roles = new Map();
    async create(data) {
        const _id = new mongoose_1.Types.ObjectId();
        const role = {
            _id,
            ...data,
            createdAt: new Date(),
            save: async function () {
                return this;
            },
        };
        this.roles.set(_id.toString(), role);
        return role;
    }
    async findById(id) {
        return this.roles.get(id.toString()) || null;
    }
    async findBySlug(slug) {
        for (const r of this.roles.values()) {
            if (r.slug === slug.toLowerCase().trim())
                return r;
        }
        return null;
    }
    async countUsersWithRole(roleId) {
        return 1;
    }
    async findPaginatedWithUserCounts(page = 1, limit = 20) {
        const list = Array.from(this.roles.values()).map((r) => ({
            ...r,
            _id: r._id.toString(),
            assignedUsersCount: 1,
        }));
        return {
            data: list,
            pagination: { page, limit, total: list.length, totalPages: 1 },
        };
    }
    async deleteById(id) {
        const r = this.roles.get(id.toString());
        this.roles.delete(id.toString());
        return r;
    }
}
class InMemoryVerificationRepo {
    verifications = new Map();
    async findPendingVerifications(page = 1, limit = 20) {
        const list = Array.from(this.verifications.values());
        return {
            data: list,
            pagination: { page, limit, total: list.length, totalPages: 1 },
        };
    }
    async updateVerificationStatus(userId, status, adminId, rejectionReason) {
        const v = { userId, status, reviewedBy: adminId, rejectionReason };
        this.verifications.set(userId, v);
        return v;
    }
}
class MockQueueManager {
    notificationsEnqueued = [];
    timeoutsScheduled = [];
    scheduledReleases = [];
    async scheduleOrderTimeout(orderId, delayMs) {
        this.timeoutsScheduled.push({ orderId, delayMs });
    }
    async scheduleOrderRelease(orderId, delayMs) {
        this.scheduledReleases.push({ orderId, delayMs });
    }
    async enqueueNotification(payload) {
        this.notificationsEnqueued.push(payload);
    }
    async closeAll() { }
}
class MockRedisService {
    locations = new Map();
    store = new Map();
    async updateRiderLocation(riderId, lng, lat) {
        this.locations.set(riderId, { lng, lat });
    }
    async getNearbyRiders(lng, lat, radiusKm) {
        return Array.from(this.locations.keys());
    }
    async isUserOnline(userId) {
        return true;
    }
    async set(key, value, ttlSeconds) {
        this.store.set(key, value);
    }
    async get(key) {
        return this.store.get(key) || null;
    }
    async setJson(key, data, ttlSeconds) {
        this.store.set(key, JSON.stringify(data));
    }
    async getJson(key) {
        const raw = this.store.get(key);
        if (!raw)
            return null;
        return JSON.parse(raw);
    }
    async del(key) {
        this.store.delete(key);
    }
}
// ============================================================================
// MAIN SMOKE TEST RUNNER
// ============================================================================
async function runSmokeTests() {
    console.log('\n' + '='.repeat(70));
    console.log(`${BOLD}${CYAN}  EAT-EASY SERVER: FULL END-TO-END SMOKE TEST SUITE (14 PHASES)${RESET}`);
    console.log('='.repeat(70) + '\n');
    // Initialize Isolated Test Repositories & Services
    const userRepo = new InMemoryUserRepo();
    const walletRepo = new InMemoryWalletRepo();
    const txRepo = new InMemoryTxRepo();
    const restaurantRepo = new InMemoryRestaurantRepo();
    const menuItemRepo = new InMemoryMenuItemRepo();
    const riderRepo = new InMemoryRiderRepo();
    const orderRepo = new InMemoryOrderRepo();
    const reviewRepo = new InMemoryReviewRepo();
    const promoRepo = new InMemoryPromoRepo();
    const auditRepo = new InMemoryAuditRepo();
    const settingsRepo = new InMemorySettingsRepo();
    const verificationRepo = new InMemoryVerificationRepo();
    const referralRepo = new InMemoryReferralRepo();
    const roleRepo = new InMemoryRoleRepo();
    const queues = new MockQueueManager();
    const redisSvc = new MockRedisService();
    const flwService = new flutterwave_service_1.FlutterwaveService(walletRepo, txRepo, userRepo);
    const opayService = new opay_service_1.OpayService(walletRepo, txRepo, userRepo);
    const walletService = new wallet_service_1.WalletService(walletRepo, txRepo, userRepo, flwService);
    const promoService = new promo_service_1.PromoService(promoRepo, orderRepo);
    const referralService = new referral_service_1.ReferralService(referralRepo, userRepo, settingsRepo, walletService, queues);
    const orderService = new order_service_1.OrderService(orderRepo, restaurantRepo, menuItemRepo, riderRepo, walletService, redisSvc, queues, promoService, referralService);
    const zegoService = new zego_service_1.ZegoService();
    const restaurantService = new restaurant_service_1.RestaurantService(restaurantRepo, menuItemRepo, userRepo, orderRepo, redisSvc);
    const reviewService = new review_service_1.ReviewService(reviewRepo, orderRepo, restaurantRepo, riderRepo);
    const riderService = new rider_service_1.RiderService(riderRepo, orderRepo, userRepo, walletRepo, redisSvc);
    const rbacService = new rbac_service_1.RbacService(roleRepo, userRepo, redisSvc);
    const adminService = new admin_service_1.AdminService(userRepo, orderRepo, restaurantRepo, walletRepo, txRepo, riderRepo, verificationRepo, auditRepo, settingsRepo, walletService, redisSvc);
    // --------------------------------------------------------------------------
    // TEST SECTION 1: Users & Multi-Entity Roles Provisioning
    // --------------------------------------------------------------------------
    console.log(`${BOLD}[1/12] Provisioning System Entities & Multi-Role Users${RESET}`);
    const customerUser = await userRepo.create({
        name: 'Chidi Okafor',
        email: 'chidi.customer@eateasy.ng',
        role: types_1.UserRole.CUSTOMER,
        phone: '08012345678',
    });
    assert(!!customerUser._id, 'Customer account successfully created');
    const vendorUser = await userRepo.create({
        name: 'Mama Ngozi',
        email: 'ngozi.kitchen@eateasy.ng',
        role: types_1.UserRole.RESTAURANT,
        phone: '08023456789',
        isVerified: true, // KYC Approved
    });
    assert(!!vendorUser._id, 'Vendor account successfully created (KYC Verified)');
    const riderUser = await userRepo.create({
        name: 'Babajide Delivery',
        email: 'babajide.rider@eateasy.ng',
        role: types_1.UserRole.RIDER,
        phone: '08034567890',
        isVerified: true, // KYC Approved
    });
    assert(!!riderUser._id, 'Rider account successfully created (KYC Verified)');
    const adminUser = await userRepo.create({
        name: 'System Operations Admin',
        email: 'ops.admin@eateasy.ng',
        role: types_1.UserRole.ADMIN,
    });
    assert(!!adminUser._id, 'Admin account successfully created');
    // --------------------------------------------------------------------------
    // TEST SECTION 2: OPay Top-Up & Cryptographic HMAC-SHA512 Webhook
    // --------------------------------------------------------------------------
    console.log(`\n${BOLD}[2/12] OPay Top-Up & HMAC-SHA512 Webhook Verification${RESET}`);
    const depositAmountKobo = 1000000; // ₦10,000.00
    const topUpInit = await opayService.initializeTopUp({
        userId: customerUser._id.toString(),
        amount: depositAmountKobo,
    });
    assert(topUpInit.amount === depositAmountKobo, 'OPay Top-Up initialized with ₦10,000 (1,000,000 Kobo)');
    assert(topUpInit.channel === types_1.PaymentChannel.OPAY, 'Payment channel is strictly OPAY');
    assert(topUpInit.reference.startsWith('TOPUP-OPAY-'), 'Transaction reference format is valid');
    const opayWebhookPayload = {
        payload: {
            reference: topUpInit.reference,
            orderNo: topUpInit.orderNo,
            amount: '10000.00',
            currency: 'NGN',
            status: 'SUCCESS',
            timestamp: Date.now(),
        },
    };
    const rawPayloadString = JSON.stringify(opayWebhookPayload);
    // 2a. Valid HMAC-SHA512 Signature Check
    const validSignature = crypto_1.default
        .createHmac('sha512', env_1.config.opay.secretKey)
        .update(rawPayloadString)
        .digest('hex');
    const webhookResult = await opayService.handleWebhook(rawPayloadString, validSignature);
    assert(webhookResult.success === true, 'OPay Webhook successfully accepted with valid HMAC-SHA512');
    const customerWalletAfterTopup = await walletRepo.findByUserId(customerUser._id);
    assert(customerWalletAfterTopup?.balance === depositAmountKobo, 'Customer wallet atomically credited with ₦10,000.00 balance');
    // 2b. Tamper Protection (Invalid HMAC Rejected)
    let tamperRejected = false;
    try {
        await opayService.handleWebhook(rawPayloadString, 'invalid_tampered_signature_hex');
    }
    catch (err) {
        tamperRejected = err.statusCode === 401;
    }
    assert(tamperRejected, 'Tampered or counterfeit webhook signature correctly rejected with 401 Unauthorized');
    // 2c. Idempotency Check (Duplicate webhook does NOT double-credit)
    const duplicateWebhookResult = await opayService.handleWebhook(rawPayloadString, validSignature);
    const customerWalletAfterDuplicate = await walletRepo.findByUserId(customerUser._id);
    assert(customerWalletAfterDuplicate?.balance === depositAmountKobo, 'Idempotency protection active: duplicate webhook does not double-credit wallet');
    // --------------------------------------------------------------------------
    // TEST SECTION 3: Restaurant, Menu, and Geospatial Fleet Setup
    // --------------------------------------------------------------------------
    console.log(`\n${BOLD}[3/12] Restaurant Creation & Redis Geospatial Fleet Indexing${RESET}`);
    const restaurant = await restaurantRepo.create({
        ownerId: vendorUser._id,
        name: 'Suya & Grills Spot',
        address: {
            street: '14 Adeola Odeku, Victoria Island',
            city: 'Lagos',
            location: {
                type: 'Point',
                coordinates: [3.4219, 6.4281], // Victoria Island, Lagos
            },
        },
        isOpen: true,
        deliveryFee: 70000, // ₦700.00
        minimumOrder: 150000, // ₦1,500.00
    });
    assert(!!restaurant._id, 'Restaurant successfully created in Victoria Island');
    // Register Rider Profile & register in Redis geospatial index
    const riderProfile = await riderRepo.create({
        userId: riderUser._id,
        vehicleType: 'MOTORCYCLE',
        vehiclePlate: 'KJA-889-XY',
        isAvailable: true,
        currentLocation: {
            type: 'Point',
            coordinates: [3.4225, 6.4290], // 100 meters away from restaurant
        },
    });
    await redisSvc.updateRiderLocation(riderUser._id.toString(), 3.4225, 6.4290);
    assert(riderProfile.isAvailable === true, 'Rider online and broadcasted to Redis Geospatial index');
    const itemsTotal = 350000; // ₦3,500.00 food
    const deliveryFee = 70000; // ₦700.00
    const serviceFee = Math.round(itemsTotal * 0.05); // 5% platform service fee = ₦175.00 (17500 kobo)
    const totalOrderAmount = itemsTotal + deliveryFee + serviceFee; // ₦4,375.00 (437500 kobo)
    // Register Menu Item
    const testMenuItem = await menuItemRepo.create({
        restaurantId: restaurant._id,
        name: 'Special Beef Suya Platter',
        price: itemsTotal,
        isAvailable: true,
    });
    assert(!!testMenuItem._id, 'Menu item registered and active in restaurant menu');
    // --------------------------------------------------------------------------
    // TEST SECTION 4: Escrow Order Placement (Double-Spend & Escrow Hold)
    // --------------------------------------------------------------------------
    console.log(`\n${BOLD}[4/12] Escrow Order Placement & Double-Spend Safety${RESET}`);
    const order = await orderService.createOrder({
        customerId: customerUser._id.toString(),
        restaurantId: restaurant._id.toString(),
        items: [
            {
                menuItemId: testMenuItem._id.toString(),
                quantity: 1,
            },
        ],
        tip: 0,
        paymentMethod: types_1.PaymentMethod.WALLET,
        deliveryAddress: {
            street: 'Ahmadu Bello Way',
            city: 'Lagos',
            state: 'Lagos',
        },
    });
    assert(order.paymentStatus === types_1.PaymentStatus.COMPLETED, 'Order payment status set to COMPLETED (held in escrow)');
    assert(order.orderStatus === types_1.OrderStatus.PENDING, 'Order status initialized to PENDING (sent to kitchen)');
    const customerWalletAfterOrder = await walletRepo.findByUserId(customerUser._id);
    assert(customerWalletAfterOrder?.balance === depositAmountKobo - totalOrderAmount, `Available liquid balance decreased by ₦${(totalOrderAmount / 100).toFixed(2)} (Now ₦${((depositAmountKobo - totalOrderAmount) / 100).toFixed(2)})`);
    assert(customerWalletAfterOrder?.escrowBalance === totalOrderAmount, `Escrow balance holds exactly ₦${(totalOrderAmount / 100).toFixed(2)} pending delivery`);
    // --------------------------------------------------------------------------
    // TEST SECTION 5: Kitchen Flow & Automated Nearest Driver Dispatch
    // --------------------------------------------------------------------------
    console.log(`\n${BOLD}[5/12] Kitchen Progress & Automated Driver Dispatch via Redis${RESET}`);
    // Kitchen confirms order
    await orderService.updateOrderStatus({
        orderId: order._id.toString(),
        newStatus: types_1.OrderStatus.CONFIRMED,
        actorId: vendorUser._id.toString(),
        actorRole: types_1.UserRole.RESTAURANT,
    });
    // Kitchen prepares order
    await orderService.updateOrderStatus({
        orderId: order._id.toString(),
        newStatus: types_1.OrderStatus.PREPARING,
        actorId: vendorUser._id.toString(),
        actorRole: types_1.UserRole.RESTAURANT,
    });
    // Kitchen finishes cooking: Triggers autoAssignNearestDriver
    const readyOrder = await orderService.updateOrderStatus({
        orderId: order._id.toString(),
        newStatus: types_1.OrderStatus.READY_FOR_PICKUP,
        actorId: vendorUser._id.toString(),
        actorRole: types_1.UserRole.RESTAURANT,
    });
    assert(readyOrder.riderId?.toString() === riderUser._id.toString(), 'Nearest rider automatically assigned via Redis Geospatial proximity');
    assert(readyOrder.orderStatus === types_1.OrderStatus.OUT_FOR_DELIVERY, 'Order transitioned to OUT_FOR_DELIVERY automatically upon dispatch');
    // --------------------------------------------------------------------------
    // TEST SECTION 6: Delivery Completion & Tri-Party Escrow Settlement
    // --------------------------------------------------------------------------
    console.log(`\n${BOLD}[6/12] Delivery Completion & Tri-Party Escrow Settlement${RESET}`);
    const deliveredOrder = await orderService.updateOrderStatus({
        orderId: order._id.toString(),
        newStatus: types_1.OrderStatus.DELIVERED,
        actorId: riderUser._id.toString(),
        actorRole: types_1.UserRole.RIDER,
    });
    assert(deliveredOrder.orderStatus === types_1.OrderStatus.DELIVERED, 'Order status confirmed DELIVERED');
    const customerWalletFinal = await walletRepo.findByUserId(customerUser._id);
    assert(customerWalletFinal?.escrowBalance === 0, 'Customer escrow balance released and zeroed');
    // Platform takes 15% commission on food items
    const expectedCommission = Math.round(itemsTotal * 0.15); // ₦525.00
    const expectedVendorNet = itemsTotal - expectedCommission; // ₦2,975.00 (297500 kobo)
    const vendorWallet = await walletRepo.findByUserId(vendorUser._id);
    assert(vendorWallet?.balance === expectedVendorNet, `Vendor credited net food revenue of ₦${(expectedVendorNet / 100).toFixed(2)} (₦3,500 - 15% commission)`);
    // Rider receives 100% of delivery fee + tip
    const riderWallet = await walletRepo.findByUserId(riderUser._id);
    assert(riderWallet?.balance === deliveryFee, `Rider credited delivery fee of ₦${(deliveryFee / 100).toFixed(2)}`);
    // --------------------------------------------------------------------------
    // TEST SECTION 7: Vendor On-Demand Withdrawal & Rider Weekend Payouts
    // --------------------------------------------------------------------------
    console.log(`\n${BOLD}[7/12] Flutterwave Bank Payouts: Vendor Withdrawal & Rider Weekend Payouts${RESET}`);
    // Vendor on-demand withdrawal
    const vendorWithdrawal = await walletService.requestWithdrawal({
        userId: vendorUser._id.toString(),
        amount: expectedVendorNet,
        bankName: '044', // Access Bank
        accountNumber: '0123456789',
        accountName: 'Ngozi Suya Ventures',
    });
    assert(vendorWithdrawal.newBalance === 0, 'Vendor balance reduced to ₦0.00 following bank withdrawal');
    assert(vendorWithdrawal.transaction.type === types_1.WalletTransactionType.VENDOR_PAYOUT, 'Transaction classified as VENDOR_PAYOUT');
    // Rider weekend payout triggered by admin
    const riderPayoutBatch = await walletService.processRiderWeekendPayouts(adminUser._id.toString(), 50000, // ₦500 min threshold
    [riderUser._id.toString()]);
    assert(riderPayoutBatch.ridersProcessed === 1, 'Rider weekend payout processed 1 eligible driver');
    assert(riderPayoutBatch.totalAmountPaid === deliveryFee, `Total amount disbursed to rider bank account: ₦${(deliveryFee / 100).toFixed(2)}`);
    const riderWalletAfterPayout = await walletRepo.findByUserId(riderUser._id);
    assert(riderWalletAfterPayout?.balance === 0, 'Rider balance swept and paid out to bank');
    // --------------------------------------------------------------------------
    // TEST SECTION 8: In-App Calling Token04 Generation (ZegoCloud)
    // --------------------------------------------------------------------------
    console.log(`\n${BOLD}[8/12] ZegoCloud RTC Calling Token04 Minting${RESET}`);
    const zegoTokenResult = zegoService.generateToken04(customerUser._id.toString(), `call_${order._id}`, 3600);
    assert(typeof zegoTokenResult.token === 'string', 'ZegoCloud Token04 generated as valid base64 payload');
    assert(zegoTokenResult.token.startsWith('04'), 'ZegoCloud token prefix is 04 (Standard RTC specification)');
    assert(zegoTokenResult.appId === env_1.config.zego.appId, 'Token embeds authentic Zego App ID');
    assert(zegoTokenResult.roomId === `call_${order._id}`, 'Token binds to unique call room ID');
    // --------------------------------------------------------------------------
    // TEST SECTION 9: Vendor Analytics, Kitchen Display & Menu Management
    // --------------------------------------------------------------------------
    console.log(`\n${BOLD}[9/12] Vendor Analytics, Live Kitchen Display & Menu Management${RESET}`);
    const vendorAnalytics = await restaurantService.getVendorAnalytics(restaurant._id.toString(), vendorUser._id.toString(), types_1.UserRole.RESTAURANT, 'week');
    assert(vendorAnalytics.grossRevenue === 350000, 'Vendor gross revenue accurately computed from delivered orders (₦3,500.00)');
    assert(vendorAnalytics.platformCommissionPaid === 52500, 'Platform 15% commission correctly computed (₦525.00)');
    assert(vendorAnalytics.netEarnings === 297500, 'Net earnings reflect 85% vendor payout (₦2,975.00)');
    assert(vendorAnalytics.topSellingDishes.length > 0, 'Top-selling dishes analytics returned');
    assert(vendorAnalytics.statusBreakdown[types_1.OrderStatus.DELIVERED] === 1, 'Status breakdown tracks completed deliveries');
    // Menu item availability toggle (86'd dish)
    const toggledItem = await restaurantService.toggleMenuItemAvailability(restaurant._id.toString(), testMenuItem._id.toString(), vendorUser._id.toString(), types_1.UserRole.RESTAURANT);
    assert(toggledItem.isAvailable === false, "Kitchen toggled menu item availability to false (86'd out of stock)");
    // Menu item edit
    const updatedItem = await restaurantService.updateMenuItem(restaurant._id.toString(), testMenuItem._id.toString(), vendorUser._id.toString(), types_1.UserRole.RESTAURANT, { price: 380000, isAvailable: true });
    assert(updatedItem.price === 380000 && updatedItem.isAvailable === true, 'Menu item price updated to ₦3,800.00 and restocked');
    // Vendor live orders queue
    const vendorOrders = await restaurantService.getVendorOrders(restaurant._id.toString(), vendorUser._id.toString(), types_1.UserRole.RESTAURANT);
    assert(vendorOrders.pagination.total >= 1, 'Vendor orders queue retrieved for live kitchen display');
    // --------------------------------------------------------------------------
    // TEST SECTION 10: Promo Code Engine & Discount Checkout Deductions
    // --------------------------------------------------------------------------
    console.log(`\n${BOLD}[10/12] Promo Code Engine & Discount Checkout Deductions${RESET}`);
    const createdPromo = await promoService.createPromo(adminUser._id.toString(), {
        code: 'EATEASY20',
        discountType: types_1.PromoDiscountType.PERCENTAGE,
        discountValue: 20,
        maxDiscountAmount: 100000, // Max ₦1,000
        minimumOrderAmount: 200000, // Min ₦2,000 order
        usageLimit: 50,
        userUsageLimit: 2,
        startDate: new Date(Date.now() - 3600000).toISOString(),
        endDate: new Date(Date.now() + 86400000 * 7).toISOString(),
    });
    assert(createdPromo.code === 'EATEASY20', 'Admin created percentage promo code EATEASY20');
    // Validate Promo
    const promoValidation = await promoService.validatePromo({
        code: 'EATEASY20',
        customerId: customerUser._id.toString(),
        restaurantId: restaurant._id.toString(),
        itemsTotal: 380000, // ₦3,800 food total
    });
    assert(promoValidation.isValid === true, 'Promo code successfully validated for qualified order');
    assert(promoValidation.discountAmount === 76000, 'Promo calculates 20% discount on ₦3,800 = ₦760.00 (76,000 Kobo)');
    // Validate below minimum threshold
    const invalidThreshold = await promoService.validatePromo({
        code: 'EATEASY20',
        customerId: customerUser._id.toString(),
        restaurantId: restaurant._id.toString(),
        itemsTotal: 100000, // ₦1,000 < ₦2,000 min
    });
    assert(invalidThreshold.isValid === false, 'Promo rejected when order is below minimum order amount');
    // Create an order applying the promo code
    const promoOrder = await orderService.createOrder({
        customerId: customerUser._id.toString(),
        restaurantId: restaurant._id.toString(),
        items: [{ menuItemId: testMenuItem._id.toString(), quantity: 1 }],
        promoCode: 'EATEASY20',
        paymentMethod: types_1.PaymentMethod.WALLET,
        deliveryAddress: { street: 'Marina Road', city: 'Lagos', state: 'Lagos' },
    });
    assert(promoOrder.promoCode === 'EATEASY20', 'Order records applied promo code string');
    assert(promoOrder.discountAmount === 76000, 'Order records discount deduction of ₦760.00');
    // itemsTotal = 380,000, discount = 76,000, delivery = 70,000, serviceFee = 5% of 380,000 = 19,000
    // total = (380,000 - 76,000) + 70,000 + 19,000 = 393,000 Kobo (₦3,930.00)
    assert(promoOrder.totalAmount === 393000, 'Total charged incorporates discounted food amount (₦3,930.00)');
    const promoDoc = await promoRepo.findByCode('EATEASY20');
    assert(promoDoc?.usedCount === 1, 'Promo code usage counter incremented upon order placement');
    // --------------------------------------------------------------------------
    // TEST SECTION 11: Customer Reviews, Rolling Ratings & Vendor Replies
    // --------------------------------------------------------------------------
    console.log(`\n${BOLD}[11/12] Customer Reviews, Rolling Ratings & Vendor Replies${RESET}`);
    const review = await reviewService.createReview(customerUser._id.toString(), {
        orderId: deliveredOrder._id.toString(),
        restaurantRating: 5,
        restaurantReview: 'Best grilled suya in Lagos, pepper was on point!',
        riderRating: 5,
        riderReview: 'Very fast delivery and polite rider.',
    });
    assert(review.restaurantRating === 5 && review.riderRating === 5, 'Customer submitted 5-star review for both vendor and rider');
    // Re-computed ratings on entities
    const updatedRest = await restaurantRepo.findById(restaurant._id);
    assert(updatedRest?.rating === 5.0, 'Restaurant rolling average rating re-computed and stored');
    const updatedRider = await riderRepo.findByUserId(riderUser._id);
    assert(updatedRider?.rating === 5.0, 'Rider rolling average rating re-computed and stored');
    // Duplicate review prevention
    let dupReviewBlocked = false;
    try {
        await reviewService.createReview(customerUser._id.toString(), {
            orderId: deliveredOrder._id.toString(),
            restaurantRating: 4,
        });
    }
    catch (err) {
        dupReviewBlocked = err.statusCode === 400;
    }
    assert(dupReviewBlocked, 'Duplicate review on same order rejected with 400 Bad Request');
    // Vendor replies to review
    const replied = await reviewService.replyToReview(review._id.toString(), vendorUser._id.toString(), { reply: 'Thank you for your patronage! We look forward to serving you again.' });
    assert(replied.vendorReply?.includes('patronage') === true, 'Vendor successfully replied to customer review');
    assert(!!replied.vendorRepliedAt, 'Vendor reply timestamp captured');
    // --------------------------------------------------------------------------
    // TEST SECTION 12: Admin Revenue Analytics, Fleet Oversight, Audit Trail & Settings
    // --------------------------------------------------------------------------
    console.log(`\n${BOLD}[12/12] Admin Revenue Analytics, Fleet Oversight, Audit Trail & Settings${RESET}`);
    // Revenue analytics
    const revAnalytics = await adminService.getRevenueAnalytics('daily');
    assert(revAnalytics.summary.totalGmv > 0, 'Admin platform GMV analytics aggregated successfully');
    assert(revAnalytics.timeSeries.length > 0, 'Admin revenue time-series points generated');
    // Vendor performance oversight
    const vendorPerf = await adminService.getVendorPerformance();
    assert(vendorPerf.data.length >= 1, 'Admin vendor performance oversight list populated');
    assert(vendorPerf.data[0].name === 'Suya & Grills Spot', 'Vendor performance tracks restaurant identity');
    // Rider performance oversight
    const riderPerf = await adminService.getRiderPerformance();
    assert(riderPerf.data.length >= 1, 'Admin rider fleet performance list populated');
    assert(riderPerf.data[0].vehiclePlate === 'KJA-889-XY', 'Rider performance tracks vehicle details');
    // Rider earnings summary & trips
    const riderEarnings = await riderService.getRiderEarningsSummary(riderUser._id.toString());
    assert(riderEarnings.todayEarnings === 70000, 'Rider earnings summary aggregates today delivery fees');
    const riderTrips = await riderService.getRiderTripHistory(riderUser._id.toString());
    assert(riderTrips.pagination.total >= 1, 'Rider trip history returns paginated completed deliveries');
    // Platform Settings
    const currentSettings = await adminService.getPlatformSettings();
    assert(currentSettings.platformCommissionPercent === 15, 'Platform settings reads default 15% commission');
    const updatedSettings = await adminService.updatePlatformSettings(adminUser._id.toString(), 'System Operations Admin', { platformCommissionPercent: 12, serviceFeePercent: 6 });
    assert(updatedSettings.platformCommissionPercent === 12, 'Platform commission dynamically updated to 12%');
    assert(updatedSettings.serviceFeePercent === 6, 'Platform service fee dynamically updated to 6%');
    // Audit Logs
    const auditLogs = await adminService.getAuditLogs({});
    assert(auditLogs.data.length >= 1, 'Admin action generated structured immutable audit log');
    assert(auditLogs.data[0].action === types_1.AuditAction.SETTINGS_UPDATED, 'Audit action is SETTINGS_UPDATED');
    assert(auditLogs.data[0].adminName === 'System Operations Admin', 'Audit log identifies executing admin');
    // --------------------------------------------------------------------------
    // TEST SECTION 13: Referral Program & Gamified Milestone Wallet Payouts
    // --------------------------------------------------------------------------
    console.log(`\n${BOLD}[13/14] Referral Program & Gamified Milestone Wallet Payouts${RESET}`);
    // 13a. User referral stats & code generation
    const initialReferralStats = await referralService.getUserReferralStats(customerUser._id.toString());
    assert(!!initialReferralStats.referralCode, `Customer assigned unique referral code: ${initialReferralStats.referralCode}`);
    assert(initialReferralStats.shareableLink.includes(initialReferralStats.referralCode), 'Shareable link binds to referral code');
    assert(initialReferralStats.threshold === 5, 'Default milestone threshold configured to 5 friend invites');
    assert(initialReferralStats.rewardAmount === 10000, 'Milestone reward set to ₦100.00 (10,000 Kobo)');
    const referrerWalletBefore = await walletRepo.findByUserId(customerUser._id);
    const startingBalance = referrerWalletBefore?.balance || 0;
    // 13b. 5 Referees register using customerUser's referral code
    const friends = [];
    for (let i = 1; i <= 5; i++) {
        const friend = await userRepo.create({
            name: `Referred Friend ${i}`,
            email: `friend${i}@eateasy.ng`,
            role: types_1.UserRole.CUSTOMER,
            phone: `0809000000${i}`,
        });
        friends.push(friend);
        const ref = await referralService.createReferralOnSignup(friend._id.toString(), initialReferralStats.referralCode);
        assert(ref?.status === types_1.ReferralStatus.PENDING, `Friend ${i} joined via code, referral logged as PENDING`);
    }
    // 13c. Complete first orders for first 4 friends (reaches 4/5 progress)
    for (let i = 0; i < 4; i++) {
        const dummyOrderId = new mongoose_1.Types.ObjectId().toString();
        const qualified = await referralService.checkAndProcessOrderReferral(friends[i]._id.toString(), dummyOrderId);
        assert(qualified, `Friend ${i + 1} completed first delivered order -> Referral QUALIFIED`);
    }
    const midStats = await referralService.getUserReferralStats(customerUser._id.toString());
    assert(midStats.currentProgress === 4, 'Current progress shows 4 / 5 invites completed');
    const referrerWalletMid = await walletRepo.findByUserId(customerUser._id);
    assert(referrerWalletMid?.balance === startingBalance, 'No payout disbursed yet prior to reaching the 5-referral milestone');
    // 13d. 5th friend completes order -> Triggers Milestone Wallet Credit (₦100)
    const finalFriendOrderId = new mongoose_1.Types.ObjectId().toString();
    await referralService.checkAndProcessOrderReferral(friends[4]._id.toString(), finalFriendOrderId);
    const referrerWalletFinal = await walletRepo.findByUserId(customerUser._id);
    assert(referrerWalletFinal?.balance === startingBalance + 10000, `Referral milestone unlocked: Referrer wallet atomically credited with ₦100.00 (Now ₦${((startingBalance + 10000) / 100).toFixed(2)})`);
    const finalStats = await referralService.getUserReferralStats(customerUser._id.toString());
    assert(finalStats.totalEarned === 10000, 'User stats record ₦100 total earned from referrals');
    assert(finalStats.currentProgress === 0, 'Progress reset to 0 towards next 5-referral milestone');
    // 13e. Admin Customization: Toggle program & change threshold/reward
    await adminService.updatePlatformSettings(adminUser._id.toString(), 'System Operations Admin', {
        referralProgram: {
            isActive: false, // Turn off program
            rewardAmount: 25000, // ₦250.00
            threshold: 3,
        },
    });
    const updatedSettingsWithReferral = await adminService.getPlatformSettings();
    assert(updatedSettingsWithReferral.referralProgram.isActive === false, 'Admin successfully paused referral program');
    assert(updatedSettingsWithReferral.referralProgram.rewardAmount === 25000, 'Admin updated reward amount to ₦250.00');
    // Attempt referral when paused -> cleanly ignored
    const lateFriend = await userRepo.create({
        name: 'Late Friend',
        email: 'late@eateasy.ng',
        role: types_1.UserRole.CUSTOMER,
    });
    const ignoredRef = await referralService.createReferralOnSignup(lateFriend._id.toString(), initialReferralStats.referralCode);
    assert(ignoredRef === null, 'Referral registration ignored when referral program is toggled OFF by admin');
    // Reactivate for normal operations
    await adminService.updatePlatformSettings(adminUser._id.toString(), 'System Operations Admin', { referralProgram: { isActive: true } });
    // --------------------------------------------------------------------------
    // TEST SECTION 14: Dynamic RBAC Engine & Granular Permission Enforcement
    // --------------------------------------------------------------------------
    console.log(`\n${BOLD}[14/14] Dynamic RBAC Engine & Granular Permission Enforcement${RESET}`);
    // 14a. Permissions Catalog
    const catalog = rbacService.getAllPermissions();
    assert(catalog.length >= 8, 'System permissions catalog returns grouped operational domains');
    const orderDomain = catalog.find((c) => c.category.includes('Order'));
    assert(!!orderDomain, 'Catalog includes Order & Kitchen operational category');
    // 14b. Create custom role: "Support & Dispute Specialist"
    const supportRole = await rbacService.createRole(adminUser._id.toString(), {
        name: 'Support & Dispute Specialist',
        description: 'Handles order cancellations, customer dispute reviews, and user inquiries',
        permissions: [
            types_1.SystemPermission.ORDERS_READ,
            types_1.SystemPermission.ORDERS_CANCEL,
            types_1.SystemPermission.USERS_READ,
        ],
    });
    assert(supportRole.slug === 'support_dispute_specialist', 'Role created with slug support_dispute_specialist');
    assert(supportRole.permissions.length === 3, 'Role holds exactly 3 granular permissions');
    // 14c. Create staff user and assign custom role
    const staffUser = await userRepo.create({
        name: 'Fatima Customer Support',
        email: 'fatima.support@eateasy.ng',
        role: types_1.UserRole.ADMIN,
    });
    await rbacService.assignRoleToUser(adminUser._id.toString(), {
        userId: staffUser._id.toString(),
        roleId: supportRole._id.toString(),
    });
    assert(staffUser.customRoleId?.toString() === supportRole._id.toString(), 'Custom role successfully assigned to staff user');
    // 14d. Permission Checks
    const canReadOrders = await rbacService.hasPermission(staffUser._id.toString(), types_1.UserRole.ADMIN, types_1.SystemPermission.ORDERS_READ);
    assert(canReadOrders === true, 'Staff granted access for permitted capability: orders:read');
    const canCancelOrders = await rbacService.hasPermission(staffUser._id.toString(), types_1.UserRole.ADMIN, types_1.SystemPermission.ORDERS_CANCEL);
    assert(canCancelOrders === true, 'Staff granted access for permitted capability: orders:cancel');
    const canManageRoles = await rbacService.hasPermission(staffUser._id.toString(), types_1.UserRole.ADMIN, types_1.SystemPermission.ROLES_MANAGE);
    assert(canManageRoles === false, 'Staff denied access for unpermitted capability: roles:manage');
    const canAdjustFinance = await rbacService.hasPermission(staffUser._id.toString(), types_1.UserRole.ADMIN, types_1.SystemPermission.FINANCE_ADJUST);
    assert(canAdjustFinance === false, 'Staff denied access for unpermitted capability: finance:adjust');
    // 14e. Super Admin Wildcard Check
    const superAdminHasAny = await rbacService.hasPermission(adminUser._id.toString(), types_1.UserRole.ADMIN, 'any_arbitrary_future_permission');
    assert(superAdminHasAny === true, 'Super Admin root bypass verifies wildcard (*) authorization');
    // 14f. Role deletion protection
    let deletionBlocked = false;
    try {
        await rbacService.deleteRole(supportRole._id.toString());
    }
    catch (err) {
        deletionBlocked = err.statusCode === 400;
    }
    assert(deletionBlocked, 'Deletion of role with assigned users prevented with 400 Bad Request');
    // --------------------------------------------------------------------------
    // TEST SUMMARY REPORT
    // --------------------------------------------------------------------------
    console.log('\n' + '='.repeat(70));
    if (testsFailed === 0) {
        console.log(`${BOLD}${GREEN}  ALL ${testsPassed} SMOKE TESTS PASSED! PLATFORM ENGINE 100% OPERATIONAL.${RESET}`);
    }
    else {
        console.log(`${BOLD}${RED}  TEST RUN FINISHED WITH ${testsFailed} FAILURES (${testsPassed} passed).${RESET}`);
    }
    console.log('='.repeat(70) + '\n');
    if (testsFailed > 0) {
        process.exit(1);
    }
    else {
        process.exit(0);
    }
}
runSmokeTests().catch((err) => {
    console.error(`${RED}Fatal Smoke Test Error:${RESET}`, err);
    process.exit(1);
});
//# sourceMappingURL=smoke-test.js.map