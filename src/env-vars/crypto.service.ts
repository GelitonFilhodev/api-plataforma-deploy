
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

@Injectable()
export class CryptoService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly key: Buffer;

  constructor(configService: ConfigService) {
    const secret = configService.getOrThrow<string>(
      'ENV_ENCRYPTION_KEY',
    );

    this.key = Buffer.from(secret, 'base64');

    if (
      this.key.length !== 32 ||
      this.key.toString('base64') !== secret
    ) {
      throw new Error(
        'ENV_ENCRYPTION_KEY deve conter 32 bytes em Base64',
      );
    }
  }

  encrypt(value: string): string {
    const iv = randomBytes(12);

    const cipher = createCipheriv(
      this.algorithm,
      this.key,
      iv,
      { authTagLength: 16 },
    );

    const encrypted = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ]);

    const authTag = cipher.getAuthTag();

    return [
      'v1',
      iv.toString('base64'),
      authTag.toString('base64'),
      encrypted.toString('base64'),
    ].join(':');
  }

  decrypt(value: string): string {
    const [version, ivBase64, tagBase64, encryptedBase64, extra] =
      value.split(':');

    if (
      version !== 'v1' ||
      !ivBase64 ||
      !tagBase64 ||
      encryptedBase64 === undefined ||
      extra !== undefined
    ) {
      throw new Error('Formato de criptografia inválido');
    }

    const iv = Buffer.from(ivBase64, 'base64');
    const authTag = Buffer.from(tagBase64, 'base64');
    const encrypted = Buffer.from(encryptedBase64, 'base64');

    if (iv.length !== 12 || authTag.length !== 16) {
      throw new Error('Dados criptografados inválidos');
    }

    const decipher = createDecipheriv(
      this.algorithm,
      this.key,
      iv,
      { authTagLength: 16 },
    );

    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);

    return decrypted.toString('utf8');
  }
}
