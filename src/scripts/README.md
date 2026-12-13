# Server scripts

Run these from the `server` folder.

| Script | Command | What it does |
| --- | --- | --- |
| Seed mock data | `npm run seed` | Clears the old seed run, then creates test users, a store, menu, orders and reviews. |
| API smoke test | `npm test` | Calls the main API endpoints and prints the results. |

## Seed data

All seeded users use the password `password123`.

| Account | Email |
| --- | --- |
| Customer | `customer@eateasy.com` |
| Vendor | `restaurant@eateasy.com` |
| Rider | `rider@eateasy.com` |
| Admin | `admin@eateasy.com` |

The vendor account gets:

- A store profile with 5 menu categories and one payout account.
- 9 menu items, including size variants and extras.
- 9 orders in every status: PENDING, CONFIRMED, PREPARING, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED and CANCELLED.
- 3 reviews, and 1 review that already has a vendor reply.

Running the seed again removes the previous seed store, menu, orders and reviews first, so the data does not pile up.

## Add a new script

1. Make a file in `src/scripts/`, for example `src/scripts/seed-promos.ts`.
2. Import `connectDatabase` and `disconnectDatabase` from `../config/database`.
3. Add a command in `package.json`, for example `"seed:promos": "tsx src/scripts/seed-promos.ts"`.
