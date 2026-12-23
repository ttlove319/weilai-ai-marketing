
import { Buffer } from 'buffer';
import { gunzipSync } from 'zlib';

export enum MsgType {
    INVALID = 0,
    FULL_CLIENT_REQUEST = 0b1,
    AUDIO_ONLY_CLIENT = 0b10,
    FULL_SERVER_RESPONSE = 0b1001,
    AUDIO_ONLY_SERVER = 0b1011,
    FRONT_END_RESULT_SERVER = 0b1100,
    ERROR = 0b1111
}

export enum EventType {
    NONE = 0,
    START_CONNECTION = 1,
    FINISH_CONNECTION = 2,
    CONNECTION_STARTED = 50,
    CONNECTION_FAILED = 51,
    CONNECTION_FINISHED = 52,
    START_SESSION = 100,
    FINISH_SESSION = 102,
    SESSION_STARTED = 150,
    SESSION_FINISHED = 152,
    SESSION_FAILED = 153,
    TASK_REQUEST = 200,
    PODCAST_ROUND_START = 360,
    PODCAST_ROUND_RESPONSE = 361,
    PODCAST_ROUND_END = 362,
    PODCAST_END = 363,
    ERROR = 0xFFFF // Custom placeholder if needed
}

export enum MsgTypeFlagBits {
    NO_SEQ = 0,
    POSITIVE_SEQ = 0b1,
    LAST_NO_SEQ = 0b10,
    NEGATIVE_SEQ = 0b11,
    WITH_EVENT = 0b100
}

export class ProtocolMessage {
    version: number = 1;
    headerSize: number = 1;
    type: MsgType;
    flag: MsgTypeFlagBits;
    serialization: number = 1; // JSON
    compression: number = 0; // None
    event?: EventType;
    sessionId?: string;
    connectId?: string;
    sequence?: number;
    errorCode?: number;
    payload?: Buffer;

    constructor(type: MsgType, flag: MsgTypeFlagBits) {
        this.type = type;
        this.flag = flag;
    }

    static unmarshal(data: Buffer): ProtocolMessage {
        if (data.length < 4) throw new Error("Data too short for header");

        const versionAndHeaderSize = data[0];
        const typeAndFlag = data[1];
        const serializationCompression = data[2];

        const type = (typeAndFlag >> 4) & 0x0F;
        const flag = typeAndFlag & 0x0F;
        
        const message = new ProtocolMessage(type as MsgType, flag as MsgTypeFlagBits);
        message.version = (versionAndHeaderSize >> 4) & 0x0F;
        message.headerSize = versionAndHeaderSize & 0x0F;
        message.serialization = (serializationCompression >> 4) & 0x0F;
        message.compression = serializationCompression & 0x0F;

        let offset = 4 * message.headerSize; // Skip header + padding

        // Read Sequence
        if (flag === MsgTypeFlagBits.POSITIVE_SEQ || flag === MsgTypeFlagBits.NEGATIVE_SEQ) {
            message.sequence = data.readInt32BE(offset);
            offset += 4;
        }

        // Read Event
        if (flag === MsgTypeFlagBits.WITH_EVENT) {
            const eventVal = data.readInt32BE(offset);
            message.event = eventVal as EventType;
            offset += 4;
        }

        // Read Error Code
        if (message.type === MsgType.ERROR) {
            message.errorCode = data.readInt32BE(offset);
            offset += 4;
        } else if (flag === MsgTypeFlagBits.WITH_EVENT) {
            // Read SessionID / ConnectID only if not ERROR (and has EVENT flag)
            const isConnectionEvent = [
                EventType.START_CONNECTION, EventType.FINISH_CONNECTION,
                EventType.CONNECTION_STARTED, EventType.CONNECTION_FAILED, EventType.CONNECTION_FINISHED
            ].includes(message.event!);

            if (isConnectionEvent) {
                    // ConnectID
                    if (offset + 4 <= data.length) {
                        const len = data.readInt32BE(offset);
                        offset += 4;
                        if (len > 0) {
                            message.connectId = data.toString('utf8', offset, offset + len);
                            offset += len;
                        }
                    }
            } else {
                // SessionID
                if (offset + 4 <= data.length) {
                    const len = data.readInt32BE(offset);
                    offset += 4;
                    if (len > 0) {
                        message.sessionId = data.toString('utf8', offset, offset + len);
                        offset += len;
                    }
                }
            }
        }

        // Payload
        if (offset + 4 <= data.length) {
            const payloadLen = data.readInt32BE(offset);
            offset += 4;
            if (payloadLen > 0) {
                let payload = data.subarray(offset, offset + payloadLen);
                
                // Decompress if needed
                if (message.compression === 1) { // Gzip
                     try {
                         payload = gunzipSync(payload);
                     } catch (e) {
                         console.error('Decompression failed:', e);
                     }
                }
                
                message.payload = payload;
            }
        }

        return message;
    }

    marshal(): Buffer {
        const buffers: Buffer[] = [];

        // 1. Header (4 bytes fixed for headerSize=1)
        const header = Buffer.alloc(4);
        header[0] = (this.version << 4) | this.headerSize;
        header[1] = (this.type << 4) | this.flag;
        header[2] = (this.serialization << 4) | this.compression;
        header[3] = 0; // Padding
        buffers.push(header);

        // 2. Event
        if (this.event !== undefined) {
            const b = Buffer.alloc(4);
            b.writeInt32BE(this.event);
            buffers.push(b);
        }

        // 3. SessionID
        if (this.sessionId) {
            const strBytes = Buffer.from(this.sessionId, 'utf8');
            const len = Buffer.alloc(4);
            len.writeInt32BE(strBytes.length);
            buffers.push(len);
            buffers.push(strBytes);
        }

        // 4. ConnectID
        if (this.connectId) {
            const strBytes = Buffer.from(this.connectId, 'utf8');
            const len = Buffer.alloc(4);
            len.writeInt32BE(strBytes.length);
            buffers.push(len);
            buffers.push(strBytes);
        }

        // 5. Sequence
        if (this.sequence !== undefined) {
             const b = Buffer.alloc(4);
             b.writeInt32BE(this.sequence);
             buffers.push(b);
        }
        
        // 6. ErrorCode
        if (this.errorCode !== undefined) {
             const b = Buffer.alloc(4);
             b.writeInt32BE(this.errorCode);
             buffers.push(b);
        }

        // 7. Payload
        if (this.payload && this.payload.length > 0) {
            const len = Buffer.alloc(4);
            len.writeInt32BE(this.payload.length);
            buffers.push(len);
            buffers.push(this.payload);
        }

        return Buffer.concat(buffers);
    }
}
