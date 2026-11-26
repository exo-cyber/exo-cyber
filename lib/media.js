const { execFile } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { fetchBuf } = require('./utils');
let FFMPEG = 'ffmpeg';
try { FFMPEG = require('ffmpeg-static') || 'ffmpeg'; } catch {}

const run = (cmd, args, opts = {}) => new Promise((res, rej) =>
  execFile(cmd, args, { maxBuffer: 1024 * 1024 * 200, timeout: 180000, ...opts }, (e, so, se) => e ? rej(new Error((se || e.message).toString().slice(-300))) : res(so)));

const tmp = ext => path.join(os.tmpdir(), `exo_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`);

async function ffmpeg(buf, inExt, outExt, args) {
  const i = tmp(inExt), o = tmp(outExt);
  fs.writeFileSync(i, buf);
  try { await run(FFMPEG, ['-y', '-i', i, ...args, o]); return fs.readFileSync(o); }
  finally { fs.rmSync(i, { force: true }); fs.rmSync(o, { force: true }); }
}
const gifToMp4 = buf => ffmpeg(buf, '.gif', '.mp4', ['-movflags', 'faststart', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2']);
const toMp3 = (buf, ext = '.mp4') => ffmpeg(buf, ext, '.mp3', ['-vn', '-ar', '44100', '-ac', '2', '-b:a', '128k']);
const toOpus = (buf, ext = '.mp3') => ffmpeg(buf, ext, '.ogg', ['-vn', '-c:a', 'libopus', '-b:a', '48k', '-ar', '48000', '-ac', '1']);

// yt-dlp helper (installed in the Dockerfile). mode: 'audio' | 'video'
async function ytdlp(target, mode = 'video') {
  const base = tmp('');
  const out = base + '.%(ext)s';
  const args = ['--no-playlist', '--max-filesize', '60M', '-o', out, '--print', 'title'];
  if (mode === 'audio') args.push('-x', '--audio-format', 'mp3');
  else args.push('-f', 'best[ext=mp4][height<=720]/best[height<=720]/best', '--merge-output-format', 'mp4');
  args.push(target);
  const stdout = await run('yt-dlp', args);
  const dir = path.dirname(base), prefix = path.basename(base);
  const f = fs.readdirSync(dir).find(x => x.startsWith(prefix));
  if (!f) throw new Error('download failed');
  const buffer = fs.readFileSync(path.join(dir, f));
  fs.rmSync(path.join(dir, f), { force: true });
  return { buffer, title: stdout.trim().split('\n')[0] };
}

async function tts(text, lang = 'en') {
  const g = require('google-tts-api');
  const parts = await g.getAllAudioBase64(text.slice(0, 600), { lang, slow: false, timeout: 15000 });
  return toOpus(Buffer.concat(parts.map(p => Buffer.from(p.base64, 'base64'))), '.mp3');
}

let heart;
async function heartSticker() {
  if (heart) return heart;
  const sharp = require('sharp'); const { Sticker } = require('wa-sticker-formatter');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><path d="M256 450 C60 310 60 150 160 110 C215 90 245 120 256 150 C267 120 297 90 352 110 C452 150 452 310 256 450Z" fill="#ff4d79"/></svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  heart = await new Sticker(png, { pack: 'EXO-CYBER', author: '♥', type: 'full', quality: 60 }).toBuffer();
  return heart;
}
module.exports = { run, ffmpeg, gifToMp4, toMp3, toOpus, ytdlp, tts, heartSticker, fetchBuf };
