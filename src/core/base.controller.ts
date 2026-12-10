import { Response } from 'express';
import { ApiResponse } from '../utils/api-response';
import { IPaginatedResult } from '../types';

export abstract class BaseController {
  /**
   * Standard 200 OK Response
   */
  protected sendSuccess<T>(res: Response, data: T, message = 'Success', statusCode = 200) {
    return ApiResponse.success(res, data, message, statusCode);
  }

  /**
   * Standard 201 Created Response
   */
  protected sendCreated<T>(res: Response, data: T, message = 'Resource created successfully') {
    return ApiResponse.created(res, data, message);
  }

  /**
   * Standard Paginated Response
   */
  protected sendPaginated<T>(res: Response, paginatedData: IPaginatedResult<T>, message = 'Data retrieved successfully') {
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
  protected sendBadRequest(res: Response, message = 'Bad request', errors?: any[]) {
    return ApiResponse.error(res, message, 400, errors);
  }

  /**
   * Standard Error Response
   */
  protected sendError(res: Response, message = 'An error occurred', statusCode = 500, errors?: any[]) {
    return ApiResponse.error(res, message, statusCode, errors);
  }
}
