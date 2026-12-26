/**
 * Snapshots are big and go out 30 times a second to every guest, so they travel rounded and compressed.
 * Everything else is plain JSON text. Nothing here lists fields, so new ones are carried as they are.
 */
import type { HostMsg } from '../protocol/messages';

const FORMAT = 'deflate-raw';
/** a tenth of a millimetre, far finer than anything on screen */
const round = (_key: string, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e4) / 1e4 : v);

const pipe = (data: BlobPart, through: CompressionStream | DecompressionStream) =>
  new Response(new Blob([data]).stream().pipeThrough(through)).arrayBuffer();

export const pack = (msg: HostMsg): Promise<ArrayBuffer> => pipe(JSON.stringify(msg, round), new CompressionStream(FORMAT));

export async function unpack(data: string | ArrayBuffer): Promise<HostMsg> {
  const text = typeof data === 'string' ? data : new TextDecoder().decode(await pipe(data, new DecompressionStream(FORMAT)));
  return JSON.parse(text) as HostMsg;
}
