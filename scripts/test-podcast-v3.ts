
import WebSocket from 'ws';
import crypto from 'crypto';
import zlib from 'zlib';

// 使用当前项目配置的播客凭证（通过 Next 接口获取），避免在脚本中硬编码密钥
async function getCredentials() {
  const res = await fetch('http://localhost:3000/api/doubao/podcast/token');
  if (!res.ok) {
    throw new Error(`Failed to fetch podcast token: ${res.status}`);
  }
  const data = await res.json() as any;
  return {
    appId: data.appId as string,
    accessKey: data.accessToken as string,
    secretKey: data.secretKey as string,
    resourceId: (data.resourceId as string) || 'volc.service_type.10050',
    appKey: 'aGjiRDfUWi',
    wsUrl: (data.wsUrl as string) || 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts'
  };
}

enum MsgType {
  INVALID = 0,
  FULL_CLIENT_REQUEST = 0b0001,
  AUDIO_ONLY_CLIENT = 0b0010,
  FULL_SERVER_RESPONSE = 0b1001,
  AUDIO_ONLY_SERVER = 0b1011,
  FRONT_END_RESULT_SERVER = 0b1100,
  ERROR = 0b1111
}

enum MsgTypeFlagBits {
  NO_SEQ = 0b0000,
  POSITIVE_SEQ = 0b0001,
  LAST_NO_SEQ = 0b0010,
  NEGATIVE_SEQ = 0b0011,
  WITH_EVENT = 0b0100
}

enum EventType {
  NONE = 0,
  START_CONNECTION = 1,
  FINISH_CONNECTION = 2,
  CONNECTION_STARTED = 50,
  CONNECTION_FAILED = 51,
  CONNECTION_FINISHED = 52,
  START_SESSION = 100,
  CANCEL_SESSION = 101,
  FINISH_SESSION = 102,
  SESSION_STARTED = 150,
  SESSION_CANCELED = 151,
  SESSION_FINISHED = 152,
  SESSION_FAILED = 153,
  USAGE_RESPONSE = 154,
  SAY_HELLO = 300,
  TTS_SENTENCE_START = 350,
  TTS_SENTENCE_END = 351,
  TTS_RESPONSE = 352,
  TTS_ENDED = 359,
  PODCAST_ROUND_START = 360,
  PODCAST_ROUND_RESPONSE = 361,
  PODCAST_ROUND_END = 362,
  PODCAST_END = 363
}

interface ProtocolMessage {
  version: number;
  headerSize: number;
  type: MsgType;
  flag: MsgTypeFlagBits;
  serialization: number;
  compression: number;
  event?: EventType;
  sessionId?: string;
  connectId?: string;
  sequence?: number;
  errorCode?: number;
  payload?: Buffer;
}

function buildMessage(params: {
  type: MsgType;
  flag: MsgTypeFlagBits;
  event?: EventType;
  sessionId?: string;
  connectId?: string;
  sequence?: number;
  errorCode?: number;
  payload?: Buffer | string;
  serialization?: number;
  compression?: number;
}): Buffer {
  const version = 0x1;
  const headerSize = 0x1;
  const serialization = params.serialization ?? 0x1; // 默认 JSON
  const compression = params.compression ?? 0x0; // 默认不压缩

  const header = Buffer.alloc(4);
  header[0] = ((version & 0x0f) << 4) | (headerSize & 0x0f);
  header[1] = ((params.type & 0x0f) << 4) | (params.flag & 0x0f);
  header[2] = ((serialization & 0x0f) << 4) | (compression & 0x0f);
  header[3] = 0x00; // padding，使 header 总长 4 字节

  const parts: Buffer[] = [header];

  if (typeof params.event === 'number') {
    const buf = Buffer.alloc(4);
    buf.writeInt32BE(params.event, 0);
    parts.push(buf);
  }

  if (params.sessionId) {
    const idBuf = Buffer.from(params.sessionId, 'utf8');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeInt32BE(idBuf.length, 0);
    parts.push(lenBuf, idBuf);
  }

  if (params.connectId) {
    const idBuf = Buffer.from(params.connectId, 'utf8');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeInt32BE(idBuf.length, 0);
    parts.push(lenBuf, idBuf);
  }

  if (typeof params.sequence === 'number' && params.sequence !== 0) {
    const buf = Buffer.alloc(4);
    buf.writeInt32BE(params.sequence, 0);
    parts.push(buf);
  }

  if (typeof params.errorCode === 'number' && params.errorCode !== 0) {
    const buf = Buffer.alloc(4);
    buf.writeInt32BE(params.errorCode, 0);
    parts.push(buf);
  }

  if (params.payload !== undefined) {
    const payloadBuf = Buffer.isBuffer(params.payload)
      ? params.payload
      : Buffer.from(params.payload, 'utf8');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeInt32BE(payloadBuf.length, 0);
    parts.push(lenBuf, payloadBuf);
  }

  return Buffer.concat(parts);
}

function parseMessage(data: Buffer): ProtocolMessage {
  if (data.length < 4) {
    throw new Error('Frame too short');
  }

  const typeAndFlag = data[1];
  const typeVal = (typeAndFlag >> 4) & 0x0f;
  const flagVal = typeAndFlag & 0x0f;

  const versionAndHeaderSize = data[0];
  const version = (versionAndHeaderSize >> 4) & 0x0f;
  const headerSizeNibble = versionAndHeaderSize & 0x0f;

  const serializationCompression = data[2];
  const serialization = (serializationCompression >> 4) & 0x0f;
  const compression = serializationCompression & 0x0f;

  const headerSizeInt = 4 * headerSizeNibble;
  let offset = 3;
  while (offset < headerSizeInt && offset < data.length) {
    offset += 1;
  }

  let sequence: number | undefined;
  let event: EventType | undefined;
  let sessionId: string | undefined;
  let connectId: string | undefined;
  let errorCode: number | undefined;

  const flag = flagVal as MsgTypeFlagBits;
  const type = typeVal as MsgType;

  if (flag === MsgTypeFlagBits.POSITIVE_SEQ || flag === MsgTypeFlagBits.NEGATIVE_SEQ) {
    if (offset + 4 <= data.length) {
      sequence = data.readInt32BE(offset);
      offset += 4;
    }
  }

  if (flag === MsgTypeFlagBits.WITH_EVENT) {
    if (offset + 4 <= data.length) {
      const ev = data.readInt32BE(offset);
      event = ev as EventType;
      offset += 4;
    }

    if (
      type !== MsgType.ERROR &&
      event !== EventType.START_CONNECTION &&
      event !== EventType.FINISH_CONNECTION &&
      event !== EventType.CONNECTION_STARTED &&
      event !== EventType.CONNECTION_FAILED &&
      event !== EventType.CONNECTION_FINISHED
    ) {
      if (offset + 4 <= data.length) {
        const len = data.readInt32BE(offset);
        offset += 4;
        if (len > 0 && offset + len <= data.length) {
          sessionId = data.slice(offset, offset + len).toString('utf8');
          offset += len;
        }
      }
    }

    if (
      event === EventType.CONNECTION_STARTED ||
      event === EventType.CONNECTION_FAILED ||
      event === EventType.CONNECTION_FINISHED
    ) {
      if (offset + 4 <= data.length) {
        const len = data.readInt32BE(offset);
        offset += 4;
        if (len > 0 && offset + len <= data.length) {
          connectId = data.slice(offset, offset + len).toString('utf8');
          offset += len;
        }
      }
    }
  }

  if (type === MsgType.ERROR) {
    if (offset + 4 <= data.length) {
      errorCode = data.readInt32BE(offset);
      offset += 4;
    }
  }

  let payload: Buffer | undefined;
  if (offset + 4 <= data.length) {
    const len = data.readInt32BE(offset);
    offset += 4;
    if (len > 0 && offset + len <= data.length) {
      payload = data.slice(offset, offset + len);
      offset += len;
    } else if (len === 0) {
      payload = Buffer.alloc(0);
    }
  }

  return {
    version,
    headerSize: headerSizeNibble,
    type,
    flag,
    serialization,
    compression,
    event,
    sessionId,
    connectId,
    sequence,
    errorCode,
    payload
  };
}

async function runTest() {
    const creds = await getCredentials();
    const config = { region: 'cn-beijing', service: 'sami' };
    console.log(`--- Testing Podcast API with current credentials (${config.region}/${config.service}) ---`);
    try {
        await testWithConfig(config.region, config.service, creds);
    } catch (e) {
        console.error(`Failed with ${config.region}/${config.service}:`, e);
    }
}

async function testWithConfig(region: string, service: string, creds: { appId: string; accessKey: string; secretKey: string; resourceId: string; appKey: string; wsUrl: string; }) {
    return new Promise((resolve, reject) => {
        const url = new URL(creds.wsUrl || 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts');
        const query: Record<string, string> = {
            'X-Api-App-Id': creds.appId,
            'X-Api-App-Key': creds.appKey,
            'X-Api-Resource-Id': creds.resourceId,
            'X-Api-Access-Key': creds.accessKey
        };
        const headers: Record<string, string> = {
            'Host': url.host,
            'X-Api-App-Id': creds.appId,
            'X-Api-App-Key': creds.appKey,
            'X-Api-Resource-Id': creds.resourceId,
            'X-Api-Access-Key': creds.accessKey
        };

        Object.entries(query).forEach(([k, v]) => url.searchParams.append(k, v));

        console.log('Connecting to:', url.toString());
        const ws = new WebSocket(url.toString(), { headers });

        let receivedAudio = false;
        let sessionFinished = false;

        ws.on('open', () => {
            console.log('Connected! Sending START_CONNECTION / START_SESSION / FINISH_SESSION ...');

            const sessionId = crypto.randomUUID();

            const reqParams: any = {
                input_id: 'test_podcast',
                input_text: '您好，这是一个播客测试。',
                action: 0,
                use_head_music: true,
                use_tail_music: false,
                audio_config: {
                    format: 'mp3',
                    sample_rate: 24000,
                    speech_rate: 0
                },
                input_info: {
                    input_url: '',
                    return_audio_url: false,
                    only_nlp_text: false
                }
            };

            const startConnection = buildMessage({
                type: MsgType.FULL_CLIENT_REQUEST,
                flag: MsgTypeFlagBits.WITH_EVENT,
                event: EventType.START_CONNECTION,
                payload: '{}'
            });

            const startSession = buildMessage({
                type: MsgType.FULL_CLIENT_REQUEST,
                flag: MsgTypeFlagBits.WITH_EVENT,
                event: EventType.START_SESSION,
                sessionId,
                payload: JSON.stringify(reqParams)
            });

            const finishSession = buildMessage({
                type: MsgType.FULL_CLIENT_REQUEST,
                flag: MsgTypeFlagBits.WITH_EVENT,
                event: EventType.FINISH_SESSION,
                sessionId,
                payload: '{}'
            });

            ws.send(startConnection);
            ws.send(startSession);
            ws.send(finishSession);

            // 防止服务端异常不关连接，设置超时
            setTimeout(() => {
                if (!sessionFinished) {
                    console.log('Timeout, closing websocket');
                    ws.close(1000, 'Timeout');
                }
            }, 60000);
        });

        ws.on('message', (data: Buffer) => {
            try {
                const msg = parseMessage(data);
                const typeName = MsgType[msg.type] ?? `Unknown(${msg.type})`;
                const eventName = msg.event !== undefined ? EventType[msg.event] : 'NONE';
                console.log(`Receive: type=${typeName}, event=${eventName}, seq=${msg.sequence ?? '-'}, serialization=${msg.serialization}, compression=${msg.compression}, payload=${msg.payload ? msg.payload.length : 0}`);

                if (msg.type === MsgType.ERROR) {
                    const raw = msg.payload ? msg.payload.toString('utf8') : '';
                    console.error('Server ERROR message:', msg.errorCode, raw);
                    return;
                }

                if (msg.payload && msg.serialization === 1) {
                    let buf = msg.payload;
                    if (msg.compression === 1) {
                        try {
                            buf = zlib.gunzipSync(buf);
                        } catch (e) {
                            console.error('Failed to gunzip JSON payload:', e);
                        }
                    }
                    try {
                        const json = JSON.parse(buf.toString('utf8'));
                        console.log('JSON:', JSON.stringify(json, null, 2));
                    } catch (e) {
                        console.error('Failed to parse JSON payload string:', buf.toString('utf8'));
                    }
                }

                if (msg.type === MsgType.AUDIO_ONLY_SERVER && msg.payload && msg.payload.length > 0) {
                    receivedAudio = true;
                    console.log(`Audio chunk received: ${msg.payload.length} bytes`);
                }

                if (msg.event === EventType.SESSION_FINISHED) {
                    sessionFinished = true;
                    const finishConnection = buildMessage({
                        type: MsgType.FULL_CLIENT_REQUEST,
                        flag: MsgTypeFlagBits.WITH_EVENT,
                        event: EventType.FINISH_CONNECTION,
                        payload: '{}'
                    });
                    ws.send(finishConnection);
                    console.log('SESSION_FINISHED received, sent FINISH_CONNECTION');
                }
            } catch (e) {
                console.error('Failed to parse frame:', e);
            }
        });

        ws.on('error', (err) => {
            console.error('WS Error:', err.message);
            reject(err);
        });

        ws.on('close', (code, reason) => {
            console.log(`Closed: ${code} ${reason}`);
            if (receivedAudio) resolve(true);
            else reject(new Error('No audio received'));
        });
    });
}

runTest();
