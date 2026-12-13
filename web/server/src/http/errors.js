/** Lỗi có chủ đích của tầng API. status là trạng thái nghiệp vụ trong phong bì phản hồi. */
export class ApiError extends Error {
  constructor(status, httpStatus, message, details = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.httpStatus = httpStatus;
    this.details = details;
  }
}

export const validationError = (message, details) => new ApiError('validation_error', 400, message, details);
export const unauthorized = (message = 'Phiên đăng nhập đã hết hạn hoặc bạn chưa đăng nhập.') => new ApiError('unauthorized', 401, message);
export const forbidden = (message = 'Vai trò hiện tại không được dùng chức năng này.') => new ApiError('forbidden', 403, message);
export const notFound = (message) => new ApiError('not_found', 404, message);
export const rejected = (message, details) => new ApiError('rejected', 409, message, details);
export const notImplemented = (message = 'Chức năng này chưa được triển khai.') => new ApiError('not_implemented', 501, message);
