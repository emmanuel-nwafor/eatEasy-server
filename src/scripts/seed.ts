import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { User } from '../models/User';
import { Restaurant } from '../models/Restaurant';
import { MenuItem } from '../models/MenuItem';
import { RiderProfile } from '../models/RiderProfile';
import { Order } from '../models/Order';
import { Review } from '../models/Review';
import { walletService } from '../services/wallet.service';
import { UserRole, OrderStatus, PaymentMethod, PaymentStatus } from '../types';

const SEEDED_EMAILS = [
  'customer@eateasy.com',
  'restaurant@eateasy.com',
  'rider@eateasy.com',
  'admin@eateasy.com',
];

const seedDatabase = async () => {
  try {
    await connectDatabase();
    console.log('[Seed] Connected to database. Clearing existing seed data...');

    // Remove the previous seed run, including its store, menu, orders and reviews.
    const oldUsers = await User.find({ email: { $in: SEEDED_EMAILS } }).select('_id');
    const oldRestaurants = await Restaurant.find({
      ownerId: { $in: oldUsers.map((user) => user._id) },
    }).select('_id');
    const oldRestaurantIds = oldRestaurants.map((restaurant) => restaurant._id);

    await Order.deleteMany({ restaurantId: { $in: oldRestaurantIds } });
    await Review.deleteMany({ restaurantId: { $in: oldRestaurantIds } });
    await MenuItem.deleteMany({ restaurantId: { $in: oldRestaurantIds } });
    await Restaurant.deleteMany({ _id: { $in: oldRestaurantIds } });
    await User.deleteMany({ email: { $in: SEEDED_EMAILS } });

    const passwordHash = await bcrypt.hash('password123', 10);

    // 1. Create Customer
    const customer = await User.create({
      name: 'John Doe',
      email: 'customer@eateasy.com',
      password: passwordHash,
      phone: '+12345678901',
      role: UserRole.CUSTOMER,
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
    await walletService.topUpWallet({
      userId: customer._id,
      amount: 1500000,
      reference: `SEED-WELCOME-${Date.now()}`,
      paymentChannel: 'Welcome Promo Bonus',
    });
    console.log('[Seed] Created Customer: customer@eateasy.com (Wallet funded: ₦15,000)');

    // 2. Create Restaurant Owner & Restaurant
    const restOwner = await User.create({
      name: 'Chef Mario',
      email: 'restaurant@eateasy.com',
      password: passwordHash,
      phone: '+12345678902',
      role: UserRole.RESTAURANT,
    });

    const restaurant = await Restaurant.create({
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
      openingHours: { open: '08:00', close: '22:00' },
      deliveryFee: 70000,
      minimumOrder: 150000,
      estimatedDeliveryTimeMin: 25,
      isFeatured: true,
      menuCategories: [
        { label: 'Burgers', imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=200&q=80' },
        { label: 'Sides & Wings', imageUrl: 'https://images.unsplash.com/photo-1567620832903-9fc6debc209f?auto=format&fit=crop&w=200&q=80' },
        { label: 'Soups', imageUrl: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=200&q=80' },
        { label: 'Drinks', imageUrl: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=200&q=80' },
        { label: 'Desserts', imageUrl: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=200&q=80' },
      ],
      payoutAccounts: [
        {
          bankName: 'GTBank',
          bankCode: '058',
          accountNumber: '0123456789',
          accountName: 'Chef Mario',
          isDefault: true,
        },
      ],
    });

    // Menu items
    const menuItems = await MenuItem.create([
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
      {
        restaurantId: restaurant._id,
        name: 'Pepper Soup (Catfish)',
        description: 'Hot and spicy catfish pepper soup with local herbs.',
        price: 450000,
        category: 'Soups',
        isAvailable: true,
        image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=600&q=80',
        isPopular: true,
        preparationTimeMin: 25,
      },
      {
        restaurantId: restaurant._id,
        name: 'Chicken Shawarma Wrap',
        description: 'Grilled chicken, coleslaw and garlic sauce in a warm wrap.',
        price: 250000,
        originalPrice: 300000,
        category: 'Burgers',
        isAvailable: true,
        image: 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=600&q=80',
        isPopular: true,
        sizeVariants: [
          { name: 'Small', servings: '1 Person', price: 250000 },
          { name: 'Large', servings: '2 People', price: 420000 },
        ],
        topUps: [
          { name: 'Extra chicken', description: '', price: 100000, category: 'Proteins' },
          { name: 'Extra sauce', description: '', price: 30000, category: 'Sauces' },
        ],
      },
      {
        restaurantId: restaurant._id,
        name: 'Chocolate Lava Cake',
        description: 'Warm chocolate cake with a soft molten centre.',
        price: 180000,
        category: 'Desserts',
        isAvailable: false,
        image: 'https://images.unsplash.com/photo-1624353365286-3f8d62daad51?auto=format&fit=crop&w=600&q=80',
      },
      {
        restaurantId: restaurant._id,
        name: 'Fresh Orange Juice',
        description: 'Freshly squeezed oranges, no added sugar.',
        price: 120000,
        category: 'Drinks',
        isAvailable: true,
        image: 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=600&q=80',
        isJustForYou: true,
      },
    ]);
    console.log(
      `[Seed] Created Restaurant: "Burger & Grill Co." with ${menuItems.length} menu items and 5 categories`
    );

    // 3. Create Rider
    const rider = await User.create({
      name: 'Speedy Sam',
      email: 'rider@eateasy.com',
      password: passwordHash,
      phone: '+12345678903',
      role: UserRole.RIDER,
      avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=200&q=80',
    });

    await RiderProfile.create({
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
    await User.create({
      name: 'System Admin',
      email: 'admin@eateasy.com',
      password: passwordHash,
      role: UserRole.ADMIN,
    });
    console.log('[Seed] Created Admin: admin@eateasy.com');

    // 5. Orders in every status, so the vendor app has a full live queue
    const day = 24 * 60 * 60 * 1000;
    const orderSpecs: {
      status: OrderStatus;
      daysAgo: number;
      lines: { item: any; quantity: number }[];
      customerNotes?: string;
      cancellationReason?: string;
    }[] = [
      {
        status: OrderStatus.PENDING,
        daysAgo: 0,
        lines: [
          { item: menuItems[0], quantity: 1 },
          { item: menuItems[4], quantity: 1 },
        ],
        customerNotes: 'Please add extra ketchup.',
      },
      {
        status: OrderStatus.CONFIRMED,
        daysAgo: 0,
        lines: [{ item: menuItems[6], quantity: 2 }],
      },
      {
        status: OrderStatus.PREPARING,
        daysAgo: 0,
        lines: [
          { item: menuItems[1], quantity: 1 },
          { item: menuItems[3], quantity: 1 },
        ],
        customerNotes: 'No pepper on the fries.',
      },
      {
        status: OrderStatus.READY_FOR_PICKUP,
        daysAgo: 1,
        lines: [{ item: menuItems[2], quantity: 1 }],
      },
      {
        status: OrderStatus.OUT_FOR_DELIVERY,
        daysAgo: 1,
        lines: [{ item: menuItems[0], quantity: 3 }],
      },
      {
        status: OrderStatus.DELIVERED,
        daysAgo: 2,
        lines: [
          { item: menuItems[0], quantity: 2 },
          { item: menuItems[4], quantity: 2 },
        ],
      },
      {
        status: OrderStatus.DELIVERED,
        daysAgo: 4,
        lines: [
          { item: menuItems[1], quantity: 1 },
          { item: menuItems[2], quantity: 1 },
        ],
      },
      {
        status: OrderStatus.DELIVERED,
        daysAgo: 7,
        lines: [
          { item: menuItems[6], quantity: 2 },
          { item: menuItems[8], quantity: 2 },
        ],
      },
      {
        status: OrderStatus.CANCELLED,
        daysAgo: 5,
        lines: [{ item: menuItems[5], quantity: 1 }],
        cancellationReason: 'Customer changed their mind',
      },
    ];

    const orderDocs = orderSpecs.map((spec, index) => {
        const placedAt = new Date(Date.now() - spec.daysAgo * day - (index + 1) * 5 * 60 * 1000);
        const items = spec.lines.map((line) => ({
          menuItemId: line.item._id,
          name: line.item.name,
          price: line.item.price,
          quantity: line.quantity,
          imageUrl: line.item.image,
        }));
        const itemsTotal = items.reduce((sum, line) => sum + line.price * line.quantity, 0);
        const deliveryFee = 70000;
        const serviceFee = Math.round(itemsTotal * 0.03);

        return {
          orderNumber: `EE-${placedAt.getFullYear()}-${1000 + index}`,
          customerId: customer._id,
          restaurantId: restaurant._id,
          riderId: rider._id,
          items,
          itemsTotal,
          deliveryFee,
          serviceFee,
          totalAmount: itemsTotal + deliveryFee + serviceFee,
          paymentMethod: PaymentMethod.WALLET,
          paymentStatus:
            spec.status === OrderStatus.CANCELLED
              ? PaymentStatus.REFUNDED
              : PaymentStatus.COMPLETED,
          orderStatus: spec.status,
          deliveryAddress: {
            street: '123 Main Street, Apt 4B',
            city: 'Metropolis',
            state: 'NY',
            postalCode: '10001',
            contactPhone: '+12345678901',
            location: {
              type: 'Point',
              coordinates: [-73.98513, 40.748817],
            },
          },
          customerNotes: spec.customerNotes,
          cancellationReason: spec.cancellationReason,
          statusTimeline: [
            { status: OrderStatus.PENDING, timestamp: placedAt, note: 'Order placed' },
            ...(spec.status === OrderStatus.PENDING
              ? []
              : [
                  {
                    status: spec.status,
                    timestamp: new Date(placedAt.getTime() + 10 * 60 * 1000),
                  },
                ]),
          ],
        };
    });

    const orders = await Order.create(orderDocs as any[]);
    console.log(`[Seed] Created ${orders.length} orders (PENDING to CANCELLED)`);

    // 6. Reviews on delivered orders (one already answered by the vendor)
    const deliveredOrders = orders.filter((order) => order.orderStatus === OrderStatus.DELIVERED);

    await Review.create([
      {
        orderId: deliveredOrders[0]._id,
        customerId: customer._id,
        restaurantId: restaurant._id,
        riderId: rider._id,
        restaurantRating: 5,
        restaurantReview: 'The cheeseburger was hot and juicy. The fries were perfect.',
        riderRating: 5,
        riderReview: 'Fast and polite delivery.',
      },
      {
        orderId: deliveredOrders[1]._id,
        customerId: customer._id,
        restaurantId: restaurant._id,
        riderId: rider._id,
        restaurantRating: 4,
        restaurantReview: 'Good food, but the wings were a little cold.',
        riderRating: 4,
        riderReview: 'Okay delivery.',
        vendorReply: 'Thank you for the feedback. We now send wings in a warmer pack.',
        vendorRepliedAt: new Date(),
      },
      {
        orderId: deliveredOrders[2]._id,
        customerId: customer._id,
        restaurantId: restaurant._id,
        riderId: rider._id,
        restaurantRating: 5,
        restaurantReview: 'Best shawarma in town. The juice was fresh.',
        riderRating: 5,
      },
    ]);
    console.log('[Seed] Created 3 reviews (1 with a vendor reply)');

    console.log('\n=========================================');
    console.log('✅ Seed complete! Test credentials:');
    console.log('Password for all users: password123');
    console.log('Customer:   customer@eateasy.com (₦15,000 balance)');
    console.log('Restaurant: restaurant@eateasy.com (9 menu items, 9 orders, 3 reviews)');
    console.log('Rider:      rider@eateasy.com');
    console.log('Admin:      admin@eateasy.com');
    console.log('=========================================\n');

    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error('[Seed Error]:', error);
    process.exit(1);
  }
};

seedDatabase();
