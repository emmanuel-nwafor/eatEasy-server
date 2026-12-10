import crypto from 'crypto';
import { config } from '../config/env';
import { IZegoTokenPayload, IZegoTokenResult } from '../types';

export interface IZegoService {
  generateRoomId(prefix?: string): string;
  generateToken04(
    userId: string,
    roomId: string,
    effectiveTimeInSeconds?: number,
    payloadData?: Record<string, any>
  ): IZegoTokenResult;
}

export class ZegoService implements IZegoService {
  private readonly appId: number;
  private readonly serverSecret: string;
  private readonly tokenExpirySeconds: number;

  constructor() {
    this.appId = config.zego.appId;
    this.serverSecret = config.zego.serverSecret;
    this.tokenExpirySeconds = config.zego.tokenExpirySeconds;
  }

  /**
   * Generates a unique room identifier for in-app calling sessions
   */
  public generateRoomId(prefix = 'call'): string {
    const randomHex = crypto.randomBytes(6).toString('hex');
    const timestamp = Date.now().toString(36);
    return `${prefix}_${timestamp}_${randomHex}`;
  }

  /**
   * Generate ZegoCloud RTC Token04 standard format
   */
  public generateToken04(
    userId: string,
    roomId: string,
    effectiveTimeInSeconds?: number,
    payloadData?: Record<string, any>
  ): IZegoTokenResult {
    const expireTime = effectiveTimeInSeconds || this.tokenExpirySeconds;
    const createTime = Math.floor(Date.now() / 1000);
    const expireTimeStamp = createTime + expireTime;

    const payload: IZegoTokenPayload = {
      room_id: roomId,
      privilege: {
        1: 1, // 1: Login Room
        2: 1, // 2: Publish Stream
      },
      stream_id_list: null,
      ...payloadData,
    };

    const payloadStr = JSON.stringify(payload);
    const iv = crypto.randomBytes(16);
    const secretKey = crypto.createHash('sha256').update(this.serverSecret).digest();

    const cipher = crypto.createCipheriv('aes-256-cbc', secretKey, iv);
    let encryptedPayload = cipher.update(payloadStr, 'utf8');
    encryptedPayload = Buffer.concat([encryptedPayload, cipher.final()]);

    const buffer = Buffer.alloc(8 + 2 + iv.length + 2 + encryptedPayload.length);
    let offset = 0;

    buffer.writeBigInt64BE(BigInt(expireTimeStamp), offset);
    offset += 8;

    buffer.writeUInt16BE(iv.length, offset);
    offset += 2;
    iv.copy(buffer, offset);
    offset += iv.length;

    buffer.writeUInt16BE(encryptedPayload.length, offset);
    offset += 2;
    encryptedPayload.copy(buffer, offset);

    const hmac = crypto.createHmac('sha256', secretKey);
    hmac.update(buffer);
    const signature = hmac.digest();

    const finalBuffer = Buffer.alloc(2 + signature.length + buffer.length);
    let finalOffset = 0;

    finalBuffer.writeUInt16BE(signature.length, finalOffset);
    finalOffset += 2;
    signature.copy(finalBuffer, finalOffset);
    finalOffset += signature.length;
    buffer.copy(finalBuffer, finalOffset);

    const token = '04' + finalBuffer.toString('base64');

    return {
      token,
      roomId,
      appId: this.appId,
      expiry: expireTimeStamp,
    };
  }
}

export const zegoService = new ZegoService();
