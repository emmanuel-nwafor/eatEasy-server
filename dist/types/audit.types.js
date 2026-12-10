"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditAction = void 0;
var AuditAction;
(function (AuditAction) {
    AuditAction["MANUAL_WALLET_CREDIT"] = "MANUAL_WALLET_CREDIT";
    AuditAction["MANUAL_WALLET_DEBIT"] = "MANUAL_WALLET_DEBIT";
    AuditAction["USER_BLOCKED"] = "USER_BLOCKED";
    AuditAction["USER_UNBLOCKED"] = "USER_UNBLOCKED";
    AuditAction["ORDER_FORCE_CANCELLED"] = "ORDER_FORCE_CANCELLED";
    AuditAction["RIDER_REASSIGNED"] = "RIDER_REASSIGNED";
    AuditAction["KYC_APPROVED"] = "KYC_APPROVED";
    AuditAction["KYC_REJECTED"] = "KYC_REJECTED";
    AuditAction["SETTINGS_UPDATED"] = "SETTINGS_UPDATED";
    AuditAction["PROMO_CREATED"] = "PROMO_CREATED";
    AuditAction["PROMO_TOGGLED"] = "PROMO_TOGGLED";
    AuditAction["PROMO_DELETED"] = "PROMO_DELETED";
})(AuditAction || (exports.AuditAction = AuditAction = {}));
//# sourceMappingURL=audit.types.js.map