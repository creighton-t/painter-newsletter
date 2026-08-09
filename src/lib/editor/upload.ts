export interface UploadedImage {
	assetId: string;
	src: string;
	width: number;
	height: number;
	variants: Record<string, string>;
}

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

/**
 * Three-step upload that never pushes image bytes through a Vercel function
 * (avoids the function body-size limit): sign -> PUT direct to Supabase
 * Storage -> process (server generates resized variants with sharp).
 */
export async function uploadImage(file: File): Promise<UploadedImage> {
	if (!file.type.startsWith('image/')) {
		throw new Error('Only image files can be uploaded.');
	}
	if (file.size > MAX_UPLOAD_BYTES) {
		throw new Error('That image is larger than 15MB. Export a smaller copy and try again.');
	}

	const signRes = await fetch('/api/admin/uploads/sign', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ filename: file.name, contentType: file.type, size: file.size })
	});
	const sign = await signRes.json();
	if (!signRes.ok) throw new Error(sign.message ?? 'Could not start the upload.');

	const putRes = await fetch(sign.uploadUrl, {
		method: 'PUT',
		headers: { 'Content-Type': file.type },
		body: file
	});
	if (!putRes.ok) throw new Error('Uploading the image failed. Check your connection and try again.');

	const processRes = await fetch('/api/admin/uploads/process', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ path: sign.path })
	});
	const processed = await processRes.json();
	if (!processRes.ok) throw new Error(processed.message ?? 'Processing the image failed.');
	return processed as UploadedImage;
}
