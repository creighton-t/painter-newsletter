export type SubscriberStatus = 'pending' | 'active' | 'unsubscribed' | 'bounced' | 'complained';

export interface Subscriber {
	id: string;
	email: string;
	status: SubscriberStatus;
	confirm_token: string;
	unsub_token: string;
	created_at: string;
	confirmed_at: string | null;
}

export type CampaignStatus = 'draft' | 'queued' | 'sending' | 'sent' | 'failed';

export interface Campaign {
	id: string;
	subject: string;
	body_json: TiptapDoc;
	status: CampaignStatus;
	created_at: string;
	updated_at: string;
	sent_at: string | null;
	recipient_count: number | null;
}

export type SendStatus = 'queued' | 'sent' | 'delivered' | 'bounced' | 'complained' | 'failed';

export interface SendRow {
	id: string;
	campaign_id: string;
	subscriber_id: string;
	status: SendStatus;
	provider_message_id: string | null;
	updated_at: string;
}

export interface Asset {
	id: string;
	storage_path: string;
	width: number | null;
	height: number | null;
	variants: Record<string, string> | null;
	created_at: string;
}

/** A Tiptap/ProseMirror document node. body_json is the single source of truth. */
export interface TiptapNode {
	type: string;
	attrs?: Record<string, unknown>;
	content?: TiptapNode[];
	marks?: { type: string; attrs?: Record<string, unknown> }[];
	text?: string;
}

export interface TiptapDoc extends TiptapNode {
	type: 'doc';
	content?: TiptapNode[];
}
