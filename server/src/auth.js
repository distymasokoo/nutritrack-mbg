import jwt from 'jsonwebtoken';
import { AppError } from './errors.js';

const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 16) {
  console.error('JWT_SECRET di .env kosong atau terlalu pendek (minimal 16 karakter).');
  process.exit(1);
}

export function signToken(user) {
  const payload = {
    user_id: user.user_id,
    user_role: user.user_role,
    school_id: user.school_id,
    kitchen_id: user.kitchen_id,
    full_name: user.full_name,
  };
  return jwt.sign(payload, SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '8h' });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new AppError(401, 'Silakan masuk terlebih dahulu.'));
  try {
    req.user = jwt.verify(token, SECRET);
    return next();
  } catch {
    return next(new AppError(401, 'Sesi berakhir, silakan masuk lagi.'));
  }
}

export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) return next(new AppError(401, 'Silakan masuk terlebih dahulu.'));
    if (!roles.includes(req.user.user_role)) {
      return next(new AppError(403, 'Role kamu tidak boleh mengakses fitur ini.'));
    }
    return next();
  };
