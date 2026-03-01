import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || '';
const orgId = process.env.ORG_ID || '';
const userId = process.env.USER_ID || '';

const token = jwt.sign(
  {
    sub: userId,
    email: 'loadtest@example.com',
    role: 'owner',
    organization_id: orgId,
  },
  JWT_SECRET,
  {
    algorithm: 'HS256',
    expiresIn: '1h',
    issuer: 'dl-v2',
    audience: 'dl-v2-api',
  }
);

console.log(token);
