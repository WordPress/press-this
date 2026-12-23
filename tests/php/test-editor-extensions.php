<?php
/**
 * Tests for Press This editor extension points.
 *
 * Covers the press_this_editor_meta_fields filter, the REST save
 * meta/tax_input arguments, and the press_this_before_save_post /
 * press_this_after_save_post actions.
 *
 * @package Press_This_Plugin
 */

use WorDBless\BaseTestCase;

/**
 * Test case for editor extension points.
 */
class Test_Press_This_Editor_Extensions extends BaseTestCase {

	/**
	 * Editor user ID.
	 *
	 * @var int
	 */
	private $editor_user_id;

	/**
	 * Test post ID.
	 *
	 * @var int
	 */
	private $test_post_id;

	/**
	 * Set up before each test.
	 */
	public function set_up() {
		parent::set_up();

		if ( ! class_exists( 'WP_Press_This_Plugin' ) ) {
			require_once dirname( dirname( __DIR__ ) ) . '/class-wp-press-this-plugin.php';
		}

		if ( ! function_exists( 'press_this_get_editor_meta_fields' ) ) {
			require_once dirname( dirname( __DIR__ ) ) . '/press-this-plugin.php';
		}

		$this->editor_user_id = wp_insert_user(
			array(
				'user_login' => 'ext_editor_' . wp_generate_password( 6, false ),
				'user_pass'  => wp_generate_password(),
				'user_email' => 'ext_editor_' . wp_generate_password( 6, false ) . '@example.com',
				'role'       => 'editor',
			)
		);

		wp_set_current_user( $this->editor_user_id );

		$this->test_post_id = wp_insert_post(
			array(
				'post_author'  => $this->editor_user_id,
				'post_status'  => 'draft',
				'post_title'   => 'Extension Test Post',
				'post_content' => 'Content',
			)
		);

		add_filter(
			'press_this_editor_meta_fields',
			function ( $fields ) {
				$fields['pt_source_note'] = 'Source note';
				$fields['pt_summary']     = array(
					'label' => 'Summary',
					'type'  => 'textarea',
				);
				return $fields;
			}
		);
		add_filter(
			'press_this_data',
			function ( $data ) {
				$data['pt_marker'] = 'yes';
				return $data;
			}
		);

		// Custom taxonomy attached to posts for tax_input tests.
		register_taxonomy(
			'pt-genre',
			'post',
			array(
				'label'        => 'Genres',
				'hierarchical' => true,
				'show_ui'      => true,
				'capabilities' => array(
					'assign_terms' => 'edit_posts',
				),
			)
		);
	}

	/**
	 * Tear down after each test.
	 */
	public function tear_down() {
		remove_all_filters( 'press_this_editor_meta_fields' );
		remove_all_actions( 'press_this_before_save_post' );
		remove_all_actions( 'press_this_after_save_post' );
		unregister_taxonomy( 'pt-genre' );
		parent::tear_down();
	}

	/**
	 * Test the meta fields filter defaults to an empty list.
	 */
	public function test_meta_fields_helper_returns_filtered_fields() {
		$fields = press_this_get_editor_meta_fields( $this->test_post_id );

		$this->assertArrayHasKey( 'pt_source_note', $fields );
		$this->assertSame( 'Source note', $fields['pt_source_note']['label'] );
		$this->assertSame( 'text', $fields['pt_source_note']['type'] );

		$this->assertSame( 'textarea', $fields['pt_summary']['type'] );
	}

	/**
	 * Test the helper falls back to stored post meta values.
	 */
	public function test_meta_fields_helper_uses_stored_values() {
		update_post_meta( $this->test_post_id, 'pt_source_note', 'Saved note' );

		$fields = press_this_get_editor_meta_fields( $this->test_post_id );

		$this->assertSame( 'Saved note', $fields['pt_source_note']['value'] );
	}

	/**
	 * Test that REST save stores registered meta fields.
	 */
	public function test_rest_save_stores_registered_meta() {
		$request = new WP_REST_Request( 'POST', '/press-this/v1/save' );
		$request->set_param( 'post_id', $this->test_post_id );
		$request->set_param( 'title', 'Meta Post' );
		$request->set_param( 'content', '<p>Content</p>' );
		$request->set_param( 'meta', array( 'pt_source_note' => 'From REST' ) );

		$response = press_this_rest_save_post( $request );
		$data     = $response->get_data();

		$this->assertTrue( $data['success'] );
		$this->assertSame( 'From REST', get_post_meta( $this->test_post_id, 'pt_source_note', true ) );
	}

	/**
	 * Test that textarea meta values keep line breaks.
	 */
	public function test_rest_save_preserves_textarea_line_breaks() {
		$request = new WP_REST_Request( 'POST', '/press-this/v1/save' );
		$request->set_param( 'post_id', $this->test_post_id );
		$request->set_param( 'title', 'Meta Post' );
		$request->set_param( 'content', '<p>Content</p>' );
		$request->set_param( 'meta', array( 'pt_summary' => "First line\nSecond line" ) );

		press_this_rest_save_post( $request );

		$this->assertSame( "First line\nSecond line", get_post_meta( $this->test_post_id, 'pt_summary', true ) );
	}

	/**
	 * Test that backslashes survive in saved meta values.
	 */
	public function test_rest_save_preserves_backslashes() {
		$request = new WP_REST_Request( 'POST', '/press-this/v1/save' );
		$request->set_param( 'post_id', $this->test_post_id );
		$request->set_param( 'title', 'Meta Post' );
		$request->set_param( 'content', '<p>Content</p>' );
		$request->set_param( 'meta', array( 'pt_source_note' => 'C:\notes' ) );

		press_this_rest_save_post( $request );

		$this->assertSame( 'C:\notes', get_post_meta( $this->test_post_id, 'pt_source_note', true ) );
	}

	/**
	 * Test that protected meta keys are never offered as editor fields.
	 */
	public function test_protected_meta_keys_are_not_offered() {
		add_filter(
			'press_this_editor_meta_fields',
			function ( $fields ) {
				$fields['_thumbnail_id'] = 'Thumbnail';
				return $fields;
			}
		);

		$fields = press_this_get_editor_meta_fields( $this->test_post_id );

		$this->assertArrayNotHasKey( '_thumbnail_id', $fields );
	}

	/**
	 * Test that a value from press_this_save_post wins over a queued deletion.
	 */
	public function test_save_filter_value_wins_over_meta_deletion() {
		update_post_meta( $this->test_post_id, 'pt_source_note', 'Existing' );

		add_filter(
			'press_this_save_post',
			function ( $post_data ) {
				$post_data['meta_input']['pt_source_note'] = 'From filter';
				return $post_data;
			}
		);

		$request = new WP_REST_Request( 'POST', '/press-this/v1/save' );
		$request->set_param( 'post_id', $this->test_post_id );
		$request->set_param( 'title', 'Meta Post' );
		$request->set_param( 'content', '<p>Content</p>' );
		$request->set_param( 'meta', array( 'pt_source_note' => '' ) );

		press_this_rest_save_post( $request );

		$this->assertSame( 'From filter', get_post_meta( $this->test_post_id, 'pt_source_note', true ) );

		remove_all_filters( 'press_this_save_post' );
	}

	/**
	 * Test that REST save ignores unregistered meta keys.
	 */
	public function test_rest_save_ignores_unregistered_meta() {
		$request = new WP_REST_Request( 'POST', '/press-this/v1/save' );
		$request->set_param( 'post_id', $this->test_post_id );
		$request->set_param( 'title', 'Meta Post' );
		$request->set_param( 'content', '<p>Content</p>' );
		$request->set_param( 'meta', array( 'pt_unregistered' => 'Nope' ) );

		press_this_rest_save_post( $request );

		$this->assertSame( '', get_post_meta( $this->test_post_id, 'pt_unregistered', true ) );
	}

	/**
	 * Test that an empty meta value deletes the stored key.
	 */
	public function test_rest_save_empty_meta_deletes_key() {
		update_post_meta( $this->test_post_id, 'pt_source_note', 'Existing' );

		$request = new WP_REST_Request( 'POST', '/press-this/v1/save' );
		$request->set_param( 'post_id', $this->test_post_id );
		$request->set_param( 'title', 'Meta Post' );
		$request->set_param( 'content', '<p>Content</p>' );
		$request->set_param( 'meta', array( 'pt_source_note' => '' ) );

		press_this_rest_save_post( $request );

		$this->assertSame( '', get_post_meta( $this->test_post_id, 'pt_source_note', true ) );
	}

	/**
	 * Test that REST save assigns custom taxonomy terms via tax_input.
	 */
	public function test_rest_save_assigns_custom_taxonomy_terms() {
		$term = wp_insert_term( 'Fiction', 'pt-genre' );
		$term_id = is_wp_error( $term ) ? (int) $term->get_error_data()['term_id'] : (int) $term['term_id'];

		$request = new WP_REST_Request( 'POST', '/press-this/v1/save' );
		$request->set_param( 'post_id', $this->test_post_id );
		$request->set_param( 'title', 'Taxonomy Post' );
		$request->set_param( 'content', '<p>Content</p>' );
		$request->set_param( 'tax_input', array( 'pt-genre' => array( $term_id ) ) );

		press_this_rest_save_post( $request );

		$assigned = wp_get_post_terms( $this->test_post_id, 'pt-genre', array( 'fields' => 'ids' ) );
		$this->assertContains( $term_id, array_map( 'intval', $assigned ) );
	}

	/**
	 * Test that an empty tax_input list clears existing terms.
	 */
	public function test_rest_save_empty_tax_input_clears_terms() {
		$term    = wp_insert_term( 'Poetry', 'pt-genre' );
		$term_id = is_wp_error( $term ) ? (int) $term->get_error_data()['term_id'] : (int) $term['term_id'];
		wp_set_post_terms( $this->test_post_id, array( $term_id ), 'pt-genre' );

		$request = new WP_REST_Request( 'POST', '/press-this/v1/save' );
		$request->set_param( 'post_id', $this->test_post_id );
		$request->set_param( 'title', 'Taxonomy Post' );
		$request->set_param( 'content', '<p>Content</p>' );
		$request->set_param( 'tax_input', array( 'pt-genre' => array() ) );

		press_this_rest_save_post( $request );

		$assigned = wp_get_post_terms( $this->test_post_id, 'pt-genre', array( 'fields' => 'ids' ) );
		$this->assertEmpty( $assigned );
	}

	/**
	 * Test that tax_input for unregistered taxonomies is ignored.
	 */
	public function test_rest_save_ignores_unregistered_taxonomy() {
		$validated = press_this_sanitize_save_tax_input(
			array( 'not-a-taxonomy' => array( 1, 2 ) ),
			'post'
		);

		$this->assertSame( array(), $validated );
	}

	/**
	 * Test that only invalid hierarchical values do not clear existing terms.
	 */
	public function test_rest_save_invalid_term_ids_do_not_clear() {
		$term    = wp_insert_term( 'Drama', 'pt-genre' );
		$term_id = is_wp_error( $term ) ? (int) $term->get_error_data()['term_id'] : (int) $term['term_id'];
		wp_set_post_terms( $this->test_post_id, array( $term_id ), 'pt-genre' );

		$request = new WP_REST_Request( 'POST', '/press-this/v1/save' );
		$request->set_param( 'post_id', $this->test_post_id );
		$request->set_param( 'title', 'Taxonomy Post' );
		$request->set_param( 'content', '<p>Content</p>' );
		$request->set_param( 'tax_input', array( 'pt-genre' => array( 0, 'abc' ) ) );

		press_this_rest_save_post( $request );

		$assigned = wp_get_post_terms( $this->test_post_id, 'pt-genre', array( 'fields' => 'ids' ) );
		$this->assertContains( $term_id, array_map( 'intval', $assigned ) );
	}

	/**
	 * Test that an empty tax_input list clears terms even when the
	 * taxonomy has a default term configured.
	 */
	public function test_rest_save_empty_tax_input_clears_despite_default_term() {
		register_taxonomy(
			'pt-genre-default',
			'post',
			array(
				'label'        => 'Genre defaults',
				'hierarchical' => true,
				'show_ui'      => true,
				'default_term' => array(
					'name' => 'Unsorted',
					'slug' => 'unsorted',
				),
				'capabilities' => array(
					'assign_terms' => 'edit_posts',
				),
			)
		);

		$default = get_term_by( 'slug', 'unsorted', 'pt-genre-default' );
		$term    = wp_insert_term( 'Essay', 'pt-genre-default' );
		$term_id = is_wp_error( $term ) ? (int) $term->get_error_data()['term_id'] : (int) $term['term_id'];
		wp_set_post_terms( $this->test_post_id, array( $term_id ), 'pt-genre-default' );

		$request = new WP_REST_Request( 'POST', '/press-this/v1/save' );
		$request->set_param( 'post_id', $this->test_post_id );
		$request->set_param( 'title', 'Taxonomy Post' );
		$request->set_param( 'content', '<p>Content</p>' );
		$request->set_param( 'tax_input', array( 'pt-genre-default' => array() ) );

		press_this_rest_save_post( $request );

		$assigned = wp_get_post_terms( $this->test_post_id, 'pt-genre-default', array( 'fields' => 'ids' ) );
		$this->assertEmpty( $assigned );

		unregister_taxonomy( 'pt-genre-default' );
	}

	/**
	 * Test that a list of only invalid values does not clear terms.
	 */
	public function test_rest_save_null_term_list_does_not_clear() {
		$term    = wp_insert_term( 'Comedy', 'pt-genre' );
		$term_id = is_wp_error( $term ) ? (int) $term->get_error_data()['term_id'] : (int) $term['term_id'];
		wp_set_post_terms( $this->test_post_id, array( $term_id ), 'pt-genre' );

		$request = new WP_REST_Request( 'POST', '/press-this/v1/save' );
		$request->set_param( 'post_id', $this->test_post_id );
		$request->set_param( 'title', 'Taxonomy Post' );
		$request->set_param( 'content', '<p>Content</p>' );
		$request->set_param( 'tax_input', array( 'pt-genre' => array( null ) ) );

		press_this_rest_save_post( $request );

		$assigned = wp_get_post_terms( $this->test_post_id, 'pt-genre', array( 'fields' => 'ids' ) );
		$this->assertContains( $term_id, array_map( 'intval', $assigned ) );
	}

	/**
	 * Test that terms set by press_this_save_post win over submitted tax_input.
	 */
	public function test_save_filter_tax_input_wins() {
		$term_a = wp_insert_term( 'Submitted', 'pt-genre' );
		$term_b = wp_insert_term( 'Filtered', 'pt-genre' );
		$id_a   = is_wp_error( $term_a ) ? (int) $term_a->get_error_data()['term_id'] : (int) $term_a['term_id'];
		$id_b   = is_wp_error( $term_b ) ? (int) $term_b->get_error_data()['term_id'] : (int) $term_b['term_id'];

		add_filter(
			'press_this_save_post',
			function ( $post_data ) use ( $id_b ) {
				$post_data['tax_input']['pt-genre'] = array( $id_b );
				return $post_data;
			}
		);

		$request = new WP_REST_Request( 'POST', '/press-this/v1/save' );
		$request->set_param( 'post_id', $this->test_post_id );
		$request->set_param( 'title', 'Taxonomy Post' );
		$request->set_param( 'content', '<p>Content</p>' );
		$request->set_param( 'tax_input', array( 'pt-genre' => array( $id_a ) ) );

		press_this_rest_save_post( $request );

		$assigned = array_map( 'intval', wp_get_post_terms( $this->test_post_id, 'pt-genre', array( 'fields' => 'ids' ) ) );
		$this->assertContains( $id_b, $assigned );
		$this->assertNotContains( $id_a, $assigned );

		remove_all_filters( 'press_this_save_post' );
	}

	/**
	 * Test that the before/after save actions fire around the update.
	 */
	public function test_save_actions_fire() {
		$fired = array();

		add_action(
			'press_this_before_save_post',
			function ( $post_id ) use ( &$fired ) {
				$fired[] = 'before:' . $post_id;
			}
		);
		add_action(
			'press_this_after_save_post',
			function ( $post_id ) use ( &$fired ) {
				$fired[] = 'after:' . $post_id;
			}
		);

		$request = new WP_REST_Request( 'POST', '/press-this/v1/save' );
		$request->set_param( 'post_id', $this->test_post_id );
		$request->set_param( 'title', 'Hook Post' );
		$request->set_param( 'content', '<p>Content</p>' );

		press_this_rest_save_post( $request );

		$this->assertSame(
			array( 'before:' . $this->test_post_id, 'after:' . $this->test_post_id ),
			$fired
		);
	}
}
