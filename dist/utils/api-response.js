"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiResponse = void 0;
class ApiResponse {
    static success(res, data, message = 'Success', statusCode = 200) {
        return res.status(statusCode).json({
            success: true,
            message,
            data,
        });
    }
    static created(res, data, message = 'Resource created successfully') {
        return this.success(res, data, message, 201);
    }
    static error(res, message = 'Internal Server Error', statusCode = 500, errors) {
        return res.status(statusCode).json({
            success: false,
            message,
            errors: errors || null,
        });
    }
}
exports.ApiResponse = ApiResponse;
//# sourceMappingURL=api-response.js.map