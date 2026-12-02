/** An error carrying the HTTP status and service error code a real backend would return. */
export class HttpError extends Error {
  constructor(status, message, code = String(status)) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
