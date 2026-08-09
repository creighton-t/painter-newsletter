import { json } from '@sveltejs/kit';
import sharp, { type Metadata } from 'sharp';
import { z } from 'zod';
import { supabaseAdmin } from '$lib/server/supabase';
import type { RequestHandler } from './$types';

const Input = z.object({ path: z.string().regex(/^uploads\/[a-z0-9-]+\.[a-z0-9]+$/) });

const VARIANT_WIDTHS = [480, 800, 1600] as const;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

/**
 * Turns a raw browser upload into web-ready assets:
 * - re-encodes with sharp, which drops all metadata (EXIF, GPS) by default
 * - generates 480/800/1600-wide JPEG variants (never upscaling)
 * - deletes the raw upload so the EXIF-bearing original never stays around
 */
export const POST: RequestHandler = async ({ request }) => {
	const parsed = Input.safeParse(await request.json().catch(() => null));
	if (!parsed.success) {
		return json({ ok: false, message: 'Invalid processing request.' }, { status: 400 });
	}

	const storage = supabaseAdmin().storage.from('post-images');
	const { data: blob, error: downloadError } = await storage.download(parsed.data.path);
	if (downloadError || !blob) {
		return json({ ok: false, message: 'Uploaded file not found in storage.' }, { status: 404 });
	}
	if (blob.size > MAX_UPLOAD_BYTES) {
		await storage.remove([parsed.data.path]);
		return json({ ok: false, message: 'That image is larger than 15MB.' }, { status: 413 });
	}

	let input: Buffer;
	try {
		input = Buffer.from(await blob.arrayBuffer());
	} catch {
		return json({ ok: false, message: 'Could not read the uploaded file.' }, { status: 500 });
	}

	let meta: Metadata;
	try {
		meta = await sharp(input).metadata();
	} catch {
		await storage.remove([parsed.data.path]);
		return json({ ok: false, message: 'That file doesn’t look like an image.' }, { status: 415 });
	}

	const id = crypto.randomUUID();
	const variants: Record<string, string> = {};
	const sourceWidth = meta.width ?? 1600;

	for (const width of VARIANT_WIDTHS) {
		const targetWidth = Math.min(width, sourceWidth);
		const resized = await sharp(input)
			.rotate() // apply EXIF orientation before the metadata is dropped
			.resize({ width: targetWidth, withoutEnlargement: true })
			.jpeg({ quality: 82, mozjpeg: true })
			.toBuffer();
		const variantPath = `images/${id}/${width}.jpg`;
		const { error: uploadError } = await storage.upload(variantPath, resized, {
			contentType: 'image/jpeg',
			cacheControl: '31536000'
		});
		if (uploadError) {
			console.error('variant upload failed', uploadError);
			return json({ ok: false, message: 'Storing the resized image failed.' }, { status: 500 });
		}
		variants[String(width)] = variantPath;
	}

	// The raw upload may contain EXIF/GPS — remove it now that variants exist.
	await storage.remove([parsed.data.path]);

	const primaryPath = variants['1600'];
	const { data: asset, error: insertError } = await supabaseAdmin()
		.from('assets')
		.insert({
			storage_path: primaryPath,
			width: meta.width ?? null,
			height: meta.height ?? null,
			variants
		})
		.select('id')
		.single();
	if (insertError || !asset) {
		console.error('asset insert failed', insertError);
		return json({ ok: false, message: 'Saving the image record failed.' }, { status: 500 });
	}

	const publicUrl = (path: string) => storage.getPublicUrl(path).data.publicUrl;
	const publicVariants = Object.fromEntries(
		Object.entries(variants).map(([width, path]) => [width, publicUrl(path)])
	);

	const aspect = meta.width && meta.height ? meta.height / meta.width : 1;
	const displayWidth = Math.min(800, sourceWidth);
	return json({
		assetId: asset.id,
		src: publicVariants['800'],
		width: displayWidth,
		height: Math.round(displayWidth * aspect),
		variants: publicVariants
	});
};
