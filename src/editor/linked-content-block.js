/**
 * Linked Content block.
 *
 * Lets a user paste a URL in the post editor and insert a card linking to
 * the source with its title, description, and first image. The metadata is
 * fetched through the existing `press-this/v1/scrape` REST endpoint, which
 * already validates the URL server-side and returns sanitized title,
 * description, and image URLs.
 *
 * @package
 */

/**
 * WordPress dependencies
 */
import { registerBlockType, getBlockType } from '@wordpress/blocks';
import { createElement } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { link } from '@wordpress/icons';

/**
 * Internal dependencies
 */
import LinkedContentEdit from './linked-content-edit';

export const LINKED_CONTENT_BLOCK_NAME = 'press-this/linked-content';

/**
 * Pick the first usable image URL from a scrape response.
 *
 * @param {Object} data Scrape response.
 * @return {string} First image URL, or empty string.
 */
export function getFirstImageUrl( data ) {
	if ( ! data || ! Array.isArray( data.images ) ) {
		return '';
	}

	for ( const image of data.images ) {
		if ( typeof image === 'string' && image ) {
			return image;
		}
	}

	return '';
}

/**
 * Block attributes shared by edit and save.
 */
export const LINKED_CONTENT_ATTRIBUTES = {
	url: {
		type: 'string',
		default: '',
	},
	title: {
		type: 'string',
		default: '',
	},
	description: {
		type: 'string',
		default: '',
	},
	imageUrl: {
		type: 'string',
		default: '',
	},
};

/**
 * Render the saved card markup from block attributes.
 *
 * Used by `save` in the editor and kept in one place so the frontend
 * markup stays simple and stable: a linked heading, an excerpt paragraph,
 * and the image when one was fetched.
 *
 * @param {Object} props            Component props.
 * @param {Object} props.attributes Block attributes.
 * @return {JSX.Element} Card markup.
 */
export function LinkedContentCard( { attributes } ) {
	const { url, title, description, imageUrl } = attributes;
	const heading = title || url;

	return (
		<div className="wp-block-press-this-linked-content">
			{ imageUrl ? (
				<a href={ url }>
					<img src={ imageUrl } alt="" />
				</a>
			) : null }
			<h3>
				<a href={ url }>{ heading }</a>
			</h3>
			{ description ? <p>{ description }</p> : null }
		</div>
	);
}

/**
 * Register the Linked Content block.
 *
 * @return {Object|undefined} Registered block type, if registration succeeded.
 */
export function registerLinkedContentBlock() {
	// Bail out if the block is already registered (e.g. in tests).
	if ( getBlockType( LINKED_CONTENT_BLOCK_NAME ) ) {
		return undefined;
	}

	return registerBlockType( LINKED_CONTENT_BLOCK_NAME, {
		apiVersion: 3,
		title: __( 'Linked Content', 'press-this' ),
		description: __(
			'Paste a URL to insert linked source content with its title, description, and image.',
			'press-this'
		),
		icon: link,
		category: 'widgets',
		keywords: [
			__( 'url', 'press-this' ),
			__( 'link', 'press-this' ),
			__( 'scrape', 'press-this' ),
			__( 'source', 'press-this' ),
		],
		attributes: LINKED_CONTENT_ATTRIBUTES,
		supports: {
			html: false,
		},
		edit: ( props ) => createElement( LinkedContentEdit, props ),
		save: ( { attributes } ) =>
			createElement( LinkedContentCard, { attributes } ),
	} );
}

export default registerLinkedContentBlock;
