# HAL Solution website manager

Open **https://www.halsolution.com/admin/** and use the existing admin password. This update does not change credentials.

- **Pickup requests:** expand a card to see customer details, selected items, address, optional location pin, preferred date/time and notes. Call or message the customer, then set the status. Website requests also support private internal notes. Search and status filters help find older requests; the list is paginated.
- **Rates & images** groups products by category. Click **Add product** beside a category to preselect it. Enter the name and rate per kg, then save. Each category has a default icon. You can also upload a JPG, PNG or WebP or use an image URL. Visible products appear in the rate card, calculators and pickup form. Previous requests retain their original product names and rates.
- **Blogs:** click anywhere on an article card to edit its cover, title, summary, category, publication date and full formatted article. Use Paragraph, Heading, Subheading, Bold and Bullet list. Uncheck Published to hide it, or use Add article to create a draft. Existing article URLs remain valid.
- **Website details:** update contact details, homepage heading/subtitle, About introduction/mission and footer copy.
- **Password:** change the existing admin password when needed.

Press the relevant Save button after editing. Reload the public page to see changes. Concurrent saves are checked; if another session saved first, reload before editing again.

Website pickup submissions are stored even without the optional customer MySQL/OTP setup. Customer-entered phone numbers are explicitly marked as unverified. A received request is not a confirmed pickup; the team must contact the customer and update its status. WhatsApp follow-up is optional and requires the customer to tap Send. Messages received only through WhatsApp, including older requests, are not automatically imported.

Saved content, admin credentials and website requests live in the existing private `hal-site-data` directory outside `public_html`. Uploaded images remain in `images/uploads`; the deployment script preserves them. Git deployments update the application and seed content without overwriting saved admin edits. Keep the private data directory and uploaded images in hosting backups.

For local validation only, run the integration/UI checks through a PHP preview with a disposable `HAL_CONTENT_DIR`, a synthetic admin identity, and `HAL_TEST_CONTENT_DIR` / `HAL_TEST_ADMIN_PASSWORD`. Tests in `test_admin.py`, `test_manager.py`, `manager-review.cjs` and `client-review.cjs` reject production targets. `tests/admin-router.php` mirrors the production article rewrite during local previews.
