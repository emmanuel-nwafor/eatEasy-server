"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = void 0;
const api_error_1 = require("../utils/api-error");
const api_response_1 = require("../utils/api-response");
const errorHandler = (err, req, res, next) => {
    if (err instanceof api_error_1.ApiError) {
        return api_response_1.ApiResponse.error(res, err.message, err.statusCode, err.errors);
    }
    // Handle Mongoose CastError (invalid ObjectId)
    if (err.name === 'CastError') {
        return api_response_1.ApiResponse.error(res, `Invalid resource identifier: ${err.value}`, 400);
    }
    // Handle Mongoose duplicate key error
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue || {})[0];
        return api_response_1.ApiResponse.error(res, `Duplicate entry for ${field}`, 409);
    }
    console.error('[Unhandled Error]', err);
    return api_response_1.ApiResponse.error(res, process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message || 'Internal server error', 500);
};
exports.errorHandler = errorHandler;
//# sourceMappingURL=error.middleware.js.map