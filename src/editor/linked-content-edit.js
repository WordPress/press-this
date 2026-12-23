/**
 * Linked Content block edit component.
 *
 * Shows a URL field with a Fetch button when no URL is set yet. After a
 * successful fetch the block shows the saved card, with the URL, heading,
 * and description still editable in the sidebar via block attributes.
 *
 * @package
 */

/**
 * WordPress dependencies
 */
import { useState } from '@wordpress/element';
import { __, _x } from '@wordpress/i18n';
import {
	Button,
	Placeholder,
	TextControl,
	Notice,
} from '@wordpress/components';
import { useBlockProps } from '@wordpress/block-editor';

/**
 * Internal dependencies
 */
import { getFirstImageUrl } from './linked-content-block';

/**
 * Get the localized REST config for the scrape endpoint.
 *
 * @return {Object} Object with restUrl and restNonce.
 */
export function getRestConfig() {
	const settings = window.pressThisLinkedContentSettings || {};
	return {
		restUrl: settings.restUrl || '',
		restNonce: settings.restNonce || '',
	};
}

/**
 * Fetch metadata for a URL through the Press This scrape endpoint.
 *
 * @param {string} url URL to scrape.
 * @return {Promise<Object>} Scrape response.
 */
export async function fetchLinkedContent( url ) {
	const { restUrl, restNonce } = getRestConfig();

	if ( ! restUrl ) {
		throw new Error(
			__(
				'The linked content service is not available on this site.',
				'press-this'
			)
		);
	}

	const response = await fetch( `${ restUrl }scrape`, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'X-WP-Nonce': restNonce,
		},
		body: JSON.stringify( { url } ),
	} );

	const data = await response.json();

	if ( ! response.ok ) {
		throw new Error(
			data.message ||
				__(
					'Could not fetch that URL. Please check the address and try again.',
					'press-this'
				)
		);
	}

	return data;
}

/**
 * Block edit component.
 *
 * @param {Object}                       props               Component props.
 * @param {Object}                       props.attributes    Block attributes.
 * @param {(attributes: Object) => void} props.setAttributes Update attributes.
 * @return {JSX.Element} Block edit UI.
 */
export default function LinkedContentEdit( { attributes, setAttributes } ) {
	const blockProps = useBlockProps();
	const [ enteredUrl, setEnteredUrl ] = useState( attributes.url || '' );
	const [ isFetching, setIsFetching ] = useState( false );
	const [ error, setError ] = useState( '' );

	const handleFetch = async () => {
		const url = enteredUrl.trim();

		if ( ! url ) {
			return;
		}

		setIsFetching( true );
		setError( '' );

		try {
			const data = await fetchLinkedContent( url );
			setAttributes( {
				url: data.final_url || data.url || url,
				title: data.title || '',
				description: data.description || '',
				imageUrl: getFirstImageUrl( data ),
			} );
		} catch ( err ) {
			setError(
				err?.message ||
					__(
						'Could not fetch that URL. Please check the address and try again.',
						'press-this'
					)
			);
		} finally {
			setIsFetching( false );
		}
	};

	// No URL yet: show the placeholder with the URL field.
	if ( ! attributes.url ) {
		return (
			<div { ...blockProps }>
				<Placeholder
					icon="admin-links"
					label={ __( 'Linked Content', 'press-this' ) }
					instructions={ __(
						'Paste a URL to insert its title, description, and image.',
						'press-this'
					) }
				>
					<TextControl
						label={ __( 'URL', 'press-this' ) }
						placeholder="https://example.com/article"
						value={ enteredUrl }
						onChange={ setEnteredUrl }
						onKeyDown={ ( event ) => {
							if ( event.key === 'Enter' ) {
								event.preventDefault();
								handleFetch();
							}
						} }
					/>
					<Button
						variant="primary"
						onClick={ handleFetch }
						isBusy={ isFetching }
						disabled={ isFetching || ! enteredUrl.trim() }
					>
						{ isFetching
							? __( 'Fetching…', 'press-this' )
							: __( 'Fetch', 'press-this' ) }
					</Button>
					{ error ? (
						<Notice status="error" isDismissible={ false }>
							{ error }
						</Notice>
					) : null }
				</Placeholder>
			</div>
		);
	}

	const heading = attributes.title || attributes.url;

	return (
		<div { ...blockProps }>
			<div className="wp-block-press-this-linked-content">
				{ attributes.imageUrl ? (
					<a
						href={ attributes.url }
						onClick={ ( event ) => event.preventDefault() }
					>
						<img src={ attributes.imageUrl } alt="" />
					</a>
				) : null }
				<h3>
					<a
						href={ attributes.url }
						onClick={ ( event ) => event.preventDefault() }
					>
						{ heading }
					</a>
				</h3>
				{ attributes.description ? (
					<p>{ attributes.description }</p>
				) : null }
			</div>
			<div className="press-this-linked-content__controls">
				<TextControl
					label={ _x( 'URL', 'block editor', 'press-this' ) }
					value={ enteredUrl }
					onChange={ setEnteredUrl }
				/>
				<Button
					variant="secondary"
					onClick={ handleFetch }
					isBusy={ isFetching }
					disabled={ isFetching || ! enteredUrl.trim() }
				>
					{ __( 'Refetch', 'press-this' ) }
				</Button>
				{ error ? (
					<Notice status="error" isDismissible={ false }>
						{ error }
					</Notice>
				) : null }
			</div>
		</div>
	);
}
