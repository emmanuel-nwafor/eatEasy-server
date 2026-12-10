"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.roleRepository = exports.RoleRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../core/base.repository");
const Role_1 = require("../models/Role");
const User_1 = require("../models/User");
class RoleRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(Role_1.Role);
    }
    async findBySlug(slug) {
        return this.model.findOne({ slug: slug.toLowerCase().trim() }).exec();
    }
    async findSystemRoles() {
        return this.model.find({ isSystem: true }).exec();
    }
    async countUsersWithRole(roleId) {
        const id = typeof roleId === 'string' ? new mongoose_1.Types.ObjectId(roleId) : roleId;
        return User_1.User.countDocuments({ customRoleId: id }).exec();
    }
    async findPaginatedWithUserCounts(page = 1, limit = 20) {
        const skip = (page - 1) * limit;
        const [roles, total] = await Promise.all([
            this.model.find().sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
            this.model.countDocuments().exec(),
        ]);
        const data = await Promise.all(roles.map(async (role) => {
            const assignedUsersCount = await this.countUsersWithRole(role._id);
            return {
                _id: role._id.toString(),
                name: role.name,
                slug: role.slug,
                description: role.description,
                permissions: role.permissions,
                isSystem: role.isSystem,
                assignedUsersCount,
                createdAt: role.createdAt,
                updatedAt: role.updatedAt,
            };
        }));
        return {
            data,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit) || 1,
            },
        };
    }
}
exports.RoleRepository = RoleRepository;
exports.roleRepository = new RoleRepository();
//# sourceMappingURL=role.repository.js.map