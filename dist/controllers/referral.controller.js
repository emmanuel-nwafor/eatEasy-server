"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.referralController = exports.ReferralController = void 0;
const base_controller_1 = require("../core/base.controller");
const referral_service_1 = require("../services/referral.service");
class ReferralController extends base_controller_1.BaseController {
    referralSvc;
    constructor(referralSvc = referral_service_1.referralService) {
        super();
        this.referralSvc = referralSvc;
        this.getMyReferralStats = this.getMyReferralStats.bind(this);
        this.getMyReferralsList = this.getMyReferralsList.bind(this);
        this.getAdminReferralMetrics = this.getAdminReferralMetrics.bind(this);
    }
    async getMyReferralStats(req, res, next) {
        try {
            const userId = req.user.userId;
            const stats = await this.referralSvc.getUserReferralStats(userId);
            this.sendSuccess(res, stats, 'Referral statistics retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getMyReferralsList(req, res, next) {
        try {
            const userId = req.user.userId;
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const referrals = await this.referralSvc.getUserReferrals(userId, page, limit);
            this.sendSuccess(res, referrals, 'Referral invitations retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getAdminReferralMetrics(req, res, next) {
        try {
            const metrics = await this.referralSvc.getAdminReferralMetrics();
            this.sendSuccess(res, metrics, 'Admin referral program metrics retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.ReferralController = ReferralController;
exports.referralController = new ReferralController();
//# sourceMappingURL=referral.controller.js.map