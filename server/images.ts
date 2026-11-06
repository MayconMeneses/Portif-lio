import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

/**
 * Imagens dos projetos. Todo upload é DECODIFICADO e REGRAVADO como WebP em duas larguras (800 e 1600):
 * isso remove todo metadado (inclusive GPS de foto de celular), aplica a orientação EXIF (a foto não sai
 * deitada), neutraliza arquivo disfarçado (HTML com cabeçalho de PNG, por exemplo) e deixa a página leve.
 * Nunca se guarda o arquivo enviado nem se usa o nome que o usuário mandou.
 *
 * Memória (o contêiner é pequeno): uma imagem por vez, sem cache do sharp, teto de pixels na entrada.
 */
sharp.concurrency(1);
sharp.cache(false);

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_INPUT_PIXELS = 24_000_000;
export const WIDTHS = [800, 1600] as const;
export const MAX_IMAGES_PER_PROJECT = 8;

export class ImageError extends Error {}

/** Confere os bytes reais do arquivo (a extensão e o tipo declarado não valem nada). Só PNG, JPEG e WebP. */
export function detectImageKind(buffer: Buffer): "png" | "jpeg" | "webp" | null {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpeg";
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString("latin1") === "RIFF" && buffer.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}

export type Processed = { variants: Array<{ target: number; width: number; height: number; data: Buffer }>; width: number; height: number; smallWidth: number; bytes: number };

async function process(input: Buffer): Promise<Processed> {
  if (input.length === 0) throw new ImageError("Arquivo vazio.");
  if (input.length > MAX_UPLOAD_BYTES) throw new ImageError("A imagem passa de 5 MB. Reduza o tamanho e tente de novo.");
  if (!detectImageKind(input)) throw new ImageError("Formato não aceito. Use PNG, JPG ou WebP (SVG, GIF e HEIC não são aceitos).");
  try {
    const options = { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" as const, animated: false };
    const variants: Processed["variants"] = [];
    for (const target of WIDTHS) {
      // rotate() sem argumento aplica a orientação EXIF antes de redimensionar; o WebP de saída não leva metadado.
      const { data, info } = await sharp(input, options).rotate().resize({ width: target, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
      variants.push({ target, width: info.width, height: info.height, data });
    }
    const small = variants[0]!;
    const large = variants[variants.length - 1]!;
    return { variants, width: large.width, height: large.height, smallWidth: small.width, bytes: variants.reduce((sum, v) => sum + v.data.length, 0) };
  } catch (error) {
    if (error instanceof ImageError) throw error;
    const message = (error as Error).message ?? "";
    if (/pixel limit|too large|exceeds/i.test(message)) throw new ImageError("A imagem tem pixels demais (máximo de cerca de 24 megapixels). Reduza as dimensões.");
    throw new ImageError("O arquivo não é uma imagem válida ou está corrompido.");
  }
}

// Uma imagem por vez: processar em paralelo pode estourar a memória do contêiner.
let queue: Promise<unknown> = Promise.resolve();
export function processImage(input: Buffer): Promise<Processed> {
  const run = queue.then(() => process(input));
  queue = run.catch(() => undefined);
  return run;
}

/** Nome aleatório gerado no servidor (nunca o que o usuário enviou). 32 caracteres hexadecimais. */
export const newFileBase = () => crypto.randomBytes(16).toString("hex");
export const fileName = (base: string, target: number) => `${base}-${target}.webp`;

export function writeImageFiles(mediaDir: string, base: string, processed: Processed): void {
  fs.mkdirSync(mediaDir, { recursive: true });
  const written: string[] = [];
  try {
    for (const variant of processed.variants) {
      const file = path.join(mediaDir, fileName(base, variant.target));
      fs.writeFileSync(file, variant.data, { flag: "wx" });
      written.push(file);
    }
  } catch (error) {
    for (const file of written) fs.rmSync(file, { force: true });
    throw error;
  }
}

/** Apaga os arquivos de uma imagem. Falha em apagar é registrada, nunca silenciada. */
export function removeImageFiles(mediaDir: string, base: string): void {
  for (const target of WIDTHS) {
    try {
      fs.rmSync(path.join(mediaDir, fileName(base, target)), { force: true });
    } catch (error) {
      console.error(`[site] não consegui apagar ${fileName(base, target)}:`, (error as Error).message);
    }
  }
}
