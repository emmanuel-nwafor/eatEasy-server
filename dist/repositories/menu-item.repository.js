"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.menuItemRepository = exports.MenuItemRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../core/base.repository");
const MenuItem_1 = require("../models/MenuItem");
class MenuItemRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(MenuItem_1.MenuItem);
    }
    async findByRestaurantId(restaurantId, onlyAvailable = true) {
        const filter = { restaurantId: new mongoose_1.Types.ObjectId(restaurantId) };
        if (onlyAvailable) {
            filter.isAvailable = true;
        }
        return this.find(filter);
    }
    async findAvailableItemsByIds(itemIds, restaurantId) {
        const objectIds = itemIds.map((id) => new mongoose_1.Types.ObjectId(id));
        return this.find({
            _id: { $in: objectIds },
            restaurantId: new mongoose_1.Types.ObjectId(restaurantId),
            isAvailable: true,
        });
    }
    async findByIdAndRestaurantId(menuItemId, restaurantId) {
        return this.findOne({
            _id: new mongoose_1.Types.ObjectId(menuItemId),
            restaurantId: new mongoose_1.Types.ObjectId(restaurantId),
        });
    }
}
exports.MenuItemRepository = MenuItemRepository;
exports.menuItemRepository = new MenuItemRepository();
//# sourceMappingURL=menu-item.repository.js.map