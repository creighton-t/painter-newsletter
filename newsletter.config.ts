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
}

const config: NewsletterConfig = {
	name: 'Smith Sign Co. Newsletter',
	fromName: 'Jane Smith',
	fromEmail: 'news@smithsignco.com',
	replyTo: 'jane@smithsignco.com',
	accentColor: '#1a5fb4',
	logoUrl: '',
	siteUrl: 'https://smithsignco.com',
	physicalAddress: '123 Main St, Anytown, ST 00000'
};

export default config;
