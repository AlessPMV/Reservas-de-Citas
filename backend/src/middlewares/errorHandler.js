const AppError = require("../utils/AppError");

const notFound = (req, res, next) => {
  next(new AppError(`Route not found: ${req.originalUrl}`, 404));
};

const errorHandler = (err, req, res, next) => {
  let error = err;

  if (!(error instanceof AppError)) {
    const statusCode = error.statusCode || 500;
    const message = error.message || "Internal server error";
    error = new AppError(message, statusCode);
    error.isOperational = false;
  }

  if (err.name === "ValidationError") {
    error = new AppError("Validation error", 400, err.errors);
  }
  if (err.name === "CastError") {
    error = new AppError("Invalid resource identifier", 400);
  }
  if (err.code === 11000) {
    error = new AppError("Duplicate field value", 409, err.keyValue);
  }

  const statusCode = error.statusCode || 500;
  const payload = {
    status: error.status || "error",
    message: error.message || "Internal server error",
  };

  if (error.details) payload.details = error.details;
  if (process.env.NODE_ENV === "development" && !error.isOperational) {
    payload.stack = err.stack;
  }

  if (statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode).json(payload);
};

module.exports = { notFound, errorHandler };
