/**
 * Editor Meta Fields Tests
 *
 * Uses source-reading pattern to verify the custom meta field wiring:
 * data flows from window.pressThisData through App.js into the editor,
 * renders as sidebar controls, and is sent with the save request.
 *
 * @package press-this
 */

const fs = require( 'fs' );
const path = require( 'path' );

describe( 'Editor Meta Fields', () => {
	let editorContent;
	let appContent;

	beforeAll( () => {
		const editorPath = path.resolve(
			__dirname,
			'../../src/components/PressThisEditor.js'
		);
		editorContent = fs.readFileSync( editorPath, 'utf8' );

		const appPath = path.resolve( __dirname, '../../src/App.js' );
		appContent = fs.readFileSync( appPath, 'utf8' );
	} );

	describe( 'App.js data flow', () => {
		test( 'passes metaFields from window.pressThisData to the editor', () => {
			expect( appContent ).toContain( 'data.metaFields' );
			expect( appContent ).toMatch( /metaFields=\{/ );
		} );
	} );

	describe( 'Editor props and state', () => {
		test( 'accepts a metaFields prop defaulting to an empty object', () => {
			expect( editorContent ).toContain( 'metaFields = {}' );
		} );

		test( 'initializes meta state from field definitions', () => {
			expect( editorContent ).toContain( 'const [ metaValues, setMetaValues ]' );
			expect( editorContent ).toContain( 'field?.value' );
		} );
	} );

	describe( 'Sidebar rendering', () => {
		test( 'renders text controls for meta fields', () => {
			expect( editorContent ).toContain( '<TextControl' );
			expect( editorContent ).toContain( '<TextareaControl' );
		} );

		test( 'only renders the panel when fields are registered', () => {
			expect( editorContent ).toMatch(
				/Object\.keys\( metaFields \)\.length\s*>\s*0/
			);
		} );

		test( 'updates state on field change', () => {
			expect( editorContent ).toContain( 'setMetaValues' );
			expect( editorContent ).toContain( '[ key ]:' );
		} );
	} );

	describe( 'Save request', () => {
		test( 'includes meta values in the save payload', () => {
			expect( editorContent ).toContain( 'meta: metaValues' );
		} );

		test( 'metaValues is a save handler dependency', () => {
			const saveHandler = editorContent.slice(
				editorContent.indexOf( 'const handleSave' )
			);
			// Scope the check to the dependency array that closes the
			// useCallback call, not the whole handler body.
			const depsStart = saveHandler.lastIndexOf( '\n\t\t[\n' );
			const depsEnd = saveHandler.indexOf( '\n\t\t]', depsStart );
			const deps = saveHandler.slice( depsStart, depsEnd );
			expect( depsStart ).toBeGreaterThan( -1 );
			expect( deps ).toContain( 'metaValues' );
		} );
	} );
} );
