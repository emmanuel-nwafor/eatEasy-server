import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { Role } from '../models/Role';
import { User } from '../models/User';
import { IRole, IRoleWithUserCount, IPaginatedResult } from '../types';

export class RoleRepository extends BaseRepository<IRole> {
  constructor() {
    super(Role);
  }

  async findBySlug(slug: string): Promise<IRole | null> {
    return this.model.findOne({ slug: slug.toLowerCase().trim() }).exec();
  }

  async findSystemRoles(): Promise<IRole[]> {
    return this.model.find({ isSystem: true }).exec();
  }

  async countUsersWithRole(roleId: string | Types.ObjectId): Promise<number> {
    const id = typeof roleId === 'string' ? new Types.ObjectId(roleId) : roleId;
    return User.countDocuments({ customRoleId: id }).exec();
  }

  async findPaginatedWithUserCounts(
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<IRoleWithUserCount>> {
    const skip = (page - 1) * limit;

    const [roles, total] = await Promise.all([
      this.model.find().sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      this.model.countDocuments().exec(),
    ]);

    const data: IRoleWithUserCount[] = await Promise.all(
      roles.map(async (role) => {
        const assignedUsersCount = await this.countUsersWithRole(role._id as any);
        return {
          _id: (role._id as any).toString(),
          name: role.name,
          slug: role.slug,
          description: role.description,
          permissions: role.permissions,
          isSystem: role.isSystem,
          assignedUsersCount,
          createdAt: role.createdAt,
          updatedAt: role.updatedAt,
        };
      })
    );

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

export const roleRepository = new RoleRepository();
