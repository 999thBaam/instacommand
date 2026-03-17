import dotenv from 'dotenv';

dotenv.config();

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optionalEnv(name: string, defaultValue: string): string {
  return process.env[name] ?? defaultValue;
}

export const env = {
  DATABASE_URL: requireEnv('DATABASE_URL'),
  REDIS_URL: requireEnv('REDIS_URL'),
  JWT_SECRET: requireEnv('JWT_SECRET'),
  ENCRYPTION_KEY: requireEnv('ENCRYPTION_KEY'),
  FRONTEND_URL: requireEnv('FRONTEND_URL'),
  PORT: parseInt(optionalEnv('PORT', '4000'), 10),
  FACEBOOK_APP_ID: requireEnv('FACEBOOK_APP_ID'),
  FACEBOOK_APP_SECRET: requireEnv('FACEBOOK_APP_SECRET'),
  CLOUDINARY_CLOUD_NAME: requireEnv('CLOUDINARY_CLOUD_NAME'),
  CLOUDINARY_API_KEY: requireEnv('CLOUDINARY_API_KEY'),
  CLOUDINARY_API_SECRET: requireEnv('CLOUDINARY_API_SECRET'),
  TRENDING_THRESHOLD: parseInt(optionalEnv('TRENDING_THRESHOLD', '50'), 10),
};
