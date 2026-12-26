
import { Injectable } from '@nestjs/common';
import {
  randomBytes,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';

@Injectable()
export class PasswordService {
  private deriveKey(
    password: string,
    salt: Buffer,
  ): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      scrypt(
        password,
        salt,
        32,
        {
          N: 32768,
          r: 8,
          p: 3,
          maxmem: 64 * 1024 * 1024,
        },
        (error, derivedKey) => {
          if (error) {
            reject(error);
          } else {
            resolve(derivedKey);
          }
        },
      );
    });
  }

  async hash(password: string): Promise<string> {
    const salt = randomBytes(16);
    const hash = await this.deriveKey(password, salt);

    return [
      'scrypt',
      'v1',
      salt.toString('hex'),
      hash.toString('hex'),
    ].join(':');
  }

  async verify(
    password: string,
    storedHash: string,
  ): Promise<boolean> {
    const [algorithm, version, saltHex, hashHex, extra] =
      storedHash.split(':');

    if (
      algorithm !== 'scrypt' ||
      version !== 'v1' ||
      !saltHex ||
      !hashHex ||
      extra !== undefined ||
      !/^[a-f0-9]{32}$/.test(saltHex) ||
      !/^[a-f0-9]{64}$/.test(hashHex)
    ) {
      return false;
    }

    const salt = Buffer.from(saltHex, 'hex');
    const originalHash = Buffer.from(hashHex, 'hex');
    const newHash = await this.deriveKey(password, salt);

    return timingSafeEqual(originalHash, newHash);
  }
}
