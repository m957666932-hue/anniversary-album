// A local-only archive: no DOM, network, object URLs, or executable file entries.
// Layout: OURRNG01 | uint32LE metadata length | UTF-8 JSON | original, preview…
const MAGIC = 'OURRNG01';
const HEADER_SIZE = 12;
const MAX_META = 5 * 1024 * 1024;
const MAX_ARCHIVE = 2 * 1024 * 1024 * 1024;
const MAX_IMAGE = 512 * 1024 * 1024;
const MAX_PHOTOS = 5000;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const encoder = new TextEncoder();

function invalid(reason) { throw new Error(`无法读取相册包：${reason}。原有照片不会被修改`); }
function object(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(`${label}格式不正确`);
  return value;
}
function text(value, label, maximum, fallback) {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== 'string' || value.length > maximum || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) invalid(`${label}过长或格式不正确`);
  return value;
}
function identifier(value, label, allowEmpty = false) {
  if (allowEmpty && value === '') return '';
  if (typeof value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,179}$/.test(value) || DANGEROUS_KEYS.has(value)) invalid(`${label}不正确`);
  return value;
}
function date(value, label, allowEmpty = false) {
  if (allowEmpty && value === '') return '';
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) invalid(`${label}不正确`);
  const [year, month, day] = value.split('-').map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > days[month - 1]) invalid(`${label}不是有效日期`);
  return value;
}
function integer(value, label, min, max) {
  if (!Number.isSafeInteger(value) || value < min || value > max) invalid(`${label}超出安全范围`);
  return value;
}
function safeKeys(root) {
  // Iterative, bounded traversal also rejects deeply nested untrusted JSON.
  const pending = [[root, 0]];
  let nodes = 0;
  while (pending.length) {
    const [value, depth] = pending.pop();
    if (!value || typeof value !== 'object') continue;
    if (++nodes > 150000 || depth > 24) invalid('元数据结构过于复杂');
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key)) invalid('元数据包含不安全字段');
      const child = value[key];
      if (child && typeof child === 'object') pending.push([child, depth + 1]);
    }
  }
}
function safeRecord(input) {
  object(input, '照片信息');
  const output = {
    id: identifier(input.id, '照片编号'),
    isLocal: true,
    sourceFile: text(input.sourceFile, '文件名', 1024, ''),
    sourceKey: text(input.sourceKey, '来源标识', 2048, ''),
    title: text(input.title, '照片标题', 500, ''),
    story: text(input.story, '照片故事', 8000, ''),
    tags: text(input.tags, '照片标签', 2000, ''),
    date: date(input.date, '照片日期'),
    aspect: input.aspect
  };
  output.year = Number(output.date.slice(0, 4));
  if (own(input, 'year') && input.year !== output.year) invalid('照片年份与日期不一致');
  if (typeof output.aspect !== 'number' || !Number.isFinite(output.aspect) || output.aspect < .01 || output.aspect > 100) invalid('照片宽高比例不正确');
  if (own(input, 'dateSource')) {
    if (!['captured', 'file', 'corrected', 'filename', 'demo'].includes(input.dateSource)) invalid('照片日期来源不正确');
    output.dateSource = input.dateSource;
  }
  for (const [key, limit] of [['albumPack', 200], ['sourceWarning', 2000], ['contentHash', 128]]) {
    if (own(input, key)) output[key] = text(input[key], '照片来源信息', limit);
  }
  for (const [key, limit] of [['albumOrder', MAX_PHOTOS * 100], ['sourceSize', MAX_ARCHIVE], ['sourceModified', 8640000000000000], ['width', 1000000], ['height', 1000000]]) {
    if (own(input, key)) output[key] = integer(input[key], '照片来源数值', 0, limit);
  }
  return output;
}
function safeSettings(input = {}) {
  object(input, '周年设置');
  const output = {};
  for (const [key, limit] of [['first', 120], ['second', 120], ['letter', 8000], ['signature', 120]]) {
    if (own(input, key)) output[key] = text(input[key], '周年文字', limit);
  }
  if (own(input, 'start')) output.start = date(input.start, '纪念日期', true);
  for (const key of ['showDemo', 'fillFromBottom']) {
    if (!own(input, key)) continue;
    if (typeof input[key] !== 'boolean') invalid('周年选项格式不正确');
    output[key] = input[key];
  }
  if (own(input, 'promises')) {
    if (!Array.isArray(input.promises) || input.promises.length > 3) invalid('周年约定格式不正确');
    output.promises = input.promises.map(value => text(value, '周年约定', 120));
  }
  if (own(input, 'monthPhotos')) {
    object(input.monthPhotos, '每月照片');
    output.monthPhotos = {};
    for (const key of Object.keys(input.monthPhotos)) {
      if (!/^(?:[0-9]|1[01])$/.test(key)) invalid('每月照片索引不正确');
      output.monthPhotos[key] = identifier(input.monthPhotos[key], '每月照片编号', true);
    }
  }
  return output;
}
function blob(value, label, allowEmpty = false) {
  if (!(value instanceof Blob)) invalid(`${label}不是本地文件数据`);
  integer(value.size, `${label}大小`, allowEmpty ? 0 : 1, MAX_IMAGE);
  if (!IMAGE_TYPES.has(value.type)) invalid(`${label}只支持 JPEG、PNG 和 WebP 图片`);
  return value;
}
async function verifyImage(file, type, label) {
  if (!IMAGE_TYPES.has(type)) invalid(`${label}声明了不支持的图片类型`);
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const png = bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((value,index) => bytes[index] === value);
  const jpeg = bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp = bytes.length >= 16 && String.fromCharCode(...bytes.subarray(0,4)) === 'RIFF' && String.fromCharCode(...bytes.subarray(8,12)) === 'WEBP' && ['VP8 ', 'VP8L', 'VP8X'].includes(String.fromCharCode(...bytes.subarray(12,16)));
  if (!(type === 'image/png' ? png : type === 'image/jpeg' ? jpeg : webp)) invalid(`${label}的文件内容与图片类型不符`);
}

/** Serialize local original/thumbnail Blobs without base64 or external paths. */
export async function createAlbumPackage(photos, settings = {}) {
  if (!Array.isArray(photos) || photos.length > MAX_PHOTOS) invalid('照片数量超过 5000 张');
  safeKeys(settings);
  const metadata = { format: 'our-rings', version: 1, photos: [], settings: safeSettings(settings) };
  const payload = [], ids = new Set();
  let payloadSize = 0;
  for (const photo of photos) {
    // Only metadata gets copied. In particular src/thumb and arbitrary fields do not.
    object(photo, '照片信息');
    for (const key of Object.keys(photo)) if (DANGEROUS_KEYS.has(key)) invalid('照片包含不安全字段');
    const record = safeRecord(photo);
    if (ids.has(record.id)) invalid('存在重复照片编号');
    ids.add(record.id);
    const original = blob(photo.blob, '原照片');
    const preview = photo.thumbnail == null ? null : blob(photo.thumbnail, '缩略图');
    await verifyImage(original, original.type, '原照片');
    if (preview) await verifyImage(preview, preview.type, '缩略图');
    payloadSize += original.size + (preview?.size || 0);
    if (payloadSize > MAX_ARCHIVE - HEADER_SIZE) invalid('相册包超过 2 GB');
    metadata.photos.push({ record, blobSize: original.size, thumbnailSize: preview?.size || 0, blobType: original.type, thumbnailType: preview?.type || '' });
    payload.push(original);
    if (preview) payload.push(preview);
  }
  const json = encoder.encode(JSON.stringify(metadata));
  if (json.byteLength > MAX_META) invalid('相册文字信息超过 5 MB');
  if (HEADER_SIZE + json.byteLength + payloadSize > MAX_ARCHIVE) invalid('相册包超过 2 GB');
  const header = new Uint8Array(HEADER_SIZE);
  header.set(encoder.encode(MAGIC));
  new DataView(header.buffer).setUint32(8, json.byteLength, true);
  return new Blob([header, json, ...payload], { type: 'application/octet-stream' });
}

/** Validate the entire package before returning any records for persistence. */
export async function readAlbumPackage(file) {
  if (!(file instanceof Blob)) invalid('请选择一个 .ourrings 相册包');
  integer(file.size, '相册包大小', HEADER_SIZE, MAX_ARCHIVE);
  const header = new Uint8Array(await file.slice(0, HEADER_SIZE).arrayBuffer());
  if (String.fromCharCode(...header.subarray(0,8)) !== MAGIC) invalid('不是支持的 .ourrings 相册包');
  const metadataSize = new DataView(header.buffer).getUint32(8, true);
  integer(metadataSize, '元数据长度', 2, MAX_META);
  if (HEADER_SIZE + metadataSize > file.size) invalid('相册包不完整');
  let metadata;
  try {
    metadata = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await file.slice(HEADER_SIZE, HEADER_SIZE + metadataSize).arrayBuffer()));
  } catch { invalid('相册文字信息损坏'); }
  object(metadata, '相册信息'); safeKeys(metadata);
  if (metadata.format !== 'our-rings' || metadata.version !== 1) invalid('相册格式或版本不受支持');
  if (!Array.isArray(metadata.photos) || metadata.photos.length > MAX_PHOTOS) invalid('照片数量超过 5000 张或格式不正确');
  const settings = safeSettings(metadata.settings);
  const entries = [], ids = new Set();
  let offset = HEADER_SIZE + metadataSize;
  // Establish all offsets and validate metadata before reading image signatures.
  for (const entry of metadata.photos) {
    object(entry, '照片条目');
    const record = safeRecord(entry.record);
    if (ids.has(record.id)) invalid('存在重复照片编号');
    ids.add(record.id);
    integer(entry.blobSize, '原照片大小', 1, MAX_IMAGE);
    integer(entry.thumbnailSize, '缩略图大小', 0, MAX_IMAGE);
    if (!IMAGE_TYPES.has(entry.blobType) || (entry.thumbnailSize ? !IMAGE_TYPES.has(entry.thumbnailType) : entry.thumbnailType !== '')) invalid('照片类型声明不正确');
    const end = offset + entry.blobSize + entry.thumbnailSize;
    if (!Number.isSafeInteger(end) || end > file.size) invalid('相册包照片数据不完整');
    entries.push({ entry, record, offset }); offset = end;
  }
  if (offset !== file.size) invalid('相册包包含未声明的数据');
  const photos = [];
  for (const { entry, record, offset: start } of entries) {
    const original = file.slice(start, start + entry.blobSize, entry.blobType);
    const preview = entry.thumbnailSize ? file.slice(start + entry.blobSize, start + entry.blobSize + entry.thumbnailSize, entry.thumbnailType) : null;
    await verifyImage(original, entry.blobType, '原照片');
    if (preview) await verifyImage(preview, entry.thumbnailType, '缩略图');
    photos.push({ ...record, blob: original, ...(preview ? { thumbnail: preview } : {}) });
  }
  return { photos, settings };
}
