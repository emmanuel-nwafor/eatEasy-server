import { Restaurant } from '../models/Restaurant';
import { MenuItem } from '../models/MenuItem';
import { Order } from '../models/Order';
import { restaurantService, RestaurantService } from './restaurant.service';
import { orderService, OrderService } from './order.service';
import { reviewService, ReviewService } from './review.service';
import { ApiError } from '../utils/api-error';
import { OrderStatus, UserRole } from '../types';

const VENDOR_ROLE = UserRole.RESTAURANT;

export interface IVendorMenuPayload {
  name: string;
  description?: string;
  category: string;
  price: number;
  imageUri?: string;
  isAvailable?: boolean;
  offerDifferentSizes?: boolean;
  sizes?: { name: string; price: number; servesDescription?: string }[];
  extras?: { name: string; price: number }[];
}

export interface IVendorCategoryInput {
  label: string;
  imageUrl?: string;
}

/**
 * Vendor-facing service layer.
 *
 * The vendor app speaks a flat "/vendor" API. This service maps those calls to
 * the restaurant, order and review services so the server keeps one domain.
 */
export class VendorService {
  constructor(
    private readonly restaurantSvc: RestaurantService = restaurantService,
    private readonly orderSvc: OrderService = orderService,
    private readonly reviewSvc: ReviewService = reviewService
  ) {}

  // --------------------------------------------------------------------------
  // Store profile
  // --------------------------------------------------------------------------
  public async getStore(userId: string) {
    return this.restaurantSvc.getMyRestaurant(userId);
  }

  public async updateStore(userId: string, patch: Record<string, any>) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    return this.restaurantSvc.updateRestaurant(
      restaurant._id.toString(),
      userId,
      VENDOR_ROLE,
      patch as any
    );
  }

  public async toggleStore(userId: string) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const isOpen = await this.restaurantSvc.toggleOpenStatus(
      restaurant._id.toString(),
      userId,
      VENDOR_ROLE
    );
    return { isOpen };
  }

  // --------------------------------------------------------------------------
  // Menu items
  // --------------------------------------------------------------------------
  public async listMenu(userId: string) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const items = await MenuItem.find({ restaurantId: restaurant._id }).sort({ createdAt: -1 }).lean();

    return items.map((item: any) => ({
      id: item._id.toString(),
      name: item.name,
      description: item.description || '',
      category: item.category,
      imageUri: item.image,
      offerDifferentSizes: (item.sizeVariants || []).length > 0,
      sizes: (item.sizeVariants || []).map((size: any, index: number) => ({
        id: `${item._id}-size-${index}`,
        name: size.name,
        price: size.price,
        servesDescription: size.servings || '',
      })),
      price: item.price,
      isAvailable: item.isAvailable,
      extras: (item.topUps || []).map((extra: any, index: number) => ({
        id: `${item._id}-extra-${index}`,
        name: extra.name,
        price: extra.price,
      })),
      createdAt: item.createdAt,
    }));
  }

  public async createMenuItem(userId: string, input: IVendorMenuPayload) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);

    return this.restaurantSvc.addMenuItem(
      restaurant._id.toString(),
      userId,
      VENDOR_ROLE,
      this.toMenuItemInput(input) as any
    );
  }

  public async updateMenuItem(userId: string, itemId: string, input: Partial<IVendorMenuPayload>) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);

    return this.restaurantSvc.updateMenuItem(
      restaurant._id.toString(),
      itemId,
      userId,
      VENDOR_ROLE,
      this.toMenuItemInput(input as IVendorMenuPayload) as any
    );
  }

  public async deleteMenuItem(userId: string, itemId: string) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    await this.restaurantSvc.deleteMenuItem(
      restaurant._id.toString(),
      itemId,
      userId,
      VENDOR_ROLE
    );
    return { deleted: true };
  }

  public async setMenuItemAvailability(userId: string, itemId: string, isAvailable?: boolean) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);

    if (typeof isAvailable === 'boolean') {
      const item = await MenuItem.findOne({ _id: itemId, restaurantId: restaurant._id });
      if (!item) throw ApiError.notFound('Menu item not found in this restaurant');
      if (item.isAvailable !== isAvailable) {
        await this.restaurantSvc.toggleMenuItemAvailability(
          restaurant._id.toString(),
          itemId,
          userId,
          VENDOR_ROLE
        );
      }
      const updated = await MenuItem.findById(itemId).lean();
      return { id: itemId, isAvailable: updated?.isAvailable };
    }

    return this.restaurantSvc.toggleMenuItemAvailability(
      restaurant._id.toString(),
      itemId,
      userId,
      VENDOR_ROLE
    );
  }

  private toMenuItemInput(input: Partial<IVendorMenuPayload>) {
    return {
      name: input.name,
      description: input.description,
      price: input.price,
      image: input.imageUri,
      category: input.category,
      isAvailable: input.isAvailable,
      sizeVariants: input.sizes?.map((size) => ({
        name: size.name,
        servings: size.servesDescription,
        price: size.price,
      })),
      topUps: input.extras?.map((extra) => ({
        name: extra.name,
        price: extra.price,
      })),
    };
  }

  // --------------------------------------------------------------------------
  // Menu categories
  // --------------------------------------------------------------------------
  public async listCategories(userId: string) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const itemCategories = await MenuItem.distinct('category', { restaurantId: restaurant._id });

    const saved = ((restaurant as any).menuCategories || []) as {
      label: string;
      imageUrl?: string;
    }[];

    const labels = new Map<string, string | undefined>();
    saved.forEach((category) => labels.set(category.label, category.imageUrl));
    itemCategories.filter(Boolean).forEach((label: string) => {
      if (!labels.has(label)) labels.set(label, undefined);
    });

    return Array.from(labels.entries()).map(([label, imageUrl]) => ({
      label,
      value: label,
      imageUrl,
    }));
  }

  public async createCategory(userId: string, input: IVendorCategoryInput) {
    const label = input.label.trim();
    if (!label) throw ApiError.badRequest('Category name is required');

    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const current = ((restaurant as any).menuCategories || []) as any[];

    if (current.some((category) => category.label.toLowerCase() === label.toLowerCase())) {
      throw ApiError.badRequest('A category with this name already exists');
    }

    current.push({ label, imageUrl: input.imageUrl });
    (restaurant as any).menuCategories = current;
    await restaurant.save();

    return { label, value: label, imageUrl: input.imageUrl };
  }

  public async updateCategory(
    userId: string,
    currentLabel: string,
    input: Partial<IVendorCategoryInput>
  ) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const current = ((restaurant as any).menuCategories || []) as any[];
    const index = current.findIndex(
      (category) => category.label.toLowerCase() === currentLabel.toLowerCase()
    );

    const nextLabel = input.label?.trim() || currentLabel;
    if (!nextLabel) throw ApiError.badRequest('Category name is required');

    const duplicate = current.some(
      (category, itemIndex) =>
        itemIndex !== index && category.label.toLowerCase() === nextLabel.toLowerCase()
    );
    if (duplicate) throw ApiError.badRequest('A category with this name already exists');

    if (index >= 0) {
      current[index] = {
        label: nextLabel,
        imageUrl: input.imageUrl ?? current[index].imageUrl,
      };
    } else {
      current.push({ label: nextLabel, imageUrl: input.imageUrl });
    }

    (restaurant as any).menuCategories = current;
    await restaurant.save();

    if (nextLabel !== currentLabel) {
      await MenuItem.updateMany(
        { restaurantId: restaurant._id, category: currentLabel },
        { $set: { category: nextLabel } }
      );
    }

    return { label: nextLabel, value: nextLabel, imageUrl: input.imageUrl };
  }

  public async deleteCategory(userId: string, label: string) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const current = ((restaurant as any).menuCategories || []) as any[];

    (restaurant as any).menuCategories = current.filter(
      (category) => category.label.toLowerCase() !== label.toLowerCase()
    );
    await restaurant.save();

    // Removing a category also removes its dishes from the live menu.
    await MenuItem.deleteMany({ restaurantId: restaurant._id, category: label });

    return { deleted: true, label };
  }

  // --------------------------------------------------------------------------
  // Orders
  // --------------------------------------------------------------------------
  public async listOrders(userId: string, status?: OrderStatus, page = 1, limit = 20) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    return this.restaurantSvc.getVendorOrders(
      restaurant._id.toString(),
      userId,
      VENDOR_ROLE,
      status,
      page,
      limit
    );
  }

  public async getOrder(userId: string, orderId: string) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const order = await Order.findById(orderId).lean();
    if (!order || order.restaurantId.toString() !== restaurant._id.toString()) {
      throw ApiError.notFound('Order not found for this store');
    }
    return order;
  }

  public async acceptOrder(userId: string, orderId: string) {
    return this.transition(userId, orderId, OrderStatus.CONFIRMED, 'Order accepted by the kitchen');
  }

  public async declineOrder(userId: string, orderId: string, reason: string) {
    return this.transition(
      userId,
      orderId,
      OrderStatus.CANCELLED,
      reason || 'Order declined by the store'
    );
  }

  public async markOrderReady(userId: string, orderId: string) {
    return this.transition(
      userId,
      orderId,
      OrderStatus.READY_FOR_PICKUP,
      'Food is ready for rider pickup'
    );
  }

  public async handOverOrder(userId: string, orderId: string) {
    return this.transition(
      userId,
      orderId,
      OrderStatus.OUT_FOR_DELIVERY,
      'Order handed to the rider'
    );
  }

  private async transition(userId: string, orderId: string, newStatus: OrderStatus, note: string) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const order = await Order.findById(orderId);
    if (!order || order.restaurantId.toString() !== restaurant._id.toString()) {
      throw ApiError.notFound('Order not found for this store');
    }

    return this.orderSvc.updateOrderStatus({
      orderId,
      newStatus,
      actorId: userId,
      actorRole: VENDOR_ROLE,
      note,
    });
  }

  // --------------------------------------------------------------------------
  // Reviews
  // --------------------------------------------------------------------------
  public async listReviews(userId: string, page = 1, limit = 20) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    return this.reviewSvc.getRestaurantReviews(restaurant._id.toString(), page, limit);
  }

  public async replyToReview(userId: string, reviewId: string, reply: string) {
    return this.reviewSvc.replyToReview(reviewId, userId, { reply });
  }

  // --------------------------------------------------------------------------
  // Earnings
  // --------------------------------------------------------------------------
  public async getEarningsSummary(userId: string) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const restaurantId = restaurant._id.toString();

    const [today, week] = await Promise.all([
      this.restaurantSvc.getVendorAnalytics(restaurantId, userId, VENDOR_ROLE, 'today'),
      this.restaurantSvc.getVendorAnalytics(restaurantId, userId, VENDOR_ROLE, 'week'),
    ]);

    const nextSettlement = new Date();
    nextSettlement.setDate(nextSettlement.getDate() + ((8 - nextSettlement.getDay()) % 7 || 7));

    return {
      todayNetEarnings: Math.round(today.netEarnings / 100),
      todayCompletedOrders: today.completedOrders,
      todayDateLabel: new Date().toISOString(),
      heldEarnings: 0,
      nextSettlementDate: nextSettlement.toISOString(),
      lifetimeNetEarnings: Math.round(week.netEarnings / 100),
      paidToBank: 0,
      weekCustomerPayments: Math.round(week.grossRevenue / 100),
      weekServiceFee: Math.round(week.platformCommissionPaid / 100),
      unpaidNetEarnings: Math.round(week.netEarnings / 100),
      serviceFeePercentage: 0.15,
    };
  }

  public async getEarningsBreakdown(userId: string) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const week = await this.restaurantSvc.getVendorAnalytics(
      restaurant._id.toString(),
      userId,
      VENDOR_ROLE,
      'week'
    );

    return week.topSellingDishes.map((dish) => ({
      label: dish.name,
      amount: Math.round(dish.totalRevenue / 100),
    }));
  }

  // --------------------------------------------------------------------------
  // Payout accounts
  // --------------------------------------------------------------------------
  public async listPayoutAccounts(userId: string) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const accounts = ((restaurant as any).payoutAccounts || []) as any[];
    return accounts.map((account) => this.mapPayoutAccount(account));
  }

  public async addPayoutAccount(
    userId: string,
    input: {
      bankName: string;
      bankCode?: string;
      accountNumber: string;
      accountName: string;
      makeDefault?: boolean;
    }
  ) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const accounts = ((restaurant as any).payoutAccounts || []) as any[];
    const makeDefault = input.makeDefault || accounts.length === 0;

    if (makeDefault) {
      accounts.forEach((account) => (account.isDefault = false));
    }

    accounts.push({
      bankName: input.bankName,
      bankCode: input.bankCode,
      accountNumber: input.accountNumber,
      accountName: input.accountName.toUpperCase(),
      isDefault: makeDefault,
    });

    (restaurant as any).payoutAccounts = accounts;
    await restaurant.save();

    return this.listPayoutAccounts(userId);
  }

  public async replaceDefaultPayoutAccount(
    userId: string,
    input: {
      bankName: string;
      bankCode?: string;
      accountNumber: string;
      accountName: string;
    }
  ) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const accounts = ((restaurant as any).payoutAccounts || []) as any[];
    const existing = accounts.find((account) => account.isDefault);

    if (existing) {
      existing.bankName = input.bankName;
      existing.bankCode = input.bankCode;
      existing.accountNumber = input.accountNumber;
      existing.accountName = input.accountName.toUpperCase();
    } else {
      accounts.push({
        ...input,
        accountName: input.accountName.toUpperCase(),
        isDefault: true,
      });
    }

    (restaurant as any).payoutAccounts = accounts;
    await restaurant.save();
    return this.listPayoutAccounts(userId);
  }

  public async setDefaultPayoutAccount(userId: string, accountId: string) {
    const restaurant = await this.restaurantSvc.getMyRestaurant(userId);
    const accounts = ((restaurant as any).payoutAccounts || []) as any[];
    const target = accounts.find((account) => account._id?.toString() === accountId);

    if (!target) throw ApiError.notFound('Payout account not found');

    accounts.forEach((account) => {
      account.isDefault = account._id?.toString() === accountId;
    });

    (restaurant as any).payoutAccounts = accounts;
    await restaurant.save();
    return this.listPayoutAccounts(userId);
  }

  public async getPayoutHistory() {
    // Settlement history comes from the payout provider ledger when connected.
    return [];
  }

  private mapPayoutAccount(account: any) {
    const last4 = String(account.accountNumber || '').slice(-4);
    return {
      id: account._id?.toString(),
      bankName: account.bankName,
      bankCode: account.bankCode,
      maskedNumber: `•••• •••• ${last4}`,
      accountName: account.accountName,
      isDefault: Boolean(account.isDefault),
    };
  }
}

export const vendorService = new VendorService();
