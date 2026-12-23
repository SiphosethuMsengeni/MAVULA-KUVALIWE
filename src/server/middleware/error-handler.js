const BODY_ERRORS = {
  "entity.parse.failed": ["INVALID_REQUEST", "The request could not be read. Please try again."],
  "entity.too.large": ["REQUEST_TOO_LARGE", "The request is too large."]
};
// Errors thrown on purpose, whose code and message are safe to send to the browser.
const PUBLIC_SERVER_ERRORS = new Set(["DATABASE_UNAVAILABLE"]);

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const status = Number.isInteger(error.status) ? error.status : 500;
  let code = error.code || "INTERNAL_ERROR";
  let message = error.message;

  if (BODY_ERRORS[error.type]) {
    [code, message] = BODY_ERRORS[error.type];
  } else if (error.type) {
    [code, message] = BODY_ERRORS["entity.parse.failed"];
  }

  if (status >= 500) {
    console.error("API request failed", { method: req.method, path: req.path, code });
    if (!PUBLIC_SERVER_ERRORS.has(code)) code = "INTERNAL_ERROR";
    message = "Something went wrong on our side. Please try again.";
  }

  res.status(status).json({ error: { code, message } });
}
