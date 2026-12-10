"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.platformSettingRepository = exports.PlatformSettingRepository = void 0;
const base_repository_1 = require("../core/base.repository");
const PlatformSetting_1 = require("../models/PlatformSetting");
class PlatformSettingRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(PlatformSetting_1.PlatformSetting);
    }
    async getSettings() {
        let settings = await this.model.findOne().exec();
        if (!settings) {
            settings = await this.model.create({
                platformCommissionPercent: 15,
                serviceFeePercent: 5,
                minWithdrawalThreshold: 200000, // ₦2,000.00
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
            });
        }
        if (!settings.referralProgram) {
            settings.referralProgram = {
                isActive: true,
                rewardAmount: 10000,
                threshold: 5,
                milestoneTrigger: 'FIRST_ORDER',
            };
            await settings.save();
        }
        return settings;
    }
    async updateSettings(update, updatedBy) {
        const settings = await this.getSettings();
        if (update.referralProgram) {
            settings.referralProgram = {
                ...settings.referralProgram,
                ...update.referralProgram,
            };
            delete update.referralProgram;
        }
        Object.assign(settings, update);
        if (updatedBy) {
            settings.updatedBy = updatedBy;
        }
        return settings.save();
    }
}
exports.PlatformSettingRepository = PlatformSettingRepository;
exports.platformSettingRepository = new PlatformSettingRepository();
//# sourceMappingURL=platform-setting.repository.js.map