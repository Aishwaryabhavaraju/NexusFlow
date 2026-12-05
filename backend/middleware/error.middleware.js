const errorMiddleware = (err, req, res, next) => {
  console.error({
    message: err.message,
    method: req.method,
    path: req.originalUrl,
    timestamp: new Date().toISOString()
  });

  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";

  if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Database validation failed";
  }

  if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid resource identifier";
  }

  if (err.code === 11000) {
    statusCode = 409;
    message = "Duplicate record already exists";
  }

  if (err.code === "ECONNREFUSED") {
    statusCode = 503;
    message = "A required service is unavailable";
  }

  res.status(statusCode).json({
    success: false,
    status: statusCode >= 500 ? "error" : "fail",
    message:
      statusCode >= 500
        ? "Internal server error"
        : message,
    ...(process.env.NODE_ENV === "development" && {
      stack: err.stack
    })
  });
};

module.exports = errorMiddleware;
