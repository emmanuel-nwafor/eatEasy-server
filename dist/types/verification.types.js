"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DocumentType = exports.VerificationStatus = void 0;
var VerificationStatus;
(function (VerificationStatus) {
    VerificationStatus["UNVERIFIED"] = "UNVERIFIED";
    VerificationStatus["PENDING_REVIEW"] = "PENDING_REVIEW";
    VerificationStatus["VERIFIED"] = "VERIFIED";
    VerificationStatus["REJECTED"] = "REJECTED";
})(VerificationStatus || (exports.VerificationStatus = VerificationStatus = {}));
var DocumentType;
(function (DocumentType) {
    DocumentType["GOVERNMENT_ID"] = "GOVERNMENT_ID";
    DocumentType["DRIVERS_LICENSE"] = "DRIVERS_LICENSE";
    DocumentType["PASSPORT"] = "PASSPORT";
    DocumentType["BUSINESS_REGISTRATION"] = "BUSINESS_REGISTRATION";
    DocumentType["VEHICLE_INSURANCE"] = "VEHICLE_INSURANCE";
    DocumentType["UTILITY_BILL"] = "UTILITY_BILL";
})(DocumentType || (exports.DocumentType = DocumentType = {}));
//# sourceMappingURL=verification.types.js.map