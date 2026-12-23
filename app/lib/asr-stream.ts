import crypto from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import WebSocket from 'ws';
import { getSettings } from '@/app/lib/settings';

type StreamEvent = { type: 'ready' | 'partial' | 'final' | 'error' | 'closed'; text?: string; message?: string };
type Session = { id: string; ip: string; socket: WebSocket; events: StreamEvent[]; listeners: Set<(event: StreamEvent) => void>; bytes: number; created: number; closed: boolean; lastText: string };
const sessions = new Map<string, Session>();
const MAX_AGE = 90_000;
const emit = (session: Session, event: StreamEvent) => {
  session.events.push(event);
  if (session.events.length > 30) session.events.shift();
  session.listeners.forEach(listener => listener(event));
};
const packet = (type: number, flags: number, payload: Buffer, serialized: boolean) => {
  const compressed = gzipSync(payload);
  const frame = Buffer.alloc(8);
  frame[0] = 0x11;
  frame[1] = (type << 4) | flags;
  frame[2] = (serialized ? 0x10 : 0) | 0x01;
  frame.writeUInt32BE(compressed.length, 4);
  return Buffer.concat([frame, compressed]);
};
const close = (session: Session) => {
  if (session.closed) return;
  session.closed = true;
  session.socket.close();
  emit(session, { type: 'closed' });
  setTimeout(() => sessions.delete(session.id), 5000).unref();
};
function parseResponse(frame: Buffer): StreamEvent | null {
  if (frame.length < 8) return null;
  const type = frame[1] >> 4;
  const flags = frame[1] & 0x0f;
  let offset = 4;
  if (flags & 1) offset += 4;
  if (type === 0x0f) offset += 4;
  if (frame.length < offset + 4) return null;
  const size = frame.readUInt32BE(offset);
  const bytes = frame.subarray(offset + 4, offset + 4 + size);
  if (bytes.length !== size || size > 1_000_000) return null;
  let value: any;
  try { value = JSON.parse((frame[2] & 0x0f) === 1 ? gunzipSync(bytes).toString() : bytes.toString()); }
  catch { return null; }
  if (type === 0x0f || value.code && value.code !== 1000) return { type: 'error', message: '语音识别服务返回错误' };
  const result = value.result;
  const utterance = result?.utterances?.at?.(-1);
  const text = utterance?.text || result?.text || value.payload?.output?.sentence?.text || '';
  if (!text) return null;
  return { type: utterance?.definite || value.payload?.output?.sentence_end ? 'final' : 'partial', text };
}
export async function startAsr(ip: string) {
  for (const session of sessions.values()) {
    if (Date.now() - session.created > MAX_AGE) close(session);
  }
  if ([...sessions.values()].filter(s => !s.closed && s.ip === ip).length >= 2) throw new Error('too_many_sessions');
  const settings = await getSettings(false);
  const asr = settings.streamingAsr;
  if (!asr?.apiKey && (!asr?.appId || !asr?.accessToken)) throw new Error('asr_not_configured');
  const id = crypto.randomUUID();
  const socket = new WebSocket('wss://openspeech.bytedance.com/api/v3/sauc/bigmodel_async', { headers: {
    ...(asr.apiKey ? { 'X-Api-Key': asr.apiKey } : { 'X-Api-App-Key': asr.appId!, 'X-Api-Access-Key': asr.accessToken! }),
    'X-Api-Resource-Id': asr.resourceId || 'volc.bigasr.sauc.duration',
    'X-Api-Connect-Id': id,
  }, handshakeTimeout: 8000 });
  const session: Session = { id, ip, socket, events: [], listeners: new Set(), bytes: 0, created: Date.now(), closed: false, lastText: '' };
  sessions.set(id, session);
  socket.on('open', () => {
    socket.send(packet(1, 0, Buffer.from(JSON.stringify({
      user: { uid: crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16) },
      audio: { format: 'pcm', rate: 16000, bits: 16, channel: 1 },
      request: { model_name: 'bigmodel', enable_itn: true, enable_punc: true, enable_ddc: true, result_type: 'single' },
    })), true));
    emit(session, { type: 'ready' });
  });
  socket.on('message', raw => {
    const event = parseResponse(Buffer.from(raw as Buffer));
    if (!event) return;
    if (event.text && event.text === session.lastText && event.type !== 'final') return;
    if (event.text) session.lastText = event.text;
    emit(session, event);
  });
  socket.on('error', () => emit(session, { type: 'error', message: '语音识别连接失败，请检查服务权限与资源版本' }));
  socket.on('close', () => close(session));
  setTimeout(() => close(session), MAX_AGE).unref();
  try {
    await new Promise<void>((resolve, reject) => {
      const onOpen = () => { cleanup(); resolve(); };
      const onError = () => { cleanup(); reject(new Error('asr_upstream_failed')); };
      const onClose = () => { cleanup(); reject(new Error('asr_upstream_closed')); };
      const timer = setTimeout(() => { cleanup(); reject(new Error('asr_upstream_timeout')); socket.terminate(); }, 8500);
      const cleanup = () => { clearTimeout(timer); socket.off('open', onOpen); socket.off('error', onError); socket.off('close', onClose); };
      socket.once('open', onOpen);
      socket.once('error', onError);
      socket.once('close', onClose);
    });
  } catch (error) {
    close(session);
    throw error;
  }
  return id;
}
export function findAsr(id: string, ip: string) {
  const session = sessions.get(id);
  if (!session || session.ip !== ip || Date.now() - session.created > MAX_AGE) return null;
  return session;
}
export function sendAsrAudio(session: Session, audio: Buffer, final: boolean) {
  if (session.closed || session.socket.readyState !== WebSocket.OPEN) throw new Error('asr_not_ready');
  session.bytes += audio.length;
  if (session.bytes > 2_880_000) { close(session); throw new Error('audio_too_long'); }
  session.socket.send(packet(2, final ? 2 : 0, audio, false));
}
export function stopAsr(session: Session) { close(session); }
export function subscribeAsr(session: Session, listener: (event: StreamEvent) => void) {
  session.events.forEach(listener);
  session.listeners.add(listener);
  return () => session.listeners.delete(listener);
}
