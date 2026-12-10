"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const database_1 = require("../config/database");
const User_1 = require("../models/User");
const Restaurant_1 = require("../models/Restaurant");
const MenuItem_1 = require("../models/MenuItem");
const RiderProfile_1 = require("../models/RiderProfile");
const wallet_service_1 = require("../services/wallet.service");
const types_1 = require("../types");
const seedDatabase = async () => {
    try {
        await (0, database_1.connectDatabase)();
        console.log('[Seed] Connected to database. Clearing existing seed data...');
        await User_1.User.deleteMany({ email: { $in: ['customer@eateasy.com', 'restaurant@eateasy.com', 'rider@eateasy.com', 'admin@eateasy.com'] } });
        const passwordHash = await bcryptjs_1.default.hash('password123', 10);
        // 1. Create Customer
        const customer = await User_1.User.create({
            name: 'John Doe',
            email: 'customer@eateasy.com',
            password: passwordHash,
            phone: '+12345678901',
            role: types_1.UserRole.CUSTOMER,
            avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
            addresses: [
                {
                    label: 'Home',
                    street: '123 Main Street, Apt 4B',
                    city: 'Metropolis',
                    state: 'NY',
                    postalCode: '10001',
                    isDefault: true,
                    location: {
                        type: 'Point',
                        coordinates: [-73.985130, 40.748817],
                    },
                },
            ],
        });
        // Fund customer wallet with initial ₦15,000 (1500000 kobo)
        await wallet_service_1.walletService.topUpWallet({
            userId: customer._id,
            amount: 1500000,
            reference: `SEED-WELCOME-${Date.now()}`,
            paymentChannel: 'Welcome Promo Bonus',
        });
        console.log('[Seed] Created Customer: customer@eateasy.com (Wallet funded: ₦15,000)');
        // 2. Create Restaurant Owner & Restaurant
        const restOwner = await User_1.User.create({
            name: 'Chef Mario',
            email: 'restaurant@eateasy.com',
            password: passwordHash,
            phone: '+12345678902',
            role: types_1.UserRole.RESTAURANT,
        });
        const restaurant = await Restaurant_1.Restaurant.create({
            ownerId: restOwner._id,
            name: 'Burger & Grill Co.',
            description: 'Gourmet handcrafted burgers, crispy wings, and artisanal shakes.',
            logo: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=200&q=80',
            banner: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1000&q=80',
            cuisines: ['Burgers', 'American', 'Fast Food'],
            address: {
                street: '456 Broadway Blvd',
                city: 'Metropolis',
                state: 'NY',
                postalCode: '10002',
                location: {
                    type: 'Point',
                    coordinates: [-73.987155, 40.745509],
                },
            },
            rating: 4.8,
            ratingCount: 142,
            isOpen: true,
            deliveryFee: 70000,
            minimumOrder: 150000,
            estimatedDeliveryTimeMin: 25,
            isFeatured: true,
        });
        // Menu items
        await MenuItem_1.MenuItem.create([
            {
                restaurantId: restaurant._id,
                name: 'The Classic Cheeseburger',
                description: 'Prime Angus beef patty, cheddar, lettuce, tomato, house secret sauce.',
                price: 350000,
                category: 'Burgers',
                isAvailable: true,
                image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80',
                tags: ['Popular', 'Beef'],
            },
            {
                restaurantId: restaurant._id,
                name: 'BBQ Bacon Smokehouse',
                description: 'Double beef patty, smoked bacon, cheddar, crispy onion rings, BBQ drizzle.',
                price: 450000,
                category: 'Burgers',
                isAvailable: true,
                image: 'https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=600&q=80',
                tags: ['Signature'],
            },
            {
                restaurantId: restaurant._id,
                name: 'Crispy Buffalo Wings (8pcs)',
                description: 'Tossed in signature tangy buffalo sauce, served with blue cheese dip.',
                price: 320000,
                category: 'Sides & Wings',
                isAvailable: true,
                image: 'https://images.unsplash.com/photo-1567620832903-9fc6debc209f?auto=format&fit=crop&w=600&q=80',
                tags: ['Spicy'],
            },
            {
                restaurantId: restaurant._id,
                name: 'Truffle Parmesan Fries',
                description: 'Crispy skin-on fries tossed in white truffle oil, grated parmesan, herbs.',
                price: 180000,
                category: 'Sides & Wings',
                isAvailable: true,
                image: 'https://images.unsplash.com/photo-1576107232684-1279f3908594?auto=format&fit=crop&w=600&q=80',
            },
            {
                restaurantId: restaurant._id,
                name: 'Strawberry Milkshake',
                description: 'Thick handcrafted shake made with real strawberries and vanilla bean gelato.',
                price: 150000,
                category: 'Drinks',
                isAvailable: true,
                image: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=600&q=80',
            },
        ]);
        console.log('[Seed] Created Restaurant: "Burger & Grill Co." with 5 menu items');
        // 3. Create Rider
        const rider = await User_1.User.create({
            name: 'Speedy Sam',
            email: 'rider@eateasy.com',
            password: passwordHash,
            phone: '+12345678903',
            role: types_1.UserRole.RIDER,
            avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=200&q=80',
        });
        await RiderProfile_1.RiderProfile.create({
            userId: rider._id,
            vehicleType: 'MOTORCYCLE',
            vehiclePlate: 'NYC-4921',
            isAvailable: true,
            currentLocation: {
                type: 'Point',
                coordinates: [-73.986000, 40.747000],
            },
            rating: 4.9,
            totalDeliveries: 56,
        });
        console.log('[Seed] Created Rider: rider@eateasy.com');
        // 4. Create Admin
        await User_1.User.create({
            name: 'System Admin',
            email: 'admin@eateasy.com',
            password: passwordHash,
            role: types_1.UserRole.ADMIN,
        });
        console.log('[Seed] Created Admin: admin@eateasy.com');
        console.log('\n=========================================');
        console.log('✅ Seed complete! Test credentials:');
        console.log('Password for all users: password123');
        console.log('Customer:   customer@eateasy.com (₦15,000 balance)');
        console.log('Restaurant: restaurant@eateasy.com');
        console.log('Rider:      rider@eateasy.com');
        console.log('Admin:      admin@eateasy.com');
        console.log('=========================================\n');
        await (0, database_1.disconnectDatabase)();
        process.exit(0);
    }
    catch (error) {
        console.error('[Seed Error]:', error);
        process.exit(1);
    }
};
seedDatabase();
//# sourceMappingURL=seed.js.map