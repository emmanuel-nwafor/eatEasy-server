"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseController = void 0;
const api_response_1 = require("../utils/api-response");
class BaseController {
    /**
     * Standard 200 OK Response
     */
    sendSuccess(res, data, message = 'Success', statusCode = 200) {
        return api_response_1.ApiResponse.success(res, data, message, statusCode);
    }
    /**
     * Standard 201 Created Response
     */
    sendCreated(res, data, message = 'Resource created successfully') {
        return api_response_1.ApiResponse.created(res, data, message);
    }
    /**
     * Standard Paginated Response
     */
    sendPaginated(res, paginatedData, message = 'Data retrieved successfully') {
        return res.status(200).json({
            success: true,
            message,
            data: paginatedData.data,
            pagination: paginatedData.pagination,
        });
    }
    /**
     * Standard 400 Bad Request Response
     */
    sendBadRequest(res, message = 'Bad request', errors) {
        return api_response_1.ApiResponse.error(res, message, 400, errors);
    }
    /**
     * Standard Error Response
     */
    sendError(res, message = 'An error occurred', statusCode = 500, errors) {
        return api_response_1.ApiResponse.error(res, message, statusCode, errors);
    }
}
exports.BaseController = BaseController;
//# sourceMappingURL=base.controller.js.map