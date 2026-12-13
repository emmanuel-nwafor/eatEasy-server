/**
 * OpenAPI 3 specification for the Eat-Easy core API.
 * Served by Swagger UI at /docs and as JSON at /docs.json.
 */

type Operation = {
  tags: string[];
  summary: string;
  security?: { bearerAuth: [] }[];
  parameters?: any[];
  requestBody?: any;
  responses?: any;
};

const ok = { 200: { description: 'Success' } };
const created = { 201: { description: 'Created' } };
const noContent = { 204: { description: 'No content' } };
const badRequest = { 400: { description: 'Validation error' } };
const unauthorized = { 401: { description: 'Unauthorized' } };
const forbidden = { 403: { description: 'Forbidden' } };
const notFound = { 404: { description: 'Not found' } };
const auth = [{ bearerAuth: [] }];

function op(
  method: 'get' | 'post' | 'put' | 'patch' | 'delete',
  tag: string,
  summary: string,
  options: Partial<Operation> = {}
) {
  return {
    method,
    tag,
    summary,
    options: {
      tags: [tag],
      summary,
      security: options.security ?? auth,
      parameters: options.parameters,
      requestBody: options.requestBody,
      responses: options.responses ?? ok,
    },
  };
}

const pathId = (name = 'id') => ({
  name,
  in: 'path',
  required: true,
  schema: { type: 'string' },
  description: `The ${name}`,
});

/**
 * Request body examples. Swagger UI reads the example to pre-fill the body and
 * builds the schema from it, so a tester can press "Try it out" and send a
 * valid body without typing any JSON.
 */
const REQUEST_EXAMPLES = {
  'Account details': {
    name: 'Ada Obi',
    email: 'vendor@eateasy.com',
    password: 'Password123!',
    phone: '+2348012345678',
    role: 'RESTAURANT',
  },
  'Email and password': { email: 'vendor@eateasy.com', password: 'password123' },
  'Google credential token': { idToken: 'eyJhbGciOiJSUzI1NiIsImtpZCI6ImFiYyJ9...', role: 'CUSTOMER' },
  'Destination and purpose': { destination: 'vendor@eateasy.com', purpose: 'LOGIN' },
  'Destination and code': { destination: 'vendor@eateasy.com', code: '482913', purpose: 'LOGIN' },
  'Profile fields': {
    name: 'Chef Mario',
    phone: '+2348012345678',
    avatar: 'https://res.cloudinary.com/eat-easy/image/upload/avatar.jpg',
  },
  PIN: { pin: '2468' },
  Address: {
    label: 'Home',
    street: '12 Ogui Road',
    city: 'Enugu',
    state: 'Enugu',
    postalCode: '400102',
    isDefault: true,
    location: { type: 'Point', coordinates: [7.4985, 6.4402] },
  },
  'Account email': { email: 'vendor@eateasy.com' },
  'Email, code and new password': {
    email: 'vendor@eateasy.com',
    code: '482913',
    password: 'NewPassword123!',
  },
  'Email and code': { email: 'vendor@eateasy.com', code: '482913' },
  'Restaurant details': {
    name: 'Burger & Grill Co.',
    description: 'Gourmet handcrafted burgers and crispy wings.',
    cuisines: ['Burgers', 'Fast Food'],
    address: {
      street: '456 Broadway Blvd',
      city: 'Enugu',
      state: 'Enugu',
      postalCode: '400102',
      location: { type: 'Point', coordinates: [7.4985, 6.4402] },
    },
    deliveryFee: 70000,
    minimumOrder: 150000,
    estimatedDeliveryTimeMin: 25,
  },
  'Restaurant fields': {
    name: 'Burger & Grill Co.',
    description: 'Gourmet handcrafted burgers and crispy wings.',
    isOpen: true,
    deliveryFee: 70000,
    minimumOrder: 150000,
    estimatedDeliveryTimeMin: 25,
    openingHours: { open: '08:00', close: '22:00' },
  },
  'Menu item': {
    name: 'The Classic Cheeseburger',
    description: 'Prime beef patty, cheddar, lettuce and house sauce.',
    price: 350000,
    category: 'Burgers',
    image: 'https://res.cloudinary.com/eat-easy/image/upload/burger.jpg',
    isAvailable: true,
    tags: ['Popular'],
    sizeVariants: [{ name: 'Regular', servings: '1 Person', price: 350000 }],
    topUps: [{ name: 'Extra cheese', description: '', price: 10000 }],
  },
  'Menu item fields': {
    name: 'The Classic Cheeseburger',
    price: 370000,
    isAvailable: true,
  },
  'Order details': {
    restaurantId: '66f1a2b3c4d5e6f7a8b9c0d1',
    items: [
      {
        menuItemId: '66f2a2b3c4d5e6f7a8b9c0d2',
        quantity: 2,
        specialInstructions: 'No onions',
        size: 'Regular',
        topUps: ['Extra cheese'],
      },
    ],
    deliveryAddress: {
      street: '5 Zik Avenue',
      city: 'Enugu',
      state: 'Enugu',
      postalCode: '400102',
      contactPhone: '+2348012345678',
    },
    paymentMethod: 'WALLET',
    customerNotes: 'Call me at the gate',
    tip: 20000,
    isScheduled: false,
    isGift: false,
  },
  Status: { status: 'PREPARING', note: 'Kitchen started the order' },
  'Rider id': { riderId: '66f3a2b3c4d5e6f7a8b9c0d3' },
  'Amount and provider': {
    amount: 500000,
    reference: 'TOPUP-2026-0001',
    paymentChannel: 'Bank Transfer / Card',
  },
  'Order and amount': { orderId: '66f4a2b3c4d5e6f7a8b9c0d4', pin: '2468' },
  'Amount and bank': {
    amount: 1000000,
    bankName: 'GTBank',
    accountNumber: '0123456789',
    accountName: 'Chef Mario',
  },
  Amount: {
    amount: 500000,
    returnUrl: 'https://eateasy.app/wallet/topup/success',
    cancelUrl: 'https://eateasy.app/wallet/topup/cancel',
  },
  'Amount and purpose': {
    amount: 500000,
    paymentType: 'card',
    redirectUrl: 'https://eateasy.app/wallet/topup/success',
  },
  Review: {
    orderId: '66f4a2b3c4d5e6f7a8b9c0d4',
    restaurantRating: 5,
    restaurantReview: 'Hot food and fast delivery.',
    riderRating: 5,
    riderReview: 'Polite and quick.',
  },
  Reply: { reply: 'Thank you! We are glad you liked it.' },
  'Promo code and amount': {
    code: 'EASY10',
    restaurantId: '66f1a2b3c4d5e6f7a8b9c0d1',
    itemsTotal: 500000,
  },
  'Promo code': {
    code: 'EASY10',
    discountType: 'PERCENTAGE',
    discountValue: 10,
    minimumOrderAmount: 200000,
    startDate: '2026-12-01T00:00:00.000Z',
    endDate: '2027-01-31T23:59:59.000Z',
    usageLimit: 500,
    userUsageLimit: 1,
    isActive: true,
  },
  Coordinates: { longitude: 7.4985, latitude: 6.4402 },
  Document: {
    documentType: 'BUSINESS_REGISTRATION',
    documentUrl: 'https://res.cloudinary.com/eat-easy/image/upload/cac-cert.pdf',
    publicId: 'eat-easy/verifications/cac-cert',
  },
  'Review decision': { status: 'VERIFIED', rejectionReason: '' },
  Participant: {
    type: 'CUSTOMER_RESTAURANT',
    recipientId: '66f5a2b3c4d5e6f7a8b9c0d5',
    recipientRole: 'CUSTOMER',
    orderId: '66f4a2b3c4d5e6f7a8b9c0d4',
  },
  Message: { text: 'Your order is on the way.', messageType: 'TEXT' },
  Callee: {
    receiverId: '66f5a2b3c4d5e6f7a8b9c0d5',
    receiverRole: 'CUSTOMER',
    orderId: '66f4a2b3c4d5e6f7a8b9c0d4',
    callType: 'AUDIO',
  },
  Room: { roomId: 'room-66f4-0001', effectiveTimeInSeconds: 3600 },
  'Accept or reject': { response: 'ACCEPT' },
  Settings: {
    platformCommissionPercent: 12,
    serviceFeePercent: 3,
    minWithdrawalThreshold: 100000,
    orderTimeoutMinutes: 15,
    maintenanceMode: false,
    supportPhone: '+2348012345678',
    supportEmail: 'support@eateasy.app',
  },
  'Block flag': { isBlocked: true },
  Reason: { reason: 'Customer asked to cancel the order' },
  Adjustment: {
    userId: '66f5a2b3c4d5e6f7a8b9c0d5',
    amount: 500000,
    reason: 'Goodwill refund',
    type: 'CREDIT',
  },
  Config: { payoutDay: 'SUNDAY', minPayoutThreshold: 500000, autoPayoutEnabled: true },
  'Payout batch': { riderUserIds: ['66f3a2b3c4d5e6f7a8b9c0d3'] },
  Decision: { userId: '66f6a2b3c4d5e6f7a8b9c0d6', approved: true, rejectionReason: '' },
  Role: {
    name: 'Support Lead',
    slug: 'support-lead',
    description: 'Handles customer complaints',
    permissions: ['roles:manage'],
  },
  'User and role': {
    userId: '66f5a2b3c4d5e6f7a8b9c0d5',
    roleId: '66f7a2b3c4d5e6f7a8b9c0d7',
  },
  'Role fields': {
    name: 'Support Lead',
    description: 'Handles reviews and complaints',
    permissions: ['roles:manage'],
  },
} as const;

type RequestDescription = keyof typeof REQUEST_EXAMPLES;

/** Build a JSON schema from an example value. */
const schemaFromExample = (value: any): any => {
  if (Array.isArray(value)) {
    return { type: 'array', items: value.length ? schemaFromExample(value[0]) : {} };
  }

  if (value !== null && typeof value === 'object') {
    const properties: Record<string, any> = {};
    Object.keys(value).forEach((key) => {
      properties[key] = schemaFromExample((value as Record<string, any>)[key]);
    });
    return { type: 'object', properties, required: Object.keys(properties) };
  }

  if (typeof value === 'number') return { type: 'number', example: value };
  if (typeof value === 'boolean') return { type: 'boolean', example: value };

  if (typeof value === 'string') {
    if (/^\S+@\S+\.\S+$/.test(value)) return { type: 'string', format: 'email', example: value };
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      return { type: 'string', format: 'date-time', example: value };
    }
    return { type: 'string', example: value };
  }

  return {};
};

const body = (example: any, required = true) => ({
  required,
  content: {
    'application/json': {
      schema: schemaFromExample(example),
      example,
    },
  },
});

/** Build a documented request body from a named example. */
const jsonBody = (description: RequestDescription, required = true) => {
  const example = REQUEST_EXAMPLES[description];
  return { ...body(example, required), description };
};

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

const ROUTES: Record<string, Partial<Record<HttpMethod, any>>> = {};

function add(path: string, method: HttpMethod, result: any) {
  ROUTES[path] = ROUTES[path] || {};
  (ROUTES[path] as Record<string, any>)[method] = result.options;
}

// Auth
add('/api/auth/register', 'post', op('post', 'Auth', 'Register a customer, vendor or rider account', {
  requestBody: jsonBody('Account details'),
  responses: created,
}));
add('/api/auth/login', 'post', op('post', 'Auth', 'Log in with email and password', {
  requestBody: jsonBody('Email and password'),
}));
add('/api/auth/google', 'post', op('post', 'Auth', 'Log in or sign up with a Google ID token', {
  requestBody: jsonBody('Google credential token'),
}));
add('/api/auth/refresh', 'post', op('post', 'Auth', 'Rotate the refresh token'));
add('/api/auth/otp/send', 'post', op('post', 'Auth', 'Send a one-time code by email or SMS', {
  requestBody: jsonBody('Destination and purpose'),
}));
add('/api/auth/otp/verify', 'post', op('post', 'Auth', 'Verify a one-time code', {
  requestBody: jsonBody('Destination and code'),
}));
add('/api/auth/me', 'get', op('get', 'Auth', 'Get the signed-in profile'));
add('/api/auth/profile', 'patch', op('patch', 'Auth', 'Update the signed-in profile', {
  requestBody: jsonBody('Profile fields'),
}));
add('/api/auth/logout', 'post', op('post', 'Auth', 'End the session and revoke tokens'));
add('/api/auth/pin', 'post', op('post', 'Auth', 'Set a transaction PIN', {
  requestBody: jsonBody('PIN'),
}));
add('/api/auth/pin/verify', 'post', op('post', 'Auth', 'Verify a transaction PIN', {
  requestBody: jsonBody('PIN'),
}));
add('/api/auth/addresses', 'post', op('post', 'Auth', 'Add a saved delivery address', {
  requestBody: jsonBody('Address'),
}));
add('/api/auth/addresses/{id}', 'delete', op('delete', 'Auth', 'Delete a saved delivery address', {
  parameters: [pathId()],
  responses: noContent,
}));
add('/api/auth/password/forgot', 'post', op('post', 'Auth', 'Send a password reset code by email', {
  requestBody: jsonBody('Account email'),
  security: [],
}));
add('/api/auth/password/reset', 'post', op('post', 'Auth', 'Reset a password with an email code', {
  requestBody: jsonBody('Email, code and new password'),
  security: [],
}));
add('/api/auth/email/verify/send', 'post', op('post', 'Auth', 'Send an email verification code', {
  requestBody: jsonBody('Account email'),
  security: [],
}));
add('/api/auth/email/verify', 'post', op('post', 'Auth', 'Verify an email with a code', {
  requestBody: jsonBody('Email and code'),
  security: [],
}));

// Restaurants
add('/api/restaurants', 'get', op('get', 'Restaurants', 'List restaurants', { security: [] }));
add('/api/restaurants', 'post', op('post', 'Restaurants', 'Create a restaurant', {
  requestBody: jsonBody('Restaurant details'),
  responses: created,
}));
add('/api/restaurants/mine', 'get', op('get', 'Restaurants', 'Get the vendor restaurant profile'));
add('/api/restaurants/dishes/popular', 'get', op('get', 'Restaurants', 'List popular dishes', { security: [] }));
add('/api/restaurants/dishes/just-for-you', 'get', op('get', 'Restaurants', 'List personalised dishes', { security: [] }));
add('/api/restaurants/categories', 'get', op('get', 'Restaurants', 'List menu categories', { security: [] }));
add('/api/restaurants/menu/{itemId}', 'get', op('get', 'Restaurants', 'Get a menu item', {
  parameters: [pathId('itemId')],
  security: [],
}));
add('/api/restaurants/{id}', 'get', op('get', 'Restaurants', 'Get a restaurant by id', {
  parameters: [pathId()],
  security: [],
}));
add('/api/restaurants/{id}', 'put', op('put', 'Restaurants', 'Update a restaurant', {
  parameters: [pathId()],
  requestBody: jsonBody('Restaurant fields'),
}));
add('/api/restaurants/{id}/toggle-status', 'patch', op('patch', 'Restaurants', 'Open or close the restaurant', {
  parameters: [pathId()],
}));
add('/api/restaurants/{id}/orders', 'get', op('get', 'Restaurants', 'Vendor live orders queue', {
  parameters: [pathId()],
}));
add('/api/restaurants/{id}/analytics', 'get', op('get', 'Restaurants', 'Vendor analytics', {
  parameters: [pathId()],
}));
add('/api/restaurants/{id}/menu', 'post', op('post', 'Restaurants', 'Add a menu item', {
  parameters: [pathId()],
  requestBody: jsonBody('Menu item'),
  responses: created,
}));
add('/api/restaurants/{id}/menu/{itemId}', 'put', op('put', 'Restaurants', 'Update a menu item', {
  parameters: [pathId(), pathId('itemId')],
  requestBody: jsonBody('Menu item fields'),
}));
add('/api/restaurants/{id}/menu/{itemId}/availability', 'patch', op('patch', 'Restaurants', 'Toggle menu item availability', {
  parameters: [pathId(), pathId('itemId')],
}));
add('/api/restaurants/{id}/menu/{itemId}', 'delete', op('delete', 'Restaurants', 'Delete a menu item', {
  parameters: [pathId(), pathId('itemId')],
  responses: noContent,
}));

// Vendor namespace
const vendorMenuItem = {
  name: 'Pepper Soup (Catfish)',
  description: 'Hot and spicy catfish pepper soup with local herbs.',
  category: 'Soups',
  price: 450000,
  imageUri: 'https://res.cloudinary.com/eat-easy/image/upload/pepper-soup.jpg',
  isAvailable: true,
  offerDifferentSizes: true,
  sizes: [
    { name: 'Small', price: 350000, servesDescription: '1 Person' },
    { name: 'Large', price: 550000, servesDescription: '2 People' },
  ],
  extras: [{ name: 'Extra fish', price: 150000 }],
};

const payoutAccount = {
  bankName: 'GTBank',
  bankCode: '058',
  accountNumber: '0123456789',
  accountName: 'Chef Mario',
  makeDefault: true,
};

const VENDOR_ROUTES: [HttpMethod, string, string, Record<string, any>?][] = [
  ['get', '/api/vendor/store', 'Get the vendor store profile'],
  ['put', '/api/vendor/store', 'Update the vendor store profile', {
    name: 'Burger & Grill Co.',
    description: 'Gourmet handcrafted burgers and crispy wings.',
    cuisines: ['Burgers', 'Fast Food'],
    address: {
      street: '456 Broadway Blvd',
      city: 'Enugu',
      state: 'Enugu',
      postalCode: '400102',
    },
    openingHours: { open: '08:00', close: '22:00' },
    estimatedDeliveryTimeMin: 25,
    deliveryFee: 70000,
    minimumOrder: 150000,
  }],
  ['patch', '/api/vendor/store/status', 'Open or close the store'],
  ['get', '/api/vendor/menu', 'List vendor menu items'],
  ['post', '/api/vendor/menu', 'Create a menu item', vendorMenuItem],
  ['put', '/api/vendor/menu/{itemId}', 'Update a menu item', {
    name: 'Pepper Soup (Catfish)',
    price: 470000,
    isAvailable: true,
  }],
  ['delete', '/api/vendor/menu/{itemId}', 'Delete a menu item'],
  ['patch', '/api/vendor/menu/{itemId}/availability', 'Set menu item availability', {
    isAvailable: false,
  }],
  ['get', '/api/vendor/menu/categories', 'List vendor categories'],
  ['post', '/api/vendor/menu/categories', 'Create a category', {
    label: 'Soups',
    imageUrl: 'https://res.cloudinary.com/eat-easy/image/upload/soups.jpg',
  }],
  ['patch', '/api/vendor/menu/categories/{label}', 'Update a category', {
    label: 'Soups & Swallow',
    imageUrl: 'https://res.cloudinary.com/eat-easy/image/upload/soups.jpg',
  }],
  ['delete', '/api/vendor/menu/categories/{label}', 'Delete a category'],
  ['get', '/api/vendor/orders', 'List vendor orders'],
  ['get', '/api/vendor/orders/{orderId}', 'Get a vendor order'],
  ['post', '/api/vendor/orders/{orderId}/accept', 'Accept an order'],
  ['post', '/api/vendor/orders/{orderId}/decline', 'Decline an order', {
    reason: 'Some items are out of stock',
  }],
  ['post', '/api/vendor/orders/{orderId}/ready', 'Mark an order ready'],
  ['post', '/api/vendor/orders/{orderId}/hand-over', 'Hand an order to the rider'],
  ['get', '/api/vendor/reviews', 'List store reviews'],
  ['post', '/api/vendor/reviews/{reviewId}/reply', 'Reply to a store review', {
    reply: 'Thank you! We are glad you enjoyed the meal.',
  }],
  ['get', '/api/vendor/earnings/summary', 'Get the earnings summary'],
  ['get', '/api/vendor/earnings/breakdown', 'Get the earnings breakdown'],
  ['get', '/api/vendor/payout-accounts', 'List payout accounts'],
  ['post', '/api/vendor/payout-accounts', 'Add a payout account', payoutAccount],
  ['put', '/api/vendor/payout-accounts/default', 'Replace the default payout account', payoutAccount],
  ['get', '/api/vendor/payout-accounts/history', 'List payout history'],
  ['patch', '/api/vendor/payout-accounts/{accountId}/default', 'Set the default payout account'],
];

VENDOR_ROUTES.forEach(([method, path, summary, example]) => {
  add(
    path,
    method,
    op(method, 'Vendor', summary, {
      parameters: path.includes('{orderId}')
        ? [pathId('orderId')]
        : path.includes('{itemId}')
          ? [pathId('itemId')]
          : path.includes('{reviewId}')
            ? [pathId('reviewId')]
            : path.includes('{label}')
              ? [pathId('label')]
              : path.includes('{accountId}')
                ? [pathId('accountId')]
                : undefined,
      requestBody: example ? body(example) : undefined,
    })
  );
});

// Orders
add('/api/orders', 'post', op('post', 'Orders', 'Place an order', {
  requestBody: jsonBody('Order details'),
  responses: created,
}));
add('/api/orders', 'get', op('get', 'Orders', 'List orders for the signed-in user'));
add('/api/orders/{id}', 'get', op('get', 'Orders', 'Get an order', { parameters: [pathId()] }));
add('/api/orders/{id}/status', 'patch', op('patch', 'Orders', 'Update order status', {
  parameters: [pathId()],
  requestBody: jsonBody('Status'),
}));
add('/api/orders/{id}/assign-rider', 'post', op('post', 'Orders', 'Assign a rider to an order', {
  parameters: [pathId()],
  requestBody: jsonBody('Rider id'),
}));

// Wallet
add('/api/wallet/balance', 'get', op('get', 'Wallet', 'Get wallet balance'));
add('/api/wallet/topup', 'post', op('post', 'Wallet', 'Top up the wallet', {
  requestBody: jsonBody('Amount and provider'),
}));
add('/api/wallet/pay', 'post', op('post', 'Wallet', 'Pay for an order from the wallet', {
  requestBody: jsonBody('Order and amount'),
}));
add('/api/wallet/withdraw', 'post', op('post', 'Wallet', 'Withdraw from the wallet', {
  requestBody: jsonBody('Amount and bank'),
}));
add('/api/wallet/transactions', 'get', op('get', 'Wallet', 'List wallet transactions'));

// Payments
add('/api/payment/opay/initialize', 'post', op('post', 'Payments', 'Initialize an OPay top-up', {
  requestBody: jsonBody('Amount'),
}));
add('/api/payment/opay/webhook', 'post', op('post', 'Payments', 'OPay webhook', { security: [] }));
add('/api/payment/opay/verify/{reference}', 'get', op('get', 'Payments', 'Verify an OPay payment', {
  parameters: [pathId('reference')],
}));
add('/api/payment/flutterwave/initialize', 'post', op('post', 'Payments', 'Initialize a Flutterwave payment', {
  requestBody: jsonBody('Amount and purpose'),
}));
add('/api/payment/flutterwave/webhook', 'post', op('post', 'Payments', 'Flutterwave webhook', { security: [] }));
add('/api/payment/flutterwave/verify/{txRef}', 'get', op('get', 'Payments', 'Verify a Flutterwave payment', {
  parameters: [pathId('txRef')],
}));

// Reviews
add('/api/reviews/restaurant/{restaurantId}', 'get', op('get', 'Reviews', 'List restaurant reviews', {
  parameters: [pathId('restaurantId')],
  security: [],
}));
add('/api/reviews', 'post', op('post', 'Reviews', 'Submit a review', {
  requestBody: jsonBody('Review'),
  responses: created,
}));
add('/api/reviews/rider/{riderId}', 'get', op('get', 'Reviews', 'List rider reviews', {
  parameters: [pathId('riderId')],
}));
add('/api/reviews/{id}/reply', 'post', op('post', 'Reviews', 'Reply to a customer review', {
  parameters: [pathId()],
  requestBody: jsonBody('Reply'),
}));

// Promos
add('/api/promos/validate', 'post', op('post', 'Promos', 'Validate a promo code', {
  requestBody: jsonBody('Promo code and amount'),
}));
add('/api/promos', 'get', op('get', 'Promos', 'List promo codes'));
add('/api/promos/{id}', 'get', op('get', 'Promos', 'Get a promo code', { parameters: [pathId()] }));
add('/api/promos', 'post', op('post', 'Promos', 'Create a promo code', {
  requestBody: jsonBody('Promo code'),
  responses: created,
}));
add('/api/promos/{id}/toggle', 'patch', op('patch', 'Promos', 'Enable or disable a promo code', {
  parameters: [pathId()],
}));
add('/api/promos/{id}', 'delete', op('delete', 'Promos', 'Delete a promo code', {
  parameters: [pathId()],
  responses: noContent,
}));

// Referrals
add('/api/referrals/stats', 'get', op('get', 'Referrals', 'Get my referral stats'));
add('/api/referrals/list', 'get', op('get', 'Referrals', 'List my referrals'));
add('/api/referrals/admin/metrics', 'get', op('get', 'Referrals', 'Admin referral metrics'));

// Riders
add('/api/riders/profile', 'get', op('get', 'Riders', 'Get or create the rider profile'));
add('/api/riders/earnings', 'get', op('get', 'Riders', 'Get rider earnings'));
add('/api/riders/trips', 'get', op('get', 'Riders', 'Get rider trip history'));
add('/api/riders/location', 'post', op('post', 'Riders', 'Update rider location', {
  requestBody: jsonBody('Coordinates'),
}));
add('/api/riders/toggle-availability', 'patch', op('patch', 'Riders', 'Toggle rider availability'));
add('/api/riders/available-deliveries', 'get', op('get', 'Riders', 'List available deliveries'));

// Uploads
add('/api/uploads/image', 'post', op('post', 'Uploads', 'Upload an image', {
  requestBody: {
    required: true,
    content: { 'multipart/form-data': { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } } },
  },
}));
add('/api/uploads/document', 'post', op('post', 'Uploads', 'Upload a verification document', {
  requestBody: {
    required: true,
    content: { 'multipart/form-data': { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } } },
  },
}));
add('/api/uploads/signature', 'get', op('get', 'Uploads', 'Get a signed upload signature'));

// Verification
add('/api/verification/webhook/metamap', 'post', op('post', 'Verification', 'MetaMap webhook', { security: [] }));
add('/api/verification/document', 'post', op('post', 'Verification', 'Submit a verification document', {
  requestBody: jsonBody('Document'),
}));
add('/api/verification/status', 'get', op('get', 'Verification', 'Get verification status'));
add('/api/verification/pending', 'get', op('get', 'Verification', 'List pending verifications'));
add('/api/verification/{id}/review', 'patch', op('patch', 'Verification', 'Review a partner verification', {
  parameters: [pathId()],
  requestBody: jsonBody('Review decision'),
}));

// Chat
add('/api/chat/conversations', 'post', op('post', 'Chat', 'Start a conversation', {
  requestBody: jsonBody('Participant'),
  responses: created,
}));
add('/api/chat/conversations', 'get', op('get', 'Chat', 'List conversations'));
add('/api/chat/conversations/{id}/messages', 'get', op('get', 'Chat', 'List messages', {
  parameters: [pathId()],
}));
add('/api/chat/conversations/{id}/messages', 'post', op('post', 'Chat', 'Send a message', {
  parameters: [pathId()],
  requestBody: jsonBody('Message'),
  responses: created,
}));
add('/api/chat/conversations/{id}/read', 'post', op('post', 'Chat', 'Mark a conversation as read', {
  parameters: [pathId()],
}));

// Calls
add('/api/calls/initiate', 'post', op('post', 'Calls', 'Initiate a call', {
  requestBody: jsonBody('Callee'),
}));
add('/api/calls/token', 'post', op('post', 'Calls', 'Get a Zego token', {
  requestBody: jsonBody('Room'),
}));
add('/api/calls/{callId}/respond', 'post', op('post', 'Calls', 'Respond to a call', {
  parameters: [pathId('callId')],
  requestBody: jsonBody('Accept or reject'),
}));
add('/api/calls/{callId}/end', 'post', op('post', 'Calls', 'End a call', {
  parameters: [pathId('callId')],
}));
add('/api/calls/history', 'get', op('get', 'Calls', 'List call history'));

// Admin
add('/api/admin/metrics', 'get', op('get', 'Admin', 'Dashboard metrics'));
add('/api/admin/analytics/revenue', 'get', op('get', 'Admin', 'Revenue analytics'));
add('/api/admin/analytics/vendors', 'get', op('get', 'Admin', 'Vendor performance'));
add('/api/admin/analytics/riders', 'get', op('get', 'Admin', 'Rider performance'));
add('/api/admin/audit-logs', 'get', op('get', 'Admin', 'List audit logs'));
add('/api/admin/settings', 'get', op('get', 'Admin', 'Get platform settings'));
add('/api/admin/settings', 'patch', op('patch', 'Admin', 'Update platform settings', {
  requestBody: jsonBody('Settings'),
}));
add('/api/admin/users', 'get', op('get', 'Admin', 'List users'));
add('/api/admin/users/{id}', 'get', op('get', 'Admin', 'Get a user', { parameters: [pathId()] }));
add('/api/admin/users/{id}/block', 'patch', op('patch', 'Admin', 'Block or unblock a user', {
  parameters: [pathId()],
  requestBody: jsonBody('Block flag'),
}));
add('/api/admin/orders', 'get', op('get', 'Admin', 'List all orders'));
add('/api/admin/orders/{id}', 'get', op('get', 'Admin', 'Get an order', { parameters: [pathId()] }));
add('/api/admin/orders/{id}/cancel', 'post', op('post', 'Admin', 'Force cancel an order', {
  parameters: [pathId()],
  requestBody: jsonBody('Reason'),
}));
add('/api/admin/orders/{id}/reassign-rider', 'post', op('post', 'Admin', 'Reassign a rider', {
  parameters: [pathId()],
  requestBody: jsonBody('Rider id'),
}));
add('/api/admin/restaurants', 'get', op('get', 'Admin', 'List restaurants'));
add('/api/admin/restaurants/{id}/featured', 'patch', op('patch', 'Admin', 'Toggle featured restaurant', {
  parameters: [pathId()],
}));
add('/api/admin/riders/live-locations', 'get', op('get', 'Admin', 'Live rider locations'));
add('/api/admin/wallet/adjust', 'post', op('post', 'Admin', 'Adjust a wallet balance', {
  requestBody: jsonBody('Adjustment'),
}));
add('/api/admin/payouts/config', 'get', op('get', 'Admin', 'Get rider payout config'));
add('/api/admin/payouts/config', 'patch', op('patch', 'Admin', 'Update rider payout config', {
  requestBody: jsonBody('Config'),
}));
add('/api/admin/payouts/process-riders', 'post', op('post', 'Admin', 'Trigger rider payouts', {
  requestBody: jsonBody('Payout batch'),
}));
add('/api/admin/verifications', 'get', op('get', 'Admin', 'List partner verifications'));
add('/api/admin/verifications/review', 'post', op('post', 'Admin', 'Review a partner verification', {
  requestBody: jsonBody('Decision'),
}));

// Roles
add('/api/admin/roles/permissions', 'get', op('get', 'Roles', 'List system permissions'));
add('/api/admin/roles', 'get', op('get', 'Roles', 'List custom roles'));
add('/api/admin/roles', 'post', op('post', 'Roles', 'Create a role', {
  requestBody: jsonBody('Role'),
  responses: created,
}));
add('/api/admin/roles/assign', 'post', op('post', 'Roles', 'Assign or unassign a role', {
  requestBody: jsonBody('User and role'),
}));
add('/api/admin/roles/{id}', 'get', op('get', 'Roles', 'Get a role', { parameters: [pathId()] }));
add('/api/admin/roles/{id}', 'put', op('put', 'Roles', 'Update a role', {
  parameters: [pathId()],
  requestBody: jsonBody('Role fields'),
}));
add('/api/admin/roles/{id}', 'delete', op('delete', 'Roles', 'Delete a role', {
  parameters: [pathId()],
  responses: noContent,
}));

const TAGS = [
  'Auth',
  'Vendor',
  'Restaurants',
  'Orders',
  'Wallet',
  'Payments',
  'Reviews',
  'Promos',
  'Referrals',
  'Riders',
  'Uploads',
  'Verification',
  'Chat',
  'Calls',
  'Admin',
  'Roles',
];

export const openapiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Eat-Easy Core API',
    version: '1.2.0',
    description:
      'API documentation for the Eat-Easy food delivery platform. Use the Authorize button with a bearer token from /api/auth/login.',
  },
  servers: [
    { url: 'https://eateasy-server.onrender.com', description: 'Deployed server' },
    { url: 'http://localhost:5000', description: 'Local development' },
  ],
  tags: TAGS.map((name) => ({ name })),
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  paths: ROUTES,
};
