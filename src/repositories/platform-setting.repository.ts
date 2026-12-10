import { BaseRepository } from '../core/base.repository';
import { PlatformSetting, IPlatformSettingDocument } from '../models/PlatformSetting';
import { IPlatformSettings, IUpdatePlatformSettingsInput } from '../types';

export class PlatformSettingRepository extends BaseRepository<IPlatformSettingDocument> {
  constructor() {
    super(PlatformSetting);
  }

  async getSettings(): Promise<IPlatformSettingDocument> {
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

  async updateSettings(update: IUpdatePlatformSettingsInput, updatedBy?: string): Promise<IPlatformSettingDocument> {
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

export const platformSettingRepository = new PlatformSettingRepository();
