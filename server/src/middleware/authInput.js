const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function validateAuthInput(req, res, next) {
  if (req.method !== 'POST') return next();
  const body = req.body || {};
  const path = req.path.toLowerCase().replace(/\/$/, '');
  const signup = ['/register', '/registertokitchen'].includes(path);
  const fail = message => res.status(400).json({ isSuccess: false, message });
  if (signup || path === '/login' || path === '/resend-otp' || path === '/verify-otp') {
    const emailField = signup || path === '/login' ? 'userEmail' : 'email';
    const email = body[emailField];
    if (typeof email !== 'string' || email.length > 254 || !emailPattern.test(email.trim())) return fail('Enter a valid email address.');
    body[emailField] = email.trim().toLowerCase();
  }
  if (signup || path === '/login') {
    if (typeof body.userPassword !== 'string' || body.userPassword.length < (signup ? 8 : 1) || body.userPassword.length > (signup ? 20 : 72)) return fail(signup ? 'Password must be 8-20 characters.' : 'Enter a valid email and password.');
  }
  if (signup) {
    if (typeof body.userName !== 'string' || !body.userName.trim() || body.userName.length > 100) return fail('Enter a name of up to 100 characters.');
    if (typeof body.phoneNumber !== 'string' || !/^[+\d\s()\-]{7,25}$/.test(body.phoneNumber)) return fail('Enter a valid mobile number.');
    if (body.kitchenName !== undefined && (typeof body.kitchenName !== 'string' || body.kitchenName.length > 100)) return fail('Kitchen name must be up to 100 characters.');
    if (path === '/registertokitchen' && (typeof body.kitchenId !== 'string' || !/^[a-z\d]{6}$/i.test(body.kitchenId.trim()))) return fail('Enter a valid six-character kitchen code.');
  }
  if (path === '/verify-otp' && (typeof body.otp !== 'string' || !/^\d{6}$/.test(body.otp))) return fail('Enter the six-digit verification code.');
  if (path === '/refresh-token' && body.refreshToken !== undefined && (typeof body.refreshToken !== 'string' || body.refreshToken.length > 2048)) return fail('Invalid refresh token.');
  return next();
}
