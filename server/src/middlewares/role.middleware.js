import { HttpError } from '../utils/http-error.js';
export const allowRoles = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new HttpError(403, 'Anda tidak memiliki akses untuk tindakan ini.'));
  next();
};
