import { Injectable } from '@nestjs/common';
import { argon2id, hash, verify } from 'argon2';
import { randomUUID } from 'node:crypto';

@Injectable()
export class PasswordService {
  private dummyHash?: Promise<string>;

  /** Argon2id: slow on purpose, so stolen hashes are very hard to crack. */
  hash(password: string): Promise<string> {
    return hash(password, { type: argon2id });
  }

  verify(passwordHash: string, password: string): Promise<boolean> {
    return verify(passwordHash, password);
  }

  /**
   * Used at login when the email does not exist. Checking a password still
   * takes the same time, so an attacker cannot tell which emails have accounts.
   * Always returns false.
   */
  async verifyAgainstDummy(password: string): Promise<false> {
    this.dummyHash ??= this.hash(randomUUID());
    await verify(await this.dummyHash, password);
    return false;
  }
}
