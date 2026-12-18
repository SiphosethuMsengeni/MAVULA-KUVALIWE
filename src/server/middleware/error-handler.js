export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const status = Number.isInteger(error.status) ? error.status : 500;
  const code = error.code || "INTERNAL_ERROR";
  const message = status < 500 ? error.message : "The request could not be completed.";

  if (status >= 500) {
    console.error("API request failed", {
      method: req.method,
      path: req.path,
      code
    });
  }

  res.status(status).json({ error: { code, message } });
}
