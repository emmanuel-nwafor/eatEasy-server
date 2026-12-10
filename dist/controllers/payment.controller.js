"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentController = exports.PaymentController = exports.flutterwaveInitializeSchema = exports.opayInitializeSchema = void 0;
const zod_1 = require("zod");
const base_controller_1 = require("../core/base.controller");
const opay_service_1 = require("../services/opay.service");
const flutterwave_service_1 = require("../services/flutterwave.service");
exports.opayInitializeSchema = zod_1.z.object({
    amount: zod_1.z.number().positive('Top-up amount must be strictly greater than 0'),
    returnUrl: zod_1.z.string().url('Invalid returnUrl format').optional(),
    cancelUrl: zod_1.z.string().url('Invalid cancelUrl format').optional(),
});
exports.flutterwaveInitializeSchema = zod_1.z.object({
    amount: zod_1.z.number().positive('Amount must be strictly greater than 0'),
    paymentType: zod_1.z.enum(['card', 'banktransfer', 'ussd']).default('card'),
    redirectUrl: zod_1.z.string().url('Invalid redirectUrl format').optional(),
});
class PaymentController extends base_controller_1.BaseController {
    opaySvc;
    flwSvc;
    constructor(opaySvc = opay_service_1.opayService, flwSvc = flutterwave_service_1.flutterwaveService) {
        super();
        this.opaySvc = opaySvc;
        this.flwSvc = flwSvc;
        this.initializeOpay = this.initializeOpay.bind(this);
        this.handleOpayWebhook = this.handleOpayWebhook.bind(this);
        this.verifyOpay = this.verifyOpay.bind(this);
        this.initializeFlutterwave = this.initializeFlutterwave.bind(this);
        this.handleFlutterwaveWebhook = this.handleFlutterwaveWebhook.bind(this);
        this.verifyFlutterwave = this.verifyFlutterwave.bind(this);
    }
    /**
     * OPay Top-up Initiation
     */
    async initializeOpay(req, res, next) {
        try {
            const userId = req.user.userId;
            const { amount, returnUrl, cancelUrl } = req.body;
            const result = await this.opaySvc.initializeTopUp({
                userId,
                amount,
                returnUrl,
                cancelUrl,
            });
            this.sendSuccess(res, result, 'OPay cashier checkout initialized successfully');
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * OPay Webhook Listener (Public IPN)
     */
    async handleOpayWebhook(req, res, next) {
        try {
            const signatureHeader = (req.headers['sha512'] || req.headers['authorization']);
            const result = await this.opaySvc.handleWebhook(req.body, signatureHeader);
            this.sendSuccess(res, result, 'OPay webhook processed');
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * OPay Payment Verification
     */
    async verifyOpay(req, res, next) {
        try {
            const reference = req.params.reference;
            const result = await this.opaySvc.verifyPayment(reference);
            this.sendSuccess(res, result, 'OPay payment status verified');
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * Flutterwave Payment Initiation (Instant Bank Transfer & Debit Cards)
     */
    async initializeFlutterwave(req, res, next) {
        try {
            const userId = req.user.userId;
            const { amount, paymentType, redirectUrl } = req.body;
            const result = await this.flwSvc.initializePayment({
                userId,
                amount,
                paymentType,
                redirectUrl,
            });
            this.sendSuccess(res, result, 'Flutterwave payment initialized successfully');
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * Flutterwave Webhook Listener
     */
    async handleFlutterwaveWebhook(req, res, next) {
        try {
            const signatureHeader = req.headers['verif-hash'];
            const result = await this.flwSvc.handleWebhook(req.body, signatureHeader);
            this.sendSuccess(res, result, 'Flutterwave webhook processed');
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * Flutterwave Verification
     */
    async verifyFlutterwave(req, res, next) {
        try {
            const txRef = req.params.txRef;
            const result = await this.flwSvc.verifyPayment(txRef);
            this.sendSuccess(res, result, 'Flutterwave payment status verified');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.PaymentController = PaymentController;
exports.paymentController = new PaymentController();
//# sourceMappingURL=payment.controller.js.map