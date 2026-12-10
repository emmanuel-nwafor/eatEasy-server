# Eat-Easy Backend Server

A high-performance, real-time backend for the **Eat-Easy** on-demand food delivery platform.

Built with **Node.js**, **Express**, **TypeScript**, **MongoDB**, **Redis**, **BullMQ**, **Socket.io**, and **ZegoCloud**.

---

## 🌟 Key Architecture & Features

### 1. 🔺 Communication Triangle (Chat & Call)
Enables seamless, encrypted in-app communication between all three participants:
- **Customer $\leftrightarrow$ Restaurant** (order clarifications, prep delays, food preferences)
- **Customer $\leftrightarrow$ Rider** (directions, gate codes, delivery drop-off instructions)
- **Restaurant $\leftrightarrow$ Rider** (pickup coordination, packaging status)

#### 📞 In-App Voice & Video Calling (Powered by ZegoCloud)
- **Server-Side Token Generation (Token04)**: Generates secure RTC tokens so client apps (React Native / iOS / Android) can connect to ZegoCloud calling rooms without exposing master secrets.
- **Signaling via Socket.io**: Real-time incoming call rings, acceptance, rejections, and duration tracking.
- **Call Session Logging**: Full call logs with duration and status (`INITIATED`, `RINGING`, `ACCEPTED`, `REJECTED`, `ENDED`).

#### 💬 In-App Real-Time Chat
- Real-time instant messaging powered by **Socket.io** and backed by the **Redis Adapter** for horizontal multi-instance scaling.
- Message types: `TEXT`, `IMAGE`, and `LOCATION`.
- Read receipts, unread badge counters, and typing indicators.

---

### 2. 💳 Multi-Entity Wallet & Escrow Settlement System
- **Currency Standard**: Operates natively in **Nigerian Naira (NGN)** stored in **Kobo** (e.g. ₦5,000.00 = `500000` Kobo) for integer-based financial precision.
- **Customers**: Pre-fund wallet via top-up to avoid entering payment info on every order. When placing an order, funds are moved into `escrowBalance` (`ESCROW_HOLD`).
- **Kitchen Flow & Auto-Dispatch**: Placed orders go to the kitchen (`PENDING`). Once the kitchen finishes cooking (`READY_FOR_PICKUP`), the system automatically queries the Redis Geospatial index and dispatches the nearest available driver (`OUT_FOR_DELIVERY`).
- **Escrow Settlement**: Upon order `DELIVERED`, customer escrow is released, net food revenue is credited to the **Vendor's wallet**, and delivery fee + tip is credited to the **Rider's wallet**.
- **OPay Top-Up**: Customers can instantly top up their wallet balance using **OPay** (via Cashier Web Checkout with HMAC-SHA512 webhook confirmation). OPay is dedicated strictly to wallet top-up.
- **Flutterwave Primary Gateway**: **Flutterwave** serves as the primary payment gateway for Card deposits, Instant Bank Transfers, on-demand Vendor bank payouts, and scheduled Rider weekend payouts.
- **Vendors**: Can request on-demand bank account withdrawals anytime (`POST /api/wallet/withdraw`).
- **Riders**: Automatically or manually paid out every weekend via Flutterwave transfers (configurable in Admin panel under `/api/admin/payouts/*`).
- **Automated Refunds**: If an order is cancelled or times out, escrow funds are immediately refunded back to the customer's available wallet balance.

---

### 3. ⏱️ Queues & Background Workers (BullMQ + Redis)
- **Order Timeout Worker**: Monitors incoming orders. If a restaurant fails to accept or confirm within the designated window (default: 10 minutes), the system auto-cancels the order and triggers automatic wallet refunding.
- **Push Notification Worker**: Dispatches push notifications for order status changes, incoming calls, and chat alerts.

---

### 4. ⚡ High Performance & Geospatial Caching (Redis)
- **Restaurant Feed Caching**: Top restaurants and search results cached in Redis.
- **User Presence**: Fast 60-second heartbeat presence tracking (`isUserOnline`).
- **Rider Geospatial Index**: Redis `GEOADD` and `GEORADIUS` for matching orders to nearby available riders and streaming live GPS coordinates.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| **TypeScript / Node.js** | Type-safe backend runtime |
| **Express 5** | RESTful HTTP API framework |
| **MongoDB & Mongoose** | Primary document database |
| **Redis (ioredis)** | Caching, user presence, and geospatial rider tracking |
| **BullMQ** | Reliable distributed task queue |
| **Socket.io** | Real-time chat, call signaling, and GPS tracking |
| **ZegoCloud RTC** | Secure voice & video calling engine |
| **Zod** | Runtime schema validation |
| **JWT & Bcrypt** | Authentication & password hashing |

---

## 📁 Project Directory Structure

```text
server/
├── src/
│   ├── config/              # Environment, Database, Redis & BullMQ setups
│   │   ├── database.ts
│   │   ├── redis.ts
│   │   ├── bullmq.ts
│   │   └── env.ts
│   ├── core/                # OOP Foundations
│   │   ├── base.controller.ts # Generic BaseController with standard response dispatchers
│   │   └── base.repository.ts # Generic BaseRepository<T> encapsulating database operations
│   ├── types/               # 🎯 Centralized Application Domain Types & Interfaces
│   │   ├── common.types.ts  # Enums (Roles, OrderStatus), PaginatedResult, GeoPoint
│   │   ├── user.types.ts    # IUser, IAddress, ICreateUserInput
│   │   ├── restaurant.types.ts # IRestaurant, IMenuItem, ICreateRestaurantInput
│   │   ├── wallet.types.ts  # IWallet, IWalletTransaction, ITopUpWalletInput
│   │   ├── order.types.ts   # IOrder, IOrderItem, ICreateOrderInput
│   │   ├── chat.types.ts    # IConversation, IMessage, ISendMessageInput
│   │   ├── call.types.ts    # ICallSession, IZegoTokenPayload, IZegoTokenResult
│   │   ├── rider.types.ts   # IRiderProfile, IUpdateLocationInput
│   │   ├── queue.types.ts   # IOrderTimeoutJobData, INotificationJobData
│   │   └── index.ts         # Unified Barrel Export
│   ├── repositories/        # 🗄️ Domain Data Access Layer (Extends BaseRepository)
│   │   ├── user.repository.ts
│   │   ├── restaurant.repository.ts
│   │   ├── menu-item.repository.ts
│   │   ├── wallet.repository.ts
│   │   ├── wallet-transaction.repository.ts
│   │   ├── order.repository.ts
│   │   ├── conversation.repository.ts
│   │   ├── message.repository.ts
│   │   ├── call-session.repository.ts
│   │   └── rider-profile.repository.ts
│   ├── services/            # ⚙️ Business Logic Layer (Injects Repositories)
│   │   ├── auth.service.ts
│   │   ├── restaurant.service.ts
│   │   ├── wallet.service.ts
│   │   ├── order.service.ts
│   │   ├── chat.service.ts
│   │   ├── call.service.ts
│   │   ├── rider.service.ts
│   │   ├── redis.service.ts
│   │   └── zego.service.ts
│   ├── controllers/         # 🎮 HTTP Controllers (Extends BaseController, Injects Services)
│   │   ├── auth.controller.ts
│   │   ├── restaurant.controller.ts
│   │   ├── order.controller.ts
│   │   ├── wallet.controller.ts
│   │   ├── chat.controller.ts
│   │   ├── call.controller.ts
│   │   └── rider.controller.ts
│   ├── middlewares/         # JWT auth guard, RBAC, Zod validator, Error handler
│   ├── models/              # Pure Mongoose schema declarations (Types imported from src/types)
│   ├── queues/              # ⏱️ BullMQ QueueManager & Worker lifecycle
│   │   └── queue.manager.ts
│   ├── sockets/             # 💬 SocketServer class (Chat, Zego Calling, Rider GPS)
│   │   ├── socket.server.ts
│   │   └── index.ts
│   ├── routes/              # Express API routers
│   ├── scripts/             # Database seed script for quick dev & testing
│   ├── app.ts               # App class with deep health checks (/health)
│   └── server.ts            # Server bootloader & graceful teardown lifecycle
├── .env.example
├── tsconfig.json
└── package.json
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js**: v18+ (tested on Node v24)
- **MongoDB**: Running locally on `mongodb://localhost:27017` or MongoDB Atlas URI
- **Redis**: Running locally on `127.0.0.1:6379` or Redis Cloud URI

### 2. Environment Variables
Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
```

| Variable | Description | Default |
|---|---|---|
| `PORT` | HTTP Server port | `5000` |
| `MONGO_URI` | MongoDB Connection string | `mongodb://localhost:27017/eat_easy` |
| `REDIS_HOST` | Redis Host | `127.0.0.1` |
| `REDIS_PORT` | Redis Port | `6379` |
| `JWT_SECRET` | Secret key for JWT signing | `eat_easy_secret...` |
| `ZEGO_APP_ID` | Your ZegoCloud AppID from console | `123456789` |
| `ZEGO_SERVER_SECRET` | Your ZegoCloud 32-char server secret | `0123456789abcdef...` |

### 3. Install Dependencies
```bash
npm install
```

### 4. Seed Mock Data (Optional but recommended)
Populates initial restaurants, menu items, customer with funded wallet, rider, and admin:
```bash
npm run seed
```

**Seed Credentials (Password for all: `password123`):**
- Customer: `customer@eateasy.com` (Pre-funded with **$150.00** wallet balance)
- Restaurant: `restaurant@eateasy.com` (Burger & Grill Co.)
- Rider: `rider@eateasy.com` (Speedy Sam)
- Admin: `admin@eateasy.com`

### 5. Run the Server
```bash
# Development mode with live reload
npm run dev

# Production build & start
npm run build
npm start
```

---

## 📡 API Endpoints Reference

### 🔐 Authentication & Session Security (`/api/auth`)
| Method | Endpoint | Description | Rate Limit | Access |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Register customer, restaurant, or rider (requires 8+ char strong password) | 5 per 15 min | Public |
| `POST` | `/api/auth/login` | Login and obtain JWT token | 5 per 15 min | Public |
| `POST` | `/api/auth/google` | Google OAuth Sign In & Sign Up with ID Token | 5 per 15 min | Public |
| `POST` | `/api/auth/otp/send` | Request 6-digit verification OTP (SMS/Email) | **Max 5 per 10 min** | Public |
| `POST` | `/api/auth/otp/verify` | Verify 6-digit OTP code (max 5 failed attempts before invalidation) | Rate limited | Public |
| `GET` | `/api/auth/me` | Current profile and wallet balance | Normal API | Authenticated |
| `POST` | `/api/auth/logout` | Revoke session and add token to distributed Redis blacklist | Normal API | Authenticated |

### 👑 Administrator Management & Fleet Oversight (`/api/admin`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/admin/metrics` | Real-time platform metrics (volume, commissions, order states, users) | Admin |
| `GET` | `/api/admin/analytics/revenue` | Time-series GMV, platform commission, delivery fees (daily/weekly/monthly) | Admin |
| `GET` | `/api/admin/analytics/vendors` | Vendor performance metrics (GMV, commission paid, completion rate, ratings) | Admin |
| `GET` | `/api/admin/analytics/riders` | Rider fleet performance (completed trips, total earnings, ratings, plate) | Admin |
| `GET` | `/api/admin/audit-logs` | Immutable audit trail of administrative actions | Admin |
| `GET` | `/api/admin/settings` | Dynamic platform configuration (commission %, service fee %, min withdrawal) | Admin |
| `PUT` | `/api/admin/settings` | Update platform configuration parameters | Admin |
| `GET` | `/api/admin/users` | Filter and paginate users by role, verification, blocked status | Admin |
| `GET` | `/api/admin/users/:id` | Detailed user record with balance & KYC records | Admin |
| `PATCH` | `/api/admin/users/:id/block` | Ban / Unban user accounts | Admin |
| `GET` | `/api/admin/orders` | Full order ledger with gift, schedule, and restaurant filters | Admin |
| `GET` | `/api/admin/orders/:id` | Full order details, timeline, and parties | Admin |
| `POST` | `/api/admin/orders/:id/cancel` | Force-cancel order with automatic customer wallet refund | Admin |
| `POST` | `/api/admin/orders/:id/reassign-rider` | Reassign delivery rider with state synchronization | Admin |
| `GET` | `/api/admin/restaurants` | List restaurants with owner contact & performance metrics | Admin |
| `PATCH` | `/api/admin/restaurants/:id/featured` | Feature / Unfeature restaurant on app homepage | Admin |
| `GET` | `/api/admin/riders/live-locations` | Live fleet GPS tracker with online presence & active orders | Admin |
| `POST` | `/api/admin/wallet/adjust` | Manual credit / debit adjustment with immutable audit trail | Admin |
| `GET` | `/api/admin/verifications` | List pending KYC document submissions | Admin |
| `POST` | `/api/admin/verifications/review` | Approve (`VERIFIED`) or Reject partner KYC verification | Admin |

### 🛡️ Dynamic RBAC & Role Management (`/api/admin/roles`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/admin/roles/permissions` | System catalog of fine-grained permissions grouped by operational domain | Roles Manage |
| `GET` | `/api/admin/roles` | Paginated list of custom administrative roles with assigned staff counts | Roles Manage |
| `POST` | `/api/admin/roles` | Create new custom administrative role with specific permissions | Roles Manage |
| `GET` | `/api/admin/roles/:id` | Get role details and assigned capabilities | Roles Manage |
| `PUT` | `/api/admin/roles/:id` | Update role name, description, and permissions | Roles Manage |
| `DELETE`| `/api/admin/roles/:id` | Delete custom role (guarded against active user assignments) | Roles Manage |
| `POST` | `/api/admin/roles/assign` | Assign or revoke custom administrative role for a user | Roles Manage |

### 🎁 Referral System & Gamified Growth (`/api/referrals`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/referrals/stats` | User personal referral code, shareable link, earned total, and milestone progress | Authenticated |
| `GET` | `/api/referrals/list` | Paginated list of invited friends and their milestone statuses | Authenticated |
| `GET` | `/api/referrals/admin/metrics` | Platform-wide referral performance, conversion rate, and disbursed rewards | Admin / Analytics |

### 🍽️ Restaurants & Menus (`/api/restaurants`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/restaurants` | Browse/search restaurants (cached in Redis) | Public |
| `GET` | `/api/restaurants/:id` | Get restaurant details and full menu | Public |
| `POST` | `/api/restaurants` | Register a new restaurant | Partner / Admin |
| `PATCH` | `/api/restaurants/:id` | Update restaurant profile (name, address, cuisine, prep time) | Owner / Admin |
| `POST` | `/api/restaurants/:id/menu` | Add dish to menu | Restaurant Owner |
| `PATCH` | `/api/restaurants/:id/menu/:menuItemId` | Update dish details (price, description, prep time) | Restaurant Owner |
| `PATCH` | `/api/restaurants/:id/menu/:menuItemId/toggle` | Toggle dish availability (86'd out of stock) | Restaurant Owner |
| `DELETE`| `/api/restaurants/:id/menu/:menuItemId` | Delete dish from menu | Restaurant Owner |
| `PATCH` | `/api/restaurants/:id/toggle-status` | Toggle Open/Closed (requires verified KYC) | Restaurant Owner |
| `GET` | `/api/restaurants/:id/orders` | Live kitchen display orders queue | Restaurant Owner |
| `GET` | `/api/restaurants/:id/analytics` | Vendor sales analytics (gross revenue, net earnings, 15% commission, top dishes) | Owner / Admin |

### 🏷️ Promo Codes & Discounts (`/api/promos`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/promos` | Create coupon promo code (FLAT or PERCENTAGE with caps) | Admin |
| `GET` | `/api/promos` | List all platform promo codes | Admin |
| `GET` | `/api/promos/:id` | Get promo code by ID | Admin |
| `PATCH` | `/api/promos/:id/toggle` | Activate or deactivate promo code | Admin |
| `DELETE`| `/api/promos/:id` | Remove promo code | Admin |
| `POST` | `/api/promos/validate` | Validate promo code for cart and compute discount in Kobo | Authenticated |

### ⭐ Reviews & Ratings (`/api/reviews`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/reviews` | Submit star rating & review for restaurant and rider after delivery | Customer |
| `GET` | `/api/reviews/restaurant/:restaurantId` | Paginated reviews & star ratings for a restaurant | Public |
| `GET` | `/api/reviews/rider/:riderId` | Paginated reviews & star ratings for a delivery rider | Public |
| `POST` | `/api/reviews/:id/reply` | Restaurant owner reply to customer review | Restaurant Owner |

### 🛍️ Orders & Checkout (`/api/orders`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/orders` | Checkout order (`WALLET`, `CARD`, `COD`) with optional promo code | Customer |
| `GET` | `/api/orders` | Get user order history | Authenticated |
| `GET` | `/api/orders/:id` | Order details & status timeline | Authenticated |
| `PATCH` | `/api/orders/:id/status` | Update order status | Restaurant / Rider / Admin |
| `POST` | `/api/orders/:id/assign-rider`| Assign delivery rider | Rider / Restaurant / Admin |

### 💰 Wallet (`/api/wallet`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/wallet/balance` | Get current balance and escrow balance | Authenticated |
| `POST` | `/api/wallet/topup` | Internal top-up (simulated/legacy) | Authenticated |
| `POST` | `/api/wallet/withdraw` | Vendor on-demand bank withdrawal | Vendor |
| `GET` | `/api/wallet/transactions` | Paginated transaction history | Authenticated |

### 💳 Payments & Gateways (`/api/payment`)
*All amounts in the API are in **Kobo** (100 Kobo = ₦1.00).*

| Method | Endpoint | Description | Channel | Access |
|---|---|---|---|---|
| `POST` | `/api/payment/opay/initialize` | Initialize OPay Cashier Web Checkout URL for Top-Up | OPay | Authenticated |
| `POST` | `/api/payment/opay/webhook` | OPay cryptographic webhook listener (HMAC-SHA512) | OPay | Public Webhook |
| `GET` | `/api/payment/opay/verify/:orderNo` | Query/reconcile status of OPay top-up | OPay | Authenticated |
| `POST` | `/api/payment/flutterwave/initialize` | Initialize Card / Instant Bank Transfer checkout link | Flutterwave | Authenticated |
| `POST` | `/api/payment/flutterwave/webhook` | Flutterwave webhook listener (`verif-hash` validation) | Flutterwave | Public Webhook |
| `GET` | `/api/payment/flutterwave/verify/:txRef` | Query/reconcile status of Flutterwave payment | Flutterwave | Authenticated |
| `POST` | `/api/payment/flutterwave/payout` | Direct bank account disbursement transfer | Flutterwave | Admin |

### 💬 In-App Chat (`/api/chat`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/chat/conversations` | Start or fetch conversation | Authenticated |
| `GET` | `/api/chat/conversations` | List user's conversations | Authenticated |
| `GET` | `/api/chat/conversations/:id/messages` | Message history | Authenticated |
| `POST` | `/api/chat/conversations/:id/messages` | Send message (REST fallback) | Authenticated |
| `POST` | `/api/chat/conversations/:id/read` | Mark messages as read | Authenticated |

### 📞 In-App Calls (`/api/calls`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/calls/initiate` | Initiate call & mint Zego tokens | Authenticated |
| `POST` | `/api/calls/token` | Mint fresh Zego RTC token | Authenticated |
| `POST` | `/api/calls/:callId/respond` | Accept or reject call | Authenticated |
| `POST` | `/api/calls/:callId/end` | End active call session | Authenticated |
| `GET` | `/api/calls/history` | Call history & durations | Authenticated |

### 🛵 Rider Operations (`/api/riders`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/riders/profile` | Rider profile & statistics | Rider |
| `POST` | `/api/riders/location` | Stream GPS coordinates | Rider |
| `PATCH`| `/api/riders/toggle-availability` | Toggle online/offline (requires verification) | Rider |
| `GET` | `/api/riders/available-deliveries` | Pending pickup orders | Rider |
| `GET` | `/api/riders/earnings` | Earnings summary (today, this week, all-time, tips breakdown) | Rider |
| `GET` | `/api/riders/trips` | Paginated delivery trip history with fees and tips | Rider |

### ☁️ Cloudinary Uploads (`/api/uploads`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/uploads/image` | Upload image (avatars, food, banners) | Authenticated |
| `POST` | `/api/uploads/document` | Upload KYC document (PDF, PNG, JPG) | Authenticated |
| `GET` | `/api/uploads/signature`| Presigned signature for direct client uploads | Authenticated |

### 🛡️ Manual KYC & MetaMap Verification (`/api/verification`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/verification/document` | Submit Government ID, License, CAC | Partner (Vendor/Rider) |
| `GET` | `/api/verification/status` | Check current verification status | Authenticated |
| `GET` | `/api/verification/pending` | List partners awaiting review | Admin |
| `PATCH`| `/api/verification/:id/review` | Approve (`VERIFIED`) or Reject partner | Admin |
| `POST` | `/api/verification/webhook/metamap` | MetaMap automated webhook callback | Public Webhook |

---

## ⚡ Real-Time Socket.io Events

Connect to `ws://localhost:5000` with header `Authorization: Bearer <token>` or `{ auth: { token: "<token>" } }`.

### Chat
- Client $\rightarrow$ Server: `join_conversation`, `send_message`, `typing`
- Server $\rightarrow$ Client: `new_message`, `user_typing`

### Calling (ZegoCloud Signaling)
- Client $\rightarrow$ Server: `initiate_call`, `call_response` (`ACCEPT` / `REJECT`), `end_call`
- Server $\rightarrow$ Client: `incoming_call` (contains Zego token & room ID), `call_accepted`, `call_rejected`, `call_ended`

### Live Delivery Tracking
- Rider $\rightarrow$ Server: `rider_location_update` `{ longitude, latitude, orderId }`
- Customer $\rightarrow$ Server: `join_order_tracking` `{ orderId }`
- Server $\rightarrow$ Customer: `rider_position` `{ riderId, longitude, latitude, timestamp }`
