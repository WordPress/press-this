/**
 * Press This Linked Content — block editor entry point.
 *
 * Registers the "Linked Content" block in the post editor. This bundle is
 * only enqueued when the user can edit posts and the URL proxy feature is
 * enabled (see `Press_This_Assets::enqueue_linked_content_assets()`).
 *
 * @package
 */

/**
 * WordPress dependencies
 */
import domReady from '@wordpress/dom-ready';

/**
 * Internal dependencies
 */
import registerLinkedContentBlock from './editor/linked-content-block';

domReady( () => {
	registerLinkedContentBlock();
} );
