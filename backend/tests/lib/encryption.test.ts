import { encrypt, decrypt } from '../../src/lib/encryption';

beforeAll(() => {
  process.env.ENCRYPTION_KEY = 'a'.repeat(64);
});

describe('encrypt / decrypt', () => {
  it('encrypts and decrypts a token correctly', () => {
    const original = 'my-instagram-access-token-123';
    const ciphertext = encrypt(original);
    const plaintext = decrypt(ciphertext);
    expect(plaintext).toBe(original);
  });

  it('produces different ciphertexts for the same input (random IV)', () => {
    const original = 'same-token-value';
    const first = encrypt(original);
    const second = encrypt(original);
    expect(first).not.toBe(second);
  });

  it('throws on tampered ciphertext', () => {
    const ciphertext = encrypt('token-to-tamper');
    const parts = ciphertext.split(':');
    // Flip the last character of the encrypted portion
    const lastPart = parts[2];
    const tampered = lastPart.slice(0, -1) + (lastPart.endsWith('0') ? '1' : '0');
    parts[2] = tampered;
    const tamperedCiphertext = parts.join(':');
    expect(() => decrypt(tamperedCiphertext)).toThrow();
  });
});
