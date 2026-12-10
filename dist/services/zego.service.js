"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.zegoService = exports.ZegoService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
class ZegoService {
    appId;
    serverSecret;
    tokenExpirySeconds;
    constructor() {
        this.appId = env_1.config.zego.appId;
        this.serverSecret = env_1.config.zego.serverSecret;
        this.tokenExpirySeconds = env_1.config.zego.tokenExpirySeconds;
    }
    /**
     * Generates a unique room identifier for in-app calling sessions
     */
    generateRoomId(prefix = 'call') {
        const randomHex = crypto_1.default.randomBytes(6).toString('hex');
        const timestamp = Date.now().toString(36);
        return `${prefix}_${timestamp}_${randomHex}`;
    }
    /**
     * Generate ZegoCloud RTC Token04 standard format
     */
    generateToken04(userId, roomId, effectiveTimeInSeconds, payloadData) {
        const expireTime = effectiveTimeInSeconds || this.tokenExpirySeconds;
        const createTime = Math.floor(Date.now() / 1000);
        const expireTimeStamp = createTime + expireTime;
        const payload = {
            room_id: roomId,
            privilege: {
                1: 1, // 1: Login Room
                2: 1, // 2: Publish Stream
            },
            stream_id_list: null,
            ...payloadData,
        };
        const payloadStr = JSON.stringify(payload);
        const iv = crypto_1.default.randomBytes(16);
        const secretKey = crypto_1.default.createHash('sha256').update(this.serverSecret).digest();
        const cipher = crypto_1.default.createCipheriv('aes-256-cbc', secretKey, iv);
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
        const hmac = crypto_1.default.createHmac('sha256', secretKey);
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
exports.ZegoService = ZegoService;
exports.zegoService = new ZegoService();
//# sourceMappingURL=zego.service.js.map