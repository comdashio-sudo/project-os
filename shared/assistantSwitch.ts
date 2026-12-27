/** The store's automatic assistant on or off, in one place. Off: no page links to it, the sitemap leaves it out, and its address (/assistant) shows the services page
 *  instead. The order forms, their mails, the free sample and branch closing do not depend on it.
 *  Off until the independent release test passes the head that turns it on (2026-12-27). */
export const ASSISTANT_OPEN: boolean = false;

/** Whether the buyer of a service under its final check (UNDER_CHECK) gets the automatic confirmation mail. Off: none goes; the owner's mail, the answer on the screen and
 *  every other service's mail stay as they are. Off until the same release test passes that mail. */
export const UNDER_CHECK_BUYER_MAIL: boolean = false;
