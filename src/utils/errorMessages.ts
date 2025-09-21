// HTTP status code to readable message mapping

export const HTTP_ERROR_MESSAGES: Record<number, string> = {
  // 4xx Client Errors
  400: 'Bad Request - The request was invalid or cannot be served',
  401: 'Unauthorized - Authentication is required and has failed or has not been provided',
  402: 'Payment Required - Reserved for future use',
  403: 'Forbidden - The server understood the request, but is refusing to authorize it',
  404: 'Not Found - The requested resource could not be found',
  405: 'Method Not Allowed - The request method is not supported for the requested resource',
  406: 'Not Acceptable - The requested resource is capable of generating only content not acceptable',
  407: 'Proxy Authentication Required - Authentication with the proxy is required',
  408: 'Request Timeout - The server timed out waiting for the request',
  409: 'Conflict - The request could not be processed because of conflict',
  410: 'Gone - The resource requested is no longer available',
  411: 'Length Required - The request did not specify the length of its content',
  412: 'Precondition Failed - The server does not meet one of the preconditions',
  413: 'Payload Too Large - The request is larger than the server is willing or able to process',
  414: 'URI Too Long - The URI provided was too long for the server to process',
  415: 'Unsupported Media Type - The request entity has a media type which the server does not support',
  416: 'Range Not Satisfiable - The client has asked for a portion of the file, but the server cannot supply that portion',
  417: 'Expectation Failed - The server cannot meet the requirements of the Expect request-header field',
  418: 'I\'m a teapot - The server refuses the attempt to brew coffee with a teapot',
  421: 'Misdirected Request - The request was directed at a server that is not able to produce a response',
  422: 'Unprocessable Entity - The request was well-formed but was unable to be followed due to semantic errors',
  423: 'Locked - The resource that is being accessed is locked',
  424: 'Failed Dependency - The request failed due to failure of a previous request',
  425: 'Too Early - The server is unwilling to risk processing a request that might be replayed',
  426: 'Upgrade Required - The client should switch to a different protocol',
  428: 'Precondition Required - The origin server requires the request to be conditional',
  429: 'Too Many Requests - The user has sent too many requests in a given amount of time',
  431: 'Request Header Fields Too Large - The server is unwilling to process the request',
  451: 'Unavailable For Legal Reasons - The server is denying access to the resource as a consequence of a legal demand',

  // 5xx Server Errors
  500: 'Internal Server Error - A generic error message when an unexpected condition was encountered',
  501: 'Not Implemented - The server either does not recognize the request method, or it lacks the ability to fulfill the request',
  502: 'Bad Gateway - The server was acting as a gateway or proxy and received an invalid response',
  503: 'Service Unavailable - The server is currently unavailable (overloaded or down)',
  504: 'Gateway Timeout - The server was acting as a gateway or proxy and did not receive a timely response',
  505: 'HTTP Version Not Supported - The server does not support the HTTP protocol version',
  506: 'Variant Also Negotiates - The server has an internal configuration error',
  507: 'Insufficient Storage - The server is unable to store the representation needed to complete the request',
  508: 'Loop Detected - The server detected an infinite loop while processing the request',
  510: 'Not Extended - Further extensions to the request are required for the server to fulfill it',
  511: 'Network Authentication Required - The client needs to authenticate to gain network access',
};

// Network and connection error messages
export const NETWORK_ERROR_MESSAGES = {
  NETWORK_ERROR: 'Network Error - Please check your internet connection',
  TIMEOUT: 'Request Timeout - The request took too long to complete',
  ABORTED: 'Request Aborted - The request was cancelled',
  CONNECTION_REFUSED: 'Connection Refused - The server is not responding',
  DNS_FAILURE: 'DNS Failure - Unable to resolve the server address',
  NO_INTERNET: 'No Internet Connection - Please check your network settings',
  SERVER_UNREACHABLE: 'Server Unreachable - The server is not accessible',
};

// Error categories for better error handling
export enum ErrorCategory {
  CLIENT_ERROR = 'CLIENT_ERROR',
  SERVER_ERROR = 'SERVER_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  AUTHORIZATION_ERROR = 'AUTHORIZATION_ERROR',
  NOT_FOUND_ERROR = 'NOT_FOUND_ERROR',
  RATE_LIMIT_ERROR = 'RATE_LIMIT_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

// Map status codes to error categories
export const STATUS_TO_CATEGORY: Record<number, ErrorCategory> = {
  // 4xx Client Errors
  400: ErrorCategory.CLIENT_ERROR,
  401: ErrorCategory.AUTHENTICATION_ERROR,
  402: ErrorCategory.CLIENT_ERROR,
  403: ErrorCategory.AUTHORIZATION_ERROR,
  404: ErrorCategory.NOT_FOUND_ERROR,
  405: ErrorCategory.CLIENT_ERROR,
  406: ErrorCategory.CLIENT_ERROR,
  407: ErrorCategory.AUTHENTICATION_ERROR,
  408: ErrorCategory.TIMEOUT_ERROR,
  409: ErrorCategory.CLIENT_ERROR,
  410: ErrorCategory.NOT_FOUND_ERROR,
  411: ErrorCategory.CLIENT_ERROR,
  412: ErrorCategory.CLIENT_ERROR,
  413: ErrorCategory.CLIENT_ERROR,
  414: ErrorCategory.CLIENT_ERROR,
  415: ErrorCategory.CLIENT_ERROR,
  416: ErrorCategory.CLIENT_ERROR,
  417: ErrorCategory.CLIENT_ERROR,
  418: ErrorCategory.CLIENT_ERROR,
  421: ErrorCategory.CLIENT_ERROR,
  422: ErrorCategory.VALIDATION_ERROR,
  423: ErrorCategory.AUTHORIZATION_ERROR,
  424: ErrorCategory.CLIENT_ERROR,
  425: ErrorCategory.CLIENT_ERROR,
  426: ErrorCategory.CLIENT_ERROR,
  428: ErrorCategory.CLIENT_ERROR,
  429: ErrorCategory.RATE_LIMIT_ERROR,
  431: ErrorCategory.CLIENT_ERROR,
  451: ErrorCategory.AUTHORIZATION_ERROR,

  // 5xx Server Errors
  500: ErrorCategory.SERVER_ERROR,
  501: ErrorCategory.SERVER_ERROR,
  502: ErrorCategory.SERVER_ERROR,
  503: ErrorCategory.SERVER_ERROR,
  504: ErrorCategory.TIMEOUT_ERROR,
  505: ErrorCategory.SERVER_ERROR,
  506: ErrorCategory.SERVER_ERROR,
  507: ErrorCategory.SERVER_ERROR,
  508: ErrorCategory.SERVER_ERROR,
  510: ErrorCategory.SERVER_ERROR,
  511: ErrorCategory.AUTHENTICATION_ERROR,
};

// Get error message for a given status code
export function getErrorMessage(status: number): string {
  return HTTP_ERROR_MESSAGES[status] || `HTTP ${status} Error`;
}

// Get error category for a given status code
export function getErrorCategory(status: number): ErrorCategory {
  return STATUS_TO_CATEGORY[status] || ErrorCategory.UNKNOWN_ERROR;
}

// Get user-friendly error message based on error type
export function getUserFriendlyMessage(error: any): string {
  // Handle network errors
  if (!error.response) {
    if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
      return NETWORK_ERROR_MESSAGES.TIMEOUT;
    }
    if (error.code === 'ERR_NETWORK' || error.message?.includes('Network Error')) {
      return NETWORK_ERROR_MESSAGES.NETWORK_ERROR;
    }
    if (error.code === 'ERR_CONNECTION_REFUSED') {
      return NETWORK_ERROR_MESSAGES.CONNECTION_REFUSED;
    }
    return NETWORK_ERROR_MESSAGES.NETWORK_ERROR;
  }

  // Handle HTTP response errors
  const status = error.response?.status;
  if (status) {
    return getErrorMessage(status);
  }

  return 'An unexpected error occurred';
}
