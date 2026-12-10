"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.riderController = exports.RiderController = exports.updateLocationSchema = void 0;
const zod_1 = require("zod");
const base_controller_1 = require("../core/base.controller");
const rider_service_1 = require("../services/rider.service");
exports.updateLocationSchema = zod_1.z.object({
    longitude: zod_1.z.number(),
    latitude: zod_1.z.number(),
});
class RiderController extends base_controller_1.BaseController {
    riderSvc;
    constructor(riderSvc = rider_service_1.riderService) {
        super();
        this.riderSvc = riderSvc;
        this.getOrCreateProfile = this.getOrCreateProfile.bind(this);
        this.updateLocation = this.updateLocation.bind(this);
        this.toggleAvailability = this.toggleAvailability.bind(this);
        this.getAvailableDeliveries = this.getAvailableDeliveries.bind(this);
        this.getRiderEarnings = this.getRiderEarnings.bind(this);
        this.getRiderTripHistory = this.getRiderTripHistory.bind(this);
    }
    async getOrCreateProfile(req, res, next) {
        try {
            const userId = req.user.userId;
            const profile = await this.riderSvc.getProfile(userId);
            this.sendSuccess(res, profile, 'Rider profile retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async updateLocation(req, res, next) {
        try {
            const userId = req.user.userId;
            const { longitude, latitude } = req.body;
            const profile = await this.riderSvc.updateLocation(userId, longitude, latitude);
            this.sendSuccess(res, profile, 'Rider location updated');
        }
        catch (error) {
            next(error);
        }
    }
    async toggleAvailability(req, res, next) {
        try {
            const user = req.user;
            const isAvailable = await this.riderSvc.toggleAvailability(user.userId, user.role);
            this.sendSuccess(res, { isAvailable }, `Rider is now ${isAvailable ? 'Available' : 'Unavailable'}`);
        }
        catch (error) {
            next(error);
        }
    }
    async getAvailableDeliveries(req, res, next) {
        try {
            const deliveries = await this.riderSvc.getAvailableDeliveries();
            this.sendSuccess(res, deliveries, 'Available deliveries retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async getRiderEarnings(req, res, next) {
        try {
            const userId = req.user.userId;
            const summary = await this.riderSvc.getRiderEarningsSummary(userId);
            this.sendSuccess(res, summary, 'Rider earnings summary retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async getRiderTripHistory(req, res, next) {
        try {
            const userId = req.user.userId;
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const history = await this.riderSvc.getRiderTripHistory(userId, page, limit);
            this.sendPaginated(res, history, 'Rider delivery trip history retrieved');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.RiderController = RiderController;
exports.riderController = new RiderController();
//# sourceMappingURL=rider.controller.js.map