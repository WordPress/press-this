/**
 * Linked Content block tests.
 *
 * Covers the pure helpers and block registration for issue #19:
 * a block that takes a URL, fetches title/description/images through
 * the scrape endpoint, and renders a linked card.
 *
 * @package press-this
 */

const mockRegisterBlockType = vi.fn();
const mockGetBlockType = vi.fn( () => undefined );

vi.mock( '@wordpress/blocks', () => ( {
	registerBlockType: ( ...args ) => mockRegisterBlockType( ...args ),
	getBlockType: ( ...args ) => mockGetBlockType( ...args ),
} ) );

vi.mock( '@wordpress/element', async () => {
	const React = await vi.importActual( 'react' );
	return {
		createElement: React.createElement,
		Fragment: React.Fragment,
	};
} );

vi.mock( '@wordpress/i18n', () => ( {
	__: ( text ) => text,
	_x: ( text ) => text,
} ) );

vi.mock( '@wordpress/icons', () => ( {
	link: { name: 'link' },
} ) );

vi.mock( '../../src/editor/linked-content-edit', () => ( {
	default: () => null,
} ) );

import {
	LINKED_CONTENT_BLOCK_NAME,
	LINKED_CONTENT_ATTRIBUTES,
	getFirstImageUrl,
	LinkedContentCard,
	registerLinkedContentBlock,
} from '../../src/editor/linked-content-block';
import { createElement } from '@wordpress/element';

describe( 'LinkedContent block', () => {
	beforeEach( () => {
		mockRegisterBlockType.mockClear();
		mockGetBlockType.mockReset();
		mockGetBlockType.mockReturnValue( undefined );
	} );

	test( 'block name is press-this/linked-content', () => {
		expect( LINKED_CONTENT_BLOCK_NAME ).toBe( 'press-this/linked-content' );
	} );

	test( 'attributes cover url, title, description, and imageUrl', () => {
		expect( Object.keys( LINKED_CONTENT_ATTRIBUTES ) ).toEqual(
			expect.arrayContaining( [ 'url', 'title', 'description', 'imageUrl' ] )
		);
		for ( const key of Object.keys( LINKED_CONTENT_ATTRIBUTES ) ) {
			expect( LINKED_CONTENT_ATTRIBUTES[ key ].type ).toBe( 'string' );
		}
	} );

	test( 'getFirstImageUrl returns the first image string', () => {
		expect(
			getFirstImageUrl( { images: [ 'https://example.com/a.jpg' ] } )
		).toBe( 'https://example.com/a.jpg' );
	} );

	test( 'getFirstImageUrl skips empty and non-string entries', () => {
		expect(
			getFirstImageUrl( {
				images: [ '', null, 42, 'https://example.com/b.jpg' ],
			} )
		).toBe( 'https://example.com/b.jpg' );
	} );

	test( 'getFirstImageUrl returns empty string when there are no images', () => {
		expect( getFirstImageUrl( { images: [] } ) ).toBe( '' );
		expect( getFirstImageUrl( {} ) ).toBe( '' );
		expect( getFirstImageUrl( null ) ).toBe( '' );
		expect( getFirstImageUrl( undefined ) ).toBe( '' );
	} );

	test( 'registerLinkedContentBlock registers with title, category, and attributes', () => {
		registerLinkedContentBlock();

		expect( mockRegisterBlockType ).toHaveBeenCalledTimes( 1 );
		const [ name, settings ] = mockRegisterBlockType.mock.calls[ 0 ];
		expect( name ).toBe( 'press-this/linked-content' );
		expect( settings.title ).toBe( 'Linked Content' );
		expect( settings.category ).toBe( 'widgets' );
		expect( settings.attributes ).toBe( LINKED_CONTENT_ATTRIBUTES );
		expect( typeof settings.edit ).toBe( 'function' );
		expect( typeof settings.save ).toBe( 'function' );
	} );

	test( 'registerLinkedContentBlock bails when already registered', () => {
		mockGetBlockType.mockReturnValue( { name: LINKED_CONTENT_BLOCK_NAME } );

		const result = registerLinkedContentBlock();

		expect( result ).toBeUndefined();
		expect( mockRegisterBlockType ).not.toHaveBeenCalled();
	} );

	test( 'LinkedContentCard renders linked heading, description, and image', () => {
		const rendered = LinkedContentCard( {
			attributes: {
				url: 'https://example.com/article',
				title: 'Example Article',
				description: 'An example abstract.',
				imageUrl: 'https://example.com/cover.jpg',
			},
		} );

		expect( rendered.type ).toBe( 'div' );
		expect( rendered.props.className ).toBe(
			'wp-block-press-this-linked-content'
		);

		const children = rendered.props.children;
		expect( Array.isArray( children ) ).toBe( true );

		// Image link comes first when an image is set.
		const imageLink = children[ 0 ];
		expect( imageLink.type ).toBe( 'a' );
		expect( imageLink.props.href ).toBe( 'https://example.com/article' );
		expect( imageLink.props.children.type ).toBe( 'img' );
		expect( imageLink.props.children.props.src ).toBe(
			'https://example.com/cover.jpg'
		);

		// Heading links to the URL with the title as text.
		const heading = children.find( ( child ) => child?.type === 'h3' );
		expect( heading ).toBeTruthy();
		const headingLink = heading.props.children;
		expect( headingLink.type ).toBe( 'a' );
		expect( headingLink.props.href ).toBe( 'https://example.com/article' );
		expect( headingLink.props.children ).toBe( 'Example Article' );

		// Description paragraph.
		const paragraph = children.find( ( child ) => child?.type === 'p' );
		expect( paragraph ).toBeTruthy();
		expect( paragraph.props.children ).toBe( 'An example abstract.' );
	} );

	test( 'LinkedContentCard falls back to the URL as heading when title is empty', () => {
		const rendered = LinkedContentCard( {
			attributes: {
				url: 'https://example.com/no-title',
				title: '',
				description: '',
				imageUrl: '',
			},
		} );

		const children = rendered.props.children;
		const heading = children.find( ( child ) => child?.type === 'h3' );
		expect( heading.props.children.props.children ).toBe(
			'https://example.com/no-title'
		);
		// No image or description rendered when empty.
		expect( children.some( ( child ) => child?.type === 'p' ) ).toBe( false );
	} );
} );
