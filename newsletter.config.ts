/**
 * Newsletter configuration — the only file a deployer edits.
 *
 * fromEmail must use a domain you have verified in Resend, or nothing sends.
 */
export interface NewsletterConfig {
	/** Name of the newsletter, shown in the email header and signup form. */
	name: string;
	/** The "From" name subscribers see in their inbox. */
	fromName: string;
	/** Sending address. The domain must be verified in your Resend account. */
	fromEmail: string;
	/** Where replies go. Usually your normal email address. */
	replyTo: string;
	/** Accent color for links, buttons, and pull quotes. Any hex color. */
	accentColor: string;
	/** Optional logo shown at the top of every email. Leave "" for none. */
	logoUrl: string;
	/** Your existing website. Used for CORS on the signup form and the footer link. */
	siteUrl: string;
	/**
	 * Physical mailing address printed in the email footer.
	 * Required by anti-spam law (CAN-SPAM). A PO box works.
	 */
	physicalAddress: string;
	/**
	 * Public archive: every sent post gets a web page at /p/..., a list of
	 * past issues at /archive, and a "View in browser" link in each email.
	 * Set to false to keep posts email-only.
	 */
	publicArchive: boolean;
}

const config: NewsletterConfig = {
	name: 'Tynes Signs Newsletter',
	fromName: 'Creighton Tynes',
	fromEmail: 'news@tynessigns.com',
	replyTo: 'creighton@tynessigns.com',
	accentColor: '#111827',
	logoUrl: '',
	siteUrl: 'https://tynessigns.com',
	physicalAddress: '14430 Jackson Trace Rd, Coker, AL 35452',
	publicArchive: true
};

export default config;
