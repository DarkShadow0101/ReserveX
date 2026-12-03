const jwt = require("jsonwebtoken");
const userModel = require("../models/user.model");
const AppError = require('../utils/errors');

function extractAuthToken(req) {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return req.headers.authorization.split(' ')[1];
  }
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }
  return null;
}

async function authMiddleware(req, res, next) {
  try {
    const token = extractAuthToken(req);

    if (!token) {
      return next(new AppError('Unauthorized: No token provided', 401));
    }

    // Verify the token (pin HS256 to prevent algorithm confusion attacks)
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

    // Fetch the real user from MongoDB (excluding password)
    const user = await userModel.findById(decoded.UserId || decoded.id).select('-password');
    if (!user) {
      return next(new AppError('User belonging to this token no longer exists', 401));
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/** Attaches req.user when a valid JWT is present, without blocking anonymous visitors. */
async function optionalAuthMiddleware(req, res, next) {
  try {
    const token = extractAuthToken(req);
    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const user = await userModel.findById(decoded.UserId || decoded.id).select('-password');
    req.user = user || null;
  } catch {
    req.user = null;
  }
  return next();
}

// Role-based access control middleware (runs AFTER authMiddleware!)
// Example: router.get('/owner-only', authMiddleware, authorize('owner'), handler)
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Unauthorized: Please log in first', 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(`Forbidden: Access restricted to [${allowedRoles.join(', ')}]`, 403)
      );
    }

    next();
  };
}

module.exports = {
  authMiddleware,
  optionalAuthMiddleware,
  authorize
};
